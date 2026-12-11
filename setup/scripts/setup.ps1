#requires -Version 5.1
# Installs the NextCode engine as this machine's `opencode` command and wires
# NextCode's AGENTS.md, skills and subagents into the global OpenCode config.
# Re-running is safe: unchanged files are left alone and the PATH entry is not duplicated.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Root      = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path))
$Engine    = Join-Path $Root 'build\resources\opencode-cli.exe'
$StampFile = Join-Path $Root 'build\resources\opencode-cli.version'
$StateDir  = Join-Path $env:LOCALAPPDATA 'NextCode'
$BinDir    = Join-Path $StateDir 'bin'
$ConfigDir = Join-Path $env:USERPROFILE '.config\opencode'
$SkillsSrc = Join-Path $Root 'Skills'
$AgentsSrc = Join-Path $Root 'SubAgents'
$Manifest  = Join-Path $StateDir 'installed-files.txt'
$UpdateApiFile = Join-Path $Root 'update-api.txt'
if (Test-Path -LiteralPath $UpdateApiFile) {
  $configuredUpdateApi = (Get-Content -Raw -LiteralPath $UpdateApiFile).Trim()
  if ($configuredUpdateApi) {
    [Environment]::SetEnvironmentVariable('NEXTCODE_UPDATE_API', $configuredUpdateApi, 'User')
    $env:NEXTCODE_UPDATE_API = $configuredUpdateApi
  }
}
$TargetExe = Join-Path $BinDir 'opencode.exe'
$TargetVer = Join-Path $BinDir 'opencode.version'
$NextCodeExe = Join-Path $BinDir 'nextcode.exe'
$NextCodeVer = Join-Path $BinDir 'nextcode.version'

function Write-Step([int]$number, [string]$text) {
  Write-Host "[$number/8] $text"
}

function Add-Manifest([string]$path) {
  $lines = @()
  if (Test-Path -LiteralPath $Manifest) { $lines = @(Get-Content -LiteralPath $Manifest) }
  if ($lines -notcontains $path) { Add-Content -LiteralPath $Manifest -Value $path }
}

function Copy-Tracked([string]$from, [string]$to) {
  Copy-Item -LiteralPath $from -Destination $to -Force
  Add-Manifest $to
}

if (-not (Test-Path -LiteralPath $Engine)) {
  throw "No engine at $Engine. Run build.bat first, then run setup.bat."
}
if (-not (Test-Path -LiteralPath $SkillsSrc -PathType Container)) {
  throw "Skills source directory is missing: $SkillsSrc"
}
if (-not (Test-Path -LiteralPath $AgentsSrc -PathType Container)) {
  throw "SubAgents source directory is missing: $AgentsSrc"
}

Write-Step 1 'Validating Skills and SubAgents'
& (Join-Path $PSScriptRoot 'validate-agents.ps1') -Root $Root

New-Item -ItemType Directory -Path $StateDir, $BinDir, $ConfigDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $ConfigDir 'agent') -Force | Out-Null

Write-Step 2 'Installing the CLI'
$sourceVersion = ''
if (Test-Path -LiteralPath $StampFile) {
  $sourceVersion = (Get-Content -Raw -LiteralPath $StampFile).Trim()
}
$installedVersion = ''
if (Test-Path -LiteralPath $TargetVer) {
  $installedVersion = (Get-Content -Raw -LiteralPath $TargetVer).Trim()
}
if (-not (Test-Path -LiteralPath $TargetExe) -or
    -not (Test-Path -LiteralPath $NextCodeExe) -or
    -not (Test-Path -LiteralPath $NextCodeVer) -or
    $sourceVersion -ne $installedVersion) {
  Write-Host "      engine $installedVersion -> $sourceVersion"
  Copy-Item -LiteralPath $Engine -Destination $TargetExe -Force
  Copy-Item -LiteralPath $Engine -Destination $NextCodeExe -Force
  if ($sourceVersion) {
    [System.IO.File]::WriteAllText($TargetVer, $sourceVersion, (New-Object System.Text.UTF8Encoding($false)))
    [System.IO.File]::WriteAllText($NextCodeVer, $sourceVersion, (New-Object System.Text.UTF8Encoding($false)))
  }
} else {
  Write-Host "      shared engine $installedVersion already installed"
}
Add-Manifest $TargetExe
Add-Manifest $TargetVer
Add-Manifest $NextCodeExe
Add-Manifest $NextCodeVer

