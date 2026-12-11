#requires -Version 5.1
# Enables opencode-mem without replacing the user's existing OpenCode JSONC config.
param([string]$ConfigDir = (Join-Path $env:USERPROFILE '.config\opencode'))
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$plugin = 'opencode-mem@3'

function Skip-Trivia([string]$text, [int]$position) {
  while ($position -lt $text.Length) {
    if ([char]::IsWhiteSpace($text[$position])) { $position++; continue }
    if ($position + 1 -lt $text.Length -and $text.Substring($position, 2) -eq '//') {
      $position += 2
      while ($position -lt $text.Length -and $text[$position] -ne [char]10) { $position++ }
      continue
    }
    if ($position + 1 -lt $text.Length -and $text.Substring($position, 2) -eq '/*') {
      $end = $text.IndexOf('*/', $position + 2, [System.StringComparison]::Ordinal)
      if ($end -lt 0) { throw 'Unterminated JSONC block comment.' }
      $position = $end + 2
      continue
    }
    break
  }
  return $position
}

function Read-StringEnd([string]$text, [int]$start) {
  $escaped = $false
  for ($i = $start + 1; $i -lt $text.Length; $i++) {
    $c = $text[$i]
    if ($escaped) { $escaped = $false; continue }
    if ($c -eq '\') { $escaped = $true; continue }
    if ($c -eq '"') { return $i }
  }
  throw 'Unterminated JSONC string.'
}

function Find-RootClose([string]$text) {
  $curly = 0; $square = 0; $line = $false; $block = $false; $string = $false; $escaped = $false
  for ($i = 0; $i -lt $text.Length; $i++) {
    $c = $text[$i]
    $next = if ($i + 1 -lt $text.Length) { $text[$i + 1] } else { [char]0 }
    if ($line) { if ($c -eq [char]10) { $line = $false }; continue }
    if ($block) { if ($c -eq '*' -and $next -eq '/') { $block = $false; $i++ }; continue }
    if ($string) {
      if ($escaped) { $escaped = $false; continue }
      if ($c -eq '\') { $escaped = $true; continue }
      if ($c -eq '"') { $string = $false }; continue
    }
    if ($c -eq '/' -and $next -eq '/') { $line = $true; $i++; continue }
    if ($c -eq '/' -and $next -eq '*') { $block = $true; $i++; continue }
    if ($c -eq '"') { $string = $true; continue }
    if ($c -eq '{') { $curly++; continue }
    if ($c -eq '[') { $square++; continue }
    if ($c -eq ']') { $square--; continue }
    if ($c -eq '}') { $curly--; if ($curly -eq 0 -and $square -eq 0) { return $i } }
  }
  throw 'Could not find the closing brace of the OpenCode config.'
}

function Find-PluginsArray([string]$text) {
  $curly = 0; $square = 0; $line = $false; $block = $false
  for ($i = 0; $i -lt $text.Length; $i++) {
    $c = $text[$i]
    $next = if ($i + 1 -lt $text.Length) { $text[$i + 1] } else { [char]0 }
    if ($line) { if ($c -eq [char]10) { $line = $false }; continue }
    if ($block) { if ($c -eq '*' -and $next -eq '/') { $block = $false; $i++ }; continue }
    if ($c -eq '/' -and $next -eq '/') { $line = $true; $i++; continue }
    if ($c -eq '/' -and $next -eq '*') { $block = $true; $i++; continue }
    if ($c -eq '"') {
      $end = Read-StringEnd $text $i
      if ($curly -eq 1 -and $square -eq 0 -and $text.Substring($i, $end - $i + 1) -eq '"plugins"') {
        $colon = Skip-Trivia $text ($end + 1)
        if ($colon -lt $text.Length -and $text[$colon] -eq ':') {
          $value = Skip-Trivia $text ($colon + 1)
          if ($value -lt $text.Length -and $text[$value] -eq '[') { return $value }
          throw 'The existing top-level "plugins" setting is not an array; it was left unchanged.'
        }
      }
      $i = $end
      continue
    }
    if ($c -eq '{') { $curly++; continue }
    if ($c -eq '}') { $curly--; continue }
    if ($c -eq '[') { $square++; continue }
    if ($c -eq ']') { $square--; continue }
  }
  return -1
}

function Find-ArrayClose([string]$text, [int]$start) {
  $depth = 0; $line = $false; $block = $false; $string = $false; $escaped = $false
  for ($i = $start; $i -lt $text.Length; $i++) {
    $c = $text[$i]
    $next = if ($i + 1 -lt $text.Length) { $text[$i + 1] } else { [char]0 }
    if ($line) { if ($c -eq [char]10) { $line = $false }; continue }
    if ($block) { if ($c -eq '*' -and $next -eq '/') { $block = $false; $i++ }; continue }
    if ($string) {
      if ($escaped) { $escaped = $false; continue }
      if ($c -eq '\') { $escaped = $true; continue }
      if ($c -eq '"') { $string = $false }; continue
    }
    if ($c -eq '/' -and $next -eq '/') { $line = $true; $i++; continue }
    if ($c -eq '/' -and $next -eq '*') { $block = $true; $i++; continue }
    if ($c -eq '"') { $string = $true; continue }
    if ($c -eq '[') { $depth++; continue }
    if ($c -eq ']') { $depth--; if ($depth -eq 0) { return $i } }
  }
  throw 'Could not find the end of the plugins array.'
}

New-Item -ItemType Directory -Path $ConfigDir -Force | Out-Null
$configFiles = @(
  (Join-Path $ConfigDir 'opencode.jsonc'),
  (Join-Path $ConfigDir 'opencode.json')
) | Where-Object { Test-Path -LiteralPath $_ }
if ($configFiles.Count -gt 0) {
  $configPath = $configFiles[0]
  $raw = Get-Content -Raw -LiteralPath $configPath
} else {
  $configPath = Join-Path $ConfigDir 'opencode.jsonc'
  $nl = [Environment]::NewLine
  $raw = '{' + $nl + '  "$schema": "https://opencode.ai/config.json"' + $nl + '}' + $nl
}

$arrayStart = Find-PluginsArray $raw
if ($arrayStart -ge 0) {
  $arrayEnd = Find-ArrayClose $raw $arrayStart
  $arrayText = $raw.Substring($arrayStart, $arrayEnd - $arrayStart + 1)
  if ($arrayText -notmatch [regex]::Escape($plugin)) {
    $insideRaw = $raw.Substring($arrayStart + 1, $arrayEnd - $arrayStart - 1)
    $firstItem = Skip-Trivia $raw ($arrayStart + 1)
    $emptyArray = $firstItem -ge $arrayEnd
    $hasTrailingComma = $insideRaw -match ',\s*(?:(?://[^\r\n]*)|(?:/\*.*?\*/\s*))*
  }
} else {
  $rootEnd = Find-RootClose $raw
  $firstContent = Skip-Trivia $raw 1
  $hasContent = $firstContent -lt $rootEnd
  $hasTrailingComma = $before -match ',\s*(?:(?://[^\r\n]*)|(?:/\*.*?\*/\s*))*
  $nl = [Environment]::NewLine
  $addition = $nl + '  "plugins": ["' + $plugin + '"]' + $nl
  $raw = $raw.Insert($rootEnd, $separator + $addition)
}

if (Test-Path -LiteralPath $configPath) {
  Copy-Item -LiteralPath $configPath -Destination ($configPath + '.nextcode-backup') -Force
}
[System.IO.File]::WriteAllText($configPath, $raw, (New-Object System.Text.UTF8Encoding($false)))

# Auto-capture follows the provider/model selected in the user's OpenCode config.
$modelId = 'nemotron-3.5-super-vl-free'
$providerId = 'opencode'
$modelMatch = [regex]::Match($raw, '"model"\s*:\s*"([^"]+)"')
if ($modelMatch.Success -and $modelMatch.Groups[1].Value.Contains('/')) {
  $parts = $modelMatch.Groups[1].Value.Split('/', 2)
  $providerId = $parts[0]
  $modelId = $parts[1]
}
$memoryConfig = [ordered]@{
  storagePath = '~/.opencode-mem/data'
  autoCaptureEnabled = $true
  autoCaptureIdleDelayMs = 10000
  injectProfile = $true
  opencodeProvider = $providerId
  opencodeModel = $modelId
  webServerEnabled = $true
  webServerHost = '127.0.0.1'
  webServerPort = 4747
  databaseEncryptionEnabled = $true
}
$memoryPath = Join-Path $ConfigDir 'opencode-mem.jsonc'
$memoryJson = $memoryConfig | ConvertTo-Json -Depth 10
[System.IO.File]::WriteAllText($memoryPath, "$memoryJson" + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))

Write-Host '[ok] opencode-mem@3 registered in the global OpenCode config.' -ForegroundColor Green
Write-Host '[ok] Adaptive memory config saved to opencode-mem.jsonc.' -ForegroundColor Green
Write-Host '[info] First start downloads the local embedding model; memory data stays under ~/.opencode-mem/data.' -ForegroundColor Cyan
Write-Host '[info] Memory web UI is bound to 127.0.0.1:4747 only.' -ForegroundColor Cyan

    $addition = if ($emptyArray -or $hasTrailingComma) { '"' + $plugin + '"' } else { ', "' + $plugin + '"' }
    $raw = $raw.Insert($arrayEnd, $addition)
  }
} else {
  $rootEnd = Find-RootClose $raw
  $firstContent = Skip-Trivia $raw 1
  $hasContent = $firstContent -lt $rootEnd
  $separator = if ($hasContent) { ',' } else { '' }
  $nl = [Environment]::NewLine
  $addition = $nl + '  "plugins": ["' + $plugin + '"]' + $nl
  $raw = $raw.Insert($rootEnd, $separator + $addition)
}

