// Original generated background music: pentatonic loops on a look-ahead scheduler.
import { pluck, pad, bass, woodblock, gong, cymbal, drum } from "./synth.js";

const MAJ = [0, 2, 4, 7, 9];
const MIN = [0, 3, 5, 7, 10];
// Each loop: tempo, root (midi), scale, chord roots per bar (semitones from root), extras.
export const LOOPS = {
  morning: { bpm: 72, root: 60, scale: MAJ, chords: [0, 9, 5, 7], seed: 11, density: 0.55, padVol: 0.05 },
  rush: { bpm: 112, root: 62, scale: MAJ, chords: [0, 7, 9, 5], seed: 23, density: 0.8, bass: true, block: true, padVol: 0.035 },
  evening: { bpm: 66, root: 57, scale: MIN, chords: [0, 5, 3, 7], seed: 37, density: 0.45, padVol: 0.055 },
  ledger: { bpm: 60, root: 65, scale: MAJ, chords: [0, 5, 9, 7], seed: 41, density: 0.3, padVol: 0.05 },
  event_cny: { bpm: 120, root: 67, scale: MAJ, chords: [0, 5, 7, 0], seed: 53, density: 0.85, bass: true, cny: true, padVol: 0.03 },
  radio: { bpm: 84, root: 64, scale: MAJ, chords: [0, 9, 2, 7], seed: 67, density: 0.6, bass: true, padVol: 0.045 },
};

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// Build 8 bars x 8 eighth-notes of events for a loop, deterministic from its seed.
export function compose(name) {
  const L = LOOPS[name], r = rng(L.seed), ev = [];
  const scaleNote = (deg) => L.root + 12 + L.scale[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5);
  let deg = 2;
  const motif = [];
  for (let i = 0; i < 16; i++) motif.push(r() < L.density ? Math.floor(r() * 5) - 2 : null);
  for (let bar = 0; bar < 8; bar++) {
    const chord = L.chords[bar % 4];
    ev.push({ at: bar * 8, kind: "pad", notes: [L.root - 12 + chord, L.root - 12 + chord + 7, L.root + chord + 4 - (L.scale === MIN ? 1 : 0)], len: 8 });
    if (L.bass) for (const b of [0, 4]) ev.push({ at: bar * 8 + b, kind: "bass", midi: L.root - 24 + chord, len: 3 });
    for (let e = 0; e < 8; e++) {
      const step = motif[(bar % 2) * 8 + e];
      // phrase: bars 0-3 state the motif, 4-7 vary it
      if (step != null && (bar < 4 || r() < 0.85)) {
        deg = Math.max(-2, Math.min(9, deg + step + (bar >= 4 && r() < 0.3 ? 1 : 0)));
        if (e === 0 && r() < 0.6) deg = 2 + Math.round(chord / 3.5);
        ev.push({ at: bar * 8 + e, kind: "pluck", midi: scaleNote(deg), vol: e % 2 ? 0.2 : 0.28 });
      }
      if (L.block && e % 2 === 1) ev.push({ at: bar * 8 + e, kind: "block" });
      if (L.cny) {
        if (e === 0 && bar % 2 === 0) ev.push({ at: bar * 8, kind: "gong" });
        if (e % 2 === 1) ev.push({ at: bar * 8 + e, kind: "cymbal" });
        if (e % 4 === 0) ev.push({ at: bar * 8 + e, kind: "drum" });
      }
    }
    if (bar === 7) ev.push({ at: bar * 8 + 6, kind: "pluck", midi: L.root + 12, vol: 0.25 });
  }
  return { L, ev, eighths: 64, eighth: 60 / L.bpm / 2 };
}

const cache = {};
export const song = (name) => cache[name] || (cache[name] = compose(name));

export function playEvent(ctx, dest, e, t, eighth) {
  if (e.kind === "pluck") pluck(ctx, dest, t, e.midi, { vol: e.vol, bright: 0.55, pan: ((e.midi % 7) - 3) / 8 });
  else if (e.kind === "pad") pad(ctx, dest, t, e.notes, e.len * eighth, song.cur?.L.padVol ?? 0.05);
  else if (e.kind === "bass") bass(ctx, dest, t, e.midi, e.len * eighth);
  else if (e.kind === "block") woodblock(ctx, dest, t, 0.08);
  else if (e.kind === "gong") gong(ctx, dest, t, 0.18);
  else if (e.kind === "cymbal") cymbal(ctx, dest, t, 0.05);
  else if (e.kind === "drum") drum(ctx, dest, t, 0.18);
}

// Render a loop offline (used by the level check).
export async function renderOffline(name, secs = 10) {
  const ctx = new OfflineAudioContext(2, 44100 * secs, 44100);
  const s = song(name);
  song.cur = s;
  const out = ctx.createGain(); out.gain.value = 0.7; out.connect(ctx.destination);
  for (let t = 0, i = 0; t < secs; t += s.eighth, i++) for (const e of s.ev) if (e.at === i % s.eighths) playEvent(ctx, out, e, t, s.eighth);
  const buf = await ctx.startRendering();
  let peak = 0, sum = 0;
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += a * a; } }
  return { peak, rms: Math.sqrt(sum / (buf.length * 2)) };
}

// Live player with look-ahead scheduling and crossfades between moods.
export class Music {
  constructor(ctx, dest) {
    this.ctx = ctx; this.dest = dest;
    this.cur = null; this.gain = null; this.i = 0; this.next = 0;
    this.timer = setInterval(() => this.tick(), 25);
  }
  setMood(name) {
    if (!LOOPS[name] || name === this.curName) return;
    const ctx = this.ctx, now = ctx.currentTime;
    if (this.gain) { const old = this.gain; old.gain.setTargetAtTime(0, now, 0.6); setTimeout(() => old.disconnect(), 4000); }
    this.gain = ctx.createGain(); this.gain.gain.setValueAtTime(0.0001, now); this.gain.gain.linearRampToValueAtTime(1, now + 2);
    this.gain.connect(this.dest);
    this.curName = name; this.cur = song(name); this.i = 0; this.next = now + 0.1;
  }
  tick() {
    if (!this.cur || this.ctx.state !== "running") return;
    const s = this.cur;
    song.cur = s;
    while (this.next < this.ctx.currentTime + 0.12) {
      const step = this.i % s.eighths;
      for (const e of s.ev) if (e.at === step) playEvent(this.ctx, this.gain, e, this.next, s.eighth);
      this.next += s.eighth; this.i++;
    }
  }
}
