#requires -Version 5.1
# Manifest-driven NextCode engine updater. Verifies SHA-256, updates every installed
# engine copy, and restores all previous copies if any replacement fails.
param(
  [switch]$Check,
  [switch]$Force,
  [string]$ApiUrl
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path))
$backup = Join-Path $root 'backup'
$logPath = Join-Path $backup 'autoupdate.log'
$engine = Join-Path $root 'build\resources\opencode-cli.exe'
$versionFile = Join-Path $root 'build\resources\opencode-cli.version'
$stateFile = Join-Path $backup 'autoupdate-state.json'
$configFile = Join-Path $root 'update-api.txt'
$cliBin = Join-Path $env:LOCALAPPDATA 'NextCode\bin'

$targetPairs = @(
  [pscustomobject]@{ Engine = $engine; Version = $versionFile },
  [pscustomobject]@{ Engine = (Join-Path $root 'build\nextcode.exe'); Version = (Join-Path $root 'build\nextcode.version') },
  [pscustomobject]@{ Engine = (Join-Path $cliBin 'opencode.exe'); Version = (Join-Path $cliBin 'opencode.version') },
  [pscustomobject]@{ Engine = (Join-Path $cliBin 'nextcode.exe'); Version = (Join-Path $cliBin 'nextcode.version') }
) | Where-Object { Test-Path -LiteralPath $_.Engine -PathType Leaf }

New-Item -ItemType Directory -Path $backup -Force | Out-Null

function Log([string]$message) {
  $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $message
  Write-Host $line
  Add-Content -LiteralPath $logPath -Value $line
}

function Save-Text([string]$path, [string]$value) {
  [System.IO.File]::WriteAllText($path, $value, (New-Object System.Text.UTF8Encoding($false)))
}

function Resolve-Api {
  if ($ApiUrl) { return $ApiUrl.TrimEnd('/') }
  if ($env:NEXTCODE_UPDATE_API) { return $env:NEXTCODE_UPDATE_API.TrimEnd('/') }
  if (Test-Path -LiteralPath $configFile) {
    $value = (Get-Content -LiteralPath $configFile -Raw).Trim()
    if ($value) { return $value.TrimEnd('/') }
  }
  return ''
}

function Get-Manifest([string]$api) {
  $endpoint = if ($api -match '\.json$') { $api } else { $api + '/api/version' }
  $last = ''
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
      $manifest = Invoke-RestMethod -Uri $endpoint -Headers @{ 'User-Agent' = 'NextCode-Updater' } -TimeoutSec 30
      if (-not $manifest.version) { throw 'manifest has no version' }
      if (-not $manifest.engine -or -not $manifest.engine.url) { throw 'manifest has no engine.url' }
      if (-not $manifest.engine.sha256 -or $manifest.engine.sha256 -notmatch '^[a-fA-F0-9]{64}$') {
        throw 'manifest engine.sha256 must be a 64-character hex digest'
      }
      if ($manifest.engine.url -notmatch '^https://') { throw 'engine.url must use HTTPS' }
      return $manifest
    } catch {
      $last = $_.Exception.Message
      if ($attempt -lt 3) { Start-Sleep -Seconds (2 * $attempt) }
    }
  }
  throw "cannot reach or validate $endpoint after 3 attempts: $last"
}

function Local-Version {
  foreach ($item in $script:targetPairs) {
    if (Test-Path -LiteralPath $item.Version -PathType Leaf) {
      $value = (Get-Content -LiteralPath $item.Version -Raw).Trim()
      if ($value) { return $value }
    }
  }
  return '0.0.0'
}

function Test-Newer([string]$candidate, [string]$current) {
  $left = @($candidate.Trim().TrimStart('v') -split '[.-]')
  $right = @($current.Trim().TrimStart('v') -split '[.-]')
  for ($index = 0; $index -lt 3; $index++) {
    $a = 0
    $b = 0
    if ($index -lt $left.Count) { [void][int]::TryParse($left[$index], [ref]$a) }
    if ($index -lt $right.Count) { [void][int]::TryParse($right[$index], [ref]$b) }
    if ($a -gt $b) { return $true }
    if ($a -lt $b) { return $false }
  }
  return $false
}

function Targets-Current([string]$target) {
  if ($script:targetPairs.Count -eq 0) { return $false }
  foreach ($item in $script:targetPairs) {
    if (-not (Test-Path -LiteralPath $item.Version -PathType Leaf)) { return $false }
    if ((Get-Content -LiteralPath $item.Version -Raw).Trim() -ne $target) { return $false }
  }
  return $true
}

