@echo off
rem Double-click this file to start NTNU Linkou Days, then play in the browser window that opens.
cd /d "%~dp0"
set "NODE=node"
if exist "node\node.exe" set "NODE=node\node.exe"
if "%NODE%"=="node" (
  where node >/dev/null 2>nul
  if errorlevel 1 (
    echo.
    echo  Node.js is needed to run this game.
    echo  Install it from https://nodejs.org ^(the LTS version^), then double-click this file again.
    echo.
    pause
    exit /b 1
  )
)
echo.
echo  Starting NTNU Linkou Days...
echo  The game opens in your browser at http://localhost:3000
echo  Keep this window open while you play. Close it to stop the game.
echo.
start "" cmd /c "ping -n 3 127.0.0.1 >/dev/null && start http://localhost:3000"
"%NODE%" server.js 3000
pause
