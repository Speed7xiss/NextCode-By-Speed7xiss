#requires -Version 5.1
# One-shot installer for the community bundle.
# Usage: powershell -File install.ps1 [-Bundle zip] [-ApiUrl url] [-InstallWarp]
param(
  [string]$Bundle,
  [string]$ApiUrl,
  [switch]$InstallWarp
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path))
function Step([string]$text) { Write-Host ('[install] ' + $text) -ForegroundColor Cyan }
function Done([string]$text) { Write-Host ('[ok] ' + $text) -ForegroundColor Green }

Step 'checking the local bundle'
if (-not (Test-Path -LiteralPath (Join-Path $root 'AGENTS.md'))) {
  $payload = Join-Path (Split-Path -Parent $PSScriptRoot) 'payload'
  if (-not (Test-Path -LiteralPath (Join-Path $payload 'AGENTS.md'))) {
    throw 'AGENTS.md missing. Copy the whole setup folder (including payload\) or extract the full NextCode zip.'
  }
  Step 'restoring persona, skills and subagents from setup\payload'
  Copy-Item -LiteralPath (Join-Path $payload 'AGENTS.md') -Destination (Join-Path $root 'AGENTS.md') -Force
  foreach ($folder in @('Skills','SubAgents')) {
    Copy-Item -LiteralPath (Join-Path $payload $folder) -Destination (Join-Path $root $folder) -Recurse -Force
  }
  Done 'bundle restored from payload'
} else { Done 'bundle found' }

if ($ApiUrl) {
  $config = Join-Path $root 'update-api.txt'
  [System.IO.File]::WriteAllText($config, $ApiUrl, (New-Object System.Text.UTF8Encoding($false)))
  [Environment]::SetEnvironmentVariable('NEXTCODE_UPDATE_API', $ApiUrl, 'User')
  $env:NEXTCODE_UPDATE_API = $ApiUrl
  Done ('update API saved for this user: ' + $ApiUrl)
}

if ($Bundle) {
  Step ('expanding bundle ' + $Bundle)
  if (-not (Test-Path -LiteralPath $Bundle -PathType Leaf)) { throw "Bundle not found: $Bundle" }
  $stage = Join-Path $env:TEMP ('nextcode-bundle-' + [guid]::NewGuid().ToString('N'))
  try {
    Expand-Archive -LiteralPath $Bundle -DestinationPath $stage -Force
    $exe = Get-ChildItem -LiteralPath $stage -Recurse -Filter 'NextCode.exe' | Select-Object -First 1
    if (-not $exe) { throw 'Bundle has no NextCode.exe' }
    $source = $exe.Directory.FullName
    $destination = Join-Path $root 'build'
    $backup = Join-Path $env:TEMP ('nextcode-build-backup-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $destination -Force | Out-Null
    if (Test-Path -LiteralPath $destination) {
      New-Item -ItemType Directory -Path $backup -Force | Out-Null
      Get-ChildItem -LiteralPath $destination -Force | Copy-Item -Destination $backup -Recurse -Force
    }
    try {
      Get-CimInstance Win32_Process |
        Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($destination, [System.StringComparison]::OrdinalIgnoreCase) } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
      Get-ChildItem -LiteralPath $source -Force | Copy-Item -Destination $destination -Recurse -Force
    } catch {
      if (Test-Path -LiteralPath $backup) {
        Get-ChildItem -LiteralPath $destination -Force | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
        Get-ChildItem -LiteralPath $backup -Force | Copy-Item -Destination $destination -Recurse -Force
      }
      throw
    }
    Remove-Item -LiteralPath $backup -Recurse -Force -ErrorAction SilentlyContinue
    Done 'bundle installed into build\'
  } finally {
    Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
  }
}

