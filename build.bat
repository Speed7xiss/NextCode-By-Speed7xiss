@echo off
setlocal EnableExtensions
title NextCode Build

rem Run from the folder this script lives in, no matter where it was launched from.
cd /d "%~dp0"
if not defined NEXTCODE_SOURCE_REF set "NEXTCODE_SOURCE_REF=refactor/stability-and-reliability"
if errorlevel 1 (
  echo Could not enter "%~dp0".
  if not defined CI if not defined CI pause
  exit /b 1
)

rem Bun comes from PATH first, then the default install location, and is installed
rem automatically if it is nowhere.
where bun >nul 2>nul
if errorlevel 1 if exist "%USERPROFILE%\.bun\bin\bun.exe" set "PATH=%USERPROFILE%\.bun\bin;%PATH%"
where bun >nul 2>nul
if errorlevel 1 (
  echo Bun is not installed. Installing it...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "irm bun.sh/install.ps1 | iex"
  if errorlevel 1 (
    echo Bun could not be installed automatically. Install it from https://bun.sh
    if not defined CI if not defined CI pause
    exit /b 1
  )
  set "PATH=%USERPROFILE%\.bun\bin;%PATH%"
)
where bun >nul 2>nul
if errorlevel 1 (
  echo Bun did not install correctly. Install it from https://bun.sh and run this again.
  if not defined CI if not defined CI pause
  exit /b 1
)

rem The src tree is the program itself. If the script was copied somewhere without it,
rem pull it back down from GitHub.
if not exist "%~dp0src\package.json" call :fetchsrc
if not exist "%~dp0src\package.json" (
  echo The src folder is missing and could not be restored. Download the whole project
  echo from https://github.com/NextCoder-afk/NextCode- and run this script from its build
  echo location, next to the src folder.
  if not defined CI if not defined CI pause
  exit /b 1
)

cd /d "%~dp0src"
if errorlevel 1 (
  echo Could not enter "%~dp0src".
  if not defined CI if not defined CI pause
  exit /b 1
)

rem The production channel is what names the app "NextCode" and gives it the prod icon and id.
set "OPENCODE_CHANNEL=prod"

echo [1/4] Installing dependencies...
call bun install
if errorlevel 1 goto fail

echo [2/4] Building the bundled CLI...
rem The desktop bundles its own CLI, and a prod build refuses to package without it.
rem OPENCODE_TARGET keeps the CLI build to this machine's target instead of all twelve. The desktop
rem packaging resolves its own target name, so it is cleared again below.
rem
rem The version is stamped into the CLI (--version), the desktop shell, and the User-Agent of every
rem request the app makes, including Console. A build without OPENCODE_VERSION falls back to
rem 0.0.0-<channel>-<timestamp>, which Console reads as 0.0.0 and rejects for the free tier
rem ("opencode 1.18.0 or newer is required"). Stamp the package version instead.
if not defined OPENCODE_VERSION for /f "delims=" %%v in ('bun -e "console.log(require('./package.json').version)"') do set "OPENCODE_VERSION=%%v"
if not defined OPENCODE_VERSION (
  echo Could not read the version from package.json.
  goto fail
)
echo      version %OPENCODE_VERSION%
rem The CLI reports its channel in the User-Agent Console reads, and "prod" is this fork's packaging
rem channel, not a release channel. Build the engine as "latest" so it identifies itself exactly
rem like a stock release; the app is switched back to "prod" for packaging below.
set "OPENCODE_CHANNEL=latest"
set "OPENCODE_TARGET=windows-x64-baseline"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "OPENCODE_TARGET=windows-arm64"
echo      target %OPENCODE_TARGET%
call bun run --cwd packages/cli build --skip-install
if errorlevel 1 goto fail
set "OPENCODE_TARGET="
set "OPENCODE_CHANNEL=prod"

echo [3/4] Building the NextCode app...
call bun run --cwd packages/desktop build
if errorlevel 1 goto fail

echo [4/4] Packaging...
call bun run --cwd packages/desktop pack
if errorlevel 1 goto fail