if (Test-Path -LiteralPath $configPath) {
  Copy-Item -LiteralPath $configPath -Destination ($configPath + '.nextcode-backup') -Force
}
[System.IO.File]::WriteAllText($configPath, $raw, (New-Object System.Text.UTF8Encoding($false)))

# Auto-capture follows the provider/model selected in the user's OpenCode config.
$modelId = 'nemotron-3.5-super-vl-free'
$providerId = 'opencode'
$modelMatch = [regex]::Match($raw, '"model"\s*:\s*"([^"]+)"')
if ($modelMatch.Success -and $modelMatch.Groups[1].Value.Contains('/')) {
  $parts = $modelMatch.Groups[1].Value.Split('/', 2)
  $providerId = $parts[0]
  $modelId = $parts[1]
}
$memoryConfig = [ordered]@{
  storagePath = '~/.opencode-mem/data'
  autoCaptureEnabled = $true
  autoCaptureIdleDelayMs = 10000
  injectProfile = $true
  opencodeProvider = $providerId
  opencodeModel = $modelId
  webServerEnabled = $true
  webServerHost = '127.0.0.1'
  webServerPort = 4747
  databaseEncryptionEnabled = $true
}
$memoryPath = Join-Path $ConfigDir 'opencode-mem.jsonc'
$memoryJson = $memoryConfig | ConvertTo-Json -Depth 10
[System.IO.File]::WriteAllText($memoryPath, "$memoryJson" + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))

