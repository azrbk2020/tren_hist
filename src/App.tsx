import React, { useEffect } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Home,
  Play,
  Settings,
} from 'lucide-react';
import { useAppStore, type AppView } from './store/useAppStore';
import { DashboardView } from './components/DashboardView';
import { CourseView } from './components/CourseView';
import { LessonView } from './components/LessonView';
import { SessionView } from './components/SessionView';
import { AnalyticsView } from './components/AnalyticsView';
import { EgeTrainerView } from './components/EgeTrainerView';
import { SettingsView } from './components/SettingsView';
import { OfflineIndicator } from './components/OfflineIndicator';

const NAV_ITEMS: { view: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { view: 'dashboard', label: 'Главная', icon: Home },
  { view: 'course', label: 'Курс', icon: BookOpen },
  { view: 'analytics', label: 'Аналитика', icon: BarChart3 },
  { view: 'ege', label: 'ЕГЭ 2027', icon: Award },
  { view: 'settings', label: 'Настройки', icon: Settings },
];

export default function App() {
  const { isHydrated, activeView, setView, startDailySession, hydrate } =
    useAppStore();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] dark:bg-slate-950 text-slate-700 dark:text-slate-200 p-6">
        <div className="text-center space-y-2">
          <p className="text-xl font-bold font-display">История России — ЕГЭ 2027</p>
          <p className="text-sm text-slate-500">Загрузка локальной базы знаний…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 text-[#111827] dark:text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="text-lg sm:text-xl font-bold font-display tracking-tight text-[#1E3A5F] dark:text-slate-100 whitespace-nowrap shrink-0 text-left"
          >
            История России
          </button>

          {/* Zone 2: 5 concise single-line text nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {NAV_ITEMS.map(({ view, label }) => {
              const isActive =
                activeView === view ||
                (view === 'course' && activeView === 'lesson');
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => setView(view)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'border-[#1E3A5F] dark:border-sky-400 text-[#1E3A5F] dark:text-sky-300'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => void startDailySession()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Начать занятие</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {activeView === 'dashboard' && <DashboardView />}
        {activeView === 'course' && <CourseView />}
        {activeView === 'lesson' && <LessonView />}
        {activeView === 'session' && <SessionView />}
        {activeView === 'analytics' && <AnalyticsView />}
        {activeView === 'ege' && <EgeTrainerView />}
        {activeView === 'settings' && <SettingsView />}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (<= 15% viewport height combined with header) */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {NAV_ITEMS.map(({ view, label, icon: Icon }) => {
            const isActive =
              activeView === view ||
              (view === 'course' && activeView === 'lesson');
            return (
              <button
                key={view}
                type="button"
                onClick={() => setView(view)}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] ${
                  isActive
                    ? 'text-[#1E3A5F] dark:text-sky-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-0.5 whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
