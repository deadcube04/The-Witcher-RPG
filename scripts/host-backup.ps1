# The recovery key is external. The backup includes the private configuration, never the key.
function Get-BackupConfig {
    if (!(Test-Path -LiteralPath "$root/backup.json")) { throw 'Configure backup.json first. See docs/backend/host-tailscale.md' }
    $settings = Get-Content (Resolve-HostChild $root 'backup.json') -Raw | ConvertFrom-Json
    if ($settings.recipient -cnotmatch '^age1[a-z0-9]{58}$' -or !(Test-Path -LiteralPath $settings.destination -PathType Container)) { throw 'Check backup.json and external drive' }
    if (!(Get-Command age.exe -CommandType Application)) { throw 'Install age first' }
    return $settings
}
function Invoke-MediaCopy($Directory,[switch]$Restore) {
    Invoke-Compose @('up','-d','media-copy')
    try {
        if ($Restore) {
            Invoke-Compose @('cp',"$Directory/media.tar",'media-copy:/tmp/media.tar')
            Invoke-Compose @('exec','-T','media-copy','tar','-xf','/tmp/media.tar','-C','/data')
        } else {
            Invoke-Compose @('exec','-T','media-copy','tar','-cf','/tmp/media.tar','-C','/data','.')
            Invoke-Compose @('cp','media-copy:/tmp/media.tar',"$Directory/media.tar")
        }
    } finally { Invoke-Compose @('rm','-sf','media-copy') }
}
function New-RecoveryDirectory {
    $dir = Resolve-HostChild $root ('transfer-'+[guid]::NewGuid().ToString('N'))
    [void][IO.Directory]::CreateDirectory($dir)
    return $dir
}
function Clear-RecoveryDirectory($Directory) {
    $leaf = Split-Path $Directory -Leaf
    if ($leaf -cnotmatch '^transfer-[a-f0-9]{32}$' -or $Directory -ne (Resolve-HostChild $root $leaf)) { throw 'Unsafe staging path' }
    foreach ($name in 'host.env','manifest.json','app.dump','identity.dump','media.tar','bundle.tar','release.json','checks.json') {
        $target = Resolve-HostChild $Directory $name
        if (Test-Path -LiteralPath $target -PathType Leaf) { Remove-Item -LiteralPath $target }
    }
    [IO.Directory]::Delete($Directory,$false)
}
function Backup-HostTable {
    $settings = Get-BackupConfig
    $id = [guid]::NewGuid().ToString('N')
    $dir = New-RecoveryDirectory
    $dest = Resolve-HostChild "$root/backups" "$id.age"
    $external = Resolve-HostChild $settings.destination "$id.age"
    try {
        if ($dest -eq $external) { throw 'Separate backup destination required' }
        if (!(Test-Path -LiteralPath $settings.identity -PathType Leaf)) { throw 'Recovery key missing' }
        $recipient = Invoke-Checked age-keygen.exe @('-y',$settings.identity)
        if ($recipient -cne $settings.recipient) { throw 'Wrong recovery key' }
        Stop-HostTable
        Invoke-Compose @('up','-d','--wait','db','keycloak-db')
        foreach ($row in @('db postgres nexus app','keycloak-db keycloak keycloak identity')) {
            $service,$user,$database,$base = $row.Split(' ')
            Invoke-Compose @('exec','-T',$service,'pg_dump','-Fc','-U',$user,'-d',$database,'-f','/tmp/data.dump')
            Invoke-Compose @('exec','-T',$service,'pg_restore','--list','/tmp/data.dump') | Out-Null
            Invoke-Compose @('cp',"${service}:/tmp/data.dump","$dir/$base.dump")
            Invoke-Compose @('exec','-T',$service,'unlink','/tmp/data.dump')
        }
        Invoke-Compose @('stop','db','keycloak-db')
        Invoke-MediaCopy $dir
        Copy-Item $file "$dir/host.env"
        Copy-Item "$(Get-HostRelease $current)/manifest.json" "$dir/release.json"
        $hashes=@{}
        foreach ($name in 'host.env','app.dump','identity.dump','media.tar','release.json') { $hashes[$name]=(Get-FileHash "$dir/$name").Hash }
        @{version=$current; id=$id; hashes=$hashes} | ConvertTo-Json | Set-Content "$dir/manifest.json" -Encoding ascii
        Invoke-Checked tar.exe @('-cf',"$dir/bundle.tar",'-C',$dir,'host.env','manifest.json','release.json','app.dump','identity.dump','media.tar')
        Invoke-Checked age.exe @('-r',$settings.recipient,'-o',"$dest.part","$dir/bundle.tar")
        Copy-Item -LiteralPath "$dest.part" -Destination $external -ErrorAction Stop
        if ((Get-FileHash $external).Hash -ne (Get-FileHash "$dest.part").Hash) { throw 'External copy mismatch' }
        [IO.File]::Move("$dest.part",$dest)
        $script:backupId=$id
        Write-Output "Verified copy $id. Host stopped."
    } finally { Clear-RecoveryDirectory $dir }
}
function Restore-HostTable($Id,[string]$Candidate) {
    if ($Id -cnotmatch '^[a-f0-9]{32}$') { throw 'Invalid backup ID' }
    $settings = Get-BackupConfig
    $source = Resolve-HostChild $settings.destination "$Id.age"
    $dir = New-RecoveryDirectory
    try {
        Invoke-Checked age.exe @('-d','-i',$settings.identity,'-o',"$dir/bundle.tar",$source)
        $names='host.env','manifest.json','release.json','app.dump','identity.dump','media.tar'
        Invoke-Checked tar.exe (@('-xf',"$dir/bundle.tar",'-C',$dir)+$names)
        $info=Get-Content "$dir/manifest.json" -Raw | ConvertFrom-Json
        if ($info.id -cne $Id) { throw 'Backup ID mismatch' }
        foreach ($name in $names) {
            if ($name -ne 'manifest.json' -and (Get-FileHash (Resolve-HostChild $dir $name)).Hash -ne $info.hashes.$name) { throw "Corrupted $name" }
        }
        if ((Get-FileHash "$dir/host.env").Hash -ne (Get-FileHash $file).Hash) { throw 'Restore requires the matching host.env from the encrypted backup' }
        if (!$Candidate) { $Candidate=$info.version }
        $script:project='rpg-host-'+[guid]::NewGuid().ToString('N').Substring(0,12)
        Select-HostRelease $Candidate
        if (Invoke-Checked docker @('volume','ls','-q','--filter',"name=^${project}_")) { throw 'Restore requires new volumes' }
        Invoke-Compose @('up','-d','--wait','db','keycloak-db')
        foreach ($row in @('db postgres nexus app','keycloak-db keycloak keycloak identity')) {
            $service,$user,$database,$base = $row.Split(' ')
            Invoke-Compose @('cp',"$dir/$base.dump","${service}:/tmp/data.dump")
            Invoke-Compose @('exec','-T',$service,'pg_restore','--exit-on-error','--single-transaction','--no-acl','-U',$user,'-d',$database,'/tmp/data.dump')
            Invoke-Compose @('exec','-T',$service,'unlink','/tmp/data.dump')
        }
        Invoke-HostMigration
        Invoke-Compose @('exec','-T','db','psql','-U','postgres','-d','nexus','-v','ON_ERROR_STOP=1','-c',"UPDATE public.auth_sessions SET revoked_at=now(),tokens='' WHERE revoked_at IS NULL")
        Invoke-MediaCopy $dir -Restore
        Invoke-Compose @('up','-d','--wait','api')
        Invoke-Compose @('exec','-T','api','wget','-qO-','http://127.0.0.1:8080/api/ready')
        $issuer = Invoke-Compose @('exec','-T','api','sh','-c','for i in $(seq 1 60); do wget -qO- http://keycloak:8080/realms/rpg-manager/.well-known/openid-configuration && exit 0; sleep 2; done; exit 1') | ConvertFrom-Json
        if ($issuer.issuer -cne "$origin/realms/rpg-manager") { throw 'Restored issuer mismatch' }
        Write-Output "Recovery project $project, release $Candidate. No published ports."
    } finally { Clear-RecoveryDirectory $dir }
}

