@echo off
setlocal
cd /d "%~dp0"

set "UPDATER=%~dp0setup\scripts\autoupdate.ps1"
if not exist "%UPDATER%" (
  echo NextCode updater is missing: "%UPDATER%"
  if not defined CI pause
  exit /b 1
)

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%UPDATER%" %*
if errorlevel 1 (
  if not defined CI pause
  exit /b 1
)

rem Double-clicked without arguments: keep the window up so the result is readable.
if "%~1"=="" if not defined CI pause
exit /b 0
