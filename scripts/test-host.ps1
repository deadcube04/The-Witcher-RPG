$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/host-common.ps1"
function Assert-Blocked([scriptblock]$Action, $Reason) {
    try { & $Action } catch {
        if ($_.Exception.Message -like "*$Reason*") { return }
        throw
    }
    throw "Expected rejection: $Reason"
}
Assert-Blocked { Assert-HostEnvironment @{DATABASE_URL='postgres://dev'} } 'DATABASE_URL'
Assert-Blocked { Assert-HostEnvironment @{COMPOSE_PROJECT_NAME='rpg-dev'} } 'COMPOSE'
Assert-Blocked { Assert-HostResource 'rpg-dev' 'test' 'test' } 'project'
Assert-Blocked { Assert-HostResource 'rpg-host' 'dev' 'test' } 'owner'
Assert-Blocked { Resolve-HostChild $PSScriptRoot '../backend' } 'path'
Assert-Blocked { New-HostSettings 'localhost' } 'DNS'
$cfg = New-HostSettings 'nexus.example.ts.net'
Assert-HostSettings $cfg 'nexus.example.ts.net'
Assert-Blocked { Assert-HostSettings $cfg 'other.example.ts.net' } 'DNS'
$cfg.SESSION_KEY = ''
Assert-Blocked { Assert-HostSettings $cfg 'nexus.example.ts.net' } 'SESSION_KEY'
$socket = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
try {
    $socket.Start()
    Assert-Blocked { Assert-HostPort $socket.LocalEndpoint.Port } 'port'
} finally { $socket.Stop() }
'Host isolation checks passed'

$dns='nexus.example.ts.net'
$rule='{"TCP":{"443":{"HTTPS":true}},"Web":{"nexus.example.ts.net:443":{"Handlers":{"/":{"Proxy":"http://127.0.0.1:13000"}}}}}' | ConvertFrom-Json
if (!(Test-ServeRule $rule $dns)) { throw 'Expected owned rule' }
$rule.Web.'nexus.example.ts.net:443'.Handlers.'/'.Proxy='http://127.0.0.1:5173'
Assert-Blocked { Test-ServeRule $rule $dns } 'Conflicting'
Assert-Blocked { Test-ServeRule @{AllowFunnel=@{'nexus.example.ts.net:443'=$true}} $dns } 'Funnel'
'Serve checks passed'

$base = Split-Path $PSScriptRoot
$root = Join-Path ([IO.Path]::GetTempPath()) ('nexus-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($root)
try {
    . "$PSScriptRoot/host-release.ps1"
    . "$PSScriptRoot/host-table.ps1"
    . "$PSScriptRoot/host-backup.ps1"
    $shaA='a'*40
    $shaB='b'*40
    $cfg = New-HostSettings $dns
    $tmp = Resolve-HostChild $root 'host.env'
    $cfg.Keys | ForEach-Object { "$_=$($cfg[$_])" } | Set-Content $tmp -Encoding ascii
    Assert-HostSettings (Read-HostSettings $tmp) $dns
    Assert-Blocked { Get-HostRelease '../dev' } 'SHA'
    Assert-Blocked { Select-HostRelease 'not-a-commit' } 'SHA'
    Assert-Blocked { Restore-HostTable 'bad' } 'backup ID'
    Assert-Blocked { Assert-HostResource 'rpg-dev' 'one' 'one' 'rpg-dev' } 'project'
    function Get-HostDNS { return $dns }
    function Test-HostServe { return $false }
    function Invoke-Compose($Command) { $script:calls += ($Command -join ' ') }
    function Backup-HostTable { $script:backupId = '1'*32 }
    function Select-HostRelease($Sha) { $script:compose=@($project);$script:selection=$Sha }
    function Restore-HostTable($Id,$Candidate) {
        $script:project='rpg-host-123456789abc'
        Select-HostRelease $Candidate
        if ($script:failMigration) { throw 'migration refused' }
    }
    function Wait-HostReady {}
    $script:calls=@()
    $script:current=$shaA
    Save-HostState $activeFile $shaA $project
    $script:failMigration=$true
    Assert-Blocked { Update-HostTable $shaB } 'migration refused'
    if ($selection -ne $shaA -or $project -ne 'rpg-host' -or (Get-Content $activeFile) -ne "$shaA rpg-host") {throw 'Failed migration changed active version'}
    Undo-HostUpdate
    $script:failMigration=$false
    Update-HostTable $shaB
    if ((Get-Content $activeFile) -ne "$shaB rpg-host-123456789abc") {throw 'Candidate missing'}
    Undo-HostUpdate
    if ((Get-Content $activeFile) -ne "$shaA rpg-host") {throw 'Rollback failed'}
    Assert-Blocked { Undo-HostUpdate } 'unpublished'
    'Release lifecycle checks passed'
} finally {
    foreach ($item in Get-ChildItem -LiteralPath $root -File) { Remove-Item -LiteralPath $item.FullName }
    [IO.Directory]::Delete($root,$false)
}
