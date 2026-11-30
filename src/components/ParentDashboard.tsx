import React, { useMemo, useState } from 'react';
import { Lock, RotateCcw, Unlock, X } from 'lucide-react';
import {
  AppSettings,
  ChildProfile,
  OPERATION_META,
  OPERATION_ORDER,
  Operation,
} from '../types/math';
import { getOperationTier } from '../engine/mathEngine';

interface ParentDashboardProps {
  profile: ChildProfile;
  settings: AppSettings;
  onToggleUnlock: (op: Operation) => void;
  onSetTierOverride: (op: Operation, tier: number | null) => void;
  onChangeThreshold: (threshold: number) => void;
  onResetProfile: () => void;
  onClose: () => void;
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  profile,
  settings,
  onToggleUnlock,
  onSetTierOverride,
  onChangeThreshold,
  onResetProfile,
  onClose,
}) => {
  const gateQuestion = useMemo(() => {
    const a = 12 + Math.floor(Math.random() * 7); // 12..18
    const b = 4 + Math.floor(Math.random() * 5); // 4..8
    return { a, b, ans: a * b };
  }, []);

  const [gateInput, setGateInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [gateError, setGateError] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parseInt(gateInput.trim(), 10) === gateQuestion.ans) {
      setUnlocked(true);
      setGateError(false);
    } else {
      setGateError(true);
      setGateInput('');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card parent-card">
        <div className="modal-header">
          <h2>Parent Dashboard</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleGateSubmit} className="parent-gate">
            <p className="parent-gate-desc">
              Grown-up check: solve to open settings for{' '}
              <strong>
                {profile.avatar} {profile.name}
              </strong>
              .
            </p>
            <div className="gate-equation">
              {gateQuestion.a} × {gateQuestion.b} = ?
            </div>
            <input
              type="number"
              inputMode="numeric"
              className="text-input gate-input"
              value={gateInput}
              onChange={(e) => setGateInput(e.target.value)}
              placeholder="Enter answer"
              autoFocus
            />
            {gateError && (
              <p className="error-text">Not quite — try again!</p>
            )}
            <button type="submit" className="primary-btn">
              Unlock Dashboard
            </button>
          </form>
        ) : (
          <div className="parent-body">
            <div className="parent-summary">
              <span>
                Profile: <strong>{profile.avatar} {profile.name}</strong>
              </span>
              <span>⭐ {profile.stars} stars</span>
              <span>🔥 Best Streak: {profile.bestStreak}</span>
              <span>🔁 Review Queue: {profile.reviewQueue.length}</span>
            </div>

            <div className="parent-section">
              <h3>Operations & Difficulty</h3>
              <div className="op-table">
                {OPERATION_ORDER.map((op) => {
                  const stat = profile.stats[op];
                  const meta = OPERATION_META[op];
                  const accuracy =
                    stat.totalAttempts > 0
                      ? Math.round((stat.correctFirstTry / stat.totalAttempts) * 100)
                      : 0;
                  const activeTier = getOperationTier(profile, op);

                  return (
                    <div key={op} className="op-row">
                      <div className="op-row-left">
                        <span
                          className="op-dot"
                          style={{ backgroundColor: meta.color }}
                        >
                          {meta.symbol}
                        </span>
                        <div>
                          <strong>{meta.label}</strong>
                          <div className="op-meta-sub">
                            {stat.correctFirstTry} first-try · {accuracy}% accuracy
                          </div>
                        </div>
                      </div>

                      <div className="op-row-controls">
                        <select
                          className="tier-select"
                          value={stat.tierOverride ?? 'auto'}
                          onChange={(e) => {
                            const v = e.target.value;
                            onSetTierOverride(op, v === 'auto' ? null : Number(v));
                          }}
                          aria-label={`${meta.label} difficulty tier`}
                        >
                          <option value="auto">Auto (T{activeTier})</option>
                          <option value="1">Tier 1 (Easy)</option>
                          <option value="2">Tier 2 (Medium)</option>
                          <option value="3">Tier 3 (Hard)</option>
                          <option value="4">Tier 4 (Large #s)</option>
                        </select>

                        <button
                          type="button"
                          className={`unlock-toggle ${stat.unlocked ? 'is-unlocked' : ''}`}
                          disabled={op === 'add'}
                          onClick={() => onToggleUnlock(op)}
                          title={
                            op === 'add'
                              ? 'Addition is always unlocked'
                              : stat.unlocked
                              ? 'Lock operation'
                              : 'Unlock operation now'
                          }
                        >
                          {stat.unlocked ? <Unlock size={16} /> : <Lock size={16} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="parent-section">
              <label className="threshold-row">
                <span>Answers needed to unlock next operation:</span>
                <input
                  type="number"
                  min={5}
                  max={500}
                  step={5}
                  className="text-input threshold-input"
                  value={settings.unlockThreshold}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n) && n >= 1 && n <= 500) {
                      onChangeThreshold(n);
                    }
                  }}
                />
              </label>
            </div>

            <div className="parent-footer">
              {!confirmReset ? (
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw size={16} /> Reset Progress
                </button>
              ) : (
                <div className="confirm-reset-row">
                  <span>Reset all progress for {profile.name}?</span>
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={() => {
                      onResetProfile();
                      setConfirmReset(false);
                    }}
                  >
                    Yes, Reset
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => setConfirmReset(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
