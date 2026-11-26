@echo off
setlocal EnableExtensions
title NextCode - Modelo local (opcional)

cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\local-model.ps1" %*
if errorlevel 1 (
  echo.
  echo Falha ao configurar o modelo local.
  pause
  exit /b 1
)
echo.
pause
exit /b 0
