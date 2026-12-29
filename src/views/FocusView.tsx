import { useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { CircularProgress } from '../components/CircularProgress';
import { useApp } from '../context/AppContext';
import { formatTime12h } from '../lib/date';

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function FocusView() {
  const {
    data,
    todayKey,
    focusTimer,
    setFocusDuration,
    toggleFocusTimer,
    resetFocusTimer,
    setFocusLinkedTask,
    logFocusSession,
    pushToast,
  } = useApp();

  const [customMin, setCustomMin] = useState('45');

  const todayTasks = data.tasks.filter((t) => t.date === todayKey && !t.completed);
  const todaySessions = data.focusSessions.filter((fs) => fs.date === todayKey);
  const totalTodayMin = todaySessions.reduce((sum, s) => sum + s.durationMin, 0);

  const progress =
    focusTimer.durationMin > 0
      ? 1 - focusTimer.remainingSec / (focusTimer.durationMin * 60)
      : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-28 md:pb-10">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-3xl font-medium tracking-[-0.025em] text-[#f3f1ec]">Focus</h1>
          <p className="mt-1 text-sm text-[#a3a097]">Calm, distraction-free deep work.</p>
        </div>
        <div className="glass-card rounded-full px-4 py-1.5 text-xs text-[#f3f1ec]/85 tabular-nums self-start">
          Today: <strong className="text-[#e8b86d]">{totalTodayMin} min</strong> ·{' '}
          {todaySessions.length} {todaySessions.length === 1 ? 'session' : 'sessions'}
        </div>
      </header>

      {/* Main Calm Timer Chamber */}
      <div className="glass-card rounded-[28px] p-8 sm:p-12 flex flex-col items-center text-center">
        {/* Task Linker */}
        <div className="w-full max-w-sm mb-8">
          <label className="block text-[11px] uppercase tracking-wider text-[#a3a097] mb-1.5">
            Focusing on
          </label>
          <select
            value={focusTimer.linkedTaskId ?? ''}
            onChange={(e) => {
              const id = e.target.value || null;
              const found = todayTasks.find((t) => t.id === id);
              setFocusLinkedTask(id, found?.title ?? null);
            }}
            className="w-full rounded-full bg-[#0d0e0d] border border-white/25 px-4 py-2 text-center text-sm text-[#f3f1ec] focus:border-emerald-400 focus:outline-none"
          >
            <option value="">Open deep work session</option>
            {todayTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        <CircularProgress progress={progress} size={248} strokeWidth={9}>
          <span className="text-5xl sm:text-6xl font-bold tracking-tight text-[#f3f1ec] tabular-nums">
            {fmt(focusTimer.remainingSec)}
          </span>
          <span className="mt-2 text-xs text-[#a3a097]">
            {focusTimer.running ? 'Focusing' : 'Ready'}
          </span>
        </CircularProgress>

        {/* Controls */}
        <div className="mt-8 flex items-center gap-3">
          <button
            onClick={toggleFocusTimer}
            className="pill-white inline-flex items-center gap-2 px-8 py-3.5 text-sm"
          >
            {focusTimer.running ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            {focusTimer.running ? 'Pause' : 'Start Focus'}
          </button>
          <button
            onClick={resetFocusTimer}
            title="Reset timer"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-[#f3f1ec]/85 hover:bg-white/[0.1] hover:text-[#f3f1ec] transition"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              const elapsed = Math.max(
                1,
                Math.round((focusTimer.durationMin * 60 - focusTimer.remainingSec) / 60) || focusTimer.durationMin
              );
              logFocusSession(elapsed, focusTimer.linkedTaskId, focusTimer.linkedTaskTitle, 'completed');
              resetFocusTimer();
              pushToast({ message: `Logged ${elapsed} min focus session`, tone: 'emerald' });
            }}
            className="rounded-full border border-white/30 bg-white/10 px-4 py-3 text-xs font-semibold text-[#f3f1ec] hover:bg-white/20 transition"
          >
            Log now
          </button>
        </div>

        {/* Presets & Custom */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          {[25, 50, 90].map((m) => (
            <button
              key={m}
              onClick={() => setFocusDuration(m)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold tabular-nums transition ${
                focusTimer.durationMin === m
                  ? 'bg-white/22 border border-white/50 text-[#f3f1ec]'
                  : 'bg-white/[0.05] border border-white/[0.1] text-[#f3f1ec]/85 hover:bg-white/[0.1]'
              }`}
            >
              {m} min
            </button>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = Math.max(1, Math.min(240, Number(customMin) || 25));
              setFocusDuration(val);
            }}
            className="flex items-center gap-1.5 ml-2"
          >
            <input
              type="number"
              min={1}
              max={240}
              value={customMin}
              onChange={(e) => setCustomMin(e.target.value)}
              className="w-16 rounded-full bg-black/40 border border-white/15 px-3 py-1.5 text-center text-xs text-[#f3f1ec] tabular-nums focus:outline-none"
            />
            <button type="submit" className="rounded-full bg-white/10 px-3 py-1.5 text-xs text-[#f3f1ec] hover:bg-white/20">
              Set
            </button>
          </form>
        </div>
      </div>

      {/* Today's Completed Focus Sessions */}
      <section className="glass-card rounded-[24px] p-5">
        <h2 className="text-sm font-semibold text-[#f3f1ec] mb-3">Completed Today</h2>
        {todaySessions.length === 0 ? (
          <p className="text-sm text-[#a3a097] py-4 text-center">
            No focus blocks logged yet today. Start a 25 or 50 minute sprint above.
          </p>
        ) : (
          <div className="space-y-2">
            {todaySessions.map((fs) => {
              const dt = new Date(fs.completedAt);
              const hhmm = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
              return (
                <div
                  key={fs.id}
                  className="flex items-center justify-between rounded-2xl border border-white/20 bg-white/[0.08] px-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#e8b86d]" />
                    <span className="text-[#f3f1ec] font-medium">
                      {fs.taskTitle || 'Deep Work Session'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs tabular-nums text-[#f3f1ec]/85">
                    <span className="font-semibold text-[#e8b86d]">{fs.durationMin} min</span>
                    <span className="text-[#a3a097]">{formatTime12h(hhmm)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
