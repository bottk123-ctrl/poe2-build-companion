@echo off
rem Duelist leveling tracker: sync server + browser page
cd /d "%~dp0"
start "" pythonw "server.py"
ping 127.0.0.1 -n 2 >nul
start "" "http://127.0.0.1:8765/"

