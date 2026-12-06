import { z } from 'zod';

export const VerificationStatusSchema = z.enum(['fipi', 'verified', 'unverified']);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const CardTypeSchema = z.enum([
  'qa',
  'date_to_event',
  'event_to_date',
  'personality',
  'term',
  'chronology',
  'cause_effect',
  'matching',
  'comparison',
  'source_analysis',
  'figure_by_description',
  'map_question',
  'culture_question',
  'ege_format',
]);
export type CardType = z.infer<typeof CardTypeSchema>;

export const ConfidenceRatingSchema = z.enum(['confident', 'doubtful', 'mistake', 'unknown']);
export type ConfidenceRating = z.infer<typeof ConfidenceRatingSchema>;

export const SessionDurationSchema = z.union([
  z.literal(10),
  z.literal(20),
  z.literal(30),
  z.literal(45),
  z.literal(60),
]);
export type SessionDuration = z.infer<typeof SessionDurationSchema>;

export interface KeyDateItem {
  year: string;
  event: string;
  significance?: string;
}

export interface PersonalityItem {
  name: string;
  years?: string;
  role: string;
  keyFacts: string[];
}

export interface ConceptItem {
  term: string;
  definition: string;
}

export interface EgeTaskMapping {
  taskNumbers: string; // e.g. "1, 5, 18, 20"
  part1Focus: string;
  part2Focus: string;
  requiredFacts: string[];
  typicalTraps: string[];
}

export interface LessonComprehensionQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  mnemonic?: string;
}

export interface HistoricalModule {
  id: string;
  number: number;
  title: string;
  period: string;
  summary: string;
  codifierRange: string;
}

export const HistoricalTopicSchema = z.object({
  id: z.string(),
  moduleId: z.string(),
  order: z.number(),
  title: z.string(),
  period: z.string(),
  codifierCode: z.string(),
  content: z.object({
    context: z.string(),
    mainEvents: z.array(z.string()),
    courseOfEvents: z.string(),
    outcomes: z.string(),
    significance: z.string(),
  }),
  keyDates: z.array(
    z.object({
      year: z.string(),
      event: z.string(),
      significance: z.string().optional(),
    })
  ),
  personalities: z.array(
    z.object({
      name: z.string(),
      years: z.string().optional(),
      role: z.string(),
      keyFacts: z.array(z.string()),
    })
  ),
  concepts: z.array(
    z.object({
      term: z.string(),
      definition: z.string(),
    })
  ),
  causes: z.array(z.string()),
  consequences: z.array(z.string()),
  relatedTopics: z.array(z.string()),
  egeTasks: z.object({
    taskNumbers: z.string(),
    part1Focus: z.string(),
    part2Focus: z.string(),
    requiredFacts: z.array(z.string()),
    typicalTraps: z.array(z.string()),
  }),
  comprehensionCheck: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      options: z.array(z.string()),
      correctIndex: z.number(),
      explanation: z.string(),
      mnemonic: z.string().optional(),
    })
  ),
  thematicGroup: z.string().optional(),
  verified: z.boolean(),
  verificationStatus: VerificationStatusSchema,
  source: z.string(),
});
export type HistoricalTopic = z.infer<typeof HistoricalTopicSchema>;

export const CardHistoryEntrySchema = z.object({
  timestamp: z.string(),
  isCorrect: z.boolean(),
  confidence: ConfidenceRatingSchema,
  previousBox: z.number(),
  newBox: z.number(),
  responseTimeMs: z.number(),
});
export type CardHistoryEntry = z.infer<typeof CardHistoryEntrySchema>;

