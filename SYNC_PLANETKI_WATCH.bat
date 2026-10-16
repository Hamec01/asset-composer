@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\sync-planetki.ps1" -Watch %*
pause
