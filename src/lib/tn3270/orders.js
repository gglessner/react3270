/**
 * TN3270 Order bytes and constants
 * 
 * Copyright (C) 2026 Garland Glessner <gglessner@gmail.com>
 * License: GPL-3.0 (see LICENSE)
 */

// 3270 Orders
export const ORDERS = {
  SF:  0x1D,  // Start Field
  SFE: 0x29,  // Start Field Extended
  SBA: 0x11,  // Set Buffer Address
  SA:  0x28,  // Set Attribute
  MF:  0x2C,  // Modify Field
  IC:  0x13,  // Insert Cursor
  PT:  0x05,  // Program Tab
  RA:  0x3C,  // Repeat to Address
  EUA: 0x12,  // Erase Unprotected to Address
  GE:  0x08,  // Graphic Escape
};

// Write Commands
export const WRITE_COMMANDS = {
  WRITE:        0xF1,  // Write
  ERASE_WRITE:  0xF5,  // Erase/Write
  ERASE_WRITE_ALT: 0x7E,  // Erase/Write Alternate
  EAU:          0x6F,  // Erase All Unprotected
  WSF:          0xF3,  // Write Structured Field
};

// AID (Attention Identifier) Keys
export const AIDS = {
  ENTER:  0x7D,
  PF1:    0xF1,
  PF2:    0xF2,
  PF3:    0xF3,
  PF4:    0xF4,
  PF5:    0xF5,
  PF6:    0xF6,
  PF7:    0xF7,
  PF8:    0xF8,
  PF9:    0xF9,
  PF10:   0x7A,
  PF11:   0x7B,
  PF12:   0x7C,
  PF13:   0xC1,
  PF14:   0xC2,
  PF15:   0xC3,
  PF16:   0xC4,
  PF17:   0xC5,
  PF18:   0xC6,
  PF19:   0xC7,
  PF20:   0xC8,
  PF21:   0xC9,
  PF22:   0x4A,
  PF23:   0x4B,
  PF24:   0x4C,
  PA1:    0x6C,
  PA2:    0x6E,
  PA3:    0x6B,
  CLEAR:  0x6D,
  SYSREQ: 0xF0,
  ATTN:   0x01,  // TN3270E only
};

// Reverse lookup: byte value to name
export const AID_NAMES = Object.fromEntries(
  Object.entries(AIDS).map(([name, value]) => [value, name])
);

// 12-bit address encoding table (from hack3270_api.py)
export const ADDR_TABLE = [
  0x40, 0xC1, 0xC2, 0xC3, 0xC4, 0xC5, 0xC6, 0xC7,
  0xC8, 0xC9, 0x4A, 0x4B, 0x4C, 0x4D, 0x4E, 0x4F,
  0x50, 0xD1, 0xD2, 0xD3, 0xD4, 0xD5, 0xD6, 0xD7,
  0xD8, 0xD9, 0x5A, 0x5B, 0x5C, 0x5D, 0x5E, 0x5F,
  0x60, 0x61, 0xE2, 0xE3, 0xE4, 0xE5, 0xE6, 0xE7,
  0xE8, 0xE9, 0x6A, 0x6B, 0x6C, 0x6D, 0x6E, 0x6F,
  0xF0, 0xF1, 0xF2, 0xF3, 0xF4, 0xF5, 0xF6, 0xF7,
  0xF8, 0xF9, 0x7A, 0x7B, 0x7C, 0x7D, 0x7E, 0x7F,
];

// Reverse lookup for address decoding
export const ADDR_DECODE = Object.fromEntries(
  ADDR_TABLE.map((val, idx) => [val, idx])
);

// Telnet constants
export const TELNET = {
  IAC:  0xFF,  // Interpret As Command
  EOR:  0xEF,  // End of Record
  SE:   0xF0,  // Sub-negotiation End
  SB:   0xFA,  // Sub-negotiation Begin
  WILL: 0xFB,
  WONT: 0xFC,
  DO:   0xFD,
  DONT: 0xFE,
};

// TN3270E constants
export const TN3270E = {
  HEADER: new Uint8Array([0x00, 0x00, 0x00, 0x00, 0x01]),
  DATA_TYPE_3270_DATA: 0x00,
  DATA_TYPE_SCS_DATA: 0x01,
  DATA_TYPE_RESPONSE: 0x02,
  DATA_TYPE_BIND_IMAGE: 0x03,
  DATA_TYPE_UNBIND: 0x04,
  DATA_TYPE_NVT_DATA: 0x05,
  DATA_TYPE_REQUEST: 0x06,
  DATA_TYPE_SSCP_LU_DATA: 0x07,
  DATA_TYPE_PRINT_EOJ: 0x08,
};