Write-Step 3 'Putting the CLI on PATH'
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if (-not $userPath) { $userPath = '' }
$entries = @($userPath -split ';' | Where-Object { $_ })
if ($entries -notcontains $BinDir) {
  [Environment]::SetEnvironmentVariable('Path', "$BinDir;$userPath", 'User')
  Write-Host "      added $BinDir"
} else {
  Write-Host '      PATH entry already present'
}
$env:Path = "$BinDir;$env:Path"

Write-Step 4 'Installing AGENTS.md'
Copy-Tracked (Join-Path $Root 'AGENTS.md') (Join-Path $ConfigDir 'AGENTS.md')
Write-Host '      global instructions installed'

Write-Step 5 'Installing subagents'
$agentsOut = Join-Path $ConfigDir 'agent'
$agentFiles = Get-ChildItem -LiteralPath $AgentsSrc -Filter '*.md' -File -Recurse |
  Where-Object { $_.Name -ne 'README.md' }
foreach ($file in $agentFiles) {
  $relative = $file.FullName.Substring($AgentsSrc.Length).TrimStart('\','/')
  $destination = Join-Path $agentsOut $relative
  New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
  Copy-Tracked $file.FullName $destination
  if ((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash -ne
      (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash) {
    throw "SubAgent copy verification failed: $relative"
  }
  Write-Host "      subagent $relative"
}

Write-Step 6 'Registering the skills directory'
# Skills live in the global config, not beside the build: a moved or deleted build folder must not
# break skill discovery after the app has been installed.
$SkillsOut = Join-Path $ConfigDir 'skills'
New-Item -ItemType Directory -Path $SkillsOut -Force | Out-Null
Get-ChildItem -LiteralPath $SkillsSrc -Directory | ForEach-Object {
  $sourceDirectory = $_.FullName
  $destinationDirectory = Join-Path $SkillsOut $_.Name
  New-Item -ItemType Directory -Path $destinationDirectory -Force | Out-Null
  Get-ChildItem -LiteralPath $sourceDirectory -File -Recurse | ForEach-Object {
    $relative = $_.FullName.Substring($sourceDirectory.Length).TrimStart('\','/')
    $destination = Join-Path $destinationDirectory $relative
    New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
    Copy-Tracked $_.FullName $destination
    if ((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash -ne
        (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash) {
      throw "Skill resource copy verification failed: $relative"
    }
  }
}
# The engine automatically discovers the global config's skills/ directory.
# Do not rewrite opencode.json here: preserve user JSONC and custom settings.

Write-Step 7 'Enabling adaptive memory'
& (Join-Path $PSScriptRoot 'enable-memory.ps1') -ConfigDir $ConfigDir
if (-not $?) { throw 'Adaptive memory setup failed.' }

Write-Step 8 'Verifying'
$reported = & $TargetExe --version 2>&1
if ($LASTEXITCODE -ne 0) {
  throw "The compatibility CLI failed its version check: $reported"
}
$nextCodeReported = & $NextCodeExe --version 2>&1
if ($LASTEXITCODE -ne 0) {
  throw "The NextCode CLI failed its version check: $nextCodeReported"
}

Write-Host ''
Write-Host 'NextCode is installed like a stock OpenCode:'
Write-Host "  command : $TargetExe"
Write-Host "  version : $reported"
Write-Host '  run it  : open a new terminal, then type nextcode'
Write-Host '  alias   : opencode remains available for compatibility'
Write-Host '  remove  : run uninstall.bat from this folder'
