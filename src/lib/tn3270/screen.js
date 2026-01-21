/**
 * 3270 Screen Buffer Model
 * Manages the 24x80 character screen and field tracking
 * 
 * Copyright (C) 2026 Garland Glessner <gglessner@gmail.com>
 * License: GPL-3.0 (see LICENSE)
 */

import { ebcdicToAscii } from './ebcdic.js';
import { 
  ORDERS, 
  WRITE_COMMANDS, 
  decodeBufferAddress, 
  encodeBufferAddress,
  isFieldProtected,
  isFieldNumeric,
  isFieldHidden,
  getDefaultFieldColor,
  EXT_ATTR,
  COLORS,
  HIGHLIGHT,
} from './orders.js';

export const ROWS = 24;
export const COLS = 80;
export const SCREEN_SIZE = ROWS * COLS;

/**
 * Represents a single cell on the 3270 screen
 */
export class Cell {
  constructor() {
    this.char = ' ';
    this.isFieldStart = false;
    this.fieldAttr = 0;
    this.foreground = 'green';
    this.background = 'default';
    this.highlight = 'none';
    this.isHidden = false;
    this.isProtected = false;
    this.isNumeric = false;
  }

  clone() {
    const cell = new Cell();
    cell.char = this.char;
    cell.isFieldStart = this.isFieldStart;
    cell.fieldAttr = this.fieldAttr;
    cell.foreground = this.foreground;
    cell.background = this.background;
    cell.highlight = this.highlight;
    cell.isHidden = this.isHidden;
    cell.isProtected = this.isProtected;
    cell.isNumeric = this.isNumeric;
    return cell;
  }
}

/**
 * Represents a field on the screen
 */
export class Field {
  constructor(startPos, attr) {
    this.startPos = startPos;
    this.attr = attr;
    this.length = 0;
    this.isProtected = isFieldProtected(attr);
    this.isNumeric = isFieldNumeric(attr);
    this.isHidden = isFieldHidden(attr);
    this.mdt = (attr & 0x01) !== 0;  // Modified Data Tag from field attribute
    this.modified = false;  // User modified flag (set when user types)
  }
}

/**
 * 3270 Screen Buffer
 */
export class ScreenBuffer {
  constructor() {
    this.cells = new Array(SCREEN_SIZE);
    this.fields = [];
    this.cursorPos = 0;
    this.formatted = false;
    this.unformattedModified = false;
    this.tn3270e = false;
    
    this.clear();
  }

  /**
   * Clear the screen
   */
  clear() {
    for (let i = 0; i < SCREEN_SIZE; i++) {
      this.cells[i] = new Cell();
    }
    this.fields = [];
    this.cursorPos = 0;
    this.formatted = false;
    this.unformattedModified = false;
  }

  /**
   * Convert position to row/col
   * @param {number} pos - Buffer position
   * @returns {{row: number, col: number}}
   */
  posToRowCol(pos) {
    return {
      row: Math.floor(pos / COLS),
      col: pos % COLS,
    };
  }

  /**
   * Convert row/col to position
   * @param {number} row 
   * @param {number} col 
   * @returns {number}
   */
  rowColToPos(row, col) {
    return row * COLS + col;
  }

  /**
   * Get cell at position
   * @param {number} pos 
   * @returns {Cell}
   */
  getCell(pos) {
    return this.cells[pos % SCREEN_SIZE];
  }

