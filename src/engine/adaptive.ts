import {
  AppSettings,
  CardType,
  HistoricalModule,
  HistoricalTopic,
  LearningAttempt,
  LearningCard,
  UserProgress,
} from '../types/models';
import { calculateForgettingRisk, getIntervalDaysForBox } from './leitner';

export interface KnowledgeProfile {
  stable: number;
  unstable: number;
  systematicErrors: number;
  stale: number;
  unseen: number;
}

export interface TopicMasteryAnalysis {
  topicId: string;
  masteryPercent: number;
  totalAttempts: number;
  correctAttempts: number;
  incorrectAttempts: number;
  knowledgeProfile: KnowledgeProfile;
  weakAreas: string[];
  status: 'problematic' | 'learning' | 'mastered' | 'not_started';
}

const BOX_WEIGHTS: Record<number, number> = {
  1: 0.15,
  2: 0.35,
  3: 0.58,
  4: 0.82,
  5: 1.0,
};

/**
 * Computes realistic topic mastery (0-100%) across ALL cards in a topic.
 * Prevents score inflation from repeating one easy card many times:
 * - Unseen cards contribute 0%.
 * - Cards with repeated returns to Box 1 or recent doubtful answers are penalized.
 * - Long-unreviewed overdue cards decay in mastery.
 * - Completing lesson stages (reading, understanding, test) adds a bounded 15% structural weight.
 */
export function computeTopicMastery(
  topicId: string,
  topicCards: LearningCard[],
  topicAttempts: LearningAttempt[],
  existingProgress: UserProgress | undefined,
  settings: AppSettings,
  now: Date = new Date()
): TopicMasteryAnalysis {
  const totalAttempts = topicAttempts.length;
  const correctAttempts = topicAttempts.filter((a) => a.isCorrect).length;
  const incorrectAttempts = totalAttempts - correctAttempts;

  const profile: KnowledgeProfile = {
    stable: 0,
    unstable: 0,
    systematicErrors: 0,
    stale: 0,
    unseen: 0,
  };

  if (topicCards.length === 0) {
    return {
      topicId,
      masteryPercent: 0,
      totalAttempts,
      correctAttempts,
      incorrectAttempts,
      knowledgeProfile: profile,
      weakAreas: [],
      status: 'not_started',
    };
  }

  let cardScoreSum = 0;
  const weakAreaSet = new Set<string>();

  for (const card of topicCards) {
    if (card.lastReview === null && card.correctCount === 0 && card.incorrectCount === 0) {
      profile.unseen += 1;
      continue;
    }

    const baseWeight = BOX_WEIGHTS[card.box] ?? 0.15;
    const risk = calculateForgettingRisk(card, settings, now);
    const intervalDays = getIntervalDaysForBox(card.box, settings);
    const lastReviewMs = card.lastReview ? new Date(card.lastReview).getTime() : now.getTime();
    const daysSinceReview = (now.getTime() - lastReviewMs) / (1000 * 60 * 60 * 24);
    const isStale = daysSinceReview > intervalDays * 1.6;

    const lastEntry = card.history[card.history.length - 1];
    const hasSystematicErrors =
      card.returnToBox1Count >= 2 ||
      (card.incorrectCount >= 2 && card.incorrectCount >= card.correctCount);
    const isUnstable =
      !hasSystematicErrors &&
      (card.returnToBox1Count === 1 || lastEntry?.confidence === 'doubtful' || card.box <= 2);

    if (hasSystematicErrors) {
      profile.systematicErrors += 1;
      weakAreaSet.add(cardLabelForType(card.cardType));
    } else if (isStale) {
      profile.stale += 1;
    } else if (isUnstable) {
      profile.unstable += 1;
    } else {
      profile.stable += 1;
    }

    // Apply stability & decay modifiers so repeating a single card cannot fake 100% mastery
    let modifier = 1.0;
    if (hasSystematicErrors) modifier *= 0.45;
    else if (isUnstable) modifier *= 0.78;
    if (isStale) modifier *= Math.max(0.5, 1 - (risk - 1) * 0.2);

    cardScoreSum += baseWeight * modifier;
  }

  const cardMasteryRatio = cardScoreSum / topicCards.length; // 0..1 across ALL distinct cards
  const completedParts = existingProgress?.lessonPartsCompleted ?? [];
  const lessonBonusRatio = Math.min(1, completedParts.length / 5) * 0.15;

  // Combine 85% card mastery + 15% structured lesson completion
  const rawPercent = Math.round((cardMasteryRatio * 0.85 + lessonBonusRatio) * 100);
  const masteryPercent = Math.max(0, Math.min(100, rawPercent));

  let status: TopicMasteryAnalysis['status'] = 'not_started';
  if (
    totalAttempts === 0 &&
    completedParts.length === 0 &&
    profile.unseen === topicCards.length
  ) {
    status = 'not_started';
  } else if (
    profile.systematicErrors > 0 ||
    (totalAttempts >= 3 && correctAttempts / totalAttempts < 0.55) ||
    (masteryPercent < 40 && totalAttempts > 0)
  ) {
    status = 'problematic';
  } else if (masteryPercent >= 75 && profile.systematicErrors === 0 && profile.unseen === 0) {
    status = 'mastered';
  } else {
    status = 'learning';
  }

  return {
    topicId,
    masteryPercent,
    totalAttempts,
    correctAttempts,
    incorrectAttempts,
    knowledgeProfile: profile,
    weakAreas: Array.from(weakAreaSet),
    status,
  };
}

