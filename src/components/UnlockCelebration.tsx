import React from 'react';
import { Sparkles } from 'lucide-react';
import { OPERATION_META, Operation } from '../types/math';

interface UnlockCelebrationProps {
  operation: Operation;
  onContinue: () => void;
}

export const UnlockCelebration: React.FC<UnlockCelebrationProps> = ({
  operation,
  onContinue,
}) => {
  const meta = OPERATION_META[operation];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card celebration-card">
        <div className="celebration-emoji">{meta.badge}</div>
        <h2 className="celebration-title">New World Unlocked!</h2>
        <div
          className="celebration-symbol"
          style={{ backgroundColor: meta.bgSoft, color: meta.color }}
        >
          {meta.symbol}
        </div>
        <p className="celebration-desc">
          Amazing job! You unlocked <strong>{meta.label}</strong>! New{' '}
          {meta.label.toLowerCase()} questions are now mixed into your adventure.
        </p>
        <button
          type="button"
          className="primary-btn celebration-btn"
          onClick={onContinue}
        >
          <Sparkles size={20} /> Let&apos;s Play!
        </button>
      </div>
    </div>
  );
};
