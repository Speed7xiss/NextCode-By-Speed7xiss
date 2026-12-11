#requires -Version 5.1
# Optional local brain for NextCode. Uses llama.cpp (OpenAI-compatible server),
# NOT Ollama. The exclusive opencode/* models remain the default.
param(
  [switch]$Check,
  [switch]$SetDefault,
  [switch]$Gpu,
  [switch]$StartNow,
  [string]$Model = 'ggml-org/Qwen3.5-0.8B-GGUF',
  [int]$Port = 8080
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path))
$stateDir = Join-Path $env:LOCALAPPDATA 'NextCode'
$runtime = Join-Path $stateDir 'local-runtime'
$modelConfigPath = Join-Path $stateDir 'local-model.json'
$configPath = Join-Path $env:USERPROFILE '.config\opencode\opencode.json'
$baseUrl = 'http://127.0.0.1:' + $Port + '/v1'

function Step([string]$text) { Write-Host ('[local] ' + $text) -ForegroundColor Cyan }
function Done([string]$text) { Write-Host ('[ok] ' + $text) -ForegroundColor Green }

Step ('model: ' + $Model)
Step ('endpoint: ' + $baseUrl)
Step ('runtime: ' + $runtime)

$pattern = if ($Gpu) { '^llama-b\d+-bin-win-cuda-[\d.]+-x64\.zip$' } else { '^llama-b\d+-bin-win-cpu-x64\.zip$' }

if ($Check) {
  Write-Host ''
  Write-Host 'Plano (nada sera baixado com -Check):'
  Write-Host ('  1. localizar o release do llama.cpp com o binario ' + $pattern)
  Write-Host '  2. extrair llama-server.exe para local-runtime\'
  Write-Host '  3. salvar a configuração para o NextCode iniciar o servidor ao abrir'
  Write-Host '  4. registrar o provider local/nextcode-local no opencode.json'
  if ($SetDefault) { Write-Host '  5. definir local/nextcode-local como modelo padrão' }
  if ($StartNow) { Write-Host '  6. iniciar o servidor agora' }
  Write-Host ''
  Write-Host 'Troque o modelo com -Model "org/repo-GGUF". Modelos com visao precisam'
  Write-Host 'de um projector mmproj; use -Model com um GGUF multimodal e adicione'
  Write-Host '--mmproj <arquivo> se o servidor pedir.'
  exit 0
}

Step 'localizando o binario do llama.cpp'
$releases = Invoke-RestMethod -Uri 'https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=10' -TimeoutSec 60
$asset = $null
foreach ($release in $releases) {
  $candidate = $release.assets | Where-Object { $_.name -match $pattern } | Select-Object -First 1
  if ($candidate) { $asset = $candidate; break }
}
if (-not $asset) { throw 'No llama.cpp Windows binary found in the last 10 releases.' }
Done ($asset.name)

New-Item -ItemType Directory -Path $runtime -Force | Out-Null
$zip = Join-Path $env:TEMP $asset.name
if (-not (Test-Path -LiteralPath (Join-Path $runtime 'llama-server.exe'))) {
  Step 'baixando o runtime'
  Invoke-RestMethod -Uri $asset.browser_download_url -OutFile $zip -TimeoutSec 900
  Expand-Archive -LiteralPath $zip -DestinationPath $runtime -Force
  Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
}
$server = Get-ChildItem -LiteralPath $runtime -Recurse -Filter 'llama-server.exe' | Select-Object -First 1
if (-not $server) { throw 'llama-server.exe not found after extraction.' }
Done ('servidor: ' + $server.FullName)

Step 'salvando a configuração de inicialização automática'
New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
$localConfig = [ordered]@{
  enabled = $true
  model = $Model
  port = $Port
  serverPath = $server.FullName
}
$localJson = $localConfig | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($modelConfigPath, "$localJson`n", (New-Object System.Text.UTF8Encoding($false)))
Done ('configuração salva em ' + $modelConfigPath)

if ($StartNow) {
  Step 'iniciando o servidor local agora'
  $listening = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $listening) {
    $arguments = @('--host','127.0.0.1','--port',[string]$Port,'-hf',$Model)
    Start-Process -FilePath $server.FullName -ArgumentList $arguments -WorkingDirectory $server.DirectoryName -WindowStyle Hidden
    Start-Sleep -Seconds 3
  }
  Done 'servidor local solicitado'
} else {
  Done 'o NextCode iniciará o servidor automaticamente ao abrir o aplicativo'
}

Step 'registrando o provider local'
$config = if (Test-Path -LiteralPath $configPath) {
  Get-Content -Raw -LiteralPath $configPath | ConvertFrom-Json
} else {
  [ordered]@{ '$schema' = 'https://opencode.ai/config.json' }
}
$provider = [ordered]@{
  name = 'NextCode Local'
  package = '@opencode/ai/providers/openai-compatible'
  settings = [ordered]@{ baseURL = $baseUrl }
  models = [ordered]@{ 'nextcode-local' = [ordered]@{ name = 'NextCode Local (llama.cpp)' } }
}
if ($config -is [System.Collections.IDictionary]) {
  if (-not $config.Contains('providers')) { $config['providers'] = [ordered]@{} }
  $config['providers']['local'] = $provider
  if ($SetDefault) { $config['model'] = 'local/nextcode-local' }
} else {
  if (-not $config.PSObject.Properties['providers']) {
    $config | Add-Member -NotePropertyName 'providers' -NotePropertyValue ([ordered]@{}) -Force
  }
  $config.providers | Add-Member -NotePropertyName 'local' -NotePropertyValue $provider -Force
  if ($SetDefault) { $config | Add-Member -NotePropertyName 'model' -NotePropertyValue 'local/nextcode-local' -Force }
}
$json = $config | ConvertTo-Json -Depth 30
[System.IO.File]::WriteAllText($configPath, "$json`n", (New-Object System.Text.UTF8Encoding($false)))
Done ('provider local/nextcode-local em ' + $baseUrl)

Write-Host ''
Write-Host 'IA local configurada. Abra o NextCode para iniciar o servidor automaticamente.'
Write-Host 'Selecione local/nextcode-local no seletor de modelos.'
Write-Host 'O modelo exclusivo continua como padrão até usar -SetDefault.'
