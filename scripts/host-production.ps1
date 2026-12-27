# Check the working directory, never infer a branch from the installed script path.
function Get-ProductionHead {
    foreach ($name in 'GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_COMMON_DIR','GIT_NAMESPACE') {
        if (Test-Path "Env:$name") { throw "Unset $name before using production" }
    }
    $ref = git symbolic-ref -q HEAD 2>$null
    if ($LASTEXITCODE -ne 0 -or $ref -cne 'refs/heads/production') {
        throw 'Use the production branch (not main or detached HEAD)'
    }
    $top = Invoke-Checked git @('rev-parse','--show-toplevel')
    if ([IO.Path]::GetFullPath($top) -ne (Get-Location).Path) { throw 'Run from the production root' }
    if (Invoke-Checked git @('status','--porcelain','--untracked-files=normal')) {
        throw 'Production requires a clean checkout. Commit or resolve changes first.'
    }
    return Invoke-Checked git @('rev-parse','--verify','HEAD')
}
function Get-PublishedCommit($Branch) {
    $ref="refs/heads/$Branch"
    if ('origin' -cnotin @(Invoke-Checked git @('remote'))) { throw 'Missing origin remote' }
    try { $line=Invoke-Checked git @('ls-remote','--exit-code','--heads','origin',$ref) }
    catch { throw "Unable to verify origin/$Branch" }
    if ($line -cnotmatch "^([0-9a-f]{40})\s+$([regex]::Escape($ref))$") { throw "Unexpected origin/$Branch" }
    return $Matches[1]
}
function Assert-PublishedHead($Sha) {
    if ($Sha -cne (Get-ProductionHead)) { throw 'Only production HEAD can be deployed' }
    if ($Sha -cne (Get-PublishedCommit 'production')) { throw 'Push or synchronize origin/production first' }
}
function Assert-ProductionVersion($Sha) {
    # First parent excludes commits brought in from main by a promotion merge.
    $tip=Get-ProductionHead
    $published=Invoke-Checked git @('rev-parse','--verify','refs/remotes/origin/production')
    foreach ($ref in @($tip,$published)) {
        if ($Sha -cnotmatch '^[a-f0-9]{40}$' -or
            $Sha -cnotin @(Invoke-Checked git @('rev-list','--first-parent',$ref))) {
            throw 'Release version outside production history'
        }
    }
}
function Merge-ProductionMain {
    $tip=Get-ProductionHead
    Assert-PublishedHead $tip
    $source=Invoke-Checked git @('rev-parse','--verify','refs/heads/main')
    if ($source -cne (Get-PublishedCommit 'main')) { throw 'Synchronize local main and origin/main first' }
    Invoke-Checked git @('merge','--no-ff','--no-edit','-m','Promote main to production',$source)
    Write-Output 'Review the result, then run git push origin production. No deployment started.'
}
