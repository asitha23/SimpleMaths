import React from 'react';
import {
  Flame,
  Lock,
  ShieldCheck,
  Star,
  Volume2,
  VolumeX,
  MessageCircle,
  MessageCircleOff,
} from 'lucide-react';
import {
  AppSettings,
  ChildProfile,
  OPERATION_META,
  OPERATION_ORDER,
} from '../types/math';
import { getNextUnlockProgress } from '../engine/mathEngine';

interface ProgressHeaderProps {
  profile: ChildProfile;
  settings: AppSettings;
  onToggleSound: () => void;
  onToggleTts: () => void;
  onOpenProfiles: () => void;
  onOpenParent: () => void;
}

export const ProgressHeader: React.FC<ProgressHeaderProps> = ({
  profile,
  settings,
  onToggleSound,
  onToggleTts,
  onOpenProfiles,
  onOpenParent,
}) => {
  const progress = getNextUnlockProgress(profile, settings.unlockThreshold);

  return (
    <header className="top-header">
      <div className="header-row">
        <button
          type="button"
          className="profile-chip"
          onClick={onOpenProfiles}
          title="Switch Child Profile"
        >
          <span className="profile-avatar">{profile.avatar}</span>
          <span className="profile-name">{profile.name}</span>
        </button>

        <div className="stats-pills">
          <div className="stat-pill stat-stars" title="Total Stars">
            <Star size={18} fill="#facc15" color="#ca8a04" />
            <span>{profile.stars}</span>
          </div>
          <div className="stat-pill stat-streak" title="Current Streak">
            <Flame size={18} fill="#fb923c" color="#ea580c" />
            <span>{profile.streak}</span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            title={settings.soundEnabled ? 'Mute Sounds' : 'Enable Sounds'}
            aria-label="Toggle Sound Effects"
          >
            {settings.soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTts}
            title={settings.ttsEnabled ? 'Turn Off Voice' : 'Turn On Voice'}
            aria-label="Toggle Spoken Voice"
          >
            {settings.ttsEnabled ? (
              <MessageCircle size={20} />
            ) : (
              <MessageCircleOff size={20} />
            )}
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-parent"
            onClick={onOpenParent}
            title="Parent Dashboard"
            aria-label="Parent Dashboard"
          >
            <ShieldCheck size={20} />
          </button>
        </div>
      </div>

      {/* Operation Unlock Track */}
      <div className="unlock-bar-wrap">
        <div className="op-badges">
          {OPERATION_ORDER.map((op) => {
            const unlocked = profile.stats[op].unlocked;
            const meta = OPERATION_META[op];
            return (
              <span
                key={op}
                className={`op-badge ${unlocked ? 'unlocked' : 'locked'}`}
                style={
                  unlocked
                    ? { backgroundColor: meta.bgSoft, color: meta.color, borderColor: meta.color }
                    : undefined
                }
              >
                {unlocked ? meta.symbol : <Lock size={12} />}
              </span>
            );
          })}
        </div>

        <div className="unlock-progress-info">
          {progress.nextOp ? (
            <>
              <div className="unlock-progress-text">
                <span>
                  {OPERATION_META[progress.currentOp].label}:{' '}
                  <strong>
                    {progress.currentCount}/{progress.targetCount}
                  </strong>
                </span>
                <span className="unlock-next-hint">
                  Next: {OPERATION_META[progress.nextOp].label}{' '}
                  {OPERATION_META[progress.nextOp].symbol}
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </>
          ) : (
            <div className="unlock-progress-text">
              <span>🎉 All 4 Math Worlds Unlocked!</span>
              <strong>Master Explorer</strong>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
