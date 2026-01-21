/**
 * StatusBar Component
 * Shows connection status, cursor position, and other info
 */

import './StatusBar.css';

export default function StatusBar({ 
  connected, 
  cursorPos, 
  tn3270e,
  lastAid,
}) {
  const row = Math.floor(cursorPos / 80) + 1;
  const col = (cursorPos % 80) + 1;

  return (
    <div className="status-bar">
      <div className="status-left">
        <span className={`status-indicator ${connected ? 'connected' : 'disconnected'}`}>
          {connected ? '● Connected' : '○ Disconnected'}
        </span>
        {tn3270e && (
          <span className="status-badge tn3270e">TN3270E</span>
        )}
      </div>
      
      <div className="status-center">
        {lastAid && (
          <span className="status-aid">Last: {lastAid}</span>
        )}
      </div>
      
      <div className="status-right">
        <span className="status-cursor">
          Row {row.toString().padStart(2, '0')} Col {col.toString().padStart(2, '0')}
        </span>
        <span className="status-model">IBM-3278-2</span>
      </div>
    </div>
  );
}
