import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildDailyRecurringTasks, buildDefaultWorkoutPlan, createCleanSnapshot, createDemoSnapshot } from '../data/defaults';
import { inferMuscleGroupsForExercise } from '../data/muscles';
import { apiRequest, checkD1Health, fetchBootstrap } from '../lib/api';
import { addDays, toDateKey } from '../lib/date';
import { playTimerChime } from '../lib/sound';
import { exportSnapshotJson, loadLocalSnapshot, saveLocalSnapshot } from '../lib/storage';
import type {
  AppDataSnapshot,
  DailyMetric,
  FocusSession,
  Goal,
  GoalStep,
  Habit,
  JournalEntry,
  MuscleGroup,
  Settings,
  SyncMode,
  SyncStatus,
  Task,
  ToastItem,
  ViewId,
  WorkoutDay,
  WorkoutExercise,
  WorkoutSession,
  WorkoutSet,
} from '../types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function estimateOneRm(weightKg: number, reps: number): number {
  if (weightKg <= 0) return reps; // bodyweight PR tracks max reps
  return weightKg * (1 + reps / 30);
}

interface FocusTimerState {
  durationMin: number;
  remainingSec: number;
  running: boolean;
  linkedTaskId: string | null;
  linkedTaskTitle: string | null;
}

interface RestTimerState {
  totalSec: number;
  remainingSec: number;
  defaultDurationSec: number;
  endTimeMs: number | null;
  running: boolean;
  paused: boolean;
  soundEnabled: boolean;
}

interface AppContextValue {
  data: AppDataSnapshot;
  activeView: ViewId;
  setActiveView: (v: ViewId) => void;
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  todayKey: string;
  now: Date;
  syncMode: SyncMode;
  syncStatus: SyncStatus;
  unlocked: boolean;
  unlockApp: () => void;
  lockApp: () => void;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;

  // Helpers
  getDailyMetric: (dateKey: string) => DailyMetric;
  getHabitStreak: (habitId: string, asOfDate?: string) => number;
  getLongestHabitStreak: (habitId: string) => number;
  isHabitDone: (habitId: string, dateKey: string) => boolean;
  getUnskippableStreak: () => number;
  getWorkoutDayForDate: (dateKey: string) => WorkoutDay | undefined;
  getScheduledMusclesForDate: (dateKey: string) => Partial<Record<MuscleGroup, number>>;
  getBestSetForExercise: (exerciseName: string) => WorkoutSet | null;
  getLastSetForExercise: (exerciseName: string, beforeDate?: string) => WorkoutSet | null;

  // Mutations
  updateSettings: (patch: Partial<Settings>) => void;
  addTasks: (items: Array<Partial<Task> & { title: string; date?: string }>, toastMessage?: string) => Task[];
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;

  toggleHabit: (habitId: string, dateKey: string) => void;
  addHabit: (title: string, category: string, isUnskippable: boolean) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;

  addGoal: (title: string) => Goal;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  addGoalStep: (goalId: string, title: string) => void;
  toggleGoalStep: (stepId: string) => void;
  deleteGoalStep: (stepId: string) => void;

  addWater: (amountMl: number, dateKey?: string) => void;
  undoWater: (dateKey?: string) => void;
  setWater: (waterMl: number, dateKey?: string) => void;
  addCalories: (amountKcal: number, dateKey?: string) => void;
  undoCalories: (dateKey?: string) => void;
  setCalories: (calories: number, dateKey?: string) => void;
  addProtein: (amountG: number, label?: string, dateKey?: string) => void;
  undoProtein: (dateKey?: string) => void;
  setProtein: (proteinG: number, dateKey?: string) => void;
  logWeight: (weightKg: number, dateKey?: string, bodyFatPct?: number | null, notes?: string) => void;
  deleteWeightLog: (id: string) => void;

  ensureSessionForDate: (dateKey: string, workoutDayId?: string) => WorkoutSession;
  logOrUpdateSet: (params: {
    dateKey: string;
    workoutDayId?: string;
    exerciseId: string | null;
    exerciseName: string;
    setNumber: number;
    weightKg: number;
    reps: number;
    completed: boolean;
    muscleGroups: Partial<Record<MuscleGroup, number>>;
    existingSetId?: string;
    autoStartRestSec?: number;
  }) => { isPr: boolean; set: WorkoutSet };
  deleteWorkoutSet: (setId: string) => void;
  addExerciseToDay: (ex: Omit<WorkoutExercise, 'id'>) => void;
  deleteExercise: (id: string) => void;

  saveDailyNotes: (dateKey: string, notes: string) => void;
  saveJournalEntry: (entry: Omit<JournalEntry, 'updatedAt'>) => void;
  logFocusSession: (durationMin: number, taskId: string | null, taskTitle: string | null, status?: string) => void;

  // Focus timer
  focusTimer: FocusTimerState;
  setFocusDuration: (minutes: number) => void;
  toggleFocusTimer: () => void;
  resetFocusTimer: () => void;
  setFocusLinkedTask: (taskId: string | null, taskTitle: string | null) => void;

  // Rest timer (background-tab accurate via Date.now() target endTimeMs)
  restTimer: RestTimerState;
  startRestTimer: (seconds?: number) => void;
  pauseRestTimer: () => void;
  resumeRestTimer: () => void;
  extendRestTimer: (deltaSec: number) => void;
  skipRestTimer: () => void;
  setDefaultRestDuration: (seconds: number) => void;
  toggleRestSound: () => void;

