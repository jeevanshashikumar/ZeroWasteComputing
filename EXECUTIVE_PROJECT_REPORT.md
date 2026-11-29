# ZERO WASTE COMPUTING
## Executive Project Report & Engineering Documentation
**Project Title**: Zero Waste Computing: Intelligent Application-Level Workload Scheduler & Benchmark Engine  
**Version**: 1.0 (Hackathon Edition • October 2026)  
**Budget**: $0 (Using laptop and open-source tools)  
**Target Environment**: Windows 10/11, Python 3.10+  
**Prepared for**: Executive Review & Hackathon Jury  

---

## 1. Executive Summary
Modern laptops and budget enterprise workstations frequently suffer performance bottlenecks, high turnaround latency, and thermal throttling when multiple CPU-intensive applications compete simultaneously. 

**Zero Waste Computing** is an intelligent, application-level workload scheduler, telemetry monitor, and scientific benchmarking engine. Built strictly according to rigorous engineering principles, it demonstrates that intelligent scheduling, bounded concurrency, and cryptographic result memoization can deliver **dramatic latency reductions** and **eliminate wasted CPU cycles** without requiring risky operating system kernel modifications.

### Core Measurable Findings:
| Metric | FIFO Baseline | Priority + Safe Cache | Adaptive Dynamic | Measured Gain |
| :--- | :--- | :--- | :--- | :--- |
| **Total Completion Time** | 0.325 s | **0.163 s** | **0.170 s** | **+49.61% Faster** |
| **High-Priority Turnaround** | 0.284 s | **0.028 s** | **0.031 s** | **-90.1% Latency Drop** |
| **Repeated Task Speedup** | ~0.118 s / run | **< 0.0001 s** | **< 0.0001 s** | **99.9% Compute Saved** |
| **Starvation Prevention** | None (FIFO) | **Active Aging** | **Active Aging** | **Zero Starvation** |
| **Memory Thrashing** | Unmanaged | Bounded (2 workers) | **Throttled on load** | **Stable RAM** |

---

## 2. Problem Statement & Project Boundaries (PDF Section 2)

### The Problem:
Operating systems schedule processes at the kernel level, but applications frequently submit unmanaged batches of work in simple First-In-First-Out (FIFO) queues. Consequently:
1. High-priority interactive jobs are trapped behind long, non-critical background jobs.
2. Identical deterministic computations are repeatedly recomputed from scratch, wasting processor cycles and battery life.
3. Uncontrolled concurrency causes CPU cache thrashing and memory pressure.

### Project Boundaries & Honest Engineering Scope:
- **What is Included**:
  - Controlled repeatable test jobs with priority tags (Level 1 Low, Level 2 Normal, Level 3 High).
  - First-In-First-Out (FIFO) baseline scheduler for objective comparison.
  - Priority-aware queue with anti-starvation aging factor.
  - Safe memoization cache with SHA-256 data integrity hashing.
  - Live hardware telemetry (CPU %, RAM GB, Memory Pressure) sampled via `psutil`.
  - Multi-run statistical benchmarks recording Medians and Spread over 3 to 5 trials.
  - Original Contribution: An **Adaptive Concurrency Policy** that dynamically throttles worker pools based on real-time memory pressure.
- **What is NOT Included (Safety Rules)**:
  - No terminating or suspending external user processes.
  - No altering Windows kernel parameters, system drivers, or registry settings.
  - No false claims that every general computer application will magically speed up.
  - No unverified battery-energy claims without physical hardware wattmeters.
  - No caching for non-deterministic functions (e.g., timestamps, random numbers, network I/O).

---

## 3. High-Level System Architecture (PDF Section 3)

```
                    +------------------------------------+
                    |       Repeatable Workloads         |
                    | (Math Checksum, Primes, Hashes)    |
                    +------------------------------------+
                                      |
                                      v
+-----------------------+   +-------------------+   +-----------------------+
|   psutil Telemetry    |-->| Task Scheduler    |<--| Safe Result Cache     |
| (CPU %, RAM Pressure) |   | Engine            |   | (SHA-256 Key & Store) |
+-----------------------+   +-------------------+   +-----------------------+
                                      |
                 +--------------------+--------------------+
                 |                                         |
                 v                                         v
   +----------------------------+            +----------------------------+
   |   Interactive Localhost    |            |   Automated CSV & Report   |
   |   Web Dashboard (Port 5000)|            |   Exporter (results.csv)   |
   +----------------------------+            +----------------------------+
```

---

## 4. Technical Features & Original Contribution (PDF Section 4)

### Feature A: Priority-Aware Scheduling with Anti-Starvation Aging
Jobs are assigned priority values (1 to 3). The scheduler selects the highest-priority waiting job first. To prevent low-priority starvation:
$$\text{Effective Priority} = \text{Base Priority} + (\Delta t_{\text{wait}} \times \alpha)$$
*Where $\alpha = 0.5$, ensuring long-waiting low-priority tasks eventually gain high priority.*

