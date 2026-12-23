# Runs the change lane from a clean copy of the published main branch.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\run-lane.ps1 -Tirion C:\path\to\tirion.exe
# It works only in this folder. It never opens the folder of a running shift.
param([Parameter(Mandatory = $true)][string]$Tirion, [string]$Model = "qwen2.5-coder:7b", [int]$WaitMinutes = 30, [int]$Changes = 1)

$Root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $Root
$Git = "C:\Program Files\Git\cmd\git.exe"

if (-not (Test-Path -LiteralPath $Tirion)) { Write-Host "Tirion was not found at $Tirion"; exit 1 }
if (-not (Test-Path -LiteralPath $Git)) { Write-Host "Git was not found at $Git"; exit 1 }
try { $Tags = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 10 }
catch { Write-Host "Ollama is not running. Start it and run this again."; exit 1 }
if (-not ($Tags.models.name -contains $Model)) { Write-Host "Ollama does not have $Model"; exit 1 }

$env:TIRION_BIN = (Resolve-Path -LiteralPath $Tirion).Path
$env:TIRION_BUILD_PROVIDER_PROFILE = "ollama"
$env:TIRION_BUILD_BASE_MODEL = $Model
$env:OLLAMA_MODEL = $Model

# An unfinished change continues where it stopped, so the copy is updated only when there is none.
if (-not (Test-Path -LiteralPath "state\lane\checkpoint.json")) {
  if (& $Git status --porcelain) { Write-Host "This folder has uncommitted files. Nothing was started."; exit 1 }
  $Deadline = (Get-Date).AddMinutes($WaitMinutes)
  while ($true) {
    & $Git fetch --quiet origin main
    & $Git cat-file -e "FETCH_HEAD:scripts/change.js" 2>$null
    if ($LASTEXITCODE -eq 0) { break }
    if ((Get-Date) -gt $Deadline) { Write-Host "The lane is not on main yet. Merge it, then run this again."; exit 1 }
    Write-Host "Waiting for the lane to be merged into main..."
    Start-Sleep -Seconds 20
  }
  & $Git checkout --quiet -B main FETCH_HEAD
  if ($LASTEXITCODE -ne 0) { exit 1 }
}

& npm.cmd ci --ignore-scripts
if ($LASTEXITCODE -ne 0) { exit 1 }

New-Item -ItemType Directory -Force -Path runs | Out-Null
$Console = "runs\lane-console-" + (Get-Date -Format "yyyy-MM-dd-HHmmss") + ".txt"
$Code = 0
for ($i = 1; $i -le $Changes -and $Code -eq 0; $i++) {
  Write-Host "Change $i of $Changes"
  & node scripts/change.js 2>&1 | ForEach-Object { "$_" } | Tee-Object -Append -FilePath $Console
  $Code = $LASTEXITCODE
}
Write-Host "Full output: $Root\$Console"
exit $Code