  /**
   * Process incoming 3270 data stream
   * @param {Uint8Array} data - Raw 3270 data
   * @returns {boolean} Success
   */
  processData(data) {
    if (data.length < 1) return false;

    let offset = 0;

    // Check for TN3270E header
    if (this.tn3270e && data.length >= 5) {
      // Skip 5-byte TN3270E header
      offset = 5;
    }

    if (offset >= data.length) return false;

    // Get write command
    const cmd = data[offset];
    offset++;

    // Get WCC (Write Control Character) if present
    let wcc = 0;
    if (offset < data.length) {
      wcc = data[offset];
      offset++;
    }

    // Handle erase commands
    if (cmd === WRITE_COMMANDS.ERASE_WRITE || cmd === WRITE_COMMANDS.ERASE_WRITE_ALT) {
      this.clear();
    } else {
      // For non-erase writes, reset all modified flags
      // User hasn't typed on the new/updated screen yet
      for (const field of this.fields) {
        field.modified = false;
      }
    }

    // Current buffer address for writing
    let bufferAddr = 0;
    let currentFieldAttr = 0;
    let currentProtected = false;
    let currentHidden = false;
    let currentNumeric = false;
    let currentColor = 'green';
    let currentBackground = 'default';
    let currentHighlight = 'none';

    // Parse orders and data
    while (offset < data.length) {
      const byte = data[offset];

      // Check for Telnet IAC EOR (end of record)
      if (byte === 0xFF) {
        if (offset + 1 < data.length && data[offset + 1] === 0xEF) {
          // Skip IAC EOR
          offset += 2;
          
          // If there's more data after IAC EOR, it's another command
          // Recursively process it
          if (offset < data.length) {
            const remainingData = data.slice(offset);
            // Don't skip TN3270E header for continuation data
            const savedTn3270e = this.tn3270e;
            this.tn3270e = false;
            this.processData(remainingData);
            this.tn3270e = savedTn3270e;
          }
          break;
        } else {
          // Just IAC without EOR, skip it
          offset++;
          continue;
        }
      }

      switch (byte) {
        case ORDERS.SBA: // Set Buffer Address
          if (offset + 2 < data.length) {
            bufferAddr = decodeBufferAddress(data[offset + 1], data[offset + 2]);
            offset += 3;
          } else {
            offset++;
          }
          break;

        case ORDERS.SF: // Start Field
          if (offset + 1 < data.length) {
            const attr = data[offset + 1];
            this.cells[bufferAddr].isFieldStart = true;
            this.cells[bufferAddr].fieldAttr = attr;
            this.cells[bufferAddr].char = ' ';
            
            currentFieldAttr = attr;
            currentProtected = isFieldProtected(attr);
            currentNumeric = isFieldNumeric(attr);
            currentHidden = isFieldHidden(attr);
            
            // Set default color based on field attributes (for screens without explicit colors)
            currentColor = getDefaultFieldColor(attr);
            this.cells[bufferAddr].foreground = currentColor;
            
            this.fields.push(new Field(bufferAddr, attr));
            this.formatted = true;
            
            bufferAddr = (bufferAddr + 1) % SCREEN_SIZE;
            offset += 2;
          } else {
            offset++;
          }
          break;

        case ORDERS.SFE: // Start Field Extended
          if (offset + 1 < data.length) {
            const pairCount = data[offset + 1];
            let basicAttr = 0;
            
            // Parse attribute pairs
            for (let i = 0; i < pairCount && (offset + 2 + i * 2 + 1) < data.length; i++) {
              const attrType = data[offset + 2 + i * 2];
              const attrValue = data[offset + 2 + i * 2 + 1];
              
              if (attrType === EXT_ATTR.FIELD_ATTR) {
                basicAttr = attrValue;
              } else if (attrType === EXT_ATTR.COLOR) {
                currentColor = this.mapColor(attrValue);
              } else if (attrType === EXT_ATTR.HIGHLIGHT) {
                currentHighlight = this.mapHighlight(attrValue);
              }
            }
            
            this.cells[bufferAddr].isFieldStart = true;
            this.cells[bufferAddr].fieldAttr = basicAttr;
            this.cells[bufferAddr].char = ' ';
            this.cells[bufferAddr].foreground = currentColor;
            this.cells[bufferAddr].background = currentBackground;
            this.cells[bufferAddr].highlight = currentHighlight;
            
            currentFieldAttr = basicAttr;
            currentProtected = isFieldProtected(basicAttr);
            currentNumeric = isFieldNumeric(basicAttr);
            currentHidden = isFieldHidden(basicAttr);
            
            this.fields.push(new Field(bufferAddr, basicAttr));
            this.formatted = true;
            
            bufferAddr = (bufferAddr + 1) % SCREEN_SIZE;
            offset += 2 + pairCount * 2;
          } else {
            offset++;
          }
          break;

        case ORDERS.SA: // Set Attribute
          if (offset + 2 < data.length) {
            const attrType = data[offset + 1];
            const attrValue = data[offset + 2];
            
            if (attrType === EXT_ATTR.COLOR) {
              currentColor = this.mapColor(attrValue);
            } else if (attrType === EXT_ATTR.HIGHLIGHT) {
              currentHighlight = this.mapHighlight(attrValue);
            } else if (attrType === EXT_ATTR.BACKGROUND) {
              currentBackground = this.mapColor(attrValue);
            } else if (attrType === EXT_ATTR.ALL && attrValue === 0x00) {
              // Reset all attributes to default
              currentColor = 'green';
              currentBackground = 'default';
              currentHighlight = 'none';
            }
            offset += 3;
          } else {
            offset++;
          }
          break;

        case ORDERS.IC: // Insert Cursor
          this.cursorPos = bufferAddr;
          offset++;
          break;

        case ORDERS.PT: // Program Tab
          // Skip to next unprotected field
          offset++;
          break;

        case ORDERS.RA: // Repeat to Address
          if (offset + 3 < data.length) {
            const endAddr = decodeBufferAddress(data[offset + 1], data[offset + 2]);
            const repeatChar = data[offset + 3];
            const asciiChar = ebcdicToAscii(new Uint8Array([repeatChar]));
            
            while (bufferAddr !== endAddr) {
              this.cells[bufferAddr].char = asciiChar;
              this.cells[bufferAddr].foreground = currentColor;
              this.cells[bufferAddr].background = currentBackground;
              this.cells[bufferAddr].highlight = currentHighlight;
              this.cells[bufferAddr].isProtected = currentProtected;
              this.cells[bufferAddr].isHidden = currentHidden;
              bufferAddr = (bufferAddr + 1) % SCREEN_SIZE;
            }
            offset += 4;
          } else {
            offset++;
          }
          break;

        case ORDERS.EUA: // Erase Unprotected to Address
          if (offset + 2 < data.length) {
            const endAddr = decodeBufferAddress(data[offset + 1], data[offset + 2]);
            
            while (bufferAddr !== endAddr) {
              if (!this.cells[bufferAddr].isProtected) {
                this.cells[bufferAddr].char = ' ';
              }
              bufferAddr = (bufferAddr + 1) % SCREEN_SIZE;
            }
            offset += 3;
          } else {
            offset++;
          }
          break;

        case ORDERS.GE: // Graphic Escape
          if (offset + 1 < data.length) {
            // Skip the graphic character for now
            offset += 2;
          } else {
            offset++;
          }
          break;

        case ORDERS.MF: // Modify Field
          if (offset + 1 < data.length) {
            const pairCount = data[offset + 1];
            offset += 2 + pairCount * 2;
          } else {
            offset++;
          }
          break;

        default:
          // Regular data character
          const asciiChar = ebcdicToAscii(new Uint8Array([byte]));
          this.cells[bufferAddr].char = asciiChar;
          this.cells[bufferAddr].foreground = currentColor;
          this.cells[bufferAddr].background = currentBackground;
          this.cells[bufferAddr].highlight = currentHighlight;
          this.cells[bufferAddr].isProtected = currentProtected;
          this.cells[bufferAddr].isHidden = currentHidden;
          this.cells[bufferAddr].isNumeric = currentNumeric;
          bufferAddr = (bufferAddr + 1) % SCREEN_SIZE;
          offset++;
          break;
      }
    }

    return true;
  }

