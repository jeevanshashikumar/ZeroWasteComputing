@echo off
setlocal
cd /d "%~dp0"
title LUMO - PC Installer ^& Launcher
color 0A

echo ======================================================================
echo                   LUMO - DESKTOP INSTALLER ^& LAUNCHER
echo      Intelligent Workload Scheduler, PC Priority ^& CPU Telemetry
echo ======================================================================
echo.

:: Discover Python (avoids Windows Store alias)
set "PYTHON_CMD="

if exist "%LOCALAPPDATA%\Python\bin\python.exe" (
    set "PYTHON_CMD=%LOCALAPPDATA%\Python\bin\python.exe"
    goto :PYTHON_FOUND
)
if exist "%USERPROFILE%\AppData\Local\Python\bin\python.exe" (
    set "PYTHON_CMD=%USERPROFILE%\AppData\Local\Python\bin\python.exe"
    goto :PYTHON_FOUND
)
for /d %%D in ("%LOCALAPPDATA%\Programs\Python\Python3*" "C:\Python3*" "%ProgramFiles%\Python3*") do (
    if exist "%%D\python.exe" (
        set "PYTHON_CMD=%%D\python.exe"
        goto :PYTHON_FOUND
    )
)
where py.exe >nul 2>&1
if not errorlevel 1 (
    py -c "import sys" >nul 2>&1
    if not errorlevel 1 (
        set "PYTHON_CMD=py"
        goto :PYTHON_FOUND
    )
)
where python.exe >nul 2>&1
if not errorlevel 1 (
    python -c "import sys" >nul 2>&1
    if not errorlevel 1 (
        set "PYTHON_CMD=python"
        goto :PYTHON_FOUND
    )
)

echo [ERROR] Python 3.10+ was not found on this PC.
echo Please install Python from https://www.python.org/downloads/
echo (Check "Add Python to PATH" during setup) and run this file again.
pause
exit /b 1

:PYTHON_FOUND
echo [1/4] Python found: %PYTHON_CMD%
"%PYTHON_CMD%" --version

echo.
echo [2/4] Setting up local virtual environment (.venv)...
if not exist ".venv\Scripts\python.exe" (
    "%PYTHON_CMD%" -m venv .venv
)
if exist ".venv\Scripts\python.exe" (
    set "VENV_PY=%~dp0.venv\Scripts\python.exe"
) else (
    set "VENV_PY=%PYTHON_CMD%"
)

echo.
echo [3/4] Installing required PC packages (Flask, psutil)...
"%VENV_PY%" -c "import flask, psutil" >nul 2>&1
if errorlevel 1 (
    "%VENV_PY%" -m pip install --upgrade pip --quiet
    "%VENV_PY%" -m pip install "Flask>=3.0.0" "psutil>=5.9.0"
) else (
    echo All dependencies already installed.
)

:: Optional Desktop Shortcut creation (safe, non-admin)
powershell -NoProfile -Command "try { $ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\LUMO.lnk'); $s.TargetPath = '%~f0'; $s.WorkingDirectory = '%~dp0'; $s.Description = 'Launch LUMO Control Center'; $s.Save() } catch {}" >nul 2>&1

echo.
echo [4/4] Launching LUMO Control Center at http://127.0.0.1:5000 ...
start "" "http://127.0.0.1:5000"
echo.
echo ======================================================================
echo   LUMO is running locally! Press Ctrl+C in this window to stop.
echo   A Desktop shortcut (LUMO) has also been created for quick launch.
echo ======================================================================
echo.
"%VENV_PY%" app.py

pause
