import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ChevronRight, Layers } from 'lucide-react';
import { HISTORICAL_MODULES } from '../data/modules';
import { computeModuleProgress } from '../engine/adaptive';
import { useAppStore } from '../store/useAppStore';

export const CourseView: React.FC = () => {
  const { topics, cards, progress, settings, openLesson } = useAppStore();
  const [selectedModuleFilter, setSelectedModuleFilter] = useState<string>('all');

  const moduleSummaries = useMemo(
    () => computeModuleProgress(HISTORICAL_MODULES, topics, progress),
    [topics, progress]
  );

  const progressMap = useMemo(
    () => new Map(progress.map((p) => [p.topicId, p])),
    [progress]
  );

  const visibleModules = useMemo(() => {
    if (selectedModuleFilter === 'all') return moduleSummaries;
    return moduleSummaries.filter((m) => m.module.id === selectedModuleFilter);
  }, [moduleSummaries, selectedModuleFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Курс истории России для ЕГЭ 2027
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            11 последовательных модулей от восточных славян до XXI века · Каждый урок состоит из 5 частей
          </p>
        </div>
      </div>

      {/* Interactive Module Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setSelectedModuleFilter('all')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 min-h-[40px] transition-colors ${
            selectedModuleFilter === 'all'
              ? 'bg-[#1E3A5F] text-white'
              : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          Все 11 модулей
        </button>
        {HISTORICAL_MODULES.map((mod) => (
          <button
            key={mod.id}
            type="button"
            onClick={() => setSelectedModuleFilter(mod.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 min-h-[40px] transition-colors tabular-nums ${
              selectedModuleFilter === mod.id
                ? 'bg-[#1E3A5F] text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Модуль {mod.number}
          </button>
        ))}
      </div>

      {/* Modules List */}
      <div className="space-y-6">
        {visibleModules.map(({ module, masteryPercent, completedTopics, totalTopics }) => {
          const modTopics = topics
            .filter((t) => t.moduleId === module.id)
            .sort((a, b) => a.order - b.order);

          return (
            <section
              key={module.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#1E3A5F] dark:text-sky-300">
                      Модуль {module.number}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{module.period}</span>
                    <span aria-hidden="true">·</span>
                    <span>ФИПИ {module.codifierRange}</span>
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-slate-100">
                    {module.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
                    {module.summary}
                  </p>
                </div>

                <div className="shrink-0 sm:text-right">
                  <span className="text-lg font-bold font-mono-num text-[#1E3A5F] dark:text-sky-300">
                    {masteryPercent}%
                  </span>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {completedTopics} из {totalTopics} тем
                  </p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {modTopics.map((topic) => {
                  const p = progressMap.get(topic.id);
                  const topicMastery = p?.masteryPercent ?? 0;
                  const partsDone = p?.lessonPartsCompleted?.length ?? 0;
                  const topicCardsCount = cards.filter((c) => c.topicId === topic.id).length;
                  const isCurrent = settings.currentTopicId === topic.id;

                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => openLesson(topic.id)}
                      className="w-full text-left py-4 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg transition-colors flex items-center justify-between gap-4 min-h-[64px]"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono-num">Урок {topic.order}</span>
                          <span aria-hidden="true">·</span>
                          <span>{topic.period}</span>
                          <span aria-hidden="true">·</span>
                          <span>Код {topic.codifierCode}</span>
                          {isCurrent && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#991B1B] dark:text-rose-400">
                                Текущий урок
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {topic.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5" />
                            Частей пройдено: {partsDone}/5
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5" />
                            Карточек: {topicCardsCount}
                          </span>
                          <span>
                            {topic.verified ? 'Проверено ФИПИ' : 'Материал требует проверки'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="inline-flex items-center gap-1 text-sm font-bold font-mono-num text-slate-900 dark:text-slate-100">
                            {topicMastery >= 75 && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            )}
                            {topicMastery}%
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
