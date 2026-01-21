/**
 * KeyboardBar Component
 * Provides clickable buttons for all 3270 AID keys
 */

import './KeyboardBar.css';

export default function KeyboardBar({ onKeyPress, disabled }) {
  const handleClick = (key) => {
    if (!disabled) {
      onKeyPress?.(key);
    }
  };

  return (
    <div className="keyboard-bar">
      {/* Row 1: PF1-12 */}
      <div className="key-row">
        <span className="row-label">PF1-12:</span>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => (
          <button 
            key={`pf${n}`}
            className="key-button pf-key"
            onClick={() => handleClick(`PF${n}`)}
            disabled={disabled}
            title={`F${n}`}
          >
            PF{n}
          </button>
        ))}
      </div>

      {/* Row 2: PF13-24 */}
      <div className="key-row">
        <span className="row-label">PF13-24:</span>
        {[13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map(n => (
          <button 
            key={`pf${n}`}
            className="key-button pf-key"
            onClick={() => handleClick(`PF${n}`)}
            disabled={disabled}
            title={`Shift+F${n - 12}`}
          >
            PF{n}
          </button>
        ))}
      </div>

      {/* Row 3: PA keys, ENTER, CLEAR, and other controls */}
      <div className="key-row">
        <span className="row-label">Control:</span>
        <button 
          className="key-button pa-key"
          onClick={() => handleClick('PA1')}
          disabled={disabled}
          title="Ctrl+1"
        >
          PA1
        </button>
        <button 
          className="key-button pa-key"
          onClick={() => handleClick('PA2')}
          disabled={disabled}
          title="Ctrl+2"
        >
          PA2
        </button>
        <button 
          className="key-button pa-key"
          onClick={() => handleClick('PA3')}
          disabled={disabled}
          title="Ctrl+3"
        >
          PA3
        </button>
        
        <div className="key-spacer" />
        
        <button 
          className="key-button action-key enter"
          onClick={() => handleClick('ENTER')}
          disabled={disabled}
          title="Enter"
        >
          ENTER
        </button>
        <button 
          className="key-button action-key clear"
          onClick={() => handleClick('CLEAR')}
          disabled={disabled}
          title="Escape"
        >
          CLEAR
        </button>
        
        <div className="key-spacer" />
        
        <button 
          className="key-button nav-key"
          onClick={() => handleClick('TAB')}
          disabled={disabled}
          title="Tab"
        >
          TAB
        </button>
        <button 
          className="key-button nav-key"
          onClick={() => handleClick('BACKTAB')}
          disabled={disabled}
          title="Shift+Tab"
        >
          BTAB
        </button>
        <button 
          className="key-button nav-key"
          onClick={() => handleClick('HOME')}
          disabled={disabled}
          title="Home"
        >
          HOME
        </button>
        
        <div className="key-spacer" />
        
        <button 
          className="key-button special-key"
          onClick={() => handleClick('RESET')}
          disabled={disabled}
          title="Reset"
        >
          RESET
        </button>
        <button 
          className="key-button special-key"
          onClick={() => handleClick('ATTN')}
          disabled={disabled}
          title="Attention"
        >
          ATTN
        </button>
        <button 
          className="key-button special-key"
          onClick={() => handleClick('SYSREQ')}
          disabled={disabled}
          title="System Request"
        >
          SYSRQ
        </button>
      </div>
    </div>
  );
}
