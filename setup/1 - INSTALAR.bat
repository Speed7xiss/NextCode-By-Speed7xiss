@echo off
setlocal EnableExtensions
title NextCode - Instalar (comunidade)

cd /d "%~dp0.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1" -ApiUrl "https://nextcode-by-speed7xiss.onrender.com/manifest.json"
if errorlevel 1 (
  echo.
  echo A instalacao falhou. Leia a mensagem acima e rode de novo.
  pause
  exit /b 1
)
echo.
echo Instalacao concluida. Abra build\NextCode.exe
pause
exit /b 0
