import { describe, expect, it } from 'vitest';
import { applyLeitnerReview, calculateForgettingRisk, evaluateLeitnerTransition } from '../leitner';
import { computeTopicMastery, detectWeakThematicGroups } from '../adaptive';
import { buildDailySession } from '../session';
import { AppSettings, BackupExportSchema, DEFAULT_SETTINGS, LearningAttempt, LearningCard } from '../../types/models';
import { ALL_SEED_CARDS, ALL_TOPICS } from '../../data/curriculum';

function makeCard(overrides: Partial<LearningCard> = {}): LearningCard {
  return {
    id: 'test-card-1',
    question: 'Когда произошло Крещение Руси?',
    answer: '988 г.',
    explanation: 'Владимир I крестил Русь в 988 г.',
    topicId: 'm1-t3',
    moduleId: 'm1',
    cardType: 'date_to_event',
    thematicGroup: 'early_princes',
    box: 1,
    nextReview: '2026-12-06T00:00:00.000Z',
    lastReview: null,
    correctCount: 0,
    incorrectCount: 0,
    returnToBox1Count: 0,
    difficulty: 1,
    history: [],
    verified: true,
    verificationStatus: 'fipi',
    source: 'ФИПИ',
    ...overrides,
  };
}

describe('Leitner Spaced Repetition Engine', () => {
  const now = new Date('2026-12-06T10:00:00.000Z');

  it('advances a card sequentially through Boxes 1 -> 2 -> 3 -> 4 -> 5 -> 5 on confident correct answers', () => {
    let card = makeCard({ box: 1 });
    const expectedBoxes = [2, 3, 4, 5, 5];
    const expectedDays = [2, 4, 7, 14, 14];

    for (let i = 0; i < expectedBoxes.length; i++) {
      const { updatedCard, transition } = applyLeitnerReview(
        card,
        true,
        'confident',
        2500,
        DEFAULT_SETTINGS,
        now
      );
      expect(transition.newBox).toBe(expectedBoxes[i]);
      expect(updatedCard.box).toBe(expectedBoxes[i]);

      const diffDays = Math.round(
        (new Date(updatedCard.nextReview).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );
      expect(diffDays).toBe(expectedDays[i]);
      card = updatedCard;
    }
  });

  it('returns a card from Box 4 directly back to Box 1 on an objective error regardless of confidence', () => {
    const card = makeCard({ box: 4, correctCount: 3 });
    const { updatedCard, transition } = applyLeitnerReview(
      card,
      false,
      'confident',
      3100,
      DEFAULT_SETTINGS,
      now
    );

    expect(transition.effectiveCorrect).toBe(false);
    expect(transition.previousBox).toBe(4);
    expect(transition.newBox).toBe(1);
    expect(updatedCard.box).toBe(1);
    expect(updatedCard.returnToBox1Count).toBe(1);
    expect(updatedCard.incorrectCount).toBe(1);
  });

  it('keeps a card in the same box with a shortened interval when answered correctly but marked doubtful', () => {
    const card = makeCard({ box: 3 });
    const res = evaluateLeitnerTransition(card, true, 'doubtful', DEFAULT_SETTINGS, now);
    expect(res.effectiveCorrect).toBe(true);
    expect(res.newBox).toBe(3);

    const diffDays = Math.round(
      (new Date(res.nextReview).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );
    expect(diffDays).toBe(2); // Half of Box 3's 4 days
  });

  it('respects configurable Leitner intervals and advance_box1_only doubtful rule', () => {
    const customSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      leitnerIntervals: { box1: 1, box2: 3, box3: 6, box4: 10, box5: 21 },
      doubtfulRule: 'advance_box1_only',
    };
    const cardBox1 = makeCard({ box: 1 });
    const res1 = evaluateLeitnerTransition(cardBox1, true, 'doubtful', customSettings, now);
    expect(res1.newBox).toBe(2);

    const cardBox2 = makeCard({ box: 2 });
    const res2 = evaluateLeitnerTransition(cardBox2, true, 'doubtful', customSettings, now);
    expect(res2.newBox).toBe(2);
  });

  it('computes higher forgetting risk for overdue cards with prior Box 1 returns', () => {
    const freshCard = makeCard({
      box: 3,
      lastReview: '2026-12-05T10:00:00.000Z',
      nextReview: '2026-12-09T10:00:00.000Z',
    });
    const overdueProblemCard = makeCard({
      box: 3,
      returnToBox1Count: 2,
      lastReview: '2026-11-20T10:00:00.000Z',
      nextReview: '2026-11-24T10:00:00.000Z',
    });

    expect(calculateForgettingRisk(overdueProblemCard, DEFAULT_SETTINGS, now)).toBeGreaterThan(
      calculateForgettingRisk(freshCard, DEFAULT_SETTINGS, now)
    );
  });
});

describe('Adaptive Mastery & Session Builder', () => {
  const now = new Date('2026-12-06T10:00:00.000Z');

  it('prevents mastery inflation when only 1 out of 5 topic cards is mastered', () => {
    const cards: LearningCard[] = [
      makeCard({ id: 'c1', box: 5, lastReview: now.toISOString(), correctCount: 5 }),
      makeCard({ id: 'c2', box: 1, lastReview: null }),
      makeCard({ id: 'c3', box: 1, lastReview: null }),
      makeCard({ id: 'c4', box: 1, lastReview: null }),
      makeCard({ id: 'c5', box: 1, lastReview: null }),
    ];
    const attempts: LearningAttempt[] = [
      {
        id: 'a1',
        cardId: 'c1',
        topicId: 'm1-t3',
        cardType: 'date_to_event',
        userAnswer: '988',
        isCorrect: true,
        confidence: 'confident',
        responseTime: 1500,
        timestamp: now.toISOString(),
        previousBox: 4,
        newBox: 5,
      },
    ];

    const analysis = computeTopicMastery('m1-t3', cards, attempts, undefined, DEFAULT_SETTINGS, now);
    expect(analysis.masteryPercent).toBeLessThanOrEqual(25);
    expect(analysis.knowledgeProfile.unseen).toBe(4);
    expect(analysis.knowledgeProfile.stable).toBe(1);
  });

  it('detects weak thematic groups when errors accumulate', () => {
    const cards: LearningCard[] = [
      makeCard({ id: 'c1', thematicGroup: 'early_princes', incorrectCount: 2, returnToBox1Count: 1 }),
      makeCard({ id: 'c2', thematicGroup: 'early_princes', incorrectCount: 1, returnToBox1Count: 1 }),
      makeCard({ id: 'c3', thematicGroup: 'ww2_battles', incorrectCount: 0, returnToBox1Count: 0 }),
    ];
    const detected = detectWeakThematicGroups(cards);
    expect(detected.length).toBe(1);
    expect(detected[0].thematicGroup).toBe('early_princes');
    expect(detected[0].errorCount).toBe(3);
  });

  it('smooths backlog when many overdue cards exist so daily session stays within planned duration', () => {
    const overdueCards = ALL_SEED_CARDS.slice(0, 80).map((c, idx) => ({
      ...c,
      box: idx < 30 ? 2 : 3,
      lastReview: '2026-11-01T10:00:00.000Z',
      nextReview: '2026-11-05T10:00:00.000Z',
    }));
    const fullPool = [...overdueCards, ...ALL_SEED_CARDS.slice(80)];
    const settings10Min: AppSettings = { ...DEFAULT_SETTINGS, dailyDurationMinutes: 10 };

    const result = buildDailySession(fullPool, ALL_TOPICS, [], settings10Min, now);
    expect(result.session.cards.length).toBe(10);
    expect(result.backlogSmoothed).toBe(true);
    expect(result.totalDueAvailable).toBeGreaterThan(10);
  });

  it('validates backup JSON exports via Zod schema', () => {
    const sample = {
      version: 1,
      exportedAt: now.toISOString(),
      settings: DEFAULT_SETTINGS,
      cards: [makeCard()],
      attempts: [],
      progress: [],
      sessions: [],
    };
    expect(BackupExportSchema.safeParse(sample).success).toBe(true);
    expect(BackupExportSchema.safeParse({ invalid: true }).success).toBe(false);
  });
});
