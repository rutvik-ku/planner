import { useMemo, useState, type FormEvent } from 'react';
import { Flame, Lock, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { addDays, formatShortDay, parseDateKey } from '../lib/date';

export function HabitsView() {
  const {
    data,
    todayKey,
    toggleHabit,
    isHabitDone,
    getHabitStreak,
    getLongestHabitStreak,
    addHabit,
    updateHabit,
    deleteHabit,
  } = useApp();

  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('discipline');
  const [newUnskippable, setNewUnskippable] = useState(false);

  const dates = useMemo(
    () => Array.from({ length: rangeDays }, (_, i) => addDays(todayKey, i - (rangeDays - 1))),
    [todayKey, rangeDays]
  );

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addHabit(newTitle.trim(), newCategory, newUnskippable);
    setNewTitle('');
    setNewUnskippable(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-28 md:pb-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-medium tracking-[-0.025em] text-[#f3f1ec]">Habits</h1>
          <p className="mt-1 text-sm text-[#a3a097]">Daily discipline matrix and streaks.</p>
        </div>
        <div className="glass-card flex items-center rounded-full p-1 text-xs self-start">
          {([7, 30] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRangeDays(r)}
              className={`rounded-full px-4 py-1.5 font-medium transition ${
                rangeDays === r ? 'bg-white/[0.11] text-[#f3f1ec]' : 'text-[#a3a097] hover:text-[#f3f1ec]'
              }`}
            >
              {r} days
            </button>
          ))}
        </div>
      </header>

      <form
        onSubmit={handleAdd}
        className="glass-card flex flex-wrap items-center gap-2 rounded-[20px] p-2.5"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add a daily habit"
          className="flex-1 min-w-[180px] rounded-full bg-black/35 border border-white/10 px-4 py-2 text-sm text-[#f3f1ec] placeholder:text-[#a3a097]/70 focus:border-white/25 focus:outline-none"
        />
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          className="rounded-full bg-[#0d0e0d] border border-white/12 px-3.5 py-2 text-xs text-[#f3f1ec] focus:outline-none"
        >
          <option value="discipline">Discipline</option>
          <option value="skill">Skill</option>
          <option value="fitness">Fitness</option>
          <option value="mind">Mind</option>
          <option value="recovery">Recovery</option>
        </select>
        <button
          type="button"
          onClick={() => setNewUnskippable((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs transition ${
            newUnskippable
              ? 'border-[#e8b86d]/45 bg-[#e8b86d]/12 text-[#e8b86d]'
              : 'border-white/12 text-[#a3a097] hover:text-[#f3f1ec]'
          }`}
        >
          <Lock className="h-3.5 w-3.5" /> Non-negotiable
        </button>
        <button type="submit" className="pill-white px-4 py-2 text-xs inline-flex items-center gap-1">
          <Plus className="h-3.5 w-3.5" /> Add
        </button>
      </form>

      <div className="glass-card rounded-[22px] p-4 sm:p-5 overflow-x-auto">
        <div className={rangeDays === 30 ? 'min-w-[820px]' : 'min-w-[560px]'}>
          <div className="flex items-center gap-2 pb-3 border-b border-white/[0.07]">
            <div className="w-[220px] shrink-0 text-[11px] font-medium text-[#a3a097]">Habit</div>
            <div className="flex flex-1 items-center justify-between gap-1">
              {dates.map((dk) => {
                const dObj = parseDateKey(dk);
                const isToday = dk === todayKey;
                return (
                  <div
                    key={dk}
                    className={`flex flex-col items-center justify-center ${
                      rangeDays === 30 ? 'w-4' : 'w-9'
                    } ${isToday ? 'text-[#e8b86d] font-medium' : 'text-[#a3a097]'}`}
                  >
                    {rangeDays === 7 && (
                      <span className="text-[10px]">{formatShortDay(dk).slice(0, 2)}</span>
                    )}
                    <span className="text-[10px] tabular-nums">{dObj.getDate()}</span>
                  </div>
                );
              })}
            </div>
            <div className="w-[126px] shrink-0 text-right text-[11px] text-[#a3a097]">
              Streak · Best · %
            </div>
          </div>

          <div className="divide-y divide-white/[0.05]">
            {data.habits.map((h) => {
              const streak = getHabitStreak(h.id);
              const best = getLongestHabitStreak(h.id);
              const hits = dates.filter((dk) => isHabitDone(h.id, dk)).length;
              const pct = Math.round((hits / dates.length) * 100);
              const linkedGoals = data.goals.filter((g) => g.linkedHabitId === h.id);
              const categoryLabel = h.category.charAt(0).toUpperCase() + h.category.slice(1);

              return (
                <div key={h.id} className="group flex items-center gap-2 py-3">
                  <div className="w-[220px] shrink-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => updateHabit(h.id, { isUnskippable: !h.isUnskippable })}
                        title="Toggle non-negotiable"
                        className={h.isUnskippable ? 'text-[#e8b86d]' : 'text-[#f3f1ec]/20 hover:text-[#e8b86d]'}
                      >
                        <Lock className="h-3.5 w-3.5" />
                      </button>
                      <span className="truncate text-sm font-medium text-[#f3f1ec]">{h.title}</span>
                    </div>
                    {/* Removed CSS capitalize so units like "kg" stay lowercase (54.2 kg) */}
                    <div className="mt-0.5 flex items-center gap-1.5 pl-5 text-[11px] text-[#a3a097]">
                      <span>{categoryLabel}</span>
                      {linkedGoals.length > 0 && (
                        <span className="truncate text-[#e8b86d]/85">→ {linkedGoals[0].title}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 items-center justify-between gap-1">
                    {dates.map((dk) => {
                      const done = isHabitDone(h.id, dk);
                      const isToday = dk === todayKey;
                      return (
                        <button
                          key={dk}
                          onClick={() => toggleHabit(h.id, dk)}
                          title={`${h.title} · ${dk}`}
                          className={`rounded-full transition active:scale-90 ${
                            rangeDays === 30 ? 'h-4 w-4' : 'h-7 w-7'
                          } ${
                            done
                              ? 'bg-[#34d399]'
                              : isToday
                                ? 'bg-white/[0.06] border border-[#e8b86d]/50 hover:bg-[#34d399]/20'
                                : 'bg-white/[0.05] border border-white/[0.07] hover:bg-white/[0.12]'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="w-[126px] shrink-0 flex items-center justify-end gap-2.5 text-xs tabular-nums">
                    <span className="inline-flex items-center gap-0.5 text-[#f3f1ec] font-medium">
                      <Flame className="h-3 w-3 text-[#e8b86d]" />
                      {streak}
                    </span>
                    <span className="text-[#a3a097]">{best}</span>
                    <span className="w-8 text-right text-[#e8b86d]">{pct}%</span>
                    <button
                      onClick={() => deleteHabit(h.id)}
                      title="Delete habit"
                      className="opacity-0 group-hover:opacity-100 text-[#a3a097] hover:text-rose-300 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