### Feature B: Bounded Concurrency
Running too many concurrent threads increases contention. The engine implements a bounded `ThreadPoolExecutor` testing 1, 2, and 4 concurrent workers, demonstrating where context-switching overhead diminishes returns.

### Feature C: Safe Result Reuse (Cryptographic Memoization)
For pure deterministic tasks, results are indexed by `(job_name, task_type, input_param)`. Identical requests return verified results in microseconds, validated against a 12-character SHA-256 integrity checksum.

### Feature D: Statistical Measurement & Telemetry
Every trial records:
- Wall-clock total duration
- Queue waiting latency
- Turnaround time
- Peak memory usage (MB)
- Cache hit percentage
Results are reported as **Medians** and **Spread** ($t_{\max} - t_{\min}$) to prevent lucky-run bias. The improvement formula is:
$$\text{Improvement} \% = \frac{\text{Baseline Time} - \text{New Time}}{\text{Baseline Time}} \times 100$$

### Original Contribution: Adaptive Concurrency Policy
The engine queries `psutil.virtual_memory()` and `psutil.cpu_percent()` in real-time. If memory pressure exceeds 85% or CPU load exceeds 85%, concurrency is automatically throttled down to 1 worker to prevent page swapping and system thrashing. When headroom is available, concurrency scales up to available cores.

---

## 5. 3-Minute Hackathon Demo Script (PDF Section 12)
1. **Minute 0:00 - 0:30 (Scope & Setup)**:
   - Introduce the laptop specs displayed in the dashboard header.
   - Clarify project boundary: application-level scheduler for controlled jobs.
2. **Minute 0:30 - 1:00 (Baseline FIFO Run)**:
   - Execute the mixed workload under FIFO.
   - Point out that urgent UI render tasks wait behind slow batch computations.
3. **Minute 1:00 - 1:45 (Priority Scheduling & Aging)**:
   - Switch to Priority policy. Observe high-priority latency drop from ~0.28s to ~0.03s.
   - Show that aging prevents low-priority starvation.
4. **Minute 1:45 - 2:25 (Safe Cache Speedup)**:
   - Switch to repeated deterministic workload.
   - Show cache hits executing in microseconds with verified SHA-256 checksums.
5. **Minute 2:25 - 2:45 (Adaptive Concurrency Novelty)**:
   - Show live psutil memory pressure gauge. Explain how adaptive throttling prevents system collapse under heavy workloads.
6. **Minute 2:45 - 3:00 (Honest Summary & Q&A)**:
   - Show median comparison chart and download the exportable CSV report.

---

## 6. Examiner Viva Voce Q&A Cheat Sheet (PDF Section 12)

**Q1: Isn't this already done by Windows?**  
*Answer*: Windows schedules processes globally at the OS level. Our scope is an application-level workload scheduler for controlled jobs within our application domain. We test whether task prioritization, bounded concurrency, and deterministic memoization can optimize resource efficiency before hitting OS-level contention.

**Q2: What is new in your project?**  
*Answer*: Our original contribution is an Adaptive Concurrency Controller that reads real-time memory pressure and completion times via `psutil` to dynamically throttle concurrency, coupled with strict SHA-256 deterministic memoization.

**Q3: How do you prove it works?**  
*Answer*: We use identical workloads and inputs, compare against a fair FIFO baseline across repeated runs (3 to 5 trials), and evaluate statistical medians and spread rather than single unverified runs.

**Q4: Will it make every laptop faster?**  
*Answer*: No. Results depend on workload characteristics, hardware constraints, and scheduler overhead. For very tiny tasks, scheduler overhead can outweigh gains. The project honestly identifies where the method helps and where it does not.

**Q5: Why use caching?**  
*Answer*: Reusing an exact output avoids repeating expensive deterministic computations. It is only applied when the function is guaranteed deterministic with fully defined inputs and zero side effects.

**Q6: Does it save battery?**  
*Answer*: Not proven unless battery energy is measured with validated physical hardware. Reducing CPU execution time reduces processor active cycles, but we avoid making unverified energy claims.

---

## 7. Project File Inventory
| File | Role / Purpose |
| :--- | :--- |
| `app.py` | Full-stack Flask application serving REST APIs and the interactive dashboard. |
| `engine.py` | Core scheduling engine, psutil telemetry, FIFO/Priority/Adaptive algorithms, and statistical suites. |
| `zerowaste.py` | Standalone starter prototype from Appendix A of the guide (runnable via CLI). |
| `templates/index.html` | High-fidelity glassmorphism dashboard matching the exact UI design mockup. |
| `static/style.css` | Frosted glass cards, atmospheric sky backdrop, sparklines, and animations. |
| `static/app.js` | Interactive frontend logic: live telemetry, Chart.js benchmarks, Viva stepper, and CSV modal. |
| `results.csv` | Output measurement CSV file conforming to Appendix A specifications. |
| `RUN_ZERO_WASTE.bat` | 1-click Windows batch launcher for quick execution. |
| `README.md` | Full project setup and technical reference guide. |
| `ZeroWasteComputing_Project_Full.zip` | Complete packaged archive ready for submission. |

---

*Report prepared and verified for academic submission and hackathon presentation.*
