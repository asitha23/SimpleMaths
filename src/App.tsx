import React, { useCallback, useEffect, useState } from 'react';
import { AppState, MathQuestion, Operation } from './types/math';
import {
  createProfile,
  getActiveProfile,
  loadAppState,
  recordQuestionResult,
  resetProfileProgress,
  saveAppState,
  updateAppSettings,
} from './engine/profileStore';
import { getNextQuestion } from './engine/mathEngine';
import { audioEngine } from './engine/audioEngine';
import { ProgressHeader } from './components/ProgressHeader';
import { QuizScreen } from './components/QuizScreen';
import { UnlockCelebration } from './components/UnlockCelebration';
import { ProfileSwitcher } from './components/ProfileSwitcher';
import { ParentDashboard } from './components/ParentDashboard';
import { SplashScreen } from './components/SplashScreen';

export const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);
  const [state, setState] = useState<AppState>(() => loadAppState());
  const activeProfile = getActiveProfile(state);

  const [currentTurn, setCurrentTurn] = useState<{
    question: MathQuestion;
    usedReviewIndex: number | null;
  }>(() => getNextQuestion(activeProfile, null));

  const [newlyUnlockedOp, setNewlyUnlockedOp] = useState<Operation | null>(null);
  const [showProfiles, setShowProfiles] = useState(false);
  const [showParent, setShowParent] = useState(false);

  // Sync audio engine settings & persist state
  useEffect(() => {
    audioEngine.soundEnabled = state.settings.soundEnabled;
    audioEngine.ttsEnabled = state.settings.ttsEnabled;
    saveAppState(state);
  }, [state]);

  // Refresh question when switching profiles
  const handleSelectProfile = (id: string) => {
    audioEngine.stopSpeech();
    setState((prev) => {
      const next = { ...prev, activeProfileId: id };
      const prof = getActiveProfile(next);
      setCurrentTurn(getNextQuestion(prof, null));
      return next;
    });
  };

  const handleCreateProfile = (name: string, avatar: string) => {
    const newProf = createProfile(name, avatar);
    setState((prev) => {
      const next: AppState = {
        ...prev,
        profiles: [...prev.profiles, newProf],
        activeProfileId: newProf.id,
      };
      setCurrentTurn(getNextQuestion(newProf, null));
      return next;
    });
  };

  const handleQuestionComplete = useCallback(
    (wasFirstTryCorrect: boolean) => {
      setState((prev) => {
        const { nextState, newlyUnlocked } = recordQuestionResult(
          prev,
          currentTurn.question,
          wasFirstTryCorrect,
          currentTurn.usedReviewIndex
        );
        const updatedProfile = getActiveProfile(nextState);
        setCurrentTurn(getNextQuestion(updatedProfile, currentTurn.question));

        if (newlyUnlocked) {
          audioEngine.playUnlockFanfare();
          setNewlyUnlockedOp(newlyUnlocked);
        }

        return nextState;
      });
    },
    [currentTurn]
  );

  const handleToggleUnlock = (op: Operation) => {
    if (op === 'add') return;
    setState((prev) => {
      const next: AppState = {
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === prev.activeProfileId
            ? {
                ...p,
                stats: {
                  ...p.stats,
                  [op]: { ...p.stats[op], unlocked: !p.stats[op].unlocked },
                },
              }
            : p
        ),
      };
      const prof = getActiveProfile(next);
      setCurrentTurn(getNextQuestion(prof, null));
      return next;
    });
  };

  const handleSetTierOverride = (op: Operation, tier: number | null) => {
    setState((prev) => {
      const next: AppState = {
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === prev.activeProfileId
            ? {
                ...p,
                stats: {
                  ...p.stats,
                  [op]: { ...p.stats[op], tierOverride: tier },
                },
              }
            : p
        ),
      };
      const prof = getActiveProfile(next);
      setCurrentTurn(getNextQuestion(prof, null));
      return next;
    });
  };

  const handleResetProfile = () => {
    setState((prev) => {
      const next = resetProfileProgress(prev, prev.activeProfileId);
      const prof = getActiveProfile(next);
      setCurrentTurn(getNextQuestion(prof, null));
      return next;
    });
  };

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <div className="app-shell">
      {showSplash && <SplashScreen onFinish={handleSplashFinish} durationMs={2500} />}
      <ProgressHeader
        profile={activeProfile}
        settings={state.settings}
        onToggleSound={() =>
          setState((s) =>
            updateAppSettings(s, { soundEnabled: !s.settings.soundEnabled })
          )
        }
        onToggleTts={() => {
          audioEngine.stopSpeech();
          setState((s) =>
            updateAppSettings(s, { ttsEnabled: !s.settings.ttsEnabled })
          );
        }}
        onOpenProfiles={() => setShowProfiles(true)}
        onOpenParent={() => setShowParent(true)}
      />

      <QuizScreen
        question={currentTurn.question}
        visualThemeIndex={activeProfile.visualThemeIndex}
        onComplete={handleQuestionComplete}
      />

      {newlyUnlockedOp && (
        <UnlockCelebration
          operation={newlyUnlockedOp}
          onContinue={() => setNewlyUnlockedOp(null)}
        />
      )}

      {showProfiles && (
        <ProfileSwitcher
          profiles={state.profiles}
          activeProfileId={state.activeProfileId}
          onSelect={handleSelectProfile}
          onCreate={handleCreateProfile}
          onClose={() => setShowProfiles(false)}
        />
      )}

      {showParent && (
        <ParentDashboard
          profile={activeProfile}
          settings={state.settings}
          onToggleUnlock={handleToggleUnlock}
          onSetTierOverride={handleSetTierOverride}
          onChangeThreshold={(unlockThreshold) =>
            setState((s) => updateAppSettings(s, { unlockThreshold }))
          }
          onResetProfile={handleResetProfile}
          onClose={() => setShowParent(false)}
        />
      )}
    </div>
  );
};

export default App;
