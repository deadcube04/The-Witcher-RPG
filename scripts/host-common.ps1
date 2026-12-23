$HostKeys = 'INSTANCE','DB_PASSWORD','KC_DB_PASSWORD','KC_BOOTSTRAP_ADMIN_PASSWORD','SESSION_KEY','OIDC_SECRET','MANAGEMENT_SECRET','S3_SECRET_KEY','MINIO_ROOT_PASSWORD','MEDIA_PASSWORD','APP_PASSWORD'
function Assert-HostEnvironment($Values) {
    foreach ($key in $Values.Keys) {
        if ($key -match '^(COMPOSE_|DOCKER_(HOST|CONTEXT|TLS|CERT)|DATABASE_URL|PG[A-Z]+$|S3_|KC_|MINIO_|TABLE_|HTTP_ADDR|NEXUS_|CORS_|BACKCHANNEL_URL|SERVICE_TEST_DATABASE_URL|HOST_DNS)' -or $key -in $HostKeys) {
            throw "Remove inherited variable $key before operating the host."
        }
    }
}
function Assert-HostResource($Project,$Owner,$Expected,$ExpectedProject="rpg-host") {
    if ($ExpectedProject -cnotmatch '^rpg-host(-[0-9a-f]{12})?$' -or $Project -cne $ExpectedProject) { throw 'Unexpected project' }
    if (!$Expected -or $Owner -cne $Expected) { throw 'Unexpected owner' }
}
function Resolve-HostChild($Root,$Name) {
    if ($Name -cnotmatch '^[a-zA-Z0-9][a-zA-Z0-9_.-]*$' -or $Name.EndsWith('.')) { throw 'Invalid path' }
    $item = Join-Path $Root $Name
    if ((Test-Path -LiteralPath $item) -and ((Get-Item -Force -LiteralPath $item).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Redirected path' }
    return $item
}
function Assert-HostPort([int]$Port) {
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$Port)
    try { $listener.Start() } catch { throw "Occupied port $Port" } finally { $listener.Stop() }
}
function Assert-HostSettings($Values,$DnsName) {
    if ($DnsName -cnotmatch '^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$' -or $Values.HOST_DNS -cne $DnsName) { throw 'Unexpected DNS name' }
    foreach ($key in $HostKeys) {
        if ($Values[$key] -cnotmatch '^[a-f0-9]{64}$') { throw "Missing or invalid $key" }
    }
    if ($Values.Count -ne ($HostKeys.Count + 1) -or ($Values.Values | Sort-Object -Unique).Count -ne $Values.Count) { throw 'Unexpected or repeated settings' }
}
function New-HostSettings($DnsName) {
    $cfg = @{HOST_DNS=$DnsName}
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        foreach ($key in $HostKeys) {
            $bytes = New-Object byte[] 32
            $rng.GetBytes($bytes)
            $cfg[$key] = [BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
        }
    } finally { $rng.Dispose() }
    Assert-HostSettings $cfg $DnsName
    return $cfg
}
function Invoke-Checked($Program,[string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
function Read-HostSettings($Path) {
    $cfg = @{}
    foreach ($line in [IO.File]::ReadAllLines($Path)) {
        if ($line -cnotmatch '^([A-Z0-9_]+)=([a-z0-9.-]+)$' -or $cfg.ContainsKey($Matches[1])) { throw 'Invalid host.env' }
        $cfg[$Matches[1]] = $Matches[2]
    }
    Assert-HostSettings $cfg $cfg.HOST_DNS
    return $cfg
}
function Get-HostDNS {
    $state = (Invoke-Checked tailscale @('status','--json') | ConvertFrom-Json)
    if ($state.BackendState -ne 'Running') { throw 'Tailscale offline' }
    return $state.Self.DNSName.TrimEnd('.')
}

function Test-ServeRule($State,$DnsName) {
    $binding = "${DnsName}:443"
    if ($State.AllowFunnel.$binding) { throw 'Funnel is not permitted' }
    if (!$State.TCP.'443' -and !$State.Web.$binding) { return $false }
    $routes = $State.Web.$binding.Handlers
    if (!$State.TCP.'443'.HTTPS -or $routes.'/'.Proxy -cne 'http://127.0.0.1:13000' -or @($routes.PSObject.Properties).Count -ne 1) {
        throw 'Conflicting Serve rule'
    }
    return $true
}
function Test-HostServe {
    $state = Invoke-Checked tailscale @('serve','status','--json') | ConvertFrom-Json
    if (!$state) { throw 'Unable to verify Serve configuration' }
    Test-ServeRule $state $cfg.HOST_DNS
}
