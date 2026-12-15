"""
LUMO - Web Application Server
Flask backend serving the LUMO workload scheduler, priority manager,
real-time CPU & background telemetry, and settings control center.
"""

import os
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

import io
from flask import Flask, render_template, jsonify, request, send_file

try:
    from engine import (
        WorkloadScheduler,
        get_system_telemetry,
        PRESET_WORKLOADS,
        scan_pc_software,
        calculate_adaptive_concurrency
    )
except ImportError:
    from .engine import (
        WorkloadScheduler,
        get_system_telemetry,
        PRESET_WORKLOADS,
        scan_pc_software,
        calculate_adaptive_concurrency
    )

app = Flask(
    __name__,
    static_folder=os.path.join(BASE_DIR, "static"),
    template_folder=os.path.join(BASE_DIR, "templates")
)
application = app

# Initialize central scheduler
scheduler = WorkloadScheduler()

# Initial PC software priority list & in-memory execution history
execution_history = []
custom_jobs_queue = list(PRESET_WORKLOADS["mixed"])
_initial_scan = scan_pc_software()
app_priorities = _initial_scan["apps"]
app_scan_meta = {
    "scan_mode": _initial_scan["scan_mode"],
    "scan_label": _initial_scan["scan_label"],
    "message": _initial_scan["message"]
}

# Configurable runtime settings
app_settings = {
    "aging_rate": 0.5,
    "default_concurrency": 2,
    "max_adaptive_workers": 4,
    "theme": "light"
}


def warm_up_history():
    """Pre-populate initial sample execution logs with zero cold-start delay."""
    try:
        sample_records = [
            {
                "strategy": "PRIORITY",
                "job": "Visual Studio Code",
                "task_type": "text_compress",
                "priority": 3,
                "effective_priority": 3.0,
                "input": 25,
                "queue_wait_seconds": 0.0001,
                "duration_seconds": 0.0034,
                "turnaround_seconds": 0.0035,
                "output_checksum": "a8f9c1b2",
                "scheduled_at_delta": 0.0,
                "worker_id": "Worker 1",
                "start_rel": 0.0
            },
            {
                "strategy": "PRIORITY",
                "job": "Web Browser (Edge / Chrome)",
                "task_type": "math_checksum",
                "priority": 3,
                "effective_priority": 3.0,
                "input": 20,
                "queue_wait_seconds": 0.0002,
                "duration_seconds": 0.0021,
                "turnaround_seconds": 0.0023,
                "output_checksum": "3b7e41d8",
                "scheduled_at_delta": 0.001,
                "worker_id": "Worker 2",
                "start_rel": 0.001
            },
            {
                "strategy": "PRIORITY",
                "job": "Microsoft OneDrive Sync",
                "task_type": "prime_search",
                "priority": 1,
                "effective_priority": 1.0,
                "input": 35,
                "queue_wait_seconds": 0.0040,
                "duration_seconds": 0.0082,
                "turnaround_seconds": 0.0122,
                "output_checksum": "7c2f9a10",
                "scheduled_at_delta": 0.002,
                "worker_id": "Worker 1",
                "start_rel": 0.002
            }
        ]
        for r in sample_records:
            execution_history.append(r)
    except Exception as e:
        print("Warm-up notice:", e)


warm_up_history()


@app.route("/")
def index():
    try:
        return render_template("index.html")
    except Exception as e:
        candidates = [
            os.path.join(BASE_DIR, "templates", "index.html"),
            os.path.join(os.path.dirname(os.path.abspath(__file__)), "templates", "index.html"),
            os.path.join(os.getcwd(), "templates", "index.html"),
            "/var/task/templates/index.html"
        ]
        for cand in candidates:
            if os.path.exists(cand):
                try:
                    with open(cand, "r", encoding="utf-8") as f:
                        return f.read(), 200, {"Content-Type": "text/html; charset=utf-8"}
                except Exception:
                    pass
        return f"<h3>LUMO Dashboard Active</h3><p>Notice: {e}</p>", 200


@app.route("/api/telemetry", methods=["GET"])
def api_telemetry():
    """Live system telemetry (CPU, Background CPU, RAM, Disk)."""
    try:
        data = get_system_telemetry()
        adaptive_rec, adaptive_reason = calculate_adaptive_concurrency(
            max_workers=app_settings["max_adaptive_workers"],
            telemetry=data
        )
        return jsonify({
            "status": "success",
            "telemetry": data,
            "adaptive_recommendation": {
                "workers": adaptive_rec,
                "reason": adaptive_reason
            }
        })
    except Exception as err:
        return jsonify({"status": "error", "message": str(err)}), 500


@app.route("/api/telemetry/stress", methods=["POST"])
def api_telemetry_stress():
    """Run a brief safe background CPU burst and return updated live telemetry."""
    try:
        from engine import execute_job_task
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(max_workers=2) as pool:
            futs = [pool.submit(execute_job_task, "prime_search", 40) for _ in range(2)]
            for fut in futs:
                fut.result(timeout=5)
        data = get_system_telemetry()
        adaptive_rec, adaptive_reason = calculate_adaptive_concurrency(
            max_workers=app_settings["max_adaptive_workers"],
            telemetry=data
        )
        return jsonify({
            "status": "success",
            "telemetry": data,
            "adaptive_recommendation": {
                "workers": adaptive_rec,
                "reason": adaptive_reason
            }
        })
    except Exception as err:
        return jsonify({"status": "error", "message": str(err)}), 500