Step 'checking local engine'
$enginePath = Join-Path $root 'build\resources\opencode-cli.exe'
if (-not (Test-Path -LiteralPath $enginePath)) {
  $base = $ApiUrl
  if (-not $base -and $env:NEXTCODE_UPDATE_API) { $base = $env:NEXTCODE_UPDATE_API }
  $apiConfig = Join-Path $root 'update-api.txt'
  if (-not $base -and (Test-Path -LiteralPath $apiConfig)) { $base = (Get-Content -Raw -LiteralPath $apiConfig).Trim() }
  if (-not $base) { throw 'No local engine and no update API. Pass -ApiUrl or configure update-api.txt.' }
  $endpoint = if ($base.TrimEnd('/') -match '\.json$') { $base.TrimEnd('/') } else { $base.TrimEnd('/') + '/api/version' }
  $manifest = (Invoke-WebRequest -Uri $endpoint -UseBasicParsing -TimeoutSec 30).Content | ConvertFrom-Json
  if (-not $manifest.engine -or -not $manifest.engine.url -or $manifest.engine.url -notmatch '^https://' -or $manifest.engine.sha256 -notmatch '^[a-fA-F0-9]{64}
    throw 'manifest has no engine.url/sha256'
  }
  New-Item -ItemType Directory -Path (Split-Path -Parent $enginePath) -Force | Out-Null
  Step 'downloading engine from the public release'
  $downloadStage = $enginePath + '.download'
  Remove-Item -LiteralPath $downloadStage -Force -ErrorAction SilentlyContinue
  Invoke-WebRequest -Uri $manifest.engine.url -OutFile $downloadStage -UseBasicParsing -TimeoutSec 600
  $actual = (Get-FileHash -LiteralPath $downloadStage -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($actual -ne $manifest.engine.sha256.ToLowerInvariant()) {
    Remove-Item -LiteralPath $downloadStage -Force -ErrorAction SilentlyContinue
    throw ('engine sha256 mismatch: got ' + $actual)
  }
  [System.IO.File]::WriteAllText((Join-Path $root 'build\resources\opencode-cli.version'), $manifest.version, (New-Object System.Text.UTF8Encoding($false)))
  Done ('engine ' + $manifest.version + ' ready')
} else { Done 'engine already present' }

# WebView2 is the only hard prerequisite of the Electron shell.
Step 'checking WebView2 runtime'
$webviewKeys = @(
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
  'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
)
if (-not ($webviewKeys | Where-Object { Test-Path -LiteralPath $_ })) {
  Step 'installing WebView2 Evergreen Runtime'
  $bootstrap = Join-Path $env:TEMP 'MicrosoftEdgeWebView2RuntimeInstaller.exe'
  Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $bootstrap -UseBasicParsing -TimeoutSec 300
  Start-Process -FilePath $bootstrap -ArgumentList '/silent','/install' -Wait
  Remove-Item -LiteralPath $bootstrap -Force -ErrorAction SilentlyContinue
  Done 'WebView2 installed'
} else { Done 'WebView2 already present' }

if ($InstallWarp) {
  Step 'optional Cloudflare WARP installation requested'
  $warpCli = @(
    (Join-Path $env:ProgramFiles 'Cloudflare\\Cloudflare WARP\\warp-cli.exe'),
    (Join-Path $env:LOCALAPPDATA 'Cloudflare\\Cloudflare WARP\\warp-cli.exe')
  ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  if (-not $warpCli) {
    $msi = Join-Path $env:TEMP 'Cloudflare_WARP_installer.msi'
    Invoke-WebRequest -Uri 'https://downloads.cloudflareclient.com/v1/download/windows/ga' -OutFile $msi -UseBasicParsing -TimeoutSec 300
    $result = Start-Process msiexec -ArgumentList @('/i', ('"' + $msi + '"'), '/qn', '/norestart') -Verb RunAs -Wait -PassThru
    Remove-Item -LiteralPath $msi -Force -ErrorAction SilentlyContinue
    if (@(0,3010) -notcontains $result.ExitCode) { throw ('WARP install failed with code ' + $result.ExitCode) }
    Done 'WARP installed'
  } else { Done 'WARP already present' }
} else { Step 'WARP skipped (not required for NextCode)' }


Step 'installing the global CLI, persona and subagents'
& (Join-Path $PSScriptRoot 'setup.ps1')
if ($LASTEXITCODE -ne 0) { throw 'setup.ps1 failed' }
Done 'setup complete'

Step 'running diagnostics with safe fixes'
& (Join-Path $PSScriptRoot 'doctor.ps1') -Fix $ApiUrl
if (-not $?) { throw 'diagnostics failed' }
Done 'diagnostics complete'

Step 'connecting this installation to Discord'
$cli = Join-Path $env:LOCALAPPDATA 'NextCode\bin\nextcode.exe'
if (-not (Test-Path -LiteralPath $cli)) { throw 'NextCode CLI missing before account authorization' }
& $cli auth device
if ($LASTEXITCODE -ne 0) { throw 'Discord device authorization failed or was cancelled' }
Done 'Discord account connected'

Step 'selecting the exclusive NextCode model'
& (Join-Path $PSScriptRoot 'select-nextcode-model.ps1')
if (-not $?) { throw 'model selection failed' }
Done 'exclusive model selected'

Step 'smoke test'
$cli = Join-Path $env:LOCALAPPDATA 'NextCode\bin\nextcode.exe'
if (-not (Test-Path -LiteralPath $cli)) { throw 'NextCode CLI missing after setup' }
$version = & $cli --version 2>&1 | Out-String
if ($version -notmatch '\d+\.\d+\.\d+') { throw ('unexpected NextCode CLI version: ' + $version) }
Done ('NextCode CLI ' + $version.Trim())

$model = (Get-Content -Raw -LiteralPath (Join-Path $env:USERPROFILE '.config\opencode\opencode.json') | ConvertFrom-Json).model
if ($model -notlike 'opencode/*') { throw ('non-exclusive model configured: ' + $model) }
Done ('model ' + $model)

Write-Host ''
Write-Host 'Install finished. Next steps:' -ForegroundColor Green
if (Test-Path -LiteralPath (Join-Path $root 'build\NextCode.exe')) {
  Write-Host '  1. Open build\NextCode.exe'
} else {
  Write-Host '  1. Desktop app not bundled here - extract the full NextCode zip for build\NextCode.exe'
}
Write-Host '  2. Run nextcode --help to see the terminal commands'
Write-Host '  3. Run 2 - ATUALIZAR.bat -Check to see new versions'
) {
    throw 'manifest has no engine.url/sha256'
  }
  New-Item -ItemType Directory -Path (Split-Path -Parent $enginePath) -Force | Out-Null
  Step 'downloading engine from the public release'
  Invoke-WebRequest -Uri $manifest.engine.url -OutFile $enginePath -UseBasicParsing -TimeoutSec 600
  $actual = (Get-FileHash -LiteralPath $enginePath -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($actual -ne $manifest.engine.sha256.ToLowerInvariant()) {
    Remove-Item -LiteralPath $enginePath -Force
    throw ('engine sha256 mismatch: got ' + $actual)
  }
  [System.IO.File]::WriteAllText((Join-Path $root 'build\resources\opencode-cli.version'), $manifest.version, (New-Object System.Text.UTF8Encoding($false)))
  Done ('engine ' + $manifest.version + ' ready')
} else { Done 'engine already present' }

# WebView2 is the only hard prerequisite of the Electron shell.
Step 'checking WebView2 runtime'
$webviewKeys = @(
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
  'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
)
if (-not ($webviewKeys | Where-Object { Test-Path -LiteralPath $_ })) {
  Step 'installing WebView2 Evergreen Runtime'
  $bootstrap = Join-Path $env:TEMP 'MicrosoftEdgeWebView2RuntimeInstaller.exe'
  Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $bootstrap -UseBasicParsing -TimeoutSec 300
  Start-Process -FilePath $bootstrap -ArgumentList '/silent','/install' -Wait
  Remove-Item -LiteralPath $bootstrap -Force -ErrorAction SilentlyContinue
  Done 'WebView2 installed'
} else { Done 'WebView2 already present' }

if ($InstallWarp) {
  Step 'optional Cloudflare WARP installation requested'
  $warpCli = @(
    (Join-Path $env:ProgramFiles 'Cloudflare\\Cloudflare WARP\\warp-cli.exe'),
    (Join-Path $env:LOCALAPPDATA 'Cloudflare\\Cloudflare WARP\\warp-cli.exe')
  ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  if (-not $warpCli) {
    $msi = Join-Path $env:TEMP 'Cloudflare_WARP_installer.msi'
    Invoke-WebRequest -Uri 'https://downloads.cloudflareclient.com/v1/download/windows/ga' -OutFile $msi -UseBasicParsing -TimeoutSec 300
    $result = Start-Process msiexec -ArgumentList @('/i', ('"' + $msi + '"'), '/qn', '/norestart') -Verb RunAs -Wait -PassThru
    Remove-Item -LiteralPath $msi -Force -ErrorAction SilentlyContinue
    if (@(0,3010) -notcontains $result.ExitCode) { throw ('WARP install failed with code ' + $result.ExitCode) }
    Done 'WARP installed'
  } else { Done 'WARP already present' }
} else { Step 'WARP skipped (not required for NextCode)' }


Step 'installing the global CLI, persona and subagents'
& (Join-Path $PSScriptRoot 'setup.ps1')
if ($LASTEXITCODE -ne 0) { throw 'setup.ps1 failed' }
Done 'setup complete'

Step 'running diagnostics with safe fixes'
& (Join-Path $PSScriptRoot 'doctor.ps1') -Fix $ApiUrl
if (-not $?) { throw 'diagnostics failed' }
Done 'diagnostics complete'

Step 'connecting this installation to Discord'
$cli = Join-Path $env:LOCALAPPDATA 'NextCode\bin\nextcode.exe'
if (-not (Test-Path -LiteralPath $cli)) { throw 'NextCode CLI missing before account authorization' }
& $cli auth device
if ($LASTEXITCODE -ne 0) { throw 'Discord device authorization failed or was cancelled' }
Done 'Discord account connected'

Step 'selecting the exclusive NextCode model'
& (Join-Path $PSScriptRoot 'select-nextcode-model.ps1')
if (-not $?) { throw 'model selection failed' }
Done 'exclusive model selected'

Step 'smoke test'
$cli = Join-Path $env:LOCALAPPDATA 'NextCode\bin\nextcode.exe'
if (-not (Test-Path -LiteralPath $cli)) { throw 'NextCode CLI missing after setup' }
$version = & $cli --version 2>&1 | Out-String
if ($version -notmatch '\d+\.\d+\.\d+') { throw ('unexpected NextCode CLI version: ' + $version) }
Done ('NextCode CLI ' + $version.Trim())

$model = (Get-Content -Raw -LiteralPath (Join-Path $env:USERPROFILE '.config\opencode\opencode.json') | ConvertFrom-Json).model
if ($model -notlike 'opencode/*') { throw ('non-exclusive model configured: ' + $model) }
Done ('model ' + $model)

Write-Host ''
Write-Host 'Install finished. Next steps:' -ForegroundColor Green
if (Test-Path -LiteralPath (Join-Path $root 'build\NextCode.exe')) {
  Write-Host '  1. Open build\NextCode.exe'
} else {
  Write-Host '  1. Desktop app not bundled here - extract the full NextCode zip for build\NextCode.exe'
}
Write-Host '  2. Run nextcode --help to see the terminal commands'
Write-Host '  3. Run 2 - ATUALIZAR.bat -Check to see new versions'
