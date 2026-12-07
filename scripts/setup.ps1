param([switch]$OfflineOnly)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (!(Test-Path '.venv/Scripts/python.exe')) {
    if (Test-Path '.python/python.exe') { $runtime = '.python/python.exe'; $versionArgs = @() }
    elseif (Get-Command py.exe -ErrorAction SilentlyContinue) { $runtime = 'py.exe'; $versionArgs = @('-3.12') }
    else { $runtime = 'python.exe'; $versionArgs = @() }
    & $runtime @versionArgs -c 'import sys; assert sys.version_info[:2] == (3,12), "Python 3.12 is required"'
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    & $runtime @versionArgs -m venv .venv
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
}
$requirements = if ($OfflineOnly) { 'requirements.txt' } else { 'requirements-live.txt' }
& .venv/Scripts/python.exe -m pip install -r $requirements
if ($LASTEXITCODE) { exit $LASTEXITCODE }
npm.cmd ci --no-audit --no-fund
if ($LASTEXITCODE) { exit $LASTEXITCODE }
node node_modules/@playwright/test/cli.js install
exit $LASTEXITCODE
