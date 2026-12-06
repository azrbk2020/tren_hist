import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Flame,
  Play,
  Table2,
  Target,
  XCircle,
} from 'lucide-react';
import { COMPARATIVE_TABLES, HISTORICAL_MODULES } from '../data/modules';
import { computeModuleProgress, detectWeakThematicGroups } from '../engine/adaptive';
import { isCardDue } from '../engine/leitner';
import { buildDailySession } from '../engine/session';
import { useAppStore } from '../store/useAppStore';
import { SessionDuration } from '../types/models';
import { PWAInstallButton } from './PWAInstallButton';

const DURATIONS: SessionDuration[] = [10, 20, 30, 45, 60];

export const DashboardView: React.FC = () => {
  const {
    topics,
    cards,
    attempts,
    progress,
    settings,
    startDailySession,
    openLesson,
    setView,
    updateSettings,
  } = useAppStore();

  const [openTableId, setOpenTableId] = useState<string | null>(null);

  const now = new Date();
  const currentTopic =
    topics.find((t) => t.id === settings.currentTopicId) ?? topics[0];
  const currentModule =
    HISTORICAL_MODULES.find((m) => m.id === currentTopic?.moduleId) ??
    HISTORICAL_MODULES[0];

  const moduleSummaries = useMemo(
    () => computeModuleProgress(HISTORICAL_MODULES, topics, progress),
    [topics, progress]
  );

  const overallMastery = useMemo(() => {
    if (progress.length === 0) return 0;
    const sum = progress.reduce((acc, p) => acc + p.masteryPercent, 0);
    return Math.round(sum / Math.max(1, topics.length));
  }, [progress, topics.length]);

  const completedTopicsCount = useMemo(
    () =>
      progress.filter(
        (p) => p.lessonPartsCompleted.length >= 4 || p.masteryPercent >= 75
      ).length,
    [progress]
  );

  const boxCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const c of cards) {
      counts[Math.max(0, Math.min(4, c.box - 1))] += 1;
    }
    return counts;
  }, [cards]);

  const dueTodayCount = useMemo(() => {
    const dueBoxes = cards.filter(
      (c) => (c.box === 1 && c.lastReview !== null) || isCardDue(c, now)
    );
    return dueBoxes.length;
  }, [cards, now]);

  const sessionPreview = useMemo(
    () => buildDailySession(cards, topics, progress, settings, now),
    [cards, topics, progress, settings, now]
  );

  const totalCorrect = useMemo(
    () => attempts.filter((a) => a.isCorrect).length,
    [attempts]
  );
  const totalIncorrect = attempts.length - totalCorrect;

  const weakTopics = useMemo(() => {
    const topicMap = new Map(topics.map((t) => [t.id, t]));
    return progress
      .filter(
        (p) =>
          p.incorrectAttempts > 0 &&
          (p.weakAreas.length > 0 || p.masteryPercent < 60)
      )
      .sort((a, b) => a.masteryPercent - b.masteryPercent)
      .slice(0, 4)
      .map((p) => ({
        progress: p,
        topic: topicMap.get(p.topicId),
      }))
      .filter((x) => Boolean(x.topic));
  }, [progress, topics]);

  const weakGroups = useMemo(() => detectWeakThematicGroups(cards), [cards]);
  const activeComparativeTable = COMPARATIVE_TABLES.find(
    (t) =>
      t.id === openTableId ||
      (weakGroups[0] && t.thematicGroup === weakGroups[0].thematicGroup)
  );

  const recommendations = useMemo(() => {
    const list: string[] = [];
    if (dueTodayCount > 0) {
      list.push(
        `К повторению сегодня готово ${dueTodayCount} карточек. Алгоритм отобрал оптимальные ${sessionPreview.session.cards.length} заданий на ${settings.dailyDurationMinutes} мин.`
      );
    } else {
      list.push(
        `Начните с изучения урока «${currentTopic?.title}» и отработки его карточек в Коробках 1–5.`
      );
    }
    if (weakGroups.length > 0) {
      list.push(
        `Обнаружены повторяющиеся ошибки в группе тем «${weakGroups[0].thematicGroup === 'early_princes' ? 'Первые русские князья' : weakGroups[0].thematicGroup === 'palace_coups' ? 'Дворцовые перевороты' : weakGroups[0].thematicGroup === 'reforms_19c' ? 'Реформы и контрреформы XIX в.' : 'Ключевые сражения ВОВ'}». Изучите сравнительную таблицу ниже.`
      );
    }
    if (sessionPreview.backlogSmoothed) {
      list.push(
        'Очередь пропущенных дней распределена равномерно, чтобы избежать перегрузки за один день.'
      );
    }
    if (list.length < 2) {
      list.push(
        'Регулярно решайте задания части 2 (№ 18, 20, 21) в тренажёре ЕГЭ 2027 для выхода на 90–100 баллов.'
      );
    }
    return list;
  }, [
    dueTodayCount,
    sessionPreview,
    settings.dailyDurationMinutes,
    currentTopic?.title,
    weakGroups,
  ]);

  const currentModuleSummary = moduleSummaries.find(
    (m) => m.module.id === currentModule?.id
  );

  return (
    <div className="space-y-8">
      {/* Primary Hero Anchor: Current Module + Main CTA "НАЧАТЬ ЗАНЯТИЕ" */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-[#1E3A5F] dark:text-sky-300">
                  Модуль {currentModule.number} из {HISTORICAL_MODULES.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>{currentModule.period}</span>
                <span aria-hidden="true">·</span>
                <span>Кодификатор ФИПИ {currentModule.codifierRange}</span>
              </div>

              <h1 className="mt-2.5 text-2xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100 leading-tight text-balance">
                {currentModule.title}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Текущий урок: <span className="font-semibold text-slate-900 dark:text-slate-100">{currentTopic?.title}</span>.{' '}
                {currentModule.summary}
              </p>
            </div>

            <div className="space-y-4">
              {/* Session Duration Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                  Длительность занятия:
                </span>
                <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  {DURATIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => void updateSettings({ dailyDurationMinutes: mins })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums min-h-[36px] ${
                        settings.dailyDurationMinutes === mins
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {mins} мин
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void startDailySession()}
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] px-6 py-3.5 text-sm font-semibold text-white transition-colors min-h-[48px] whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  НАЧАТЬ ЗАНЯТИЕ
                </button>
                {currentTopic && (
                  <button
                    type="button"
                    onClick={() => openLesson(currentTopic.id)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-5 py-3.5 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors min-h-[48px] whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4" />
                    Открыть конспект урока
                  </button>
                )}
                <PWAInstallButton />
              </div>
            </div>
          </div>

          {/* Right Column: Today's Adaptive Plan & Streak */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-5 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                План сегодняшней сессии
              </span>
              <span className="text-xs font-mono-num font-semibold text-[#1E3A5F] dark:text-sky-300">
                {sessionPreview.session.cards.length} заданий · {settings.dailyDurationMinutes} мин
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Ожидают повторения сегодня</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {dueTodayCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Коробка 1 и работа над ошибками</span>
                <span className="font-mono-num font-semibold text-rose-700 dark:text-rose-400">
                  {sessionPreview.counts.box1AndErrors}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Просроченные карточки (коробки 2–5)</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {sessionPreview.counts.overdueReview}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Новые карточки текущего урока</span>
                <span className="font-mono-num font-semibold text-[#1E3A5F] dark:text-sky-300">
                  {sessionPreview.counts.currentLessonNew}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Задания ЕГЭ и сквозные эпохи</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {sessionPreview.counts.egeAndCrossEra}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Прогресс модуля:</span>
              <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {currentModuleSummary?.masteryPercent ?? 0}% ({currentModuleSummary?.completedTopics ?? 0}/{currentModuleSummary?.totalTopics ?? 0} тем)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Core KPI Metrics Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Прогресс курса</span>
            <Target className="w-4 h-4 text-[#1E3A5F] dark:text-sky-300" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
            {completedTopicsCount} / {topics.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            тематических уроков пройдено
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Общее усвоение</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
            {overallMastery}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            индекс устойчивых знаний
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Верные / ошибки</span>
            <XCircle className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
            <span className="text-emerald-700 dark:text-emerald-400">{totalCorrect}</span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="text-rose-700 dark:text-rose-400">{totalIncorrect}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            точность {attempts.length > 0 ? Math.round((totalCorrect / attempts.length) * 100) : 0}% за всё время
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Серия занятий</span>
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
            {settings.streakDays} дн.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            непрерывной подготовки
          </p>
        </div>
      </section>

      {/* Leitner 5 Boxes Distribution */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Распределение карточек по коробкам Лейтнера
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Всего в базе {cards.length} карточек · Интервалы можно изменить в настройках
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView('analytics')}
            className="text-xs font-medium text-[#1E3A5F] dark:text-sky-300 hover:underline inline-flex items-center gap-1"
          >
            Подробная аналитика <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { box: 1, label: 'Коробка 1', interval: `${settings.leitnerIntervals.box1} дн.`, desc: 'Новые и ошибки' },
            { box: 2, label: 'Коробка 2', interval: `${settings.leitnerIntervals.box2} дн.`, desc: 'Первичное закрепление' },
            { box: 3, label: 'Коробка 3', interval: `${settings.leitnerIntervals.box3} дн.`, desc: 'Средняя устойчивость' },
            { box: 4, label: 'Коробка 4', interval: `${settings.leitnerIntervals.box4} дн.`, desc: 'Уверенное знание' },
            { box: 5, label: 'Коробка 5', interval: `${settings.leitnerIntervals.box5} дн.`, desc: 'Долговременная память' },
          ].map((item, idx) => {
            const count = boxCounts[idx];
            const pct = cards.length > 0 ? Math.round((count / cards.length) * 100) : 0;
            return (
              <div
                key={item.box}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{item.label}</span>
                  <span className="font-mono-num">{item.interval}</span>
                </div>
                <p className="mt-2 text-2xl font-bold font-mono-num text-[#1E3A5F] dark:text-sky-300">
                  {count}
                </p>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-[#1E3A5F] dark:bg-sky-400 transition-all"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Weak Topics + System Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Слабые исторические темы
            </h2>
            <button
              type="button"
              onClick={() => setView('course')}
              className="text-xs font-medium text-[#1E3A5F] dark:text-sky-300 hover:underline"
            >
              Весь курс
            </button>
          </div>

          {weakTopics.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-5 text-sm text-slate-600 dark:text-slate-400">
              Систематических пробелов пока не зафиксировано. После первых ошибок алгоритм автоматически выделит проблемные темы и подберёт усиленное повторение.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {weakTopics.map(({ progress: p, topic }) => (
                <div key={p.topicId} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {topic?.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Усвоение {p.masteryPercent}% · Ошибок: {p.incorrectAttempts} · {p.weakAreas.join(', ') || 'требуется повторение'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLesson(p.topicId)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 min-h-[36px]"
                  >
                    Повторить
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <CalendarClock className="w-5 h-5 text-[#1E3A5F] dark:text-sky-300" />
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Рекомендации системы
              </h2>
            </div>
            <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
              {recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="font-mono-num text-xs font-semibold text-[#1E3A5F] dark:text-sky-300 mt-0.5">
                    0{i + 1}.
                  </span>
                  <span className="leading-relaxed">{rec}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
            {COMPARATIVE_TABLES.map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => setOpenTableId(openTableId === ct.id ? null : ct.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[36px]"
              >
                <Table2 className="w-3.5 h-3.5" />
                {ct.title.replace('Сравнительная таблица: ', '')}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Auto-surfaced or User-selected Comparative Table */}
      {activeComparativeTable && (openTableId || weakGroups.length > 0) && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {activeComparativeTable.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeComparativeTable.subtitle}
              </p>
            </div>
            {openTableId && (
              <button
                type="button"
                onClick={() => setOpenTableId(null)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Скрыть таблицу
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {activeComparativeTable.headers.map((h, i) => (
                    <th key={i} className="py-2.5 px-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeComparativeTable.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`py-2.5 px-3 align-top ${
                          cIdx === 0 ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'
                        } ${cIdx === 1 ? 'font-mono-num whitespace-nowrap' : ''}`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-[#1E3A5F] dark:text-sky-300 font-medium">
            Совет для запоминания: {activeComparativeTable.tip}
          </p>
        </section>
      )}
    </div>
  );
};
