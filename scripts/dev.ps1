param(
    [Parameter(Mandatory = $true)][ValidateSet('up', 'down')][string]$Action,
    [switch]$Rebuild
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $root 'local/dev'
$statePath = Join-Path $runtime 'state.json'
New-Item -ItemType Directory -Force -Path $runtime | Out-Null
$stdinPath = Join-Path $runtime 'stdin'
# Exclusive file handle prevents concurrent up/down operations.
$lock = [System.IO.File]::Open((Join-Path $runtime 'lock'), 'OpenOrCreate', 'ReadWrite', 'None')
$composeArgs = @('compose', '--project-name', 'rpg-dev', '--profile', 'sso', '--env-file', "$root/backend/.env", '-f', "$root/compose.yaml")

function Save-State {
    $state | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $statePath -Encoding UTF8
}

function Stop-Stack {
    foreach ($entry in $state.processes) {
        $process = Get-Process -Id $entry.id -ErrorAction SilentlyContinue
        if ($process -and $process.StartTime.ToUniversalTime().Ticks.ToString() -eq $entry.started) {
            & taskkill.exe /PID $entry.id /T /F | Out-Host
            if ($LASTEXITCODE -ne 0 -and (Get-Process -Id $entry.id -ErrorAction SilentlyContinue)) {
                throw "Nao foi possivel encerrar $($entry.name). Execute just down novamente."
            }
        }
    }
    if ($state.compose) {
        & docker @composeArgs stop
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao parar o MinIO. Execute just down novamente.' }
    }
    Remove-Item -LiteralPath $statePath
}

function Start-ServiceProcess([string]$Name, [string]$File, [string[]]$Arguments, [string]$Directory) {
    $options = @{
        FilePath = $File
        WorkingDirectory = $Directory
        WindowStyle = 'Hidden'
        PassThru = $true
        RedirectStandardInput = $stdinPath
        RedirectStandardOutput = Join-Path $runtime "$Name.log"
        RedirectStandardError = Join-Path $runtime "$Name.err.log"
    }
    if ($Arguments.Count) { $options.ArgumentList = $Arguments }
    $process = Start-Process @options
    $state.processes += @{ name = $Name; id = $process.Id; started = $process.StartTime.ToUniversalTime().Ticks.ToString() }
    Save-State
    return $process
}

try {
    Set-Location $root
    if (Test-Path -LiteralPath $statePath) {
        $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
        if ($Action -eq 'up') { throw 'Existe uma execucao registrada. Execute just down antes de just up.' }
        Stop-Stack
        Write-Host 'Backend, frontend, Keycloak e MinIO encerrados. Containers e dados do MinIO preservados.'
        return
    }
    if ($Action -eq 'down') {
        Write-Host 'Nenhuma execucao registrada para encerrar.'
        return
    }
    # Only up needs stdin; never rewrite a file held by running services.
    if (-not (Test-Path -LiteralPath $stdinPath)) {
        [System.IO.File]::WriteAllText($stdinPath, '')
    }
    foreach ($tool in @('go', 'bun', 'docker', 'taskkill.exe')) {
        Get-Command $tool -ErrorAction Stop | Out-Null
    }
    if (-not (Test-Path "$root/backend/.env")) { throw 'Configure backend/.env antes de iniciar.' }
    if (-not (Test-Path "$root/frontend/node_modules")) { throw 'Instale as dependencias com bun install em frontend.' }
    $existing = & docker @composeArgs ps --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Docker indisponivel ou configuracao Compose invalida.' }
    if ($existing) { throw 'O projeto Docker rpg-dev ja possui containers em execucao sem registro local. Libere esse projeto antes de iniciar.' }

    # Build a direct executable so the recorded PID owns the backend itself.
    Push-Location "$root/backend"
    try {
        & go run ./cmd/migrate check
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao verificar as migracoes do banco. Confira a mensagem acima.' }
        & go build -o "$runtime/backend.exe" ./cmd/api
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o backend.' }
    } finally { Pop-Location }

    $state = @{ compose = $true; processes = @() }
    Save-State
    try {
        # Compose builds missing images on first use; rebuild existing ones only on request.
        $buildArgs = @()
        if ($Rebuild) { $buildArgs = @('--build') }
        & docker @composeArgs up -d @buildArgs --wait minio keycloak
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar MinIO.' }
        Push-Location "$root/backend"
        try { & go run ./cmd/media-init } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar o bucket do MinIO.' }
        $backend = Start-ServiceProcess 'backend' "$runtime/backend.exe" @() "$root/backend"
        $frontend = Start-ServiceProcess 'frontend' (Get-Command bun).Source @('run', 'dev', '--host', 'localhost', '--port', '5173', '--strictPort') "$root/frontend"
        Start-Sleep -Seconds 3
        $backend.Refresh()
        $frontend.Refresh()
        if ($backend.HasExited -or $frontend.HasExited) { throw "Um servico encerrou durante a inicializacao. Consulte os logs em $runtime." }
        $backendListener = Get-NetTCPConnection -OwningProcess $backend.Id -State Listen -ErrorAction Stop | Select-Object -First 1
        $backendUrl = "http://$($backendListener.LocalAddress):$($backendListener.LocalPort)"
        Write-Host 'Servicos iniciados:'
        Write-Host "  Backend:  $backendUrl"
        Write-Host "  Keycloak: http://localhost:8180"
        Write-Host '  Frontend: http://localhost:5173'
        Write-Host '  MinIO:    http://127.0.0.1:19001 (console; API S3 na porta 19000)'
        Write-Host "Logs: $runtime. Para encerrar: just down"
    } catch {
        $failure = $_
        Stop-Stack
        throw $failure
    }
} finally {
    $lock.Dispose()
}
