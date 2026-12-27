$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/host-common.ps1"
. "$PSScriptRoot/host-production.ps1"
function Expect-Denied([scriptblock]$Call, $Reason) {
    try { & $Call } catch {
        if ($_.Exception.Message -notlike "*$Reason*") { throw }
        return
    }
    throw "Expected rejection: $Reason"
}
function Test-Git { Invoke-Checked git (@('-c','user.email=test@example.invalid','-c','user.name=Test') + $args) }
$scratch = Join-Path ([IO.Path]::GetTempPath()) ('nexus-branch-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($scratch)
Push-Location $scratch
try {
    Test-Git init -q -b main
    Test-Git config user.name Test
    Test-Git config user.email test@example.invalid
    Test-Git commit --allow-empty -qm base
    $remote="$scratch-remote"
    Test-Git init -q --bare $remote
    Expect-Denied { Get-ProductionHead } 'production'
    Test-Git switch -q -c production
    Test-Git commit --allow-empty -qm release
    $stable = Get-ProductionHead
    Expect-Denied { Assert-PublishedHead $stable } 'origin'
    Test-Git remote add origin $remote
    Test-Git push -q -u origin main production
    Assert-PublishedHead $stable
    Test-Git switch -q main
    Test-Git commit --allow-empty -qm development
    $dev = Test-Git rev-parse HEAD
    Test-Git push -q origin main
    Test-Git switch -q production
    Expect-Denied { Assert-ProductionVersion $dev } 'version'
    Set-Content untracked.txt 'local edit'
    Expect-Denied { Get-ProductionHead } 'clean'
    Remove-Item -LiteralPath untracked.txt
    Merge-ProductionMain
    $headSha = Get-ProductionHead
    if ((Test-Git rev-parse HEAD^2) -ne $dev) { throw 'Expected main merge' }
    Expect-Denied { Assert-PublishedHead $headSha } 'origin'
    Test-Git push -q origin production
    Assert-PublishedHead $headSha
    Assert-ProductionVersion $stable
    Expect-Denied { Assert-ProductionVersion $dev } 'version'
    Expect-Denied { Assert-PublishedHead $stable } 'HEAD'
    Test-Git switch -q --detach
    Expect-Denied { Get-ProductionHead } 'production'
    'Production policy checks passed'
} finally {
    Pop-Location
    $approved = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
    foreach ($dir in @($scratch,$remote)) {
        if ($dir -and (Split-Path $dir -Leaf) -cmatch '^nexus-branch-[a-f0-9]{32}(-remote)?$' -and
            [IO.Path]::GetFullPath($dir).StartsWith($approved) -and (Test-Path -LiteralPath $dir)) {
            Remove-Item -LiteralPath $dir -Recurse -Force
        }
    }
}
