import {
  AppSettings,
  CardHistoryEntry,
  ConfidenceRating,
  LearningCard,
} from '../types/models';

export interface LeitnerTransitionResult {
  previousBox: number;
  newBox: number;
  nextReview: string;
  effectiveCorrect: boolean;
  reason: string;
}

export function getIntervalDaysForBox(box: number, settings: AppSettings): number {
  switch (box) {
    case 1:
      return settings.leitnerIntervals.box1;
    case 2:
      return settings.leitnerIntervals.box2;
    case 3:
      return settings.leitnerIntervals.box3;
    case 4:
      return settings.leitnerIntervals.box4;
    case 5:
      return settings.leitnerIntervals.box5;
    default:
      return settings.leitnerIntervals.box1;
  }
}

export function addDaysToDate(date: Date, days: number): string {
  const result = new Date(date.getTime());
  result.setDate(result.getDate() + days);
  return result.toISOString();
}

/**
 * Evaluates a user's answer and confidence rating to compute the next Leitner box and review date.
 * - Objective incorrectness always overrides subjective confidence and sends the card to Box 1.
 * - Subjective 'mistake' or 'unknown' also sends the card to Box 1.
 * - Correct + 'doubtful' applies cautious progression (stay in box with shortened interval, or advance only from Box 1 if configured).
 * - Correct + 'confident' advances box (max 5; Box 5 stays in 5 and reschedules by box5 interval).
 */
export function evaluateLeitnerTransition(
  card: LearningCard,
  isObjectivelyCorrect: boolean,
  confidence: ConfidenceRating,
  settings: AppSettings,
  now: Date = new Date()
): LeitnerTransitionResult {
  const previousBox = card.box;
  const effectiveCorrect =
    isObjectivelyCorrect && confidence !== 'mistake' && confidence !== 'unknown';

  if (!effectiveCorrect) {
    const intervalDays = getIntervalDaysForBox(1, settings);
    return {
      previousBox,
      newBox: 1,
      nextReview: addDaysToDate(now, intervalDays),
      effectiveCorrect: false,
      reason: !isObjectivelyCorrect
        ? 'Допущена фактическая ошибка — карточка возвращена в Коробку 1 для повторного закрепления.'
        : 'Ответ отмечен как ошибочный или неизвестный — карточка возвращена в Коробку 1.',
    };
  }

  if (confidence === 'doubtful') {
    if (settings.doubtfulRule === 'advance_box1_only' && previousBox === 1) {
      const newBox = 2;
      const intervalDays = Math.max(1, Math.floor(getIntervalDaysForBox(newBox, settings) * 0.75));
      return {
        previousBox,
        newBox,
        nextReview: addDaysToDate(now, intervalDays),
        effectiveCorrect: true,
        reason: 'Ответ верный, но с сомнением: осторожный переход в Коробку 2 с укороченным интервалом.',
      };
    }

    const baseDays = getIntervalDaysForBox(previousBox, settings);
    const cautiousDays = Math.max(1, Math.floor(baseDays * 0.5));
    return {
      previousBox,
      newBox: previousBox,
      nextReview: addDaysToDate(now, cautiousDays),
      effectiveCorrect: true,
      reason: 'Ответ верный, но отмечена неуверенность: карточка остаётся на текущем уровне с более скорой проверкой.',
    };
  }

  // Correct and confident
  const newBox = Math.min(5, previousBox + 1);
  const intervalDays = getIntervalDaysForBox(newBox, settings);
  return {
    previousBox,
    newBox,
    nextReview: addDaysToDate(now, intervalDays),
    effectiveCorrect: true,
    reason:
      previousBox === 5
        ? `Карточка подтверждена на высшем уровне (Коробка 5). Следующее повторение через ${intervalDays} дн.`
        : `Уверенный верный ответ: карточка переведена в Коробку ${newBox} (интервал ${intervalDays} дн.).`,
  };
}

export function applyLeitnerReview(
  card: LearningCard,
  isObjectivelyCorrect: boolean,
  confidence: ConfidenceRating,
  responseTimeMs: number,
  settings: AppSettings,
  now: Date = new Date()
): { updatedCard: LearningCard; transition: LeitnerTransitionResult } {
  const transition = evaluateLeitnerTransition(
    card,
    isObjectivelyCorrect,
    confidence,
    settings,
    now
  );

  const historyEntry: CardHistoryEntry = {
    timestamp: now.toISOString(),
    isCorrect: transition.effectiveCorrect,
    confidence,
    previousBox: transition.previousBox,
    newBox: transition.newBox,
    responseTimeMs,
  };

  const returnedToBox1 = !transition.effectiveCorrect;

  const updatedCard: LearningCard = {
    ...card,
    box: transition.newBox,
    nextReview: transition.nextReview,
    lastReview: now.toISOString(),
    correctCount: card.correctCount + (transition.effectiveCorrect ? 1 : 0),
    incorrectCount: card.incorrectCount + (transition.effectiveCorrect ? 0 : 1),
    returnToBox1Count: card.returnToBox1Count + (returnedToBox1 ? 1 : 0),
    history: [...card.history.slice(-24), historyEntry],
  };

  return { updatedCard, transition };
}

/**
 * Returns a forgetting risk score >= 0.
 * > 1.0 means card is overdue relative to its box interval.
 * Higher values indicate urgent risk of forgetting.
 */
export function calculateForgettingRisk(
  card: LearningCard,
  settings: AppSettings,
  now: Date = new Date()
): number {
  const nextReviewMs = new Date(card.nextReview).getTime();
  const nowMs = now.getTime();
  const intervalDays = Math.max(1, getIntervalDaysForBox(card.box, settings));
  const intervalMs = intervalDays * 24 * 60 * 60 * 1000;

  if (card.lastReview === null) {
    return 0.4; // Unseen card
  }

  const overdueMs = nowMs - nextReviewMs;
  const overdueRatio = overdueMs / intervalMs;
  const instabilityBoost = card.returnToBox1Count * 0.25 + (card.box === 1 ? 0.35 : 0);

  if (overdueMs <= 0) {
    // Not yet due, but might have instability
    return Math.max(0, 0.2 + instabilityBoost * 0.3 + overdueRatio * 0.2);
  }

  return 1 + overdueRatio + instabilityBoost;
}

export function isCardDue(card: LearningCard, now: Date = new Date()): boolean {
  if (card.lastReview === null) return false; // New cards are introduced deliberately, not "overdue"
  return new Date(card.nextReview).getTime() <= now.getTime();
}
