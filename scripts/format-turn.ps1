#Requires -Version 7.0
$ErrorActionPreference = 'Stop'
$eventData = [Console]::In.ReadToEnd() | ConvertFrom-Json
$root = Split-Path $PSScriptRoot -Parent
$cache = Join-Path $root '.cache/format-turn'
foreach ($id in @($eventData.session_id, $eventData.turn_id)) {
    if (!$id -or $id -notmatch '^[a-zA-Z0-9_-]+$') {
        throw 'Identificador de turno ausente ou invalido.'
    }
}
$snapshot = Join-Path $cache "$($eventData.session_id).$($eventData.turn_id).json"

function Get-SourceHashes {
    $paths = git ls-files -z --cached --others --exclude-standard -- 'backend/*.go' 'frontend/'
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao listar arquivos do projeto.' }
    $hashes = @{}
    foreach ($path in ($paths -split "`0")) {
        if (!$path -or $path -match '(^|/)(vendor|node_modules|dist|coverage)/') { continue }
        if ($path -like 'frontend/*' -and $path -notmatch '\.([cm]?[jt]sx?|jsonc?|css|html)$') { continue }
        if (!(Test-Path -LiteralPath $path -PathType Leaf)) { continue }
        if ((Get-Item -LiteralPath $path).LinkType) { continue }
        $hashes[$path] = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
    }
    return $hashes
}

Push-Location $root
try {
    if ($eventData.hook_event_name -eq 'UserPromptSubmit') {
        # Additional messages in the same turn must preserve its original baseline.
        if (!(Test-Path -LiteralPath $snapshot)) {
            New-Item -ItemType Directory -Force -Path $cache | Out-Null
            Get-SourceHashes | ConvertTo-Json -Compress | Set-Content -LiteralPath $snapshot
        }
        return
    }
    if ($eventData.hook_event_name -ne 'Stop' -or !(Test-Path -LiteralPath $snapshot)) { return }

    $before = Get-Content -LiteralPath $snapshot -Raw | ConvertFrom-Json -AsHashtable
    $after = Get-SourceHashes
    $go = @()
    $front = @()
    foreach ($path in $after.Keys) {
        if ($before[$path] -eq $after[$path]) { continue }
        if ($path -like 'backend/*') { $go += Join-Path $root $path }
        else { $front += Join-Path $root $path }
    }
    if ($go.Count) {
        Set-Location (Join-Path $root 'backend')
        goimports -w @go
        if ($LASTEXITCODE -ne 0) { throw 'goimports falhou.' }
        gofmt -w @go
        if ($LASTEXITCODE -ne 0) { throw 'gofmt falhou.' }
    }
    if ($front.Count) {
        Set-Location (Join-Path $root 'frontend')
        # Stop expects empty stdout or JSON. Keep Biome diagnostics on stderr.
        bun run biome format --write --no-errors-on-unmatched @front | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Biome falhou ao formatar o frontend.' }
    }
    Remove-Item -LiteralPath $snapshot
} finally {
    Pop-Location
}
