import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { InteractiveCardStage } from './InteractiveCardStage';

export const SessionView: React.FC = () => {
  const {
    activeSession,
    activeSessionBreakdown,
    cards,
    topics,
    submitCardReview,
    completeActiveSession,
    setView,
  } = useAppStore();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setCurrentIndex(0);
    setElapsedSeconds(0);
    setFinished(false);
  }, [activeSession?.id]);

  useEffect(() => {
    if (finished || !activeSession) return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [finished, activeSession]);

  const sessionCards = useMemo(() => {
    if (!activeSession) return [];
    const cardMap = new Map(cards.map((c) => [c.id, c]));
    return activeSession.cards
      .map((id) => cardMap.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [activeSession, cards]);

  if (!activeSession || sessionCards.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
        <p className="text-base text-slate-700 dark:text-slate-300">
          Учебная сессия ещё не сформирована.
        </p>
        <button
          type="button"
          onClick={() => setView('dashboard')}
          className="rounded-lg bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-white"
        >
          Вернуться на главную
        </button>
      </div>
    );
  }

  const currentCard = sessionCards[currentIndex];
  const currentTopic = topics.find((t) => t.id === currentCard?.topicId);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (finished) {
    const totalDone = activeSession.correctAnswers + activeSession.incorrectAnswers;
    const accuracy =
      totalDone > 0 ? Math.round((activeSession.correctAnswers / totalDone) * 100) : 0;

    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-7 h-7" />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Учебная сессия завершена
          </h1>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <span className="text-xs text-slate-500">Заданий выполнено</span>
            <p className="mt-1 text-2xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
              {sessionCards.length}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <span className="text-xs text-slate-500">Точность</span>
            <p className="mt-1 text-2xl font-bold font-mono-num text-[#1E3A5F] dark:text-sky-300">
              {accuracy}%
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <span className="text-xs text-slate-500">Верно / ошибки</span>
            <p className="mt-1 text-2xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
              {activeSession.correctAnswers} / {activeSession.incorrectAnswers}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <span className="text-xs text-slate-500">Время</span>
            <p className="mt-1 text-2xl font-bold font-mono-num text-slate-900 dark:text-slate-100">
              {formatDuration(elapsedSeconds)}
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Все результаты автоматически сохранены в локальной базе данных (IndexedDB). Карточки с ошибками перенесены в Коробку 1 и появятся в следующей ежедневной сессии.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="rounded-xl bg-[#1E3A5F] hover:bg-[#162C49] px-6 py-3 text-sm font-semibold text-white min-h-[44px]"
          >
            На главную панель
          </button>
          <button
            type="button"
            onClick={() => setView('analytics')}
            className="rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
          >
            Открыть аналитику
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setView('dashboard')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="w-4 h-4" />
          Завершить позже
        </button>

        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 font-mono-num">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-slate-400" />
            {formatDuration(elapsedSeconds)}
          </span>
          <span>
            Задание {currentIndex + 1} / {sessionCards.length}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-[#1E3A5F] dark:bg-sky-400 transition-all duration-200"
            style={{
              width: `${Math.round(((currentIndex + 1) / sessionCards.length) * 100)}%`,
            }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Тема: {currentTopic?.title ?? 'Повторение'}</span>
          {activeSessionBreakdown?.backlogSmoothed && (
            <span>Очередь пропусков равномерно сглажена</span>
          )}
        </div>
      </div>

      {currentCard && (
        <InteractiveCardStage
          card={currentCard}
          onSubmit={(isCorrect, confidence, userAns, elapsed) =>
            submitCardReview(currentCard.id, isCorrect, confidence, userAns, elapsed)
          }
          onNext={() => {
            if (currentIndex + 1 < sessionCards.length) {
              setCurrentIndex(currentIndex + 1);
            } else {
              void completeActiveSession(elapsedSeconds);
              setFinished(true);
            }
          }}
          isLast={currentIndex + 1 >= sessionCards.length}
        />
      )}
    </div>
  );
};
