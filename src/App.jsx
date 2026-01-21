/**
 * react3270 - Main Application
 * A React-based TN3270 terminal emulator for use with hack3270
 * 
 * Copyright (C) 2026 Garland Glessner <gglessner@gmail.com>
 * 
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import KeyboardBar from './components/KeyboardBar';
import Terminal from './components/Terminal';
import StatusBar from './components/StatusBar';
import { ScreenBuffer } from './lib/tn3270/screen';
import { AIDS, ORDERS, encodeBufferAddress, TELNET, TN3270E } from './lib/tn3270/orders';
import { asciiToEbcdic } from './lib/tn3270/ebcdic';
import './App.css';

// Bridge server base URL (WebSocket)
const BRIDGE_HOST = 'localhost';
const BRIDGE_PORT = 3272;

function App() {
  const [screen] = useState(() => new ScreenBuffer());
  const [cursorPos, setCursorPos] = useState(0);
  const [connected, setConnected] = useState(false);
  const [tn3270e, setTn3270e] = useState(false);
  const [lastAid, setLastAid] = useState(null);
  const [, forceUpdate] = useState({});
  
  // Connection settings
  const [server, setServer] = useState('127.0.0.1');
  const [port, setPort] = useState('3271');
  const [useTLS, setUseTLS] = useState(false);
  
  const wsRef = useRef(null);
  const inputBufferRef = useRef(new Map()); // Track modified fields
  const manualDisconnect = useRef(false);
  
  // Connect to bridge
  const connect = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      console.log('Already connected');
      return;
    }
    
    manualDisconnect.current = false;
    
    // Build WebSocket URL with connection parameters
    const wsProtocol = useTLS ? 'wss' : 'ws';
    const bridgeUrl = `${wsProtocol}://${BRIDGE_HOST}:${BRIDGE_PORT}?server=${encodeURIComponent(server)}&port=${encodeURIComponent(port)}&tls=${useTLS}`;
    
    console.log('Connecting to bridge:', bridgeUrl);
    const ws = new WebSocket(bridgeUrl);
    ws.binaryType = 'arraybuffer';
    
    ws.onopen = () => {
      console.log('Connected to bridge');
      setConnected(true);
    };
    
    ws.onclose = () => {
      console.log('Disconnected from bridge');
      setConnected(false);
      wsRef.current = null;
    };
    
    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };
    
    ws.onmessage = (event) => {
      handleServerData(new Uint8Array(event.data));
    };
    
    wsRef.current = ws;
  }, [server, port, useTLS]);
  
  // Disconnect from bridge
  const disconnect = useCallback(() => {
    manualDisconnect.current = true;
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnected(false);
    screen.clear();
    forceUpdate({});
  }, [screen]);
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  // Handle incoming 3270 data from server
  const handleServerData = useCallback((data) => {
    console.log('Received data:', data.length, 'bytes');
    
    // Check for TN3270E mode (5-byte header starting with 0x00)
    if (data.length >= 5 && data[0] === 0x00) {
      screen.tn3270e = true;
      setTn3270e(true);
    }
    
    // Process the data stream
    screen.processData(data);
    
    // Update cursor position
    setCursorPos(screen.cursorPos);
    
    // Clear input buffer on new screen
    inputBufferRef.current.clear();
    
    // Force re-render
    forceUpdate({});
  }, [screen]);

  // Send AID key to server
  const sendAid = useCallback((aidName) => {
    console.log('sendAid called:', aidName, 'wsRef:', wsRef.current, 'readyState:', wsRef.current?.readyState);
    
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn('Not connected - wsRef:', wsRef.current, 'readyState:', wsRef.current?.readyState);
      return;
    }

    const aidByte = AIDS[aidName];
    if (aidByte === undefined) {
      console.warn('Unknown AID:', aidName);
      return;
    }

    setLastAid(aidName);

    // Build response packet
    const parts = [];
    
    // TN3270E header if needed
    if (tn3270e) {
      parts.push(...TN3270E.HEADER);
    }
    
    // AID byte
    parts.push(aidByte);
    
    // Cursor address
    const cursorAddr = encodeBufferAddress(cursorPos);
    parts.push(...cursorAddr);
    
    // For short-read AIDs (PA1-3, CLEAR), don't include field data
    const shortReadAids = ['PA1', 'PA2', 'PA3', 'CLEAR'];
    if (!shortReadAids.includes(aidName)) {
      // Check if screen is unformatted (no fields)
      if (screen.isUnformatted()) {
        console.log('Unformatted mode - getting screen data');
        const unformattedData = screen.getUnformattedData();
        console.log('Unformatted data:', unformattedData);
        
        if (unformattedData.length > 0) {
          // In unformatted mode, send data directly without SBA
          const ebcdicData = asciiToEbcdic(unformattedData);
          parts.push(...ebcdicData);
        }
      } else {
        // Formatted mode - include modified field data with SBA
        console.log('Formatted mode - Screen fields:', screen.fields.length);
        const modifiedFields = screen.getModifiedFields();
        console.log('Modified fields:', modifiedFields);
        
        for (const field of modifiedFields) {
          // SBA order
          parts.push(ORDERS.SBA);
          
          // Field address
          const fieldAddr = encodeBufferAddress(field.startPos);
          parts.push(...fieldAddr);
          
          // Field data in EBCDIC
          const ebcdicData = asciiToEbcdic(field.data);
          parts.push(...ebcdicData);
        }
      }
    }
    
    // IAC EOR
    parts.push(TELNET.IAC, TELNET.EOR);
    
    // Send
    const packet = new Uint8Array(parts);
    console.log('Sending packet:', packet.length, 'bytes', Array.from(packet).map(b => b.toString(16).padStart(2, '0')).join(' '));
    wsRef.current.send(packet);
    
    console.log('Sent AID:', aidName);
  }, [screen, cursorPos, tn3270e]);

  // Handle keyboard AID keys
  const handleKeyPress = useCallback((key) => {
    console.log('Key pressed:', key);
    
    // AID keys that send to server
    const aidKeys = [
      'ENTER', 'CLEAR',
      'PF1', 'PF2', 'PF3', 'PF4', 'PF5', 'PF6', 'PF7', 'PF8', 'PF9', 'PF10', 'PF11', 'PF12',
      'PF13', 'PF14', 'PF15', 'PF16', 'PF17', 'PF18', 'PF19', 'PF20', 'PF21', 'PF22', 'PF23', 'PF24',
      'PA1', 'PA2', 'PA3',
      'SYSREQ', 'ATTN',
    ];
    
    if (aidKeys.includes(key)) {
      sendAid(key);
      return;
    }
    
    // Local cursor movement
    switch (key) {
      case 'UP':
        setCursorPos(pos => (pos - 80 + 1920) % 1920);
        break;
      case 'DOWN':
        setCursorPos(pos => (pos + 80) % 1920);
        break;
      case 'LEFT':
        setCursorPos(pos => (pos - 1 + 1920) % 1920);
        break;
      case 'RIGHT':
        setCursorPos(pos => (pos + 1) % 1920);
        break;
      case 'TAB':
        // Move to next unprotected field
        setCursorPos(pos => screen.getNextInputField(pos));
        break;
      case 'BACKTAB':
        // Move to previous unprotected field
        setCursorPos(pos => screen.getPrevInputField(pos));
        break;
      case 'HOME':
        setCursorPos(screen.getFirstInputField());
        break;
      case 'BACKSPACE':
        setCursorPos(pos => {
          const newPos = (pos - 1 + 1920) % 1920;
          screen.cells[newPos].char = ' ';
          forceUpdate({});
          return newPos;
        });
        break;
      case 'DELETE':
        screen.cells[cursorPos].char = ' ';
        forceUpdate({});
        break;
      case 'RESET':
        // Clear keyboard lock
        break;
      default:
        break;
    }
  }, [screen, sendAid, cursorPos]);

  // Handle character input
  const handleCharInput = useCallback((char) => {
    // Check if current position is in an unprotected field
    const cell = screen.cells[cursorPos];
    if (cell.isProtected || cell.isFieldStart) {
      console.log('Protected field, cannot type');
      return;
    }
    
    // Get the field to check if it's hidden
    const field = screen.getFieldAt(cursorPos);
    
    // Update screen buffer
    screen.cells[cursorPos].char = char;
    
    // If field is hidden, mark the cell as hidden too
    if (field && field.isHidden) {
      screen.cells[cursorPos].isHidden = true;
    }
    
    // Mark field as modified (MDT)
    screen.markFieldModified(cursorPos);
    
    // Move cursor right
    setCursorPos(pos => (pos + 1) % 1920);
    
    forceUpdate({});
  }, [screen, cursorPos]);

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-left">
          <h1>react3270</h1>
          <span className="subtitle">TN3270 Terminal Emulator</span>
        </div>
        <div className="header-right">
          <div className="conn-settings">
            <label className="conn-label">
              Server
              <input
                type="text"
                className="conn-input server-input"
                value={server}
                onChange={(e) => setServer(e.target.value)}
                disabled={connected}
                placeholder="127.0.0.1"
              />
            </label>
            <label className="conn-label">
              Port
              <input
                type="text"
                className="conn-input port-input"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                disabled={connected}
                placeholder="3271"
              />
            </label>
            <label className="conn-label tls-label">
              <input
                type="checkbox"
                className="tls-checkbox"
                checked={useTLS}
                onChange={(e) => setUseTLS(e.target.checked)}
                disabled={connected}
              />
              TLS
            </label>
          </div>
          <button 
            className={`conn-btn connect ${connected ? 'disabled' : ''}`}
            onClick={connect}
            disabled={connected}
          >
            Connect
          </button>
          <button 
            className={`conn-btn disconnect ${!connected ? 'disabled' : ''}`}
            onClick={disconnect}
            disabled={!connected}
          >
            Disconnect
          </button>
        </div>
      </header>
      
      <KeyboardBar 
        onKeyPress={handleKeyPress}
        disabled={!connected}
      />
      
      <main className="app-main">
        <Terminal 
          screen={screen}
          cursorPos={cursorPos}
          onKeyPress={handleKeyPress}
          onCharInput={handleCharInput}
        />
      </main>
      
      <StatusBar 
        connected={connected}
        cursorPos={cursorPos}
        tn3270e={tn3270e}
        lastAid={lastAid}
      />
    </div>
  );
}

export default App;
