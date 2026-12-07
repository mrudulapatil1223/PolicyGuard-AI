Set-Location (Join-Path $PSScriptRoot '..')
node scripts/run.mjs offline
exit $LASTEXITCODE