@app.route("/api/presets", methods=["GET"])
def api_presets():
    """Available workload presets."""
    return jsonify({
        "status": "success",
        "presets": PRESET_WORKLOADS,
        "custom_jobs": custom_jobs_queue
    })


@app.route("/api/run-single", methods=["POST"])
def api_run_single():
    """Run a single workload execution under specified strategy."""
    body = request.get_json() or {}
    workload_type = body.get("workload_type", "mixed")
    strategy = body.get("strategy", "PRIORITY").upper()
    workers = int(body.get("workers", 2))
    enable_aging = body.get("enable_aging", True)
    aging_rate = float(body.get("aging_rate", app_settings["aging_rate"]))

    if workload_type == "custom":
        jobs = custom_jobs_queue
    else:
        jobs = PRESET_WORKLOADS.get(workload_type, PRESET_WORKLOADS["mixed"])

    try:
        result = scheduler.run_workload(
            jobs=jobs,
            strategy=strategy,
            use_cache=False,
            workers=workers,
            enable_aging=enable_aging,
            aging_rate=aging_rate
        )

        for item in result["results"]:
            execution_history.insert(0, item)
        if len(execution_history) > 150:
            del execution_history[150:]

        return jsonify({
            "status": "success",
            "result": result
        })
    except Exception as err:
        return jsonify({"status": "error", "message": str(err)}), 500


@app.route("/api/history", methods=["GET"])
def api_history():
    """Recent execution history stream."""
    return jsonify({
        "status": "success",
        "history": execution_history[:40]
    })


@app.route("/api/jobs/add", methods=["POST"])
def api_add_job():
    """Add a custom job to the queue."""
    body = request.get_json() or {}
    name = body.get("name", f"job_{len(custom_jobs_queue) + 1}").strip()
    priority = int(body.get("priority", 2))
    task_type = body.get("task_type", "math_checksum")
    input_val = int(body.get("input", 25))

    new_job = {
        "name": name if name else f"job_{len(custom_jobs_queue) + 1}",
        "priority": min(3, max(1, priority)),
        "task_type": task_type,
        "input": max(1, input_val)
    }
    custom_jobs_queue.append(new_job)

    return jsonify({
        "status": "success",
        "added": new_job,
        "total_custom_jobs": len(custom_jobs_queue)
    })


@app.route("/api/jobs/clear", methods=["POST"])
def api_clear_jobs():
    """Reset custom jobs to default preset."""
    global custom_jobs_queue
    custom_jobs_queue = list(PRESET_WORKLOADS["mixed"])
    return jsonify({"status": "success", "jobs": custom_jobs_queue})


@app.route("/api/settings", methods=["GET", "POST"])
def api_settings():
    """Retrieve or update global scheduler settings."""
    global app_settings
    if request.method == "POST":
        body = request.get_json() or {}
        if "aging_rate" in body:
            app_settings["aging_rate"] = float(body["aging_rate"])
        if "default_concurrency" in body:
            app_settings["default_concurrency"] = int(body["default_concurrency"])
        if "max_adaptive_workers" in body:
            app_settings["max_adaptive_workers"] = int(body["max_adaptive_workers"])
        if "theme" in body and body["theme"] in ["light", "dark", "system"]:
            app_settings["theme"] = body["theme"]
    return jsonify({
        "status": "success",
        "settings": app_settings
    })


@app.route("/api/apps/priority", methods=["GET", "POST"])
@app.route("/api/apps/scan", methods=["GET"])
def api_apps_priority():
    """
    Scan running & installed PC applications (or return structured agent-hook list)
    and update user priority designations.
    """
    global app_priorities, app_scan_meta

    if request.method == "GET" and (request.args.get("rescan") == "1" or request.path.endswith("/scan")):
        scan_res = scan_pc_software(existing_apps=app_priorities)
        app_priorities = scan_res["apps"]
        app_scan_meta = {
            "scan_mode": scan_res["scan_mode"],
            "scan_label": scan_res["scan_label"],
            "message": scan_res["message"]
        }

    if request.method == "POST":
        body = request.get_json() or {}

        # Update priority of an application
        if "id" in body and "priority" in body:
            app_id = body["id"]
            new_pri = min(3, max(1, int(body["priority"])))
            for a in app_priorities:
                if a["id"] == app_id:
                    a["priority"] = new_pri
                    break
            app_priorities.sort(key=lambda x: (-x["priority"], x["app_name"]))
            return jsonify({
                "status": "success",
                "apps": app_priorities,
                **app_scan_meta
            })

        # Add a custom software entry
        if body.get("action") == "add_app":
            new_app = {
                "id": f"app_custom_{len(app_priorities) + 1}",
                "app_name": body.get("app_name", "Custom Application").strip(),
                "process_name": body.get("process_name", "custom.exe"),
                "category": body.get("category", "Custom App"),
                "status": "Running",
                "memory_mb": 42.0,
                "instances": 1,
                "icon": body.get("icon", "ph-app-window"),
                "priority": min(3, max(1, int(body.get("priority", 2)))),
                "task_type": body.get("task_type", "math_checksum"),
                "input": max(5, int(body.get("input", 25))),
                "description": body.get("description", "User prioritized workload"),
                "is_custom": True
            }
            app_priorities.insert(0, new_app)
            return jsonify({
                "status": "success",
                "added": new_app,
                "apps": app_priorities,
                **app_scan_meta
            })

        if body.get("action") == "reorder" and "apps" in body:
            app_priorities = body["apps"]
            return jsonify({
                "status": "success",
                "apps": app_priorities,
                **app_scan_meta
            })

    return jsonify({
        "status": "success",
        "apps": app_priorities,
        **app_scan_meta
    })