export const LearningCardSchema = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  explanation: z.string(),
  mnemonic: z.string().optional(),
  historicalContext: z.string().optional(),
  errorReasonHint: z.string().optional(),
  relatedEventHint: z.string().optional(),
  topicId: z.string(),
  moduleId: z.string(),
  cardType: CardTypeSchema,
  thematicGroup: z.string().optional(),
  // Optional structured payloads for interactive question formats
  options: z.array(z.string()).optional(),
  correctOptionIndex: z.number().optional(),
  itemsToOrder: z.array(z.string()).optional(), // Correct order is stored in itemsToOrder; UI shuffles deterministically
  matchingLeft: z.array(z.string()).optional(),
  matchingRight: z.array(z.string()).optional(), // Correct pairs are index-aligned matchingLeft[i] <-> matchingRight[i]
  sourceExcerpt: z.string().optional(),
  mapSvgKey: z.string().optional(),
  egePart: z.union([z.literal(1), z.literal(2)]).optional(),
  egeNumber: z.number().optional(),
  egeCriteria: z.array(z.string()).optional(),
  trapNote: z.string().optional(),
  // Leitner state
  box: z.number().min(1).max(5),
  nextReview: z.string(), // ISO date string
  lastReview: z.string().nullable(),
  correctCount: z.number().min(0),
  incorrectCount: z.number().min(0),
  returnToBox1Count: z.number().min(0),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  history: z.array(CardHistoryEntrySchema),
  verified: z.boolean(),
  verificationStatus: VerificationStatusSchema,
  source: z.string(),
});
export type LearningCard = z.infer<typeof LearningCardSchema>;

export const LearningAttemptSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  topicId: z.string(),
  cardType: CardTypeSchema,
  userAnswer: z.string(),
  isCorrect: z.boolean(),
  confidence: ConfidenceRatingSchema,
  responseTime: z.number(), // milliseconds
  timestamp: z.string(),
  previousBox: z.number(),
  newBox: z.number(),
});
export type LearningAttempt = z.infer<typeof LearningAttemptSchema>;

export const UserProgressSchema = z.object({
  topicId: z.string(),
  masteryPercent: z.number().min(0).max(100),
  totalAttempts: z.number().min(0),
  correctAttempts: z.number().min(0),
  incorrectAttempts: z.number().min(0),
  lastStudied: z.string().nullable(),
  lessonPartsCompleted: z.array(z.number()), // e.g. [1, 2, 3, 4, 5]
  weakAreas: z.array(z.string()),
  knowledgeProfile: z
    .object({
      stable: z.number(),
      unstable: z.number(),
      systematicErrors: z.number(),
      stale: z.number(),
      unseen: z.number(),
    })
    .optional(),
});
export type UserProgress = z.infer<typeof UserProgressSchema>;

export const LearningSessionSchema = z.object({
  id: z.string(),
  date: z.string(), // YYYY-MM-DD or ISO
  cards: z.array(z.string()),
  completedCards: z.array(z.string()),
  correctAnswers: z.number().min(0),
  incorrectAnswers: z.number().min(0),
  duration: z.number().min(0), // seconds elapsed or planned minutes
  plannedMinutes: SessionDurationSchema,
  completed: z.boolean(),
});
export type LearningSession = z.infer<typeof LearningSessionSchema>;

export interface ComparativeTable {
  id: string;
  thematicGroup: string;
  title: string;
  subtitle: string;
  headers: string[];
  rows: string[][];
  tip: string;
}

export const AppSettingsSchema = z.object({
  id: z.literal('user_settings'),
  leitnerIntervals: z.object({
    box1: z.number().min(1).max(30),
    box2: z.number().min(1).max(60),
    box3: z.number().min(1).max(90),
    box4: z.number().min(1).max(180),
    box5: z.number().min(1).max(365),
  }),
  doubtfulRule: z.enum(['stay', 'advance_box1_only']),
  dailyDurationMinutes: SessionDurationSchema,
  currentTopicId: z.string(),
  streakDays: z.number().min(0),
  lastActiveDate: z.string().nullable(),
  theme: z.enum(['light', 'dark']),
});
export type AppSettings = z.infer<typeof AppSettingsSchema>;

export const BackupExportSchema = z.object({
  version: z.number(),
  exportedAt: z.string(),
  settings: AppSettingsSchema,
  cards: z.array(LearningCardSchema),
  attempts: z.array(LearningAttemptSchema),
  progress: z.array(UserProgressSchema),
  sessions: z.array(LearningSessionSchema),
});
export type BackupExport = z.infer<typeof BackupExportSchema>;

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'user_settings',
  leitnerIntervals: {
    box1: 1,
    box2: 2,
    box3: 4,
    box4: 7,
    box5: 14,
  },
  doubtfulRule: 'stay',
  dailyDurationMinutes: 20,
  currentTopicId: 'm1-t1',
  streakDays: 0,
  lastActiveDate: null,
  theme: 'light',
};
