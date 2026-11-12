"use client";

/**
 * Short two-note chime ("ti-ding") generated with the Web Audio API — no audio
 * file needed. Browsers only allow sound after the user has interacted with the
 * page once (a click or key press), which always happens at sign-in.
 */

let ctx: AudioContext | null = null;
let lastPlayed = 0;

const MUTE_KEY = "wsd_sound_muted";
const listeners = new Set<() => void>();

export const soundPrefs = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  isMuted() {
    try {
      return localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  },
  setMuted(muted: boolean) {
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      /* private mode */
    }
    listeners.forEach((l) => l());
  },
};

function tone(audio: AudioContext, freq: number, start: number, duration: number, volume: number) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

/**
 * `kind` changes the melody: "message" = soft double tap, "ticket" = brighter
 * rising chime for a new/assigned ticket. Rate-limited so bursts don't stack.
 */
export function playChime(kind: "message" | "ticket" = "message") {
  if (typeof window === "undefined" || soundPrefs.isMuted()) return;
  const now = Date.now();
  if (now - lastPlayed < 700) return;
  lastPlayed = now;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime + 0.01;
    if (kind === "ticket") {
      tone(ctx, 784, t, 0.35, 0.18); // G5
      tone(ctx, 1175, t + 0.12, 0.6, 0.16); // D6
    } else {
      tone(ctx, 1046, t, 0.25, 0.12); // C6
      tone(ctx, 1318, t + 0.09, 0.4, 0.1); // E6
    }
  } catch {
    /* audio unavailable */
  }
}
