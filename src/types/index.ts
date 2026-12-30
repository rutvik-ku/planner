export type ViewId =
  | 'today'
  | 'week'
  | 'goals'
  | 'habits'
  | 'workout'
  | 'focus'
  | 'journal'
  | 'notes'
  | 'settings';

export type UnitSystem = 'metric' | 'imperial';

export type SyncMode = 'checking' | 'd1' | 'local';
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export type MuscleGroup =
  | 'chest'
  | 'upper_chest'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'upper_traps'
  | 'lats'
  | 'upper_back'
  | 'lower_back'
  | 'biceps'
  | 'brachialis'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves';

export interface Settings {
  name: string;
  currentWeightKg: number;
  heightLabel: string;
  heightCm: number;
  bodyFatPct: number;
  fitnessGoal: string;
  unitSystem: UnitSystem;
  waterTargetMl: number;
  calorieGoal: number;
  proteinTargetG: number;
  rolloverUnskippables: boolean;
  auroraIntensity: number; // 0-100
  hasPasscode: boolean;
  passcodeHash: string | null;
}

export interface Task {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string | null; // HH:MM (24h)
  durationMin: number;
  completed: boolean;
  completedAt: string | null;
  isUnskippable: boolean;
  isCarriedOver: boolean;
  originalDate: string | null;
  recurrenceKey: string | null;
  sortOrder: number;
  notes: string;
}

export interface Habit {
  id: string;
  title: string;
  category: string;
  isUnskippable: boolean;
  sortOrder: number;
  active: boolean;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
}

export interface Goal {
  id: string;
  title: string;
  whyText: string;
  targetNumber: number | null;
  currentNumber: number;
  unitLabel: string;
  linkedHabitId: string | null;
  aimMonth: number; // 1-12
  aimYear: number;
  sortOrder: number;
}

export interface GoalStep {
  id: string;
  goalId: string;
  title: string;
  completed: boolean;
  sortOrder: number;
}

export interface WorkoutDay {
  id: string;
  dayOfWeek: number; // 0=Sun..6=Sat
  name: string;
  subtitle: string;
  isRest: boolean;
  sortOrder: number;
}

export interface WorkoutExercise {
  id: string;
  workoutDayId: string;
  name: string;
  aliases: string[];
  equipment: string;
  muscleGroups: Partial<Record<MuscleGroup, number>>;
  targetSets: number;
  targetReps: string;
  defaultWeightKg: number;
  restSeconds: number;
  isBodyweight: boolean;
  sortOrder: number;
  notes: string;
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  workoutDayId: string | null;
  name: string;
  notes: string;
  completed: boolean;
  totalVolumeKg: number;
  startedAt: string;
  finishedAt: string | null;
}

export interface WorkoutSet {
  id: string;
  sessionId: string;
  exerciseId: string | null;
  exerciseName: string;
  date: string; // YYYY-MM-DD
  setNumber: number;
  weightKg: number;
  reps: number;
  completed: boolean;
  isPr: boolean;
  muscleGroups: Partial<Record<MuscleGroup, number>>;
  completedAt: string | null;
}

export interface DailyMetric {
  date: string;
  waterMl: number;
  calories: number;
  proteinG: number;
  weightKg: number | null;
  notes: string;
}

export interface WaterLog {
  id: string;
  date: string;
  amountMl: number;
  createdAt: string;
}

export interface ProteinLog {
  id: string;
  date: string;
  amountG: number;
  label: string;
  createdAt: string;
}

export interface WeightLog {
  id: string;
  date: string;
  weightKg: number;
  bodyFatPct: number | null;
  notes: string;
}

export interface FocusSession {
  id: string;
  date: string;
  durationMin: number;
  taskId: string | null;
  taskTitle: string | null;
  status: string;
  completedAt: string;
}

export interface JournalEntry {
  date: string;
  mood: number; // 1-5
  wentRight: string;
  avoidOrFix: string;
  tomorrowFocus: string;
  updatedAt: string;
}

export interface AppDataSnapshot {
  settings: Settings;
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  goals: Goal[];
  goalSteps: GoalStep[];
  workoutDays: WorkoutDay[];
  workoutExercises: WorkoutExercise[];
  workoutSessions: WorkoutSession[];
  workoutSets: WorkoutSet[];
  dailyMetrics: DailyMetric[];
  waterLogs: WaterLog[];
  proteinLogs: ProteinLog[];
  weightLogs: WeightLog[];
  focusSessions: FocusSession[];
  journalEntries: JournalEntry[];
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'emerald' | 'amber' | 'neutral' | 'error';
  undoLabel?: string;
  onUndo?: () => void;
}

export interface ParsedTaskChip {
  tempId: string;
  title: string;
  date: string; // YYYY-MM-DD
  dateLabel: string;
  time: string | null; // HH:MM
  timeAmbiguous: boolean;
  isUnskippable: boolean;
}
