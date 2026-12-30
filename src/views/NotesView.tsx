import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Copy, Check, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatLongDate, formatShortDay, nowTime24, formatTime12h } from '../lib/date';

export function NotesView() {
  const { data, todayKey, saveDailyNotes, pushToast } = useApp();
  const [dateKey, setDateKey] = useState(todayKey);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [copied, setCopied] = useState(false);

  const metricsRef = useRef(data.dailyMetrics);
  metricsRef.current = data.dailyMetrics;

  const activeDateRef = useRef(dateKey);
  const draftRef = useRef(draft);
  const lastSavedRef = useRef('');
  const saveTimerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const flushSave = useCallback(
    (targetDate: string, text: string) => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (text === lastSavedRef.current) return;
      lastSavedRef.current = text;
      saveDailyNotes(targetDate, text);
      setSaveState('saved');
    },
    [saveDailyNotes]
  );

  // Load saved note whenever selected date changes (after flushing previous day)
  useEffect(() => {
    const found = metricsRef.current.find((m) => m.date === dateKey);
    const initialText = found?.notes ?? '';
    activeDateRef.current = dateKey;
    draftRef.current = initialText;
    lastSavedRef.current = initialText;
    setDraft(initialText);
    setSaveState('idle');
  }, [dateKey]);

  // If D1 bootstrap updates notes from another device while user hasn't typed locally, sync it in
  useEffect(() => {
    const found = data.dailyMetrics.find((m) => m.date === dateKey);
    const remoteText = found?.notes ?? '';
    if (draftRef.current === lastSavedRef.current && remoteText !== lastSavedRef.current) {
      draftRef.current = remoteText;
      lastSavedRef.current = remoteText;
      setDraft(remoteText);
    }
  }, [data.dailyMetrics, dateKey]);

  // Flush unsaved draft on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (draftRef.current !== lastSavedRef.current) {
        saveDailyNotes(activeDateRef.current, draftRef.current);
      }
    };
  }, [saveDailyNotes]);

  const handleDateChange = (nextDate: string) => {
    if (!nextDate || nextDate === dateKey) return;
    flushSave(dateKey, draftRef.current);
    setDateKey(nextDate);
  };

  const handleChange = (nextText: string) => {
    setDraft(nextText);
    draftRef.current = nextText;
    setSaveState('saving');
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    const targetDate = dateKey;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      if (activeDateRef.current !== targetDate) return;
      lastSavedRef.current = nextText;
      saveDailyNotes(targetDate, nextText);
      setSaveState('saved');
    }, 450);
  };

  const handleInsertTimestamp = () => {
    const stamp = formatTime12h(nowTime24(new Date()));
    const el = textareaRef.current;
    const prefix = draft.length > 0 && !draft.endsWith('\n') ? '\n' : '';
    const insertion = `${prefix}[${stamp}] `;

    if (el) {
      const start = el.selectionStart ?? draft.length;
      const end = el.selectionEnd ?? draft.length;
      const before = draft.slice(0, start);
      const after = draft.slice(end);
      const lead = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
      const updated = `${before}${lead}[${stamp}] ${after}`;
      const cursor = before.length + lead.length + `[${stamp}] `.length;
      handleChange(updated);
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(cursor, cursor);
      });
    } else {
      handleChange(`${draft}${insertion}`);
    }
  };

  const handleCopy = async () => {
    if (!draft.trim()) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      pushToast({ message: 'Could not copy to clipboard', tone: 'error' });
    }
  };

  const handleClear = () => {
    if (!draft) return;
    const backup = draft;
    handleChange('');
    flushSave(dateKey, '');
    pushToast({
      message: 'Cleared today’s note',
      tone: 'neutral',
      undoLabel: 'Undo',
      onUndo: () => {
        if (activeDateRef.current === dateKey) {
          draftRef.current = backup;
          setDraft(backup);
        }
        lastSavedRef.current = backup;
        saveDailyNotes(dateKey, backup);
        setSaveState('saved');
      },
    });
  };

  const savedNotesList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.dailyMetrics
      .filter((m) => (m.notes ?? '').trim().length > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((m) => {
        if (!q) return true;
        return (
          m.date.includes(q) ||
          formatLongDate(m.date).toLowerCase().includes(q) ||
          m.notes.toLowerCase().includes(q)
        );
      });
  }, [data.dailyMetrics, search]);

  const wordCount = useMemo(() => {
    const trimmed = draft.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [draft]);

  const statusText =
    saveState === 'saving' ? 'Saving...' : saveState === 'saved' ? 'Saved' : '';

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-28 md:pb-10">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="sky-text-shadow text-3xl font-medium tracking-[-0.025em] text-[#f5f3ee]">
            Notes
          </h1>
          <p className="sky-text-shadow mt-1 text-sm text-[#c7c4bb]">
            Quick notepad for anything you want to jot down or remember today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {statusText && (
            <span
              className={`text-xs font-medium ${
                saveState === 'saved' ? 'text-[#34d399]' : 'text-[#c7c4bb]'
              }`}
            >
              {statusText}
            </span>
          )}
          {dateKey !== todayKey && (
            <button
              type="button"
              onClick={() => handleDateChange(todayKey)}
              className="rounded-full border border-[#e8b86d]/40 bg-[#0a0c0b]/[0.78] px-3 py-2 text-xs font-medium text-[#e8b86d] hover:bg-[#e8b86d]/[0.12] transition"
            >
              Today
            </button>
          )}
          <input
            type="date"
            value={dateKey}
            onChange={(e) => handleDateChange(e.target.value)}
            style={{ colorScheme: 'dark' }}
            className="glass-card rounded-full px-4 py-2 text-xs text-[#f5f3ee] focus:outline-none tabular-nums"
          />
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Daily Notepad */}
        <section className="lg:col-span-2 glass-card rounded-[24px] p-5 sm:p-6 flex flex-col min-h-[460px]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.11]">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="text-base font-semibold text-[#f5f3ee] truncate">
                {dateKey === todayKey ? 'Today' : formatLongDate(dateKey)}
              </h2>
              {dateKey === todayKey && (
                <span className="text-xs text-[#c7c4bb] hidden sm:inline">
                  {formatLongDate(dateKey)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleInsertTimestamp}
                title="Insert current time"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#f5f3ee] hover:bg-white/[0.1] transition"
              >
                <Clock className="h-3.5 w-3.5 text-[#e8b86d]" />
                <span>Time</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!draft.trim()}
                title="Copy note"
                className="inline-flex items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.05] p-1.5 text-[#c7c4bb] hover:bg-white/[0.1] hover:text-[#f5f3ee] disabled:opacity-35 disabled:cursor-not-allowed transition"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#34d399]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={!draft}
                title="Clear note"
                className="inline-flex items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.05] p-1.5 text-[#c7c4bb] hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-35 disabled:cursor-not-allowed transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => handleChange(e.target.value)}
            onBlur={() => flushSave(dateKey, draftRef.current)}
            placeholder="Write anything here — ideas, reminders, links, quick thoughts..."
            className="mt-4 flex-1 w-full min-h-[340px] rounded-2xl bg-black/30 border border-white/[0.12] px-4 py-3.5 text-[15px] leading-relaxed text-[#f5f3ee] placeholder:text-[#c7c4bb] focus:border-[#e8b86d]/50 focus:outline-none resize-none"
          />

          <div className="mt-3 flex items-center justify-between text-xs text-[#c7c4bb] tabular-nums">
            <span>Auto-saves as you type</span>
            <span>
              {wordCount} {wordCount === 1 ? 'word' : 'words'} · {draft.length} chars
            </span>
          </div>
        </section>

        {/* Saved Notes History & Search */}
        <aside className="glass-card rounded-[24px] p-5 flex flex-col max-h-[560px]">
          <div className="relative mb-3">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#c7c4bb]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="w-full rounded-full bg-black/35 border border-white/[0.12] pl-9 pr-3 py-2 text-xs text-[#f5f3ee] placeholder:text-[#c7c4bb] focus:border-[#e8b86d]/50 focus:outline-none"
            />
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {savedNotesList.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#c7c4bb]">
                {search.trim() ? 'No notes match that search.' : 'No saved notes yet. Start typing!'}
              </p>
            ) : (
              savedNotesList.map((entry) => {
                const isActive = entry.date === dateKey;
                const isToday = entry.date === todayKey;
                return (
                  <button
                    key={entry.date}
                    type="button"
                    onClick={() => handleDateChange(entry.date)}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      isActive
                        ? 'border-[#e8b86d]/45 bg-white/[0.11]'
                        : 'border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-semibold text-[#f5f3ee] tabular-nums">
                        {isToday ? 'Today' : formatShortDay(entry.date)} · {entry.date}
                      </span>
                    </div>
                    <p className="line-clamp-2 whitespace-pre-line text-xs text-[#c7c4bb]">
                      {entry.notes}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
