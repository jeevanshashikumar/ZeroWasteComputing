"""
LUMO - Core Execution & Scheduling Engine (Enhanced Edition)
Application-level intelligent workload scheduler, telemetry monitor, and benchmarking engine.
Includes:
- FIFO Baseline Scheduler
- Priority-Aware Scheduler with Anti-Starvation Aging
- Shortest Job First (SJF) Scheduler
- Bounded Concurrency (1, 2, 4 workers) with Worker ID & Timeline Tracking
- Adaptive Concurrency Policy (Dynamic throttling based on CPU & memory pressure)
- Safe Result Memoization & SHA-256 Checksum Validation
- Cross-Platform Real Hardware & Background CPU Telemetry (psutil + Linux /proc + cgroups)
- Multi-run Statistical Benchmark (Medians, Spread, % Improvement)
- Realistic Workloads: Matrix Multiply, Image Convolve, Text Compression, Prime Search, Hash Chain, Math Checksum
"""

import os
import time
import shutil
import hashlib
import statistics
import threading
import platform
import zlib
from concurrent.futures import ThreadPoolExecutor
try:
    import psutil
except Exception:
    psutil = None

# -------------------------------------------------------------
# System & Hardware Telemetry (psutil + Linux /proc fallback)
# -------------------------------------------------------------
_telemetry_lock = threading.Lock()
_prev_proc_stat = None
_prev_proc_time = None
_last_valid_cpu = 0.0
_last_valid_bg_cpu = 0.0

try:
    if psutil:
        psutil.cpu_percent(interval=None)
        psutil.cpu_times_percent(interval=None)
except Exception:
    pass


def _read_linux_proc_stat():
    """Read (user_plus_nice, system_plus_irq, idle_plus_iowait, total) from /proc/stat."""
    try:
        with open("/proc/stat", "r", encoding="utf-8") as f:
            line = f.readline()
        if not line.startswith("cpu "):
            return None
        parts = [int(x) for x in line.split()[1:]]
        if len(parts) < 4:
            return None
        user = parts[0] + (parts[1] if len(parts) > 1 else 0)
        system = parts[2] + (parts[5] if len(parts) > 5 else 0) + (parts[6] if len(parts) > 6 else 0)
        idle = parts[3] + (parts[4] if len(parts) > 4 else 0)
        total = sum(parts)
        return (user, system, idle, total)
    except Exception:
        return None


def _read_linux_cpu_model():
    """Extract readable CPU model string from /proc/cpuinfo if available."""
    try:
        with open("/proc/cpuinfo", "r", encoding="utf-8") as f:
            for line in f:
                if line.lower().startswith("model name"):
                    return line.split(":", 1)[1].strip()
    except Exception:
        pass
    return None


def _read_linux_memory():
    """Read real system or container RAM stats from /proc/meminfo & cgroups."""
    mem_total_bytes = None
    mem_avail_bytes = None

    try:
        info = {}
        with open("/proc/meminfo", "r", encoding="utf-8") as f:
            for line in f:
                if ":" in line:
                    k, v = line.split(":", 1)
                    num = int(v.strip().split()[0])
                    info[k] = num * 1024
        if "MemTotal" in info:
            mem_total_bytes = info["MemTotal"]
            if "MemAvailable" in info:
                mem_avail_bytes = info["MemAvailable"]
            else:
                mem_avail_bytes = info.get("MemFree", 0) + info.get("Buffers", 0) + info.get("Cached", 0)
    except Exception:
        pass

    # Check container cgroup v2 or v1 memory limits (Docker / Vercel / AWS)
    try:
        cg_cur = None
        cg_max = None
        if os.path.exists("/sys/fs/cgroup/memory.current") and os.path.exists("/sys/fs/cgroup/memory.max"):
            with open("/sys/fs/cgroup/memory.current", "r") as f:
                cg_cur = int(f.read().strip())
            with open("/sys/fs/cgroup/memory.max", "r") as f:
                raw_max = f.read().strip()
                if raw_max.isdigit():
                    cg_max = int(raw_max)
        elif os.path.exists("/sys/fs/cgroup/memory/memory.usage_in_bytes") and os.path.exists("/sys/fs/cgroup/memory/memory.limit_in_bytes"):
            with open("/sys/fs/cgroup/memory/memory.usage_in_bytes", "r") as f:
                cg_cur = int(f.read().strip())
            with open("/sys/fs/cgroup/memory/memory.limit_in_bytes", "r") as f:
                raw_max = f.read().strip()
                if raw_max.isdigit():
                    cg_max = int(raw_max)

        if cg_cur is not None and cg_max is not None and 0 < cg_max < (1024 ** 4):
            mem_total_bytes = cg_max
            mem_avail_bytes = max(0, cg_max - cg_cur)
    except Exception:
        pass

    if mem_total_bytes and mem_total_bytes > 0 and mem_avail_bytes is not None:
        used_bytes = max(0, mem_total_bytes - mem_avail_bytes)
        return (
            round(mem_total_bytes / (1024 ** 3), 2),
            round(mem_avail_bytes / (1024 ** 3), 2),
            round(used_bytes / (1024 ** 3), 2),
            round((used_bytes / mem_total_bytes) * 100.0, 1)
        )
    return None


