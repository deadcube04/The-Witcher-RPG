$releases = Resolve-HostChild $root 'releases'
$activeFile = Resolve-HostChild $root 'active'
$pending = Resolve-HostChild $root 'pending'
$project = 'rpg-host'
function Save-HostState($Path,$Sha,$Name) {
    $tmp = Resolve-HostChild $root ([guid]::NewGuid().ToString('N'))
    Set-Content $tmp "$Sha $Name" -Encoding ascii
    if (Test-Path $Path) { [IO.File]::Replace($tmp,$Path,"$Path.last") } else { [IO.File]::Move($tmp,$Path) }
}
$images = 'api','web','keycloak','storage'
function Get-HostRelease($Sha) {
    if ($Sha -cnotmatch '^[0-9a-f]{40}$') { throw 'Full commit SHA required' }
    return Resolve-HostChild $releases $Sha
}
function Build-HostRelease {
    $dest = Get-HostRelease $Version
    if (Test-Path "$dest/manifest.json") { throw 'Release already built' }
    if ((Invoke-Checked git @('rev-parse','--verify',"$Version^{commit}")) -cne $Version) { throw 'Unknown commit' }
    [void][IO.Directory]::CreateDirectory($dest)
    $src = Resolve-HostChild $dest ('src-'+[guid]::NewGuid().ToString('N'))
    [void][IO.Directory]::CreateDirectory($src)
    $paths = 'backend/cmd','backend/internal','backend/migrations','backend/go.mod','backend/go.sum','frontend','infra/host','infra/keycloak','compose.host.yaml','dumps/rpg-manager-backup-shema.sql'
    $zip = "$src.zip"
    Invoke-Checked git (@('archive','--format=zip',"-o",$zip,$Version,'--') + $paths)
    Invoke-Checked tar.exe @('-xf',$zip,'-C',$src)
    if (Get-ChildItem $src -Force -Recurse -File | Where-Object { $_.Name -match '^\.env($|\.)|\.(key|pem|dump|exe|pfx)$' -and $_.Name -ne '.env.example' }) { throw 'Unexpected build context' }
    $ids = @{}
    foreach ($image in $images) {
        $tag = "nexus-host-$image" + ":$Version"
        Invoke-Checked docker @('build','-t',$tag,'-f',"$src/infra/host/$image.Dockerfile",$src)
        $ids[$image] = Invoke-Checked docker @('image','inspect','--format','{{.Id}}',$tag)
    }
    Assert-PublishedHead $Version
    Copy-Item "$src/compose.host.yaml" $dest
    Copy-Item "$src/dumps/rpg-manager-backup-shema.sql" "$dest/schema.sql"
    Copy-Item "$src/infra/host/bootstrap/grants.sql" "$dest/grants.sql"
    $manifest = @{grants=(Get-FileHash "$dest/grants.sql").Hash;version=$Version; images=$ids; compose=(Get-FileHash "$dest/compose.host.yaml").Hash; schema=(Get-FileHash "$dest/schema.sql").Hash}
    $manifest | ConvertTo-Json | Set-Content "$dest/manifest.json" -Encoding ascii
}
function Assert-HostStack {
    foreach ($kind in 'container','network','volume') {
        $argsList = @($kind,'ls','--filter',"label=com.docker.compose.project=$project",'--quiet')
        if ($kind -eq 'container') { $argsList += '--all' }
        $ids = @(Invoke-Checked docker $argsList)
        if ($kind -eq 'network') {
            $ids += @(Invoke-Checked docker @('network','ls','--format','{{.Name}}') | Where-Object { $_ -in "${project}_private","${project}_edge" })
        }
        if ($kind -eq 'volume') {
            $ids += @(Invoke-Checked docker @('volume','ls','--quiet') | Where-Object { $_ -in "${project}_app-data","${project}_identity-data","${project}_media-data" })
        }
        foreach ($id in ($ids | Sort-Object -Unique)) {
            $meta = (Invoke-Checked docker @($kind,'inspect',$id) | ConvertFrom-Json)
            $labels = if ($kind -eq 'container') { $meta.Config.Labels } else { $meta.Labels }
            Assert-HostResource $labels.'com.docker.compose.project' $labels.'nexus.owner' $cfg.INSTANCE $project
        }
    }
}
function Select-HostRelease($Sha) {
    if ($project -cnotmatch '^rpg-host(-[0-9a-f]{12})?$') { throw 'Invalid project' }
    $dir = Get-HostRelease $Sha
    if ($Action -notin 'status','down') { Assert-ProductionVersion $Sha }
    $manifest = Get-Content "$dir/manifest.json" -Raw | ConvertFrom-Json
    if ($manifest.version -cne $Sha -or (Get-FileHash "$dir/grants.sql").Hash -ne $manifest.grants -or (Get-FileHash "$dir/compose.host.yaml").Hash -ne $manifest.compose -or (Get-FileHash "$dir/schema.sql").Hash -ne $manifest.schema) { throw 'Invalid release manifest' }
    foreach ($image in $images) {
        $tag = "nexus-host-$image" + ":$Sha"
        if ((Invoke-Checked docker @('image','inspect','--format','{{.Id}}',$tag)) -ne $manifest.images.$image) { throw 'Image mismatch' }
    }
    $env:RELEASE = $Sha
    $env:NEXUS_PRODUCTION_SHA = $Sha
    $script:compose = @('compose','--project-directory',$dir,'--env-file',$file,'-p',$project,'-f',"$dir/compose.host.yaml")
    Invoke-Compose @('--profile','jobs','config','--quiet')
    Assert-HostStack
}
function Invoke-Compose([string[]]$Command) {
    Invoke-Checked docker ($script:compose + $Command)
}
function Invoke-HostAction {
    if ($Action -eq 'build') { Build-HostRelease; return }
    if ($Action -eq 'restore') { Restore-HostTable $Version; return }
    if ($Action -eq 'install') {
        if (Test-Path $activeFile) { throw 'Already installed' }
        Select-HostRelease $Version
        Install-HostTable
        return
    }
    $script:current,$script:project = (Get-Content $activeFile).Split(' ')
    Select-HostRelease $current
    switch ($Action) {
        'status' { Show-HostStatus }
        'up' { Start-HostTable }
        'down' { Stop-HostTable }
        'backup' { Backup-HostTable }
        'update' { Update-HostTable $Version }
        'rollback' { Undo-HostUpdate }
        default { throw 'Unknown action' }
    }
}
