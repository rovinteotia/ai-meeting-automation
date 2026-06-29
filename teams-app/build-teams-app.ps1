# build-teams-app.ps1
# Run from the project root or from inside teams-app/
# Packages the 3 required Teams files into teams-app.zip

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$outFile   = Join-Path $scriptDir "teams-app.zip"

if (Test-Path $outFile) { Remove-Item $outFile -Force }

$manifest = Join-Path $scriptDir "manifest.json"
$colorPng = Join-Path $scriptDir "color.png"
$outlinePng = Join-Path $scriptDir "outline.png"

foreach ($f in @($manifest, $colorPng, $outlinePng)) {
    if (-not (Test-Path $f)) {
        Write-Error "Missing required file: $f"; exit 1
    }
}

Compress-Archive -Path $manifest, $colorPng, $outlinePng -DestinationPath $outFile

Write-Host ""
Write-Host "Teams app package ready: teams-app/teams-app.zip" -ForegroundColor Green
Write-Host ""
Write-Host "Upload steps:" -ForegroundColor Cyan
Write-Host "  1. Open Microsoft Teams"
Write-Host "  2. Left sidebar → Apps → Manage your apps"
Write-Host "  3. Upload an app → Upload a custom app"
Write-Host "  4. Select: teams-app/teams-app.zip"
Write-Host "  5. Click Add — the AI Workspace app appears in your left rail!"
