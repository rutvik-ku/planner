import type { MuscleGroup } from '../types';

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  upper_chest: 'Upper Chest',
  front_delts: 'Anterior Delts',
  side_delts: 'Lateral Delts',
  rear_delts: 'Rear Delts',
  upper_traps: 'Upper Traps',
  lats: 'Lats',
  upper_back: 'Upper Back',
  lower_back: 'Lower Back',
  biceps: 'Biceps',
  brachialis: 'Brachialis',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Core / Abs',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
};

export interface MuscleBreakdownRow {
  key: string;
  label: string;
  muscles: MuscleGroup[];
  sets: number;
  weightedVolume: number;
  tier: 'primary' | 'secondary';
}

/**
 * Aggregates granular anatomical muscles into clean summary rows distinguishing
 * primary (>= 0.8) vs secondary (< 0.8) involvement.
 */
export function summarizeMuscleGroups(
  muscleVolume: Partial<Record<MuscleGroup, number>>,
  muscleRawSets: Partial<Record<MuscleGroup, number>> = {},
  musclePrimaryFlags: Partial<Record<MuscleGroup, boolean>> = {},
  compact = false
): MuscleBreakdownRow[] {
  if (compact) {
    const groups: { key: string; label: string; muscles: MuscleGroup[] }[] = [
      { key: 'chest', label: 'Chest', muscles: ['chest', 'upper_chest'] },
      { key: 'shoulders', label: 'Shoulders', muscles: ['front_delts', 'side_delts', 'rear_delts', 'upper_traps'] },
      { key: 'back', label: 'Back', muscles: ['lats', 'upper_back', 'lower_back'] },
      { key: 'biceps', label: 'Biceps', muscles: ['biceps', 'brachialis', 'forearms'] },
      { key: 'triceps', label: 'Triceps', muscles: ['triceps'] },
      { key: 'legs', label: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] },
      { key: 'core', label: 'Core', muscles: ['abs'] },
    ];

    return groups
      .map((g) => {
        const weightedVolume = g.muscles.reduce((sum, m) => sum + (muscleVolume[m] ?? 0), 0);
        const sets = g.muscles.reduce((max, m) => Math.max(max, muscleRawSets[m] ?? 0), 0);
        const hasPrimary = g.muscles.some((m) => Boolean(musclePrimaryFlags[m]));
        return {
          ...g,
          sets: sets > 0 ? sets : weightedVolume,
          weightedVolume,
          tier: (hasPrimary ? 'primary' : 'secondary') as 'primary' | 'secondary',
        };
      })
      .filter((g) => g.weightedVolume > 0)
      .sort((a, b) => (a.tier === b.tier ? b.weightedVolume - a.weightedVolume : a.tier === 'primary' ? -1 : 1))
      .slice(0, 4);
  }

  return (Object.entries(muscleVolume) as [MuscleGroup, number | undefined][])
    .filter(([, vol]) => (vol ?? 0) > 0)
    .map(([m, vol]) => ({
      key: m,
      label: MUSCLE_LABELS[m],
      muscles: [m],
      sets: muscleRawSets[m] ?? vol ?? 0,
      weightedVolume: vol ?? 0,
      tier: (musclePrimaryFlags[m] ? 'primary' : 'secondary') as 'primary' | 'secondary',
    }))
    .sort((a, b) => (a.tier === b.tier ? b.sets - a.sets : a.tier === 'primary' ? -1 : 1));
}

/**
 * Exact society gym & general exercise muscle mappings (Primary = 1, Secondary = 0.45)
 * so both preloaded and custom exercises light up accurately.
 */
export function inferMuscleGroupsForExercise(name: string): Partial<Record<MuscleGroup, number>> {
  const n = name.toLowerCase();
  if (/incline.*(press|db|dumbbell|bench)/.test(n)) {
    return { upper_chest: 1, front_delts: 0.45, triceps: 0.45 };
  }
  if (/flat.*(press|db|dumbbell)|bench press|chest press|db press/.test(n)) {
    return { chest: 1, triceps: 0.45, front_delts: 0.45 };
  }
  if (/push[\s-]?up/.test(n)) {
    return { chest: 1, triceps: 0.45, front_delts: 0.45, abs: 0.45 };
  }
  if (/lateral raise|side raise|lat raise/.test(n)) {
    return { side_delts: 1, upper_traps: 0.45 };
  }
  if (/shoulder press|ohp|overhead press/.test(n)) {
    return { front_delts: 1, side_delts: 0.45, triceps: 0.45 };
  }
  if (/pushdown|tricep/.test(n)) {
    return { triceps: 1 };
  }
  if (/pull[\s-]?up|chin[\s-]?up/.test(n)) {
    return { lats: 1, upper_back: 1, biceps: 0.45, forearms: 0.45 };
  }
  if (/lat pulldown|pulldown/.test(n)) {
    return { lats: 1, biceps: 0.45, upper_back: 0.45 };
  }
  if (/single[\s-]?arm.*row|db row|dumbbell row|one[\s-]?arm row/.test(n)) {
    return { lats: 1, upper_back: 1, biceps: 0.45, rear_delts: 0.45 };
  }
  if (/hammer curl/.test(n)) {
    return { biceps: 1, brachialis: 1, forearms: 0.45 };
  }
  if (/bicep curl|curl/.test(n) && !/leg curl/.test(n)) {
    return { biceps: 1 };
  }
  if (/leg curl|hamstring/.test(n)) {
    return { hamstrings: 1 };
  }
  if (/leg extension/.test(n)) {
    return { quads: 1 };
  }
  if (/goblet squat|squat/.test(n)) {
    return { quads: 1, glutes: 1, abs: 0.45 };
  }
  if (/rdl|romanian deadlift/.test(n)) {
    return { hamstrings: 1, glutes: 1, lower_back: 0.45 };
  }
  if (/deadlift/.test(n)) {
    return { hamstrings: 1, glutes: 1, lower_back: 1, upper_back: 0.45, forearms: 0.45 };
  }
  if (/calf|calves/.test(n)) {
    return { calves: 1 };
  }
  if (/knee raise|plank|ab|core|crunch/.test(n)) {
    return { abs: 1 };
  }
  return { chest: 1 };
}