  // Backup
  exportBackup: () => void;
  importBackup: (rawJson: string) => boolean;
  loadDemoData: () => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function ensureDailyState(snapshot: AppDataSnapshot, todayKey: string): AppDataSnapshot {
  let tasks = snapshot.tasks;
  let changed = false;

  // Rollover incomplete non-recurring unskippables from earlier dates
  if (snapshot.settings.rolloverUnskippables) {
    tasks = tasks.map((t) => {
      if (t.isUnskippable && !t.completed && t.date < todayKey && !t.recurrenceKey) {
        changed = true;
        return {
          ...t,
          originalDate: t.originalDate ?? t.date,
          date: todayKey,
          isCarriedOver: true,
        };
      }
      return t;
    });
  }

  // Shorten legacy recurring labels automatically for clean display
  tasks = tasks.map((t) => {
    if (t.recurrenceKey === 'daily-code' && t.title === 'Daily Coding (Web Dev / Automation)') {
      changed = true;
      return { ...t, title: 'Daily Coding' };
    }
    if (t.recurrenceKey === 'daily-college' && t.title === 'College Study / Assignments') {
      changed = true;
      return { ...t, title: 'College Study' };
    }
    return t;
  });

  // Migrate older 5-day or 4-day split to 6-day alternating Push / Pull + Legs (only Sunday Rest)
  let workoutDays = snapshot.workoutDays;
  let workoutExercises = snapshot.workoutExercises;
  const hasLegacySplit = workoutDays.some(
    (wd) =>
      wd.name === 'Back, Arms & Abs' ||
      wd.name === 'Push & Chest' ||
      wd.name === 'Push & Chest Focus' ||
      wd.name === 'Rest / Core' ||
      (wd.dayOfWeek === 3 && wd.isRest) ||
      (wd.dayOfWeek === 6 && wd.isRest)
  );
  if (hasLegacySplit) {
    const plan = buildDefaultWorkoutPlan();
    workoutDays = plan.workoutDays;
    workoutExercises = plan.workoutExercises;
    changed = true;
  } else {
    // Sync granular primary/secondary muscle maps onto preloaded society gym exercises
    const needsGranular = workoutExercises.some(
      (ex) =>
        (ex.name === 'Incline Dumbbell Press' && !ex.muscleGroups.upper_chest) ||
        (ex.name === 'Dumbbell Hammer Curl' && !ex.muscleGroups.brachialis) ||
        (ex.name === 'Dumbbell Romanian Deadlift (RDL)' && !ex.muscleGroups.lower_back)
    );
    if (needsGranular) {
      workoutExercises = workoutExercises.map((ex) => ({
        ...ex,
        muscleGroups: inferMuscleGroupsForExercise(ex.name),
      }));
      changed = true;
    }
  }

  // Ensure the 4 recurring daily unskippable tasks exist as UNCHECKED for todayKey
  const existingKeysToday = new Set(
    tasks.filter((t) => t.date === todayKey && t.recurrenceKey).map((t) => t.recurrenceKey)
  );
  const missingRecurring = buildDailyRecurringTasks(todayKey).filter(
    (rt) => rt.recurrenceKey && !existingKeysToday.has(rt.recurrenceKey)
  );
  if (missingRecurring.length > 0) {
    changed = true;
    tasks = [...tasks, ...missingRecurring];
  }

  // Ensure calorieGoal & dailyMetrics.calories exist on migrated caches
  let settings = snapshot.settings;
  if (typeof settings.calorieGoal !== 'number' || Number.isNaN(settings.calorieGoal)) {
    settings = { ...settings, calorieGoal: 2500 };
    changed = true;
  }
  let dailyMetrics = snapshot.dailyMetrics;
  if (dailyMetrics.some((m) => typeof m.calories !== 'number' || Number.isNaN(m.calories))) {
    dailyMetrics = dailyMetrics.map((m) => ({
      ...m,
      calories: typeof m.calories === 'number' && !Number.isNaN(m.calories) ? m.calories : 0,
    }));
    changed = true;
  }

  return changed ? { ...snapshot, settings, tasks, dailyMetrics, workoutDays, workoutExercises } : snapshot;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<Date>(() => new Date());
  const todayKey = useMemo(() => toDateKey(now), [now.getFullYear(), now.getMonth(), now.getDate()]);
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey(new Date()));
  const [activeView, setActiveView] = useState<ViewId>('today');

  const [data, setData] = useState<AppDataSnapshot>(() => {
    const local = loadLocalSnapshot();
    const base = local ?? createCleanSnapshot(toDateKey(new Date()));
    return ensureDailyState(base, toDateKey(new Date()));
  });

  // Automatically reset/seed recurring daily tasks when local midnight passes
  const prevTodayRef = useRef(todayKey);
  useEffect(() => {
    if (prevTodayRef.current !== todayKey) {
      prevTodayRef.current = todayKey;
      setSelectedDate((prev) => (prev < todayKey ? todayKey : prev));
      setData((prev) => ensureDailyState(prev, todayKey));
    }
  }, [todayKey]);

  const [syncMode, setSyncMode] = useState<SyncMode>('checking');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    const local = loadLocalSnapshot();
    return !(local?.settings.hasPasscode && local.settings.passcodeHash);
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastTimersRef = useRef<Record<string, number>>({});

  const [focusTimer, setFocusTimer] = useState<FocusTimerState>({
    durationMin: 50,
    remainingSec: 50 * 60,
    running: false,
    linkedTaskId: null,
    linkedTaskTitle: null,
  });

  const [restTimer, setRestTimer] = useState<RestTimerState>({
    totalSec: 120,
    remainingSec: 0,
    defaultDurationSec: 120,
    endTimeMs: null,
    running: false,
    paused: false,
    soundEnabled: true,
  });

  const restSoundRef = useRef(restTimer.soundEnabled);
  restSoundRef.current = restTimer.soundEnabled;

  const calorieUndoRef = useRef<Record<string, number[]>>({});

  const dataRef = useRef(data);
  dataRef.current = data;

  const dismissToast = useCallback((id: string) => {
    if (toastTimersRef.current[id]) {
      window.clearTimeout(toastTimersRef.current[id]);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, toast.onUndo ? 6500 : 3600);
      toastTimersRef.current[id] = timer;
    },
    [dismissToast]
  );

  // Persist local snapshot continuously (fast offline fallback)
  useEffect(() => {
    saveLocalSnapshot(data);
  }, [data]);

  // Live clock (updates every 20s so the "Now" line & greeting stay accurate)
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 20000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-detect Cloudflare D1 backend on load
  useEffect(() => {
    let active = true;
    (async () => {
      const hasD1 = await checkD1Health();
      if (!active) return;
      if (hasD1) {
        setSyncMode('d1');
        setSyncStatus('syncing');
        const boot = await fetchBootstrap(todayKey);
        if (!active) return;
        if (boot) {
          const { ok: _ok, mode: _mode, ...snapshot } = boot;
          setData(ensureDailyState(snapshot, todayKey));
          if (snapshot.settings.hasPasscode && snapshot.settings.passcodeHash) {
            setUnlocked(false);
          } else {
            setUnlocked(true);
          }
          setSyncStatus('synced');
        } else {
          setSyncStatus('error');
        }
      } else {
        setSyncMode('local');
        setSyncStatus('idle');
      }
    })();
    return () => {
      active = false;
    };
  }, [todayKey]);

  const syncCall = useCallback(
    async (path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown) => {
      if (syncMode !== 'd1') return;
      setSyncStatus('syncing');
      const ok = await apiRequest(path, method, body);
      setSyncStatus(ok ? 'synced' : 'offline');
    },
    [syncMode]
  );

