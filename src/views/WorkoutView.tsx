import { useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronUp,
  History,
  Minus,
  Pause,
  Play,
  Plus,
  Settings2,
  Timer,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnatomyViewer } from '../components/AnatomyViewer';
import { inferMuscleGroupsForExercise, MUSCLE_LABELS } from '../data/muscles';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatMonthDay,
  formatShortDay,
  getWeekDays,
  getWeekStartMonday,
  parseDateKey,
} from '../lib/date';
import { INDICATOR_SPRING, TAP_SCALE } from '../lib/motion';
import { parseQuickWorkoutSet } from '../lib/nlp';
import { displayVolumeKg, displayWeight, weightUnitLabel } from '../lib/units';
import type { MuscleGroup, WorkoutExercise, WorkoutSet } from '../types';

type HeatmapWindow = 'today' | '7d' | '30d';
type RecordTab = 'prs' | 'history';

function fmtRest(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function WorkoutView() {
  const {
    data,
    todayKey,
    selectedDate,
    getWorkoutDayForDate,
    getBestSetForExercise,
    getLastSetForExercise,
    logOrUpdateSet,
    deleteWorkoutSet,
    addExerciseToDay,
    deleteExercise,
    restTimer,
    startRestTimer,
    pauseRestTimer,
    resumeRestTimer,
    extendRestTimer,
    skipRestTimer,
    setDefaultRestDuration,
    toggleRestSound,
    pushToast,
  } = useApp();

  const unit = data.settings.unitSystem;
  const [activeDate, setActiveDate] = useState(selectedDate);
  const [quickInput, setQuickInput] = useState('');
  const [heatmapWindow, setHeatmapWindow] = useState<HeatmapWindow>('today');
  const [recordTab, setRecordTab] = useState<RecordTab>('prs');
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);
  const [showRestConfig, setShowRestConfig] = useState(false);
  const [customRestSec, setCustomRestSec] = useState(String(restTimer.defaultDurationSec));

  const [newExName, setNewExName] = useState('');
  const [newExEquip, setNewExEquip] = useState('Dumbbells');
  const [newExSets, setNewExSets] = useState(3);
  const [newExReps, setNewExReps] = useState('10-12');
  const [newExWeight, setNewExWeight] = useState(10);

  const [draftRows, setDraftRows] = useState<Record<string, { weightKg: number; reps: number }>>({});
  const [extraSetCounts, setExtraSetCounts] = useState<Record<string, number>>({});

  const activeWorkoutDay = getWorkoutDayForDate(activeDate);
  const dayExercises = useMemo(
    () =>
      activeWorkoutDay
        ? data.workoutExercises
            .filter((ex) => ex.workoutDayId === activeWorkoutDay.id)
            .sort((a, b) => a.sortOrder - b.sortOrder)
        : [],
    [data.workoutExercises, activeWorkoutDay]
  );

  const [expandedExId, setExpandedExId] = useState<string | null>(dayExercises[0]?.id ?? null);
  const currentExpanded = dayExercises.some((e) => e.id === expandedExId)
    ? expandedExId
    : (dayExercises[0]?.id ?? null);

  const dateSets = useMemo(
    () => data.workoutSets.filter((s) => s.date === activeDate),
    [data.workoutSets, activeDate]
  );
  const completedSetsToday = useMemo(() => dateSets.filter((s) => s.completed), [dateSets]);
  const completedExercisesCount = useMemo(
    () => new Set(completedSetsToday.map((s) => s.exerciseName.toLowerCase())).size,
    [completedSetsToday]
  );
  const totalTargetSets = dayExercises.reduce(
    (sum, ex) => sum + Math.max(1, ex.targetSets + (extraSetCounts[ex.id] ?? 0)),
    0
  );

  // Active session duration (live minutes)
  const activeSession = useMemo(
    () => data.workoutSessions.find((ws) => ws.date === activeDate),
    [data.workoutSessions, activeDate]
  );
  const sessionDurationLabel = useMemo(() => {
    if (!activeSession || completedSetsToday.length === 0) return null;
    const startMs = new Date(activeSession.startedAt).getTime();
    const endMs = activeSession.finishedAt ? new Date(activeSession.finishedAt).getTime() : Date.now();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return null;
    const mins = Math.max(1, Math.round((endMs - startMs) / 60000));
    return `${mins} min`;
  }, [activeSession, completedSetsToday.length]);

  const handleQuickLog = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseQuickWorkoutSet(quickInput, data.workoutExercises);
    if (!parsed) {
      pushToast({ message: 'Try: "db press 14 x 10" or "pullups 12"', tone: 'amber' });
      return;
    }
    const existingForEx = dateSets.filter(
      (s) => s.exerciseName.toLowerCase() === parsed.exerciseName.toLowerCase()
    );
    const inferredMuscles =
      parsed.matchedExercise?.muscleGroups ?? inferMuscleGroupsForExercise(parsed.exerciseName);

    const res = logOrUpdateSet({
      dateKey: activeDate,
      workoutDayId: activeWorkoutDay?.id,
      exerciseId: parsed.matchedExercise?.id ?? null,
      exerciseName: parsed.exerciseName,
      setNumber: existingForEx.length + 1,
      weightKg: parsed.weightKg,
      reps: parsed.reps,
      completed: true,
      muscleGroups: inferredMuscles,
      autoStartRestSec: parsed.matchedExercise?.restSeconds ?? restTimer.defaultDurationSec,
    });
    if (parsed.matchedExercise) setExpandedExId(parsed.matchedExercise.id);
    if (!res.isPr) {
      pushToast({
        message: `Logged ${parsed.exerciseName} ${parsed.weightKg > 0 ? `${parsed.weightKg} kg × ` : ''}${parsed.reps}`,
        tone: 'emerald',
      });
    }
    setQuickInput('');
  };

  const weekStart = getWeekStartMonday(activeDate);
  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const weekCompletedDays = useMemo(
    () => weekDays.filter((dk) => data.workoutSets.some((s) => s.date === dk && s.completed)).length,
    [weekDays, data.workoutSets]
  );
  const weekVolumeKg = useMemo(
    () =>
      data.workoutSets
        .filter((s) => s.completed && weekDays.includes(s.date))
        .reduce((sum, s) => sum + Math.max(0, s.weightKg) * s.reps, 0),
    [data.workoutSets, weekDays]
  );

  // Rolling window sets (Today / Last 7 days / Last 30 days)
  const loggedInWindow = useMemo(() => {
    const startCut =
      heatmapWindow === 'today'
        ? activeDate
        : heatmapWindow === '7d'
          ? addDays(activeDate, -6)
          : addDays(activeDate, -29);
    return data.workoutSets.filter((s) => s.completed && s.date >= startCut && s.date <= activeDate);
  }, [data.workoutSets, heatmapWindow, activeDate]);

  const isPreviewMode = heatmapWindow === 'today' && loggedInWindow.length === 0;

  // Compute weighted volume, raw set counts, and primary flags for accurate 3D/list visualization
  const { muscleVolume, muscleRawSets, musclePrimaryFlags } = useMemo(() => {
    const vol: Partial<Record<MuscleGroup, number>> = {};
    const raw: Partial<Record<MuscleGroup, number>> = {};
    const prim: Partial<Record<MuscleGroup, boolean>> = {};

    if (loggedInWindow.length > 0) {
      for (const s of loggedInWindow) {
        const mg = Object.keys(s.muscleGroups).length > 0 ? s.muscleGroups : inferMuscleGroupsForExercise(s.exerciseName);
        for (const [m, factor] of Object.entries(mg)) {
          const key = m as MuscleGroup;
          const w = factor ?? 0;
          if (w <= 0) continue;
          vol[key] = (vol[key] ?? 0) + w;
          raw[key] = (raw[key] ?? 0) + 1;
          if (w >= 0.8) prim[key] = true;
        }
      }
      return { muscleVolume: vol, muscleRawSets: raw, musclePrimaryFlags: prim };
    }

    if (isPreviewMode) {
      for (const ex of dayExercises) {
        for (const [m, factor] of Object.entries(ex.muscleGroups)) {
          const key = m as MuscleGroup;
          const w = factor ?? 0;
          if (w <= 0) continue;
          vol[key] = (vol[key] ?? 0) + w * ex.targetSets;
          raw[key] = (raw[key] ?? 0) + ex.targetSets;
          if (w >= 0.8) prim[key] = true;
        }
      }
    }

    return { muscleVolume: vol, muscleRawSets: raw, musclePrimaryFlags: prim };
  }, [loggedInWindow, isPreviewMode, dayExercises]);

  // Dynamic per-muscle summary string directly under visualization
  const summaryParts = useMemo(() => {
    return (Object.entries(muscleRawSets) as [MuscleGroup, number | undefined][])
      .filter(([, count]) => (count ?? 0) > 0)
      .sort((a, b) => {
        const pa = musclePrimaryFlags[a[0]] ? 1 : 0;
        const pb = musclePrimaryFlags[b[0]] ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return (b[1] ?? 0) - (a[1] ?? 0);
      })
      .slice(0, 4)
      .map(([m, count]) => `${MUSCLE_LABELS[m]} – ${count} ${count === 1 ? 'set' : 'sets'}`);
  }, [muscleRawSets, musclePrimaryFlags]);

  const getTopLiftForMuscle = (muscle: MuscleGroup): WorkoutSet | null => {
    const matches = data.workoutSets.filter((s) => s.completed && (s.muscleGroups[muscle] ?? 0) > 0);
    if (matches.length === 0) return null;
    return matches.reduce((best, cur) =>
      cur.weightKg * (1 + cur.reps / 30) > best.weightKg * (1 + best.reps / 30) ? cur : best
    );
  };

  const getLastTrainedDateForMuscle = (muscle: MuscleGroup): string | null => {
    const matches = data.workoutSets
      .filter((s) => s.completed && (s.muscleGroups[muscle] ?? 0) > 0)
      .sort((a, b) => b.date.localeCompare(a.date));
    return matches[0] ? formatMonthDay(matches[0].date) : null;
  };

  const prList = useMemo(() => {
    const names = Array.from(new Set(data.workoutSets.filter((s) => s.completed).map((s) => s.exerciseName)));
    return names
      .map((name) => getBestSetForExercise(name))
      .filter((s): s is WorkoutSet => Boolean(s))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.workoutSets, getBestSetForExercise]);

  // Rich chronological session history with per-exercise sets × reps & weights
  const historyEntries = useMemo(() => {
    return [...data.workoutSessions]
      .filter((ws) => ws.completed || data.workoutSets.some((s) => s.sessionId === ws.id && s.completed))
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((ws) => {
        const sets = data.workoutSets.filter((s) => s.sessionId === ws.id && s.completed);
        const byEx = new Map<string, WorkoutSet[]>();
        for (const s of sets) {
          const list = byEx.get(s.exerciseName) ?? [];
          list.push(s);
          byEx.set(s.exerciseName, list);
        }
        const exercises = Array.from(byEx.entries()).map(([name, exSets]) => {
          const sorted = [...exSets].sort((a, b) => a.setNumber - b.setNumber);
          const summary = sorted
            .map((st) => `${st.weightKg > 0 ? displayWeight(st.weightKg, unit, 0) : 'BW'}×${st.reps}`)
            .join(', ');
          return { name, count: sorted.length, summary };
        });
        return { session: ws, exercises, totalSets: sets.length };
      });
  }, [data.workoutSessions, data.workoutSets, unit]);

  const getRowVals = (ex: WorkoutExercise, setNum: number, logged?: WorkoutSet, lastSet?: WorkoutSet | null) => {
    const key = `${activeDate}:${ex.id}:${setNum}`;
    if (draftRows[key]) return draftRows[key];
    if (logged) return { weightKg: logged.weightKg, reps: logged.reps };
    const defaultReps = Number(ex.targetReps.match(/\d+/)?.[0] ?? 10);
    return {
      weightKg: lastSet ? lastSet.weightKg : ex.defaultWeightKg,
      reps: lastSet ? lastSet.reps : defaultReps,
    };
  };

  const bumpRow = (
    ex: WorkoutExercise,
    setNum: number,
    field: 'weightKg' | 'reps',
    delta: number,
    logged?: WorkoutSet,
    lastSet?: WorkoutSet | null
  ) => {
    const key = `${activeDate}:${ex.id}:${setNum}`;
    const cur = getRowVals(ex, setNum, logged, lastSet);
    const next = { ...cur, [field]: Math.max(0, cur[field] + delta) };
    setDraftRows((prev) => ({ ...prev, [key]: next }));
    if (logged) {
      logOrUpdateSet({
        dateKey: activeDate,
        workoutDayId: activeWorkoutDay?.id,
        exerciseId: ex.id,
        exerciseName: ex.name,
        setNumber: setNum,
        weightKg: next.weightKg,
        reps: next.reps,
        completed: logged.completed,
        muscleGroups: ex.muscleGroups,
        existingSetId: logged.id,
      });
    }
  };

  const handleAddExercise = (e: FormEvent) => {
    e.preventDefault();
    if (!activeWorkoutDay || !newExName.trim()) return;
    addExerciseToDay({
      workoutDayId: activeWorkoutDay.id,
      name: newExName.trim(),
      aliases: [newExName.trim().toLowerCase()],
      equipment: newExEquip,
      muscleGroups: inferMuscleGroupsForExercise(newExName.trim()),
      targetSets: newExSets,
      targetReps: newExReps,
      defaultWeightKg: newExWeight,
      restSeconds: restTimer.defaultDurationSec,
      isBodyweight: newExWeight === 0,
      sortOrder: dayExercises.length + 1,
      notes: '',
    });
    setNewExName('');
    setShowAddExercise(false);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] xl:w-[92%] space-y-5 pb-28 md:pb-10">
      <header className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] text-[#f3f1ec]">
              {activeWorkoutDay?.name ?? 'Workout'}
              {activeWorkoutDay?.subtitle && (
                <span className="ml-2.5 text-sm sm:text-base font-normal text-[#a3a097]">
                  {activeWorkoutDay.subtitle}
                </span>
              )}
            </h1>
            <p className="mt-0.5 text-xs text-[#a3a097] tabular-nums">
              {formatShortDay(activeDate)}, {formatMonthDay(activeDate)}
              {dayExercises.length > 0 && ` · ${completedSetsToday.length} of ${totalTargetSets} sets`}
              {sessionDurationLabel && ` · ${sessionDurationLabel}`}
            </p>
          </div>

          {selectedMuscle && (
            <button
              onClick={() => setSelectedMuscle(null)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#34d399]/35 bg-[#34d399]/12 px-3 py-1 text-xs text-[#d1fae5] hover:bg-[#34d399]/20 transition-colors"
            >
              <span>Filter: {MUSCLE_LABELS[selectedMuscle]}</span>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <form
          onSubmit={handleQuickLog}
          className="glass-input flex w-full max-w-2xl items-center gap-2 rounded-full py-1.5 pl-5 pr-1.5"
        >
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder="Log a set, e.g. db press 14 x 10"
            className="w-full min-w-0 bg-transparent text-sm text-[#f3f1ec] placeholder:text-[#a3a097]/80 focus:outline-none"
          />
          <motion.button whileTap={TAP_SCALE} type="submit" className="pill-white shrink-0 px-5 py-1.5 text-xs">
            Log
          </motion.button>
        </form>
      </header>

      {/* Side-by-side layout at 1024px+ / 1280px */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL — Exercise Logger */}
        <section className="lg:col-span-7 space-y-2.5">
          {dayExercises.length === 0 ? (
            <div className="glass-card rounded-[22px] p-8 text-center space-y-3">
              <h2 className="text-lg font-medium text-[#f3f1ec]">{activeWorkoutDay?.name ?? 'Rest Day'}</h2>
              <p className="mx-auto max-w-md text-sm text-[#a3a097]">
                {activeWorkoutDay?.subtitle ?? 'Optional walk, mobility stretch, and hit 100g protein.'}
              </p>
              <motion.button
                whileTap={TAP_SCALE}
                onClick={() => {
                  logOrUpdateSet({
                    dateKey: activeDate,
                    workoutDayId: activeWorkoutDay?.id,
                    exerciseId: null,
                    exerciseName: 'Walk / Stretch',
                    setNumber: 1,
                    weightKg: 0,
                    reps: 20,
                    completed: true,
                    muscleGroups: { calves: 0.45, quads: 0.45 },
                  });
                  pushToast({ message: 'Logged 20-min walk', tone: 'emerald' });
                }}
                className="pill-white px-5 py-2 text-xs"
              >
                Log 20-min walk
              </motion.button>
            </div>
          ) : (
            <>
              {dayExercises.map((ex) => {
                const isExpanded = currentExpanded === ex.id;
                const rowCount = Math.max(1, ex.targetSets + (extraSetCounts[ex.id] ?? 0));
                const loggedForEx = dateSets.filter(
                  (s) => s.exerciseId === ex.id || s.exerciseName.toLowerCase() === ex.name.toLowerCase()
                );
                const doneForEx = loggedForEx.filter((s) => s.completed).length;
                const best = getBestSetForExercise(ex.name);
                const lastSet = getLastSetForExercise(ex.name, activeDate);
                const weightStep = ex.isBodyweight ? 1 : 2;
                const matchesSelected = Boolean(selectedMuscle && (ex.muscleGroups[selectedMuscle] ?? 0) > 0);
                const primaryTags = Object.entries(ex.muscleGroups)
                  .filter(([, w]) => (w ?? 0) >= 0.8)
                  .map(([m]) => MUSCLE_LABELS[m as MuscleGroup]);
                const secondaryTags = Object.entries(ex.muscleGroups)
                  .filter(([, w]) => (w ?? 0) > 0 && (w ?? 0) < 0.8)
                  .map(([m]) => MUSCLE_LABELS[m as MuscleGroup]);

                return (
                  <div
                    key={ex.id}
                    className={`glass-card rounded-[20px] overflow-hidden transition-colors ${
                      matchesSelected
                        ? 'border-l-2 border-l-[#34d399] border-white/18'
                        : selectedMuscle
                          ? 'opacity-55'
                          : isExpanded
                            ? 'border-white/18'
                            : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedExId(isExpanded ? null : ex.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[15px] font-medium text-[#f3f1ec]">{ex.name}</h3>
                          <span className="text-[11px] text-[#a3a097]">{ex.equipment}</span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1">
                            {Array.from({ length: rowCount }).map((_, i) => (
                              <span
                                key={i}
                                className={`h-1.5 w-1.5 rounded-full transition-colors ${
                                  i < doneForEx ? 'bg-[#34d399]' : 'bg-white/20'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] text-[#a3a097] tabular-nums">
                            {ex.targetSets} × {ex.targetReps}
                          </span>
                          {primaryTags.length > 0 && (
                            <span className="text-[10.5px] text-[#34d399]/90">
                              {primaryTags.join(', ')}
                            </span>
                          )}
                          {secondaryTags.length > 0 && (
                            <span className="hidden sm:inline text-[10.5px] text-[#a3a097]/75">
                              + {secondaryTags.join(', ')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 text-right">
                        {isExpanded && best ? (
                          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#e8b86d] tabular-nums">
                            <Trophy className="h-3 w-3" />
                            Best {best.weightKg > 0 ? displayWeight(best.weightKg, unit, 0) : 'BW'} × {best.reps}
                          </span>
                        ) : lastSet ? (
                          <span className="text-xs text-[#a3a097] tabular-nums">
                            Last {lastSet.weightKg > 0 ? displayWeight(lastSet.weightKg, unit, 0) : 'BW'} × {lastSet.reps}
                          </span>
                        ) : null}
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-[#a3a097]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#a3a097]" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-white/[0.07] px-3 sm:px-5 pb-4 pt-3 space-y-1.5">
                        <div className="grid grid-cols-[32px_1fr_1fr_1fr_38px] gap-2 px-2 pb-1 text-[10px] text-[#a3a097]">
                          <span>Set</span>
                          <span>Last</span>
                          <span className="text-center">Weight ({weightUnitLabel(unit)})</span>
                          <span className="text-center">Reps</span>
                          <span className="text-right">Done</span>
                        </div>

                        {Array.from({ length: rowCount }).map((_, idx) => {
                          const setNum = idx + 1;
                          const logged = loggedForEx.find((s) => s.setNumber === setNum);
                          const vals = getRowVals(ex, setNum, logged, lastSet);
                          const isDone = Boolean(logged?.completed);

                          return (
                            <div
                              key={setNum}
                              className={`grid grid-cols-[32px_1fr_1fr_1fr_38px] items-center gap-2 rounded-2xl px-2 py-2 transition-colors ${
                                isDone ? 'emerald-done-row' : 'inner-row'
                              }`}
                            >
                              <div className="flex flex-col items-start">
                                <span className="text-xs font-medium text-[#f3f1ec] tabular-nums">{setNum}</span>
                                {logged?.isPr && (
                                  <span className="text-[9px] font-semibold text-[#34d399] leading-none">
                                    Best
                                  </span>
                                )}
                              </div>

                              <div className="text-[11px] text-[#a3a097] tabular-nums truncate">
                                {lastSet
                                  ? `${lastSet.weightKg > 0 ? displayWeight(lastSet.weightKg, unit, 0) : 'BW'} × ${lastSet.reps}`
                                  : '—'}
                              </div>

                              <div className="flex items-center justify-center gap-1">
                                <motion.button
                                  whileTap={{ scale: 0.88 }}
                                  type="button"
                                  onClick={() => bumpRow(ex, setNum, 'weightKg', -weightStep, logged, lastSet)}
                                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-[#f3f1ec] hover:bg-white/[0.12]"
                                >
                                  <Minus className="h-3 w-3" />
                                </motion.button>
                                <span className="min-w-[34px] text-center text-xs sm:text-sm font-medium text-[#f3f1ec] tabular-nums">
                                  {vals.weightKg === 0 && ex.isBodyweight
                                    ? 'BW'
                                    : unit === 'imperial'
                                      ? Math.round(vals.weightKg * 2.20462)
                                      : vals.weightKg}
                                </span>
                                <motion.button
                                  whileTap={{ scale: 0.88 }}
                                  type="button"
                                  onClick={() => bumpRow(ex, setNum, 'weightKg', weightStep, logged, lastSet)}
                                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-[#f3f1ec] hover:bg-white/[0.12]"
                                >
                                  <Plus className="h-3 w-3" />
                                </motion.button>
                              </div>

                              <div className="flex items-center justify-center gap-1">
                                <motion.button
                                  whileTap={{ scale: 0.88 }}
                                  type="button"
                                  onClick={() => bumpRow(ex, setNum, 'reps', -1, logged, lastSet)}
                                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-[#f3f1ec] hover:bg-white/[0.12]"
                                >
                                  <Minus className="h-3 w-3" />
                                </motion.button>
                                <span className="min-w-[24px] text-center text-xs sm:text-sm font-medium text-[#f3f1ec] tabular-nums">
                                  {vals.reps}
                                </span>
                                <motion.button
                                  whileTap={{ scale: 0.88 }}
                                  type="button"
                                  onClick={() => bumpRow(ex, setNum, 'reps', 1, logged, lastSet)}
                                  className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-[#f3f1ec] hover:bg-white/[0.12]"
                                >
                                  <Plus className="h-3 w-3" />
                                </motion.button>
                              </div>

                              <div className="flex justify-end">
                                <motion.button
                                  whileTap={{ scale: 0.88 }}
                                  type="button"
                                  onClick={() =>
                                    logOrUpdateSet({
                                      dateKey: activeDate,
                                      workoutDayId: activeWorkoutDay?.id,
                                      exerciseId: ex.id,
                                      exerciseName: ex.name,
                                      setNumber: setNum,
                                      weightKg: vals.weightKg,
                                      reps: vals.reps,
                                      completed: !isDone,
                                      muscleGroups: ex.muscleGroups,
                                      existingSetId: logged?.id,
                                      autoStartRestSec: !isDone ? ex.restSeconds : undefined,
                                    })
                                  }
                                  className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                                    isDone
                                      ? 'check-bounce border-[#34d399] bg-[#34d399] text-[#05110c]'
                                      : 'border-white/25 hover:border-white/50'
                                  }`}
                                >
                                  {isDone && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                                </motion.button>
                              </div>
                            </div>
                          );
                        })}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px]">
                          <div className="flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() =>
                                setExtraSetCounts((prev) => ({ ...prev, [ex.id]: (prev[ex.id] ?? 0) + 1 }))
                              }
                              className="text-[#e8b86d] hover:underline"
                            >
                              + Add a set
                            </button>
                            {rowCount > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const lastLogged = loggedForEx.find((s) => s.setNumber === rowCount);
                                  if (lastLogged) deleteWorkoutSet(lastLogged.id);
                                  setExtraSetCounts((prev) => ({
                                    ...prev,
                                    [ex.id]: Math.max(-(ex.targetSets - 1), (prev[ex.id] ?? 0) - 1),
                                  }));
                                }}
                                className="text-[#a3a097] hover:text-rose-300"
                              >
                                Remove a set
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteExercise(ex.id)}
                            className="inline-flex items-center gap-1 text-[#a3a097] hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {showAddExercise ? (
                <form
                  onSubmit={handleAddExercise}
                  className="glass-card rounded-[20px] p-4 grid grid-cols-2 sm:grid-cols-6 gap-2"
                >
                  <input
                    type="text"
                    value={newExName}
                    onChange={(e) => setNewExName(e.target.value)}
                    placeholder="Exercise (auto-maps muscles)"
                    className="col-span-2 sm:col-span-3 rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-[#f3f1ec] focus:outline-none"
                  />
                  <select
                    value={newExEquip}
                    onChange={(e) => setNewExEquip(e.target.value)}
                    className="rounded-xl bg-[#0d0e0d] border border-white/12 px-2.5 py-2 text-xs text-[#f3f1ec]"
                  >
                    <option>Dumbbells</option>
                    <option>Lat Pulldown</option>
                    <option>Cable Machine</option>
                    <option>Pull-up Bar</option>
                    <option>Bodyweight</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={newExSets}
                    onChange={(e) => setNewExSets(Number(e.target.value) || 3)}
                    placeholder="Sets"
                    className="rounded-xl bg-black/40 border border-white/12 px-2.5 py-2 text-xs text-[#f3f1ec] tabular-nums"
                  />
                  <input
                    type="number"
                    value={newExWeight}
                    onChange={(e) => setNewExWeight(Number(e.target.value) || 0)}
                    placeholder="kg"
                    className="rounded-xl bg-black/40 border border-white/12 px-2.5 py-2 text-xs text-[#f3f1ec] tabular-nums"
                  />
                  <input
                    type="text"
                    value={newExReps}
                    onChange={(e) => setNewExReps(e.target.value)}
                    placeholder="Reps (10-12)"
                    className="col-span-2 rounded-xl bg-black/40 border border-white/12 px-3 py-2 text-xs text-[#f3f1ec]"
                  />
                  <button type="submit" className="pill-white col-span-1 py-2 text-xs">
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddExercise(false)}
                    className="col-span-1 text-xs text-[#a3a097] hover:text-[#f3f1ec]"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setShowAddExercise(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/16 py-2.5 text-xs text-[#a3a097] hover:border-white/28 hover:text-[#f3f1ec] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" /> Add exercise
                </button>
              )}
            </>
          )}
        </section>

        {/* RIGHT PANEL — Background-Accurate Rest Timer, 3D Muscle Scan, Summary & PRs/History */}
        <aside className="lg:col-span-5 space-y-4">
          {/* Rest Timer Floating Pill */}
          <div className="glass-card rounded-[22px] px-4 py-2.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className={`h-4 w-4 ${restTimer.running ? 'text-[#e8b86d]' : 'text-[#a3a097]'}`} />
                <span className="text-sm font-medium text-[#f3f1ec] tabular-nums">
                  {restTimer.running || restTimer.paused || restTimer.remainingSec > 0
                    ? `Rest ${fmtRest(restTimer.remainingSec)}`
                    : `Rest ${fmtRest(restTimer.defaultDurationSec)}`}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {restTimer.running || restTimer.paused || restTimer.remainingSec > 0 ? (
                  <>
                    <motion.button
                      whileTap={TAP_SCALE}
                      onClick={() => extendRestTimer(30)}
                      className="micro-pill px-2.5 py-1 text-[11px] tabular-nums"
                    >
                      +30 s
                    </motion.button>
                    <motion.button
                      whileTap={TAP_SCALE}
                      onClick={restTimer.running ? pauseRestTimer : resumeRestTimer}
                      title={restTimer.running ? 'Pause' : 'Resume'}
                      className="micro-pill p-1.5"
                    >
                      {restTimer.running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 fill-current" />}
                    </motion.button>
                    <button
                      onClick={skipRestTimer}
                      className="px-2 py-1 text-[11px] text-[#a3a097] hover:text-[#f3f1ec]"
                    >
                      Skip
                    </button>
                  </>
                ) : (
                  <motion.button
                    whileTap={TAP_SCALE}
                    onClick={() => startRestTimer(restTimer.defaultDurationSec)}
                    className="micro-pill px-3.5 py-1 text-[11px]"
                  >
                    Start
                  </motion.button>
                )}

                <button
                  onClick={toggleRestSound}
                  title={restTimer.soundEnabled ? 'Mute chime' : 'Enable chime'}
                  className="rounded-full p-1.5 text-[#a3a097] hover:text-[#f3f1ec]"
                >
                  {restTimer.soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={() => setShowRestConfig((v) => !v)}
                  title="Custom rest duration"
                  className="rounded-full p-1.5 text-[#a3a097] hover:text-[#e8b86d]"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {showRestConfig && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-2.5 text-[11px]">
                {[60, 90, 120, 150, 180].map((sec) => (
                  <button
                    key={sec}
                    onClick={() => {
                      setDefaultRestDuration(sec);
                      setCustomRestSec(String(sec));
                      setShowRestConfig(false);
                    }}
                    className={`rounded-full px-2.5 py-1 tabular-nums border transition-colors ${
                      restTimer.defaultDurationSec === sec
                        ? 'border-[#e8b86d]/50 bg-[#e8b86d]/15 text-[#f3f1ec]'
                        : 'border-white/10 text-[#a3a097] hover:text-[#f3f1ec]'
                    }`}
                  >
                    {fmtRest(sec)}
                  </button>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = Number(customRestSec);
                    if (v >= 15 && v <= 600) {
                      setDefaultRestDuration(v);
                      setShowRestConfig(false);
                    }
                  }}
                  className="flex items-center gap-1 ml-auto"
                >
                  <input
                    type="number"
                    min={15}
                    max={600}
                    value={customRestSec}
                    onChange={(e) => setCustomRestSec(e.target.value)}
                    className="w-14 rounded-full bg-black/45 border border-white/15 px-2 py-1 text-center text-[11px] text-[#f3f1ec] tabular-nums focus:outline-none"
                  />
                  <button type="submit" className="pill-white px-2.5 py-1 text-[10px]">
                    Set s
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Dual Front/Back Sculpted Anatomy + Time Filters + Dynamic Summary */}
          <div className="glass-card rounded-[22px] p-5 space-y-4">
            <div className="flex items-center justify-center">
              <div className="flex items-center gap-1 rounded-full bg-black/35 border border-white/10 p-1 text-xs">
                {(
                  [
                    { id: 'today', label: 'Today' },
                    { id: '7d', label: 'Last 7 days' },
                    { id: '30d', label: 'Last 30 days' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setHeatmapWindow(t.id)}
                    className={`relative rounded-full px-3.5 py-1 transition-colors ${
                      heatmapWindow === t.id ? 'text-[#f3f1ec] font-medium' : 'text-[#a3a097] hover:text-[#f3f1ec]'
                    }`}
                  >
                    {heatmapWindow === t.id && (
                      <motion.span
                        layoutId="workout-window-pill"
                        transition={INDICATOR_SPRING}
                        className="absolute inset-0 rounded-full bg-white/[0.12]"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <AnatomyViewer
              muscleVolume={muscleVolume}
              muscleRawSets={muscleRawSets}
              musclePrimaryFlags={musclePrimaryFlags}
              previewMode={isPreviewMode}
              windowLabel={heatmapWindow === 'today' ? 'Today' : heatmapWindow === '7d' ? '7d' : '30d'}
              isRestDay={Boolean(
                heatmapWindow === 'today' &&
                  activeWorkoutDay?.isRest &&
                  completedSetsToday.length === 0 &&
                  dayExercises.length === 0
              )}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={setSelectedMuscle}
              getTopLiftForMuscle={getTopLiftForMuscle}
              getLastTrainedDateForMuscle={getLastTrainedDateForMuscle}
            />

            {/* Dynamic Workout Summary directly under visualization */}
            <div className="border-t border-white/[0.07] pt-3 space-y-1.5 text-center">
              <p className="text-xs text-[#f3f1ec] tabular-nums">
                {completedSetsToday.length} {completedSetsToday.length === 1 ? 'set' : 'sets'} completed
                {' · '}
                {completedExercisesCount} {completedExercisesCount === 1 ? 'exercise' : 'exercises'}
                {sessionDurationLabel ? ` · ${sessionDurationLabel}` : ''}
              </p>
              <p className="text-[11.5px] text-[#a3a097] tabular-nums">
                {summaryParts.length > 0
                  ? `${isPreviewMode ? 'Planned: ' : ''}${summaryParts.join(' · ')}`
                  : 'Muscles light up as you log sets'}
              </p>
            </div>
          </div>

          {/* Personal Bests & Rich History Tabs */}
          <div className="glass-card rounded-[22px] p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-white/[0.07] pb-2">
              <button
                onClick={() => setRecordTab('prs')}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-colors ${
                  recordTab === 'prs' ? 'text-[#f3f1ec] font-medium' : 'text-[#a3a097] hover:text-[#f3f1ec]'
                }`}
              >
                {recordTab === 'prs' && (
                  <motion.span
                    layoutId="workout-record-pill"
                    transition={INDICATOR_SPRING}
                    className="absolute inset-0 rounded-full bg-white/[0.11]"
                  />
                )}
                <Trophy className="relative z-10 h-3.5 w-3.5 text-[#e8b86d]" />
                <span className="relative z-10">Personal Bests</span>
              </button>
              <button
                onClick={() => setRecordTab('history')}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-colors ${
                  recordTab === 'history' ? 'text-[#f3f1ec] font-medium' : 'text-[#a3a097] hover:text-[#f3f1ec]'
                }`}
              >
                {recordTab === 'history' && (
                  <motion.span
                    layoutId="workout-record-pill"
                    transition={INDICATOR_SPRING}
                    className="absolute inset-0 rounded-full bg-white/[0.11]"
                  />
                )}
                <History className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">History</span>
              </button>
            </div>

            {recordTab === 'prs' ? (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {prList.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#a3a097]">
                    No personal bests yet — log your first set to start tracking.
                  </p>
                ) : (
                  prList.map((pr) => (
                    <div
                      key={pr.id}
                      className="inner-row flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-[#f3f1ec] truncate">{pr.exerciseName}</span>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="text-[#34d399] font-medium">
                          {pr.weightKg > 0 ? displayWeight(pr.weightKg, unit, 0) : 'BW'} × {pr.reps}
                        </span>
                        <span className="text-[10px] text-[#a3a097]">{formatMonthDay(pr.date)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {historyEntries.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#a3a097]">No sessions logged yet.</p>
                ) : (
                  historyEntries.map(({ session, exercises, totalSets }) => (
                    <button
                      key={session.id}
                      onClick={() => setActiveDate(session.date)}
                      className="inner-row block w-full rounded-xl p-3 text-left"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-medium text-[#f3f1ec]">{session.name}</span>
                          <span className="ml-2 text-[10.5px] text-[#a3a097] tabular-nums">{session.date}</span>
                        </div>
                        <span className="text-[#34d399] font-medium tabular-nums">
                          {totalSets} sets · {displayVolumeKg(session.totalVolumeKg, unit)}
                        </span>
                      </div>
                      <div className="mt-1.5 space-y-0.5">
                        {exercises.map((ex) => (
                          <p key={ex.name} className="truncate text-[11px] text-[#a3a097] tabular-nums">
                            <span className="text-[#f3f1ec]/90">{ex.name}</span>: {ex.summary}
                          </p>
                        ))}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom This Week Strip */}
      <section className="glass-card rounded-[20px] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-medium text-[#f3f1ec]">This week</h2>
          <span className="text-xs text-[#a3a097] tabular-nums">
            {weekCompletedDays} of {weekDays.filter((dk) => !getWorkoutDayForDate(dk)?.isRest).length} done · {displayVolumeKg(weekVolumeKg, unit)} lifted
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {weekDays.map((dk) => {
            const wd = getWorkoutDayForDate(dk);
            const hasDone = data.workoutSets.some((s) => s.date === dk && s.completed);
            const isSelected = dk === activeDate;
            const isToday = dk === todayKey;

            return (
              <button
                key={dk}
                onClick={() => setActiveDate(dk)}
                className={`flex min-w-[96px] flex-1 shrink-0 flex-col items-start rounded-2xl border p-2.5 text-left transition-colors ${
                  isSelected
                    ? 'border-[#e8b86d]/40 bg-white/[0.08]'
                    : hasDone
                      ? 'border-[#34d399]/35 bg-[#34d399]/[0.08]'
                      : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className={`text-[10px] ${isToday ? 'text-[#e8b86d] font-medium' : 'text-[#a3a097]'}`}>
                    {formatShortDay(dk)} {parseDateKey(dk).getDate()}
                  </span>
                  {hasDone && <Check className="h-3 w-3 text-[#34d399]" strokeWidth={3} />}
                </div>
                <span className="mt-1 truncate w-full text-[11.5px] font-medium text-[#f3f1ec]">
                  {wd?.name ?? 'Rest'}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
