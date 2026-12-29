import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Database,
  Download,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { WeightChart } from '../components/WeightChart';
import { useApp } from '../context/AppContext';
import { sha256Hex } from '../lib/crypto';
import { displayWeight } from '../lib/units';

export function SettingsView() {
  const {
    data,
    todayKey,
    syncMode,
    updateSettings,
    logWeight,
    deleteWeightLog,
    exportBackup,
    importBackup,
    loadDemoData,
    resetDemoData,
    lockApp,
    pushToast,
  } = useApp();

  const s = data.settings;
  const fileRef = useRef<HTMLInputElement>(null);

  const [weightInput, setWeightInput] = useState(String(s.currentWeightKg));
  const [bfInput, setBfInput] = useState(String(s.bodyFatPct));
  const [wtDate, setWtDate] = useState(todayKey);
  const [wtNotes, setWtNotes] = useState('');
  const [passcodeDraft, setPasscodeDraft] = useState('');

  const handleLogWeight = (e: FormEvent) => {
    e.preventDefault();
    const w = Number(weightInput);
    if (!w || w <= 0) return;
    const bf = bfInput.trim() ? Number(bfInput) : null;
    logWeight(w, wtDate, bf, wtNotes);
    setWtNotes('');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') importBackup(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSetPasscode = async (e: FormEvent) => {
    e.preventDefault();
    if (passcodeDraft.trim().length < 4) {
      pushToast({ message: 'Use at least 4 characters.', tone: 'amber' });
      return;
    }
    const hash = await sha256Hex(passcodeDraft.trim());
    updateSettings({ hasPasscode: true, passcodeHash: hash });
    setPasscodeDraft('');
    pushToast({ message: 'Passcode lock enabled', tone: 'emerald' });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-28 md:pb-10">
      <header>
        <h1 className="text-3xl font-medium tracking-[-0.025em] text-[#f3f1ec]">Settings</h1>
        <p className="mt-1 text-sm text-[#a3a097]">Profile, daily targets, body logs, and privacy.</p>
      </header>

      {/* Profile & Daily Targets */}
      <section className="glass-card rounded-[22px] p-5 sm:p-6 space-y-4">
        <h2 className="text-sm font-medium text-[#f3f1ec]">Profile & targets</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="text-xs text-[#a3a097]">Name</label>
            <input
              type="text"
              value={s.name}
              onChange={(e) => updateSettings({ name: e.target.value })}
              className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-sm text-[#f3f1ec] focus:border-white/25 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[#a3a097]">Height</label>
            <input
              type="text"
              value={s.heightLabel}
              onChange={(e) => updateSettings({ heightLabel: e.target.value })}
              className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-sm text-[#f3f1ec] focus:border-white/25 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[#a3a097]">Units</label>
            <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-black/35 border border-white/12 p-1 text-xs">
              {(['metric', 'imperial'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => updateSettings({ unitSystem: u })}
                  className={`rounded-lg py-1.5 font-medium transition ${
                    s.unitSystem === u ? 'bg-white/[0.12] text-[#f3f1ec]' : 'text-[#a3a097] hover:text-[#f3f1ec]'
                  }`}
                >
                  {u === 'metric' ? 'kg / ml' : 'lb / oz'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-[#a3a097]">Water target (ml)</label>
            <input
              type="number"
              value={s.waterTargetMl}
              onChange={(e) => updateSettings({ waterTargetMl: Math.max(500, Number(e.target.value) || 2500) })}
              className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-sm text-[#f3f1ec] tabular-nums focus:border-white/25 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[#a3a097]">Calorie goal (kcal)</label>
            <input
              type="number"
              step="50"
              value={s.calorieGoal}
              onChange={(e) => updateSettings({ calorieGoal: Math.max(800, Number(e.target.value) || 2500) })}
              className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-sm text-[#f3f1ec] tabular-nums focus:border-white/25 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[#a3a097]">Protein target (g)</label>
            <input
              type="number"
              value={s.proteinTargetG}
              onChange={(e) => updateSettings({ proteinTargetG: Math.max(20, Number(e.target.value) || 100) })}
              className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-sm text-[#f3f1ec] tabular-nums focus:border-white/25 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-[#a3a097]">Body fat (%)</label>
            <input
              type="number"
              step="0.1"
              value={s.bodyFatPct}
              onChange={(e) => updateSettings({ bodyFatPct: Number(e.target.value) || 9 })}
              className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-sm text-[#f3f1ec] tabular-nums focus:border-white/25 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-[#a3a097]">Goal</label>
          <input
            type="text"
            value={s.fitnessGoal}
            onChange={(e) => updateSettings({ fitnessGoal: e.target.value })}
            className="mt-1.5 w-full rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-sm text-[#f3f1ec] focus:border-white/25 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="inner-row flex items-center justify-between gap-3 rounded-2xl px-4 py-3 cursor-pointer">
            <div>
              <p className="text-sm text-[#f3f1ec]">Roll over unskippables</p>
              <p className="text-xs text-[#a3a097]">Carry unfinished items into tomorrow</p>
            </div>
            <input
              type="checkbox"
              checked={s.rolloverUnskippables}
              onChange={(e) => updateSettings({ rolloverUnskippables: e.target.checked })}
              className="h-4 w-4 accent-[#e8b86d]"
            />
          </label>

          <div className="inner-row rounded-2xl px-4 py-3">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#f3f1ec]">Backdrop clarity</span>
              <span className="text-[#a3a097] tabular-nums">{s.auroraIntensity}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              value={s.auroraIntensity}
              onChange={(e) => updateSettings({ auroraIntensity: Number(e.target.value) })}
              className="w-full accent-[#e8b86d]"
            />
          </div>
        </div>
      </section>

      {/* Weight & Body Log */}
      <section className="glass-card rounded-[22px] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-[#f3f1ec]">Weight progress</h2>
          <p className="text-xs text-[#a3a097]">
            {displayWeight(s.currentWeightKg, s.unitSystem)} · {s.heightLabel} ({s.heightCm} cm) · {s.bodyFatPct}% BF
          </p>
        </div>

        <WeightChart logs={data.weightLogs} goalKg={60} unit={s.unitSystem} />

        <form onSubmit={handleLogWeight} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input
            type="date"
            value={wtDate}
            onChange={(e) => setWtDate(e.target.value)}
            style={{ colorScheme: 'dark' }}
            className="rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-xs text-[#f3f1ec] tabular-nums focus:outline-none"
          />
          <input
            type="number"
            step="0.1"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder="Weight (kg)"
            className="rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-xs text-[#f3f1ec] tabular-nums focus:outline-none"
          />
          <input
            type="number"
            step="0.1"
            value={bfInput}
            onChange={(e) => setBfInput(e.target.value)}
            placeholder="BF %"
            className="rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-xs text-[#f3f1ec] tabular-nums focus:outline-none"
          />
          <input
            type="text"
            value={wtNotes}
            onChange={(e) => setWtNotes(e.target.value)}
            placeholder="Notes"
            className="rounded-xl bg-black/35 border border-white/12 px-3 py-2 text-xs text-[#f3f1ec] focus:outline-none"
          />
          <button type="submit" className="pill-white col-span-2 sm:col-span-1 py-2 text-xs">
            Log weight
          </button>
        </form>

        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
          {[...data.weightLogs].reverse().map((w) => (
            <div
              key={w.id}
              className="inner-row flex items-center justify-between rounded-xl px-3 py-2 text-xs tabular-nums"
            >
              <span className="text-[#a3a097]">{w.date}</span>
              <span className="font-medium text-[#f3f1ec]">{displayWeight(w.weightKg, s.unitSystem)}</span>
              <span className="text-[#a3a097]">{w.bodyFatPct ? `${w.bodyFatPct}% BF` : '—'}</span>
              <span className="hidden sm:inline truncate max-w-[160px] text-[#a3a097]">{w.notes || '—'}</span>
              <button onClick={() => deleteWeightLog(w.id)} className="text-[#a3a097] hover:text-rose-300">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy & Passcode (widened input so placeholder never clips) */}
      <section className="glass-card rounded-[22px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#34d399]" />
          <h2 className="text-sm font-medium text-[#f3f1ec]">Privacy & security</h2>
        </div>

        <p className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5 text-xs leading-relaxed text-[#a3a097]">
          For live deployment, enable free <strong className="text-[#f3f1ec]">Cloudflare Access (Email OTP)</strong> on
          your Pages domain so bots and scanners cannot access your data. Steps are in{' '}
          <code className="text-[#f3f1ec]">README.md</code>.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          {s.hasPasscode ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs text-[#f3f1ec]">
                <Lock className="h-3.5 w-3.5 text-[#34d399]" /> Passcode enabled
              </span>
              <button onClick={lockApp} className="micro-pill px-4 py-1.5 text-xs">
                Lock now
              </button>
              <button
                onClick={() => updateSettings({ hasPasscode: false, passcodeHash: null })}
                className="rounded-full border border-rose-400/25 px-4 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
              >
                Disable
              </button>
            </>
          ) : (
            <form onSubmit={handleSetPasscode} className="flex flex-wrap items-center gap-2.5 w-full">
              <input
                type="password"
                value={passcodeDraft}
                onChange={(e) => setPasscodeDraft(e.target.value)}
                placeholder="Set optional passcode (4+ chars)"
                className="w-full sm:w-80 rounded-full bg-black/40 border border-white/14 px-4 py-2 text-xs text-[#f3f1ec] placeholder:text-[#a3a097]/75 focus:border-white/30 focus:outline-none"
              />
              <button type="submit" className="pill-white px-5 py-2 text-xs">
                Enable lock
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Data Portability + Optional Demo Data */}
      <section className="glass-card rounded-[22px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-[#f3f1ec]">Data & backup</h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#a3a097]">
            <span className={`h-1.5 w-1.5 rounded-full ${syncMode === 'd1' ? 'bg-[#34d399]' : 'bg-[#e8b86d]'}`} />
            {syncMode === 'd1' ? 'Cloudflare D1' : 'Local browser storage'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={exportBackup} className="pill-white inline-flex items-center gap-2 px-4 py-2 text-xs">
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="micro-pill inline-flex items-center gap-2 px-4 py-2 text-xs"
          >
            <Upload className="h-3.5 w-3.5" /> Import JSON
          </button>
          <input ref={fileRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          <button
            onClick={() => {
              if (window.confirm('Load optional demo history into past days? Today stays clean at 0.')) {
                loadDemoData();
              }
            }}
            className="micro-pill inline-flex items-center gap-2 px-4 py-2 text-xs text-[#a3a097]"
          >
            <Database className="h-3.5 w-3.5" /> Load demo data
          </button>
          <button
            onClick={() => {
              if (window.confirm('Clear all logs and start fresh?')) {
                resetDemoData();
              }
            }}
            className="micro-pill inline-flex items-center gap-2 px-4 py-2 text-xs text-[#a3a097]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset clean slate
          </button>
        </div>
      </section>
    </div>
  );
}
