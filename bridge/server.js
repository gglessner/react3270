/**
 * react3270 Bridge Server
 * 
 * WebSocket to TCP bridge that connects the React frontend
 * to hack3270's proxy port.
 * 
 * Implements TN3270E negotiation per RFC 2355
 * 
 * Copyright (C) 2026 Garland Glessner <gglessner@gmail.com>
 * 
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import WebSocket, { WebSocketServer } from 'ws';
import net from 'net';
import tls from 'tls';
import { URL } from 'url';

// Configuration
const WS_PORT = 3272;  // WebSocket server port (React connects here)

// Default connection settings (can be overridden by URL parameters)
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 3271;

// Telnet constants
const IAC = 0xFF;
const DONT = 0xFE;
const DO = 0xFD;
const WONT = 0xFC;
const WILL = 0xFB;
const SB = 0xFA;
const SE = 0xF0;
const EOR = 0xEF;

// Telnet options
const OPT_BINARY = 0x00;
const OPT_TERMINAL_TYPE = 0x18;
const OPT_EOR = 0x19;
const OPT_TN3270E = 0x28;

// TN3270E subnegotiation commands
const TN3270E_ASSOCIATE = 0x00;
const TN3270E_CONNECT = 0x01;
const TN3270E_DEVICE_TYPE = 0x02;
const TN3270E_FUNCTIONS = 0x03;
const TN3270E_IS = 0x04;
const TN3270E_REASON = 0x05;
const TN3270E_REJECT = 0x06;
const TN3270E_REQUEST = 0x07;
const TN3270E_SEND = 0x08;

// TN3270E functions
const TN3270E_FUNC_BIND_IMAGE = 0x00;
const TN3270E_FUNC_DATA_STREAM_CTL = 0x02;
const TN3270E_FUNC_RESPONSES = 0x04;
const TN3270E_FUNC_SYSREQ = 0x05;

// Terminal type
const TERMINAL_TYPE = 'IBM-3278-2-E';

console.log(`react3270 Bridge Server`);
console.log(`=======================`);
console.log(`WebSocket: ws://localhost:${WS_PORT}`);
console.log(`Default target: ${DEFAULT_HOST}:${DEFAULT_PORT}`);
console.log('');

// Create WebSocket server (bound to localhost only for security)
const wss = new WebSocketServer({ host: '127.0.0.1', port: WS_PORT });

wss.on('listening', () => {
  console.log(`WebSocket server listening on port ${WS_PORT}`);
});

wss.on('connection', (ws, req) => {
  console.log('React client connected');
  
  // Parse connection parameters from URL
  const url = new URL(req.url, `http://${req.headers.host}`);
  const targetHost = url.searchParams.get('server') || DEFAULT_HOST;
  const targetPort = parseInt(url.searchParams.get('port') || DEFAULT_PORT, 10);
  const useTLS = url.searchParams.get('tls') === 'true';
  
  console.log(`Target: ${targetHost}:${targetPort} (TLS: ${useTLS})`);
  
  // Connect to target (hack3270 or direct mainframe)
  let tcpSocket;
  let connected = false;
  let dataBuffer = Buffer.alloc(0);
  
  // Negotiation state
  let tn3270eMode = false;
  let tn3270eNegotiationComplete = false;
  let negotiatedFunctions = [];
  
  // Create connection based on TLS setting
  if (useTLS) {
    tcpSocket = tls.connect({
      host: targetHost,
      port: targetPort,
      rejectUnauthorized: false  // Allow self-signed certs
    }, () => {
      console.log(`Connected to ${targetHost}:${targetPort} (TLS)`);
      connected = true;
    });
  } else {
    tcpSocket = new net.Socket();
    tcpSocket.connect(targetPort, targetHost, () => {
      console.log(`Connected to ${targetHost}:${targetPort}`);
      connected = true;
    });
  }
  
  // Handle data from hack3270
  tcpSocket.on('data', (data) => {
    // Accumulate data
    dataBuffer = Buffer.concat([dataBuffer, data]);
    
    // Process all complete messages in buffer
    while (dataBuffer.length > 0) {
      // Check for Telnet IAC command
      if (dataBuffer[0] === IAC && dataBuffer.length >= 2) {
        const cmd = dataBuffer[1];
        
        // Handle 3-byte commands: DO, DONT, WILL, WONT
        if ([DO, DONT, WILL, WONT].includes(cmd)) {
          if (dataBuffer.length >= 3) {
            const packet = dataBuffer.slice(0, 3);
            dataBuffer = dataBuffer.slice(3);
            handleTelnetCommand(packet, tcpSocket);
            continue;
          } else {
            break; // Wait for more data
          }
        }
        
        // Handle subnegotiation: IAC SB ... IAC SE
        if (cmd === SB) {
          // Find IAC SE
          let seIndex = -1;
          for (let i = 2; i < dataBuffer.length - 1; i++) {
            if (dataBuffer[i] === IAC && dataBuffer[i + 1] === SE) {
              seIndex = i;
              break;
            }
          }
          
          if (seIndex !== -1) {
            const packet = dataBuffer.slice(0, seIndex + 2);
            dataBuffer = dataBuffer.slice(seIndex + 2);
            handleSubnegotiation(packet, tcpSocket);
            continue;
          } else {
            break; // Wait for more data
          }
        }
        
        // Handle IAC EOR by itself
        if (cmd === EOR) {
          dataBuffer = dataBuffer.slice(2);
          continue;
        }
      }
      
      // Look for 3270 data record (ending with IAC EOR)
      const eorIndex = findEOR(dataBuffer);
      if (eorIndex !== -1) {
        // Extract complete record (including IAC EOR)
        const record = dataBuffer.slice(0, eorIndex + 2);
        dataBuffer = dataBuffer.slice(eorIndex + 2);
        
        // Check if this is a TN3270E data record with header
        if (tn3270eMode && record.length >= 5) {
          const dataType = record[0];
          
          // Check for Write Structured Field with Read Partition Query
          // In TN3270E, data starts after 5-byte header
          if (record.length >= 10 && record[5] === 0xF3) {
            const sfLen = (record[6] << 8) | record[7];
            const sfId = record[8];
            if (sfId === 0x01) {
              // Read Partition Query - respond with Query Reply
              console.log('Read Partition Query detected - sending Query Reply');
              const queryReply = buildQueryReply();
              tcpSocket.write(queryReply);
              console.log(`← Query Reply: ${queryReply.length} bytes`);
              continue;
            }
          }
        } else if (!tn3270eMode && record.length >= 5) {
          // Non-TN3270E mode
          if (record[0] === 0xF3) {
            const sfLen = (record[1] << 8) | record[2];
            const sfId = record[3];
            if (sfId === 0x01) {
              // Read Partition Query
              console.log('Read Partition Query detected - sending Query Reply');
              const queryReply = buildQueryReply();
              tcpSocket.write(queryReply);
              console.log(`← Query Reply: ${queryReply.length} bytes`);
              continue;
            }
          }
        }
        
        // Forward 3270 data to React
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(record);
          console.log(`→ React: ${record.length} bytes`);
          if (record.length < 100) {
            console.log(`   HEX: ${record.toString('hex')}`);
          }
        }
      } else {
        break; // Wait for more data
      }
    }
  });
  
  /**
   * Handle Telnet DO/DONT/WILL/WONT commands
   */
  function handleTelnetCommand(packet, socket) {
    const cmd = packet[1];
    const opt = packet[2];
    const cmdName = { [DO]: 'DO', [DONT]: "DONT", [WILL]: 'WILL', [WONT]: "WONT" }[cmd];
    const optName = { [OPT_BINARY]: 'BINARY', [OPT_TERMINAL_TYPE]: 'TERMINAL-TYPE', 
                      [OPT_EOR]: 'EOR', [OPT_TN3270E]: 'TN3270E' }[opt] || `0x${opt.toString(16)}`;
    
    console.log(`RCVD ${cmdName} ${optName}`);
    
    // Respond to DO with WILL for supported options
    if (cmd === DO) {
      if ([OPT_BINARY, OPT_EOR, OPT_TN3270E, OPT_TERMINAL_TYPE].includes(opt)) {
        const response = Buffer.from([IAC, WILL, opt]);
        socket.write(response);
        console.log(`SENT WILL ${optName}`);
        
        if (opt === OPT_TN3270E) {
          tn3270eMode = true;
          console.log('TN3270E mode enabled');
        }
      } else {
        const response = Buffer.from([IAC, WONT, opt]);
        socket.write(response);
        console.log(`SENT WONT ${optName}`);
      }
    }
    
    // Respond to WILL with DO for supported options
    if (cmd === WILL) {
      if ([OPT_BINARY, OPT_EOR, OPT_TN3270E].includes(opt)) {
        const response = Buffer.from([IAC, DO, opt]);
        socket.write(response);
        console.log(`SENT DO ${optName}`);
      } else {
        const response = Buffer.from([IAC, DONT, opt]);
        socket.write(response);
        console.log(`SENT DONT ${optName}`);
      }
    }
  }
  
  /**
   * Handle Telnet subnegotiation
   */
  function handleSubnegotiation(packet, socket) {
    const opt = packet[2];
    
    // Terminal-Type subnegotiation
    if (opt === OPT_TERMINAL_TYPE) {
      if (packet[3] === 0x01) { // SEND
        console.log('RCVD SB TERMINAL-TYPE SEND SE');
        const termType = Buffer.from(TERMINAL_TYPE);
        const response = Buffer.concat([
          Buffer.from([IAC, SB, OPT_TERMINAL_TYPE, 0x00]), // IS
          termType,
          Buffer.from([IAC, SE])
        ]);
        socket.write(response);
        console.log(`SENT SB TERMINAL-TYPE IS ${TERMINAL_TYPE} SE`);
      }
      return;
    }
    
    // TN3270E subnegotiation
    if (opt === OPT_TN3270E) {
      const subCmd = packet[3];
      
      // SEND DEVICE-TYPE
      if (subCmd === TN3270E_SEND && packet[4] === TN3270E_DEVICE_TYPE) {
        console.log('RCVD SB TN3270E SEND DEVICE-TYPE SE');
        const termType = Buffer.from(TERMINAL_TYPE);
        const response = Buffer.concat([
          Buffer.from([IAC, SB, OPT_TN3270E, TN3270E_DEVICE_TYPE, TN3270E_REQUEST]),
          termType,
          Buffer.from([IAC, SE])
        ]);
        socket.write(response);
        console.log(`SENT SB TN3270E DEVICE-TYPE REQUEST ${TERMINAL_TYPE} SE`);
        return;
      }
      
      // DEVICE-TYPE IS (server accepted our device type)
      if (subCmd === TN3270E_DEVICE_TYPE && packet[4] === TN3270E_IS) {
        // Extract device type and LU name from response
        const content = packet.slice(5, -2); // Remove IAC SE
        const connectIndex = content.indexOf(TN3270E_CONNECT);
        let deviceType = '';
        let luName = '';
        
        if (connectIndex !== -1) {
          deviceType = content.slice(0, connectIndex).toString();
          luName = content.slice(connectIndex + 1).toString();
        } else {
          deviceType = content.toString();
        }
        
        console.log(`RCVD SB TN3270E DEVICE-TYPE IS ${deviceType} CONNECT ${luName} SE`);
        
        // Now send FUNCTIONS REQUEST
        const functionsRequest = Buffer.from([
          IAC, SB, OPT_TN3270E, TN3270E_FUNCTIONS, TN3270E_REQUEST,
          TN3270E_FUNC_BIND_IMAGE,
          TN3270E_FUNC_RESPONSES,
          TN3270E_FUNC_SYSREQ,
          IAC, SE
        ]);
        socket.write(functionsRequest);
        console.log('SENT SB TN3270E FUNCTIONS REQUEST BIND-IMAGE RESPONSES SYSREQ SE');
        return;
      }
      
      // FUNCTIONS IS (server confirmed functions)
      if (subCmd === TN3270E_FUNCTIONS && packet[4] === TN3270E_IS) {
        const funcs = packet.slice(5, -2); // Remove IAC SE
        negotiatedFunctions = Array.from(funcs);
        const funcNames = negotiatedFunctions.map(f => {
          switch (f) {
            case TN3270E_FUNC_BIND_IMAGE: return 'BIND-IMAGE';
            case TN3270E_FUNC_DATA_STREAM_CTL: return 'DATA-STREAM-CTL';
            case TN3270E_FUNC_RESPONSES: return 'RESPONSES';
            case TN3270E_FUNC_SYSREQ: return 'SYSREQ';
            default: return `0x${f.toString(16)}`;
          }
        }).join(' ');
        console.log(`RCVD SB TN3270E FUNCTIONS IS ${funcNames} SE`);
        tn3270eNegotiationComplete = true;
        console.log('TN3270E negotiation complete');
        return;
      }
      
      // REJECT (server rejected something)
      if (subCmd === TN3270E_REJECT) {
        console.log('RCVD SB TN3270E REJECT - falling back to plain TN3270');
        tn3270eMode = false;
        return;
      }
      
      console.log(`RCVD SB TN3270E unknown: ${packet.toString('hex')}`);
    }
  }
  
  tcpSocket.on('error', (err) => {
    console.error('TCP error:', err.message);
    ws.close();
  });
  
  tcpSocket.on('close', () => {
    console.log('TCP connection closed');
    connected = false;
    ws.close();
  });
  
  // Handle data from React
  ws.on('message', (data) => {
    if (connected) {
      const buffer = Buffer.from(data);
      tcpSocket.write(buffer);
      console.log(`← hack3270: ${buffer.length} bytes`);
      console.log(`   HEX: ${buffer.toString('hex')}`);
    }
  });
  
  ws.on('close', () => {
    console.log('React client disconnected');
    tcpSocket.destroy();
  });
  
  ws.on('error', (err) => {
    console.error('WebSocket error:', err.message);
    tcpSocket.destroy();
  });
});

