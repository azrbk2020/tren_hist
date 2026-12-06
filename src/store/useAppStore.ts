import { create } from 'zustand';
import { db, initializeDatabase } from '../db/database';
import { ALL_SEED_CARDS, ALL_TOPICS } from '../data/curriculum';
import { applyLeitnerReview, LeitnerTransitionResult } from '../engine/leitner';
import { computeTopicMastery } from '../engine/adaptive';
import { buildDailySession, SessionBuildBreakdown } from '../engine/session';
import {
  AppSettings,
  BackupExportSchema,
  ConfidenceRating,
  DEFAULT_SETTINGS,
  HistoricalTopic,
  LearningAttempt,
  LearningCard,
  LearningSession,
  UserProgress,
} from '../types/models';

export type AppView = 'dashboard' | 'course' | 'lesson' | 'session' | 'analytics' | 'ege' | 'settings';

interface AppState {
  isHydrated: boolean;
  activeView: AppView;
  selectedTopicId: string;
  topics: HistoricalTopic[];
  cards: LearningCard[];
  attempts: LearningAttempt[];
  progress: UserProgress[];
  sessions: LearningSession[];
  settings: AppSettings;
  activeSessionBreakdown: SessionBuildBreakdown | null;
  activeSession: LearningSession | null;

  hydrate: () => Promise<void>;
  setView: (view: AppView) => void;
  openLesson: (topicId: string) => void;
  startDailySession: () => Promise<void>;
  startTopicDrillSession: (topicId: string) => Promise<void>;
  submitCardReview: (
    cardId: string,
    isObjectivelyCorrect: boolean,
    confidence: ConfidenceRating,
    userAnswer: string,
    responseTimeMs: number
  ) => Promise<LeitnerTransitionResult>;
  completeActiveSession: (elapsedSeconds: number) => Promise<void>;
  markLessonPartCompleted: (topicId: string, partNumber: number) => Promise<void>;
  addGeneratedCards: (newCards: LearningCard[]) => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  toggleTheme: () => Promise<void>;
  exportBackupJson: () => Promise<string>;
  importBackupJson: (jsonText: string) => Promise<{ ok: boolean; message: string }>;
  resetAllProgress: () => Promise<void>;
}

function applyThemeClass(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

function updateStreak(settings: AppSettings, now: Date): { streakDays: number; lastActiveDate: string } {
  const todayStr = now.toISOString().slice(0, 10);
  if (!settings.lastActiveDate) {
    return { streakDays: 1, lastActiveDate: todayStr };
  }
  if (settings.lastActiveDate === todayStr) {
    return { streakDays: settings.streakDays || 1, lastActiveDate: todayStr };
  }
  const prev = new Date(settings.lastActiveDate + 'T00:00:00Z');
  const curr = new Date(todayStr + 'T00:00:00Z');
  const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return { streakDays: settings.streakDays + 1, lastActiveDate: todayStr };
  }
  return { streakDays: 1, lastActiveDate: todayStr };
}