// Extended attribute types
export const EXT_ATTR = {
  ALL:         0x00,
  HIGHLIGHT:   0x41,
  COLOR:       0x42,
  CHARSET:     0x43,
  BACKGROUND:  0x45,
  TRANSPARENCY: 0x46,
  FIELD_ATTR:  0xC0,
};

// Highlight values
export const HIGHLIGHT = {
  DEFAULT:   0x00,
  BLINK:     0xF1,
  REVERSE:   0xF2,
  UNDERSCORE: 0xF4,
};

// Color values
export const COLORS = {
  DEFAULT: 0x00,
  BLUE:    0xF1,
  RED:     0xF2,
  PINK:    0xF3,
  GREEN:   0xF4,
  TURQ:    0xF5,
  YELLOW:  0xF6,
  WHITE:   0xF7,
};

/**
 * Encode buffer address to 12-bit format
 * @param {number} addr - Buffer position (0-1919)
 * @returns {Uint8Array} 2-byte encoded address
 */
export function encodeBufferAddress(addr) {
  const high = (addr >> 6) & 0x3F;
  const low = addr & 0x3F;
  return new Uint8Array([ADDR_TABLE[high], ADDR_TABLE[low]]);
}

/**
 * Decode 12-bit buffer address
 * @param {number} b1 - First byte
 * @param {number} b2 - Second byte
 * @returns {number} Buffer position
 */
export function decodeBufferAddress(b1, b2) {
  // Check if 14-bit or 12-bit encoding
  if ((b1 & 0xC0) === 0x00) {
    // 14-bit encoding
    return ((b1 & 0x3F) << 8) | b2;
  } else {
    // 12-bit encoding
    const high = ADDR_DECODE[b1] || 0;
    const low = ADDR_DECODE[b2] || 0;
    return (high << 6) | low;
  }
}

// Field attribute bit masks
export const FIELD_ATTR = {
  PROTECTED:   0x20,  // Bit 2
  NUMERIC:     0x10,  // Bit 3
  DISPLAY_MASK: 0x0C, // Bits 4-5
  MDT:         0x01,  // Bit 7 (Modified Data Tag)
};

/**
 * Check if field attribute indicates protected field
 * @param {number} attr - Field attribute byte
 * @returns {boolean}
 */
export function isFieldProtected(attr) {
  return (attr & FIELD_ATTR.PROTECTED) !== 0;
}

/**
 * Check if field attribute indicates numeric field
 * @param {number} attr - Field attribute byte
 * @returns {boolean}
 */
export function isFieldNumeric(attr) {
  return (attr & FIELD_ATTR.NUMERIC) !== 0;
}

/**
 * Check if field attribute indicates hidden field
 * @param {number} attr - Field attribute byte
 * @returns {boolean}
 */
export function isFieldHidden(attr) {
  const display = attr & FIELD_ATTR.DISPLAY_MASK;
  return display === 0x0C; // Non-display, non-detectable
}

/**
 * Check if field attribute indicates intensified display
 * @param {number} attr - Field attribute byte
 * @returns {boolean}
 */
export function isFieldIntensified(attr) {
  const display = attr & FIELD_ATTR.DISPLAY_MASK;
  return display === 0x08; // Intensified, lightpen selectable
}

/**
 * Get default color based on field attributes (for screens without explicit colors)
 * Classic 3270 color mapping:
 * - Protected + Intensified = White
 * - Protected + Normal = Blue  
 * - Unprotected + Intensified = Red
 * - Unprotected + Normal = Green
 * @param {number} attr - Field attribute byte
 * @returns {string} Color name
 */
export function getDefaultFieldColor(attr) {
  const isProtected = (attr & FIELD_ATTR.PROTECTED) !== 0;
  const display = attr & FIELD_ATTR.DISPLAY_MASK;
  const isIntensified = display === 0x08;
  const isHidden = display === 0x0C;
  
  if (isHidden) return 'green'; // Hidden fields don't matter
  
  if (isProtected) {
    return isIntensified ? 'white' : 'blue';
  } else {
    return isIntensified ? 'red' : 'green';
  }
}
