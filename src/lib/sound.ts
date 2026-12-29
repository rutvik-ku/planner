let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch {
    return null;
  }
}

export function playTimerChime(variant: 'rest' | 'focus' | 'pr' = 'rest'): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(variant === 'pr' ? [60, 40, 120] : [90, 50, 90]);
  }
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes =
    variant === 'pr'
      ? [523.25, 659.25, 783.99, 1046.5]
      : variant === 'focus'
        ? [440, 554.37, 659.25]
        : [587.33, 880];

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.11);
    gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.11 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.11);
    osc.stop(now + idx * 0.11 + 0.38);
  });
}
