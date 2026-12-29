/**
 * Gentle, calm Web Audio API chimes inspired by wooden marimba / singing bowls.
 * Zero external audio files required; respects browser autoplay policy and user mute setting.
 */
let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.05);
}

/** Warm three-note major-9th arpeggio for completed focus sessions. */
export function playFocusCompleteChime(volume = 0.22): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6
  notes.forEach((freq, i) => {
    playTone(ctx, freq, i * 0.14, 1.35, volume * (i === 3 ? 0.85 : 0.72), 'sine');
    playTone(ctx, freq * 2, i * 0.14, 0.55, volume * 0.14, 'triangle');
  });
}

/** Soft single two-note ping for starting/resuming a session. */
export function playStartChime(volume = 0.14): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 440, 0, 0.35, volume, 'sine');
  playTone(ctx, 554.37, 0.09, 0.55, volume * 0.85, 'sine');
}

/** Uplifting bright chord for standup submitted. */
export function playStandupSuccessChime(volume = 0.16): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 587.33, 0, 0.5, volume * 0.7, 'sine'); // D5
  playTone(ctx, 739.99, 0.08, 0.7, volume * 0.65, 'sine'); // F#5
  playTone(ctx, 880, 0.16, 1.0, volume * 0.75, 'sine'); // A5
}

/** Request browser Notification permission safely (only when user toggles). */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const res = await Notification.requestPermission();
  return res === 'granted';
}

export function showBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, silent: true });
  } catch {
    // Ignore notification errors in restricted contexts
  }
}
