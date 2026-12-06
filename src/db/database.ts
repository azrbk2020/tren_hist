import Dexie, { type Table } from 'dexie';
import {
  AppSettings,
  DEFAULT_SETTINGS,
  HistoricalTopic,
  LearningAttempt,
  LearningCard,
  LearningSession,
  UserProgress,
} from '../types/models';

export class HistoryEgeDatabase extends Dexie {
  topics!: Table<HistoricalTopic, string>;
  cards!: Table<LearningCard, string>;
  attempts!: Table<LearningAttempt, string>;
  progress!: Table<UserProgress, string>;
  sessions!: Table<LearningSession, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('HistoryEge2027DB');
    this.version(1).stores({
      topics: 'id, moduleId, codifierCode, order',
      cards: 'id, topicId, moduleId, box, nextReview, cardType, thematicGroup',
      attempts: 'id, cardId, topicId, timestamp, isCorrect',
      progress: 'topicId, masteryPercent, lastStudied',
      sessions: 'id, date, completed',
      settings: 'id',
    });
  }
}

export const db = new HistoryEgeDatabase();

export async function initializeDatabase(
  seedTopics: HistoricalTopic[],
  seedCards: LearningCard[]
): Promise<void> {
  await db.transaction(
    'rw',
    [db.topics, db.cards, db.progress, db.settings],
    async () => {
      // Always sync built-in verified topics (preserving user-created or AI-generated ones)
      const existingTopics = await db.topics.toArray();
      const existingTopicMap = new Map(existingTopics.map((t) => [t.id, t]));
      for (const topic of seedTopics) {
        if (!existingTopicMap.has(topic.id) || topic.verified) {
          await db.topics.put(topic);
        }
      }

      // Add any missing seed cards without overwriting user's Leitner box/history state
      const existingCards = await db.cards.toArray();
      const existingCardIds = new Set(existingCards.map((c) => c.id));
      const newCardsToInsert = seedCards.filter((c) => !existingCardIds.has(c.id));
      if (newCardsToInsert.length > 0) {
        await db.cards.bulkAdd(newCardsToInsert);
      }

      // Ensure every topic has a progress record
      const existingProgress = await db.progress.toArray();
      const existingProgressIds = new Set(existingProgress.map((p) => p.topicId));
      const missingProgress: UserProgress[] = seedTopics
        .filter((t) => !existingProgressIds.has(t.id))
        .map((t) => ({
          topicId: t.id,
          masteryPercent: 0,
          totalAttempts: 0,
          correctAttempts: 0,
          incorrectAttempts: 0,
          lastStudied: null,
          lessonPartsCompleted: [],
          weakAreas: [],
          knowledgeProfile: {
            stable: 0,
            unstable: 0,
            systematicErrors: 0,
            stale: 0,
            unseen: seedCards.filter((c) => c.topicId === t.id).length,
          },
        }));
      if (missingProgress.length > 0) {
        await db.progress.bulkAdd(missingProgress);
      }

      // Ensure settings exist
      const currentSettings = await db.settings.get('user_settings');
      if (!currentSettings) {
        await db.settings.put(DEFAULT_SETTINGS);
      }
    }
  );
}
