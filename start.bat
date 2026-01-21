@echo off
echo ========================================
echo        react3270 Startup Script
echo ========================================
echo.

REM Check if dist folder exists, if not build first
if not exist "dist" (
    echo Building React app...
    call npm run build
    echo.
)

echo Starting Bridge Server and Web Server...
echo.
echo Bridge: ws://localhost:3272 -^> hack3270 (localhost:3271)
echo Web UI: http://localhost:8080
echo.
echo Press Ctrl+C to stop.
echo ========================================
echo.

REM Start bridge server in background
start "react3270 Bridge" /min cmd /c "node bridge\server.js"

REM Start Python HTTP server in dist folder
cd dist
python -m http.server 8080
