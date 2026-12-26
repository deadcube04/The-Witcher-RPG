param([Parameter(Mandatory)][string]$Action,[string]$Version)
$ErrorActionPreference = 'Stop'
# just may nest Windows PowerShell under PowerShell 7 with incompatible module paths.
$env:PSModulePath = "$PSHOME\Modules"
if (!(Get-Command tailscale.exe -ErrorAction SilentlyContinue)) {
    $env:Path = "$env:ProgramFiles\Tailscale;$env:Path"
}
. "$PSScriptRoot/host-common.ps1"
Assert-HostEnvironment ([Environment]::GetEnvironmentVariables())
$root = Resolve-HostChild ([Environment]::GetFolderPath('LocalApplicationData')) 'NexusHost'
$toolsPath = Resolve-HostChild $root 'bin'
if (Test-Path -LiteralPath "$toolsPath/age.exe" -PathType Leaf) {
    $env:Path = "$env:Path;$toolsPath"
}
if ($Action -eq 'init') {
    Invoke-Checked docker @('compose','version')
    Invoke-Checked docker @('info','--format','{{.OSType}}') | ForEach-Object { if ($_ -ne 'linux') { throw 'Use Docker Linux containers' } }
    $dns = Get-HostDNS
    $cfg = New-HostSettings $dns
    if ([IO.DriveInfo]::new([IO.Path]::GetPathRoot($root)).AvailableFreeSpace -lt 2GB) { throw 'Insufficient free space' }
    if (!(Test-Path $root)) {
        Assert-HostPort 13000
        [void][IO.Directory]::CreateDirectory($root)
    }
    $acl = [IO.Directory]::GetAccessControl($root)
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
    if ($acl.GetOwner([Security.Principal.SecurityIdentifier]) -ne $sid) { throw 'Invalid directory owner' }
    $acl.SetAccessRuleProtection($true,$false)
    foreach ($rule in @($acl.Access)) { $acl.RemoveAccessRuleSpecific($rule) }
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
    [IO.Directory]::SetAccessControl($root,$acl)
    $file = Resolve-HostChild $root 'host.env'
    if (Test-Path $file) {
        Assert-HostSettings (Read-HostSettings $file) $dns
    } else {
        $lines = foreach ($key in $cfg.Keys) { "$key=$($cfg[$key])" }
        $stream = [IO.File]::Open($file,'CreateNew','Write','None')
        try {
            $bytes = [Text.Encoding]::ASCII.GetBytes(($lines -join [Environment]::NewLine))
            $stream.Write($bytes,0,$bytes.Length)
        } finally { $stream.Dispose() }
    }
    foreach ($name in 'releases','logs','backups') { [void][IO.Directory]::CreateDirectory((Resolve-HostChild $root $name)) }
    $files = Get-ChildItem "$PSScriptRoot/host*.ps1" | Sort-Object Name
    $id = ((($files | Get-FileHash).Hash | ForEach-Object { $_.Substring(0,12) }) -join '-')
    $op = Resolve-HostChild $root "operator-$id"
    [void][IO.Directory]::CreateDirectory($op)
    foreach ($f in $files) { Copy-Item $f.FullName (Resolve-HostChild $op $f.Name) }
    Set-Content (Resolve-HostChild $root 'operator') "operator-$id" -Encoding ascii
    Write-Output "Operator installed in $op"
    exit 0
}
$pointer=Resolve-HostChild $root 'operator'
if (!(Test-Path $pointer)) { throw 'Run just host-init first' }
$op = Resolve-HostChild $root (Get-Content $pointer)
if ($op -ne $PSScriptRoot) {
    & (Resolve-HostChild $op 'host.ps1') $Action $Version
    exit 0
}
$file = Resolve-HostChild $root 'host.env'
$cfg = Read-HostSettings $file
Remove-Item Env:RELEASE -ErrorAction SilentlyContinue
$lock = [IO.File]::Open((Resolve-HostChild $root 'lock'),'OpenOrCreate','ReadWrite','None')
try {
    . "$PSScriptRoot/host-catalog.ps1"
    . "$PSScriptRoot/host-release.ps1"
    . "$PSScriptRoot/host-table.ps1"
    . "$PSScriptRoot/host-backup.ps1"
    Invoke-HostAction
} finally { $lock.Dispose() }
