/**
 * Audio rules (see AGENTS.md -> Audio):
 *  - Every button, chip, arrow and dot plays the brand click (public/assets/click.mp3).
 *  - Focusing or pressing the Search card fades in a calm lagoon bed (~600ms).
 *    File: public/assets/lagoon-calm.mp3, with a soft Web Audio fallback.
 *  - The header wave button turns the lagoon bed on/off. Mute silences ALL audio.
 */
import { useSyncExternalStore } from 'react';

const store = {
  get: (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

let ac: AudioContext | null = null;
let clickBuf: AudioBuffer | null = null;
let loading = false;
let muted = store.get('pp-mute', '0') === '1';
let seaOn = store.get('pp-sea', '1') === '1';
let sea: { m: GainNode; src: AudioScheduledSourceNode[] } | null = null;
let lagoonEl: HTMLAudioElement | null = null;
let lagoonFade = 0;
const LAGOON_VOL = 0.22;
const FADE_MS = 600;
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

function actx(): AudioContext | null {
  if (!ac) {
    try {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ac = new C();
    } catch { ac = null; }
  }
  if (ac?.state === 'suspended') void ac.resume();
  return ac;
}

function loadClick(c: AudioContext) {
  if (clickBuf || loading) return;
  loading = true;
  fetch('/assets/click.mp3')
    .then((r) => r.arrayBuffer())
    .then((b) => c.decodeAudioData(b))
    .then((b) => { clickBuf = b; })
    .catch(() => { loading = false; });
}

/** Tiny synthetic tick, used only until the MP3 has decoded. */
function blip(c: AudioContext) {
  const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(1500, t);
  o.frequency.exponentialRampToValueAtTime(700, t + 0.05);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.18, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.08);
}

export function playClick() {
  if (muted) return;
  const c = actx();
  if (!c) return;
  loadClick(c);
  if (!clickBuf) return blip(c);
  const s = c.createBufferSource(), g = c.createGain();
  s.buffer = clickBuf;
  g.gain.value = 0.7;
  s.connect(g).connect(c.destination);
  s.start();
}

function noiseBuf(c: AudioContext, sec: number, brown: boolean) {
  const sr = c.sampleRate, n = Math.floor(sr * sec), x = Math.floor(sr * 0.5), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const g = new Float32Array(n + x);
    let l = 0;
    for (let k = 0; k < n + x; k++) {
      const w = Math.random() * 2 - 1;
      if (brown) { l = (l + 0.02 * w) / 1.02; g[k] = l * 3.5; } else g[k] = w * 0.5;
    }
    const d = b.getChannelData(ch);
    for (let k = 0; k < n; k++) d[k] = g[k];
    for (let k = 0; k < x; k++) { const f = k / x; d[k] = g[k] * f + g[n + k] * (1 - f); }
  }
  return b;
}

function fadeEl(el: HTMLAudioElement, to: number, ms: number, done?: () => void) {
  const from = el.volume;
  const t0 = performance.now();
  const id = ++lagoonFade;
  const step = (now: number) => {
    if (id !== lagoonFade) return;
    const k = Math.min(1, (now - t0) / ms);
    el.volume = from + (to - from) * k;
    if (k < 1) requestAnimationFrame(step);
    else done?.();
  };
  requestAnimationFrame(step);
}

function lagoonAudio(): HTMLAudioElement {
  if (!lagoonEl) {
    lagoonEl = new Audio('/assets/lagoon-calm.mp3');
    lagoonEl.loop = true;
    lagoonEl.preload = 'auto';
    lagoonEl.volume = 0;
  }
  return lagoonEl;
}

/** Soft lagoon lap fallback: low-passed brown noise, slow swell, never harsh hiss. */
function startLagoonSynth() {
  if (sea) return;
  const c = actx();
  if (!c) return;
  try {
    const t = c.currentTime, m = c.createGain();
    m.gain.setValueAtTime(0, t);
    m.gain.linearRampToValueAtTime(0.09, t + FADE_MS / 1000);
    m.connect(c.destination);
    const s1 = c.createBufferSource(); s1.buffer = noiseBuf(c, 9, true); s1.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 0.5;
    const wg = c.createGain(); wg.gain.value = 0.42;
    const o1 = c.createOscillator(); o1.frequency.value = 0.07; const d1 = c.createGain(); d1.gain.value = 0.22; o1.connect(d1).connect(wg.gain);
    s1.connect(lp).connect(wg).connect(m);
    const src = [s1, o1];
    src.forEach((x) => x.start(t));
    sea = { m, src };
  } catch { sea = null; }
}

function startLagoonFile() {
  const el = lagoonAudio();
  el.volume = 0;
  const play = el.play();
  if (play) {
    play.then(() => fadeEl(el, LAGOON_VOL, FADE_MS)).catch(() => startLagoonSynth());
  } else fadeEl(el, LAGOON_VOL, FADE_MS);
}

/** Calm lagoon bed: looping file, ~600ms fade-in. Header wave toggle and Search both call this. */
export function startSea() {
  if (muted || !seaOn || sea || (lagoonEl && !lagoonEl.paused)) return;
  startLagoonFile();
}

export function stopSea() {
  if (lagoonEl && !lagoonEl.paused) {
    const el = lagoonEl;
    fadeEl(el, 0, FADE_MS, () => { el.pause(); });
  }
  if (!sea || !ac) return;
  const s = sea, t = ac.currentTime;
  sea = null;
  try {
    s.m.gain.cancelScheduledValues(t);
    s.m.gain.setValueAtTime(s.m.gain.value, t);
    s.m.gain.linearRampToValueAtTime(0, t + FADE_MS / 1000);
    s.src.forEach((x) => x.stop(t + FADE_MS / 1000 + 0.05));
  } catch { /* already stopped */ }
}

export function toggleMute() {
  muted = !muted;
  store.set('pp-mute', muted ? '1' : '0');
  if (muted) stopSea(); else playClick();
  notify();
}

export function toggleSea() {
  seaOn = !seaOn;
  store.set('pp-sea', seaOn ? '1' : '0');
  if (seaOn) startSea(); else stopSea();
  notify();
}

let wired = false;
/** One global listener: every clickable control clicks, wherever it lives. */
export function wireClickSounds() {
  if (wired || typeof document === 'undefined') return;
  wired = true;
  document.addEventListener('pointerdown', () => { const c = actx(); if (c) loadClick(c); }, { once: true, capture: true });
  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest('button,[role=button],[role=radio],[role=tab],a.wab,a.ibtn,.chip,summary');
    if (el && !el.hasAttribute('data-nosnd')) playClick();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (ac && (sea || (lagoonEl && !lagoonEl.paused))) void ac?.suspend();
      lagoonEl?.pause();
    } else {
      if (ac) void ac.resume();
      if (!muted && seaOn && lagoonEl && lagoonEl.currentTime > 0) void lagoonEl.play().catch(() => {});
    }
  });
}

const snapshot = () => (muted ? 1 : 0) + (seaOn ? 2 : 0);
export function useSound() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, snapshot, () => 2);
  return { muted: !!(s & 1), seaOn: !!(s & 2), toggleMute, toggleSea, startSea, playClick };
}
