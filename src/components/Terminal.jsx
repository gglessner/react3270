/**
 * Terminal Component
 * Renders a 24x80 3270 terminal display
 * 
 * Copyright (C) 2026 Garland Glessner <gglessner@gmail.com>
 * License: GPL-3.0 (see LICENSE)
 */

import { useEffect, useRef, useCallback } from 'react';
import './Terminal.css';

export default function Terminal({ 
  screen, 
  cursorPos, 
  onKeyPress, 
  onCharInput 
}) {
  const terminalRef = useRef(null);

  // Convert position to row/col
  const posToRowCol = (pos) => ({
    row: Math.floor(pos / 80),
    col: pos % 80,
  });

  const cursorRowCol = posToRowCol(cursorPos);

  // Handle keyboard input
  const handleKeyDown = useCallback((e) => {
    // Function keys
    if (e.key.startsWith('F') && !e.ctrlKey && !e.altKey) {
      const num = parseInt(e.key.slice(1));
      if (num >= 1 && num <= 12) {
        e.preventDefault();
        if (e.shiftKey) {
          onKeyPress?.(`PF${num + 12}`);
        } else {
          onKeyPress?.(`PF${num}`);
        }
        return;
      }
    }

    // Enter
    if (e.key === 'Enter') {
      e.preventDefault();
      onKeyPress?.('ENTER');
      return;
    }

    // Tab - move to next field
    if (e.key === 'Tab') {
      e.preventDefault();
      onKeyPress?.(e.shiftKey ? 'BACKTAB' : 'TAB');
      return;
    }

    // Escape - Clear
    if (e.key === 'Escape') {
      e.preventDefault();
      onKeyPress?.('CLEAR');
      return;
    }

    // Arrow keys
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onKeyPress?.('UP');
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      onKeyPress?.('DOWN');
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onKeyPress?.('LEFT');
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onKeyPress?.('RIGHT');
      return;
    }

    // Backspace
    if (e.key === 'Backspace') {
      e.preventDefault();
      onKeyPress?.('BACKSPACE');
      return;
    }

    // Delete
    if (e.key === 'Delete') {
      e.preventDefault();
      onKeyPress?.('DELETE');
      return;
    }

    // Home - beginning of field
    if (e.key === 'Home') {
      e.preventDefault();
      onKeyPress?.('HOME');
      return;
    }

    // PA keys via Ctrl+1,2,3
    if (e.ctrlKey && ['1', '2', '3'].includes(e.key)) {
      e.preventDefault();
      onKeyPress?.(`PA${e.key}`);
      return;
    }

    // Regular printable character
    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      onCharInput?.(e.key);
    }
  }, [onKeyPress, onCharInput]);

  // Focus management - always keep terminal focused
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.focus();
    }
  }, []);

  // Focus on mouse enter
  const handleMouseEnter = useCallback(() => {
    if (terminalRef.current) {
      terminalRef.current.focus();
    }
  }, []);

  // Re-focus after blur (allows button clicks to complete first)
  const handleBlur = useCallback(() => {
    // Small delay to allow button click events to fire
    setTimeout(() => {
      if (terminalRef.current) {
        terminalRef.current.focus();
      }
    }, 10);
  }, []);

  const rows = screen?.getRows() || [];

  return (
    <div 
      ref={terminalRef}
      className="terminal"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={handleMouseEnter}
      onBlur={handleBlur}
    >
      <div className="terminal-screen">
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} className="terminal-row">
            {row.map((cell, colIndex) => {
              const isCursor = rowIndex === cursorRowCol.row && colIndex === cursorRowCol.col;
              
              let className = 'terminal-cell';
              if (isCursor) className += ' cursor';
              if (cell.isFieldStart) className += ' field-start';
              if (cell.isProtected) className += ' protected';
              if (cell.isHidden) className += ' hidden';
              if (cell.highlight === 'reverse') className += ' reverse';
              if (cell.highlight === 'underscore') className += ' underscore';
              if (cell.highlight === 'blink') className += ' blink';
              
              // Handle colors - reverse swaps foreground/background
              let fgColor = cell.isHidden ? 'transparent' : `var(--color-${cell.foreground})`;
              let bgColor = cell.background !== 'default' ? `var(--color-${cell.background})` : undefined;
              
              // Reverse video swaps foreground and background
              if (cell.highlight === 'reverse' && !cell.isHidden) {
                bgColor = `var(--color-${cell.foreground})`;
                fgColor = 'var(--terminal-bg)';
              }
              
              // Cursor uses cell's foreground color for background
              if (isCursor && !cell.isHidden) {
                bgColor = `var(--color-${cell.foreground})`;
                fgColor = 'var(--terminal-bg)';
              }
              
              const style = {
                color: fgColor,
                backgroundColor: bgColor,
              };

              return (
                <span 
                  key={colIndex} 
                  className={className}
                  style={style}
                >
                  {cell.isFieldStart ? ' ' : (cell.isHidden ? ' ' : cell.char)}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
