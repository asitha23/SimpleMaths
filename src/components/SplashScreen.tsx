import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onFinish: () => void;
  durationMs?: number;
}

const CRYSTAL_OPS = [
  { symbol: '+', bg: 'linear-gradient(145deg, #fb7185, #ef4444)', delay: '0s' },
  { symbol: '−', bg: 'linear-gradient(145deg, #60a5fa, #2563eb)', delay: '0.14s' },
  { symbol: '×', bg: 'linear-gradient(145deg, #c084fc, #9333ea)', delay: '0.28s' },
  { symbol: '÷', bg: 'linear-gradient(145deg, #34d399, #059669)', delay: '0.42s' },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  durationMs = 2500,
}) => {
  const [phase, setPhase] = useState<'loading' | 'ready' | 'exiting'>('loading');

  useEffect(() => {
    const readyTimer = window.setTimeout(() => {
      setPhase('ready');
    }, Math.max(800, durationMs - 750));

    const exitTimer = window.setTimeout(() => {
      setPhase('exiting');
    }, durationMs);

    const doneTimer = window.setTimeout(() => {
      onFinish();
    }, durationMs + 420);

    return () => {
      window.clearTimeout(readyTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, onFinish]);

  const handleSkip = () => {
    if (phase === 'exiting') return;
    setPhase('exiting');
    window.setTimeout(onFinish, 320);
  };

  return (
    <div
      className={`splash-overlay ${phase === 'exiting' ? 'splash-exiting' : ''}`}
      onClick={handleSkip}
      role="status"
      aria-label="Loading SimpleMaths"
    >
      {/* Floating dreamy sky bubbles */}
      <div className="splash-bg-orb splash-orb-1" aria-hidden="true" />
      <div className="splash-bg-orb splash-orb-2" aria-hidden="true" />
      <div className="splash-bg-orb splash-orb-3" aria-hidden="true" />

      <div className="splash-stage">
        {/* Hero 3D App Icon + Magic Halo + Twinkling Stars */}
        <div className="splash-icon-wrap">
          <div className="splash-halo" aria-hidden="true" />

          <span className="splash-star splash-star-1" aria-hidden="true">✦</span>
          <span className="splash-star splash-star-2" aria-hidden="true">✦</span>
          <span className="splash-star splash-star-3" aria-hidden="true">★</span>
          <span className="splash-star splash-star-4" aria-hidden="true">✦</span>

          <span className="splash-bead splash-bead-red" aria-hidden="true" />
          <span className="splash-bead splash-bead-blue" aria-hidden="true" />
          <span className="splash-bead splash-bead-purple" aria-hidden="true" />
          <span className="splash-bead splash-bead-green" aria-hidden="true" />

          <div className="splash-icon-card">
            <img
              src="./app-icon.png"
              alt="SimpleMaths"
              className="splash-icon-img"
              draggable={false}
            />
            <div className="splash-icon-sheen" aria-hidden="true" />
          </div>
        </div>

        {/* Playful Title */}
        <div className="splash-title-block">
          <h1 className="splash-title">
            <span className="splash-word-simple">Simple</span>
            <span className="splash-word-maths">Maths</span>
          </h1>
          <p className="splash-subtitle">
            {phase === 'loading'
              ? 'Polishing magic crystals...'
              : 'Ready for 3D math magic! ✨'}
          </p>
        </div>

        {/* Bouncing 4-Operation Crystal Pills */}
        <div className="splash-ops-row" aria-hidden="true">
          {CRYSTAL_OPS.map((op) => (
            <span
              key={op.symbol}
              className="splash-op-pill"
              style={{ background: op.bg, animationDelay: op.delay }}
            >
              {op.symbol}
            </span>
          ))}
        </div>

        {/* Glossy Rainbow Progress Bar */}
        <div className="splash-progress-track" aria-hidden="true">
          <div
            className="splash-progress-fill"
            style={{ animationDuration: `${durationMs}ms` }}
          />
        </div>
      </div>
    </div>
  );
};
