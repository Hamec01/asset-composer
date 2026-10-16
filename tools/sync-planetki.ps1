param([string]$GamePath = 'E:\Planetki', [switch]$Watch)
$ErrorActionPreference = 'Stop'
$editorRoot = Split-Path -Parent $PSScriptRoot
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodePath = if ($nodeCommand) { $nodeCommand.Source } else { Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' }
if (!(Test-Path -LiteralPath (Join-Path $GamePath 'project.godot'))) { throw 'GamePath must contain project.godot' }
function Get-SourceStamp {
  $paths = @('artifacts\asset-composer\src', 'artifacts\asset-composer\public\asset-packs', 'artifacts\asset-composer\scripts\planetki-export.ts')
  $lines = foreach ($path in $paths) { Get-ChildItem -LiteralPath (Join-Path $editorRoot $path) -Recurse -File | ForEach-Object { "$($_.FullName)|$($_.Length)|$($_.LastWriteTimeUtc.Ticks)" } }
  return ($lines | Sort-Object) -join "`n"
}
Push-Location (Join-Path $editorRoot 'artifacts\asset-composer')
$previousTarget = $env:PLANETKI_SYNC_TARGET
try {
  $env:PLANETKI_SYNC_TARGET = [System.IO.Path]::GetFullPath($GamePath)
  do {
    $stamp = Get-SourceStamp
    & $nodePath 'node_modules\vitest\vitest.mjs' run tests/planetkiSync.test.ts --maxWorkers=1
    if ($LASTEXITCODE -ne 0) { throw 'Planetki sync failed; inspect output above.' }
    if (!$Watch) { break }
    Write-Host 'Watching editor sources. Stop with Ctrl+C. Restart the game after a completed sync.'
    while ((Get-SourceStamp) -eq $stamp) { Start-Sleep -Seconds 3 }
    Start-Sleep -Seconds 2
  } while ($true)
} finally { $env:PLANETKI_SYNC_TARGET = $previousTarget; Pop-Location }
