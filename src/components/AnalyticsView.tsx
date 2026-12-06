import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Circle, Clock } from 'lucide-react';
import { HISTORICAL_MODULES } from '../data/modules';
import {
  computeCategoryBreakdown,
  computeModuleProgress,
  computeTopicMastery,
} from '../engine/adaptive';
import { useAppStore } from '../store/useAppStore';

export const AnalyticsView: React.FC = () => {
  const {
    topics,
    cards,
    attempts,
    progress,
    settings,
    openLesson,
    startTopicDrillSession,
  } = useAppStore();

  const now = new Date();

  const moduleSummaries = useMemo(
    () => computeModuleProgress(HISTORICAL_MODULES, topics, progress),
    [topics, progress]
  );

  const categoryStats = useMemo(
    () => computeCategoryBreakdown(cards, attempts),
    [cards, attempts]
  );

  const overallMastery = useMemo(() => {
    if (topics.length === 0) return 0;
    const sum = progress.reduce((acc, p) => acc + p.masteryPercent, 0);
    return Math.round(sum / topics.length);
  }, [progress, topics.length]);

  const avgResponseSec = useMemo(() => {
    if (attempts.length === 0) return '0.0';
    const avgMs =
      attempts.reduce((s, a) => s + a.responseTime, 0) / attempts.length;
    return (avgMs / 1000).toFixed(1);
  }, [attempts]);

  const boxDistribution = useMemo(() => {
    const arr = [0, 0, 0, 0, 0];
    for (const c of cards) {
      arr[Math.max(0, Math.min(4, c.box - 1))] += 1;
    }
    return arr;
  }, [cards]);

  // Last 7 days dynamics
  const dailyDynamics = useMemo(() => {
    const days: { date: string; label: string; correct: number; incorrect: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const isoPrefix = d.toISOString().slice(0, 10);
      const dayAttempts = attempts.filter((a) => a.timestamp.startsWith(isoPrefix));
      const correct = dayAttempts.filter((a) => a.isCorrect).length;
      days.push({
        date: isoPrefix,
        label: d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }),
        correct,
        incorrect: dayAttempts.length - correct,
      });
    }
    return days;
  }, [attempts, now]);

  const maxDailyTotal = Math.max(
    4,
    ...dailyDynamics.map((d) => d.correct + d.incorrect)
  );

  // Knowledge Heatmap analysis per topic
  const heatmapItems = useMemo(() => {
    const progMap = new Map(progress.map((p) => [p.topicId, p]));
    return topics.map((topic) => {
      const tCards = cards.filter((c) => c.topicId === topic.id);
      const tAttempts = attempts.filter((a) => a.topicId === topic.id);
      const analysis = computeTopicMastery(
        topic.id,
        tCards,
        tAttempts,
        progMap.get(topic.id),
        settings,
        now
      );
      return { topic, analysis };
    });
  }, [topics, cards, attempts, progress, settings, now]);

  const problematicTopics = useMemo(
    () =>
      heatmapItems
        .filter(
          (item) =>
            item.analysis.status === 'problematic' ||
            item.analysis.incorrectAttempts > 0
        )
        .sort((a, b) => a.analysis.masteryPercent - b.analysis.masteryPercent)
        .slice(0, 6),
    [heatmapItems]
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Аналитика и карта знаний
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Объективная оценка усвоения без завышения: учитываются глубина коробок Лейтнера, ошибки, неуверенность и давность повторения
        </p>
      </div>

      {/* Top Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Общий прогресс курса</span>
          <p className="mt-2 text-3xl font-bold font-mono-num text-[#1E3A5F] dark:text-sky-300">
            {overallMastery}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Всего ответов</span>
          <p className="mt-2 text-3xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
            {attempts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Среднее время ответа</span>
          <p className="mt-2 text-3xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
            {avgResponseSec} с
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Карточек в Коробке 5</span>
          <p className="mt-2 text-3xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
            {boxDistribution[4]}
          </p>
        </div>
      </section>

      {/* Knowledge Heatmap */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Тепловая карта знаний по всем темам курса
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Нажмите на любую ячейку, чтобы перейти к уроку и закрыть пробелы
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-medium">
              <AlertTriangle className="w-3.5 h-3.5" /> Проблемная тема
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
              <Clock className="w-3.5 h-3.5" /> В процессе изучения
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Хорошо усвоено
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
              <Circle className="w-3.5 h-3.5" /> Не начато
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {heatmapItems.map(({ topic, analysis }) => {
            let styleClass =
              'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 text-slate-700 dark:text-slate-300';
            let statusText = 'Не начато';
            let StatusIcon = Circle;

            if (analysis.status === 'problematic') {
              styleClass =
                'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-950 dark:text-rose-100';
              statusText = 'Проблема';
              StatusIcon = AlertTriangle;
            } else if (analysis.status === 'learning') {
              styleClass =
                'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 text-amber-950 dark:text-amber-100';
              statusText = 'Изучается';
              StatusIcon = Clock;
            } else if (analysis.status === 'mastered') {
              styleClass =
                'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-100';
              statusText = 'Усвоено';
              StatusIcon = CheckCircle2;
            }

            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => openLesson(topic.id)}
                className={`text-left rounded-lg border p-3.5 transition-colors hover:opacity-90 min-h-[76px] flex flex-col justify-between ${styleClass}`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-num opacity-80">
                    {topic.codifierCode} · {topic.period}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <StatusIcon className="w-3.5 h-3.5" />
                    {statusText}
                  </span>
                </div>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <p className="text-sm font-semibold leading-snug line-clamp-2">
                    {topic.title}
                  </p>
                  <span className="font-mono-num text-sm font-bold shrink-0">
                    {analysis.masteryPercent}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Category Breakdown + 7-day Dynamics */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Усвоение по типам исторических знаний
          </h2>
          <div className="space-y-4">
            {categoryStats.map((cat) => (
              <div key={cat.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {cat.label}
                  </span>
                  <span className="font-mono-num text-xs text-slate-600 dark:text-slate-400">
                    Усвоение {cat.masteryPercent}% · Точность {cat.accuracyPercent}% ({cat.correctAttempts}/{cat.totalAttempts})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#1E3A5F] dark:bg-sky-400"
                    style={{ width: `${cat.masteryPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Динамика ответов за 7 дней
            </h2>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">Верные</span>
              <span className="text-rose-700 dark:text-rose-400 font-medium">Ошибки</span>
            </div>
          </div>

          <div className="pt-2">
            <svg viewBox="0 0 420 170" className="w-full h-44">
              {dailyDynamics.map((d, idx) => {
                const x = 18 + idx * 58;
                const correctH = Math.round((d.correct / maxDailyTotal) * 110);
                const incorrectH = Math.round((d.incorrect / maxDailyTotal) * 110);
                const baseY = 135;

                return (
                  <g key={d.date}>
                    {/* Track */}
                    <rect x={x} y={25} width={28} height={110} rx={4} fill="currentColor" className="text-slate-100 dark:text-slate-800" />
                    {/* Correct bar */}
                    {correctH > 0 && (
                      <rect
                        x={x}
                        y={baseY - correctH}
                        width={28}
                        height={correctH}
                        rx={3}
                        fill="#059669"
                      />
                    )}
                    {/* Incorrect bar stacked on top */}
                    {incorrectH > 0 && (
                      <rect
                        x={x}
                        y={baseY - correctH - incorrectH}
                        width={28}
                        height={incorrectH}
                        rx={3}
                        fill="#DC2626"
                      />
                    )}
                    <text
                      x={x + 14}
                      y={154}
                      textAnchor="middle"
                      fontSize="10"
                      className="fill-slate-500 dark:fill-slate-400 font-mono-num"
                    >
                      {d.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </section>

      {/* Progress by 11 Historical Periods + Problematic Topics */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Прогресс по историческим периодам
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {moduleSummaries.map((m) => (
              <div key={m.module.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {m.module.number}. {m.module.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{m.module.period}</p>
                </div>
                <span className="font-mono-num font-bold text-[#1E3A5F] dark:text-sky-300 shrink-0">
                  {m.masteryPercent}%
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Наиболее проблемные темы для доработки
          </h2>
          {problematicTopics.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Проблемные темы появятся здесь, как только статистика выявит ошибки или низкую устойчивость знаний.
            </p>
          ) : (
            <div className="space-y-3">
              {problematicTopics.map(({ topic, analysis }) => (
                <div
                  key={topic.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {topic.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      Ошибок: {analysis.incorrectAttempts} · Усвоение: {analysis.masteryPercent}% · {analysis.weakAreas.join(', ') || 'нужно повторение'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void startTopicDrillSession(topic.id)}
                    className="rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] px-3 py-1.5 text-xs font-medium text-white shrink-0 min-h-[36px]"
                  >
                    Отработать
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
