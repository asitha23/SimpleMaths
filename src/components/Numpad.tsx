import React, { useEffect } from 'react';
import { Check, Delete } from 'lucide-react';

interface NumpadProps {
  value: string;
  disabled?: boolean;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export const Numpad: React.FC<NumpadProps> = React.memo(({
  value,
  disabled = false,
  onDigit,
  onBackspace,
  onSubmit,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      if (e.key >= '0' && e.key <= '9') {
        onDigit(e.key);
      } else if (e.key === 'Backspace') {
        onBackspace();
      } else if (e.key === 'Enter' && value.length > 0) {
        onSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, value, onDigit, onBackspace, onSubmit]);

  return (
    <div className="numpad-grid" role="group" aria-label="Number pad">
      {DIGITS.map((d) => (
        <button
          key={d}
          type="button"
          className="num-btn"
          disabled={disabled}
          onClick={() => onDigit(d)}
        >
          {d}
        </button>
      ))}
      <button
        type="button"
        className="num-btn num-btn-clear"
        disabled={disabled || value.length === 0}
        onClick={onBackspace}
        aria-label="Delete"
      >
        <Delete size={26} strokeWidth={2.6} />
      </button>
      <button
        type="button"
        className="num-btn"
        disabled={disabled}
        onClick={() => onDigit('0')}
      >
        0
      </button>
      <button
        type="button"
        className="num-btn num-btn-submit"
        disabled={disabled || value.length === 0}
        onClick={onSubmit}
        aria-label="Check Answer"
      >
        <Check size={30} strokeWidth={3} />
      </button>
    </div>
  );
});