Write-Host '[ok] opencode-mem@3 registered in the global OpenCode config.' -ForegroundColor Green
Write-Host '[ok] Adaptive memory config saved to opencode-mem.jsonc.' -ForegroundColor Green
Write-Host '[info] First start downloads the local embedding model; memory data stays under ~/.opencode-mem/data.' -ForegroundColor Cyan
Write-Host '[info] Memory web UI is bound to 127.0.0.1:4747 only.' -ForegroundColor Cyan

  $separator = if ($hasContent -and -not $hasTrailingComma) { ',' } else { '' }
  $nl = [Environment]::NewLine
  $addition = $nl + '  "plugins": ["' + $plugin + '"]' + $nl
  $raw = $raw.Insert($rootEnd, $separator + $addition)
}

if (Test-Path -LiteralPath $configPath) {
  Copy-Item -LiteralPath $configPath -Destination ($configPath + '.nextcode-backup') -Force
}
[System.IO.File]::WriteAllText($configPath, $raw, (New-Object System.Text.UTF8Encoding($false)))

# Auto-capture follows the provider/model selected in the user's OpenCode config.
$modelId = 'nemotron-3.5-super-vl-free'
$providerId = 'opencode'
$modelMatch = [regex]::Match($raw, '"model"\s*:\s*"([^"]+)"')
if ($modelMatch.Success -and $modelMatch.Groups[1].Value.Contains('/')) {
  $parts = $modelMatch.Groups[1].Value.Split('/', 2)
  $providerId = $parts[0]
  $modelId = $parts[1]
}
$memoryConfig = [ordered]@{
  storagePath = '~/.opencode-mem/data'
  autoCaptureEnabled = $true
  autoCaptureIdleDelayMs = 10000
  injectProfile = $true
  opencodeProvider = $providerId
  opencodeModel = $modelId
  webServerEnabled = $true
  webServerHost = '127.0.0.1'
  webServerPort = 4747
  databaseEncryptionEnabled = $true
}
$memoryPath = Join-Path $ConfigDir 'opencode-mem.jsonc'
$memoryJson = $memoryConfig | ConvertTo-Json -Depth 10
[System.IO.File]::WriteAllText($memoryPath, "$memoryJson" + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))

