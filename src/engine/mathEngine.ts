import {
  ChildProfile,
  MathQuestion,
  OPERATION_ORDER,
  Operation,
} from '../types/math';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Computes the active difficulty tier (1..4) for a given operation.
 */
export function getOperationTier(
  profile: ChildProfile,
  op: Operation
): number {
  const stat = profile.stats[op];
  if (stat.tierOverride !== null) {
    return Math.max(1, Math.min(4, stat.tierOverride));
  }
  const c = stat.correctFirstTry;
  if (c < 30) return 1;
  if (c < 80) return 2;
  if (c < 150) return 3;
  return 4;
}

/**
 * Returns the list of currently unlocked operations in progression order.
 */
export function getUnlockedOperations(profile: ChildProfile): Operation[] {
  return OPERATION_ORDER.filter((op) => profile.stats[op].unlocked);
}

/**
 * Returns the next operation waiting to be unlocked, and how many first-try
 * correct answers are needed in the prerequisite operation.
 */
export function getNextUnlockProgress(
  profile: ChildProfile,
  unlockThreshold: number
): {
  currentOp: Operation;
  nextOp: Operation | null;
  currentCount: number;
  targetCount: number;
  percent: number;
} {
  const unlocked = getUnlockedOperations(profile);
  const newestOp = unlocked[unlocked.length - 1] ?? 'add';
  const newestIdx = OPERATION_ORDER.indexOf(newestOp);
  const nextOp =
    newestIdx < OPERATION_ORDER.length - 1
      ? OPERATION_ORDER[newestIdx + 1]
      : null;

  const currentCount = profile.stats[newestOp].correctFirstTry;
  const percent = Math.min(
    100,
    Math.round((currentCount / Math.max(1, unlockThreshold)) * 100)
  );

  return {
    currentOp: newestOp,
    nextOp,
    currentCount,
    targetCount: unlockThreshold,
    percent,
  };
}

/**
 * Picks an operation from unlocked operations, weighting toward the newest
 * unlocked operation (~55%) while keeping previous operations fresh (~45%).
 */
function pickOperation(unlocked: Operation[]): Operation {
  if (unlocked.length <= 1) return unlocked[0] ?? 'add';
  const newest = unlocked[unlocked.length - 1];
  if (Math.random() < 0.55) {
    return newest;
  }
  const earlier = unlocked.slice(0, -1);
  return earlier[randInt(0, earlier.length - 1)];
}

/**
 * Generates a single question for a specific operation and tier (1..4).
 */
export function generateQuestionFor(
  operation: Operation,
  tier: number,
  previous?: MathQuestion | null
): MathQuestion {
  let a = 1;
  let b = 1;
  let answer = 2;

  for (let attempt = 0; attempt < 12; attempt++) {
    if (operation === 'add') {
      if (tier === 1) {
        a = randInt(1, 5);
        b = randInt(1, 5);
      } else if (tier === 2) {
        a = randInt(4, 12);
        b = randInt(2, 9);
      } else if (tier === 3) {
        a = randInt(10, 32);
        b = randInt(5, 22);
      } else {
        // Tier 4: friendly larger numbers including 100s
        if (Math.random() < 0.28) {
          const hundreds = randInt(1, 2) * 100;
          a = hundreds;
          b = randInt(5, 45);
        } else {
          a = randInt(22, 68);
          b = randInt(14, 48);
        }
      }
      answer = a + b;
    } else if (operation === 'sub') {
      if (tier === 1) {
        a = randInt(3, 10);
        b = randInt(1, a - 1);
      } else if (tier === 2) {
        a = randInt(10, 20);
        b = randInt(2, a - 2);
      } else if (tier === 3) {
        a = randInt(20, 50);
        b = randInt(6, a - 5);
      } else {
        if (Math.random() < 0.25) {
          a = 100;
          b = randInt(10, 65);
        } else {
          a = randInt(40, 99);
          b = randInt(12, a - 10);
        }
      }
      answer = a - b;
    } else if (operation === 'mul') {
      if (tier === 1) {
        a = randInt(2, 5);
        b = randInt(1, 5);
      } else if (tier === 2) {
        a = randInt(2, 7);
        b = randInt(2, 6);
      } else if (tier === 3) {
        a = randInt(3, 10);
        b = randInt(3, 10);
      } else {
        a = randInt(4, 12);
        b = randInt(4, 12);
      }
      answer = a * b;
    } else {
      // Division: always clean whole-number results (no remainders)
      if (tier === 1) {
        b = randInt(2, 4);
        answer = randInt(1, 5);
      } else if (tier === 2) {
        b = randInt(2, 6);
        answer = randInt(2, 6);
      } else if (tier === 3) {
        b = randInt(2, 9);
        answer = randInt(2, 10);
      } else {
        b = randInt(3, 12);
        answer = randInt(3, 12);
      }
      a = b * answer;
    }

    const sameAsPrev =
      previous &&
      previous.operation === operation &&
      previous.a === a &&
      previous.b === b;
    if (!sameAsPrev) break;
  }

  return {
    id: makeId(),
    a,
    b,
    operation,
    answer,
    tier,
    isReview: false,
  };
}

/**
 * Picks the next question for the child:
 * - Periodically pulls from spaced reviewQueue (if >= 2 questions have passed)
 * - Otherwise generates a fresh progressive question from unlocked operations.
 */
export function getNextQuestion(
  profile: ChildProfile,
  previous?: MathQuestion | null
): { question: MathQuestion; usedReviewIndex: number | null } {
  if (
    profile.reviewQueue.length > 0 &&
    profile.questionsSinceReview >= 2 &&
    Math.random() < 0.45
  ) {
    const q = profile.reviewQueue[0];
    return {
      question: { ...q, id: makeId(), isReview: true },
      usedReviewIndex: 0,
    };
  }

  const unlocked = getUnlockedOperations(profile);
  const op = pickOperation(unlocked);
  const tier = getOperationTier(profile, op);
  return {
    question: generateQuestionFor(op, tier, previous),
    usedReviewIndex: null,
  };
}
