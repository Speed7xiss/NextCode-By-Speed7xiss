#requires -Version 5.1
<#
.SYNOPSIS
  Offline structural validation for NextCode Skills and SubAgents.
.DESCRIPTION
  Checks Markdown frontmatter, required metadata, non-empty instructions,
  duplicate IDs, and root/payload parity. Does not execute skill content.
#>
[CmdletBinding()]
param(
  [string]$Root = (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Fail([string]$Message) {
  throw "[NextCode agent validation] $Message"
}

function Get-Frontmatter([string]$Path) {
  $content = Get-Content -LiteralPath $Path -Raw
  if ($content -notmatch '(?s)\A(?:\uFEFF)?---\r?\n(.*?)\r?\n---(?:\r?\n|$)') {
    Fail "Missing or malformed YAML frontmatter: $Path"
  }
  $body = $content -replace '(?s)\A(?:\uFEFF)?---\r?\n.*?\r?\n---\r?\n?', ''
  if ([string]::IsNullOrWhiteSpace($body)) {
    Fail "Instruction body is empty: $Path"
  }
  return $Matches[1]
}

function Test-Field([string]$Frontmatter, [string]$Name, [string]$Path) {
  $pattern = '(?m)^' + [regex]::Escape($Name) + '\s*:\s*(?:"[^"]+"|''[^'']+''|\S.*)$'
  if ($Frontmatter -notmatch $pattern) {
    Fail "Required frontmatter field '$Name' is missing or empty: $Path"
  }
}

function Get-TreeFiles([string]$Directory) {
  if (-not (Test-Path -LiteralPath $Directory -PathType Container)) {
    Fail "Required directory not found: $Directory"
  }
  return @(Get-ChildItem -LiteralPath $Directory -Recurse -File | Sort-Object FullName)
}

$skillsRoot = Join-Path $Root 'Skills'
$agentsRoot = Join-Path $Root 'SubAgents'
$skillDirs = @(Get-ChildItem -LiteralPath $skillsRoot -Directory | Sort-Object Name)
if ($skillDirs.Count -eq 0) { Fail 'No skill directories found.' }

$skillIds = @{}
foreach ($directory in $skillDirs) {
  $file = Join-Path $directory.FullName 'SKILL.md'
  if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
    Fail "Skill '$($directory.Name)' has no SKILL.md."
  }
  $frontmatter = Get-Frontmatter $file
  Test-Field $frontmatter 'name' $file
  Test-Field $frontmatter 'description' $file
  if ($skillIds.ContainsKey($directory.Name)) { Fail "Duplicate skill ID: $($directory.Name)" }
  $skillIds[$directory.Name] = $true
}

$agentFiles = @(Get-ChildItem -LiteralPath $agentsRoot -Recurse -File -Filter '*.md' |
  Where-Object { $_.Name -ne 'README.md' } | Sort-Object FullName)
if ($agentFiles.Count -eq 0) { Fail 'No SubAgent Markdown files found.' }

$agentIds = @{}
foreach ($file in $agentFiles) {
  $relative = $file.FullName.Substring($agentsRoot.Length).TrimStart('\','/')
  $agentId = [System.IO.Path]::ChangeExtension($relative, $null) -replace '\\','/'
  if ($agentIds.ContainsKey($agentId)) { Fail "Duplicate SubAgent ID: $agentId" }
  $agentIds[$agentId] = $true
  $frontmatter = Get-Frontmatter $file.FullName
  Test-Field $frontmatter 'description' $file.FullName
  if ($frontmatter -notmatch '(?m)^mode\s*:\s*subagent\s*$') {
    Fail "SubAgent must declare 'mode: subagent': $($file.FullName)"
  }
}

# If payload copies are present, they must match the editable source exactly.
foreach ($pair in @(
  @{ Source = $skillsRoot; Payload = (Join-Path $Root 'setup\payload\Skills') },
  @{ Source = $agentsRoot; Payload = (Join-Path $Root 'setup\payload\SubAgents') }
)) {
  if (-not (Test-Path -LiteralPath $pair.Payload -PathType Container)) { continue }
  $sourceFiles = Get-TreeFiles $pair.Source
  $payloadFiles = Get-TreeFiles $pair.Payload
  $sourceMap = @{}
  foreach ($file in $sourceFiles) {
    $relative = $file.FullName.Substring($pair.Source.Length).TrimStart('\','/')
    $sourceMap[$relative] = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
  }
  $payloadMap = @{}
  foreach ($file in $payloadFiles) {
    $relative = $file.FullName.Substring($pair.Payload.Length).TrimStart('\','/')
    $payloadMap[$relative] = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
  }
  if ($sourceMap.Count -ne $payloadMap.Count) { Fail "Source/payload file count mismatch: $($pair.Source)" }
  foreach ($relative in $sourceMap.Keys) {
    if (-not $payloadMap.ContainsKey($relative) -or $payloadMap[$relative] -ne $sourceMap[$relative]) {
      Fail "Source/payload mismatch: $relative"
    }
  }
}

Write-Host ("[ok] {0} Skills validated." -f $skillDirs.Count) -ForegroundColor Green
Write-Host ("[ok] {0} SubAgents validated." -f $agentFiles.Count) -ForegroundColor Green
Write-Host '[ok] Frontmatter, instruction bodies and available payload copies are consistent.' -ForegroundColor Green
