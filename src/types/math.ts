export type Operation = 'add' | 'sub' | 'mul' | 'div';

export const OPERATION_ORDER: Operation[] = ['add', 'sub', 'mul', 'div'];

export const OPERATION_META: Record<
  Operation,
  {
    symbol: string;
    label: string;
    spoken: string;
    color: string;
    bgSoft: string;
    badge: string;
  }
> = {
  add: {
    symbol: '+',
    label: 'Addition',
    spoken: 'plus',
    color: '#ef4444',
    bgSoft: '#fee2e2',
    badge: '✨',
  },
  sub: {
    symbol: '−',
    label: 'Subtraction',
    spoken: 'minus',
    color: '#3b82f6',
    bgSoft: '#dbeafe',
    badge: '🌊',
  },
  mul: {
    symbol: '×',
    label: 'Multiplication',
    spoken: 'times',
    color: '#a855f7',
    bgSoft: '#f3e8ff',
    badge: '🚀',
  },
  div: {
    symbol: '÷',
    label: 'Division',
    spoken: 'divided by',
    color: '#10b981',
    bgSoft: '#d1fae5',
    badge: '🏆',
  },
};

export const DEFAULT_UNLOCK_THRESHOLD = 150;

export type VisualThemeId =
  | 'glass_crystals'
  | 'jelly_cubes'
  | 'candy_orbs'
  | 'starry_gems'
  | 'pastel_balloons';

export const VISUAL_THEMES: { id: VisualThemeId; name: string }[] = [
  { id: 'glass_crystals', name: 'Glass Crystals' },
  { id: 'jelly_cubes', name: 'Glowing Jelly Cubes' },
  { id: 'candy_orbs', name: 'Rainbow Candy Orbs' },
  { id: 'starry_gems', name: 'Starry Magic Gems' },
  { id: 'pastel_balloons', name: 'Floating Pastel Orbs' },
];

export interface MathQuestion {
  id: string;
  a: number;
  b: number;
  operation: Operation;
  answer: number;
  tier: number; // 1..4
  isReview: boolean;
}

export interface OperationStats {
  correctFirstTry: number;
  totalCorrect: number;
  totalAttempts: number;
  tierOverride: number | null; // Optional parent override (1..4)
  unlocked: boolean;
}

export interface ChildProfile {
  id: string;
  name: string;
  avatar: string;
  stars: number;
  streak: number;
  bestStreak: number;
  stats: Record<Operation, OperationStats>;
  reviewQueue: MathQuestion[];
  questionsSinceReview: number;
  visualThemeIndex: number;
  createdAt: number;
}

export interface AppSettings {
  soundEnabled: boolean;
  ttsEnabled: boolean;
  unlockThreshold: number;
}

export interface AppState {
  profiles: ChildProfile[];
  activeProfileId: string;
  settings: AppSettings;
}

export const AVATAR_OPTIONS = ['🦊', '🐼', '🦁', '🐰', '🦄', '🐸', '🦉', '🦖'];
