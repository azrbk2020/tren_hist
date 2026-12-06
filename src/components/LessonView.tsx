import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { COMPARATIVE_TABLES, HISTORICAL_MODULES } from '../data/modules';
import { useAppStore } from '../store/useAppStore';
import { LearningCard } from '../types/models';
import { InteractiveCardStage } from './InteractiveCardStage';

type LessonPart = 1 | 2 | 3 | 4 | 5;

const PART_TABS: { part: LessonPart; title: string }[] = [
  { part: 1, title: '1. Изучение материала' },
  { part: 2, title: '2. Проверка понимания' },
  { part: 3, title: '3. Карточки Лейтнера' },
  { part: 4, title: '4. Контрольный тест' },
  { part: 5, title: '5. Анализ результата' },
];

export const LessonView: React.FC = () => {
  const {
    selectedTopicId,
    topics,
    cards,
    progress,
    attempts,
    submitCardReview,
    markLessonPartCompleted,
    addGeneratedCards,
    setView,
  } = useAppStore();

  const topic = topics.find((t) => t.id === selectedTopicId) ?? topics[0];
  const module = HISTORICAL_MODULES.find((m) => m.id === topic?.moduleId);
  const topicProgress = progress.find((p) => p.topicId === topic?.id);

  const [activePart, setActivePart] = useState<LessonPart>(1);

  // Part 2: Comprehension check state
  const [compAnswers, setCompAnswers] = useState<Record<string, number>>({});
  const [compChecked, setCompChecked] = useState<Record<string, boolean>>({});

  // Part 3: Leitner card index
  const [leitnerIdx, setLeitnerIdx] = useState(0);

  // Part 4: 10-question mixed control test state
  const [testIdx, setTestIdx] = useState(0);
  const [testResults, setTestResults] = useState<
    { cardId: string; question: string; isCorrect: boolean; newBox: number; nextReview: string }[]
  >([]);

  // Optional AI Tutor in Lesson Part 1
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiCardsLoading, setAiCardsLoading] = useState(false);
  const [aiCardsNotice, setAiCardsNotice] = useState<string | null>(null);

  useEffect(() => {
    setActivePart(1);
    setCompAnswers({});
    setCompChecked({});
    setLeitnerIdx(0);
    setTestIdx(0);
    setTestResults([]);
    setAiResponse(null);
    setAiError(null);
    setAiCardsNotice(null);
  }, [topic?.id]);

  const topicCards = useMemo(
    () => cards.filter((c) => c.topicId === topic?.id),
    [cards, topic?.id]
  );

  // Build 10-question control test: current topic cards + related topics if < 10
  const controlTestCards = useMemo(() => {
    const primary = topicCards;
    if (primary.length >= 10) return primary.slice(0, 10);
    const related = cards.filter(
      (c) =>
        c.topicId !== topic?.id &&
        (topic?.relatedTopics.includes(c.topicId) || c.moduleId === topic?.moduleId)
    );
    return [...primary, ...related].slice(0, 10);
  }, [topicCards, cards, topic?.id, topic?.relatedTopics, topic?.moduleId]);

  const handleCompletePart1 = async () => {
    if (!topic) return;
    await markLessonPartCompleted(topic.id, 1);
    setActivePart(2);
  };

  const handleCheckComprehension = async (qId: string) => {
    setCompChecked((prev) => ({ ...prev, [qId]: true }));
    if (topic) {
      const checkedCount = Object.keys({ ...compChecked, [qId]: true }).length;
      if (checkedCount >= Math.min(3, topic.comprehensionCheck.length)) {
        await markLessonPartCompleted(topic.id, 2);
      }
    }
  };

  const handleAskAi = async (mode: 'explain_topic' | 'mnemonic' | 'comparative_table') => {
    if (!topic) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          topicTitle: topic.title,
          period: topic.period,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || 'Не удалось получить ответ от ИИ.');
      } else {
        setAiResponse(data.text);
      }
    } catch {
      setAiError('Отсутствует связь с сервером. Основной конспект доступен полностью офлайн.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateAiCards = async () => {
    if (!topic) return;
    setAiCardsLoading(true);
    setAiCardsNotice(null);
    setAiError(null);
    try {
      const resp = await fetch('/api/ai/generate-practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: topic.id,
          moduleId: topic.moduleId,
          topicTitle: topic.title,
          period: topic.period,
          weakAreas: topicProgress?.weakAreas ?? [],
          count: 3,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || 'Не удалось создать дополнительные карточки.');
      } else if (Array.isArray(data.cards)) {
        await addGeneratedCards(data.cards as LearningCard[]);
        setAiCardsNotice(
          `Добавлено ${data.cards.length} новых тренировочных карточки (отмечены как «Материал требует проверки»).`
        );
      }
    } catch {
      setAiError('Нет подключения к сети. Создание ИИ-карточек доступно при наличии интернета.');
    } finally {
      setAiCardsLoading(false);
    }
  };

  if (!topic) return null;

  const returnedToBox1Cards = topicCards.filter((c) => c.returnToBox1Count > 0 || (c.box === 1 && c.incorrectCount > 0));
  const masteredCards = topicCards.filter((c) => c.box >= 3);
  const topicAttempts = attempts.filter((a) => a.topicId === topic.id);
  const matchingTable = COMPARATIVE_TABLES.find((ct) => ct.thematicGroup === topic.thematicGroup);

  return (
    <div className="space-y-6">
      {/* Header & Back */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setView('course')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Назад к программе курса
        </button>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-[#1E3A5F] dark:text-sky-300">
                Модуль {module?.number}: {module?.title}
              </span>
              <span aria-hidden="true">·</span>
              <span>{topic.period}</span>
              <span aria-hidden="true">·</span>
              <span>Кодификатор ФИПИ {topic.codifierCode}</span>
              <span aria-hidden="true">·</span>
              <span className={topic.verified ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-amber-700 dark:text-amber-400 font-medium'}>
                {topic.verified ? 'Проверено (ФИПИ)' : 'Материал требует проверки'}
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
              {topic.title}
            </h1>
          </div>

          <div className="text-left md:text-right shrink-0">
            <span className="text-xs text-slate-500 dark:text-slate-400">Усвоение темы</span>
            <p className="text-2xl font-bold font-mono-num text-[#1E3A5F] dark:text-sky-300">
              {topicProgress?.masteryPercent ?? 0}%
            </p>
          </div>
        </div>
      </div>

      {/* 5-Part Lesson Stepper Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {PART_TABS.map(({ part, title }) => {
          const isDone = topicProgress?.lessonPartsCompleted.includes(part);
          const isActive = activePart === part;
          return (
            <button
              key={part}
              type="button"
              onClick={() => setActivePart(part)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium rounded-t-lg whitespace-nowrap shrink-0 min-h-[44px] transition-colors border-b-2 ${
                isActive
                  ? 'border-[#1E3A5F] dark:border-sky-400 text-[#1E3A5F] dark:text-sky-300 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
              <span>{title}</span>
            </button>
          );
        })}
      </div>

      {/* PART 1: STUDY MATERIAL */}
      {activePart === 1 && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Исторический контекст и ход событий
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-700 dark:text-slate-300">
                {topic.content.context}
              </p>
              <p className="mt-3 text-base leading-relaxed text-slate-700 dark:text-slate-300">
                {topic.content.courseOfEvents}
              </p>
            </div>

            <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Основные события и процессы
              </h3>
              <ul className="space-y-2 text-sm sm:text-base text-slate-700 dark:text-slate-300 list-disc list-inside">
                {topic.content.mainEvents.map((ev, i) => (
                  <li key={i} className="leading-relaxed">
                    {ev}
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  Причины
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc list-inside">
                  {topic.causes.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  Итоги и последствия
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 mb-2">
                  {topic.content.outcomes}
                </p>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc list-inside">
                  {topic.consequences.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Значение для последующего развития России
              </h3>
              <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                {topic.content.significance}
              </p>
            </div>
          </div>

          {/* Dates, Personalities, Concepts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Ключевые даты
              </h3>
              <div className="space-y-3 divide-y divide-slate-100 dark:divide-slate-800">
                {topic.keyDates.map((d, i) => (
                  <div key={i} className={i > 0 ? 'pt-3' : ''}>
                    <span className="font-mono-num text-sm font-bold text-[#991B1B] dark:text-rose-400">
                      {d.year}
                    </span>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                      {d.event}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Исторические личности
              </h3>
              <div className="space-y-3 divide-y divide-slate-100 dark:divide-slate-800">
                {topic.personalities.map((p, i) => (
                  <div key={i} className={i > 0 ? 'pt-3' : ''}>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {p.name}{' '}
                      {p.years && (
                        <span className="font-mono-num font-normal text-xs text-slate-500">
                          ({p.years})
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#1E3A5F] dark:text-sky-300 mt-0.5">{p.role}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {p.keyFacts.join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Термины и понятия
              </h3>
              <div className="space-y-3 divide-y divide-slate-100 dark:divide-slate-800">
                {topic.concepts.map((c, i) => (
                  <div key={i} className={i > 0 ? 'pt-3' : ''}>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {c.term}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {c.definition}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* EGE 2027 Guide Box */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Связь темы с ЕГЭ 2027 (Задания {topic.egeTasks.taskNumbers})
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Источник: {topic.source}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700 dark:text-slate-300">
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">Часть 1: </span>
                {topic.egeTasks.part1Focus}
              </div>
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">Часть 2: </span>
                {topic.egeTasks.part2Focus}
              </div>
            </div>
            {topic.egeTasks.typicalTraps.length > 0 && (
              <div className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300 pt-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Типичная ловушка ЕГЭ: {topic.egeTasks.typicalTraps.join(' ')}</span>
              </div>
            )}
          </div>

          {/* Optional AI Tutor Controls */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#991B1B] dark:text-rose-400" />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Интеллектуальный помощник по уроку (Gemini)
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleAskAi('explain_topic')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px]"
                >
                  Объяснить проще
                </button>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleAskAi('mnemonic')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px]"
                >
                  Как запомнить даты
                </button>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleAskAi('comparative_table')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px]"
                >
                  Сравнительная таблица
                </button>
              </div>
            </div>
            {aiLoading && (
              <p className="text-xs text-slate-500">Готовим пояснение…</p>
            )}
            {aiError && (
              <p className="text-xs text-amber-700 dark:text-amber-400">{aiError}</p>
            )}
            {aiResponse && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line">
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-2">
                  Создано ИИ-помощником · Материал требует проверки
                </p>
                {aiResponse}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleCompletePart1()}
              className="rounded-xl bg-[#1E3A5F] hover:bg-[#162C49] px-6 py-3 text-sm font-semibold text-white min-h-[44px]"
            >
              Перейти к проверке понимания →
            </button>
          </div>
        </div>
      )}

      {/* PART 2: COMPREHENSION CHECK */}
      {activePart === 2 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Проверка понимания исторических процессов
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Ответьте на {topic.comprehensionCheck.length} вопросов, чтобы убедиться в понимании причинно-следственных связей перед работой с карточками.
            </p>
          </div>

          {topic.comprehensionCheck.map((q, qIdx) => {
            const chosen = compAnswers[q.id];
            const isChecked = compChecked[q.id];
            const isCorrect = chosen === q.correctIndex;

            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
              >
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {qIdx + 1}. {q.question}
                </p>

                <div className="space-y-2">
                  {q.options.map((opt, idx) => {
                    let cls =
                      'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#1E3A5F]';
                    if (!isChecked && chosen === idx) {
                      cls = 'border-[#1E3A5F] bg-[#1E3A5F]/5 dark:bg-sky-900/20';
                    } else if (isChecked) {
                      if (idx === q.correctIndex) {
                        cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40';
                      } else if (chosen === idx) {
                        cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isChecked}
                        onClick={() => setCompAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                        className={`w-full text-left rounded-lg border px-4 py-2.5 text-sm transition-colors min-h-[44px] ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {!isChecked ? (
                  <button
                    type="button"
                    disabled={chosen === undefined}
                    onClick={() => void handleCheckComprehension(q.id)}
                    className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-white hover:bg-[#162C49] disabled:opacity-40 min-h-[40px]"
                  >
                    Проверить ответ
                  </button>
                ) : (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 text-sm space-y-1.5">
                    <div
                      className={`flex items-center gap-2 font-semibold ${
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Верно
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" /> Ошибка — разберите пояснение
                        </>
                      )}
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{q.explanation}</p>
                    {q.mnemonic && (
                      <p className="text-xs text-[#1E3A5F] dark:text-sky-300 font-medium">
                        Способ запоминания: {q.mnemonic}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                void markLessonPartCompleted(topic.id, 2);
                setActivePart(3);
              }}
              className="rounded-xl bg-[#1E3A5F] hover:bg-[#162C49] px-6 py-3 text-sm font-semibold text-white min-h-[44px]"
            >
              Перейти к карточкам Лейтнера →
            </button>
          </div>
        </div>
      )}

      {/* PART 3: LEITNER CARDS FOR THIS LESSON */}
      {activePart === 3 && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-[#1E3A5F] dark:text-sky-300" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Карточки Лейтнера по теме урока ({leitnerIdx + 1} из {topicCards.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Все ответы автоматически распределяют карточки по коробкам 1–5
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={aiCardsLoading}
              onClick={() => void handleGenerateAiCards()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#991B1B]" />
              {aiCardsLoading ? 'Создаём карточки…' : 'Добавить доп. карточки (ИИ)'}
            </button>
          </div>

          {aiCardsNotice && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {aiCardsNotice}
            </p>
          )}
          {aiError && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {aiError}
            </p>
          )}

          {topicCards[leitnerIdx] && (
            <InteractiveCardStage
              card={topicCards[leitnerIdx]}
              onSubmit={(isCorrect, confidence, userAns, elapsed) =>
                submitCardReview(topicCards[leitnerIdx].id, isCorrect, confidence, userAns, elapsed)
              }
              onNext={() => {
                if (leitnerIdx + 1 < topicCards.length) {
                  setLeitnerIdx(leitnerIdx + 1);
                } else {
                  void markLessonPartCompleted(topic.id, 3);
                  setActivePart(4);
                }
              }}
              isLast={leitnerIdx + 1 >= topicCards.length}
            />
          )}
        </div>
      )}

      {/* PART 4: 10-QUESTION CONTROL TEST */}
      {activePart === 4 && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ClipboardCheck className="w-5 h-5 text-[#991B1B] dark:text-rose-400" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Контрольный тест ({Math.min(testIdx + 1, controlTestCards.length)} из {controlTestCards.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Смешанные типы заданий по уроку и связанным событиям
                </p>
              </div>
            </div>
            <span className="font-mono-num text-sm font-semibold text-slate-700 dark:text-slate-300">
              Выполнено: {testResults.length}/{controlTestCards.length}
            </span>
          </div>

          {controlTestCards[testIdx] && (
            <InteractiveCardStage
              card={controlTestCards[testIdx]}
              onSubmit={async (isCorrect, confidence, userAns, elapsed) => {
                const res = await submitCardReview(
                  controlTestCards[testIdx].id,
                  isCorrect,
                  confidence,
                  userAns,
                  elapsed
                );
                setTestResults((prev) => [
                  ...prev,
                  {
                    cardId: controlTestCards[testIdx].id,
                    question: controlTestCards[testIdx].question,
                    isCorrect: res.effectiveCorrect,
                    newBox: res.newBox,
                    nextReview: res.nextReview,
                  },
                ]);
                return res;
              }}
              onNext={() => {
                if (testIdx + 1 < controlTestCards.length) {
                  setTestIdx(testIdx + 1);
                } else {
                  void markLessonPartCompleted(topic.id, 4);
                  void markLessonPartCompleted(topic.id, 5);
                  setActivePart(5);
                }
              }}
              isLast={testIdx + 1 >= controlTestCards.length}
            />
          )}
        </div>
      )}

      {/* PART 5: RESULT ANALYSIS */}
      {activePart === 5 && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Анализ результатов по теме «{topic.title}»
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Сводка усвоения, ошибок и графика интервального повторения
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500">Текущее усвоение</span>
                <p className="text-3xl font-bold font-mono-num text-[#1E3A5F] dark:text-sky-300">
                  {topicProgress?.masteryPercent ?? 0}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                <span className="text-xs text-slate-500">Устойчиво усвоено (Коробки 3–5)</span>
                <p className="mt-1 text-2xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
                  {masteredCards.length} карт.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                <span className="text-xs text-slate-500">Возвращено в Коробку 1</span>
                <p className="mt-1 text-2xl font-bold font-mono-num text-rose-700 dark:text-rose-400">
                  {returnedToBox1Cards.length} карт.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                <span className="text-xs text-slate-500">Всего попыток по теме</span>
                <p className="mt-1 text-2xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
                  {topicAttempts.length}
                </p>
              </div>
            </div>

            {returnedToBox1Cards.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  Карточки, требующие ближайшего повторения (Коробка 1):
                </h3>
                <ul className="space-y-2 text-sm">
                  {returnedToBox1Cards.map((c) => (
                    <li
                      key={c.id}
                      className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <span className="text-slate-800 dark:text-slate-200">{c.question}</span>
                      <span className="text-xs font-mono-num text-rose-700 dark:text-rose-400 shrink-0">
                        Ошибок: {c.incorrectCount} · Повтор: {new Date(c.nextReview).toLocaleDateString('ru-RU')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#1E3A5F] dark:text-sky-300" />
                План следующего повторения карточек темы:
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {topicCards.slice(0, 6).map((c) => (
                  <div key={c.id} className="px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs sm:text-sm">
                    <span className="truncate text-slate-700 dark:text-slate-300">{c.question}</span>
                    <span className="font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                      Коробка {c.box} · {new Date(c.nextReview).toLocaleDateString('ru-RU')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {matchingTable && returnedToBox1Cards.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  Рекомендуемая сравнительная таблица: {matchingTable.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">
                  {matchingTable.tip}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  void markLessonPartCompleted(topic.id, 5);
                  setView('course');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
              >
                <BookOpen className="w-4 h-4" />
                К списку уроков
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextTopic = topics.find((t) => t.order === topic.order + 1);
                  if (nextTopic) {
                    useAppStore.getState().openLesson(nextTopic.id);
                  } else {
                    setView('dashboard');
                  }
                }}
                className="rounded-xl bg-[#1E3A5F] hover:bg-[#162C49] px-6 py-2.5 text-sm font-semibold text-white min-h-[44px]"
              >
                Следующий урок курса →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
