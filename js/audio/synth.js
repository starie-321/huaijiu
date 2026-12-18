// Instrument voices built from Web Audio nodes (no audio files).
const ksCache = new Map();

// Karplus-Strong plucked string, rendered once per (sampleRate, midi) and cached.
function pluckBuffer(ctx, midi, bright = 0.5) {
  const key = `${ctx.sampleRate}|${midi}|${bright}`;
  if (ksCache.has(key)) return ksCache.get(key);
  const sr = ctx.sampleRate, freq = 440 * 2 ** ((midi - 69) / 12);
  const len = Math.floor(sr * 1.6), period = Math.max(2, Math.round(sr / freq));
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const ring = new Float32Array(period);
  let seed = midi * 9301 + 49297, prev = 0;
  for (let i = 0; i < period; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    const n = (seed / 233280) * 2 - 1;
    prev = prev + bright * (n - prev); // softer excitation when less bright
    ring[i] = prev;
  }
  const decay = Math.min(0.999, 0.996 - (midi - 60) * 0.0003);
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const a = ring[idx], b = ring[(idx + 1) % period];
    d[i] = a;
    ring[idx] = decay * 0.5 * (a + b);
    idx = (idx + 1) % period;
  }
  ksCache.set(key, buf);
  return buf;
}

export function pluck(ctx, dest, t, midi, { vol = 0.3, bright = 0.5, pan = 0 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = pluckBuffer(ctx, midi, bright);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  src.connect(g);
  if (p) { p.pan.value = pan; g.connect(p); p.connect(dest); } else g.connect(dest);
  src.start(t);
  src.stop(t + 1.6);
}

export function pad(ctx, dest, t, midis, dur, vol = 0.05) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900;
  g.connect(f); f.connect(dest);
  for (const m of midis) for (const det of [-6, 6]) {
    const o = ctx.createOscillator(); o.type = "triangle";
    o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.detune.value = det;
    o.connect(g); o.start(t); o.stop(t + dur + 0.05);
  }
}

export function bass(ctx, dest, t, midi, dur, vol = 0.18) {
  const o = ctx.createOscillator(); o.type = "sine";
  o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}

let noiseBuf = null;
export function noise(ctx) {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let s = 1;
  for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  return noiseBuf;
}

export function hit(ctx, dest, t, { type = "bandpass", freq = 1000, q = 1, dur = 0.08, vol = 0.2 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = noise(ctx);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

export function tone(ctx, dest, t, freq, { type = "sine", dur = 0.2, vol = 0.2, to = null } = {}) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}

export const woodblock = (ctx, dest, t, vol = 0.15) => { tone(ctx, dest, t, 820, { dur: 0.06, vol }); hit(ctx, dest, t, { freq: 1200, q: 8, dur: 0.04, vol: vol * 0.6 }); };
export function gong(ctx, dest, t, vol = 0.25) {
  for (const [f, v] of [[98, 1], [147, 0.5], [233, 0.35], [311, 0.2]]) tone(ctx, dest, t, f, { dur: 2.2, vol: vol * v, to: f * 0.97 });
  hit(ctx, dest, t, { type: "lowpass", freq: 500, dur: 0.4, vol: vol * 0.5 });
}
export const cymbal = (ctx, dest, t, vol = 0.08) => hit(ctx, dest, t, { type: "highpass", freq: 6000, q: 0.5, dur: 0.25, vol });
export const drum = (ctx, dest, t, vol = 0.25) => { tone(ctx, dest, t, 140, { dur: 0.25, vol, to: 60 }); hit(ctx, dest, t, { type: "lowpass", freq: 300, dur: 0.1, vol: vol * 0.5 }); };