/**
 * Find IAC EOR (0xFF 0xEF) in buffer
 */
function findEOR(buffer) {
  for (let i = 0; i < buffer.length - 1; i++) {
    if (buffer[i] === IAC && buffer[i + 1] === EOR) {
      return i;
    }
  }
  return -1;
}

/**
 * Build Query Reply response for Read Partition Query
 * Based on IBM-3278-2-E terminal capabilities
 */
function buildQueryReply() {
  const parts = [];
  
  // AID for Structured Field
  parts.push(0x88);
  
  // Query Reply Summary
  const summary = [
    0x00, 0x0E,  // Length: 14 bytes
    0x81, 0x80,  // Query Reply Summary
    0x80, 0x81, 0x84, 0x85, 0x86, 0x87, 0x88, 0x95, 0xA1, 0xA6
  ];
  parts.push(...summary);
  
  // Query Reply Usable Area
  const usableArea = [
    0x00, 0x17,  // Length: 23 bytes
    0x81, 0x81,  // Usable Area
    0x01, 0x00, 0x00, 0x50, 0x00,
    0x18, 0x01, 0x00, 0x0A,
    0x02, 0xE5, 0x00, 0x02, 0x00, 0x6F,
    0x09, 0x0C, 0x0A, 0x00, 0x00
  ];
  parts.push(...usableArea);
  
  // Query Reply Alphanumeric Partitions
  const alphaPart = [
    0x00, 0x08,
    0x81, 0x84,
    0x00, 0x0A, 0x00, 0x00
  ];
  parts.push(...alphaPart);
  
  // Query Reply Character Sets
  const charSets = [
    0x00, 0x1B,
    0x81, 0x85,
    0x82, 0x00, 0x09, 0x0C, 0x00, 0x00, 0x00, 0x00,
    0x07, 0x00, 0x10, 0x00, 0x02, 0xB9, 0x00, 0x25,
    0x01, 0x00, 0xF1, 0x03, 0xC3, 0x01, 0x36
  ];
  parts.push(...charSets);
  
  // Query Reply Color
  const color = [
    0x00, 0x26,
    0x81, 0x86,
    0x00, 0x10, 0x00,
    0xF4, 0xF1, 0xF1, 0xF2, 0xF2, 0xF3, 0xF3, 0xF4, 0xF4,
    0xF5, 0xF5, 0xF6, 0xF6, 0xF7, 0xF7, 0xF8, 0xF8,
    0xF9, 0xF9, 0xFA, 0xFA, 0xFB, 0xFB, 0xFC, 0xFC,
    0xFD, 0xFD, 0xFE, 0xFE, 0xFF, 0xFF, 0xFF, 0xFF
  ];
  parts.push(...color);
  
  // Query Reply Highlighting
  const highlight = [
    0x00, 0x0F,
    0x81, 0x87,
    0x05, 0x00, 0xF0, 0xF1, 0xF1, 0xF2, 0xF2, 0xF4, 0xF4, 0xF8, 0xF8
  ];
  parts.push(...highlight);
  
  // Query Reply Reply Modes
  const replyModes = [
    0x00, 0x07,
    0x81, 0x88,
    0x00, 0x01, 0x02
  ];
  parts.push(...replyModes);
  
  // Query Reply Implicit Partition
  const implicitPart = [
    0x00, 0x11,
    0x81, 0xA6,
    0x00, 0x00, 0x0B, 0x01, 0x00, 0x00, 0x50, 0x00,
    0x18, 0x00, 0x50, 0x00, 0x20
  ];
  parts.push(...implicitPart);
  
  // IAC EOR
  parts.push(IAC, EOR);
  
  return Buffer.from(parts);
}

console.log('Waiting for connections...');