function Update-HostTable($Sha) {
    if (Test-Path $pending) { throw 'Resolve pending update first' }
    if ($Sha -ceq $current) { throw 'Already active' }
    Assert-HostSettings $cfg (Get-HostDNS)
    Select-HostRelease $Sha
    Select-HostRelease $current
    $old = $project
    Backup-HostTable
    Save-HostState $pending $current $old
    try {
        if (Test-HostServe) { throw 'Serve still active' }
        Restore-HostTable $backupId $Sha
        if (Test-HostServe) { throw 'Serve still active' }
        Invoke-Compose @('up','-d','--wait','web')
        Wait-HostReady
        Save-HostState $activeFile $Sha $project
        Write-Output 'Candidate ready locally. Use host-up to publish or host-rollback before publication.'
    } catch {
        $failure = $_
        if ($project -ne $old -and $script:compose -contains $project) { Invoke-Compose @('stop') }
        $script:project = $old
        if (Test-HostServe) { throw $failure }
        Select-HostRelease $current
        Invoke-Compose @('up','-d','--wait')
        Wait-HostReady
        throw $failure
    }
}
function Undo-HostUpdate {
    if (!(Test-Path $pending)) { throw 'No unpublished update. Preserve both versions and reconcile writes.' }
    if (Test-HostServe) { throw 'Cannot roll back published traffic' }
    $oldSha,$oldName=(Get-Content $pending).Split(' ')
    Invoke-Compose @('stop')
    $script:project = $oldName
    Select-HostRelease $oldSha
    Invoke-Compose @('up','-d','--wait')
    Wait-HostReady
    Save-HostState $activeFile $oldSha $oldName
    Move-Item -LiteralPath $pending -Destination (Resolve-HostChild $root ('rollback-'+[guid]::NewGuid().ToString('N')))
    Write-Output 'Previous release ready. Serve remains off.'
}
