import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { ConfidenceRating, LearningCard } from '../types/models';
import { LeitnerTransitionResult } from '../engine/leitner';
import { HistoricalMapSvg } from './HistoricalMapSvg';

interface Props {
  card: LearningCard;
  onSubmit: (
    isObjectivelyCorrect: boolean,
    confidence: ConfidenceRating,
    userAnswer: string,
    responseTimeMs: number
  ) => Promise<LeitnerTransitionResult>;
  onNext: () => void;
  isLast: boolean;
}

const CARD_TYPE_LABELS: Record<LearningCard['cardType'], string> = {
  qa: 'Вопрос — ответ',
  date_to_event: 'Дата → событие',
  event_to_date: 'Событие → дата',
  personality: 'Историческая личность',
  term: 'Исторический термин',
  chronology: 'Хронологическая последовательность',
  cause_effect: 'Причина и следствие',
  matching: 'Установление соответствия',
  comparison: 'Сравнение (ЕГЭ № 20)',
  source_analysis: 'Исторический источник',
  figure_by_description: 'Личность по описанию',
  map_question: 'Историческая карта',
  culture_question: 'Памятник культуры',
  ege_format: 'Задание формата ЕГЭ',
};

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 100000;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Ensure order isn't already identical when length >= 2
  if (copy.length >= 2 && copy.every((v, idx) => v === arr[idx])) {
    [copy[0], copy[1]] = [copy[1], copy[0]];
  }
  return copy;
}

