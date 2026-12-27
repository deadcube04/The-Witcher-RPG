$origin = "https://$($cfg.HOST_DNS)"
function Invoke-HostSql($SqlPath) {
    Invoke-Compose @('cp',$SqlPath,'db:/tmp/host.sql')
    Invoke-Compose @('exec','-T','db','psql','-X','-q','-v','ON_ERROR_STOP=1','-1','-U','postgres','-d','nexus','-f','/tmp/host.sql')
}
function Invoke-HostMigration {
    Invoke-Compose @('run','--rm','-T','migrate','up')
    Invoke-Compose @('run','--rm','-T','migrate','check')
    Invoke-HostSql "$(Get-HostRelease $env:RELEASE)/grants.sql"
}
function Wait-HostReady {
    $check = @('curl.exe','--noproxy','*','-fs','--max-time','4','-H',"Host: $($cfg.HOST_DNS)")
    $base = 'http://127.0.0.1:13000'
    for ($i=0; $i -lt 60; $i++) {
        $curlArgs=$check[1..7]
        $discovery = & curl.exe @curlArgs "$base/realms/rpg-manager/.well-known/openid-configuration" 2>$null
        if ($LASTEXITCODE -eq 0) {
            if (($discovery | ConvertFrom-Json).issuer -cne "$origin/realms/rpg-manager") { throw 'Wrong issuer' }
            if ((Invoke-Checked curl.exe ($check[1..7]+ "$base/api/ready") | ConvertFrom-Json).status -ne 'ready') { throw 'API unavailable' }
            Invoke-Checked curl.exe ($check[1..7]+@('-o','NUL',"$base/index.html"))
            return
        }
        Start-Sleep 2
    }
    throw 'Keycloak unavailable'
}
function Install-HostTable {
    Assert-HostSettings $cfg (Get-HostDNS)
    if (Test-HostServe) { throw 'Disable existing Serve rule before installation' }
    Assert-HostPort 13000
    $dir = Get-HostRelease $Version
    $catalog = Resolve-HostChild $root 'catalog.sql'
    $source = Join-Path (Get-Location) 'dumps/rpg-manager-data-backup.sql'
    if (!(Test-Path -LiteralPath $source)) {
        $common=Invoke-Checked git @('rev-parse','--path-format=absolute','--git-common-dir')
        $source=Join-Path (Split-Path $common) 'dumps/rpg-manager-data-backup.sql'
    }
    Export-HostCatalog "$dir/schema.sql" $source $catalog
    Invoke-Compose @('up','-d','--wait','db','keycloak-db','minio')
    $empty = Invoke-Compose @('exec','-T','db','psql','-XAt','-U','postgres','-d','nexus','-c',"SELECT to_regnamespace('core') IS NULL")
    if ($empty -eq 't') { Invoke-HostSql $catalog }
    Invoke-HostMigration
    Invoke-Compose @('run','--rm','-T','storage-init')
    Invoke-Compose @('run','--rm','-T','media-init')
    Invoke-Compose @('up','-d','--wait')
    Wait-HostReady
    $key = Resolve-HostChild $root 'first-admin.key'
    if (!(Test-Path $key)) {
        $hasAdmin = Invoke-Compose @('exec','-T','db','psql','-XAt','-U','postgres','-d','nexus','-c','SELECT EXISTS(SELECT FROM public.users)')
        if ($hasAdmin -eq 'f') { Invoke-Compose @('exec','-T','api','provision','host-admin') }
        Invoke-Compose @('cp','api:/tmp/first-admin.key',$key)
        Invoke-Compose @('exec','-T','api','unlink','/tmp/first-admin.key')
    }
    Save-HostState $activeFile $Version $project
    Write-Output "Account nexusadmin. Temporary credential in $key. Serve is still off."
}
function Show-HostStatus {
    Write-Output "Release: $current, URL: $origin"
    Invoke-Compose @('ps','--all','--format','table {{.Service}}\t{{.State}}\t{{.Status}}')
    try {
        Assert-HostSettings $cfg (Get-HostDNS)
        if (Test-HostServe) { Write-Output 'Serve active' } else { Write-Output 'Serve inactive' }
    } catch { Write-Warning 'Remote access unavailable or conflicting rule' }
    $last = Get-ChildItem "$root/backups" -Filter '*.age' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($last) { Write-Output "Last backup: $($last.Name) $($last.LastWriteTime)" }
    else { Write-Output 'No verified backup yet' }
}
function Start-HostTable {
    Assert-ProductionVersion $current
    Assert-HostSettings $cfg (Get-HostDNS)
    $published = Test-HostServe
    if (!(Invoke-Compose @('ps','--status','running','-q','web'))) { Assert-HostPort 13000 }
    Invoke-Compose @('up','-d','--wait','--no-build')
    Wait-HostReady
    if (!$published) {
        Assert-ProductionVersion $current
        Invoke-Checked tailscale @('serve','--bg','--https=443','http://127.0.0.1:13000')
        if (!(Test-HostServe)) { throw 'Serve rule missing' }
    }
    if (Test-Path $pending) {
        Move-Item -LiteralPath $pending -Destination (Resolve-HostChild $root ('published-'+[guid]::NewGuid().ToString('N')))
    }
    Write-Output $origin
}
function Stop-HostTable {
    try {
        if (Test-HostServe) { Invoke-Checked tailscale @('serve','--https=443','off') }
    } finally {
        Invoke-Compose @('stop')
    }
}
