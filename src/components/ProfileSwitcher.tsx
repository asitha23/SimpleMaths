import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { AVATAR_OPTIONS, ChildProfile } from '../types/math';

interface ProfileSwitcherProps {
  profiles: ChildProfile[];
  activeProfileId: string;
  onSelect: (id: string) => void;
  onCreate: (name: string, avatar: string) => void;
  onClose: () => void;
}

export const ProfileSwitcher: React.FC<ProfileSwitcherProps> = ({
  profiles,
  activeProfileId,
  onSelect,
  onCreate,
  onClose,
}) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_OPTIONS[1]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), avatar);
    setName('');
    setCreating(false);
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h2>Who is Playing?</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {!creating ? (
          <>
            <div className="profile-list">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`profile-row ${p.id === activeProfileId ? 'active' : ''}`}
                  onClick={() => {
                    onSelect(p.id);
                    onClose();
                  }}
                >
                  <span className="profile-row-avatar">{p.avatar}</span>
                  <div className="profile-row-info">
                    <strong>{p.name}</strong>
                    <span>⭐ {p.stars} stars · 🔥 Best {p.bestStreak}</span>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="secondary-btn add-profile-btn"
              onClick={() => setCreating(true)}
            >
              <Plus size={18} /> Add Sibling Profile
            </button>
          </>
        ) : (
          <form onSubmit={handleCreate} className="create-profile-form">
            <label className="field-label">
              Child&apos;s Name
              <input
                type="text"
                className="text-input"
                placeholder="e.g. Maya"
                value={name}
                maxLength={18}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </label>

            <div className="field-label">
              Pick an Avatar
              <div className="avatar-picker">
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    className={`avatar-opt ${avatar === av ? 'selected' : ''}`}
                    onClick={() => setAvatar(av)}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setCreating(false)}
              >
                Back
              </button>
              <button
                type="submit"
                className="primary-btn"
                disabled={!name.trim()}
              >
                Create Profile
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
