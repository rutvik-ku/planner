import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { SILK_EASE } from '../lib/motion';
import { Check, ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MONTH_NAMES } from '../lib/date';

export function GoalsView() {
  const {
    data,
    addGoal,
    updateGoal,
    deleteGoal,
    addGoalStep,
    toggleGoalStep,
    deleteGoalStep,
  } = useApp();

  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(data.goals[0]?.id ?? null);
  const [stepDrafts, setStepDrafts] = useState<Record<string, string>>({});

  const handleAddGoal = (e: FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    const g = addGoal(newGoalTitle.trim());
    setNewGoalTitle('');
    setExpandedId(g.id);
  };

  const handleAddStep = (e: FormEvent, goalId: string) => {
    e.preventDefault();
    const text = (stepDrafts[goalId] ?? '').trim();
    if (!text) return;
    addGoalStep(goalId, text);
    setStepDrafts((prev) => ({ ...prev, [goalId]: '' }));
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-28 md:pb-10">
      <header>
        <h1 className="text-3xl font-medium tracking-[-0.025em] text-[#f5f3ee]">
          What you want from 2027
        </h1>
        <p className="mt-1 text-sm text-[#c7c4bb]">
          Milestones, measurable targets, and linked daily habits.
        </p>
      </header>

      {/* Quick Add Goal Bar */}
      <form
        onSubmit={handleAddGoal}
        className="glass-input flex items-center gap-2 rounded-full py-2 pl-5 pr-2"
      >
        <input
          type="text"
          value={newGoalTitle}
          onChange={(e) => setNewGoalTitle(e.target.value)}
          placeholder="Add a goal, like: read 12 books"
          className="w-full min-w-0 bg-transparent text-sm sm:text-[15px] text-[#f5f3ee] placeholder:text-[#c7c4bb] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newGoalTitle.trim()}
          className="pill-white shrink-0 px-5 py-2 text-sm disabled:opacity-40"
        >
          Add goal
        </button>
      </form>

      {/* Goal Cards */}
      <div className="space-y-4">
        {data.goals.map((goal) => {
          const steps = data.goalSteps
            .filter((s) => s.goalId === goal.id)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          const doneSteps = steps.filter((s) => s.completed).length;
          const stepPct = steps.length > 0 ? doneSteps / steps.length : 0;
          const numPct =
            goal.targetNumber && goal.targetNumber > 0
              ? Math.min(1, goal.currentNumber / goal.targetNumber)
              : 0;
          const pct = Math.round(Math.max(stepPct, goal.linkedHabitId ? numPct : stepPct) * 100);
          const expanded = expandedId === goal.id;
          const linkedHabit = data.habits.find((h) => h.id === goal.linkedHabitId);
          const aimLabel = MONTH_NAMES[(goal.aimMonth - 1 + 12) % 12] ?? 'December';

          return (
            <div
              key={goal.id}
              className={`glass-card rounded-[22px] p-5 transition ${
                expanded ? 'border-white/[0.16]' : ''
              }`}
            >
              {/* Summary Header */}
              <button
                type="button"
                onClick={() => setExpandedId(expanded ? null : goal.id)}
                className="flex w-full items-start justify-between gap-4 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-[#f5f3ee]">{goal.title}</h2>
                    {linkedHabit && (
                      <span className="rounded-full border border-white/30 bg-white/[0.12] px-2.5 py-0.5 text-[11px] font-medium text-[#e8b86d]">
                        Linked: {linkedHabit.title}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#c7c4bb] tabular-nums">
                    {doneSteps} of {steps.length} steps
                    {goal.targetNumber ? ` · ${goal.currentNumber} / ${goal.targetNumber} ${goal.unitLabel}` : ''}
                    {` · by ${aimLabel}`}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold text-[#e8b86d] tabular-nums">{pct}%</span>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 text-[#c7c4bb]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#c7c4bb]" />
                  )}
                </div>
              </button>

              {/* Thin Hairline GPU Progress Bar */}
              <div className="progress-track mt-3 h-1.5">
                <motion.div
                  initial={false}
                  animate={{ scaleX: pct / 100 }}
                  transition={{ duration: 0.36, ease: SILK_EASE }}
                  className="progress-fill bg-[#e8b86d]"
                />
              </div>

              {/* Expanded Editor */}
              {expanded && (
                <div className="mt-5 space-y-5 border-t border-white/[0.08] pt-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] font-medium uppercase tracking-wider text-[#c7c4bb]">
                        Goal title
                      </label>
                      <input
                        type="text"
                        value={goal.title}
                        onChange={(e) => updateGoal(goal.id, { title: e.target.value })}
                        className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-sm text-[#f5f3ee] focus:border-white/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium uppercase tracking-wider text-[#c7c4bb]">
                        Aim for
                      </label>
                      <select
                        value={goal.aimMonth}
                        onChange={(e) => updateGoal(goal.id, { aimMonth: Number(e.target.value) })}
                        className="mt-1.5 w-full rounded-xl bg-[#0d0e0d] border border-white/15 px-3 py-2 text-sm text-[#f5f3ee] focus:border-white/60 focus:outline-none"
                      >
                        {MONTH_NAMES.map((m, idx) => (
                          <option key={m} value={idx + 1}>
                            {m} 2027
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-medium uppercase tracking-wider text-[#c7c4bb]">
                      Why this matters to you
                    </label>
                    <textarea
                      rows={2}
                      value={goal.whyText}
                      onChange={(e) => updateGoal(goal.id, { whyText: e.target.value })}
                      placeholder="Write your real reason so it keeps pulling you on hard days..."
                      className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-sm text-[#f5f3ee] placeholder:text-[#c7c4bb] focus:border-white/60 focus:outline-none resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="text-[11px] font-medium uppercase tracking-wider text-[#c7c4bb]">
                        Number to reach
                      </label>
                      <input
                        type="number"
                        value={goal.targetNumber ?? ''}
                        onChange={(e) =>
                          updateGoal(goal.id, {
                            targetNumber: e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        placeholder="e.g. 150"
                        className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-sm text-[#f5f3ee] tabular-nums focus:border-white/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium uppercase tracking-wider text-[#c7c4bb]">
                        Current progress
                      </label>
                      <div className="mt-1.5 flex gap-2">
                        <input
                          type="number"
                          step="0.1"
                          value={goal.currentNumber}
                          onChange={(e) => updateGoal(goal.id, { currentNumber: Number(e.target.value) || 0 })}
                          className="w-full rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-sm text-[#f5f3ee] tabular-nums focus:border-white/60 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={goal.unitLabel}
                          onChange={(e) => updateGoal(goal.id, { unitLabel: e.target.value })}
                          placeholder="unit"
                          className="w-24 rounded-xl bg-black/35 border border-white/15 px-2.5 py-2 text-xs text-[#f5f3ee] focus:border-white/60 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium uppercase tracking-wider text-[#c7c4bb]">
                        Count a habit
                      </label>
                      <select
                        value={goal.linkedHabitId ?? ''}
                        onChange={(e) =>
                          updateGoal(goal.id, { linkedHabitId: e.target.value || null })
                        }
                        className="mt-1.5 w-full rounded-xl bg-[#0d0e0d] border border-white/15 px-3 py-2 text-sm text-[#f5f3ee] focus:border-white/60 focus:outline-none"
                      >
                        <option value="">None (manual)</option>
                        {data.habits.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Checklist of Milestones / Steps */}
                  <div>
                    <label className="text-[11px] font-medium uppercase tracking-wider text-[#c7c4bb]">
                      Milestones & Steps
                    </label>
                    <div className="mt-2 space-y-1.5">
                      {steps.map((step) => (
                        <div
                          key={step.id}
                          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 border transition ${
                            step.completed
                              ? 'bg-white/[0.12] border-white/30 text-[#f5f3ee]'
                              : 'bg-white/[0.03] border-white/[0.11] text-[#f5f3ee]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleGoalStep(step.id)}
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                              step.completed
                                ? 'border-emerald-400 bg-emerald-400 text-[#04100b]'
                                : 'border-emerald-200/35 hover:border-emerald-300'
                            }`}
                          >
                            {step.completed && <Check className="h-3 w-3" strokeWidth={3} />}
                          </button>
                          <span className={`flex-1 text-sm ${step.completed ? 'line-through opacity-70' : ''}`}>
                            {step.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteGoalStep(step.id)}
                            aria-label="Delete step"
                            className="rounded-full p-1 text-[#c7c4bb] hover:text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={(e) => handleAddStep(e, goal.id)} className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={stepDrafts[goal.id] ?? ''}
                        onChange={(e) =>
                          setStepDrafts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        placeholder="Add step..."
                        className="flex-1 rounded-xl bg-black/35 border border-white/20 px-3 py-2 text-xs sm:text-sm text-[#f5f3ee] placeholder:text-[#c7c4bb] focus:border-white/55 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-xl border border-white/30 bg-white/15 px-3.5 py-2 text-xs font-semibold text-[#f5f3ee] hover:bg-white/25 inline-flex items-center gap-1"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    </form>
                  </div>

                  <div className="flex justify-end pt-2 border-t border-white/[0.11]">
                    <button
                      type="button"
                      onClick={() => deleteGoal(goal.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/10 px-3.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete goal
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
