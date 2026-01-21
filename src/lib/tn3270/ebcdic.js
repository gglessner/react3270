/**
 * EBCDIC to ASCII and ASCII to EBCDIC conversion tables
 * Based on Code Page 037 (US/Canada)
 * 
 * Copyright (C) 2026 Garland Glessner <gglessner@gmail.com>
 * License: GPL-3.0 (see LICENSE)
 */

// EBCDIC to ASCII lookup table (256 entries)
export const E2A = [
  '\x00', '\x01', '\x02', '\x03', '\x04', '\x05', '\x06', '\x07', '\x08', '\x09', '\x0A', '\x0B', '\x0C', '\x0D', '\x0E', '\x0F',
  '\x10', '\x11', '\x12', '\x13', '\x14', '\x15', '\x16', '\x17', '\x18', '\x19', '\x1A', '\x1B', '\x1C', '\x1D', '\x1E', '\x1F',
  '\x20', '\x21', '\x22', '\x23', '\x24', '\x25', '\x26', '\x27', '\x28', '\x29', '\x2A', '\x2B', '\x2C', '\x2D', '\x2E', '\x2F',
  '\x30', '\x31', '\x32', '\x33', '\x34', '\x35', '\x36', '\x37', '\x38', '\x39', '\x3A', '\x3B', '\x3C', '\x3D', '\x3E', '\x3F',
  ' ',    '\x41', '\x42', '\x43', '\x44', '\x45', '\x46', '\x47', '\x48', '\x49', '¢',    '.',    '<',    '(',    '+',    '|',
  '&',    '\x51', '\x52', '\x53', '\x54', '\x55', '\x56', '\x57', '\x58', '\x59', '!',    '$',    '*',    ')',    ';',    '≠',
  '-',    '/',    '\x62', '\x63', '\x64', '\x65', '\x66', '\x67', '\x68', '\x69', '|',    ',',    '%',    '_',    '>',    '?',
  '\x70', '\x71', '\x72', '\x73', '\x74', '\x75', '\x76', '\x77', '\x78', '`',    ':',    '#',    '@',    "'",    '=',    '"',
  '\x80', 'a',    'b',    'c',    'd',    'e',    'f',    'g',    'h',    'i',    '\x8A', '\x8B', '\x8C', '\x8D', '\x8E', '\x8F',
  '\x90', 'j',    'k',    'l',    'm',    'n',    'o',    'p',    'q',    'r',    '\x9A', '\x9B', '\x9C', '\x9D', '\x9E', '\x9F',
  '\xA0', '~',    's',    't',    'u',    'v',    'w',    'x',    'y',    'z',    '\xAA', '\xAB', '\xAC', '\xAD', '\xAE', '\xAF',
  '^',    '\xB1', '\xB2', '\xB3', '\xB4', '\xB5', '\xB6', '\xB7', '\xB8', '\xB9', '[',    ']',    '\xBC', '\xBD', '\xBE', '\xBF',
  '{',    'A',    'B',    'C',    'D',    'E',    'F',    'G',    'H',    'I',    '\xCA', '\xCB', '\xCC', '\xCD', '\xCE', '\xCF',
  '}',    'J',    'K',    'L',    'M',    'N',    'O',    'P',    'Q',    'R',    '\xDA', '\xDB', '\xDC', '\xDD', '\xDE', '\xDF',
  '\\',   '\xE1', 'S',    'T',    'U',    'V',    'W',    'X',    'Y',    'Z',    '\xEA', '\xEB', '\xEC', '\xED', '\xEE', '\xEF',
  '0',    '1',    '2',    '3',    '4',    '5',    '6',    '7',    '8',    '9',    '\xFA', '\xFB', '\xFC', '\xFD', '\xFE', '\xFF',
];

// ASCII to EBCDIC lookup table
export const A2E = {
  'a': 0x81, 'b': 0x82, 'c': 0x83, 'd': 0x84, 'e': 0x85, 'f': 0x86, 'g': 0x87,
  'h': 0x88, 'i': 0x89, 'j': 0x91, 'k': 0x92, 'l': 0x93, 'm': 0x94, 'n': 0x95,
  'o': 0x96, 'p': 0x97, 'q': 0x98, 'r': 0x99, 's': 0xa2, 't': 0xa3, 'u': 0xa4,
  'v': 0xa5, 'w': 0xa6, 'x': 0xa7, 'y': 0xa8, 'z': 0xa9,
  'A': 0xc1, 'B': 0xc2, 'C': 0xc3, 'D': 0xc4, 'E': 0xc5, 'F': 0xc6, 'G': 0xc7,
  'H': 0xc8, 'I': 0xc9, 'J': 0xd1, 'K': 0xd2, 'L': 0xd3, 'M': 0xd4, 'N': 0xd5,
  'O': 0xd6, 'P': 0xd7, 'Q': 0xd8, 'R': 0xd9, 'S': 0xe2, 'T': 0xe3, 'U': 0xe4,
  'V': 0xe5, 'W': 0xe6, 'X': 0xe7, 'Y': 0xe8, 'Z': 0xe9,
  '0': 0xf0, '1': 0xf1, '2': 0xf2, '3': 0xf3, '4': 0xf4,
  '5': 0xf5, '6': 0xf6, '7': 0xf7, '8': 0xf8, '9': 0xf9,
  ' ': 0x40, '.': 0x4b, '<': 0x4c, '(': 0x4d, '+': 0x4e, '|': 0x4f,
  '&': 0x50, '!': 0x5a, '$': 0x5b, '*': 0x5c, ')': 0x5d, ';': 0x5e,
  '-': 0x60, '/': 0x61, ',': 0x6b, '%': 0x6c, '_': 0x6d, '>': 0x6e, '?': 0x6f,
  '`': 0x79, ':': 0x7a, '#': 0x7b, '@': 0x7c, "'": 0x7d, '=': 0x7e, '"': 0x7f,
  '~': 0xa1, '^': 0xb0, '[': 0xba, ']': 0xbb, '{': 0xc0, '}': 0xd0, '\\': 0xe0,
};

/**
 * Convert EBCDIC bytes to ASCII string
 * @param {Uint8Array} bytes - EBCDIC bytes
 * @returns {string} ASCII string
 */
export function ebcdicToAscii(bytes) {
  let result = '';
  for (let i = 0; i < bytes.length; i++) {
    const char = E2A[bytes[i]];
    // Replace non-printable with space
    if (char.charCodeAt(0) < 32 || char.charCodeAt(0) > 126) {
      result += ' ';
    } else {
      result += char;
    }
  }
  return result;
}

/**
 * Convert ASCII string to EBCDIC bytes
 * @param {string} str - ASCII string
 * @returns {Uint8Array} EBCDIC bytes
 */
export function asciiToEbcdic(str) {
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    bytes[i] = A2E[str[i]] || 0x40; // Default to space if not found
  }
  return bytes;
}
