import csv
import hashlib
import time
from pathlib import Path
import psutil

def show_resources():
    """Print a quick snapshot of system resources."""
    cpu = psutil.cpu_percent(interval=1)
    memory = psutil.virtual_memory()
    print("\nSYSTEM SNAPSHOT")
    print("CPU usage:", cpu, "%")
    print("Available RAM:", round(memory.available / (1024 ** 3), 2), "GB")
    return {
        "cpu_percent": cpu,
        "available_ram_gb": round(memory.available / (1024 ** 3), 2),
        "total_ram_gb": round(memory.total / (1024 ** 3), 2),
        "memory_percent": memory.percent
    }

def deterministic_job(number):
    """
    Small repeatable demonstration task.
    Same input produces the same output.
    """
    total = 0
    for value in range(1, number * 10000 + 1):
        total = (total + value * value) % 1000003
    return total

def run_jobs(jobs, strategy="FIFO", use_cache=False, aging_factor=0.5):
    """
    jobs: list of dictionaries with name, priority, input
    strategy: FIFO, PRIORITY, or SJF
    use_cache: reuse exact deterministic outputs (keyed by input value)
    aging_factor: optional weight to prevent starvation
    """
    cache = {}
    results = []
    submission_time = time.perf_counter()
    waiting = [{"index": idx, "job": j, "submitted_at": submission_time} for idx, j in enumerate(jobs)]

    if strategy == "PRIORITY":
        # Higher priority first; original order breaks ties.
        waiting.sort(key=lambda item: (-item["job"]["priority"], item["index"]))
    elif strategy == "SJF":
        # Shortest Job First: lower input size runs first
        waiting.sort(key=lambda item: (item["job"]["input"], item["index"]))

    for item in waiting:
        job = item["job"]
        # Pure deterministic cache key based on the function argument
        cache_key = job["input"]
        started = time.perf_counter()
        queue_wait = round(started - item["submitted_at"], 6)
        cache_hit = False

        if use_cache and cache_key in cache:
            output = cache[cache_key]
            cache_hit = True
        else:
            output = deterministic_job(job["input"])
            if use_cache:
                cache[cache_key] = output

        ended = time.perf_counter()
        duration = round(ended - started, 6)

        results.append({
            "strategy": strategy,
            "job": job["name"],
            "priority": job["priority"],
            "input": job["input"],
            "queue_wait_seconds": queue_wait,
            "duration_seconds": duration,
            "total_turnaround_seconds": round(queue_wait + duration, 6),
            "cache_hit": cache_hit,
            "output_checksum": hashlib.sha256(
                str(output).encode("utf-8")
            ).hexdigest()[:12]
        })

    return results

def save_csv(rows, filename):
    """Save results rows to a CSV file."""
    if not rows:
        print("No results to save.")
        return
    with open(filename, "w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)

def main():
    print("ZERO WASTE COMPUTING - starter prototype (Enhanced)")
    show_resources()
    jobs = [
        {"name": "job_A_init", "priority": 1, "input": 25},
        {"name": "job_B_urgent", "priority": 3, "input": 40},
        {"name": "job_C_normal", "priority": 2, "input": 30},
        {"name": "job_D_repeat", "priority": 2, "input": 25},  # Reuses input 25 from job_A
    ]

    print("\nRunning priority strategy with safe demo cache...")
    rows = run_jobs(jobs, strategy="PRIORITY", use_cache=True)
    for row in rows:
        hit_tag = "[CACHE HIT - 0.000s]" if row["cache_hit"] else "[COMPUTED]"
        print(f" {row['job']:<16} | Pri {row['priority']} | In: {row['input']} | Dur: {row['duration_seconds']:<8}s | {hit_tag} | SHA: {row['output_checksum']}")

    output_file = Path("results.csv")
    save_csv(rows, output_file)
    print("\nSaved results to:", output_file.resolve())
    print("Notice job_D_repeat safely reused identical input 25 from job_A_init in microseconds!")

if __name__ == "__main__":
    main()
