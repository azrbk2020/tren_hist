import React, { useMemo, useState } from 'react';
import { Award, Play } from 'lucide-react';
import { EGE_2027_STRUCTURE } from '../data/modules';
import { useAppStore } from '../store/useAppStore';
import { InteractiveCardStage } from './InteractiveCardStage';

export const EgeTrainerView: React.FC = () => {
  const { cards, submitCardReview } = useAppStore();
  const [partFilter, setPartFilter] = useState<'all' | 1 | 2>('all');
  const [practiceMode, setPracticeMode] = useState(false);
  const [practiceIdx, setPracticeIdx] = useState(0);

  const filteredTasks = useMemo(() => {
    if (partFilter === 'all') return EGE_2027_STRUCTURE;
    return EGE_2027_STRUCTURE.filter((t) => t.part === partFilter);
  }, [partFilter]);

  const egeCards = useMemo(() => {
    const pool = cards.filter(
      (c) =>
        c.egePart !== undefined ||
        c.cardType === 'ege_format' ||
        c.cardType === 'chronology' ||
        c.cardType === 'matching' ||
        c.cardType === 'source_analysis' ||
        c.cardType === 'map_question' ||
        c.cardType === 'culture_question' ||
        c.cardType === 'comparison'
    );
    if (partFilter === 'all') return pool;
    return pool.filter((c) => c.egePart === partFilter);
  }, [cards, partFilter]);

  if (practiceMode && egeCards[practiceIdx]) {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setPracticeMode(false)}
            className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            ← Вернуться к структуре ЕГЭ 2027
          </button>
          <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
            Задание {practiceIdx + 1} / {egeCards.length}
          </span>
        </div>

        <InteractiveCardStage
          card={egeCards[practiceIdx]}
          onSubmit={(isCorrect, confidence, userAns, elapsed) =>
            submitCardReview(egeCards[practiceIdx].id, isCorrect, confidence, userAns, elapsed)
          }
          onNext={() => {
            if (practiceIdx + 1 < egeCards.length) {
              setPracticeIdx(practiceIdx + 1);
            } else {
              setPracticeMode(false);
              setPracticeIdx(0);
            }
          }}
          isLast={practiceIdx + 1 >= egeCards.length}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Тренажёр ЕГЭ по истории 2027
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Актуальная структура экзамена: Часть 1 (задания 1–12) и Часть 2 (задания 13–21) с критериями ФИПИ и ловушками
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPracticeIdx(0);
            setPracticeMode(true);
          }}
          disabled={egeCards.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] px-5 py-3 text-sm font-semibold text-white min-h-[44px] whitespace-nowrap shrink-0"
        >
          <Play className="w-4 h-4 fill-current" />
          Тренировать задания ЕГЭ ({egeCards.length})
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
        {[
          { val: 'all' as const, label: 'Все задания (1–21)' },
          { val: 1 as const, label: 'Часть 1 (№ 1–12)' },
          { val: 2 as const, label: 'Часть 2 (№ 13–21)' },
        ].map((tab) => (
          <button
            key={String(tab.val)}
            type="button"
            onClick={() => setPartFilter(tab.val)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors min-h-[38px] whitespace-nowrap ${
              partFilter === tab.val
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Official Structure Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {filteredTasks.map((task) => (
          <div key={task.number} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono-num font-bold text-[#1E3A5F] dark:text-sky-300">
                  Задание № {task.number}
                </span>
                <span aria-hidden="true">·</span>
                <span>Часть {task.part}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Award className="w-3.5 h-3.5" />
                  Макс. баллов: {task.maxPoints}
                </span>
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {task.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {task.skillsChecked}
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                Типичная ловушка: {task.trapWarning}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
