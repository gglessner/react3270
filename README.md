# react3270

A React-based TN3270 terminal emulator designed to work with hack3270.

**Author:** Garland Glessner (gglessner@gmail.com)  
**License:** GNU General Public License v3.0

## Overview

react3270 provides a web-based 3270 terminal interface that connects to hack3270's proxy port. This allows you to use hack3270's field hacking and data injection features from any modern web browser.

## Architecture

```
┌─────────────────────────────────────────┐
│         react3270 (Browser)              │
│  ┌─────────────────────────────────────┐ │
│  │        Keyboard Bar (AID Keys)      │ │
│  ├─────────────────────────────────────┤ │
│  │                                     │ │
│  │     24x80 Terminal Display          │ │
│  │                                     │ │
│  ├─────────────────────────────────────┤ │
│  │        Status Bar                   │ │
│  └─────────────────────────────────────┘ │
└─────────────────────────────────────────┘
                    │
                    │ WebSocket (ws://localhost:3272)
                    ▼
┌─────────────────────────────────────────┐
│         Bridge Server (Node.js)          │
│   - Handles TN3270E negotiation          │
│   - Converts WebSocket ↔ TCP             │
│   - Listens on port 3272                 │
└─────────────────────────────────────────┘
                    │
                    │ TCP (localhost:3271)
                    ▼
┌─────────────────────────────────────────┐
│              hack3270                    │
│   - TN3270 proxy on port 3271           │
│   - Traffic interception/modification   │
└─────────────────────────────────────────┘
                    │
                    │ TCP (to mainframe)
                    ▼
┌─────────────────────────────────────────┐
│             Mainframe                    │
└─────────────────────────────────────────┘
```

## Prerequisites

- Node.js 20.19+ or 22.12+
- hack3270 running in proxy mode on port 3271
- A mainframe or TN3270 server (DVCA, TK4-, z/OS, etc.)

## Installation

```bash
cd react3270
npm install
```

## Quick Start

### Step 1: Start hack3270

Start hack3270 pointing to your mainframe. The proxy listens on port 3271 by default.

```bash
# Basic connection (proxy on default port 3271)
python hack3270.py 10.10.10.10 3270

# With TLS to mainframe
python hack3270.py -t 10.10.10.10 992

# Custom proxy port
python hack3270.py -p 3271 10.10.10.10 3270
```

When hack3270 starts, it waits for a client connection. Click "Continue" after react3270 connects.

### Step 2: Start react3270

**Option A: Both servers at once (recommended)**
```bash
npm start
```
This starts both the bridge server (port 3272) and the React dev server (port 5173).

**Option B: Start servers separately**
```bash
# Terminal 1: Start the bridge
npm run bridge

# Terminal 2: Start the React frontend
npm run dev
```

### Step 3: Open the Terminal

Open your browser to: **http://localhost:5173**

You should see the 3270 terminal screen. The status bar shows connection state:
- `TN3270E` - Connected with TN3270E protocol
- `DISCONNECTED` - Not connected to hack3270

## Production Build

For production deployment:

```bash
npm run build
```

This creates optimized static files in the `dist/` folder.

### One-Click Startup Scripts

Use the included startup scripts to run both the bridge and web server:

```bash
# Windows Command Prompt
start.bat

# Windows PowerShell
.\start.ps1

# Linux / macOS
chmod +x start.sh
./start.sh
```

These scripts:
1. Build the app if `dist/` doesn't exist
2. Start the bridge server in the background
3. Start a Python HTTP server on port 8080
4. Open http://localhost:8080

### Manual Startup

```bash
# Terminal 1: Start bridge
npm run bridge

# Terminal 2: Serve dist folder
cd dist
python3 -m http.server 8080
```

Note: The bridge server must be running for the terminal to connect.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| F1-F12 | PF1-PF12 |
| Shift+F1-F12 | PF13-PF24 |
| Enter | ENTER AID |
| Escape | CLEAR |
| Tab | Next field |
| Shift+Tab | Previous field |
| Ctrl+1 | PA1 |
| Ctrl+2 | PA2 |
| Ctrl+3 | PA3 |
| Arrow keys | Cursor movement |
| Home | Beginning of field |
| End | End of field |
| Backspace | Delete character left |
| Delete | Delete character at cursor |

## Features

