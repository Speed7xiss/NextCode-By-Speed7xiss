#requires -Version 5.1
# NextCode community installer. Cloudflare WARP is a required project dependency.
param(
  [string]$Bundle,
  [string]$ApiUrl
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path))

function Step([string]$message) { Write-Host "[install] $message" -ForegroundColor Cyan }
function Done([string]$message) { Write-Host "[ok] $message" -ForegroundColor Green }
function Fail([string]$message) { throw $message }

function Save-Text([string]$path, [string]$value) {
  $parent = Split-Path -Parent $path
  New-Item -ItemType Directory -Path $parent -Force | Out-Null
  [System.IO.File]::WriteAllText($path, $value, (New-Object System.Text.UTF8Encoding($false)))
}

Step 'validating installer package'
if (-not (Test-Path -LiteralPath (Join-Path $root 'AGENTS.md'))) {
  $payload = Join-Path (Split-Path -Parent $PSScriptRoot) 'payload'
  if (-not (Test-Path -LiteralPath (Join-Path $payload 'AGENTS.md'))) {
    Fail 'AGENTS.md is missing. Extract the complete NextCode package, including setup\payload.'
  }
  Copy-Item -LiteralPath (Join-Path $payload 'AGENTS.md') -Destination (Join-Path $root 'AGENTS.md') -Force
  foreach ($folder in @('Skills','SubAgents')) {
    $source = Join-Path $payload $folder
    if (Test-Path -LiteralPath $source) {
      Copy-Item -LiteralPath $source -Destination $root -Recurse -Force
    }
  }
}
Done 'package structure verified'

if ($ApiUrl) {
  if ($ApiUrl -notmatch '^https://') { Fail 'The update API must use HTTPS.' }
  Save-Text (Join-Path $root 'update-api.txt') $ApiUrl.TrimEnd('/')
} else {
  $apiFile = Join-Path $root 'update-api.txt'
  if (Test-Path -LiteralPath $apiFile) { $ApiUrl = (Get-Content -Raw -LiteralPath $apiFile).Trim() }
}
if ($ApiUrl) {
  if ($ApiUrl -notmatch '^https://') { Fail 'The update API must use HTTPS.' }
  [Environment]::SetEnvironmentVariable('NEXTCODE_UPDATE_API', $ApiUrl.TrimEnd('/'), 'User')
  $env:NEXTCODE_UPDATE_API = $ApiUrl.TrimEnd('/')
  Done 'NextCode update manifest configured'
}

if ($Bundle) {
  Step 'installing desktop bundle'
  if (-not (Test-Path -LiteralPath $Bundle -PathType Leaf)) { Fail "Bundle not found: $Bundle" }
  $stage = Join-Path $env:TEMP ('nextcode-bundle-' + [guid]::NewGuid().ToString('N'))
  $destination = Join-Path $root 'build'
  $backup = Join-Path $env:TEMP ('nextcode-build-backup-' + [guid]::NewGuid().ToString('N'))
  try {
    Expand-Archive -LiteralPath $Bundle -DestinationPath $stage -Force
    $desktopExe = Get-ChildItem -LiteralPath $stage -Recurse -Filter 'NextCode.exe' | Select-Object -First 1
    if (-not $desktopExe) { Fail 'The bundle does not contain NextCode.exe.' }
    $source = $desktopExe.Directory.FullName
    New-Item -ItemType Directory -Path $destination -Force | Out-Null
    New-Item -ItemType Directory -Path $backup -Force | Out-Null
    Get-ChildItem -LiteralPath $destination -Force | Copy-Item -Destination $backup -Recurse -Force
    try {
      Get-CimInstance Win32_Process |
        Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($destination, [System.StringComparison]::OrdinalIgnoreCase) } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
      Get-ChildItem -LiteralPath $source -Force | Copy-Item -Destination $destination -Recurse -Force
    } catch {
      Get-ChildItem -LiteralPath $destination -Force | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
      Get-ChildItem -LiteralPath $backup -Force | Copy-Item -Destination $destination -Recurse -Force
      throw
    }
    Done 'desktop bundle installed'
  } finally {
    Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $backup -Recurse -Force -ErrorAction SilentlyContinue
  }
}

