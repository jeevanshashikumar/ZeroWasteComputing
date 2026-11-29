# Zero Waste Computing - PowerShell Launcher (Enhanced)
Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host "            ZERO WASTE COMPUTING - PROTOTYPE LAUNCHER                 " -ForegroundColor Green
Write-Host "   Intelligent Application-Level Workload Scheduler & Benchmark Engine" -ForegroundColor Yellow
Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host ""

$pythonCandidates = @(
    "$env:LOCALAPPDATA\Python\bin\python.exe",
    "$env:USERPROFILE\AppData\Local\Python\bin\python.exe",
    "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe",
    "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe",
    "$env:LOCALAPPDATA\Programs\Python\Python313\python.exe",
    "C:\Python311\python.exe",
    "C:\Python312\python.exe"
)

$pythonExe = $null

foreach ($cand in $pythonCandidates) {
    if (Test-Path $cand) {
        $pythonExe = $cand
        break
    }
}

if (-not $pythonExe) {
    $pyCheck = Get-Command py.exe -ErrorAction SilentlyContinue
    if ($pyCheck) { $pythonExe = "py.exe" }
}

if (-not $pythonExe) {
    $pyCheck = Get-Command python.exe -ErrorAction SilentlyContinue
    if ($pyCheck) { $pythonExe = "python.exe" }
}

if (-not $pythonExe) {
    Write-Host "[ERROR] Python is not found. Please install Python 3.10+ from python.org" -ForegroundColor Red
    Pause
    exit 1
}

Write-Host "[1/3] Using Python: $pythonExe" -ForegroundColor Green
& $pythonExe --version

Write-Host "[2/3] Checking dependencies..." -ForegroundColor Cyan
try {
    & $pythonExe -c "import flask, psutil"
    Write-Host "Dependencies verified." -ForegroundColor Green
} catch {
    Write-Host "Installing dependencies..." -ForegroundColor Yellow
    & $pythonExe -m pip install -r requirements.txt --quiet
}

Write-Host "[3/3] Opening browser at http://localhost:5000 and starting server..." -ForegroundColor Green
Start-Process "http://localhost:5000"

Write-Host ""
Write-Host "Server running at http://localhost:5000 - Press Ctrl+C to stop." -ForegroundColor Cyan
Write-Host ""
& $pythonExe app.py