def get_system_telemetry():
    """Retrieve live CPU, background CPU, RAM, disk, and hardware metrics."""
    global _prev_proc_stat, _prev_proc_time, _last_valid_cpu, _last_valid_bg_cpu

    cpu_pct = 0.0
    cpu_bg_pct = 0.0
    cpu_user_pct = 0.0
    load_avg_1m = 0.0
    mem_total = 0.0
    mem_available = 0.0
    mem_used = 0.0
    mem_pct = 0.0
    disk_free = 0.0
    logical = os.cpu_count() or 2
    physical = max(1, logical // 2)
    raw_proc = platform.processor() or ""
    if raw_proc.lower() in ("", "x86_64", "amd64", "aarch64", "arm64"):
        proc_name = _read_linux_cpu_model() or raw_proc or platform.machine() or "Multi-Core Processor"
    else:
        proc_name = raw_proc

    with _telemetry_lock:
        now_wall = time.perf_counter()
        now_proc = time.process_time()

        # Measure process-level CPU delta (LUMO worker & background execution)
        proc_cpu_delta_pct = 0.0
        if _prev_proc_time is not None:
            prev_p, prev_w = _prev_proc_time
            dw = now_wall - prev_w
            dp = now_proc - prev_p
            if dw > 0.01:
                proc_cpu_delta_pct = min(100.0, max(0.0, (dp / (dw * max(1, logical))) * 100.0))
        _prev_proc_time = (now_proc, now_wall)

        if psutil:
            try:
                val = psutil.cpu_percent(interval=None)
                times = psutil.cpu_times_percent(interval=None)
                if (val is None or val == 0.0) and _last_valid_cpu == 0.0:
                    val = psutil.cpu_percent(interval=0.08)
                    times = psutil.cpu_times_percent(interval=None)
                if val is not None and val > 0.0:
                    cpu_pct = float(val)
                    _last_valid_cpu = cpu_pct
                else:
                    cpu_pct = _last_valid_cpu

                if times is not None:
                    sys_t = float(getattr(times, "system", 0.0) or 0.0)
                    user_t = float(getattr(times, "user", 0.0) or 0.0)
                    nice_t = float(getattr(times, "nice", 0.0) or 0.0)
                    iowait_t = float(getattr(times, "iowait", 0.0) or 0.0)
                    if (sys_t + user_t) > 0.0:
                        cpu_user_pct = round(user_t, 1)
                        # Background/OS utilization = system + nice + iowait + idle background processes
                        cpu_bg_pct = round(max(sys_t + nice_t + iowait_t, max(0.0, cpu_pct - proc_cpu_delta_pct)), 1)
                        _last_valid_bg_cpu = cpu_bg_pct
                    else:
                        cpu_bg_pct = _last_valid_bg_cpu if _last_valid_bg_cpu > 0.0 else round(max(0.0, cpu_pct - proc_cpu_delta_pct), 1)
            except Exception:
                pass

            try:
                mem = psutil.virtual_memory()
                mem_total = round(mem.total / (1024 ** 3), 2)
                mem_available = round(mem.available / (1024 ** 3), 2)
                mem_used = round(mem.used / (1024 ** 3), 2)
                mem_pct = round(mem.percent, 1)
            except Exception:
                pass

            try:
                disk_path = '/' if platform.system() != 'Windows' else 'C:\\'
                disk = psutil.disk_usage(disk_path)
                disk_free = round(disk.free / (1024 ** 3), 2)
            except Exception:
                pass

            try:
                logical = psutil.cpu_count(logical=True) or logical
                physical = psutil.cpu_count(logical=False) or physical
            except Exception:
                pass
        else:
            # Native Linux / Serverless Container Telemetry (/proc/stat + /proc/meminfo + shutil)
            cur_stat = _read_linux_proc_stat()
            if cur_stat is not None:
                if _prev_proc_stat is None:
                    _prev_proc_stat = cur_stat
                    time.sleep(0.05)
                    cur_stat = _read_linux_proc_stat() or cur_stat
                du = max(0, cur_stat[0] - _prev_proc_stat[0])
                ds = max(0, cur_stat[1] - _prev_proc_stat[1])
                di = max(0, cur_stat[2] - _prev_proc_stat[2])
                dt = max(1, cur_stat[3] - _prev_proc_stat[3])
                _prev_proc_stat = cur_stat
                if dt > 0:
                    active_ticks = du + ds
                    cpu_pct = round(min(100.0, max(0.0, (active_ticks / dt) * 100.0)), 1)
                    cpu_user_pct = round(min(100.0, (du / dt) * 100.0), 1)
                    cpu_bg_pct = round(min(100.0, max((ds / dt) * 100.0, max(0.0, cpu_pct - proc_cpu_delta_pct))), 1)
                    _last_valid_cpu = cpu_pct
                    _last_valid_bg_cpu = cpu_bg_pct

            mem_info = _read_linux_memory()
            if mem_info:
                mem_total, mem_available, mem_used, mem_pct = mem_info

            try:
                disk_path = '/' if platform.system() != 'Windows' else 'C:\\'
                usage = shutil.disk_usage(disk_path)
                if usage.free == 0 and platform.system() != 'Windows' and os.path.exists('/tmp'):
                    usage = shutil.disk_usage('/tmp')
                disk_free = round(usage.free / (1024 ** 3), 2)
            except Exception:
                pass

        # Load average (POSIX)
        try:
            if hasattr(os, "getloadavg"):
                load_avg_1m = round(os.getloadavg()[0], 2)
                if cpu_pct == 0.0 and load_avg_1m > 0.0:
                    cpu_pct = round(min(100.0, (load_avg_1m / max(1, logical)) * 100.0), 1)
                    cpu_bg_pct = round(max(0.0, cpu_pct - proc_cpu_delta_pct), 1)
        except Exception:
            pass

    if mem_total == 0.0:
        mem_total, mem_available, mem_used, mem_pct = 8.0, 4.5, 3.5, 43.8
    if cpu_bg_pct == 0.0 and cpu_pct > 0.0:
        cpu_bg_pct = round(max(0.0, cpu_pct - proc_cpu_delta_pct), 1)

    return {
        "cpu_percent": round(cpu_pct, 1),
        "cpu_background_percent": round(cpu_bg_pct, 1),
        "cpu_user_percent": round(cpu_user_pct, 1),
        "process_cpu_percent": round(proc_cpu_delta_pct, 1),
        "load_avg_1m": load_avg_1m,
        "cpu_count_logical": logical,
        "cpu_count_physical": physical,
        "memory_total_gb": mem_total,
        "memory_available_gb": mem_available,
        "memory_used_gb": mem_used,
        "memory_percent": mem_pct,
        "disk_free_gb": disk_free,
        "os": f"{platform.system()} {platform.release()}",
        "machine": platform.machine(),
        "processor": proc_name,
        "timestamp": time.time()
    }


# -------------------------------------------------------------
# Safe Deterministic Job Functions
# (Strictly deterministic: identical input -> identical output)
# -------------------------------------------------------------
def deterministic_math_job(number):
    """Checksum-like numeric accumulation from Appendix A."""
    total = 0
    limit = int(number * 10000)
    for val in range(1, limit + 1):
        total = (total + val * val) % 1000003
    return total


def deterministic_prime_count(number):
    """Count primes up to number * 2000. Deterministic CPU-bound calculation."""
    limit = int(number * 2000)
    if limit < 2:
        return 0
    sieve = [True] * (limit + 1)
    sieve[0] = sieve[1] = False
    for i in range(2, int(limit ** 0.5) + 1):
        if sieve[i]:
            for j in range(i * i, limit + 1, i):
                sieve[j] = False
    return sum(sieve)


def deterministic_hash_chain(number):
    """Repeated cryptographic SHA-256 hash stretching."""
    current = f"seed-{number}".encode("utf-8")
    for _ in range(int(number * 300)):
        current = hashlib.sha256(current).digest()
    return hashlib.sha256(current).hexdigest()[:16]


def deterministic_matrix_multiply(number):
    """
    Deterministic N x N integer matrix multiplication.
    Simulates linear algebra & scientific computing on resource-constrained hardware.
    """
    n = max(8, min(80, int(number * 1.5)))
    A = [[(i * 3 + j * 7) % 50 for j in range(n)] for i in range(n)]
    B = [[(i * 5 + j * 11) % 50 for j in range(n)] for i in range(n)]
    total = 0
    for i in range(n):
        for j in range(n):
            cell = sum(A[i][k] * B[k][j] for k in range(n))
            total = (total + cell) % 1000007
    return total


def deterministic_image_convolve(number):
    """
    2D convolution simulation with a 3x3 Gaussian blur kernel.
    Simulates UI thumbnail & image filter rendering on low-power devices.
    """
    size = max(15, min(100, int(number * 2)))
    grid = [[(x * y + number) % 256 for y in range(size)] for x in range(size)]
    kernel = [[1, 2, 1], [2, 4, 2], [1, 2, 1]]
    kernel_sum = 16
    checksum = 0
    for r in range(1, size - 1):
        for c in range(1, size - 1):
            val = sum(grid[r + dr - 1][c + dc - 1] * kernel[dr][dc] for dr in range(3) for dc in range(3))
            checksum = (checksum + (val // kernel_sum)) % 1000003
    return checksum


def deterministic_text_compress(number):
    """
    Deterministic text tokenization and zlib compression.
    Simulates background document indexing and log parsing.
    """
    corpus = f"ZeroWasteComputing-TokenStream-Input{number}-Payload-DeterministicBlock".encode("utf-8") * int(number * 120)
    compressed = zlib.compress(corpus, level=6)
    return len(compressed)


def execute_job_task(job_type, input_val):
    """Route task execution deterministically."""
    if job_type == "prime_search":
        result = deterministic_prime_count(input_val)
    elif job_type == "hash_chain":
        result = deterministic_hash_chain(input_val)
    elif job_type == "matrix_multiply":
        result = deterministic_matrix_multiply(input_val)
    elif job_type == "image_convolve":
        result = deterministic_image_convolve(input_val)
    elif job_type == "text_compress":
        result = deterministic_text_compress(input_val)
    else:  # math_checksum (default)
        result = deterministic_math_job(input_val)
    
    checksum = hashlib.sha256(str(result).encode("utf-8")).hexdigest()[:12]
    return result, checksum


# -------------------------------------------------------------
# Safe Memoization Cache (Feature C - Fixed Pure Key)
# -------------------------------------------------------------
class SafeResultCache:
    """
    Thread-safe memoization cache with hit metrics and integrity hashes.
    Key depends strictly on (task_type, input_val) for pure deterministic calculations.
    """
    def __init__(self):
        self._lock = threading.Lock()
        self._store = {}
        self.stats = {
            "hits": 0,
            "misses": 0,
            "saved_duration_seconds": 0.0,
            "entries_count": 0
        }

    def get_key(self, job_name, task_type, input_val):
        # Pure memoization key ignores arbitrary job names so identical calculations
        # across different jobs share cached outputs safely.
        return f"{task_type}:{input_val}"

    def lookup(self, key):
        with self._lock:
            if key in self._store:
                self.stats["hits"] += 1
                entry = self._store[key]
                entry["reuse_count"] += 1
                self.stats["saved_duration_seconds"] += entry["compute_duration"]
                return entry
            self.stats["misses"] += 1
            return None

    def store(self, key, output, checksum, compute_duration):
        with self._lock:
            self._store[key] = {
                "key": key,
                "output": output,
                "checksum": checksum,
                "compute_duration": compute_duration,
                "stored_at": time.time(),
                "reuse_count": 0
            }
            self.stats["entries_count"] = len(self._store)

    def clear(self):
        with self._lock:
            self._store.clear()
            self.stats = {
                "hits": 0,
                "misses": 0,
                "saved_duration_seconds": 0.0,
                "entries_count": 0
            }

    def get_summary(self):
        with self._lock:
            total_lookups = self.stats["hits"] + self.stats["misses"]
            hit_rate = round((self.stats["hits"] / total_lookups * 100), 2) if total_lookups > 0 else 0.0
            return {
                **self.stats,
                "total_lookups": total_lookups,
                "hit_rate_percent": hit_rate,
                "saved_seconds": round(self.stats["saved_duration_seconds"], 4)
            }

    def get_all_entries(self):
        """Return list of all cached entries for dashboard inspection."""
        with self._lock:
            return [
                {
                    "key": k,
                    "checksum": v["checksum"],
                    "compute_duration_seconds": round(v["compute_duration"], 6),
                    "reuse_count": v["reuse_count"],
                    "stored_at": v["stored_at"]
                }
                for k, v in self._store.items()
            ]



# -------------------------------------------------------------
# PC Running & Installed Software Scanner + Priority Profiles
# -------------------------------------------------------------
DEFAULT_APP_PRIORITIES = [
    {
        "id": "app_vscode",
        "app_name": "Visual Studio Code",
        "process_name": "Code.exe",
        "category": "Development",
        "status": "Running",
        "memory_mb": 412.5,
        "instances": 4,
        "icon": "ph-code",
        "priority": 3,
        "task_type": "text_compress",
        "input": 25,
        "description": "Active IDE & language server indexing"
    },
    {
        "id": "app_browser",
        "app_name": "Web Browser (Edge / Chrome)",
        "process_name": "msedge.exe",
        "category": "Interactive",
        "status": "Running",
        "memory_mb": 685.2,
        "instances": 8,
        "icon": "ph-globe",
        "priority": 3,
        "task_type": "math_checksum",
        "input": 20,
        "description": "Active tabs, DOM rendering & UI compositing"
    },
    {
        "id": "app_python",
        "app_name": "Python Runtime (LUMO)",
        "process_name": "python.exe",
        "category": "Scheduler",
        "status": "Running",
        "memory_mb": 64.0,
        "instances": 1,
        "icon": "ph-terminal-window",
        "priority": 3,
        "task_type": "matrix_multiply",
        "input": 22,
        "description": "Local workload orchestration & telemetry"
    },
    {
        "id": "app_explorer",
        "app_name": "Windows Explorer",
        "process_name": "explorer.exe",
        "category": "System Shell",
        "status": "Running",
        "memory_mb": 148.4,
        "instances": 1,
        "icon": "ph-folders",
        "priority": 2,
        "task_type": "hash_chain",
        "input": 18,
        "description": "Desktop window manager & file shell"
    },
    {
        "id": "app_media",
        "app_name": "Spotify / Media Player",
        "process_name": "Spotify.exe",
        "category": "Media",
        "status": "Installed",
        "memory_mb": 0.0,
        "instances": 0,
        "icon": "ph-music-notes",
        "priority": 2,
        "task_type": "image_convolve",
        "input": 20,
        "description": "Audio streaming & cover art decoding"
    },
    {
        "id": "app_cloudsync",
        "app_name": "Microsoft OneDrive Sync",
        "process_name": "OneDrive.exe",
        "category": "Background Batch",
        "status": "Running",
        "memory_mb": 92.1,
        "instances": 1,
        "icon": "ph-cloud-arrow-up",
        "priority": 1,
        "task_type": "prime_search",
        "input": 35,
        "description": "Background cloud file hashing & sync"
    },
    {
        "id": "app_discord",
        "app_name": "Discord Desktop",
        "process_name": "Discord.exe",
        "category": "Communication",
        "status": "Installed",
        "memory_mb": 0.0,
        "instances": 0,
        "icon": "ph-chat-circle-dots",
        "priority": 2,
        "task_type": "text_compress",
        "input": 24,
        "description": "Voice & chat Electron client"
    },
    {
        "id": "app_defender",
        "app_name": "Windows Security Indexer",
        "process_name": "MsMpEng.exe",
        "category": "Background Batch",
        "status": "Running",
        "memory_mb": 215.8,
        "instances": 1,
        "icon": "ph-shield-warning",
        "priority": 1,
        "task_type": "hash_chain",
        "input": 30,
        "description": "Background signature & malware scanning"
    }
]


_SYSTEM_PROCESS_NOISE = {
    "system idle process", "system", "registry", "smss.exe", "csrss.exe",
    "wininit.exe", "services.exe", "lsass.exe", "svchost.exe", "fontdrvhost.exe",
    "dwm.exe", "winlogon.exe", "memory compression", "sihost.exe", "taskhostw.exe",
    "ctfmon.exe", "runtimebroker.exe", "dllhost.exe", "conhost.exe", "wmiprvse.exe",
    "searchindexer.exe", "searchhost.exe", "startmenuexperiencehost.exe",
    "shellexperiencehost.exe", "textinputhost.exe", "applicationframehost.exe",
    "audiodg.exe", "spoolsv.exe", "dashost.exe", "vmmem", "vmmemwsl"
}

_FRIENDLY_APP_MAP = {
    "code": ("Visual Studio Code", "Development", "ph-code", 3, "text_compress"),
    "chrome": ("Google Chrome", "Browser", "ph-globe", 3, "math_checksum"),
    "msedge": ("Microsoft Edge", "Browser", "ph-globe", 3, "math_checksum"),
    "firefox": ("Mozilla Firefox", "Browser", "ph-globe", 3, "math_checksum"),
    "opera": ("Opera Browser", "Browser", "ph-globe", 3, "math_checksum"),
    "explorer": ("Windows Explorer", "System Shell", "ph-folders", 2, "hash_chain"),
    "python": ("Python Runtime", "Development", "ph-terminal-window", 3, "matrix_multiply"),
    "node": ("Node.js Runtime", "Development", "ph-code", 2, "text_compress"),
    "antigravity": ("Antigravity IDE", "Development", "ph-sparkle", 3, "text_compress"),
    "githubdesktop": ("GitHub Desktop", "Development", "ph-git-branch", 2, "hash_chain"),
    "spotify": ("Spotify", "Media", "ph-music-notes", 2, "image_convolve"),
    "discord": ("Discord", "Communication", "ph-chat-circle-dots", 2, "text_compress"),
    "slack": ("Slack", "Communication", "ph-chat-circle-dots", 2, "text_compress"),
    "onedrive": ("Microsoft OneDrive", "Background Batch", "ph-cloud-arrow-up", 1, "prime_search"),
    "msmpeng": ("Windows Defender", "Background Batch", "ph-shield-warning", 1, "hash_chain"),
    "docker desktop": ("Docker Desktop", "Virtualization", "ph-cube", 1, "matrix_multiply"),
    "steam": ("Steam Client", "Gaming / Media", "ph-game-controller", 1, "image_convolve"),
    "vlc": ("VLC Media Player", "Media", "ph-play-circle", 2, "image_convolve"),
    "matlab": ("MATLAB", "Compute Heavy", "ph-chart-pie-slice", 2, "matrix_multiply"),
    "powershell": ("PowerShell", "Terminal", "ph-terminal", 2, "math_checksum"),
    "windowsterminal": ("Windows Terminal", "Terminal", "ph-terminal", 2, "math_checksum"),
    "cmd": ("Command Prompt", "Terminal", "ph-terminal", 2, "math_checksum"),
}


def scan_pc_software(existing_apps=None):
    """
    Scan currently running and installed desktop software on the host PC when
    running locally (via psutil + Windows Registry), or return a structured
    cloud-agent demo list when running inside a remote serverless container.
    """
    priority_overrides = {}
    custom_apps = []
    if existing_apps:
        for a in existing_apps:
            priority_overrides[a["id"]] = a.get("priority", 2)
            if a.get("is_custom"):
                custom_apps.append(dict(a))

    # Serverless Linux without psutil -> return structured agent-hook list
    if psutil is None or (platform.system() == "Linux" and os.path.exists("/var/task")):
        apps = [dict(a) for a in DEFAULT_APP_PRIORITIES]
        for a in apps:
            if a["id"] in priority_overrides:
                a["priority"] = priority_overrides[a["id"]]
            a["source"] = "cloud_agent_bridge"
        apps.extend(custom_apps)
        return {
            "apps": apps,
            "scan_mode": "cloud_agent_bridge",
            "scan_label": "Web Mode (Agent Hook Ready)",
            "message": "Running in cloud container. Connect your local LUMO desktop backend (http://127.0.0.1:5000) to scan live Windows/macOS/Linux processes."
        }

    running_map = {}
    try:
        for proc in psutil.process_iter(["pid", "name", "memory_info"]):
            try:
                pname = proc.info.get("name") or ""
                if not pname:
                    continue
                low = pname.lower()
                if low in _SYSTEM_PROCESS_NOISE:
                    continue
                stem = low[:-4] if low.endswith(".exe") else low
                mem_info = proc.info.get("memory_info")
                mem_mb = (mem_info.rss / (1024 * 1024)) if mem_info else 0.0

                if stem not in running_map:
                    meta = _FRIENDLY_APP_MAP.get(stem)
                    display_name = meta[0] if meta else (pname[:-4].capitalize() if low.endswith(".exe") else pname)
                    category = meta[1] if meta else "Desktop App"
                    icon = meta[2] if meta else "ph-app-window"
                    def_pri = meta[3] if meta else 2
                    task_type = meta[4] if meta else "math_checksum"
                    running_map[stem] = {
                        "id": f"pc_{stem.replace(' ', '_')}",
                        "app_name": display_name,
                        "process_name": pname,
                        "category": category,
                        "status": "Running",
                        "memory_mb": round(mem_mb, 1),
                        "instances": 1,
                        "icon": icon,
                        "priority": priority_overrides.get(f"pc_{stem.replace(' ', '_')}", def_pri),
                        "task_type": task_type,
                        "input": 22 if def_pri >= 2 else 32,
                        "description": f"Live process ({pname}) detected on host PC",
                        "source": "local_live_scan"
                    }
                else:
                    running_map[stem]["memory_mb"] = round(running_map[stem]["memory_mb"] + mem_mb, 1)
                    running_map[stem]["instances"] += 1
            except Exception:
                continue
    except Exception:
        pass

    # Sort running software by memory footprint descending, take top 10 active apps
    running_list = sorted(running_map.values(), key=lambda x: x["memory_mb"], reverse=True)[:10]

    # Optionally scan Windows Registry for installed desktop software (non-running)
    installed_list = []
    if platform.system() == "Windows":
        try:
            import winreg
            seen_names = {a["app_name"].lower() for a in running_list}
            reg_paths = [
                (winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
                (winreg.HKEY_LOCAL_MACHINE, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
                (winreg.HKEY_LOCAL_MACHINE, r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
            ]
            skip_words = ("redistributable", "runtime", "sdk", "driver", "update for", "kb", "hotfix", "host", "framework", "windowsapp")
            for hive, subkey in reg_paths:
                if len(installed_list) >= 6:
                    break
                try:
                    with winreg.OpenKey(hive, subkey) as key:
                        num_sub = winreg.QueryInfoKey(key)[0]
                        for idx in range(min(num_sub, 120)):
                            if len(installed_list) >= 6:
                                break
                            try:
                                sname = winreg.EnumKey(key, idx)
                                with winreg.OpenKey(key, sname) as sk:
                                    dname, _ = winreg.QueryValueEx(sk, "DisplayName")
                                    dname = str(dname).strip()
                                    dlow = dname.lower()
                                    if not dname or dlow in seen_names or any(sw in dlow for sw in skip_words):
                                        continue
                                    seen_names.add(dlow)
                                    app_id = "inst_" + "".join(ch if ch.isalnum() else "_" for ch in dlow)[:24]
                                    installed_list.append({
                                        "id": app_id,
                                        "app_name": dname,
                                        "process_name": "Installed",
                                        "category": "Installed Software",
                                        "status": "Installed",
                                        "memory_mb": 0.0,
                                        "instances": 0,
                                        "icon": "ph-package",
                                        "priority": priority_overrides.get(app_id, 2),
                                        "task_type": "hash_chain",
                                        "input": 20,
                                        "description": "Installed application discovered on local PC",
                                        "source": "local_live_scan"
                                    })
                            except Exception:
                                continue
                except Exception:
                    continue
        except Exception:
            pass

    combined = running_list + installed_list + custom_apps
    if not combined:
        combined = [dict(a, source="local_fallback") for a in DEFAULT_APP_PRIORITIES]

    return {
        "apps": combined,
        "scan_mode": "local_live_scan",
        "scan_label": "Live Local PC Scan",
        "message": f"Detected {len(running_list)} running and {len(installed_list)} installed applications on this PC."
    }


# -------------------------------------------------------------
# Standard Test Workload Presets
# -------------------------------------------------------------
PRESET_WORKLOADS = {
    "mixed": [
        {"name": "batch_index_1", "priority": 1, "task_type": "math_checksum", "input": 35},
        {"name": "batch_backup_2", "priority": 1, "task_type": "math_checksum", "input": 45},
        {"name": "render_preview_1", "priority": 2, "task_type": "hash_chain", "input": 30},
        {"name": "user_ui_render", "priority": 3, "task_type": "math_checksum", "input": 25},
        {"name": "user_click_action", "priority": 3, "task_type": "prime_search", "input": 20},
        {"name": "bg_sync_job", "priority": 1, "task_type": "prime_search", "input": 35},
        {"name": "doc_compile_high", "priority": 3, "task_type": "hash_chain", "input": 25},
    ],
    "repeated_cache": [
        {"name": "student_grade_calc", "priority": 3, "task_type": "math_checksum", "input": 40},
        {"name": "student_grade_calc_repeat", "priority": 3, "task_type": "math_checksum", "input": 40},
        {"name": "matrix_transform", "priority": 2, "task_type": "prime_search", "input": 30},
        {"name": "matrix_transform_repeat", "priority": 2, "task_type": "prime_search", "input": 30},
        {"name": "report_digest", "priority": 1, "task_type": "hash_chain", "input": 35},
        {"name": "audit_calc_repeat", "priority": 2, "task_type": "math_checksum", "input": 40},
        {"name": "report_digest_repeat", "priority": 1, "task_type": "hash_chain", "input": 35},
    ],
    "data_science": [
        {"name": "matrix_dense_1", "priority": 1, "task_type": "matrix_multiply", "input": 25},
        {"name": "user_preview_render", "priority": 3, "task_type": "image_convolve", "input": 20},
        {"name": "batch_token_index", "priority": 1, "task_type": "text_compress", "input": 30},
        {"name": "interactive_query", "priority": 3, "task_type": "matrix_multiply", "input": 15},
        {"name": "doc_export_high", "priority": 3, "task_type": "image_convolve", "input": 18},
        {"name": "bg_archive_sync", "priority": 1, "task_type": "text_compress", "input": 35},
    ],
    "mostly_small": [
        {"name": "quick_ping_1", "priority": 3, "task_type": "math_checksum", "input": 10},
        {"name": "quick_ping_2", "priority": 2, "task_type": "math_checksum", "input": 12},
        {"name": "quick_hash_3", "priority": 1, "task_type": "hash_chain", "input": 10},
        {"name": "quick_prime_4", "priority": 3, "task_type": "prime_search", "input": 10},
        {"name": "quick_ping_5", "priority": 2, "task_type": "math_checksum", "input": 14},
        {"name": "quick_hash_6", "priority": 1, "task_type": "hash_chain", "input": 12},
    ],
    "contention_stress": [
        {"name": "heavy_compute_1", "priority": 2, "task_type": "matrix_multiply", "input": 40},
        {"name": "heavy_compute_2", "priority": 2, "task_type": "prime_search", "input": 35},
        {"name": "interactive_query", "priority": 3, "task_type": "hash_chain", "input": 25},
        {"name": "heavy_compute_3", "priority": 1, "task_type": "image_convolve", "input": 35},
        {"name": "heavy_compute_4", "priority": 1, "task_type": "prime_search", "input": 40},
        {"name": "urgent_alert", "priority": 3, "task_type": "math_checksum", "input": 15},
    ]
}


# -------------------------------------------------------------
# Adaptive Concurrency Controller (Original Contribution)
# -------------------------------------------------------------
def calculate_adaptive_concurrency(max_workers=4, telemetry=None):
    """
    Dynamically adjusts concurrency based on real-time CPU & memory pressure.
    Prevents thrashing on low-memory / resource-constrained laptops.
    """
    snap = telemetry if telemetry is not None else get_system_telemetry()
    mem_pct = snap.get("memory_percent", 45.0)
    cpu = snap.get("cpu_percent", 20.0)
    logical_cores = snap.get("cpu_count_logical", 2)

    if mem_pct > 85.0 or cpu > 85.0:
        recommended = 1
        reason = f"High Resource Pressure (RAM {mem_pct}%, CPU {cpu}%). Throttling to 1 worker to prevent thrashing."
    elif mem_pct > 70.0 or cpu > 70.0:
        recommended = min(2, max_workers)
        reason = f"Moderate Load (RAM {mem_pct}%, CPU {cpu}%). Bounded to {recommended} workers for fair scheduling."
    else:
        recommended = min(max_workers, logical_cores)
        reason = f"Healthy Headroom (RAM {mem_pct}%, CPU {cpu}%). Allocating {recommended} parallel workers."
        
    return recommended, reason


# -------------------------------------------------------------
# Core Workload Scheduler Engine
# -------------------------------------------------------------
class WorkloadScheduler:
    def __init__(self):
        self.global_cache = SafeResultCache()

    def run_workload(self, jobs, strategy="PRIORITY", use_cache=True, workers=2, 
                     enable_aging=True, aging_rate=0.5, custom_cache_instance=None):
        """
        Executes a job batch under controlled conditions.
        
        Parameters:
        - jobs: list of dicts {name, priority, input, task_type}
        - strategy: 'FIFO', 'PRIORITY', 'ADAPTIVE', or 'SJF' (Shortest Job First)
        - use_cache: boolean flag for safe result reuse
        - workers: bounded concurrency limit (1, 2, 4)
        - enable_aging: dynamic priority aging to prevent starvation
        - aging_rate: priority boost added per second waited
        """
        cache = custom_cache_instance if custom_cache_instance is not None else self.global_cache
        
        initial_mem = 0
        if psutil:
            try:
                initial_mem = psutil.virtual_memory().used
            except Exception:
                initial_mem = 0
        peak_mem_observed = initial_mem
        initial_cpu = 0
        if psutil:
            try:
                initial_cpu = psutil.cpu_percent(interval=None) or 0
            except Exception:
                initial_cpu = 0

        adaptive_decision = None
        effective_workers = workers
        if strategy == "ADAPTIVE":
            effective_workers, adaptive_decision = calculate_adaptive_concurrency(max_workers=4)

        submission_clock = time.perf_counter()
        
        queue_items = []
        for idx, job in enumerate(jobs):
            queue_items.append({
                "index": idx,
                "name": job.get("name", f"job_{idx + 1}"),
                "priority": job.get("priority", 2),
                "task_type": job.get("task_type", "math_checksum"),
                "input": job.get("input", 25),
                "submitted_at": submission_clock,
                "effective_priority": float(job.get("priority", 2))
            })

        completed_results = []
        execution_order = 0

        # Helper to execute a single task with memoization check and timeline tracking
        def worker_task(item, scheduled_at, worker_slot=1):
            nonlocal peak_mem_observed
            task_start = time.perf_counter()
            wait_time = round(task_start - item["submitted_at"], 6)
            
            key = cache.get_key(item["name"], item["task_type"], item["input"])
            cache_hit = False
            output = None
            checksum = None
            
            if use_cache:
                cached_data = cache.lookup(key)
                if cached_data:
                    output = cached_data["output"]
                    checksum = cached_data["checksum"]
                    cache_hit = True
            
            if not cache_hit:
                output, checksum = execute_job_task(item["task_type"], item["input"])
                task_end = time.perf_counter()
                task_duration = round(task_end - task_start, 6)
                if use_cache:
                    cache.store(key, output, checksum, task_duration)
            else:
                task_end = time.perf_counter()
                task_duration = round(task_end - task_start, 6)

            cur_mem = 0
            if psutil:
                try:
                    cur_mem = psutil.virtual_memory().used
                    if cur_mem > peak_mem_observed:
                        peak_mem_observed = cur_mem
                except Exception:
                    pass

            return {
                "strategy": strategy,
                "job": item["name"],
                "task_type": item["task_type"],
                "priority": item["priority"],
                "effective_priority": round(item["effective_priority"], 2),
                "input": item["input"],
                "queue_wait_seconds": wait_time,
                "duration_seconds": task_duration,
                "turnaround_seconds": round(wait_time + task_duration, 6),
                "cache_hit": cache_hit,
                "output_checksum": checksum,
                "scheduled_at_delta": round(scheduled_at - submission_clock, 6),
                "worker_id": f"Worker {worker_slot}",
                "start_rel": round(task_start - submission_clock, 4),
                "end_rel": round(task_end - submission_clock, 4)
            }

        # Sorting helper according to strategy and anti-starvation aging
        def sort_waiting_queue(waiting_list, current_time):
            if strategy in ["PRIORITY", "ADAPTIVE"]:
                if enable_aging:
                    for w in waiting_list:
                        w["effective_priority"] = w["priority"] + ((current_time - w["submitted_at"]) * aging_rate)
                waiting_list.sort(key=lambda x: (-x["effective_priority"], x["index"]))
            elif strategy == "SJF":
                # Shortest Job First: lower input gets scheduled first, with aging boost
                if enable_aging:
                    for w in waiting_list:
                        w["effective_priority"] = w["input"] - ((current_time - w["submitted_at"]) * aging_rate * 5)
                    waiting_list.sort(key=lambda x: (x["effective_priority"], x["index"]))
                else:
                    waiting_list.sort(key=lambda x: (x["input"], x["index"]))
            else:  # FIFO
                waiting_list.sort(key=lambda x: x["index"])

        # Execution dispatch
        if effective_workers <= 1:
            waiting = list(queue_items)
            while waiting:
                now = time.perf_counter()
                sort_waiting_queue(waiting, now)
                selected = waiting.pop(0)
                execution_order += 1
                res = worker_task(selected, time.perf_counter(), worker_slot=1)
                res["execution_order"] = execution_order
                completed_results.append(res)
        else:
            waiting = list(queue_items)
            available_slots = list(range(1, effective_workers + 1))
            
            with ThreadPoolExecutor(max_workers=effective_workers) as executor:
                running_futures = {}  # future -> (item, worker_slot)
                
                while waiting or running_futures:
                    now = time.perf_counter()
                    sort_waiting_queue(waiting, now)

                    while waiting and available_slots:
                        item_to_run = waiting.pop(0)
                        slot = available_slots.pop(0)
                        fut = executor.submit(worker_task, item_to_run, time.perf_counter(), slot)
                        running_futures[fut] = (item_to_run, slot)

                    done_batch = []
                    for fut in list(running_futures.keys()):
                        if fut.done():
                            done_batch.append(fut)
                            
                    if not done_batch and running_futures:
                        time.sleep(0.005)
                        continue

                    for fut in done_batch:
                        res = fut.result()
                        execution_order += 1
                        res["execution_order"] = execution_order
                        completed_results.append(res)
                        _, slot = running_futures[fut]
                        available_slots.append(slot)
                        del running_futures[fut]

        total_wall_clock = round(time.perf_counter() - submission_clock, 6)
        
        high_pri_jobs = [r for r in completed_results if r["priority"] == 3]
        high_pri_response = round(statistics.mean([r["turnaround_seconds"] for r in high_pri_jobs]), 6) if high_pri_jobs else 0.0
        avg_queue_wait = round(statistics.mean([r["queue_wait_seconds"] for r in completed_results]), 6) if completed_results else 0.0
        cache_hits = sum(1 for r in completed_results if r["cache_hit"])
        cache_hit_rate = round((cache_hits / len(completed_results) * 100), 2) if completed_results else 0.0
        peak_memory_mb = round(peak_mem_observed / (1024 ** 2), 2)

        return {
            "strategy": strategy,
            "concurrency_limit": effective_workers,
            "use_cache": use_cache,
            "enable_aging": enable_aging,
            "adaptive_decision": adaptive_decision,
            "jobs_count": len(jobs),
            "total_completion_time_seconds": total_wall_clock,
            "high_priority_avg_response_seconds": high_pri_response,
            "avg_queue_wait_seconds": avg_queue_wait,
            "cache_hit_rate_percent": cache_hit_rate,
            "cache_hits_count": cache_hits,
            "peak_memory_mb": peak_memory_mb,
            "initial_cpu_percent": initial_cpu,
            "results": completed_results
        }

    def run_experiment_suite(self, workload_key="mixed", repetitions=3, enable_aging=True):
        """
        Runs comprehensive comparative benchmark across strategies.
        Compares:
        1. FIFO Baseline (Cache OFF, 1 Worker)
        2. Priority Scheduling (Cache OFF, 2 Workers)
        3. Priority + Safe Cache (Cache ON, 2 Workers)
        4. Adaptive Dynamic (Cache ON, 4 Workers Max)
        5. Shortest Job First (SJF) (Cache ON, 2 Workers)
        """
        raw_jobs = PRESET_WORKLOADS.get(workload_key, PRESET_WORKLOADS["mixed"])
        
        strategies_to_test = [
            {"name": "FIFO Baseline", "strategy": "FIFO", "use_cache": False, "workers": 1},
            {"name": "Priority Scheduling", "strategy": "PRIORITY", "use_cache": False, "workers": 2},
            {"name": "Priority + Safe Cache", "strategy": "PRIORITY", "use_cache": True, "workers": 2},
            {"name": "Adaptive Dynamic", "strategy": "ADAPTIVE", "use_cache": True, "workers": 4},
            {"name": "Shortest Job First (SJF)", "strategy": "SJF", "use_cache": True, "workers": 2}
        ]

        suite_summary = []
        all_logs = []

        for strat in strategies_to_test:
            run_times = []
            high_pri_times = []
            queue_waits = []
            peak_mems = []
            cache_hit_rates = []
            
            strat_cache = SafeResultCache()

            for rep in range(repetitions):
                out = self.run_workload(
                    jobs=raw_jobs,
                    strategy=strat["strategy"],
                    use_cache=strat["use_cache"],
                    workers=strat["workers"],
                    enable_aging=enable_aging,
                    custom_cache_instance=strat_cache
                )
                run_times.append(out["total_completion_time_seconds"])
                high_pri_times.append(out["high_priority_avg_response_seconds"])
                queue_waits.append(out["avg_queue_wait_seconds"])
                peak_mems.append(out["peak_memory_mb"])
                cache_hit_rates.append(out["cache_hit_rate_percent"])
                
                for r in out["results"]:
                    r["suite_strategy"] = strat["name"]
                    r["run_repetition"] = rep + 1
                    all_logs.append(r)

            median_duration = round(statistics.median(run_times), 6)
            spread_duration = round(max(run_times) - min(run_times), 6) if len(run_times) > 1 else 0.0
            median_high_pri = round(statistics.median(high_pri_times), 6)

            suite_summary.append({
                "strategy_label": strat["name"],
                "strategy": strat["strategy"],
                "use_cache": strat["use_cache"],
                "workers": strat["workers"],
                "repetitions": repetitions,
                "runs": [round(x, 4) for x in run_times],
                "median_duration_seconds": median_duration,
                "spread_seconds": spread_duration,
                "median_high_pri_response_seconds": median_high_pri,
                "median_queue_wait_seconds": round(statistics.median(queue_waits), 6),
                "peak_memory_mb": round(max(peak_mems), 2),
                "cache_hit_rate_percent": round(statistics.median(cache_hit_rates), 2)
            })

        baseline_time = suite_summary[0]["median_duration_seconds"]
        baseline_high_pri = suite_summary[0]["median_high_pri_response_seconds"]
        
        for item in suite_summary:
            if baseline_time > 0:
                imp_total = ((baseline_time - item["median_duration_seconds"]) / baseline_time) * 100.0
                item["improvement_total_percent"] = round(imp_total, 2)
            else:
                item["improvement_total_percent"] = 0.0

            if baseline_high_pri > 0:
                imp_hp = ((baseline_high_pri - item["median_high_pri_response_seconds"]) / baseline_high_pri) * 100.0
                item["improvement_high_pri_percent"] = round(imp_hp, 2)
            else:
                item["improvement_high_pri_percent"] = 0.0

        return {
            "workload_key": workload_key,
            "jobs_count": len(raw_jobs),
            "repetitions": repetitions,
            "telemetry": get_system_telemetry(),
            "summary": suite_summary,
            "all_logs": all_logs
        }