if not exist "dist\desktop\app" (
  echo Packaging finished without a build to copy. Run build.bat again.
  goto fail
)

set "OUT=%~dp0build"
if not exist "%OUT%" goto outready

rem A running NextCode keeps handles on its own exe and the bundled CLI. Stop
rem only processes launched from this build folder, then retry the removal.
echo      closing NextCode processes running from the old build
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p='%~dp0build'; Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($p,[System.StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>nul

set "TRIES=0"
:rmloop
rmdir /s /q "%OUT%" 2>nul
if not exist "%OUT%" goto outready
set /a TRIES+=1
if %TRIES% LSS 5 (
  ping -n 2 127.0.0.1 >nul
  goto rmloop
)

echo Could not remove "%OUT%". Processes still holding it:
powershell -NoProfile -Command "$p='%~dp0build'; Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($p,[System.StringComparison]::OrdinalIgnoreCase) } | Select-Object ProcessId,Name,ExecutablePath | Format-Table -AutoSize"
goto fail

:outready
mkdir "%OUT%"
xcopy "dist\desktop\app\*" "%OUT%\" /E /I /H /Y >nul
if errorlevel 1 goto fail

rem Ship the CLI engine as its own executable, sharing the same runtime and user data.
if not exist "%OUT%\resources\opencode-cli.exe" (
  echo The bundled CLI engine is missing from the desktop package.
  goto fail
)
copy /Y "%OUT%\resources\opencode-cli.exe" "%OUT%\nextcode.exe" >nul
if errorlevel 1 goto fail

echo.
echo Done. NextCode is in "%OUT%":
for %%f in ("%OUT%\*.exe") do echo   %%~nxf
if not defined CI pause
exit /b 0

:fetchsrc
echo The src folder is missing. Fetching source from the NextCode repository...
set "FETCH_DIR=%TEMP%\NextCode-source-%RANDOM%-%RANDOM%"
where git >nul 2>nul
if not errorlevel 1 (
  git clone --depth 1 --branch "%NEXTCODE_SOURCE_REF%" https://github.com/Speed7xiss/NextCode-By-Speed7xiss.git "%FETCH_DIR%"
  if not errorlevel 1 if exist "%FETCH_DIR%\src\package.json" (
    robocopy "%FETCH_DIR%\src" "%~dp0src" /E /NFL /NDL /NJH /NJS >nul
    if errorlevel 8 (
      echo Failed to copy the source tree.
      rmdir /s /q "%FETCH_DIR%" 2>nul
      exit /b 1
    )
    rmdir /s /q "%FETCH_DIR%" 2>nul
    goto :eof
  )
)
rem Git is unavailable or clone failed: use the same repository's GitHub archive.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $z=Join-Path $env:TEMP ('nextcode-src-' + [guid]::NewGuid().ToString('N') + '.zip'); $d=Join-Path $env:TEMP ('nextcode-unzip-' + [guid]::NewGuid().ToString('N')); try { Invoke-WebRequest 'https://api.github.com/repos/Speed7xiss/NextCode-By-Speed7xiss/zipball/$env:NEXTCODE_SOURCE_REF' -OutFile $z -UseBasicParsing -TimeoutSec 300; Expand-Archive -LiteralPath $z -DestinationPath $d -Force; $root=Get-ChildItem -LiteralPath $d -Directory | Select-Object -First 1; if (-not $root -or -not (Test-Path -LiteralPath (Join-Path $root.FullName 'src\package.json'))) { throw 'Downloaded archive does not contain src/package.json.' }; Copy-Item -LiteralPath (Join-Path $root.FullName 'src') -Destination '%~dp0src' -Recurse -Force; if (-not (Test-Path -LiteralPath '%~dp0src\package.json')) { throw 'Source copy did not complete.' } } finally { Remove-Item -LiteralPath $z,$d -Recurse -Force -ErrorAction SilentlyContinue }"
if errorlevel 1 (
  echo Source download failed. Download the full NextCode repository and retry.
  exit /b 1
)
goto :eof

:fail
echo.
echo Build failed. Fix the error above and run build.bat again.
if not defined CI pause
exit /b 1
