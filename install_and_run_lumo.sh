#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

echo "======================================================================"
echo "                 LUMO - DESKTOP INSTALLER & LAUNCHER"
echo "    Intelligent Workload Scheduler, PC Priority & CPU Telemetry"
echo "======================================================================"

if command -v python3 >/dev/null 2>&1; then
  PY=python3
elif command -v python >/dev/null 2>&1; then
  PY=python
else
  echo "[ERROR] Python 3.10+ is required. Please install Python 3 first."
  exit 1
fi

echo "[1/4] Using Python: $($PY --version)"

if [ ! -d ".venv" ]; then
  echo "[2/4] Creating virtual environment (.venv)..."
  $PY -m venv .venv
fi

VENV_PY=".venv/bin/python"
echo "[3/4] Installing required packages (Flask, psutil)..."
$VENV_PY -c "import flask, psutil" 2>/dev/null || (
  $VENV_PY -m pip install --upgrade pip --quiet &&
  $VENV_PY -m pip install "Flask>=3.0.0" "psutil>=5.9.0"
)

echo "[4/4] Starting LUMO at http://127.0.0.1:5000 ..."
if command -v open >/dev/null 2>&1; then
  (sleep 1 && open "http://127.0.0.1:5000") &
elif command -v xdg-open >/dev/null 2>&1; then
  (sleep 1 && xdg-open "http://127.0.0.1:5000") &
fi

exec $VENV_PY app.py
