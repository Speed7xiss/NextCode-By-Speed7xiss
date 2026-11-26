@echo off
setlocal EnableExtensions
title NextCode - Atualizar (comunidade)

cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\autoupdate.ps1" -ApiUrl "https://nextcode-by-speed7xiss.onrender.com/manifest.json" %*
if errorlevel 1 (
  echo.
  echo A atualizacao falhou. O engine anterior foi restaurado.
  echo Veja backup\autoupdate.log
  pause
  exit /b 1
)
echo.
pause
exit /b 0