function Download-Verified([string]$url, [string]$expected, [string]$destination) {
  $last = ''
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
      Invoke-WebRequest -Uri $url -OutFile $destination -UseBasicParsing -TimeoutSec 600
      $actual = (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash.ToLowerInvariant()
      if ($actual -ne $expected.ToLowerInvariant()) {
        Remove-Item -LiteralPath $destination -Force -ErrorAction SilentlyContinue
        throw "SHA-256 mismatch: got $actual, expected $expected"
      }
      return $actual
    } catch {
      $last = $_.Exception.Message
      if ($attempt -lt 3) { Start-Sleep -Seconds (2 * $attempt) }
    }
  }
  throw "download failed after 3 attempts: $last"
}

function Stop-App {
  $roots = @($root, $cliBin) | Where-Object { $_ -and (Test-Path -LiteralPath $_) }
  $prefixes = @($roots | ForEach-Object { ([System.IO.Path]::GetFullPath($_).TrimEnd('\') + '\') })
  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object {
      $process = $_
      $process.ExecutablePath -and $process.Name -like '*.exe' -and
        @($prefixes | Where-Object { $process.ExecutablePath.StartsWith($_, [System.StringComparison]::OrdinalIgnoreCase) }).Count -gt 0
    } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 800
}

$api = Resolve-Api
if (-not $api -or $api -notmatch '^https://') { throw 'No valid HTTPS NextCode update manifest configured. Set NEXTCODE_UPDATE_API or update-api.txt.' }
if ($targetPairs.Count -eq 0) { throw 'No installed NextCode engine was found. Run build.bat or install NextCode first.' }

$manifest = Get-Manifest $api
$current = Local-Version
$target = [string]$manifest.version
Log "manifest $target (local $current) from $api"

if (-not $Force -and (Targets-Current $target)) {
  Log 'all installed NextCode engine copies are already up to date.'
  exit 0
}

if (-not $Force -and (Test-Newer $current $target)) {
  Log "local engine $current is newer than manifest $target; refusing to downgrade."
  exit 0
}

if ($Check) {
  if (Test-Newer $target $current) { Log "update available: $target" }
  else { Log "engine $target is current; one or more installed copies need synchronization." }
  exit 0
}

$stage = Join-Path $backup ('staging-' + $target)
$newEngine = Join-Path $stage 'opencode-cli.exe'
Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $stage -Force | Out-Null

Log "downloading and verifying engine $target"
$hash = Download-Verified ([string]$manifest.engine.url) ([string]$manifest.engine.sha256) $newEngine

$backups = @()
$index = 0
foreach ($item in $targetPairs) {
  $index++
  $old = Join-Path $backup ("engine-$index-$current.exe")
  $hadVersion = Test-Path -LiteralPath $item.Version -PathType Leaf
  $oldVersion = if ($hadVersion) { (Get-Content -LiteralPath $item.Version -Raw).Trim() } else { $null }
  Copy-Item -LiteralPath $item.Engine -Destination $old -Force
  $backups += [pscustomobject]@{
    Engine = $item.Engine
    Version = $item.Version
    Backup = $old
    HadVersion = $hadVersion
    OldVersion = $oldVersion
  }
}

try {
  Stop-App
  foreach ($item in $targetPairs) {
    Copy-Item -LiteralPath $newEngine -Destination $item.Engine -Force
    Save-Text $item.Version $target
  }

  $state = [ordered]@{
    version = $target
    previous = $current
    applied_at = (Get-Date).ToUniversalTime().ToString('o')
    sha256 = $hash
    api = $api
    updated_files = @($targetPairs | ForEach-Object { $_.Engine })
  }
  Save-Text $stateFile ($state | ConvertTo-Json -Depth 5)
  Log "engine updated to $target in $($targetPairs.Count) locations"
} catch {
  $failure = $_.Exception.Message
  foreach ($item in $backups) {
    try {
      if (Test-Path -LiteralPath $item.Backup -PathType Leaf) {
        Copy-Item -LiteralPath $item.Backup -Destination $item.Engine -Force
      }
      if ($item.HadVersion) { Save-Text $item.Version ([string]$item.OldVersion) }
      else { Remove-Item -LiteralPath $item.Version -Force -ErrorAction SilentlyContinue }
    } catch {
      Log "rollback failed for $($item.Engine): $($_.Exception.Message)"
    }
  }
  Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
  throw "update failed and rollback was attempted for every engine copy: $failure"
}

Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
if ($manifest.app -and $manifest.app.url -and $manifest.app.sha256) {
  Log 'Desktop bundle metadata is present; the Desktop launcher updater uses the GitHub release archive.'
}
Log 'done.'