Step 'checking NextCode engine'
$enginePath = Join-Path $root 'build\resources\opencode-cli.exe'
if (-not (Test-Path -LiteralPath $enginePath)) {
  $base = $ApiUrl
  if (-not $base -and $env:NEXTCODE_UPDATE_API) { $base = $env:NEXTCODE_UPDATE_API }
  $config = Join-Path $root 'update-api.txt'
  if (-not $base -and (Test-Path -LiteralPath $config)) { $base = (Get-Content -Raw -LiteralPath $config).Trim() }
  if (-not $base) { Fail 'No engine or update API configured. Supply -Bundle or -ApiUrl.' }
  if ($base -notmatch '^https://') { Fail 'The update API must use HTTPS.' }

  $endpoint = if ($base.TrimEnd('/') -match '\.json$') { $base.TrimEnd('/') } else { $base.TrimEnd('/') + '/api/version' }
  $manifest = (Invoke-WebRequest -Uri $endpoint -UseBasicParsing -TimeoutSec 30).Content | ConvertFrom-Json
  if (-not $manifest.version -or -not $manifest.engine -or
      $manifest.engine.url -notmatch '^https://' -or
      $manifest.engine.sha256 -notmatch '^[a-fA-F0-9]{64}$') {
    Fail 'The update manifest is missing a valid version, HTTPS engine URL, or SHA-256.'
  }

  $engineDir = Split-Path -Parent $enginePath
  New-Item -ItemType Directory -Path $engineDir -Force | Out-Null
  $downloadStage = $enginePath + '.download'
  try {
    Step "downloading engine $($manifest.version)"
    Invoke-WebRequest -Uri $manifest.engine.url -OutFile $downloadStage -UseBasicParsing -TimeoutSec 600
    if ($manifest.engine.size -and (Get-Item -LiteralPath $downloadStage).Length -ne [long]$manifest.engine.size) {
      Fail 'Downloaded engine size does not match the manifest.'
    }
    $actual = (Get-FileHash -LiteralPath $downloadStage -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $manifest.engine.sha256.ToLowerInvariant()) {
      Fail "Engine SHA-256 mismatch. Actual: $actual"
    }
    Move-Item -LiteralPath $downloadStage -Destination $enginePath -Force
    Save-Text (Join-Path $engineDir 'opencode-cli.version') $manifest.version
    Done "engine $($manifest.version) verified"
  } finally {
    Remove-Item -LiteralPath $downloadStage -Force -ErrorAction SilentlyContinue
  }
} else {
  Done 'engine already present'
}

Step 'checking Microsoft WebView2'
$webviewKeys = @(
  'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
  'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
)
$webviewFound = $false
foreach ($key in $webviewKeys) {
  if (Test-Path -LiteralPath $key) { $webviewFound = $true; break }
}
if (-not $webviewFound) {
  Step 'installing WebView2 Evergreen Runtime'
  $bootstrap = Join-Path $env:TEMP 'MicrosoftEdgeWebView2RuntimeInstaller.exe'
  try {
    Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $bootstrap -UseBasicParsing -TimeoutSec 300
    $process = Start-Process -FilePath $bootstrap -ArgumentList '/silent','/install' -Wait -PassThru
    if ($process.ExitCode -notin @(0, 3010)) { Fail "WebView2 installer failed with exit code $($process.ExitCode)." }
  } finally {
    Remove-Item -LiteralPath $bootstrap -Force -ErrorAction SilentlyContinue
  }
  Done 'WebView2 runtime installed'
} else {
  Done 'WebView2 runtime already present'
}