  /**
   * Map color byte to CSS color name
   * @param {number} colorByte 
   * @returns {string}
   */
  mapColor(colorByte) {
    switch (colorByte) {
      case COLORS.BLUE: return 'blue';
      case COLORS.RED: return 'red';
      case COLORS.PINK: return 'pink';
      case COLORS.GREEN: return 'green';
      case COLORS.TURQ: return 'cyan';
      case COLORS.YELLOW: return 'yellow';
      case COLORS.WHITE: return 'white';
      default: return 'green';
    }
  }

  /**
   * Map highlight byte to CSS class
   * @param {number} hlByte 
   * @returns {string}
   */
  mapHighlight(hlByte) {
    switch (hlByte) {
      case HIGHLIGHT.BLINK: return 'blink';
      case HIGHLIGHT.REVERSE: return 'reverse';
      case HIGHLIGHT.UNDERSCORE: return 'underscore';
      default: return 'none';
    }
  }

  /**
   * Get screen content as array of rows
   * @returns {Array<Array<Cell>>}
   */
  getRows() {
    const rows = [];
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) {
        row.push(this.cells[r * COLS + c]);
      }
      rows.push(row);
    }
    return rows;
  }

  /**
   * Get screen as plain text
   * @returns {string}
   */
  getText() {
    let text = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = this.cells[r * COLS + c];
        text += cell.isHidden ? ' ' : cell.char;
      }
      text += '\n';
    }
    return text;
  }

  /**
   * Find field at position
   * @param {number} pos 
   * @returns {Field|null}
   */
  getFieldAt(pos) {
    for (let i = this.fields.length - 1; i >= 0; i--) {
      if (this.fields[i].startPos <= pos) {
        return this.fields[i];
      }
    }
    // Wrap around - check from end
    return this.fields[this.fields.length - 1] || null;
  }

  /**
   * Get first unprotected field position
   * @returns {number}
   */
  getFirstInputField() {
    for (const field of this.fields) {
      if (!field.isProtected) {
        return (field.startPos + 1) % SCREEN_SIZE;
      }
    }
    return 0;
  }

  /**
   * Get next unprotected field position from current position
   * @param {number} currentPos - Current cursor position
   * @returns {number} Position of next unprotected field (first char after field attr)
   */
  getNextInputField(currentPos) {
    if (this.fields.length === 0) return 0;
    
    // Sort fields by position
    const sortedFields = [...this.fields].sort((a, b) => a.startPos - b.startPos);
    
    // Find the next unprotected field after current position
    for (const field of sortedFields) {
      if (field.startPos > currentPos && !field.isProtected) {
        return (field.startPos + 1) % SCREEN_SIZE;
      }
    }
    
    // Wrap around - find first unprotected field
    for (const field of sortedFields) {
      if (!field.isProtected) {
        return (field.startPos + 1) % SCREEN_SIZE;
      }
    }
    
    return currentPos;
  }

  /**
   * Get previous unprotected field position from current position
   * @param {number} currentPos - Current cursor position
   * @returns {number} Position of previous unprotected field (first char after field attr)
   */
  getPrevInputField(currentPos) {
    if (this.fields.length === 0) return 0;
    
    // Sort fields by position descending
    const sortedFields = [...this.fields].sort((a, b) => b.startPos - a.startPos);
    
    // Find the previous unprotected field before current position
    for (const field of sortedFields) {
      if (field.startPos < currentPos && !field.isProtected) {
        return (field.startPos + 1) % SCREEN_SIZE;
      }
    }
    
    // Wrap around - find last unprotected field
    for (const field of sortedFields) {
      if (!field.isProtected) {
        return (field.startPos + 1) % SCREEN_SIZE;
      }
    }
    
    return currentPos;
  }

  /**
   * Get all modified (unprotected) fields with their data
   * Returns array of {startPos, data} for fields that user has modified
   * @returns {Array<{startPos: number, data: string}>}
   */
  getModifiedFields() {
    const result = [];
    
    // Sort fields by position
    const sortedFields = [...this.fields].sort((a, b) => a.startPos - b.startPos);
    
    for (let i = 0; i < sortedFields.length; i++) {
      const field = sortedFields[i];
      
      // Skip protected fields
      if (field.isProtected) continue;
      
      // Include fields that have MDT set OR were modified by user
      if (!field.mdt && !field.modified) continue;
      
      // Find field end (start of next field or wrap)
      const nextField = sortedFields[i + 1];
      const fieldEnd = nextField ? nextField.startPos : (sortedFields[0]?.startPos ?? SCREEN_SIZE);
      
      // Collect field data with position tracking
      // We need to find where the actual data starts (skip leading spaces/nulls)
      let fieldChars = [];
      let pos = (field.startPos + 1) % SCREEN_SIZE;
      
      while (pos !== fieldEnd && pos !== field.startPos) {
        const cell = this.cells[pos];
        if (!cell.isFieldStart) {
          fieldChars.push({ pos, char: cell.char });
        }
        pos = (pos + 1) % SCREEN_SIZE;
      }
      
      // Find first non-space character
      let firstNonSpace = 0;
      while (firstNonSpace < fieldChars.length && fieldChars[firstNonSpace].char === ' ') {
        firstNonSpace++;
      }
      
      // Find last non-space character  
      let lastNonSpace = fieldChars.length - 1;
      while (lastNonSpace >= 0 && fieldChars[lastNonSpace].char === ' ') {
        lastNonSpace--;
      }
      
      // Extract the trimmed data
      if (firstNonSpace <= lastNonSpace) {
        const startPos = fieldChars[firstNonSpace].pos;
        const data = fieldChars.slice(firstNonSpace, lastNonSpace + 1).map(c => c.char).join('');
        
        if (data.length > 0) {
          result.push({
            startPos: startPos,
            data: data
          });
        }
      }
    }
    
    return result;
  }

  /**
   * Check if screen is unformatted (no fields defined)
   * @returns {boolean}
   */
  isUnformatted() {
    return this.fields.length === 0;
  }

  /**
   * Get unformatted screen data for Read Modified
   * In unformatted mode, return all non-null data from start
   * @returns {string} Screen content up to first null/space run
   */
  getUnformattedData() {
    let data = '';
    let foundData = false;
    
    for (let i = 0; i < SCREEN_SIZE; i++) {
      const char = this.cells[i].char;
      if (char !== ' ' && char !== '\0') {
        foundData = true;
        data += char;
      } else if (foundData) {
        // Stop at first space/null after data
        break;
      }
    }
    
    return data;
  }

  /**
   * Mark the field at the given position as modified
   * @param {number} pos - Position within the field
   */
  markFieldModified(pos) {
    // Handle unformatted mode
    if (this.fields.length === 0) {
      this.unformattedModified = true;
      return;
    }
    
    const field = this.getFieldAt(pos);
    if (field && !field.isProtected) {
      field.modified = true;
    }
  }
}