- **Full TN3270E Protocol**: Implements RFC 2355 TN3270E negotiation including DEVICE-TYPE and FUNCTIONS sub-negotiation
- **3270 Display**: Authentic 24x80 terminal with IBM 3270 fonts
- **Field Attributes**: Protected, unprotected, hidden, numeric, intensified, modified
- **Extended Attributes**: Colors and highlighting via SFE/SA orders
- **Color Support**: All 8 base colors (default, blue, red, pink, green, turquoise, yellow, white)
- **Highlighting**: Normal, blink, reverse video, underscore
- **AID Key Bar**: Clickable function keys (PF1-24, PA1-3, Enter, Clear)
- **Status Bar**: Connection status, cursor position (row/col), keyboard state

## npm Scripts

| Script | Description |
|--------|-------------|
| `npm start` | Start bridge and dev server together |
| `npm run dev` | Start Vite dev server only |
| `npm run bridge` | Start bridge server only |
| `npm run bridge:restart` | Kill port 3272 and restart bridge |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |

## Project Structure

```
react3270/
├── bridge/
│   └── server.js              # WebSocket-to-TCP bridge with TN3270E
├── public/
│   └── fonts/
│       ├── 3270-Regular.ttf       # IBM 3270 font
│       └── 3270Condensed-Regular.ttf
├── src/
│   ├── components/
│   │   ├── Terminal.jsx       # 24x80 screen display
│   │   ├── Terminal.css       # Terminal styling
│   │   ├── KeyboardBar.jsx    # AID key buttons
│   │   ├── KeyboardBar.css
│   │   ├── StatusBar.jsx      # Connection/cursor status
│   │   └── StatusBar.css
│   ├── lib/
│   │   └── tn3270/
│   │       ├── ebcdic.js      # EBCDIC ↔ ASCII conversion
│   │       ├── orders.js      # 3270 protocol constants
│   │       └── screen.js      # Screen buffer management
│   ├── App.jsx                # Main application
│   ├── App.css
│   └── main.jsx               # Entry point
└── package.json
```

## Technical Details

### TN3270E Negotiation

The bridge server implements full TN3270E negotiation per RFC 2355:

1. **Option Activation**: Responds to DO TN3270E with WILL TN3270E
2. **Device-Type**: Requests IBM-3278-2-E terminal type
3. **Functions**: Requests BIND-IMAGE, RESPONSES, SYSREQ functions

This is transparent - hack3270 passes the negotiation through without modification.

### 3270 Orders Supported

| Order | Code | Description |
|-------|------|-------------|
| SBA | 0x11 | Set Buffer Address |
| SF | 0x1D | Start Field |
| SFE | 0x29 | Start Field Extended |
| SA | 0x28 | Set Attribute |
| MF | 0x2C | Modify Field |
| IC | 0x13 | Insert Cursor |
| PT | 0x05 | Program Tab |
| RA | 0x3C | Repeat to Address |
| EUA | 0x12 | Erase Unprotected to Address |
| GE | 0x08 | Graphic Escape |

### Write Commands Supported

| Command | Code | Description |
|---------|------|-------------|
| Write | 0xF1 | Write data to screen |
| Erase/Write | 0xF5 | Erase screen, then write |
| Erase/Write Alternate | 0x7E | Erase to alternate size |
| Erase All Unprotected | 0x6F | Clear unprotected fields |

## Troubleshooting

### "DISCONNECTED" in status bar
- Ensure hack3270 is running and listening on port 3271
- Ensure the bridge server is running (`npm run bridge`)
- Check browser console for WebSocket errors

### Bridge won't start (EADDRINUSE)
- Port 3272 is already in use
- Run `npm run bridge:restart` to kill existing process

### No mainframe screen appears
- Verify hack3270 is connected to the mainframe
- Check hack3270's log for connection errors
- Verify TN3270E negotiation completed (check bridge console)

### Characters display incorrectly
- The terminal uses EBCDIC code page 037 (US/Canada)
- Non-displayable characters show as spaces

## Ports Summary

| Port | Service | Description |
|------|---------|-------------|
| 3271 | hack3270 | TN3270 proxy (TCP) |
| 3272 | Bridge | WebSocket server |
| 5173 | Vite | Development server |
| 8080 | (optional) | Production static server |

## Fonts

The 3270 fonts used in this project are from the [3270font project](https://github.com/rbanffy/3270font) by Ricardo Banffy. The fonts are free for commercial use under a BSD-style license. See `public/fonts/LICENSE.txt` for full license details.

## License

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

See the main hack3270 LICENSE file for the full license text.