export const InteractiveCardStage: React.FC<Props> = ({ card, onSubmit, onNext, isLast }) => {
  const startTimeRef = useRef<number>(Date.now());
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [textAnswer, setTextAnswer] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [objectiveCheck, setObjectiveCheck] = useState<boolean | null>(null);
  const [transitionResult, setTransitionResult] = useState<LeitnerTransitionResult | null>(null);

  // Chronology state
  const [orderedItems, setOrderedItems] = useState<string[]>([]);

  // Matching state: maps leftIndex -> chosen right string
  const [matchingMap, setMatchingMap] = useState<Record<number, string>>({});

  // Optional AI explanation
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const shuffledMatchingRight = useMemo(() => {
    if (!card.matchingRight) return [];
    return deterministicShuffle(card.matchingRight, card.id);
  }, [card.id, card.matchingRight]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    setSelectedOption(null);
    setTextAnswer('');
    setRevealed(false);
    setObjectiveCheck(null);
    setTransitionResult(null);
    setAiNote(null);
    setAiError(null);
    setMatchingMap({});
    if (card.cardType === 'chronology' && card.itemsToOrder) {
      setOrderedItems(deterministicShuffle(card.itemsToOrder, card.id));
    } else {
      setOrderedItems([]);
    }
  }, [card]);

  const moveChronologyItem = (index: number, delta: -1 | 1) => {
    if (revealed) return;
    const target = index + delta;
    if (target < 0 || target >= orderedItems.length) return;
    const next = [...orderedItems];
    [next[index], next[target]] = [next[target], next[index]];
    setOrderedItems(next);
  };

  const handleCheckObjective = () => {
    if (card.options && card.correctOptionIndex !== undefined) {
      if (selectedOption === null) return;
      setObjectiveCheck(selectedOption === card.correctOptionIndex);
      setRevealed(true);
      return;
    }

    if (card.cardType === 'chronology' && card.itemsToOrder) {
      const isRight = orderedItems.every((item, idx) => item === card.itemsToOrder![idx]);
      setObjectiveCheck(isRight);
      setRevealed(true);
      return;
    }

    if (card.cardType === 'matching' && card.matchingLeft && card.matchingRight) {
      const isRight = card.matchingLeft.every(
        (_left, idx) => matchingMap[idx] === card.matchingRight![idx]
      );
      setObjectiveCheck(isRight);
      setRevealed(true);
      return;
    }

    // Open-ended recall / Part 2 card: reveal answer for self-evaluation
    setObjectiveCheck(null);
    setRevealed(true);
  };

  const handleRate = async (confidence: ConfidenceRating) => {
    if (transitionResult) return;
    const elapsed = Date.now() - startTimeRef.current;

    // If objective check exists and failed, enforce objective failure
    const isObjectivelyCorrect =
      objectiveCheck !== null
        ? objectiveCheck
        : confidence === 'confident' || confidence === 'doubtful';

    let userSummary = textAnswer.trim();
    if (card.options && selectedOption !== null) {
      userSummary = card.options[selectedOption] ?? '';
    } else if (card.cardType === 'chronology') {
      userSummary = orderedItems.join(' -> ');
    } else if (card.cardType === 'matching' && card.matchingLeft) {
      userSummary = card.matchingLeft.map((l, i) => `${l}: ${matchingMap[i] ?? '—'}`).join('; ');
    }
    if (!userSummary) {
      userSummary = confidence;
    }

    const res = await onSubmit(isObjectivelyCorrect, confidence, userSummary, elapsed);
    setTransitionResult(res);
  };

  const handleAskAiMistake = async (mode: 'analyze_mistake' | 'check_ege_part2') => {
    setAiLoading(true);
    setAiError(null);
    try {
      const userAns =
        card.options && selectedOption !== null
          ? card.options[selectedOption]
          : textAnswer || 'Затрудняюсь ответить';
      const resp = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          topicTitle: CARD_TYPE_LABELS[card.cardType],
          question: card.question,
          userAnswer: userAns,
          correctAnswer: card.answer,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || 'ИИ-помощник временно недоступен.');
      } else {
        setAiNote(data.text);
      }
    } catch {
      setAiError('Нет подключения к серверу. Вы можете продолжать заниматься офлайн.');
    } finally {
      setAiLoading(false);
    }
  };

  const canCheck =
    card.options
      ? selectedOption !== null
      : card.cardType === 'matching' && card.matchingLeft
      ? Object.keys(matchingMap).length === card.matchingLeft.length
      : true;

  const isObjectiveFormat =
    Boolean(card.options) || card.cardType === 'chronology' || card.cardType === 'matching';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7">
      {/* Unboxed clean metadata line (Zero-pill discipline) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-[#1E3A5F] dark:text-sky-300">
            {CARD_TYPE_LABELS[card.cardType]}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Коробка {card.box} из 5</span>
          {card.egeNumber && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">ЕГЭ № {card.egeNumber} (Часть {card.egePart})</span>
            </>
          )}
        </div>
        <span
          className={
            card.verified
              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
              : 'text-amber-700 dark:text-amber-400 font-medium'
          }
        >
          {card.verified
            ? card.verificationStatus === 'fipi'
              ? 'ФИПИ · Проверено'
              : 'Проверено'
            : 'Материал требует проверки'}
        </span>
      </div>

      {/* Optional Historical Map */}
      {card.mapSvgKey && (
        <div className="mt-5">
          <HistoricalMapSvg mapKey={card.mapSvgKey} />
        </div>
      )}

      {/* Optional Source Excerpt */}
      {card.sourceExcerpt && (
        <blockquote className="mt-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 text-sm italic leading-relaxed text-slate-700 dark:text-slate-200">
          {card.sourceExcerpt}
        </blockquote>
      )}

      {/* Question */}
      <h2 className="mt-5 text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
        {card.question}
      </h2>

      {/* Interactive Input Area */}
      {card.options && (
        <div className="mt-5 space-y-2.5">
          {card.options.map((opt, idx) => {
            const isSelected = selectedOption === idx;
            const isCorrectOpt = card.correctOptionIndex === idx;
            let optStyle =
              'border-slate-200 dark:border-slate-700 hover:border-[#1E3A5F] dark:hover:border-sky-400 bg-white dark:bg-slate-900';

            if (!revealed && isSelected) {
              optStyle =
                'border-[#1E3A5F] dark:border-sky-400 bg-[#1E3A5F]/5 dark:bg-sky-900/20';
            } else if (revealed) {
              if (isCorrectOpt) {
                optStyle =
                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100';
              } else if (isSelected && !isCorrectOpt) {
                optStyle =
                  'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={revealed}
                onClick={() => setSelectedOption(idx)}
                className={`w-full text-left rounded-lg border px-4 py-3 text-sm transition-colors flex items-start gap-3 min-h-[44px] ${optStyle}`}
              >
                <span className="font-mono-num text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5 shrink-0">
                  {idx + 1}.
                </span>
                <span className="leading-relaxed">{opt}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Chronology Ordering */}
      {card.cardType === 'chronology' && orderedItems.length > 0 && (
        <div className="mt-5 space-y-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Переместите события от самого раннего (вверху) к самому позднему (внизу):
          </p>
          {orderedItems.map((item, idx) => (
            <div
              key={item}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-3 text-sm text-slate-800 dark:text-slate-100">
                <span className="font-mono-num text-xs font-semibold text-[#1E3A5F] dark:text-sky-300">
                  {idx + 1}.
                </span>
                <span>{item}</span>
              </div>
              {!revealed && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveChronologyItem(idx, -1)}
                    className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-30 min-h-[40px] min-w-[40px] flex items-center justify-center"
                    aria-label="Вверх"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedItems.length - 1}
                    onClick={() => moveChronologyItem(idx, 1)}
                    className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-30 min-h-[40px] min-w-[40px] flex items-center justify-center"
                    aria-label="Вниз"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Matching Pairs */}
      {card.cardType === 'matching' && card.matchingLeft && card.matchingRight && (
        <div className="mt-5 space-y-3">
          {card.matchingLeft.map((leftItem, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-center rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-slate-50/70 dark:bg-slate-800/40"
            >
              <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {idx + 1}. {leftItem}
              </div>
              <select
                disabled={revealed}
                value={matchingMap[idx] ?? ''}
                onChange={(e) => setMatchingMap((prev) => ({ ...prev, [idx]: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 min-h-[44px]"
              >
                <option value="">Выберите соответствие…</option>
                {shuffledMatchingRight.map((rightOpt, rIdx) => (
                  <option key={rIdx} value={rightOpt}>
                    {rightOpt}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* Open-ended Answer Textarea */}
      {!isObjectiveFormat && (
        <div className="mt-5">
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Ваш ответ (для самопроверки или разбора по критериям ЕГЭ):
          </label>
          <textarea
            rows={3}
            disabled={revealed}
            value={textAnswer}
            onChange={(e) => setTextAnswer(e.target.value)}
            placeholder="Впишите дату, термин, личность или развёрнутый тезис…"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1E3A5F]"
          />
        </div>
      )}

      {/* Action: Check / Show Answer */}
      {!revealed && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!canCheck}
            onClick={handleCheckObjective}
            className="rounded-lg bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#162C49] disabled:opacity-40 transition-colors min-h-[44px]"
          >
            {isObjectiveFormat ? 'Проверить ответ' : 'Показать эталонный ответ'}
          </button>
        </div>
      )}

      {/* Revealed Answer & Rich Explanation */}
      {revealed && (
        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
          {objectiveCheck !== null && (
            <div
              className={`flex items-center gap-2.5 text-sm font-semibold ${
                objectiveCheck
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {objectiveCheck ? (
                <>
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Ответ верный! Оцените степень вашей уверенности ниже.</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 shrink-0" />
                  <span>Допущена ошибка. Разберите объяснение — карточка вернётся в Коробку 1.</span>
                </>
              )}
            </div>
          )}

          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-2.5 text-sm">
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Правильный ответ: </span>
              <span className="text-slate-800 dark:text-slate-200">{card.answer}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Объяснение и контекст: </span>
              <span className="text-slate-700 dark:text-slate-300">{card.explanation}</span>
            </div>
            {card.errorReasonHint && (
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">Типичная причина ошибки: </span>
                <span className="text-slate-700 dark:text-slate-300">{card.errorReasonHint}</span>
              </div>
            )}
            {card.mnemonic && (
              <div>
                <span className="font-semibold text-[#1E3A5F] dark:text-sky-300">Как запомнить: </span>
                <span className="text-slate-700 dark:text-slate-300">{card.mnemonic}</span>
              </div>
            )}
            {card.trapNote && (
              <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Ловушка ЕГЭ: {card.trapNote}</span>
              </div>
            )}
            {card.egeCriteria && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  Критерии оценивания ФИПИ (Часть 2):
                </p>
                <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                  {card.egeCriteria.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
              Источник: {card.source}
            </p>
          </div>

          {/* Optional AI Assistant button for mistakes or Part 2 review */}
          <div className="flex flex-wrap items-center gap-2">
            {(objectiveCheck === false || card.egePart === 2) && (
              <button
                type="button"
                disabled={aiLoading}
                onClick={() =>
                  void handleAskAiMistake(
                    card.egePart === 2 && textAnswer.trim().length > 10
                      ? 'check_ege_part2'
                      : 'analyze_mistake'
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#991B1B] dark:text-rose-400" />
                {aiLoading
                  ? 'Запрос к ИИ-преподавателю…'
                  : card.egePart === 2 && textAnswer.trim().length > 10
                  ? 'Проверить мой ответ с ИИ'
                  : 'Разобрать ошибку с ИИ'}
              </button>
            )}
          </div>

          {aiError && (
            <p className="text-xs text-amber-700 dark:text-amber-400">{aiError}</p>
          )}
          {aiNote && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line">
              <div className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1.5">
                Разбор ИИ-помощника · Требует сверки с учебником
              </div>
              {aiNote}
            </div>
          )}

          {/* Leitner Confidence Evaluation Buttons */}
          {!transitionResult ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Оцените усвоение карточки по методу Лейтнера:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {objectiveCheck !== false && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleRate('confident')}
                      className="flex items-center justify-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 text-sm font-medium text-emerald-900 dark:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 min-h-[44px]"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Знаю уверенно
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRate('doubtful')}
                      className="flex items-center justify-center gap-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-sm font-medium text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/60 min-h-[44px]"
                    >
                      <HelpCircle className="w-4 h-4 shrink-0" />
                      Знаю, но сомневаюсь
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void handleRate('mistake')}
                  className="flex items-center justify-center gap-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-sm font-medium text-rose-900 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900/60 min-h-[44px]"
                >
                  <XCircle className="w-4 h-4 shrink-0" />
                  Допустил ошибку
                </button>
                <button
                  type="button"
                  onClick={() => void handleRate('unknown')}
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 min-h-[44px]"
                >
                  Не знаю ответа
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4">
              <div className="space-y-0.5 text-sm">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Коробка {transitionResult.previousBox} → Коробка {transitionResult.newBox}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {transitionResult.reason}
                </p>
              </div>
              <button
                type="button"
                onClick={onNext}
                className="rounded-lg bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#162C49] whitespace-nowrap shrink-0 min-h-[44px]"
              >
                {isLast ? 'Завершить и перейти к анализу' : 'Следующая карточка →'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
