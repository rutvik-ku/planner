import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { sha256Hex } from '../lib/crypto';

export function PasscodeGate() {
  const { data, unlockApp } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const hashed = await sha256Hex(pin);
    if (hashed === data.settings.passcodeHash) {
      setError('');
      unlockApp();
    } else {
      setError('Incorrect passcode.');
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="glass-card view-enter w-full max-w-sm rounded-[24px] p-7 text-center"
      >
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.04] text-[#eef2f0]">
          <Lock className="h-4 w-4" />
        </div>
        <h1 className="text-xl font-medium text-[#f3f1ec]">Welcome back, {data.settings.name}</h1>
        <p className="mt-1.5 text-sm text-[#a3a097]">
          Enter your passcode to continue.
        </p>
        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="Passcode"
          className="mt-5 w-full rounded-2xl bg-black/40 border border-white/12 px-4 py-3 text-center text-base tracking-widest text-[#eef2f0] placeholder:text-[#8fa39d]/60 focus:border-white/30 focus:outline-none tabular-nums"
        />
        {error && <p className="mt-2.5 text-xs text-[#e8b86d]">{error}</p>}
        <button type="submit" className="pill-white mt-5 w-full py-2.5 text-sm">
          Unlock
        </button>
      </form>
    </div>
  );
}
