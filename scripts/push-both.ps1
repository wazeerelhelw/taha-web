param(
  [Parameter(Mandatory = $true)]
  [string]$Message
)

$ErrorActionPreference = "Stop"

# 1. Commit & push to original repo (origin -> main) keeping its history independent
git add -A
$status = git status --porcelain
if ($status) {
  git commit -m $Message
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

git push origin main
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 2. Mirror exact tree snapshot onto independent orphan branch (taha-web-main)
$tree = git write-tree
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$parent = git rev-parse --verify taha-web-main 2>$null
if ($LASTEXITCODE -eq 0 -and $parent) {
  $commit = git commit-tree $tree -p $parent.Trim() -m $Message
} else {
  $commit = git commit-tree $tree -m $Message
}
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

git branch -f taha-web-main $commit.Trim()
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

git push taha-web taha-web-main:main
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Successfully pushed to BOTH repositories with independent histories!" -ForegroundColor Green
