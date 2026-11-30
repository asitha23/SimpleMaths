import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Palette, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import {
  MathQuestion,
  OPERATION_META,
  VISUAL_THEMES,
  VisualThemeId,
} from '../types/math';
import { Numpad } from './Numpad';
import { audioEngine } from '../engine/audioEngine';

// Lazy-load Three.js 3D scene so it doesn't block initial app cold launch on mobile
const CrystalScene = lazy(() => import('../three/CrystalScene'));

interface QuizScreenProps {
  question: MathQuestion;
  visualThemeIndex: number;
  onComplete: (wasFirstTryCorrect: boolean) => void;
}

type FeedbackState = 'idle' | 'correct' | 'explaining';

const CHEER_MESSAGES = [
  'Awesome! 🌟',
  'Super Smart! ✨',
  'Way to Go! 🎉',
  'Brilliant! 💎',
  'Math Star! 🚀',
];

export const QuizScreen: React.FC<QuizScreenProps> = ({
  question,
  visualThemeIndex,
  onComplete,
}) => {
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>('idle');
  const [hadWrongAttempt, setHadWrongAttempt] = useState(false);
  const [cheer, setCheer] = useState('');
  const [replayKey, setReplayKey] = useState(0);
  const [themeOffset, setThemeOffset] = useState(0);
  const [shake, setShake] = useState(false);
  const completeTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const meta = OPERATION_META[question.operation];
  const activeThemeId: VisualThemeId =
    VISUAL_THEMES[(visualThemeIndex + themeOffset) % VISUAL_THEMES.length].id;

  // Reset local state & clear pending timers whenever a new question arrives or unmounts
  useEffect(() => {
    setInput('');
    setFeedback('idle');
    setHadWrongAttempt(false);
    setThemeOffset(0);
    setReplayKey(0);
    setShake(false);
    return () => {
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
        completeTimerRef.current = null;
      }
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = null;
      }
    };
  }, [question.id]);

  const handleDigit = useCallback(
    (d: string) => {
      if (feedback === 'correct') return;
      audioEngine.playTap();
      setInput((prev) => (prev.length < 4 ? prev + d : prev));
    },
    [feedback]
  );

  const handleBackspace = useCallback(() => {
    if (feedback === 'correct') return;
    audioEngine.playTap();
    setInput((prev) => prev.slice(0, -1));
  }, [feedback]);

  const handleSubmit = useCallback(() => {
    if (feedback === 'correct' || input.length === 0) return;
    const numericAnswer = parseInt(input, 10);

    if (numericAnswer === question.answer) {
      audioEngine.playCorrect();
      audioEngine.speakEquation(question, true);
      setCheer(
        hadWrongAttempt
          ? 'You got it! 💪'
          : CHEER_MESSAGES[Math.floor(Math.random() * CHEER_MESSAGES.length)]
      );
      setFeedback('correct');

      const firstTry = !hadWrongAttempt;
      completeTimerRef.current = window.setTimeout(() => {
        completeTimerRef.current = null;
        onComplete(firstTry);
      }, 1150);
    } else {
      // Wrong answer -> immediately trigger 3D visual explanation!
      audioEngine.playWrong();
      setHadWrongAttempt(true);
      setInput('');
      setShake(true);
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      shakeTimerRef.current = window.setTimeout(() => {
        shakeTimerRef.current = null;
        setShake(false);
      }, 420);

      if (feedback === 'explaining') {
        setReplayKey((k) => k + 1);
      } else {
        setFeedback('explaining');
      }
    }
  }, [feedback, input, question, hadWrongAttempt, onComplete]);

  const handleStepCount = useCallback((step: number) => {
    audioEngine.playCountPop(step);
  }, []);

  const handleAnimationComplete = useCallback(() => {
    audioEngine.speakEquation(question, true);
  }, [question]);

  const handleReplay = useCallback(() => {
    audioEngine.playTap();
    setReplayKey((k) => k + 1);
  }, []);

  const handleCycleTheme = useCallback(() => {
    audioEngine.playTap();
    setThemeOffset((o) => (o + 1) % VISUAL_THEMES.length);
    setReplayKey((k) => k + 1);
  }, []);

  return (
    <main className="quiz-layout">
      {/* Left / Top Stage: Equation + 3D Visual Explanation */}
      <section className="stage-panel">
        <div
          className={`equation-card ${shake ? 'shake' : ''} ${
            feedback === 'correct' ? 'card-correct' : ''
          }`}
        >
          <div className="equation-top-row">
            <span
              className="op-pill"
              style={{ backgroundColor: meta.bgSoft, color: meta.color }}
            >
              {meta.badge} {meta.label} · Tier {question.tier}
              {question.isReview ? ' · Review' : ''}
            </span>
            <button
              type="button"
              className="speak-btn"
              onClick={() => audioEngine.speakEquation(question, false)}
              title="Read question aloud"
              aria-label="Read question aloud"
            >
              <Volume2 size={18} />
            </button>
          </div>

          <div className="equation-display">
            <span className="eq-num">{question.a}</span>
            <span className="eq-op" style={{ color: meta.color }}>
              {meta.symbol}
            </span>
            <span className="eq-num">{question.b}</span>
            <span className="eq-eq">=</span>
            <span
              className={`eq-answer-box ${
                feedback === 'correct'
                  ? 'answered-correct'
                  : input.length > 0
                  ? 'has-input'
                  : ''
              }`}
            >
              {feedback === 'correct' ? question.answer : input || '?'}
            </span>
          </div>

          {feedback === 'correct' && (
            <div className="cheer-banner">
              <Sparkles size={20} /> {cheer}{' '}
              <span className="star-gain">
                +{hadWrongAttempt ? 3 : 10} ⭐
              </span>
            </div>
          )}

          {feedback === 'explaining' && (
            <div className="explain-prompt">
              Let&apos;s see it in 3D! Watch and then type the answer below 👇
            </div>
          )}
        </div>

        {/* 3D Visual Stage (shown immediately on wrong answer!) */}
        {feedback === 'explaining' && (
          <div className="three-card">
            <Suspense
              fallback={
                <div className="crystal-stage-wrap">
                  <div className="crystal-caption">✨ Loading 3D crystals...</div>
                </div>
              }
            >
              <CrystalScene
                question={question}
                themeId={activeThemeId}
                replayKey={replayKey}
                onStepCount={handleStepCount}
                onAnimationComplete={handleAnimationComplete}
              />
            </Suspense>
            <div className="three-controls">
              <button
                type="button"
                className="mini-pill-btn"
                onClick={handleReplay}
              >
                <RotateCcw size={15} /> Replay
              </button>
              <button
                type="button"
                className="mini-pill-btn"
                onClick={handleCycleTheme}
              >
                <Palette size={15} /> Switch 3D Style
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Right / Bottom Stage: Kid-friendly Numpad */}
      <section className="keypad-panel">
        <Numpad
          value={input}
          disabled={feedback === 'correct'}
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onSubmit={handleSubmit}
        />
      </section>
    </main>
  );
};
