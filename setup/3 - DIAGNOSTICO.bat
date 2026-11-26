@echo off
setlocal EnableExtensions
title NextCode - Diagnostico (comunidade)

cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\doctor.ps1" -Fix -ApiUrl "https://nextcode-by-speed7xiss.onrender.com/manifest.json"
echo.
pause
exit /b 0
