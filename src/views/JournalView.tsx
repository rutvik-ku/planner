import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatLongDate } from '../lib/date';

const MOOD_LABELS = [
  { val: 1, label: 'Low', emoji: '1' },
  { val: 2, label: 'Drained', emoji: '2' },
  { val: 3, label: 'Steady', emoji: '3' },
  { val: 4, label: 'Focused', emoji: '4' },
  { val: 5, label: 'Locked in', emoji: '5' },
];

export function JournalView() {
  const { data, todayKey, saveJournalEntry } = useApp();
  const [dateKey, setDateKey] = useState(todayKey);
  const [search, setSearch] = useState('');

  const existing = useMemo(
    () => data.journalEntries.find((j) => j.date === dateKey),
    [data.journalEntries, dateKey]
  );

  const [mood, setMood] = useState(existing?.mood ?? 4);
  const [wentRight, setWentRight] = useState(existing?.wentRight ?? '');
  const [avoidOrFix, setAvoidOrFix] = useState(existing?.avoidOrFix ?? '');
  const [tomorrowFocus, setTomorrowFocus] = useState(existing?.tomorrowFocus ?? '');
  const [savedNotice, setSavedNotice] = useState('');

  const hydratedDateRef = useRef(dateKey);
  const entriesRef = useRef(data.journalEntries);
  entriesRef.current = data.journalEntries;

  useEffect(() => {
    hydratedDateRef.current = dateKey;
    const found = entriesRef.current.find((j) => j.date === dateKey);
    setMood(found?.mood ?? 4);
    setWentRight(found?.wentRight ?? '');
    setAvoidOrFix(found?.avoidOrFix ?? '');
    setTomorrowFocus(found?.tomorrowFocus ?? '');
    setSavedNotice('');
  }, [dateKey]);

  // Auto-save debounce
  useEffect(() => {
    const isBlank = !wentRight.trim() && !avoidOrFix.trim() && !tomorrowFocus.trim();
    if (isBlank && !existing) return;
    const t = window.setTimeout(() => {
      if (hydratedDateRef.current !== dateKey) return;
      saveJournalEntry({ date: dateKey, mood, wentRight, avoidOrFix, tomorrowFocus });
      setSavedNotice('Saved');
    }, 550);
    return () => window.clearTimeout(t);
  }, [mood, wentRight, avoidOrFix, tomorrowFocus, dateKey, existing, saveJournalEntry]);

  const pastEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.journalEntries]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((j) => {
        if (!q) return true;
        return (
          j.date.includes(q) ||
          j.wentRight.toLowerCase().includes(q) ||
          j.avoidOrFix.toLowerCase().includes(q) ||
          j.tomorrowFocus.toLowerCase().includes(q)
        );
      });
  }, [data.journalEntries, search]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-28 md:pb-10">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-medium tracking-[-0.025em] text-[#f3f1ec]">Journal</h1>
          <p className="mt-1 text-sm text-[#a3a097]">Quiet nightly check-in and reflection.</p>
        </div>
        <div className="flex items-center gap-2.5">
          {savedNotice && <span className="text-xs text-[#34d399] font-medium">{savedNotice}</span>}
          <input
            type="date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            style={{ colorScheme: 'dark' }}
            className="glass-card rounded-full px-4 py-2 text-xs text-[#f3f1ec] focus:outline-none tabular-nums"
          />
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Editor */}
        <section className="lg:col-span-2 glass-card rounded-[24px] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <h2 className="text-base font-semibold text-[#f3f1ec]">{formatLongDate(dateKey)}</h2>
            <div className="flex items-center gap-1.5">
              {MOOD_LABELS.map((m) => (
                <button
                  key={m.val}
                  type="button"
                  onClick={() => setMood(m.val)}
                  title={m.label}
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold tabular-nums border transition ${
                    mood === m.val
                      ? 'border-emerald-300 bg-white/25 text-[#f3f1ec] shadow-[0_0_12px_rgba(52,211,153,0.35)]'
                      : 'border-white/10 bg-white/[0.04] text-[#a3a097] hover:bg-white/[0.1]'
                  }`}
                >
                  {m.emoji}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-[#f3f1ec]">
              What went right today?
            </label>
            <textarea
              rows={3}
              value={wentRight}
              onChange={(e) => setWentRight(e.target.value)}
              placeholder="Wins, discipline moments, lifts, coding shipped..."
              className="mt-2 w-full rounded-2xl bg-black/35 border border-white/12 px-4 py-3 text-sm text-[#f3f1ec] placeholder:text-[#a3a097]/75 focus:border-white/55 focus:outline-none resize-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-[#f3f1ec]">
              What did I avoid or need to fix?
            </label>
            <textarea
              rows={3}
              value={avoidOrFix}
              onChange={(e) => setAvoidOrFix(e.target.value)}
              placeholder="Be honest — where did you slip, and what's the simple fix tomorrow?"
              className="mt-2 w-full rounded-2xl bg-black/35 border border-white/12 px-4 py-3 text-sm text-[#f3f1ec] placeholder:text-[#a3a097]/75 focus:border-[#e8b86d]/50 focus:outline-none resize-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-[#f3f1ec]">
              Top unskippable focus for tomorrow
            </label>
            <textarea
              rows={2}
              value={tomorrowFocus}
              onChange={(e) => setTomorrowFocus(e.target.value)}
              placeholder="The one domino that makes tomorrow a win..."
              className="mt-2 w-full rounded-2xl bg-black/35 border border-white/12 px-4 py-3 text-sm text-[#f3f1ec] placeholder:text-[#a3a097]/75 focus:border-white/55 focus:outline-none resize-none"
            />
          </div>
        </section>

        {/* Searchable Past Entries */}
        <aside className="glass-card rounded-[24px] p-5 flex flex-col max-h-[560px]">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#a3a097]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries..."
              className="w-full rounded-full bg-black/40 border border-white/15 pl-9 pr-3 py-2 text-xs text-[#f3f1ec] placeholder:text-[#a3a097]/75 focus:border-white/50 focus:outline-none"
            />
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {pastEntries.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#a3a097]">No entries match yet.</p>
            ) : (
              pastEntries.map((j) => (
                <button
                  key={j.date}
                  onClick={() => setDateKey(j.date)}
                  className={`w-full rounded-2xl border p-3 text-left transition ${
                    j.date === dateKey
                      ? 'border-white/45 bg-white/14'
                      : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-[#f3f1ec] tabular-nums">{j.date}</span>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#e8b86d] tabular-nums">
                      {j.mood}/5
                    </span>
                  </div>
                  <p className="line-clamp-2 text-xs text-[#a3a097]">
                    {j.wentRight || j.tomorrowFocus || j.avoidOrFix || 'Blank note'}
                  </p>
                </button>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
