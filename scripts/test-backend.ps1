param([switch]$Integration, [switch]$Race, [switch]$KeepWork)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$previousCache = $env:GOCACHE
$previousDatabase = $env:SERVICE_TEST_DATABASE_URL
$testExitCode = 1
Push-Location (Join-Path $projectRoot 'backend')
try {
    $env:GOCACHE = Join-Path $projectRoot '.cache/go-build'
    if ($Integration -and -not $env:SERVICE_TEST_DATABASE_URL) {
        $envPath = Join-Path $projectRoot 'backend/.env'
        $databaseLine = Get-Content -LiteralPath $envPath | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
        if (-not $databaseLine) { throw 'Configure SERVICE_TEST_DATABASE_URL ou DATABASE_URL em backend/.env.' }
        $env:SERVICE_TEST_DATABASE_URL = $databaseLine.Substring(13).Trim().Trim('"').Trim("'")
    }
    if ($Integration -and -not $env:SERVICE_TEST_DATABASE_URL) {
        throw 'A URL de PostgreSQL nao pode estar vazia nos testes de integracao.'
    }
    if (-not $Integration) { $env:SERVICE_TEST_DATABASE_URL = $null }
    $testArgs = @('test', '-count=1', '-timeout=120s')
    if ($KeepWork) { $testArgs += '-work' }
    if ($Integration) {
        $testArgs += @('-coverpkg=./internal/...', "-coverprofile=$projectRoot/.cache/backend-coverage.out")
    }
    if ($Race) { $testArgs += '-race' }
    $testArgs += './...'
    & go @testArgs
    $testExitCode = $LASTEXITCODE
} finally {
    $env:GOCACHE = $previousCache
    $env:SERVICE_TEST_DATABASE_URL = $previousDatabase
    Pop-Location
}
exit $testExitCode
