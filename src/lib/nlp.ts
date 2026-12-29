import type { ParsedTaskChip, WorkoutExercise } from '../types';
import { addDays, parseDateKey, relativeDateLabel, toDateKey } from './date';

const WEEKDAY_MAP: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

function nextWeekdayDate(todayKey: string, targetDow: number): string {
  const d = parseDateKey(todayKey);
  const diff = (targetDow - d.getDay() + 7) % 7;
  return addDays(todayKey, diff === 0 ? 7 : diff);
}

function capitalize(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Deterministic client-side natural-language planner parser.
 * Zero external API keys needed — structured cleanly so an optional AI parser
 * endpoint can be swapped in later.
 */
export function parseNaturalTasks(rawInput: string, todayKey: string): ParsedTaskChip[] {
  const cleaned = rawInput.trim();
  if (!cleaned) return [];

  // Split by commas, semicolons, newlines, or " then "
  const segments = cleaned
    .split(/(?:,|;|\n|\bthen\b)+/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return segments.map((seg, idx) => {
    let text = seg;
    let isUnskippable = false;

    // Unskippable triggers: leading "!", "must", "unskippable", "non-negotiable"
    if (/^!+\s*/.test(text) || /\b(must|unskippable|non[-\s]?negotiable)\b/i.test(text)) {
      isUnskippable = true;
      text = text
        .replace(/^!+\s*/, '')
        .replace(/\b(unskippable|non[-\s]?negotiable)\b/gi, '')
        .replace(/\bmust\s+(do\s+)?/gi, '')
        .trim();
    }

    // Date extraction
    let date = todayKey;
    if (/\btomorrow\b|\btmrw?\b/i.test(text)) {
      date = addDays(todayKey, 1);
      text = text.replace(/\b(on\s+)?(tomorrow|tmrw?)\b/gi, '').trim();
    } else if (/\btoday\b/i.test(text)) {
      date = todayKey;
      text = text.replace(/\b(on\s+)?today\b/gi, '').trim();
    } else {
      const wdMatch = text.match(
        /\b(?:on\s+|next\s+)?(monday|mon|tuesday|tues?|wednesday|wed|thursday|thurs?|friday|fri|saturday|sat|sunday|sun)\b/i
      );
      if (wdMatch) {
        const dow = WEEKDAY_MAP[wdMatch[1].toLowerCase()];
        if (dow !== undefined) {
          date = nextWeekdayDate(todayKey, dow);
          text = text.replace(wdMatch[0], '').trim();
        }
      }
    }

    // Time extraction: "at 7", "at 7:30 pm", "9pm", "18:30", "7:15"
    let time: string | null = null;
    let timeAmbiguous = false;

    const explicitAmPm = text.match(/\b(?:at\s+|by\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
    if (explicitAmPm) {
      let h = Number(explicitAmPm[1]);
      const m = Number(explicitAmPm[2] ?? '0');
      const mer = explicitAmPm[3].toLowerCase();
      if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
        if (mer === 'pm' && h !== 12) h += 12;
        if (mer === 'am' && h === 12) h = 0;
        time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        text = text.replace(explicitAmPm[0], '').trim();
      }
    } else {
      const t24 = text.match(/\b(?:at\s+|by\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/i);
      if (t24) {
        const h = Number(t24[1]);
        const m = Number(t24[2]);
        time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        timeAmbiguous = h >= 1 && h <= 11;
        text = text.replace(t24[0], '').trim();
      } else {
        const atHour = text.match(/\b(?:at|by)\s+(\d{1,2})\b/i);
        if (atHour) {
          let h = Number(atHour[1]);
          if (h >= 1 && h <= 12) {
            const lower = text.toLowerCase();
            // Heuristic: tasks like gym, c practice, coding, read, dinner, sleep tend to be PM for Rutvik
            const morningHint = /\b(morning|breakfast|wake|lecture|class|college|lab|jog|walk|milk|eggs)\b/.test(lower);
            const inferredPm = !morningHint && h >= 1 && h <= 11;
            if (inferredPm) h += 12;
            time = `${String(h).padStart(2, '0')}:00`;
            timeAmbiguous = true;
            text = text.replace(atHour[0], '').trim();
          }
        }
      }
    }

    // Clean leftover trailing prepositions / double spaces
    text = text.replace(/\s{2,}/g, ' ').replace(/\b(at|on|by)\s*$/i, '').trim();
    const title = capitalize(text) || 'Planned task';

    return {
      tempId: `chip-${idx}-${Date.now()}`,
      title,
      date,
      dateLabel: relativeDateLabel(date, todayKey),
      time,
      timeAmbiguous,
      isUnskippable,
    };
  });
}

export interface ParsedQuickSet {
  matchedExercise: WorkoutExercise | null;
  exerciseName: string;
  weightKg: number;
  reps: number;
}

/**
 * Parses quick workout input such as:
 *   "db press 14 x 10"
 *   "incline press 12kg x 12"
 *   "pullups 10"
 *   "pushdown 15 14"
 */
export function parseQuickWorkoutSet(
  rawInput: string,
  allExercises: WorkoutExercise[]
): ParsedQuickSet | null {
  const input = rawInput.trim();
  if (!input) return null;

  // Pattern 1: "<name> <weight> [kg|lb]? [x|×|*] <reps>"
  const mFull = input.match(/^(.*?)\s+(\d+(?:\.\d+)?)\s*(kg|lb|lbs)?\s*[x×*]\s*(\d+)\s*$/i);
  // Pattern 2: "<name> <weight> <reps>"
  const mSpace = !mFull ? input.match(/^(.*?)\s+(\d+(?:\.\d+)?)\s*(kg|lb|lbs)?\s+(\d+)\s*$/i) : null;
  // Pattern 3: "<name> <reps>" (bodyweight)
  const mBw = !mFull && !mSpace ? input.match(/^(.*?)\s+(\d+)\s*(?:reps?)?$/i) : null;

  let rawName = '';
  let weightKg = 0;
  let reps = 0;

  if (mFull || mSpace) {
    const m = (mFull || mSpace)!;
    rawName = m[1].trim();
    const val = Number(m[2]);
    const unit = (m[3] || 'kg').toLowerCase();
    weightKg = unit.startsWith('lb') ? Math.round((val / 2.20462) * 2) / 2 : val;
    reps = Number(m[4]);
  } else if (mBw) {
    rawName = mBw[1].trim();
    weightKg = 0;
    reps = Number(mBw[2]);
  } else {
    return null;
  }

  if (!rawName || reps <= 0) return null;

  const q = rawName.toLowerCase();
  let best: WorkoutExercise | null = null;
  let bestScore = 0;

  for (const ex of allExercises) {
    const candidates = [ex.name.toLowerCase(), ...ex.aliases.map((a) => a.toLowerCase())];
    for (const c of candidates) {
      if (c === q) {
        best = ex;
        bestScore = 100;
        break;
      }
      if (c.includes(q) || q.includes(c)) {
        const score = 70 + Math.min(q.length, c.length);
        if (score > bestScore) {
          bestScore = score;
          best = ex;
        }
      } else {
        const qTokens = q.split(/\s+/);
        const hits = qTokens.filter((t) => t.length > 1 && c.includes(t)).length;
        if (hits > 0) {
          const score = hits * 22;
          if (score > bestScore) {
            bestScore = score;
            best = ex;
          }
        }
      }
    }
    if (bestScore === 100) break;
  }

  return {
    matchedExercise: best,
    exerciseName: best ? best.name : capitalize(rawName),
    weightKg,
    reps,
  };
}

export function todayIsoLocal(): string {
  return toDateKey(new Date());
}
