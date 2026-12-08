@echo off
setlocal
cd /d "%~dp0"

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Node.js and npm were not found.
  echo Install Node.js 24 or newer, then run this launcher again.
  pause
  exit /b 1
)

npm.cmd run dev:open
pause
