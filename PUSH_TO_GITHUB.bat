@echo off
setlocal
cd /d "%~dp0"
echo ========================================================
echo   ZERO-WASTE COMPUTING - GIT COMMIT ^& PUSH HELPER
echo ========================================================
echo.
git status
echo.
set /p COMMIT_MSG="Enter commit message (or press Enter for default): "
if "%COMMIT_MSG%"=="" set COMMIT_MSG="Update Zero-Waste Computing features and telemetry"

echo Staging changes...
git add .

echo Creating commit...
git commit -m "%COMMIT_MSG%"

echo Pushing to GitHub...
git push origin main

echo.
echo Process complete.
pause
