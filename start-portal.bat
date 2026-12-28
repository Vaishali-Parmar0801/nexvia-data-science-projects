@echo off
rem Starts the portal on your laptop. Double-click this file.
rem The first start takes a few minutes, because it installs what the portal needs.
cd /d "%~dp0portal"

if not exist "backend\.venv\Scripts\python.exe" (
  echo Installing the Python packages...
  python -m venv backend\.venv || goto failed
  backend\.venv\Scripts\python -m pip install -r backend\requirements-dev.txt || goto failed
)
if not exist "frontend\node_modules" (
  echo Installing the website packages...
  pushd frontend
  call npm install || goto failed
  popd
)

start "Portal API" /d backend cmd /k ".venv\Scripts\python -m uvicorn main:app --port 8000"
start "Portal website" /d frontend cmd /k "npm run dev -- --open"
echo The portal opens in your browser. To stop it, close the two new windows.
exit /b 0

:failed
echo Something went wrong. Check that Python 3.12 or newer and Node.js are installed.
pause
exit /b 1
