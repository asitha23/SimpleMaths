import {
  AVATAR_OPTIONS,
  AppSettings,
  AppState,
  ChildProfile,
  DEFAULT_UNLOCK_THRESHOLD,
  MathQuestion,
  OPERATION_ORDER,
  Operation,
  OperationStats,
} from '../types/math';

const STORAGE_KEY = 'simplemaths_state_v1';

function createInitialStats(): Record<Operation, OperationStats> {
  return {
    add: {
      correctFirstTry: 0,
      totalCorrect: 0,
      totalAttempts: 0,
      tierOverride: null,
      unlocked: true,
    },
    sub: {
      correctFirstTry: 0,
      totalCorrect: 0,
      totalAttempts: 0,
      tierOverride: null,
      unlocked: false,
    },
    mul: {
      correctFirstTry: 0,
      totalCorrect: 0,
      totalAttempts: 0,
      tierOverride: null,
      unlocked: false,
    },
    div: {
      correctFirstTry: 0,
      totalCorrect: 0,
      totalAttempts: 0,
      tierOverride: null,
      unlocked: false,
    },
  };
}

export function createProfile(name: string, avatar?: string): ChildProfile {
  return {
    id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Explorer',
    avatar: avatar || AVATAR_OPTIONS[0],
    stars: 0,
    streak: 0,
    bestStreak: 0,
    stats: createInitialStats(),
    reviewQueue: [],
    questionsSinceReview: 0,
    visualThemeIndex: 0,
    createdAt: Date.now(),
  };
}

export function createDefaultState(): AppState {
  const firstProfile = createProfile('Explorer', '🦊');
  return {
    profiles: [firstProfile],
    activeProfileId: firstProfile.id,
    settings: {
      soundEnabled: true,
      ttsEnabled: true,
      unlockThreshold: DEFAULT_UNLOCK_THRESHOLD,
    },
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed.profiles || parsed.profiles.length === 0) {
      return createDefaultState();
    }
    return {
      profiles: parsed.profiles,
      activeProfileId:
        parsed.profiles.find((p) => p.id === parsed.activeProfileId)?.id ??
        parsed.profiles[0].id,
      settings: {
        soundEnabled: parsed.settings?.soundEnabled ?? true,
        ttsEnabled: parsed.settings?.ttsEnabled ?? true,
        unlockThreshold:
          parsed.settings?.unlockThreshold ?? DEFAULT_UNLOCK_THRESHOLD,
      },
    };
  } catch {
    return createDefaultState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in restricted webviews
  }
}

export function getActiveProfile(state: AppState): ChildProfile {
  return (
    state.profiles.find((p) => p.id === state.activeProfileId) ??
    state.profiles[0]
  );
}

/**
 * Applies a completed question outcome to the active profile and checks
 * whether a new operation was just unlocked!
 */
export function recordQuestionResult(
  state: AppState,
  question: MathQuestion,
  wasFirstTryCorrect: boolean,
  usedReviewIndex: number | null
): { nextState: AppState; newlyUnlocked: Operation | null } {
  let newlyUnlocked: Operation | null = null;
  const threshold = state.settings.unlockThreshold;

  const profiles = state.profiles.map((profile) => {
    if (profile.id !== state.activeProfileId) return profile;

    const op = question.operation;
    const prevOpStat = profile.stats[op];
    const nextOpStat: OperationStats = {
      ...prevOpStat,
      totalAttempts: prevOpStat.totalAttempts + 1,
      totalCorrect: prevOpStat.totalCorrect + 1,
      correctFirstTry:
        prevOpStat.correctFirstTry + (wasFirstTryCorrect ? 1 : 0),
    };

    const nextStats: Record<Operation, OperationStats> = {
      ...profile.stats,
      [op]: nextOpStat,
    };

    // Check if the next operation should unlock!
    const opIdx = OPERATION_ORDER.indexOf(op);
    if (opIdx >= 0 && opIdx < OPERATION_ORDER.length - 1) {
      const nextOp = OPERATION_ORDER[opIdx + 1];
      if (!nextStats[nextOp].unlocked && nextOpStat.correctFirstTry >= threshold) {
        nextStats[nextOp] = { ...nextStats[nextOp], unlocked: true };
        newlyUnlocked = nextOp;
      }
    }

    // Update review queue
    let reviewQueue = [...profile.reviewQueue];
    if (usedReviewIndex !== null && wasFirstTryCorrect) {
      reviewQueue.splice(usedReviewIndex, 1);
    } else if (!wasFirstTryCorrect) {
      const alreadyQueued = reviewQueue.some(
        (q) =>
          q.operation === question.operation &&
          q.a === question.a &&
          q.b === question.b
      );
      if (!alreadyQueued) {
        reviewQueue.push({ ...question, isReview: true });
        if (reviewQueue.length > 12) {
          reviewQueue = reviewQueue.slice(-12);
        }
      }
    }

    const nextStreak = wasFirstTryCorrect ? profile.streak + 1 : 0;
    const nextStars = profile.stars + (wasFirstTryCorrect ? 10 : 3);

    return {
      ...profile,
      stars: nextStars,
      streak: nextStreak,
      bestStreak: Math.max(profile.bestStreak, nextStreak),
      stats: nextStats,
      reviewQueue,
      questionsSinceReview:
        usedReviewIndex !== null ? 0 : profile.questionsSinceReview + 1,
      visualThemeIndex: wasFirstTryCorrect
        ? profile.visualThemeIndex
        : (profile.visualThemeIndex + 1) % 5,
    };
  });

  return {
    nextState: { ...state, profiles },
    newlyUnlocked,
  };
}

export function updateAppSettings(
  state: AppState,
  patch: Partial<AppSettings>
): AppState {
  return {
    ...state,
    settings: { ...state.settings, ...patch },
  };
}

export function resetProfileProgress(
  state: AppState,
  profileId: string
): AppState {
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === profileId
        ? {
            ...p,
            stars: 0,
            streak: 0,
            bestStreak: 0,
            stats: createInitialStats(),
            reviewQueue: [],
            questionsSinceReview: 0,
          }
        : p
    ),
  };
}
