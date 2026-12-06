import {
  AppSettings,
  HistoricalTopic,
  LearningCard,
  LearningSession,
  SessionDuration,
  UserProgress,
} from '../types/models';
import { calculateForgettingRisk, isCardDue } from './leitner';

export function getTargetCardCountForDuration(minutes: SessionDuration): number {
  switch (minutes) {
    case 10:
      return 10;
    case 20:
      return 18;
    case 30:
      return 26;
    case 45:
      return 36;
    case 60:
      return 48;
  }
}

export interface SessionBuildBreakdown {
  session: LearningSession;
  counts: {
    box1AndErrors: number;
    overdueReview: number;
    weakTopics: number;
    currentLessonNew: number;
    egeAndCrossEra: number;
  };
  backlogSmoothed: boolean;
  totalDueAvailable: number;
}

/**
 * Builds an individualized daily study session respecting duration limits and missed-day backlog smoothing.
 * Priority order:
 * 1. Box 1 cards & cards with repeated mistakes (up to ~35% of budget)
 * 2. Overdue cards from Boxes 2-5 sorted by forgetting risk (capped to prevent burnout after missed days)
 * 3. Cards from weak topics
 * 4. New material from the current lesson
 * 5. EGE format & cross-era control questions from earlier periods
 */
export function buildDailySession(
  cards: LearningCard[],
  topics: HistoricalTopic[],
  progressList: UserProgress[],
  settings: AppSettings,
  now: Date = new Date()
): SessionBuildBreakdown {
  const budget = getTargetCardCountForDuration(settings.dailyDurationMinutes);
  const selectedIds: string[] = [];
  const selectedSet = new Set<string>();

  const addCards = (pool: LearningCard[], maxToTake: number): number => {
    let added = 0;
    for (const c of pool) {
      if (selectedIds.length >= budget || added >= maxToTake) break;
      if (!selectedSet.has(c.id)) {
        selectedSet.add(c.id);
        selectedIds.push(c.id);
        added += 1;
      }
    }
    return added;
  };

  const progressMap = new Map(progressList.map((p) => [p.topicId, p]));
  const weakTopicIds = new Set(
    progressList
      .filter((p) => p.weakAreas.length > 0 || (p.totalAttempts >= 3 && p.masteryPercent < 55))
      .map((p) => p.topicId)
  );

  // 1. Box 1 cards that were studied/failed or due
  const box1Queue = cards
    .filter((c) => c.box === 1 && (c.incorrectCount > 0 || c.lastReview !== null))
    .sort((a, b) => {
      if (b.returnToBox1Count !== a.returnToBox1Count) {
        return b.returnToBox1Count - a.returnToBox1Count;
      }
      return calculateForgettingRisk(b, settings, now) - calculateForgettingRisk(a, settings, now);
    });
  const box1AndErrors = addCards(box1Queue, Math.max(3, Math.floor(budget * 0.35)));

  // 2. Overdue cards in Boxes 2-5 (smoothed cap so missed days don't dump 200 cards)
  const overdueQueue = cards
    .filter((c) => c.box > 1 && isCardDue(c, now))
    .sort((a, b) => calculateForgettingRisk(b, settings, now) - calculateForgettingRisk(a, settings, now));
  const totalDueAvailable = box1Queue.length + overdueQueue.length;
  const overdueCap = Math.max(3, Math.floor(budget * 0.35));
  const overdueReview = addCards(overdueQueue, overdueCap);
  const backlogSmoothed = overdueQueue.length > overdueCap;

  // 3. Weak topic reinforcement cards
  const weakTopicQueue = cards
    .filter((c) => weakTopicIds.has(c.topicId))
    .sort((a, b) => a.box - b.box || b.incorrectCount - a.incorrectCount);
  const weakTopics = addCards(weakTopicQueue, Math.max(2, Math.floor(budget * 0.2)));

  // 4. Current lesson new cards (or next unstudied topic)
  const currentTopicNew = cards.filter(
    (c) => c.topicId === settings.currentTopicId && c.lastReview === null
  );
  let currentLessonNew = addCards(currentTopicNew, Math.max(4, Math.floor(budget * 0.3)));

  if (currentLessonNew === 0) {
    // Pull unseen cards from the earliest unmastered topic in course order
    const sortedTopics = [...topics].sort((a, b) => a.order - b.order);
    const nextTopic = sortedTopics.find((t) => (progressMap.get(t.id)?.masteryPercent ?? 0) < 80);
    if (nextTopic) {
      const nextUnseen = cards.filter((c) => c.topicId === nextTopic.id && c.lastReview === null);
      currentLessonNew = addCards(nextUnseen, Math.max(4, Math.floor(budget * 0.3)));
    }
  }

  // 5. EGE format & cross-era review questions
  const egeAndCrossEraPool = cards
    .filter((c) => c.cardType === 'ege_format' || c.cardType === 'chronology' || c.cardType === 'source_analysis' || c.cardType === 'map_question')
    .sort((a, b) => {
      const aSeen = a.lastReview ? 1 : 0;
      const bSeen = b.lastReview ? 1 : 0;
      if (aSeen !== bSeen) return aSeen - bSeen; // Mix unseen EGE tasks or earlier studied eras
      return a.box - b.box;
    });
  const egeAndCrossEra = addCards(egeAndCrossEraPool, budget - selectedIds.length);

  // Fill any remaining slots with unseen or lowest-box cards so session always meets target duration
  if (selectedIds.length < budget) {
    const fallbackPool = [...cards].sort((a, b) => {
      const aUnseen = a.lastReview === null ? 0 : 1;
      const bUnseen = b.lastReview === null ? 0 : 1;
      if (aUnseen !== bUnseen) return aUnseen - bUnseen;
      return a.box - b.box;
    });
    addCards(fallbackPool, budget - selectedIds.length);
  }

  const session: LearningSession = {
    id: `sess-${now.toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 7)}`,
    date: now.toISOString(),
    cards: selectedIds,
    completedCards: [],
    correctAnswers: 0,
    incorrectAnswers: 0,
    duration: 0,
    plannedMinutes: settings.dailyDurationMinutes,
    completed: false,
  };

  return {
    session,
    counts: {
      box1AndErrors,
      overdueReview,
      weakTopics,
      currentLessonNew,
      egeAndCrossEra,
    },
    backlogSmoothed,
    totalDueAvailable,
  };
}