@app.route("/api/apps/reset", methods=["POST"])
def api_apps_reset():
    """Rescan PC software and reset application priorities to defaults."""
    global app_priorities, app_scan_meta
    scan_res = scan_pc_software(existing_apps=None)
    app_priorities = scan_res["apps"]
    app_scan_meta = {
        "scan_mode": scan_res["scan_mode"],
        "scan_label": scan_res["scan_label"],
        "message": scan_res["message"]
    }
    return jsonify({
        "status": "success",
        "apps": app_priorities,
        **app_scan_meta
    })


@app.route("/api/apps/run", methods=["POST"])
def api_apps_run():
    """
    Executes a workload batch representing configured applications
    in accordance with their designated priorities.
    """
    body = request.get_json() or {}
    strategy = body.get("strategy", "PRIORITY").upper()
    workers = int(body.get("workers", app_settings["default_concurrency"]))
    enable_aging = body.get("enable_aging", True)
    aging_rate = float(body.get("aging_rate", app_settings["aging_rate"]))

    jobs = [
        {
            "name": a["app_name"],
            "priority": a["priority"],
            "task_type": a["task_type"],
            "input": a["input"],
            "category": a.get("category", "App")
        }
        for a in app_priorities
    ]

    result = scheduler.run_workload(
        jobs=jobs,
        strategy=strategy,
        use_cache=False,
        workers=workers,
        enable_aging=enable_aging,
        aging_rate=aging_rate
    )

    for item in result["results"]:
        execution_history.insert(0, item)
    if len(execution_history) > 150:
        del execution_history[150:]

    return jsonify({
        "status": "success",
        "result": result
    })


@app.route("/api/activity/clear", methods=["POST"])
def api_activity_clear():
    """Clear execution history stream."""
    global execution_history
    execution_history.clear()
    return jsonify({"status": "success", "message": "Activity log cleared"})


@app.route("/download-project-zip", methods=["GET"])
@app.route("/download-pc-app", methods=["GET"])
def download_project_zip():
    """Download the clean LUMO PC installer bundle as a ZIP file."""
    import zipfile
    from pathlib import Path

    base_dir = Path(__file__).resolve().parent
    memory_file = io.BytesIO()

    whitelist_files = [
        "app.py",
        "engine.py",
        "INSTALL_AND_RUN_LUMO.bat",
        "install_and_run_lumo.sh",
        "README.md",
        "templates/index.html",
        "static/app.js",
        "static/style.css",
    ]

    with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zf:
        for rel in whitelist_files:
            fp = base_dir / rel
            if not fp.is_file() and rel.startswith("static/"):
                fp = base_dir / "public" / rel
            if fp.is_file():
                zf.write(fp, f"LUMO_PC_App/{rel}")

        # Include PC-complete requirements.txt (Flask + psutil for live PC scanning)
        zf.writestr("LUMO_PC_App/requirements.txt", "Flask>=3.0.0\npsutil>=5.9.0\n")

        # Include quick PC setup README inside the ZIP
        zf.writestr(
            "LUMO_PC_App/QUICK_START_PC.txt",
            "LUMO - Desktop Setup Guide\n"
            "===========================\n\n"
            "Windows:\n"
            "  1. Extract this entire LUMO_PC_App folder.\n"
            "  2. Double-click INSTALL_AND_RUN_LUMO.bat\n"
            "     (Automatically installs Flask & psutil, creates a Desktop shortcut, and opens http://127.0.0.1:5000)\n\n"
            "macOS / Linux:\n"
            "  1. Extract this folder and open Terminal inside it.\n"
            "  2. Run: bash install_and_run_lumo.sh\n"
        )

    memory_file.seek(0)
    return send_file(
        memory_file,
        mimetype="application/zip",
        as_attachment=True,
        download_name="LUMO_PC_App.zip"
    )


@app.after_request
def add_local_agent_cors(response):
    """Allow local PC LUMO agent API requests from the hosted web frontend."""
    if request.path.startswith("/api/"):
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


if __name__ == "__main__":
    print("LUMO Dashboard starting on http://localhost:5000 ...")
    app.run(host="127.0.0.1", port=5000, debug=False)
