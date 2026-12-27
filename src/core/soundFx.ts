const SOUND_KEY = 'sacred_timeline_sound_enabled';

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    return new Ctx();
  } catch {
    return null;
  }
}

export function playTvaSound(kind: 'unlock' | 'prune' | 'orb' | 'coronation'): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (freq: number, start: number, dur: number, type: OscillatorType, gainVal: number, endFreq?: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);
    gain.gain.setValueAtTime(gainVal, now + start);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  };

  if (kind === 'unlock') {
    tone(523.25, 0, 0.14, 'triangle', 0.08);
    tone(659.25, 0.07, 0.18, 'triangle', 0.08);
    tone(783.99, 0.14, 0.28, 'sine', 0.07);
  } else if (kind === 'prune') {
    tone(320, 0, 0.24, 'sawtooth', 0.05, 95);
    tone(180, 0.04, 0.22, 'triangle', 0.06, 65);
  } else if (kind === 'orb') {
    tone(140, 0, 0.28, 'sine', 0.06, 280);
    tone(420, 0.24, 0.18, 'triangle', 0.04, 190);
  } else if (kind === 'coronation') {
    tone(261.63, 0, 0.65, 'triangle', 0.06);
    tone(392.0, 0.12, 0.72, 'triangle', 0.06);
    tone(523.25, 0.26, 0.85, 'sine', 0.07);
    tone(659.25, 0.42, 0.95, 'sine', 0.06);
  }

  window.setTimeout(() => {
    ctx.close().catch(() => {});
  }, 1600);
}
