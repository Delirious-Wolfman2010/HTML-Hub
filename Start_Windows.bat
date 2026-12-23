@echo off
cd /d "%~dp0"
start "" "http://localhost:8000"
where python >nul 2>nul && (python server.py) || (py server.py)
pause