  // Focus timer ticking
  const logFocusSession = useCallback(
    (durationMin: number, taskId: string | null, taskTitle: string | null, status = 'completed') => {
      const session: FocusSession = {
        id: makeId('fs'),
        date: todayKey,
        durationMin,
        taskId,
        taskTitle,
        status,
        completedAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        focusSessions: [session, ...prev.focusSessions],
      }));
      void syncCall('/api/focus', 'POST', session);
    },
    [todayKey, syncCall]
  );

  useEffect(() => {
    if (!focusTimer.running) return;
    const id = window.setInterval(() => {
      setFocusTimer((prev) => {
        if (!prev.running) return prev;
        if (prev.remainingSec <= 1) {
          playTimerChime('focus');
          logFocusSession(prev.durationMin, prev.linkedTaskId, prev.linkedTaskTitle, 'completed');
          pushToast({
            message: `Focus session complete (${prev.durationMin} min logged)`,
            tone: 'emerald',
          });
          return { ...prev, remainingSec: prev.durationMin * 60, running: false };
        }
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusTimer.running, logFocusSession, pushToast]);

  // Rest timer — Date.now() target-timestamp accurate even across background tabs
  useEffect(() => {
    if (!restTimer.running || !restTimer.endTimeMs) return;

    const syncRemaining = () => {
      setRestTimer((prev) => {
        if (!prev.running || !prev.endTimeMs) return prev;
        const left = Math.max(0, Math.ceil((prev.endTimeMs - Date.now()) / 1000));
        if (left <= 0) {
          if (restSoundRef.current) playTimerChime('rest');
          pushToast({ message: 'Rest complete — ready for next set', tone: 'emerald' });
          return { ...prev, remainingSec: 0, endTimeMs: null, running: false, paused: false };
        }
        return left !== prev.remainingSec ? { ...prev, remainingSec: left } : prev;
      });
    };

    syncRemaining();
    const id = window.setInterval(syncRemaining, 250);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncRemaining();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [restTimer.running, restTimer.endTimeMs, pushToast]);

  // Helpers
  const getDailyMetric = useCallback(
    (dateKey: string): DailyMetric => {
      const found = data.dailyMetrics.find((m) => m.date === dateKey);
      if (found) {
        return {
          ...found,
          calories: typeof found.calories === 'number' ? found.calories : 0,
        };
      }
      return {
        date: dateKey,
        waterMl: 0,
        calories: 0,
        proteinG: 0,
        weightKg: null,
        notes: '',
      };
    },
    [data.dailyMetrics]
  );

  const isHabitDone = useCallback(
    (habitId: string, dateKey: string): boolean => {
      return data.habitLogs.some((hl) => hl.habitId === habitId && hl.date === dateKey && hl.completed);
    },
    [data.habitLogs]
  );

  const getHabitStreak = useCallback(
    (habitId: string, asOfDate: string = todayKey): number => {
      const doneSet = new Set(
        data.habitLogs.filter((hl) => hl.habitId === habitId && hl.completed).map((hl) => hl.date)
      );
      let streak = 0;
      let cursor = asOfDate;
      // Allow streak to stay alive if today isn't checked yet but yesterday was
      if (!doneSet.has(cursor)) {
        cursor = addDays(cursor, -1);
      }
      while (doneSet.has(cursor)) {
        streak += 1;
        cursor = addDays(cursor, -1);
      }
      return streak;
    },
    [data.habitLogs, todayKey]
  );

  const getLongestHabitStreak = useCallback(
    (habitId: string): number => {
      const dates = data.habitLogs
        .filter((hl) => hl.habitId === habitId && hl.completed)
        .map((hl) => hl.date)
        .sort();
      if (dates.length === 0) return 0;
      let max = 1;
      let cur = 1;
      for (let i = 1; i < dates.length; i++) {
        if (addDays(dates[i - 1], 1) === dates[i]) {
          cur += 1;
          if (cur > max) max = cur;
        } else if (dates[i] !== dates[i - 1]) {
          cur = 1;
        }
      }
      return max;
    },
    [data.habitLogs]
  );

  const getUnskippableStreak = useCallback((): number => {
    const unskippableHabits = data.habits.filter((h) => h.isUnskippable);
    if (unskippableHabits.length === 0) return 0;
    let streak = 0;
    let cursor = todayKey;
    const allDone = (dk: string) =>
      unskippableHabits.every((h) => data.habitLogs.some((hl) => hl.habitId === h.id && hl.date === dk && hl.completed));
    if (!allDone(cursor)) cursor = addDays(cursor, -1);
    while (allDone(cursor) && streak < 400) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }, [data.habits, data.habitLogs, todayKey]);

  const getWorkoutDayForDate = useCallback(
    (dateKey: string): WorkoutDay | undefined => {
      const [y, m, d] = dateKey.split('-').map(Number);
      const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
      return data.workoutDays.find((wd) => wd.dayOfWeek === dow);
    },
    [data.workoutDays]
  );

  const getScheduledMusclesForDate = useCallback(
    (dateKey: string): Partial<Record<MuscleGroup, number>> => {
      const day = getWorkoutDayForDate(dateKey);
      if (!day || day.isRest) return {};
      const exs = data.workoutExercises.filter((ex) => ex.workoutDayId === day.id);
      const vol: Partial<Record<MuscleGroup, number>> = {};
      for (const ex of exs) {
        for (const [m, w] of Object.entries(ex.muscleGroups)) {
          const key = m as MuscleGroup;
          vol[key] = (vol[key] ?? 0) + (w ?? 0) * ex.targetSets;
        }
      }
      return vol;
    },
    [data.workoutExercises, getWorkoutDayForDate]
  );

  const getBestSetForExercise = useCallback(
    (exerciseName: string): WorkoutSet | null => {
      const matches = data.workoutSets.filter(
        (s) => s.completed && s.exerciseName.toLowerCase() === exerciseName.toLowerCase()
      );
      if (matches.length === 0) return null;
      return matches.reduce((best, cur) =>
        estimateOneRm(cur.weightKg, cur.reps) > estimateOneRm(best.weightKg, best.reps) ? cur : best
      );
    },
    [data.workoutSets]
  );

  const getLastSetForExercise = useCallback(
    (exerciseName: string, beforeDate?: string): WorkoutSet | null => {
      const matches = data.workoutSets
        .filter(
          (s) =>
            s.completed &&
            s.exerciseName.toLowerCase() === exerciseName.toLowerCase() &&
            (!beforeDate || s.date < beforeDate)
        )
        .sort((a, b) => (a.date === b.date ? b.setNumber - a.setNumber : b.date.localeCompare(a.date)));
      return matches[0] ?? null;
    },
    [data.workoutSets]
  );

  // Mutations
  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      void syncCall('/api/settings', 'PUT', patch);
    },
    [syncCall]
  );

  const addTasks = useCallback(
    (items: Array<Partial<Task> & { title: string; date?: string }>, toastMessage?: string): Task[] => {
      const created: Task[] = items.map((item, idx) => ({
        id: item.id ?? makeId('tsk'),
        title: item.title.trim() || 'Untitled task',
        date: item.date ?? selectedDate,
        time: item.time ?? null,
        durationMin: item.durationMin ?? 30,
        completed: item.completed ?? false,
        completedAt: item.completed ? new Date().toISOString() : null,
        isUnskippable: item.isUnskippable ?? false,
        isCarriedOver: false,
        originalDate: null,
        recurrenceKey: item.recurrenceKey ?? null,
        sortOrder: item.sortOrder ?? Date.now() % 100000 + idx,
        notes: item.notes ?? '',
      }));

      setData((prev) => ({
        ...prev,
        tasks: [...prev.tasks, ...created],
      }));
      void syncCall('/api/tasks', 'POST', created);

      if (toastMessage !== '') {
        const ids = new Set(created.map((t) => t.id));
        pushToast({
          message: toastMessage ?? `Added ${created.length} ${created.length === 1 ? 'thing' : 'things'}.`,
          tone: 'emerald',
          undoLabel: 'Undo',
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              tasks: prev.tasks.filter((t) => !ids.has(t.id)),
            }));
            created.forEach((t) => void syncCall(`/api/tasks/${t.id}`, 'DELETE'));
          },
        });
      }
      return created;
    },
    [selectedDate, syncCall, pushToast]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      void syncCall(`/api/tasks/${id}`, 'PATCH', patch);
    },
    [syncCall]
  );

  const toggleTask = useCallback(
    (id: string) => {
      const target = dataRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const completed = !target.completed;
      const completedAt = completed ? new Date().toISOString() : null;
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, completed, completedAt, isCarriedOver: completed ? false : t.isCarriedOver } : t
        ),
      }));
      void syncCall(`/api/tasks/${id}`, 'PATCH', { completed, completedAt, isCarriedOver: completed ? false : target.isCarriedOver });
    },
    [syncCall]
  );

  const deleteTask = useCallback(
    (id: string) => {
      const removed = dataRef.current.tasks.find((t) => t.id === id);
      setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
      void syncCall(`/api/tasks/${id}`, 'DELETE');
      if (removed) {
        pushToast({
          message: `Removed "${removed.title}"`,
          tone: 'neutral',
          undoLabel: 'Undo',
          onUndo: () => {
            setData((prev) => ({ ...prev, tasks: [...prev.tasks, removed] }));
            void syncCall('/api/tasks', 'POST', removed);
          },
        });
      }
    },
    [syncCall, pushToast]
  );

  const toggleHabit = useCallback(
    (habitId: string, dateKey: string) => {
      const currentlyDone = dataRef.current.habitLogs.some(
        (hl) => hl.habitId === habitId && hl.date === dateKey && hl.completed
      );
      const nextDone = !currentlyDone;
      setData((prev) => {
        const filtered = prev.habitLogs.filter((hl) => !(hl.habitId === habitId && hl.date === dateKey));
        const habitLogs = nextDone
          ? [...filtered, { id: makeId('hl'), habitId, date: dateKey, completed: true }]
          : filtered;

        const totalForHabit = habitLogs.filter((hl) => hl.habitId === habitId && hl.completed).length;
        const goals = prev.goals.map((g) =>
          g.linkedHabitId === habitId ? { ...g, currentNumber: totalForHabit } : g
        );
        return { ...prev, habitLogs, goals };
      });
      void syncCall('/api/habit-logs', 'POST', { habitId, date: dateKey, completed: nextDone });
    },
    [syncCall]
  );

  const addHabit = useCallback(
    (title: string, category: string, isUnskippable: boolean) => {
      const habit: Habit = {
        id: makeId('hab'),
        title: title.trim() || 'New habit',
        category,
        isUnskippable,
        sortOrder: dataRef.current.habits.length + 1,
        active: true,
      };
      setData((prev) => ({ ...prev, habits: [...prev.habits, habit] }));
      void syncCall('/api/habits', 'POST', habit);
    },
    [syncCall]
  );

  const updateHabit = useCallback(
    (id: string, patch: Partial<Habit>) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      }));
      void syncCall(`/api/habits/${id}`, 'PATCH', patch);
    },
    [syncCall]
  );

  const deleteHabit = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
        habitLogs: prev.habitLogs.filter((hl) => hl.habitId !== id),
        goals: prev.goals.map((g) => (g.linkedHabitId === id ? { ...g, linkedHabitId: null } : g)),
      }));
      void syncCall(`/api/habits/${id}`, 'DELETE');
    },
    [syncCall]
  );

  const addGoal = useCallback(
    (title: string): Goal => {
      const goal: Goal = {
        id: makeId('goal'),
        title: title.trim() || 'New 2027 Goal',
        whyText: '',
        targetNumber: null,
        currentNumber: 0,
        unitLabel: '',
        linkedHabitId: null,
        aimMonth: 12,
        aimYear: 2027,
        sortOrder: dataRef.current.goals.length + 1,
      };
      setData((prev) => ({ ...prev, goals: [goal, ...prev.goals] }));
      void syncCall('/api/goals', 'POST', goal);
      pushToast({ message: `Added goal: ${goal.title}`, tone: 'emerald' });
      return goal;
    },
    [syncCall, pushToast]
  );

  const updateGoal = useCallback(
    (id: string, patch: Partial<Goal>) => {
      setData((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }));
      void syncCall(`/api/goals/${id}`, 'PATCH', patch);
    },
    [syncCall]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
        goalSteps: prev.goalSteps.filter((gs) => gs.goalId !== id),
      }));
      void syncCall(`/api/goals/${id}`, 'DELETE');
    },
    [syncCall]
  );

  const addGoalStep = useCallback(
    (goalId: string, title: string) => {
      const step: GoalStep = {
        id: makeId('gs'),
        goalId,
        title: title.trim(),
        completed: false,
        sortOrder: dataRef.current.goalSteps.filter((s) => s.goalId === goalId).length + 1,
      };
      setData((prev) => ({ ...prev, goalSteps: [...prev.goalSteps, step] }));
      void syncCall('/api/goal-steps', 'POST', step);
    },
    [syncCall]
  );

  const toggleGoalStep = useCallback(
    (stepId: string) => {
      const target = dataRef.current.goalSteps.find((s) => s.id === stepId);
      if (!target) return;
      const completed = !target.completed;
      setData((prev) => ({
        ...prev,
        goalSteps: prev.goalSteps.map((s) => (s.id === stepId ? { ...s, completed } : s)),
      }));
      void syncCall(`/api/goal-steps/${stepId}`, 'PATCH', { completed });
    },
    [syncCall]
  );

  const deleteGoalStep = useCallback(
    (stepId: string) => {
      setData((prev) => ({ ...prev, goalSteps: prev.goalSteps.filter((s) => s.id !== stepId) }));
      void syncCall(`/api/goal-steps/${stepId}`, 'DELETE');
    },
    [syncCall]
  );

  const addWater = useCallback(
    (amountMl: number, dateKey: string = selectedDate) => {
      const logId = makeId('wl');
      setData((prev) => {
        const existing = prev.dailyMetrics.find((m) => m.date === dateKey);
        const dailyMetrics = existing
          ? prev.dailyMetrics.map((m) =>
              m.date === dateKey ? { ...m, waterMl: Math.max(0, m.waterMl + amountMl) } : m
            )
          : [...prev.dailyMetrics, { date: dateKey, waterMl: Math.max(0, amountMl), calories: 0, proteinG: 0, weightKg: null, notes: '' }];
        return {
          ...prev,
          dailyMetrics,
          waterLogs: [{ id: logId, date: dateKey, amountMl, createdAt: new Date().toISOString() }, ...prev.waterLogs],
        };
      });
      void syncCall('/api/metrics', 'POST', { action: 'water_add', id: logId, date: dateKey, amountMl });
    },
    [selectedDate, syncCall]
  );

  const undoWater = useCallback(
    (dateKey: string = selectedDate) => {
      setData((prev) => {
        const last = prev.waterLogs.find((wl) => wl.date === dateKey);
        if (!last) return prev;
        return {
          ...prev,
          waterLogs: prev.waterLogs.filter((wl) => wl.id !== last.id),
          dailyMetrics: prev.dailyMetrics.map((m) =>
            m.date === dateKey ? { ...m, waterMl: Math.max(0, m.waterMl - last.amountMl) } : m
          ),
        };
      });
      void syncCall('/api/metrics', 'POST', { action: 'water_undo', date: dateKey });
    },
    [selectedDate, syncCall]
  );

  const setWater = useCallback(
    (waterMl: number, dateKey: string = selectedDate) => {
      const safe = Math.max(0, waterMl);
      setData((prev) => {
        const existing = prev.dailyMetrics.find((m) => m.date === dateKey);
        const dailyMetrics = existing
          ? prev.dailyMetrics.map((m) => (m.date === dateKey ? { ...m, waterMl: safe } : m))
          : [...prev.dailyMetrics, { date: dateKey, waterMl: safe, calories: 0, proteinG: 0, weightKg: null, notes: '' }];
        return { ...prev, dailyMetrics };
      });
      void syncCall('/api/metrics', 'POST', { action: 'water_set', date: dateKey, waterMl: safe });
    },
    [selectedDate, syncCall]
  );

  const addCalories = useCallback(
    (amountKcal: number, dateKey: string = selectedDate) => {
      const stack = calorieUndoRef.current[dateKey] ?? [];
      calorieUndoRef.current[dateKey] = [amountKcal, ...stack].slice(0, 20);
      setData((prev) => {
        const existing = prev.dailyMetrics.find((m) => m.date === dateKey);
        const dailyMetrics = existing
          ? prev.dailyMetrics.map((m) =>
              m.date === dateKey ? { ...m, calories: Math.max(0, (m.calories ?? 0) + amountKcal) } : m
            )
          : [...prev.dailyMetrics, { date: dateKey, waterMl: 0, calories: Math.max(0, amountKcal), proteinG: 0, weightKg: null, notes: '' }];
        return { ...prev, dailyMetrics };
      });
      void syncCall('/api/metrics', 'POST', { action: 'calories_add', date: dateKey, amountKcal });
    },
    [selectedDate, syncCall]
  );

  const undoCalories = useCallback(
    (dateKey: string = selectedDate) => {
      const stack = calorieUndoRef.current[dateKey] ?? [];
      const last = stack[0];
      const existing = dataRef.current.dailyMetrics.find((m) => m.date === dateKey);
      const currentVal = existing?.calories ?? 0;
      const nextVal = last ? Math.max(0, currentVal - last) : Math.max(0, currentVal - 200);
      calorieUndoRef.current[dateKey] = stack.slice(1);
      setData((prev) => ({
        ...prev,
        dailyMetrics: prev.dailyMetrics.map((m) => (m.date === dateKey ? { ...m, calories: nextVal } : m)),
      }));
      void syncCall('/api/metrics', 'POST', { action: 'calories_set', date: dateKey, calories: nextVal });
    },
    [selectedDate, syncCall]
  );

  const setCalories = useCallback(
    (calories: number, dateKey: string = selectedDate) => {
      const safe = Math.max(0, calories);
      setData((prev) => {
        const existing = prev.dailyMetrics.find((m) => m.date === dateKey);
        const dailyMetrics = existing
          ? prev.dailyMetrics.map((m) => (m.date === dateKey ? { ...m, calories: safe } : m))
          : [...prev.dailyMetrics, { date: dateKey, waterMl: 0, calories: safe, proteinG: 0, weightKg: null, notes: '' }];
        return { ...prev, dailyMetrics };
      });
      void syncCall('/api/metrics', 'POST', { action: 'calories_set', date: dateKey, calories: safe });
    },
    [selectedDate, syncCall]
  );

  const addProtein = useCallback(
    (amountG: number, label = 'Quick add', dateKey: string = selectedDate) => {
      const logId = makeId('pl');
      setData((prev) => {
        const existing = prev.dailyMetrics.find((m) => m.date === dateKey);
        const nextTotal = Math.max(0, (existing?.proteinG ?? 0) + amountG);
        const dailyMetrics = existing
          ? prev.dailyMetrics.map((m) => (m.date === dateKey ? { ...m, proteinG: nextTotal } : m))
          : [...prev.dailyMetrics, { date: dateKey, waterMl: 0, calories: 0, proteinG: nextTotal, weightKg: null, notes: '' }];

        // Auto-check "Hit 100g protein" habit if target reached!
        let habitLogs = prev.habitLogs;
        const proteinHabit = prev.habits.find((h) => h.id === 'hab-protein' || h.title.toLowerCase().includes('protein'));
        if (proteinHabit && nextTotal >= prev.settings.proteinTargetG) {
          const already = prev.habitLogs.some((hl) => hl.habitId === proteinHabit.id && hl.date === dateKey && hl.completed);
          if (!already) {
            habitLogs = [...prev.habitLogs, { id: makeId('hl'), habitId: proteinHabit.id, date: dateKey, completed: true }];
            void syncCall('/api/habit-logs', 'POST', { habitId: proteinHabit.id, date: dateKey, completed: true });
          }
        }

        return {
          ...prev,
          dailyMetrics,
          habitLogs,
          proteinLogs: [{ id: logId, date: dateKey, amountG, label, createdAt: new Date().toISOString() }, ...prev.proteinLogs],
        };
      });
      void syncCall('/api/metrics', 'POST', { action: 'protein_add', id: logId, date: dateKey, amountG, label });
    },
    [selectedDate, syncCall]
  );

  const undoProtein = useCallback(
    (dateKey: string = selectedDate) => {
      setData((prev) => {
        const last = prev.proteinLogs.find((pl) => pl.date === dateKey);
        if (!last) return prev;
        return {
          ...prev,
          proteinLogs: prev.proteinLogs.filter((pl) => pl.id !== last.id),
          dailyMetrics: prev.dailyMetrics.map((m) =>
            m.date === dateKey ? { ...m, proteinG: Math.max(0, m.proteinG - last.amountG) } : m
          ),
        };
      });
      void syncCall('/api/metrics', 'POST', { action: 'protein_undo', date: dateKey });
    },
    [selectedDate, syncCall]
  );

  const setProtein = useCallback(
    (proteinG: number, dateKey: string = selectedDate) => {
      const safe = Math.max(0, proteinG);
      setData((prev) => {
        const existing = prev.dailyMetrics.find((m) => m.date === dateKey);
        const dailyMetrics = existing
          ? prev.dailyMetrics.map((m) => (m.date === dateKey ? { ...m, proteinG: safe } : m))
          : [...prev.dailyMetrics, { date: dateKey, waterMl: 0, calories: 0, proteinG: safe, weightKg: null, notes: '' }];
        return { ...prev, dailyMetrics };
      });
      void syncCall('/api/metrics', 'POST', { action: 'protein_set', date: dateKey, proteinG: safe });
    },
    [selectedDate, syncCall]
  );

  const logWeight = useCallback(
    (weightKg: number, dateKey: string = todayKey, bodyFatPct?: number | null, notes = '') => {
      const id = makeId('wt');
      setData((prev) => {
        const exists = prev.weightLogs.some((w) => w.date === dateKey);
        const weightLogs = exists
          ? prev.weightLogs.map((w) =>
              w.date === dateKey
                ? { ...w, weightKg, bodyFatPct: bodyFatPct ?? w.bodyFatPct, notes: notes || w.notes }
                : w
            )
          : [...prev.weightLogs, { id, date: dateKey, weightKg, bodyFatPct: bodyFatPct ?? null, notes }].sort((a, b) =>
              a.date.localeCompare(b.date)
            );
        return {
          ...prev,
          weightLogs,
          settings: {
            ...prev.settings,
            currentWeightKg: weightKg,
            bodyFatPct: bodyFatPct !== undefined && bodyFatPct !== null ? bodyFatPct : prev.settings.bodyFatPct,
          },
          goals: prev.goals.map((g) => (g.id === 'goal-bulk' ? { ...g, currentNumber: weightKg } : g)),
        };
      });
      void syncCall('/api/metrics', 'POST', { action: 'weight_log', id, date: dateKey, weightKg, bodyFatPct, notes });
      pushToast({ message: `Logged weigh-in: ${weightKg.toFixed(1)} kg`, tone: 'emerald' });
    },
    [todayKey, syncCall, pushToast]
  );

  const deleteWeightLog = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, weightLogs: prev.weightLogs.filter((w) => w.id !== id) }));
      void syncCall('/api/metrics', 'POST', { action: 'weight_delete', id });
    },
    [syncCall]
  );

  const ensureSessionForDate = useCallback(
    (dateKey: string, workoutDayId?: string): WorkoutSession => {
      const existing = dataRef.current.workoutSessions.find((s) => s.date === dateKey);
      if (existing) return existing;
      const day = workoutDayId
        ? dataRef.current.workoutDays.find((wd) => wd.id === workoutDayId)
        : getWorkoutDayForDate(dateKey);
      const session: WorkoutSession = {
        id: makeId('ws'),
        date: dateKey,
        workoutDayId: day?.id ?? null,
        name: day?.name ?? 'Custom Workout',
        notes: '',
        completed: false,
        totalVolumeKg: 0,
        startedAt: new Date().toISOString(),
        finishedAt: null,
      };
      setData((prev) => ({
        ...prev,
        workoutSessions: [session, ...prev.workoutSessions],
      }));
      void syncCall('/api/workouts/sessions', 'POST', session);
      return session;
    },
    [getWorkoutDayForDate, syncCall]
  );

  const logOrUpdateSet = useCallback(
    (params: {
      dateKey: string;
      workoutDayId?: string;
      exerciseId: string | null;
      exerciseName: string;
      setNumber: number;
      weightKg: number;
      reps: number;
      completed: boolean;
      muscleGroups: Partial<Record<MuscleGroup, number>>;
      existingSetId?: string;
      autoStartRestSec?: number;
    }): { isPr: boolean; set: WorkoutSet } => {
      const session = ensureSessionForDate(params.dateKey, params.workoutDayId);

      // Atomic duplicate prevention: match by existingSetId OR (sessionId + exerciseName + setNumber)
      const duplicateMatch =
        (params.existingSetId
          ? dataRef.current.workoutSets.find((s) => s.id === params.existingSetId)
          : undefined) ??
        dataRef.current.workoutSets.find(
          (s) =>
            s.sessionId === session.id &&
            s.exerciseName.toLowerCase() === params.exerciseName.toLowerCase() &&
            s.setNumber === params.setNumber
        );

      const resolvedId = duplicateMatch?.id ?? params.existingSetId ?? makeId('wset');

      // Compute PR against all other completed sets of this exercise
      const prevBest = dataRef.current.workoutSets
        .filter(
          (s) =>
            s.completed &&
            s.id !== resolvedId &&
            s.exerciseName.toLowerCase() === params.exerciseName.toLowerCase()
        )
        .reduce<number>((max, cur) => Math.max(max, estimateOneRm(cur.weightKg, cur.reps)), 0);

      const currentScore = estimateOneRm(params.weightKg, params.reps);
      const isPr = Boolean(
        params.completed &&
          params.reps > 0 &&
          currentScore > prevBest &&
          (prevBest > 0 || params.weightKg > 0)
      );

      const nowIso = new Date().toISOString();
      const setObj: WorkoutSet = {
        id: resolvedId,
        sessionId: session.id,
        exerciseId: params.exerciseId,
        exerciseName: params.exerciseName,
        date: params.dateKey,
        setNumber: params.setNumber,
        weightKg: params.weightKg,
        reps: params.reps,
        completed: params.completed,
        isPr,
        muscleGroups: params.muscleGroups,
        completedAt: params.completed ? nowIso : null,
      };

      const prevSetSnapshot = duplicateMatch;

      setData((prev) => {
        const has = prev.workoutSets.some((s) => s.id === setObj.id);
        const workoutSets = has
          ? prev.workoutSets.map((s) => (s.id === setObj.id ? setObj : s))
          : [...prev.workoutSets, setObj];

        const sessionSets = workoutSets.filter((s) => s.sessionId === session.id && s.completed);
        const totalVolumeKg = sessionSets.reduce((sum, s) => sum + Math.max(0, s.weightKg) * s.reps, 0);
        const workoutSessions = prev.workoutSessions.map((ws) =>
          ws.id === session.id
            ? {
                ...ws,
                totalVolumeKg,
                completed: sessionSets.length > 0,
                finishedAt: sessionSets.length > 0 ? nowIso : null,
              }
            : ws
        );
        return { ...prev, workoutSets, workoutSessions };
      });

      if (prevSetSnapshot) {
        void syncCall(`/api/workouts/sets/${setObj.id}`, 'PATCH', setObj);
      } else {
        void syncCall('/api/workouts/sets', 'POST', setObj);
      }

      if (params.completed && params.autoStartRestSec !== undefined) {
        const dur = params.autoStartRestSec > 0 ? params.autoStartRestSec : restTimer.defaultDurationSec;
        setRestTimer((prev) => ({
          ...prev,
          totalSec: dur,
          remainingSec: dur,
          endTimeMs: Date.now() + dur * 1000,
          running: true,
          paused: false,
        }));
      }

      if (isPr) {
        if (restSoundRef.current) playTimerChime('pr');
        const label = params.weightKg > 0 ? `${params.weightKg} kg × ${params.reps}` : `${params.reps} reps`;
        pushToast({
          message: `New best: ${params.exerciseName} ${label}`,
          tone: 'emerald',
          undoLabel: 'Undo',
          onUndo: () => {
            if (prevSetSnapshot) {
              setData((prev) => ({
                ...prev,
                workoutSets: prev.workoutSets.map((s) => (s.id === prevSetSnapshot.id ? prevSetSnapshot : s)),
              }));
              void syncCall(`/api/workouts/sets/${prevSetSnapshot.id}`, 'PATCH', prevSetSnapshot);
            } else {
              setData((prev) => ({
                ...prev,
                workoutSets: prev.workoutSets.filter((s) => s.id !== setObj.id),
              }));
              void syncCall(`/api/workouts/sets/${setObj.id}`, 'DELETE');
            }
          },
        });
      }

      return { isPr, set: setObj };
    },
    [ensureSessionForDate, restTimer.defaultDurationSec, syncCall, pushToast]
  );

  const deleteWorkoutSet = useCallback(
    (setId: string) => {
      setData((prev) => {
        const target = prev.workoutSets.find((s) => s.id === setId);
        const workoutSets = prev.workoutSets.filter((s) => s.id !== setId);
        if (!target) return { ...prev, workoutSets };
        const sessionSets = workoutSets.filter((s) => s.sessionId === target.sessionId && s.completed);
        const totalVolumeKg = sessionSets.reduce((sum, s) => sum + Math.max(0, s.weightKg) * s.reps, 0);
        return {
          ...prev,
          workoutSets,
          workoutSessions: prev.workoutSessions.map((ws) =>
            ws.id === target.sessionId ? { ...ws, totalVolumeKg, completed: sessionSets.length > 0 } : ws
          ),
        };
      });
      void syncCall(`/api/workouts/sets/${setId}`, 'DELETE');
    },
    [syncCall]
  );

  const addExerciseToDay = useCallback(
    (ex: Omit<WorkoutExercise, 'id'>) => {
      const created: WorkoutExercise = { ...ex, id: makeId('ex') };
      setData((prev) => ({ ...prev, workoutExercises: [...prev.workoutExercises, created] }));
      void syncCall('/api/workouts/exercises', 'POST', created);
      pushToast({ message: `Added ${created.name}`, tone: 'emerald' });
    },
    [syncCall, pushToast]
  );

  const deleteExercise = useCallback(
    (id: string) => {
      setData((prev) => ({ ...prev, workoutExercises: prev.workoutExercises.filter((e) => e.id !== id) }));
      void syncCall(`/api/workouts/exercises/${id}`, 'DELETE');
    },
    [syncCall]
  );

  const saveDailyNotes = useCallback(
    (dateKey: string, notes: string) => {
      setData((prev) => {
        const existing = prev.dailyMetrics.find((m) => m.date === dateKey);
        const dailyMetrics = existing
          ? prev.dailyMetrics.map((m) => (m.date === dateKey ? { ...m, notes } : m))
          : [...prev.dailyMetrics, { date: dateKey, waterMl: 0, calories: 0, proteinG: 0, weightKg: null, notes }];
        return { ...prev, dailyMetrics };
      });
      void syncCall('/api/metrics', 'POST', { action: 'notes_set', date: dateKey, notes });
    },
    [syncCall]
  );

  const saveJournalEntry = useCallback(
    (entry: Omit<JournalEntry, 'updatedAt'>) => {
      const full: JournalEntry = { ...entry, updatedAt: new Date().toISOString() };
      setData((prev) => {
        const exists = prev.journalEntries.some((j) => j.date === entry.date);
        return {
          ...prev,
          journalEntries: exists
            ? prev.journalEntries.map((j) => (j.date === entry.date ? full : j))
            : [full, ...prev.journalEntries].sort((a, b) => b.date.localeCompare(a.date)),
        };
      });
      void syncCall('/api/journal', 'PUT', full);
    },
    [syncCall]
  );

  // Focus Timer Controls
  const setFocusDuration = useCallback((minutes: number) => {
    setFocusTimer((prev) => ({
      ...prev,
      durationMin: minutes,
      remainingSec: minutes * 60,
      running: false,
    }));
  }, []);

  const toggleFocusTimer = useCallback(() => {
    setFocusTimer((prev) => ({ ...prev, running: !prev.running }));
  }, []);

  const resetFocusTimer = useCallback(() => {
    setFocusTimer((prev) => ({ ...prev, remainingSec: prev.durationMin * 60, running: false }));
  }, []);

  const setFocusLinkedTask = useCallback((taskId: string | null, taskTitle: string | null) => {
    setFocusTimer((prev) => ({ ...prev, linkedTaskId: taskId, linkedTaskTitle: taskTitle }));
  }, []);

  // Rest Timer Controls (Date.now() target timestamp accurate)
  const startRestTimer = useCallback((seconds?: number) => {
    setRestTimer((prev) => {
      const dur = Math.max(10, seconds ?? prev.defaultDurationSec);
      return {
        ...prev,
        totalSec: dur,
        remainingSec: dur,
        endTimeMs: Date.now() + dur * 1000,
        running: true,
        paused: false,
      };
    });
  }, []);

  const pauseRestTimer = useCallback(() => {
    setRestTimer((prev) => {
      if (!prev.running || !prev.endTimeMs) return prev;
      const left = Math.max(0, Math.ceil((prev.endTimeMs - Date.now()) / 1000));
      return {
        ...prev,
        remainingSec: left,
        endTimeMs: null,
        running: false,
        paused: true,
      };
    });
  }, []);

  const resumeRestTimer = useCallback(() => {
    setRestTimer((prev) => {
      if (prev.remainingSec <= 0) return prev;
      return {
        ...prev,
        endTimeMs: Date.now() + prev.remainingSec * 1000,
        running: true,
        paused: false,
      };
    });
  }, []);

  const extendRestTimer = useCallback((deltaSec: number) => {
    setRestTimer((prev) => {
      if (prev.running && prev.endTimeMs) {
        const nextEnd = Math.max(Date.now(), prev.endTimeMs + deltaSec * 1000);
        const left = Math.max(0, Math.ceil((nextEnd - Date.now()) / 1000));
        return {
          ...prev,
          totalSec: Math.max(prev.totalSec, left),
          remainingSec: left,
          endTimeMs: nextEnd,
          running: left > 0,
        };
      }
      const nextRem = Math.max(0, prev.remainingSec + deltaSec);
      return {
        ...prev,
        totalSec: Math.max(prev.totalSec, nextRem),
        remainingSec: nextRem,
        endTimeMs: nextRem > 0 ? Date.now() + nextRem * 1000 : null,
        running: nextRem > 0,
        paused: false,
      };
    });
  }, []);

  const skipRestTimer = useCallback(() => {
    setRestTimer((prev) => ({
      ...prev,
      remainingSec: 0,
      endTimeMs: null,
      running: false,
      paused: false,
    }));
  }, []);

  const setDefaultRestDuration = useCallback((seconds: number) => {
    const safe = Math.max(15, Math.min(600, Math.round(seconds)));
    setRestTimer((prev) => ({ ...prev, defaultDurationSec: safe }));
  }, []);

  const toggleRestSound = useCallback(() => {
    setRestTimer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const exportBackup = useCallback(() => {
    exportSnapshotJson(dataRef.current);
    pushToast({ message: 'Exported JSON backup', tone: 'emerald' });
  }, [pushToast]);

  const importBackup = useCallback(
    (rawJson: string): boolean => {
      try {
        const parsed = JSON.parse(rawJson) as Partial<AppDataSnapshot>;
        if (!parsed.settings || !Array.isArray(parsed.tasks)) {
          pushToast({ message: 'Invalid backup JSON file', tone: 'error' });
          return false;
        }
        const merged: AppDataSnapshot = {
          ...createCleanSnapshot(todayKey),
          ...parsed,
        };
        setData(merged);
        void syncCall('/api/backup', 'POST', merged);
        pushToast({ message: 'Backup imported successfully', tone: 'emerald' });
        return true;
      } catch {
        pushToast({ message: 'Could not parse JSON backup', tone: 'error' });
        return false;
      }
    },
    [todayKey, syncCall, pushToast]
  );

  const loadDemoData = useCallback(() => {
    const demo = createDemoSnapshot(todayKey);
    setData(demo);
    void syncCall('/api/backup', 'POST', demo);
    pushToast({ message: 'Loaded optional demo history (past days only)', tone: 'emerald' });
  }, [todayKey, syncCall, pushToast]);

  const resetDemoData = useCallback(() => {
    const fresh = createCleanSnapshot(todayKey);
    setData(fresh);
    void syncCall('/api/backup', 'POST', fresh);
    pushToast({ message: 'Reset to clean slate', tone: 'emerald' });
  }, [todayKey, syncCall, pushToast]);

  const value: AppContextValue = {
    data,
    activeView,
    setActiveView,
    selectedDate,
    setSelectedDate,
    todayKey,
    now,
    syncMode,
    syncStatus,
    unlocked,
    unlockApp: () => setUnlocked(true),
    lockApp: () => setUnlocked(false),
    toasts,
    dismissToast,
    pushToast,
    getDailyMetric,
    getHabitStreak,
    getLongestHabitStreak,
    isHabitDone,
    getUnskippableStreak,
    getWorkoutDayForDate,
    getScheduledMusclesForDate,
    getBestSetForExercise,
    getLastSetForExercise,
    updateSettings,
    addTasks,
    updateTask,
    toggleTask,
    deleteTask,
    toggleHabit,
    addHabit,
    updateHabit,
    deleteHabit,
    addGoal,
    updateGoal,
    deleteGoal,
    addGoalStep,
    toggleGoalStep,
    deleteGoalStep,
    addWater,
    undoWater,
    setWater,
    addCalories,
    undoCalories,
    setCalories,
    addProtein,
    undoProtein,
    setProtein,
    logWeight,
    deleteWeightLog,
    ensureSessionForDate,
    logOrUpdateSet,
    deleteWorkoutSet,
    addExerciseToDay,
    deleteExercise,
    saveDailyNotes,
    saveJournalEntry,
    logFocusSession,
    focusTimer,
    setFocusDuration,
    toggleFocusTimer,
    resetFocusTimer,
    setFocusLinkedTask,
    restTimer,
    startRestTimer,
    pauseRestTimer,
    resumeRestTimer,
    extendRestTimer,
    skipRestTimer,
    setDefaultRestDuration,
    toggleRestSound,
    exportBackup,
    importBackup,
    loadDemoData,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