Write-Host '[ok] opencode-mem@3 registered in the global OpenCode config.' -ForegroundColor Green
Write-Host '[ok] Adaptive memory config saved to opencode-mem.jsonc.' -ForegroundColor Green
Write-Host '[info] First start downloads the local embedding model; memory data stays under ~/.opencode-mem/data.' -ForegroundColor Cyan
Write-Host '[info] Memory web UI is bound to 127.0.0.1:4747 only.' -ForegroundColor Cyan

    $addition = if ($emptyArray -or $hasTrailingComma) { '"' + $plugin + '"' } else { ', "' + $plugin + '"' }
    $raw = $raw.Insert($arrayEnd, $addition)
  }
} else {
  $rootEnd = Find-RootClose $raw
  $firstContent = Skip-Trivia $raw 1
  $hasContent = $firstContent -lt $rootEnd
  $separator = if ($hasContent) { ',' } else { '' }
  $nl = [Environment]::NewLine
  $addition = $nl + '  "plugins": ["' + $plugin + '"]' + $nl
  $raw = $raw.Insert($rootEnd, $separator + $addition)
}

if (Test-Path -LiteralPath $configPath) {
  Copy-Item -LiteralPath $configPath -Destination ($configPath + '.nextcode-backup') -Force
}
[System.IO.File]::WriteAllText($configPath, $raw, (New-Object System.Text.UTF8Encoding($false)))

# Auto-capture follows the provider/model selected in the user's OpenCode config.
$modelId = 'nemotron-3.5-super-vl-free'
$providerId = 'opencode'
$modelMatch = [regex]::Match($raw, '"model"\s*:\s*"([^"]+)"')
if ($modelMatch.Success -and $modelMatch.Groups[1].Value.Contains('/')) {
  $parts = $modelMatch.Groups[1].Value.Split('/', 2)
  $providerId = $parts[0]
  $modelId = $parts[1]
}
$memoryConfig = [ordered]@{
  storagePath = '~/.opencode-mem/data'
  autoCaptureEnabled = $true
  autoCaptureIdleDelayMs = 10000
  injectProfile = $true
  opencodeProvider = $providerId
  opencodeModel = $modelId
  webServerEnabled = $true
  webServerHost = '127.0.0.1'
  webServerPort = 4747
  databaseEncryptionEnabled = $true
}
$memoryPath = Join-Path $ConfigDir 'opencode-mem.jsonc'
$memoryJson = $memoryConfig | ConvertTo-Json -Depth 10
[System.IO.File]::WriteAllText($memoryPath, "$memoryJson" + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))

Write-Host '[ok] opencode-mem@3 registered in the global OpenCode config.' -ForegroundColor Green
Write-Host '[ok] Adaptive memory config saved to opencode-mem.jsonc.' -ForegroundColor Green
Write-Host '[info] First start downloads the local embedding model; memory data stays under ~/.opencode-mem/data.' -ForegroundColor Cyan
Write-Host '[info] Memory web UI is bound to 127.0.0.1:4747 only.' -ForegroundColor Cyan
