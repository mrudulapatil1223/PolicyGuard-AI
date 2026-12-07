Set-Location (Join-Path $PSScriptRoot '..')
$env:APP_MODE = 'demo'
node scripts/run.mjs app
exit $LASTEXITCODE
