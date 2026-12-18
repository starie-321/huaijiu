@echo off
rem Huai Jiu Kopitiam: start a local web server and open the game in your browser.
rem Double-click this file. Close the window to stop the server.
cd /d "%~dp0"
set PORT=8000
if not "%~1"=="" set PORT=%~1

where py >nul 2>nul && (set PY=py -3) || (
  where python >nul 2>nul && (set PY=python) || (
    echo Python 3 is needed to run the game's local server.
    echo Get it from https://www.python.org/downloads/ and tick "Add Python to PATH".
    pause
    exit /b 1
  )
)

echo Huai Jiu Kopitiam is opening at http://localhost:%PORT%/
echo Keep this window open while you play. Close it to stop.
start "" "http://localhost:%PORT%/"
%PY% -m http.server %PORT% --bind 127.0.0.1
