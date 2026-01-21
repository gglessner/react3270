# react3270 Startup Script (PowerShell)

Write-Host "========================================"
Write-Host "       react3270 Startup Script"
Write-Host "========================================"
Write-Host ""

# Check if dist folder exists, if not build first
if (-not (Test-Path "dist")) {
    Write-Host "Building React app..."
    npm run build
    Write-Host ""
}

Write-Host "Starting Bridge Server and Web Server..."
Write-Host ""
Write-Host "Bridge: ws://localhost:3272 -> hack3270 (localhost:3271)"
Write-Host "Web UI: http://localhost:8080"
Write-Host ""
Write-Host "Press Ctrl+C to stop."
Write-Host "========================================"
Write-Host ""

# Start bridge server in background
$bridge = Start-Process -FilePath "node" -ArgumentList "bridge\server.js" -PassThru -WindowStyle Minimized

# Start Python HTTP server in dist folder
Set-Location dist
try {
    python -m http.server 8080
} finally {
    # Stop bridge when web server stops
    Stop-Process -Id $bridge.Id -Force -ErrorAction SilentlyContinue
}