export function cardLabelForType(cardType: CardType): string {
  switch (cardType) {
    case 'date_to_event':
    case 'event_to_date':
    case 'chronology':
      return 'Хронология и даты';
    case 'personality':
    case 'figure_by_description':
      return 'Исторические личности';
    case 'term':
      return 'Исторические понятия';
    case 'cause_effect':
    case 'comparison':
      return 'Причинно-следственные связи';
    case 'source_analysis':
      return 'Исторические источники';
    case 'map_question':
      return 'Историческая карта';
    case 'culture_question':
      return 'Памятники культуры';
    case 'ege_format':
      return 'Задания формата ЕГЭ';
    default:
      return 'Основные факты';
  }
}

export interface CategoryStats {
  key: string;
  label: string;
  totalAttempts: number;
  correctAttempts: number;
  accuracyPercent: number;
  masteryPercent: number;
}

export function computeCategoryBreakdown(
  cards: LearningCard[],
  attempts: LearningAttempt[]
): CategoryStats[] {
  const groups: { key: string; label: string; types: CardType[] }[] = [
    { key: 'dates', label: 'Даты и хронология', types: ['date_to_event', 'event_to_date', 'chronology'] },
    { key: 'personalities', label: 'Исторические личности', types: ['personality', 'figure_by_description'] },
    { key: 'concepts', label: 'Понятия и термины', types: ['term'] },
    { key: 'causes', label: 'Причины и следствия', types: ['cause_effect', 'comparison', 'qa'] },
    { key: 'culture_maps', label: 'Культура, карты, источники', types: ['culture_question', 'map_question', 'source_analysis'] },
    { key: 'ege', label: 'Формат ЕГЭ 2027', types: ['ege_format', 'matching'] },
  ];

  return groups.map((g) => {
    const groupCards = cards.filter((c) => g.types.includes(c.cardType));
    const groupAttempts = attempts.filter((a) => g.types.includes(a.cardType));
    const totalAttempts = groupAttempts.length;
    const correctAttempts = groupAttempts.filter((a) => a.isCorrect).length;
    const accuracyPercent = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

    const masteryPercent =
      groupCards.length > 0
        ? Math.round(
            (groupCards.reduce((sum, c) => {
              if (c.lastReview === null && c.correctCount === 0 && c.incorrectCount === 0) return sum;
              return sum + (BOX_WEIGHTS[c.box] ?? 0.15);
            }, 0) /
              groupCards.length) *
              100
          )
        : 0;

    return {
      key: g.key,
      label: g.label,
      totalAttempts,
      correctAttempts,
      accuracyPercent,
      masteryPercent,
    };
  });
}

export interface WeakThematicGroupDetection {
  thematicGroup: string;
  errorCount: number;
  returnToBox1Total: number;
  affectedCardIds: string[];
}

export function detectWeakThematicGroups(cards: LearningCard[]): WeakThematicGroupDetection[] {
  const map = new Map<string, { errorCount: number; returnCount: number; cardIds: string[] }>();

  for (const card of cards) {
    if (!card.thematicGroup) continue;
    if (card.incorrectCount === 0 && card.returnToBox1Count === 0) continue;

    const current = map.get(card.thematicGroup) ?? {
      errorCount: 0,
      returnCount: 0,
      cardIds: [],
    };
    current.errorCount += card.incorrectCount;
    current.returnCount += card.returnToBox1Count;
    current.cardIds.push(card.id);
    map.set(card.thematicGroup, current);
  }

  return Array.from(map.entries())
    .filter(([, val]) => val.errorCount >= 2 || val.returnCount >= 2)
    .map(([thematicGroup, val]) => ({
      thematicGroup,
      errorCount: val.errorCount,
      returnToBox1Total: val.returnCount,
      affectedCardIds: val.cardIds,
    }))
    .sort((a, b) => b.errorCount - a.errorCount);
}

export interface ModuleProgressSummary {
  module: HistoricalModule;
  masteryPercent: number;
  completedTopics: number;
  totalTopics: number;
  weakTopicsCount: number;
}

export function computeModuleProgress(
  modules: HistoricalModule[],
  topics: HistoricalTopic[],
  progressList: UserProgress[]
): ModuleProgressSummary[] {
  const progressMap = new Map(progressList.map((p) => [p.topicId, p]));

  return modules.map((mod) => {
    const modTopics = topics.filter((t) => t.moduleId === mod.id);
    if (modTopics.length === 0) {
      return {
        module: mod,
        masteryPercent: 0,
        completedTopics: 0,
        totalTopics: 0,
        weakTopicsCount: 0,
      };
    }

    let masterySum = 0;
    let completedTopics = 0;
    let weakTopicsCount = 0;

    for (const t of modTopics) {
      const p = progressMap.get(t.id);
      const m = p?.masteryPercent ?? 0;
      masterySum += m;
      if ((p?.lessonPartsCompleted?.length ?? 0) >= 4 || m >= 75) {
        completedTopics += 1;
      }
      if (p && p.weakAreas.length > 0 && m < 60) {
        weakTopicsCount += 1;
      }
    }

    return {
      module: mod,
      masteryPercent: Math.round(masterySum / modTopics.length),
      completedTopics,
      totalTopics: modTopics.length,
      weakTopicsCount,
    };
  });
}
