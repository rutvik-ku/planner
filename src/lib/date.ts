export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Returns local date in YYYY-MM-DD (never UTC shifted) */
export function toDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function diffDays(a: string, b: string): number {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

/** Returns Monday of the week containing dateKey */
export function getWeekStartMonday(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const dow = d.getDay(); // 0=Sun..6=Sat
  const shift = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + shift);
  return toDateKey(d);
}

export function getWeekDays(weekStartMonday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStartMonday, i));
}

export function getHorizonDays(startDate: string, count = 14): string[] {
  return Array.from({ length: count }, (_, i) => addDays(startDate, i));
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatLongDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShortDay(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatMonthDay(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekRange(weekStartMonday: string): string {
  const start = parseDateKey(weekStartMonday);
  const end = parseDateKey(addDays(weekStartMonday, 6));
  const sameMonth = start.getMonth() === end.getMonth();
  const s = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const e = end.toLocaleDateString(
    'en-US',
    sameMonth ? { day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' }
  );
  return `${s} – ${e}`;
}

export function formatMonthYear(year: number, monthIndex0: number): string {
  return new Date(year, monthIndex0, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatTime12h(time24: string | null | undefined): string {
  if (!time24) return '';
  const [hRaw, mRaw] = time24.split(':').map(Number);
  if (Number.isNaN(hRaw) || Number.isNaN(mRaw)) return '';
  const suffix = hRaw >= 12 ? 'PM' : 'AM';
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h12}:${pad2(mRaw)} ${suffix}`;
}

export function nowTime24(date: Date = new Date()): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function timeToMinutes(time24: string | null | undefined): number {
  if (!time24) return 24 * 60 + 59;
  const [h, m] = time24.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 24 * 60 + 59;
  return h * 60 + m;
}

export function getMonthGrid(year: number, monthIndex0: number): { dateKey: string; inMonth: boolean }[] {
  const first = new Date(year, monthIndex0, 1);
  const startDow = first.getDay(); // 0=Sun
  const mondayShift = startDow === 0 ? -6 : 1 - startDow;
  const gridStart = new Date(year, monthIndex0, 1 + mondayShift);
  const cells: { dateKey: string; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    cells.push({
      dateKey: toDateKey(d),
      inMonth: d.getMonth() === monthIndex0,
    });
  }
  return cells;
}

export function relativeDateLabel(dateKey: string, todayKey: string): string {
  const diff = diffDays(todayKey, dateKey);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatMonthDay(dateKey);
}
