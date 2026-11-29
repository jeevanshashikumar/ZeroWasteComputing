@echo off
title Zero Waste Computing - Launcher
color 0A

echo ======================================================================
echo             ZERO WASTE COMPUTING - PROTOTYPE LAUNCHER
echo   Intelligent Application-Level Workload Scheduler & Benchmark Engine
echo ======================================================================
echo.

:: Smart Python discovery to avoid broken Windows Store execution aliases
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
    set "PYTHON_CMD=py"
    goto :PYTHON_FOUND
)

where python.exe >nul 2>&1
if not errorlevel 1 (
    set "PYTHON_CMD=python"
    goto :PYTHON_FOUND
)

:PYTHON_NOT_FOUND
echo [ERROR] Python was not found in standard system locations!
echo Please install Python 3.10+ from https://www.python.org/
echo or ensure python is added to your user PATH.
pause
exit /b 1

:PYTHON_FOUND
echo [1/3] Using Python: %PYTHON_CMD%
"%PYTHON_CMD%" --version

echo.
echo [2/3] Verifying dependencies (flask, psutil)...
"%PYTHON_CMD%" -c "import flask, psutil" >nul 2>&1
if errorlevel 1 (
    echo Installing dependencies...
    "%PYTHON_CMD%" -m pip install -r requirements.txt --quiet
) else (
    echo Dependencies verified.
)

echo.
echo [3/3] Opening browser at http://localhost:5000 and starting server...
start "" "http://localhost:5000"

echo.
echo ======================================================================
echo Server is running! Press Ctrl+C in this terminal window to stop.
echo ======================================================================
echo.
"%PYTHON_CMD%" app.py

pause