export const useAppStore = create<AppState>((set, get) => ({
  isHydrated: false,
  activeView: 'dashboard',
  selectedTopicId: 'm1-t1',
  topics: ALL_TOPICS,
  cards: [],
  attempts: [],
  progress: [],
  sessions: [],
  settings: DEFAULT_SETTINGS,
  activeSessionBreakdown: null,
  activeSession: null,

  hydrate: async () => {
    await initializeDatabase(ALL_TOPICS, ALL_SEED_CARDS);
    const [topics, cards, attempts, progress, sessions, settingsRow] = await Promise.all([
      db.topics.orderBy('order').toArray(),
      db.cards.toArray(),
      db.attempts.toArray(),
      db.progress.toArray(),
      db.sessions.toArray(),
      db.settings.get('user_settings'),
    ]);

    const settings = settingsRow ?? DEFAULT_SETTINGS;
    applyThemeClass(settings.theme);

    set({
      isHydrated: true,
      topics,
      cards,
      attempts,
      progress,
      sessions,
      settings,
      selectedTopicId: settings.currentTopicId || topics[0]?.id || 'm1-t1',
    });
  },

  setView: (view) => set({ activeView: view }),

  openLesson: (topicId) => {
    set({ selectedTopicId: topicId, activeView: 'lesson' });
  },

  startDailySession: async () => {
    const { cards, topics, progress, settings } = get();
    const breakdown = buildDailySession(cards, topics, progress, settings, new Date());
    await db.sessions.put(breakdown.session);
    const sessions = await db.sessions.toArray();
    set({
      activeSessionBreakdown: breakdown,
      activeSession: breakdown.session,
      sessions,
      activeView: 'session',
    });
  },

  startTopicDrillSession: async (topicId) => {
    const { cards, settings } = get();
    const topicCards = cards
      .filter((c) => c.topicId === topicId)
      .sort((a, b) => a.box - b.box || b.incorrectCount - a.incorrectCount);
    const selectedIds = topicCards.map((c) => c.id);
    const now = new Date();
    const session: LearningSession = {
      id: `drill-${topicId}-${Date.now()}`,
      date: now.toISOString(),
      cards: selectedIds,
      completedCards: [],
      correctAnswers: 0,
      incorrectAnswers: 0,
      duration: 0,
      plannedMinutes: settings.dailyDurationMinutes,
      completed: false,
    };
    await db.sessions.put(session);
    const sessions = await db.sessions.toArray();
    set({
      activeSession: session,
      activeSessionBreakdown: {
        session,
        counts: {
          box1AndErrors: topicCards.filter((c) => c.box === 1).length,
          overdueReview: 0,
          weakTopics: selectedIds.length,
          currentLessonNew: 0,
          egeAndCrossEra: 0,
        },
        backlogSmoothed: false,
        totalDueAvailable: selectedIds.length,
      },
      sessions,
      activeView: 'session',
    });
  },

  submitCardReview: async (cardId, isObjectivelyCorrect, confidence, userAnswer, responseTimeMs) => {
    const state = get();
    const card = state.cards.find((c) => c.id === cardId);
    if (!card) {
      throw new Error(`Card ${cardId} not found`);
    }

    const now = new Date();
    const { updatedCard, transition } = applyLeitnerReview(
      card,
      isObjectivelyCorrect,
      confidence,
      responseTimeMs,
      state.settings,
      now
    );

    const attempt: LearningAttempt = {
      id: `att-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
      cardId: card.id,
      topicId: card.topicId,
      cardType: card.cardType,
      userAnswer,
      isCorrect: transition.effectiveCorrect,
      confidence,
      responseTime: responseTimeMs,
      timestamp: now.toISOString(),
      previousBox: transition.previousBox,
      newBox: transition.newBox,
    };

    const nextCards = state.cards.map((c) => (c.id === cardId ? updatedCard : c));
    const nextAttempts = [...state.attempts, attempt];

    // Recompute topic mastery
    const topicCards = nextCards.filter((c) => c.topicId === card.topicId);
    const topicAttempts = nextAttempts.filter((a) => a.topicId === card.topicId);
    const existingProg = state.progress.find((p) => p.topicId === card.topicId);
    const analysis = computeTopicMastery(
      card.topicId,
      topicCards,
      topicAttempts,
      existingProg,
      state.settings,
      now
    );

    const updatedProgress: UserProgress = {
      topicId: card.topicId,
      masteryPercent: analysis.masteryPercent,
      totalAttempts: analysis.totalAttempts,
      correctAttempts: analysis.correctAttempts,
      incorrectAttempts: analysis.incorrectAttempts,
      lastStudied: now.toISOString(),
      lessonPartsCompleted: existingProg?.lessonPartsCompleted ?? [],
      weakAreas: analysis.weakAreas,
      knowledgeProfile: analysis.knowledgeProfile,
    };

    const streakUpdate = updateStreak(state.settings, now);
    const nextSettings: AppSettings = {
      ...state.settings,
      streakDays: streakUpdate.streakDays,
      lastActiveDate: streakUpdate.lastActiveDate,
    };

    let updatedActiveSession = state.activeSession;
    if (updatedActiveSession && updatedActiveSession.cards.includes(cardId)) {
      const completedSet = new Set(updatedActiveSession.completedCards);
      if (!completedSet.has(cardId)) {
        updatedActiveSession = {
          ...updatedActiveSession,
          completedCards: [...updatedActiveSession.completedCards, cardId],
          correctAnswers:
            updatedActiveSession.correctAnswers + (transition.effectiveCorrect ? 1 : 0),
          incorrectAnswers:
            updatedActiveSession.incorrectAnswers + (transition.effectiveCorrect ? 0 : 1),
        };
      }
    }

    await db.transaction(
      'rw',
      [db.cards, db.attempts, db.progress, db.settings, db.sessions],
      async () => {
        await db.cards.put(updatedCard);
        await db.attempts.put(attempt);
        await db.progress.put(updatedProgress);
        await db.settings.put(nextSettings);
        if (updatedActiveSession) {
          await db.sessions.put(updatedActiveSession);
        }
      }
    );

    const nextProgress = state.progress.some((p) => p.topicId === card.topicId)
      ? state.progress.map((p) => (p.topicId === card.topicId ? updatedProgress : p))
      : [...state.progress, updatedProgress];

    set({
      cards: nextCards,
      attempts: nextAttempts,
      progress: nextProgress,
      settings: nextSettings,
      activeSession: updatedActiveSession,
      sessions: updatedActiveSession
        ? state.sessions.map((s) => (s.id === updatedActiveSession!.id ? updatedActiveSession! : s))
        : state.sessions,
    });

    return transition;
  },

  completeActiveSession: async (elapsedSeconds) => {
    const state = get();
    if (!state.activeSession) return;
    const finished: LearningSession = {
      ...state.activeSession,
      duration: elapsedSeconds,
      completed: true,
    };
    await db.sessions.put(finished);
    set({
      activeSession: finished,
      sessions: state.sessions.map((s) => (s.id === finished.id ? finished : s)),
    });
  },

  markLessonPartCompleted: async (topicId, partNumber) => {
    const state = get();
    const now = new Date();
    const existingProg = state.progress.find((p) => p.topicId === topicId);
    const parts = Array.from(new Set([...(existingProg?.lessonPartsCompleted ?? []), partNumber])).sort(
      (a, b) => a - b
    );
    const topicCards = state.cards.filter((c) => c.topicId === topicId);
    const topicAttempts = state.attempts.filter((a) => a.topicId === topicId);
    const analysis = computeTopicMastery(
      topicId,
      topicCards,
      topicAttempts,
      {
        topicId,
        masteryPercent: existingProg?.masteryPercent ?? 0,
        totalAttempts: existingProg?.totalAttempts ?? 0,
        correctAttempts: existingProg?.correctAttempts ?? 0,
        incorrectAttempts: existingProg?.incorrectAttempts ?? 0,
        lastStudied: now.toISOString(),
        lessonPartsCompleted: parts,
        weakAreas: existingProg?.weakAreas ?? [],
      },
      state.settings,
      now
    );

    const updatedProgress: UserProgress = {
      topicId,
      masteryPercent: analysis.masteryPercent,
      totalAttempts: analysis.totalAttempts,
      correctAttempts: analysis.correctAttempts,
      incorrectAttempts: analysis.incorrectAttempts,
      lastStudied: now.toISOString(),
      lessonPartsCompleted: parts,
      weakAreas: analysis.weakAreas,
      knowledgeProfile: analysis.knowledgeProfile,
    };

    const nextSettings: AppSettings = {
      ...state.settings,
      currentTopicId: topicId,
    };

    await db.transaction('rw', [db.progress, db.settings], async () => {
      await db.progress.put(updatedProgress);
      await db.settings.put(nextSettings);
    });

    const nextProgress = state.progress.some((p) => p.topicId === topicId)
      ? state.progress.map((p) => (p.topicId === topicId ? updatedProgress : p))
      : [...state.progress, updatedProgress];

    set({ progress: nextProgress, settings: nextSettings });
  },

  addGeneratedCards: async (newCards) => {
    await db.cards.bulkPut(newCards);
    const cards = await db.cards.toArray();
    set({ cards });
  },

  updateSettings: async (partial) => {
    const nextSettings: AppSettings = {
      ...get().settings,
      ...partial,
      id: 'user_settings',
    };
    applyThemeClass(nextSettings.theme);
    await db.settings.put(nextSettings);
    set({ settings: nextSettings });
  },

  toggleTheme: async () => {
    const current = get().settings.theme;
    const nextTheme = current === 'light' ? 'dark' : 'light';
    await get().updateSettings({ theme: nextTheme });
  },

  exportBackupJson: async () => {
    const [settingsRow, cards, attempts, progress, sessions] = await Promise.all([
      db.settings.get('user_settings'),
      db.cards.toArray(),
      db.attempts.toArray(),
      db.progress.toArray(),
      db.sessions.toArray(),
    ]);
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: settingsRow ?? DEFAULT_SETTINGS,
      cards,
      attempts,
      progress,
      sessions,
    };
    return JSON.stringify(payload, null, 2);
  },

  importBackupJson: async (jsonText) => {
    try {
      const raw = JSON.parse(jsonText);
      const parsed = BackupExportSchema.safeParse(raw);
      if (!parsed.success) {
        return {
          ok: false,
          message: 'Файл резервной копии не прошёл проверку структуры Zod.',
        };
      }

      const data = parsed.data;
      await db.transaction(
        'rw',
        [db.cards, db.attempts, db.progress, db.sessions, db.settings],
        async () => {
          await db.cards.clear();
          await db.attempts.clear();
          await db.progress.clear();
          await db.sessions.clear();
          await db.cards.bulkPut(data.cards);
          await db.attempts.bulkPut(data.attempts);
          await db.progress.bulkPut(data.progress);
          await db.sessions.bulkPut(data.sessions);
          await db.settings.put(data.settings);
        }
      );

      await get().hydrate();
      return {
        ok: true,
        message: `Импортировано карточек: ${data.cards.length}, попыток: ${data.attempts.length}.`,
      };
    } catch {
      return {
        ok: false,
        message: 'Не удалось прочитать JSON-файл. Проверьте формат файла.',
      };
    }
  },

  resetAllProgress: async () => {
    await db.transaction(
      'rw',
      [db.cards, db.attempts, db.progress, db.sessions, db.settings],
      async () => {
        await db.cards.clear();
        await db.attempts.clear();
        await db.progress.clear();
        await db.sessions.clear();
        await db.settings.put(DEFAULT_SETTINGS);
      }
    );
    await get().hydrate();
  },
}));
