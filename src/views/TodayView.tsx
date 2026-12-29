import { memo, useCallback, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react';
import { AnatomyViewer } from '../components/AnatomyViewer';
import { QuickVoiceButton } from '../components/QuickVoiceButton';
import { WaterGlass } from '../components/WaterGlass';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatLongDate,
  formatShortDay,
  formatTime12h,
  getGreeting,
  getHorizonDays,
  nowTime24,
  parseDateKey,
  relativeDateLabel,
  timeToMinutes,
} from '../lib/date';
import { CARD_HOVER, CHECK_SPRING, SILK_EASE, TAP_SCALE } from '../lib/motion';
import { parseNaturalTasks } from '../lib/nlp';
import { displayWaterCompact } from '../lib/units';
import type { MuscleGroup, ParsedTaskChip, Task, WorkoutSet } from '../types';

function formatCountdown(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Memoized planner input bar so keystrokes don't re-render the 4 cards or body viewer */
const PlannerInputBar = memo(function PlannerInputBar({
  selectedDate,
  todayKey,
  onAddTasks,
  onDeleteTask,
}: {
  selectedDate: string;
  todayKey: string;
  onAddTasks: (items: Array<Partial<Task> & { title: string; date?: string }>, toast?: string) => Task[];
  onDeleteTask: (id: string) => void;
}) {
  const [nlpInput, setNlpInput] = useState('');
  const [chipOverrides, setChipOverrides] = useState<Record<string, Partial<ParsedTaskChip>>>({});
  const [lastAddedBanner, setLastAddedBanner] = useState<{ count: number; ids: string[] } | null>(null);

  const parsedChips = useMemo(() => {
    const raw = parseNaturalTasks(nlpInput, selectedDate);
    return raw.map((chip, idx) => {
      const ov = chipOverrides[String(idx)];
      return ov ? { ...chip, ...ov } : chip;
    });
  }, [nlpInput, selectedDate, chipOverrides]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (parsedChips.length === 0) return;
    const created = onAddTasks(
      parsedChips.map((c) => ({
        title: c.title,
        date: c.date,
        time: c.time,
        isUnskippable: c.isUnskippable,
      })),
      ''
    );
    setLastAddedBanner({ count: created.length, ids: created.map((t) => t.id) });
    setNlpInput('');
    setChipOverrides({});
  };

  const cycleChipTime = (idx: number, current: string | null) => {
    const slots = [null, '07:00', '09:00', '12:00', '16:30', '18:00', '19:00', '20:00', '21:00', '22:30'];
    const next = slots[(slots.indexOf(current) + 1) % slots.length];
    setChipOverrides((prev) => ({
      ...prev,
      [String(idx)]: { ...prev[String(idx)], time: next, timeAmbiguous: false },
    }));
  };

  const toggleChipDate = (idx: number, current: string) => {
    const nextDate = current === todayKey ? addDays(todayKey, 1) : todayKey;
    setChipOverrides((prev) => ({
      ...prev,
      [String(idx)]: { ...prev[String(idx)], date: nextDate, dateLabel: relativeDateLabel(nextDate, todayKey) },
    }));
  };

  const toggleChipLock = (idx: number, current: boolean) => {
    setChipOverrides((prev) => ({
      ...prev,
      [String(idx)]: { ...prev[String(idx)], isUnskippable: !current },
    }));
  };

  return (
    <div className="w-full space-y-2">
      <form
        onSubmit={handleSubmit}
        className="glass-input flex w-full items-center gap-2.5 rounded-full py-2 pl-6 pr-2"
      >
        <input
          type="text"
          value={nlpInput}
          onChange={(e) => {
            setNlpInput(e.target.value);
            if (!e.target.value.trim()) setChipOverrides({});
          }}
          placeholder="Type your day in one sentence"
          className="w-full min-w-0 bg-transparent text-[15px] text-[#f3f1ec] placeholder:text-[#a3a097]/85 focus:outline-none"
        />
        <QuickVoiceButton
          onTranscript={(spoken) => setNlpInput((prev) => (prev ? `${prev}, ${spoken}` : spoken))}
        />
        <motion.button
          whileTap={TAP_SCALE}
          type="submit"
          disabled={parsedChips.length === 0}
          className="pill-white shrink-0 px-5 py-2 text-[13px] disabled:opacity-35 disabled:cursor-not-allowed"
        >
          Add
        </motion.button>
      </form>

      <AnimatePresence>
        {parsedChips.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: SILK_EASE }}
            className="flex flex-wrap items-center gap-1.5 px-1"
          >
            {parsedChips.map((chip, idx) => (
              <div
                key={chip.tempId}
                className="flex flex-wrap items-center gap-1 rounded-full border border-white/12 bg-[#0a0b0a]/85 px-2.5 py-1 text-[11px] text-[#f3f1ec]"
              >
                <button
                  type="button"
                  onClick={() => toggleChipLock(idx, chip.isUnskippable)}
                  title="Toggle non-negotiable"
                  className={chip.isUnskippable ? 'text-[#e8b86d]' : 'text-[#a3a097] hover:text-[#e8b86d]'}
                >
                  <Lock className="h-3 w-3" />
                </button>
                <span className="font-medium">{chip.title}</span>
                <button
                  type="button"
                  onClick={() => toggleChipDate(idx, chip.date)}
                  className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-[#a3a097] hover:text-[#f3f1ec]"
                >
                  {chip.dateLabel}
                </button>
                <button
                  type="button"
                  onClick={() => cycleChipTime(idx, chip.time)}
                  className="inline-flex items-center gap-0.5 rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-[#a3a097] hover:text-[#f3f1ec] tabular-nums"
                >
                  <Clock className="h-2.5 w-2.5" />
                  {chip.time ? formatTime12h(chip.time) : 'Time'}
                </button>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {lastAddedBanner && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: SILK_EASE }}
            className="inline-flex items-center gap-3 rounded-full border border-white/12 bg-[#0a0b0a]/85 px-3.5 py-1.5 text-xs text-[#f3f1ec]"
          >
            <span>
              Added {lastAddedBanner.count} {lastAddedBanner.count === 1 ? 'thing' : 'things'}.
            </span>
            <button
              onClick={() => {
                lastAddedBanner.ids.forEach((id) => onDeleteTask(id));
                setLastAddedBanner(null);
              }}
              className="font-medium text-[#e8b86d] hover:underline"
            >
              Undo
            </button>
            <button onClick={() => setLastAddedBanner(null)} className="text-[#a3a097] hover:text-[#f3f1ec]">
              <X className="h-3 w-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

const HorizonStrip = memo(function HorizonStrip({
  todayKey,
  selectedDate,
  tasks,
  onSelectDate,
}: {
  todayKey: string;
  selectedDate: string;
  tasks: Task[];
  onSelectDate: (dk: string) => void;
}) {
  const horizonDays = useMemo(() => getHorizonDays(todayKey, 14), [todayKey]);

  return (
    <section className="shrink-0 mt-3 flex gap-1.5 overflow-x-auto no-scrollbar py-1">
      {horizonDays.map((dk) => {
        const dObj = parseDateKey(dk);
        const dayNum = dObj.getDate();
        const isSelected = dk === selectedDate;
        const isToday = dk === todayKey;
        const isJan1 = dObj.getMonth() === 0 && dayNum === 1;
        const tasksForDay = tasks.filter((t) => t.date === dk);
        const doneTasks = tasksForDay.filter((t) => t.completed).length;

        return (
          <motion.button
            key={dk}
            whileTap={{ scale: 0.95 }}
            onClick={() => onSelectDate(dk)}
            className={`flex min-w-[66px] flex-1 shrink-0 flex-col items-center rounded-xl px-2 py-1.5 transition-colors border ${
              isSelected
                ? 'border-[#e8b86d]/40 bg-[#0a0b0a]/75 text-[#f3f1ec]'
                : 'border-transparent bg-transparent text-[#a3a097] hover:bg-white/[0.04] hover:text-[#f3f1ec]'
            }`}
          >
            <span className={`text-[10.5px] ${isToday ? 'text-[#e8b86d] font-medium' : ''}`}>
              {isToday ? 'Today' : formatShortDay(dk)} {isJan1 ? 'Jan 1' : dayNum}
            </span>
            <div className="mt-1 flex h-1.5 items-center gap-1">
              {Array.from({ length: Math.min(4, Math.max(tasksForDay.length > 0 ? tasksForDay.length : 1, 1)) }).map(
                (_, i) => (
                  <span
                    key={i}
                    className={`h-1 w-1 rounded-full ${
                      tasksForDay.length === 0 ? 'bg-white/15' : i < doneTasks ? 'bg-[#34d399]' : 'bg-white/28'
                    }`}
                  />
                )
              )}
            </div>
          </motion.button>
        );
      })}
    </section>
  );
});

export function TodayView() {
  const {
    data,
    now,
    todayKey,
    selectedDate,
    setSelectedDate,
    setActiveView,
    getDailyMetric,
    getHabitStreak,
    isHabitDone,
    getWorkoutDayForDate,
    getScheduledMusclesForDate,
    addTasks,
    toggleTask,
    deleteTask,
    toggleHabit,
    addWater,
    undoWater,
    addCalories,
    undoCalories,
    addProtein,
    undoProtein,
    focusTimer,
    setFocusDuration,
    toggleFocusTimer,
  } = useApp();

  const [showAllTasks, setShowAllTasks] = useState(false);
  const [showMealInput, setShowMealInput] = useState(false);
  const [mealGrams, setMealGrams] = useState('');
  const [mealLabel, setMealLabel] = useState('');
  const [showCalInput, setShowCalInput] = useState(false);
  const [calInput, setCalInput] = useState('');

  const stableAddTasks = useCallback(addTasks, [addTasks]);
  const stableDeleteTask = useCallback(deleteTask, [deleteTask]);
  const stableSelectDate = useCallback(setSelectedDate, [setSelectedDate]);

  const dayTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => t.date === selectedDate)
        .sort((a, b) => {
          if (a.isUnskippable !== b.isUnskippable) return a.isUnskippable ? -1 : 1;
          return timeToMinutes(a.time) - timeToMinutes(b.time) || a.sortOrder - b.sortOrder;
        }),
    [data.tasks, selectedDate]
  );

  const doneCount = useMemo(() => dayTasks.filter((t) => t.completed).length, [dayTasks]);
  const visibleTasks = showAllTasks ? dayTasks : dayTasks.slice(0, 5);
  const hiddenCount = Math.max(0, dayTasks.length - visibleTasks.length);

  const currentTime24 = nowTime24(now);
  const nowMinutes = timeToMinutes(currentTime24);
  const isViewingToday = selectedDate === todayKey;

  const nowInsertIndex = useMemo(() => {
    if (!isViewingToday) return -1;
    return visibleTasks.findIndex((t) => !t.isUnskippable && t.time && timeToMinutes(t.time) > nowMinutes);
  }, [isViewingToday, visibleTasks, nowMinutes]);

  const workoutDay = getWorkoutDayForDate(selectedDate);
  const dayExercises = useMemo(
    () => (workoutDay ? data.workoutExercises.filter((ex) => ex.workoutDayId === workoutDay.id) : []),
    [data.workoutExercises, workoutDay]
  );
  const totalWorkoutSets = useMemo(() => dayExercises.reduce((sum, ex) => sum + ex.targetSets, 0), [dayExercises]);

  const loggedTodaySets = useMemo(
    () => data.workoutSets.filter((s) => s.date === selectedDate && s.completed),
    [data.workoutSets, selectedDate]
  );

  const bodyMuscleData = useMemo(() => {
    const volume: Partial<Record<MuscleGroup, number>> = {};
    const rawSets: Partial<Record<MuscleGroup, number>> = {};
    const primaryFlags: Partial<Record<MuscleGroup, boolean>> = {};

    if (loggedTodaySets.length > 0) {
      for (const s of loggedTodaySets) {
        for (const [m, f] of Object.entries(s.muscleGroups)) {
          const key = m as MuscleGroup;
          const weight = f ?? 0;
          if (weight <= 0) continue;
          volume[key] = (volume[key] ?? 0) + weight;
          rawSets[key] = (rawSets[key] ?? 0) + 1;
          if (weight >= 0.8) primaryFlags[key] = true;
        }
      }
      return { volume, rawSets, primaryFlags };
    }

    const scheduled = getScheduledMusclesForDate(selectedDate);
    for (const [m, w] of Object.entries(scheduled)) {
      const key = m as MuscleGroup;
      const weight = w ?? 0;
      if (weight <= 0) continue;
      volume[key] = weight;
      rawSets[key] = weight;
      if (weight >= 0.8) primaryFlags[key] = true;
    }
    for (const ex of dayExercises) {
      for (const [m, w] of Object.entries(ex.muscleGroups)) {
        const key = m as MuscleGroup;
        if ((w ?? 0) >= 0.8) primaryFlags[key] = true;
      }
    }
    return { volume, rawSets, primaryFlags };
  }, [loggedTodaySets, getScheduledMusclesForDate, selectedDate, dayExercises]);

  const getTopLiftForMuscle = useCallback(
    (muscle: MuscleGroup): WorkoutSet | null => {
      const matches = data.workoutSets.filter((s) => s.completed && (s.muscleGroups[muscle] ?? 0) > 0);
      if (matches.length === 0) return null;
      return matches.reduce((best, cur) =>
        cur.weightKg * (1 + cur.reps / 30) > best.weightKg * (1 + best.reps / 30) ? cur : best
      );
    },
    [data.workoutSets]
  );

  const metric = getDailyMetric(selectedDate);
  const waterPct = Math.min(1, data.settings.waterTargetMl > 0 ? metric.waterMl / data.settings.waterTargetMl : 0);
  const calorieGoal = data.settings.calorieGoal > 0 ? data.settings.calorieGoal : 2500;
  const caloriePct = Math.min(1, metric.calories / calorieGoal);
  const proteinPct = Math.min(1, data.settings.proteinTargetG > 0 ? metric.proteinG / data.settings.proteinTargetG : 0);
  const habitsDoneCount = useMemo(
    () => data.habits.filter((h) => isHabitDone(h.id, selectedDate)).length,
    [data.habits, isHabitDone, selectedDate]
  );

  const greeting = getGreeting(now);
  const longDateLabel = formatLongDate(selectedDate);

  return (
    <div className="mx-auto flex w-full max-w-[1440px] xl:w-[92%] flex-col md:min-h-[calc(100svh-3rem)] pb-24 md:pb-4">
      <header className="shrink-0 w-full space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[13.5px] text-[#a3a097] flex items-center gap-2.5">
              <span>{longDateLabel}</span>
              {!isViewingToday && (
                <button
                  onClick={() => setSelectedDate(todayKey)}
                  className="text-xs text-[#e8b86d] hover:underline underline-offset-4"
                >
                  Back to today
                </button>
              )}
            </p>
            <h1 className="mt-1 text-3xl sm:text-[44px] font-medium leading-tight tracking-[-0.025em] text-[#f3f1ec]">
              {greeting}, {data.settings.name}
            </h1>
          </div>
        </div>

        <PlannerInputBar
          selectedDate={selectedDate}
          todayKey={todayKey}
          onAddTasks={stableAddTasks}
          onDeleteTask={stableDeleteTask}
        />
      </header>

      {/* Open center breathing room for twilight mountains & lake */}
      <div className="h-[160px] sm:h-[200px] md:h-auto md:flex-1 md:min-h-[180px] pointer-events-none" aria-hidden="true" />

      {/* 4 Scaled-up warm glass cards with GPU hover lift & tactile taps */}
      <section className="shrink-0 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {/* 1. TODAY */}
        <motion.div
          whileHover={CARD_HOVER}
          className="glass-card rounded-[22px] p-6 flex flex-col justify-between min-h-[328px]"
        >
          <div>
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="text-[17px] font-medium text-[#f3f1ec]">Today</h2>
              <span className="text-[13px] text-[#a3a097] tabular-nums">
                {doneCount} of {dayTasks.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {visibleTasks.length === 0 ? (
                <p className="py-8 text-[15px] text-[#a3a097]">Nothing scheduled yet.</p>
              ) : (
                visibleTasks.map((task, idx) => (
                  <div key={task.id}>
                    {nowInsertIndex === idx && (
                      <div className="my-2 flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#e8b86d]" />
                        <div className="h-px flex-1 bg-[#e8b86d]/55" />
                        <span className="text-[11.5px] text-[#e8b86d] tabular-nums">
                          {formatTime12h(currentTime24)}
                        </span>
                      </div>
                    )}
                    <motion.button
                      whileTap={{ scale: 0.985 }}
                      onClick={() => toggleTask(task.id)}
                      className="group flex w-full items-center gap-2.5 rounded-xl px-1.5 py-2 text-left hover:bg-white/[0.045] transition-colors"
                    >
                      <motion.span
                        animate={task.completed ? { scale: [0.8, 1.12, 1] } : { scale: 1 }}
                        transition={CHECK_SPRING}
                        className={`flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                          task.completed
                            ? 'border-[#34d399] bg-[#34d399] text-[#05110c]'
                            : 'border-white/28 group-hover:border-white/50'
                        }`}
                      >
                        {task.completed && <Check className="h-3 w-3" strokeWidth={3} />}
                      </motion.span>
                      <div className="min-w-0 flex-1 flex items-center gap-1.5">
                        {task.isUnskippable && (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#e8b86d]" aria-label="Unskippable" />
                        )}
                        <span
                          className={`strike-label truncate text-[15px] ${
                            task.completed ? 'strike-label-done text-[#a3a097]/65' : 'text-[#f3f1ec]'
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>
                      {task.time && (
                        <span className="shrink-0 text-[12px] text-[#a3a097] tabular-nums">
                          {formatTime12h(task.time)}
                        </span>
                      )}
                    </motion.button>
                  </div>
                ))
              )}

              {isViewingToday && nowInsertIndex === -1 && visibleTasks.length > 0 && (
                <div className="mt-2.5 flex items-center gap-2 px-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#e8b86d]" />
                  <div className="h-px flex-1 bg-[#e8b86d]/50" />
                  <span className="text-[11.5px] text-[#e8b86d] tabular-nums">
                    Now {formatTime12h(currentTime24)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between text-[13px]">
            {hiddenCount > 0 || showAllTasks ? (
              <button
                onClick={() => setShowAllTasks((v) => !v)}
                className="text-[#a3a097] hover:text-[#f3f1ec] transition-colors"
              >
                {showAllTasks ? 'Show less' : `${hiddenCount} more`}
              </button>
            ) : (
              <span className="text-[#a3a097]/70">All shown</span>
            )}
            <button
              onClick={() => setActiveView('week')}
              className="text-[#a3a097] hover:text-[#e8b86d] transition-colors"
            >
              Week →
            </button>
          </div>
        </motion.div>

        {/* 2. WORKOUT — Self-contained sculpted Front/Back muscle preview with 3D cursor tilt */}
        <motion.div
          whileHover={CARD_HOVER}
          className="glass-card rounded-[22px] p-5 flex flex-col justify-between min-h-[328px]"
        >
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[17px] font-medium text-[#f3f1ec]">Workout</h2>
              <span className="text-[13px] text-[#a3a097] tabular-nums">
                {workoutDay?.isRest
                  ? dayExercises.length > 0
                    ? `${totalWorkoutSets} optional sets`
                    : 'Rest day'
                  : loggedTodaySets.length > 0
                    ? `${loggedTodaySets.length} / ${totalWorkoutSets} sets`
                    : `${totalWorkoutSets} planned`}
              </span>
            </div>

            <div>
              <p className="text-[24px] font-medium leading-tight text-[#f3f1ec]">
                {workoutDay?.name ?? 'Rest'}
              </p>
              <p className="mt-0.5 text-[13.5px] text-[#a3a097]">{workoutDay?.subtitle ?? 'Recovery'}</p>
            </div>

            <AnatomyViewer
              muscleVolume={bodyMuscleData.volume}
              muscleRawSets={bodyMuscleData.rawSets}
              musclePrimaryFlags={bodyMuscleData.primaryFlags}
              previewMode={loggedTodaySets.length === 0}
              isRestDay={Boolean(workoutDay?.isRest && loggedTodaySets.length === 0 && dayExercises.length === 0)}
              windowLabel="Today"
              getTopLiftForMuscle={getTopLiftForMuscle}
              compact
            />
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.07]">
            <span className="text-[13px] text-[#a3a097] truncate">Society gym</span>
            <motion.button
              whileTap={TAP_SCALE}
              onClick={() => setActiveView('workout')}
              className="pill-white shrink-0 px-5 py-2 text-[13px] inline-flex items-center gap-1.5"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {loggedTodaySets.length > 0 ? 'Continue' : 'Start'}
            </motion.button>
          </div>
        </motion.div>

        {/* 3. FUEL — Frosted glass water tumbler + Calories + Protein (Lean bulk) */}
        <motion.div
          whileHover={CARD_HOVER}
          className="glass-card rounded-[22px] p-5 flex flex-col justify-between min-h-[328px]"
        >
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="text-[17px] font-medium text-[#f3f1ec]">Fuel</h2>
            <span className="text-[13px] text-[#a3a097]">Lean bulk</span>
          </div>

          <div className="flex-1 flex flex-col justify-center space-y-3.5 py-1">
            {/* Water 2-column row */}
            <div className="flex items-center gap-2.5 xl:gap-3.5">
              <WaterGlass currentMl={metric.waterMl} targetMl={data.settings.waterTargetMl} />

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[12.5px] xl:text-[13px] text-[#a3a097]">Water</span>
                    {metric.waterMl > 0 && (
                      <motion.button
                        whileTap={TAP_SCALE}
                        onClick={() => undoWater(selectedDate)}
                        title="Undo water"
                        className="text-[#a3a097] hover:text-[#f3f1ec] transition-colors shrink-0"
                      >
                        <Undo2 className="h-3 w-3" />
                      </motion.button>
                    )}
                  </div>
                  <span className="text-[12px] xl:text-[13px] font-medium text-[#f3f1ec] tabular-nums whitespace-nowrap">
                    {displayWaterCompact(metric.waterMl, data.settings.waterTargetMl, data.settings.unitSystem)}
                  </span>
                </div>

                <div className="progress-track h-[7px] bg-white/[0.11]">
                  <motion.div
                    initial={false}
                    animate={{ scaleX: waterPct }}
                    transition={{ duration: 0.42, ease: SILK_EASE }}
                    className="progress-fill"
                    style={{
                      background: 'linear-gradient(90deg, #5d97b6 0%, #6ba9ca 100%)',
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[250, 500].map((amt) => (
                    <motion.button
                      key={amt}
                      whileTap={TAP_SCALE}
                      onClick={() => addWater(amt, selectedDate)}
                      className="fuel-pill flex items-center justify-center py-1 text-[12px] font-medium tabular-nums"
                    >
                      +{amt}
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>

            {/* Hairline divider */}
            <div className="h-px w-full bg-white/[0.08]" />

            {/* Calories row */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] text-[#a3a097]">Calories</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[12.5px] xl:text-[13.5px] font-medium text-[#f3f1ec] tabular-nums whitespace-nowrap">
                    {metric.calories} / {calorieGoal} kcal
                  </span>
                  {metric.calories > 0 && (
                    <motion.button
                      whileTap={TAP_SCALE}
                      onClick={() => undoCalories(selectedDate)}
                      title="Undo calories"
                      className="text-[#a3a097] hover:text-[#f3f1ec] transition-colors"
                    >
                      <Undo2 className="h-3 w-3" />
                    </motion.button>
                  )}
                  <motion.button
                    whileTap={TAP_SCALE}
                    onClick={() => setShowCalInput((v) => !v)}
                    title="Custom calories"
                    className="text-[#f3f1ec]/80 hover:text-[#f3f1ec] transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>

              <div className="progress-track h-[7px] bg-white/[0.11]">
                <motion.div
                  initial={false}
                  animate={{ scaleX: caloriePct }}
                  transition={{ duration: 0.42, ease: SILK_EASE }}
                  className="progress-fill"
                  style={{
                    background: '#e5c394',
                  }}
                />
              </div>

              {showCalInput ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = Number(calInput);
                    if (v > 0) {
                      addCalories(Math.round(v), selectedDate);
                      setCalInput('');
                      setShowCalInput(false);
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="number"
                    value={calInput}
                    onChange={(e) => setCalInput(e.target.value)}
                    placeholder="kcal"
                    className="min-w-0 flex-1 rounded-full bg-black/45 border border-white/15 px-3 py-1 text-xs text-[#f3f1ec] tabular-nums focus:outline-none"
                  />
                  <motion.button whileTap={TAP_SCALE} type="submit" className="pill-white px-3 py-1 text-xs">
                    Add
                  </motion.button>
                </form>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {[200, 400, 600].map((kcal) => (
                    <motion.button
                      key={kcal}
                      whileTap={TAP_SCALE}
                      onClick={() => addCalories(kcal, selectedDate)}
                      className="fuel-pill flex items-center justify-center py-1 text-[12px] font-medium tabular-nums"
                    >
                      +{kcal}
                    </motion.button>
                  ))}
                </div>
              )}
            </div>

            {/* Hairline divider */}
            <div className="h-px w-full bg-white/[0.08]" />

            {/* Protein row */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] text-[#a3a097]">Protein</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[12.5px] xl:text-[13.5px] font-medium text-[#f3f1ec] tabular-nums whitespace-nowrap">
                    {metric.proteinG} / {data.settings.proteinTargetG} g
                  </span>
                  {metric.proteinG > 0 && (
                    <motion.button
                      whileTap={TAP_SCALE}
                      onClick={() => undoProtein(selectedDate)}
                      title="Undo protein"
                      className="text-[#a3a097] hover:text-[#f3f1ec] transition-colors"
                    >
                      <Undo2 className="h-3 w-3" />
                    </motion.button>
                  )}
                  <motion.button
                    whileTap={TAP_SCALE}
                    onClick={() => setShowMealInput((v) => !v)}
                    title="Custom meal"
                    className="text-[#f3f1ec]/80 hover:text-[#f3f1ec] transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>

              <div className="progress-track h-[7px] bg-white/[0.11]">
                <motion.div
                  initial={false}
                  animate={{ scaleX: proteinPct }}
                  transition={{ duration: 0.42, ease: SILK_EASE }}
                  className="progress-fill"
                  style={{
                    background: 'linear-gradient(90deg, #e5c394 0%, #c6b88e 48%, #6fa98c 100%)',
                  }}
                />
              </div>

              {showMealInput ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const g = Number(mealGrams);
                    if (g > 0) {
                      addProtein(g, mealLabel.trim() || 'Meal', selectedDate);
                      setMealGrams('');
                      setMealLabel('');
                      setShowMealInput(false);
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="number"
                    value={mealGrams}
                    onChange={(e) => setMealGrams(e.target.value)}
                    placeholder="g"
                    className="w-14 rounded-full bg-black/45 border border-white/15 px-2.5 py-1 text-xs text-[#f3f1ec] tabular-nums focus:outline-none"
                  />
                  <input
                    type="text"
                    value={mealLabel}
                    onChange={(e) => setMealLabel(e.target.value)}
                    placeholder="Meal"
                    className="min-w-0 flex-1 rounded-full bg-black/45 border border-white/15 px-3 py-1 text-xs text-[#f3f1ec] focus:outline-none"
                  />
                  <motion.button whileTap={TAP_SCALE} type="submit" className="pill-white px-3 py-1 text-xs">
                    Add
                  </motion.button>
                </form>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {[10, 20, 30].map((g) => (
                    <motion.button
                      key={g}
                      whileTap={TAP_SCALE}
                      onClick={() => addProtein(g, 'Quick add', selectedDate)}
                      className="fuel-pill flex items-center justify-center py-1 text-[12px] font-medium tabular-nums"
                    >
                      +{g}
                    </motion.button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* 4. HABITS & FOCUS */}
        <motion.div
          whileHover={CARD_HOVER}
          className="glass-card rounded-[22px] p-6 flex flex-col justify-between min-h-[328px]"
        >
          <div>
            <div className="flex items-baseline justify-between mb-3.5">
              <button
                onClick={() => setActiveView('habits')}
                className="text-[17px] font-medium text-[#f3f1ec] hover:text-white"
              >
                Habits
              </button>
              <span className="text-[13px] text-[#a3a097] tabular-nums">
                {habitsDoneCount} of {data.habits.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {data.habits.slice(0, 5).map((h) => {
                const done = isHabitDone(h.id, selectedDate);
                const streak = getHabitStreak(h.id, selectedDate);
                return (
                  <motion.button
                    key={h.id}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => toggleHabit(h.id, selectedDate)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left hover:bg-white/[0.045] transition-colors"
                  >
                    <motion.span
                      animate={done ? { scale: [0.8, 1.12, 1] } : { scale: 1 }}
                      transition={CHECK_SPRING}
                      className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                        done ? 'border-[#34d399] bg-[#34d399] text-[#05110c]' : 'border-white/28'
                      }`}
                    >
                      {done && <Check className="h-3 w-3" strokeWidth={3} />}
                    </motion.span>
                    <span
                      className={`min-w-0 flex-1 truncate text-[15px] ${
                        done ? 'text-[#a3a097]/75' : 'text-[#f3f1ec]'
                      }`}
                    >
                      {h.title}
                    </span>
                    <span className="shrink-0 text-[12px] text-[#a3a097] tabular-nums">
                      {streak > 0 ? `${streak}d` : '—'}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2">
            <motion.button
              whileTap={TAP_SCALE}
              onClick={toggleFocusTimer}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#f3f1ec] hover:text-[#e8b86d] transition-colors tabular-nums"
            >
              {focusTimer.running ? (
                <Pause className="h-4 w-4 text-[#e8b86d] fill-current" />
              ) : (
                <Play className="h-4 w-4 text-[#e8b86d] fill-current" />
              )}
              <span>
                {focusTimer.running || focusTimer.remainingSec < focusTimer.durationMin * 60
                  ? formatCountdown(focusTimer.remainingSec)
                  : `Focus ${focusTimer.durationMin}m`}
              </span>
            </motion.button>

            <div className="flex items-center gap-1 text-[12px] tabular-nums">
              {[25, 50, 90].map((m) => (
                <motion.button
                  key={m}
                  whileTap={TAP_SCALE}
                  onClick={() => setFocusDuration(m)}
                  className={`rounded-full px-2.5 py-0.5 transition-colors ${
                    focusTimer.durationMin === m
                      ? 'bg-white/[0.12] text-[#f3f1ec]'
                      : 'text-[#a3a097] hover:text-[#f3f1ec]'
                  }`}
                >
                  {m}
                </motion.button>
              ))}
              {focusTimer.remainingSec < focusTimer.durationMin * 60 && (
                <button
                  onClick={() => setFocusDuration(focusTimer.durationMin)}
                  title="Reset"
                  className="text-[#a3a097] hover:text-[#f3f1ec] ml-0.5"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </section>

      <HorizonStrip
        todayKey={todayKey}
        selectedDate={selectedDate}
        tasks={data.tasks}
        onSelectDate={stableSelectDate}
      />
    </div>
  );
}