Step 'installing required Cloudflare WARP dependency'
$warpCliCandidates = @(
  (Join-Path $env:ProgramFiles 'Cloudflare\\Cloudflare WARP\\warp-cli.exe'),
  (Join-Path $env:ProgramFiles 'Cloudflare\\Cloudflare WARP\\warp-svc.exe'),
  (Join-Path $env:LOCALAPPDATA 'Programs\\Cloudflare WARP\\warp-cli.exe')
)
$warpCli = $warpCliCandidates | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (-not $warpCli) {
  $msi = Join-Path $env:TEMP 'Cloudflare_WARP_installer.msi'
  try {
    Step 'downloading official Cloudflare WARP installer'
    Invoke-WebRequest -Uri 'https://downloads.cloudflareclient.com/v1/download/windows/ga' -OutFile $msi -UseBasicParsing -TimeoutSec 300
    if (-not (Test-Path -LiteralPath $msi -PathType Leaf) -or (Get-Item -LiteralPath $msi).Length -lt 1MB) {
      Fail 'Cloudflare WARP installer download is invalid.'
    }
    $signature = Get-AuthenticodeSignature -FilePath $msi
    if ($signature.Status -ne 'Valid') {
      Fail "Cloudflare WARP installer signature is not valid (status: $($signature.Status))."
    }
    $process = Start-Process msiexec -ArgumentList @('/i', ('"' + $msi + '"'), '/qn', '/norestart') -Verb RunAs -Wait -PassThru
    if ($process.ExitCode -notin @(0, 3010)) {
      Fail "Cloudflare WARP installation failed with exit code $($process.ExitCode)."
    }
  } finally {
    Remove-Item -LiteralPath $msi -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Seconds 3
  $warpCli = $warpCliCandidates | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
}
if (-not $warpCli) {
  Fail 'Cloudflare WARP is required by NextCode but warp-cli.exe was not found after installation.'
}
$warpService = Get-Service -Name 'CloudflareWARP' -ErrorAction SilentlyContinue
if ($warpService -and $warpService.Status -ne 'Running') {
  Start-Service -Name 'CloudflareWARP'
  $warpService.WaitForStatus('Running', [TimeSpan]::FromSeconds(20))
}
Done 'required Cloudflare WARP installation verified'

Step 'installing global CLI, skills and subagents'
& (Join-Path $PSScriptRoot 'setup.ps1')
if ($LASTEXITCODE -ne 0) { Fail 'setup.ps1 failed.' }
Done 'CLI and agent setup complete'

Step 'running diagnostics'
& (Join-Path $PSScriptRoot 'doctor.ps1') -Fix $ApiUrl
if (-not $?) { Fail 'diagnostics failed.' }
Done 'diagnostics complete'

Step 'connecting this installation to Discord'
$cli = Join-Path $env:LOCALAPPDATA 'NextCode\bin\nextcode.exe'
if (-not (Test-Path -LiteralPath $cli)) { Fail 'NextCode CLI was not installed.' }
& $cli auth device
if ($LASTEXITCODE -ne 0) { Fail 'Discord device authorization failed or was cancelled.' }
Done 'Discord account connected'

Step 'selecting NextCode model'
& (Join-Path $PSScriptRoot 'select-nextcode-model.ps1')
if (-not $?) { Fail 'model selection failed.' }
Done 'model configured'

Step 'running CLI smoke test'
$versionOutput = & $cli --version 2>&1 | Out-String
if ($LASTEXITCODE -ne 0 -or $versionOutput -notmatch '\d+\.\d+\.\d+') {
  Fail "NextCode CLI smoke test failed: $versionOutput"
}
Done "NextCode CLI $($versionOutput.Trim())"

Write-Host ''
Write-Host 'NextCode installation finished.' -ForegroundColor Green
if (Test-Path -LiteralPath (Join-Path $root 'build\NextCode.exe')) {
  Write-Host 'Desktop: build\NextCode.exe'
} else {
  Write-Host 'Desktop: not included in this package; provide the full desktop bundle with -Bundle.'
}
Write-Host 'CLI: run nextcode --help'
Write-Host 'Updates: run 2 - ATUALIZAR.bat -Check'
