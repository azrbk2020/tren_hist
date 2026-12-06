import React, { useRef, useState } from 'react';
import { Download, Moon, RotateCcw, Sun, Upload } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { SessionDuration } from '../types/models';
import { PWAInstallButton } from './PWAInstallButton';

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    toggleTheme,
    exportBackupJson,
    importBackupJson,
    resetAllProgress,
  } = useAppStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleIntervalChange = (
    boxKey: keyof typeof settings.leitnerIntervals,
    value: string
  ) => {
    const parsed = Math.max(1, Math.min(365, Number(value) || 1));
    void updateSettings({
      leitnerIntervals: {
        ...settings.leitnerIntervals,
        [boxKey]: parsed,
      },
    });
  };

  const handleExport = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `history-ege-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Резервная копия прогресса успешно скачана в формате JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await importBackupJson(text);
    setStatusMessage(res.message);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Настройки системы Лейтнера и данные
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Настройте интервалы повторений, правила оценки неуверенных ответов и резервное копирование
        </p>
      </div>

      {/* Leitner Intervals */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Интервалы повторения в коробках Лейтнера (в днях)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {(
            [
              { key: 'box1', label: 'Коробка 1' },
              { key: 'box2', label: 'Коробка 2' },
              { key: 'box3', label: 'Коробка 3' },
              { key: 'box4', label: 'Коробка 4' },
              { key: 'box5', label: 'Коробка 5' },
            ] as const
          ).map((item) => (
            <div key={item.key} className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {item.label}
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={settings.leitnerIntervals[item.key]}
                onChange={(e) => handleIntervalChange(item.key, e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 min-h-[44px]"
              />
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Правило для оценки «Знаю, но сомневаюсь»
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void updateSettings({ doubtfulRule: 'stay' })}
              className={`text-left rounded-lg border p-3.5 text-sm transition-colors ${
                settings.doubtfulRule === 'stay'
                  ? 'border-[#1E3A5F] dark:border-sky-400 bg-[#1E3A5F]/5 dark:bg-sky-900/20'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Оставлять на текущем уровне (строгое)
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                При верном, но неуверенном ответе карточка остаётся в той же коробке и проверяется вдвое быстрее.
              </p>
            </button>

            <button
              type="button"
              onClick={() => void updateSettings({ doubtfulRule: 'advance_box1_only' })}
              className={`text-left rounded-lg border p-3.5 text-sm transition-colors ${
                settings.doubtfulRule === 'advance_box1_only'
                  ? 'border-[#1E3A5F] dark:border-sky-400 bg-[#1E3A5F]/5 dark:bg-sky-900/20'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Продвигать только из Коробки 1
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Карточка из 1-й коробки переходит во 2-ю, а в коробках 2–5 остаётся на месте до уверенного ответа.
              </p>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            Базовые правила алгоритма Лейтнера:
          </p>
          <ul className="list-disc list-inside space-y-1">
            <li>Уверенный правильный ответ переводит карточку на следующий уровень (до Коробки 5).</li>
            <li>Любая фактическая ошибка или ответ «Не знаю» возвращает карточку в Коробку 1.</li>
            <li>Карточка на 5-м уровне при правильном ответе остаётся в Коробке 5, а дата проверки сдвигается на установленный интервал.</li>
            <li>При длительном перерыве алгоритм сглаживает очередь и выносит в приоритет карточки с высоким риском забывания.</li>
          </ul>
        </div>
      </section>

      {/* Session Duration & Theme */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Длительность ежедневного занятия и оформление
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Выберите удобный объём нагрузки на день и тему интерфейса
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={settings.dailyDurationMinutes}
            onChange={(e) =>
              void updateSettings({
                dailyDurationMinutes: Number(e.target.value) as SessionDuration,
              })
            }
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
          >
            {[10, 20, 30, 45, 60].map((m) => (
              <option key={m} value={m}>
                {m} минут
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void toggleTheme()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
          >
            {settings.theme === 'light' ? (
              <>
                <Moon className="w-4 h-4" /> Тёмная тема
              </>
            ) : (
              <>
                <Sun className="w-4 h-4" /> Светлая тема
              </>
            )}
          </button>
        </div>
      </section>

      {/* PWA Install Section */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Установка приложения (PWA) и офлайн-работа
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          После первой загрузки все 11 модулей, карты, конспекты, база карточек и ваш прогресс работают без интернета и сохраняются локально в IndexedDB.
        </p>
        <PWAInstallButton variant="full" />
      </section>

      {/* JSON Export / Import & Reset */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Резервное копирование данных (JSON)
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] px-4 py-2.5 text-sm font-medium text-white min-h-[44px]"
          >
            <Download className="w-4 h-4" />
            Экспортировать JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
          >
            <Upload className="w-4 h-4" />
            Импортировать JSON
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-300 dark:border-rose-800 px-4 py-2.5 text-sm font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4" />
            Сбросить прогресс
          </button>
        </div>

        {statusMessage && (
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
            {statusMessage}
          </p>
        )}
      </section>

      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Сбросить весь прогресс обучения?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Все карточки вернутся в Коробку 1, а история ответов и статистика будут очищены. Перед сбросом вы можете сохранить резервную копию в JSON.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 min-h-[40px]"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resetAllProgress();
                  setConfirmResetOpen(false);
                  setStatusMessage('Прогресс обучения сброшен к начальному состоянию.');
                }}
                className="rounded-lg bg-rose-700 hover:bg-rose-800 px-4 py-2 text-sm font-medium text-white min-h-[40px]"
              >
                Подтвердить сброс
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
