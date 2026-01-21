#!/bin/bash
# react3270 Startup Script (Linux/macOS)

echo "========================================"
echo "       react3270 Startup Script"
echo "========================================"
echo ""

# Check if dist folder exists, if not build first
if [ ! -d "dist" ]; then
    echo "Building React app..."
    npm run build
    echo ""
fi

echo "Starting Bridge Server and Web Server..."
echo ""
echo "Bridge: ws://localhost:3272 -> hack3270 (localhost:3271)"
echo "Web UI: http://localhost:8080"
echo ""
echo "Press Ctrl+C to stop."
echo "========================================"
echo ""

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "Shutting down..."
    kill $BRIDGE_PID 2>/dev/null
    exit 0
}

trap cleanup SIGINT SIGTERM

# Start bridge server in background
node bridge/server.js &
BRIDGE_PID=$!

# Start Python HTTP server in dist folder
cd dist
python3 -m http.server 8080

# If we get here, the HTTP server stopped
kill $BRIDGE_PID 2>/dev/null
