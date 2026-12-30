import { useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { INDICATOR_SPRING } from '../lib/motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatMonthYear,
  formatShortDay,
  formatTime12h,
  formatWeekRange,
  getMonthGrid,
  getWeekDays,
  getWeekStartMonday,
  nowTime24,
  parseDateKey,
  timeToMinutes,
} from '../lib/date';

type WeekMode = 'list' | 'hours' | 'month';

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6 AM to 11 PM

export function WeekView() {
  const {
    data,
    now,
    todayKey,
    selectedDate,
    setSelectedDate,
    setActiveView,
    addTasks,
    toggleTask,
    deleteTask,
  } = useApp();

  const [mode, setMode] = useState<WeekMode>('list');
  const [anchorDate, setAnchorDate] = useState<string>(selectedDate);
  const [quickAddDay, setQuickAddDay] = useState<string | null>(null);
  const [quickText, setQuickText] = useState('');
  const [quickTime, setQuickTime] = useState('');
  const [quickLock, setQuickLock] = useState(false);

  const weekStart = getWeekStartMonday(anchorDate);
  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);

  const anchorObj = parseDateKey(anchorDate);
  const monthGrid = useMemo(
    () => getMonthGrid(anchorObj.getFullYear(), anchorObj.getMonth()),
    [anchorObj.getFullYear(), anchorObj.getMonth()]
  );

  const handleStep = (dir: -1 | 1) => {
    if (mode === 'month') {
      const d = parseDateKey(anchorDate);
      d.setMonth(d.getMonth() + dir);
      setAnchorDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
    } else {
      setAnchorDate(addDays(anchorDate, dir * 7));
    }
  };

  const handleQuickAdd = (e: FormEvent, dateKey: string) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    addTasks([
      {
        title: quickText.trim(),
        date: dateKey,
        time: quickTime || null,
        isUnskippable: quickLock,
      },
    ]);
    setQuickText('');
    setQuickTime('');
    setQuickLock(false);
    setQuickAddDay(null);
  };

  const now24 = nowTime24(now);
  const nowMinutes = timeToMinutes(now24);
  const nowHourOffset = Math.max(0, Math.min(18, (nowMinutes - 6 * 60) / 60));

  return (
    <div className="mx-auto max-w-[1380px] space-y-5 pb-28 md:pb-10">
      {/* Header Controls */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] text-[#f5f3ee] tabular-nums">
            {mode === 'month'
              ? formatMonthYear(anchorObj.getFullYear(), anchorObj.getMonth())
              : formatWeekRange(weekStart)}
          </h1>
          <p className="mt-0.5 text-xs text-[#c7c4bb]">Schedule and monthly overview</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="glass-card flex items-center rounded-full p-1">
            <button
              onClick={() => handleStep(-1)}
              aria-label="Previous"
              className="rounded-full p-2 text-[#f5f3ee]/85 hover:bg-white/[0.08] hover:text-[#f5f3ee] transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setAnchorDate(todayKey)}
              className="rounded-full px-3 py-1 text-xs font-medium text-[#e8b86d] hover:bg-white/15 transition"
            >
              This week
            </button>
            <button
              onClick={() => handleStep(1)}
              aria-label="Next"
              className="rounded-full p-2 text-[#f5f3ee]/85 hover:bg-white/[0.08] hover:text-[#f5f3ee] transition"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="glass-card flex items-center rounded-full p-1 text-xs">
            {(['list', 'hours', 'month'] as WeekMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`relative rounded-full px-3.5 py-1.5 font-medium capitalize transition-colors ${
                  mode === m ? 'text-[#f5f3ee]' : 'text-[#c7c4bb] hover:text-[#f5f3ee]'
                }`}
              >
                {mode === m && (
                  <motion.span
                    layoutId="week-mode-pill"
                    transition={INDICATOR_SPRING}
                    className="absolute inset-0 rounded-full bg-white/[0.12]"
                  />
                )}
                <span className="relative z-10">{m}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* LIST MODE: 7 frosted day columns */}
      {mode === 'list' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {weekDays.map((dk) => {
            const dObj = parseDateKey(dk);
            const isToday = dk === todayKey;
            const dayTasks = data.tasks
              .filter((t) => t.date === dk)
              .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
            const workoutDone = data.workoutSessions.some((ws) => ws.date === dk && ws.completed);

            return (
              <div
                key={dk}
                className={`glass-card flex min-h-[260px] flex-col rounded-[20px] p-3.5 xl:p-2.5 ${
                  isToday ? 'border-white/[0.22]' : ''
                }`}
              >
                <div className="mb-3 flex items-center justify-between border-b border-white/[0.11] pb-2 px-0.5">
                  <div>
                    <p className={`text-[11px] font-semibold uppercase ${isToday ? 'text-[#e8b86d]' : 'text-[#c7c4bb]'}`}>
                      {formatShortDay(dk)}
                    </p>
                    <p className="text-lg font-bold text-[#f5f3ee] tabular-nums leading-tight">
                      {dObj.getDate()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {workoutDone && (
                      <span title="Workout logged" className="rounded-full bg-white/20 p-1 text-[#e8b86d]">
                        <Dumbbell className="h-3 w-3" />
                      </span>
                    )}
                    <span className="text-[11px] text-[#c7c4bb] tabular-nums">
                      {dayTasks.filter((t) => t.completed).length}/{dayTasks.length}
                    </span>
                  </div>
                </div>

                <div className="flex-1 space-y-1.5">
                  {dayTasks.map((t) => (
                    <div
                      key={t.id}
                      className={`group flex items-start gap-1.5 rounded-xl p-2 text-xs transition ${
                        'inner-row'
                      }`}
                    >
                      <button
                        onClick={() => toggleTask(t.id)}
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                          t.completed
                            ? 'border-emerald-400 bg-emerald-400 text-[#04100b]'
                            : t.isUnskippable
                              ? 'border-[#e8b86d]/70'
                              : 'border-emerald-200/35'
                        }`}
                      >
                        {t.completed && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={`leading-snug ${t.completed ? 'line-through text-[#c7c4bb]' : 'text-[#f5f3ee]'}`}>
                          {t.isUnskippable && <Lock className="mr-1 inline h-2.5 w-2.5 text-[#e8b86d]" />}
                          {t.title}
                        </p>
                        {t.time && (
                          <p className="mt-0.5 text-[11px] text-[#c7c4bb] tabular-nums">
                            {formatTime12h(t.time)}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => deleteTask(t.id)}
                        aria-label="Delete task"
                        className="opacity-0 group-hover:opacity-100 text-[#c7c4bb] hover:text-rose-300 transition"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>

                {quickAddDay === dk ? (
                  <form onSubmit={(e) => handleQuickAdd(e, dk)} className="mt-2.5 space-y-1.5">
                    <input
                      autoFocus
                      type="text"
                      value={quickText}
                      onChange={(e) => setQuickText(e.target.value)}
                      placeholder="Add task..."
                      className="w-full rounded-xl bg-black/45 border border-white/30 px-2.5 py-1.5 text-xs text-[#f5f3ee] focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={quickTime}
                        onChange={(e) => setQuickTime(e.target.value)}
                        className="flex-1 min-w-0 rounded-xl bg-black/45 border border-white/15 px-2 py-1 text-[11px] text-[#f5f3ee] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setQuickLock((v) => !v)}
                        title="Mark Unskippable"
                        className={`rounded-lg p-1.5 border ${
                          quickLock
                            ? 'border-[#e8b86d]/50 bg-[#e8b86d]/20 text-[#e8b86d]'
                            : 'border-white/10 text-[#c7c4bb]'
                        }`}
                      >
                        <Lock className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <button type="submit" className="pill-white flex-1 py-1 text-[11px]">
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickAddDay(null)}
                        className="rounded-full px-2.5 py-1 text-[11px] text-[#c7c4bb] hover:text-[#f5f3ee]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    onClick={() => {
                      setQuickAddDay(dk);
                      setQuickText('');
                      setQuickTime('');
                      setQuickLock(false);
                    }}
                    className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-white/20 py-1.5 text-xs text-[#c7c4bb] hover:border-white/45 hover:text-[#e8b86d] transition"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* HOURS MODE: Time-blocked timeline 6 AM – 11 PM */}
      {mode === 'hours' && (
        <div className="glass-card rounded-[22px] p-4 overflow-x-auto">
          <div className="min-w-[780px]">
            {/* Day header row */}
            <div className="grid grid-cols-[64px_repeat(7,1fr)] gap-1 pb-2 border-b border-white/[0.08]">
              <div />
              {weekDays.map((dk) => {
                const isToday = dk === todayKey;
                return (
                  <div
                    key={dk}
                    className={`rounded-xl py-1.5 text-center ${
                      isToday ? 'bg-white/[0.18] text-[#f5f3ee]' : 'text-[#f5f3ee]/85'
                    }`}
                  >
                    <div className="text-[11px] uppercase text-[#c7c4bb]">{formatShortDay(dk)}</div>
                    <div className="text-sm font-bold tabular-nums">{parseDateKey(dk).getDate()}</div>
                  </div>
                );
              })}
            </div>

            {/* Hour rows with absolute glowing now line */}
            <div className="relative">
              {weekDays.includes(todayKey) && nowMinutes >= 6 * 60 && nowMinutes <= 23 * 60 + 59 && (
                <div
                  className="pointer-events-none absolute left-[64px] right-0 z-10 flex items-center"
                  style={{ top: `${nowHourOffset * 52}px` }}
                >
                  <span className="h-2.5 w-2.5 -ml-1 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
                  <div className="h-[2px] flex-1 bg-gradient-to-r from-emerald-400 via-emerald-300/70 to-transparent" />
                </div>
              )}

              {HOURS.map((hr) => {
                const label = `${hr % 12 === 0 ? 12 : hr % 12} ${hr >= 12 ? 'PM' : 'AM'}`;
                const hh = String(hr).padStart(2, '0');
                return (
                  <div
                    key={hr}
                    className="grid grid-cols-[64px_repeat(7,1fr)] gap-1 border-b border-white/[0.09] h-[52px]"
                  >
                    <div className="pr-2 pt-1 text-right text-[11px] text-[#c7c4bb] tabular-nums">
                      {label}
                    </div>
                    {weekDays.map((dk) => {
                      const slotTasks = data.tasks.filter(
                        (t) => t.date === dk && t.time && Number(t.time.split(':')[0]) === hr
                      );
                      return (
                        <div
                          key={dk}
                          onClick={() => {
                            if (slotTasks.length === 0) {
                              setQuickAddDay(dk);
                              setQuickTime(`${hh}:00`);
                            }
                          }}
                          className="relative rounded-lg px-1 py-0.5 hover:bg-white/[0.06] cursor-pointer transition overflow-hidden"
                        >
                          {slotTasks.map((t) => (
                            <button
                              key={t.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleTask(t.id);
                              }}
                              className={`mb-0.5 flex w-full items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium text-left truncate border ${
                                t.completed
                                  ? 'bg-white/15 border-white/30 text-[#e8b86d]/70 line-through'
                                  : t.isUnskippable
                                    ? 'bg-[#e8b86d]/[0.18] border-[#e8b86d]/45 text-[#f5f3ee]'
                                    : 'bg-white/[0.18] border-white/35 text-emerald-50'
                              }`}
                            >
                              {t.isUnskippable && <Lock className="h-2.5 w-2.5 shrink-0" />}
                              <span className="truncate">{t.title}</span>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {quickAddDay && (
            <form
              onSubmit={(e) => handleQuickAdd(e, quickAddDay)}
              className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-white/25 bg-black/35 p-3"
            >
              <span className="text-xs text-[#e8b86d] font-medium">
                Schedule on {quickAddDay} at {formatTime12h(quickTime)}
              </span>
              <input
                autoFocus
                type="text"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder="Class, gym, C practice..."
                className="flex-1 min-w-[160px] rounded-full bg-black/40 border border-white/15 px-3 py-1.5 text-xs text-[#f5f3ee] focus:outline-none"
              />
              <button type="submit" className="pill-white px-4 py-1.5 text-xs">
                Save
              </button>
              <button
                type="button"
                onClick={() => setQuickAddDay(null)}
                className="text-xs text-[#c7c4bb] hover:text-[#f5f3ee] px-2"
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      )}

      {/* MONTH MODE: Calendar grid with task dots, workout checks & unskippable heat */}
      {mode === 'month' && (
        <div className="glass-card rounded-[22px] p-4 sm:p-5">
          <div className="grid grid-cols-7 gap-2 pb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#c7c4bb]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {monthGrid.map(({ dateKey, inMonth }) => {
              const isToday = dateKey === todayKey;
              const dTasks = data.tasks.filter((t) => t.date === dateKey);
              const dDone = dTasks.filter((t) => t.completed).length;
              const unskippables = dTasks.filter((t) => t.isUnskippable);
              const unskDone = unskippables.filter((t) => t.completed).length;
              const workoutDone = data.workoutSessions.some((ws) => ws.date === dateKey && ws.completed);
              const heatRatio = unskippables.length > 0 ? unskDone / unskippables.length : 0;

              return (
                <button
                  key={dateKey}
                  onClick={() => {
                    setSelectedDate(dateKey);
                    setActiveView('today');
                  }}
                  className={`flex min-h-[70px] sm:min-h-[92px] flex-col justify-between rounded-2xl p-2 text-left border transition ${
                    isToday
                      ? 'border-white/25 bg-white/[0.08]'
                      : inMonth
                        ? 'border-white/[0.11] bg-white/[0.03] hover:bg-white/[0.07]'
                        : 'border-transparent bg-transparent opacity-30'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={`text-xs sm:text-sm font-semibold tabular-nums ${isToday ? 'text-[#e8b86d]' : 'text-[#f5f3ee]'}`}>
                      {parseDateKey(dateKey).getDate()}
                    </span>
                    {workoutDone && <Dumbbell className="h-3 w-3 text-[#e8b86d]" />}
                  </div>

                  <div className="space-y-1">
                    {dTasks.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {dTasks.slice(0, 4).map((t) => (
                          <span
                            key={t.id}
                            className={`h-1.5 w-1.5 rounded-full ${
                              t.completed
                                ? 'bg-emerald-400'
                                : t.isUnskippable
                                  ? 'bg-amber-400'
                                  : 'bg-slate-500'
                            }`}
                          />
                        ))}
                        {dTasks.length > 4 && (
                          <span className="text-[11px] text-[#c7c4bb] tabular-nums">+{dTasks.length - 4}</span>
                        )}
                      </div>
                    )}
                    {unskippables.length > 0 && (
                      <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full bg-amber-400"
                          style={{ width: `${Math.round(heatRatio * 100)}%` }}
                        />
                      </div>
                    )}
                    {dTasks.length > 0 && (
                      <p className="hidden sm:block text-[11px] text-[#c7c4bb] tabular-nums">
                        {dDone}/{dTasks.length}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
