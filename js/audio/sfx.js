// Sound effects and the kopitiam ambience (fan hum, chatter, rain).
import { tone, hit, noise, gong, drum, cymbal } from "./synth.js";

export class Sfx {
  constructor(ctx, dest) {
    this.ctx = ctx; this.dest = dest;
    this.last = {};
    this.amb = this.ambience();
  }
  play(name) {
    const ctx = this.ctx, d = this.dest, t = ctx.currentTime + 0.01;
    if (this.last[name] && t - this.last[name] < 0.08) return; // avoid pile-ups at high speed
    this.last[name] = t;
    switch (name) {
      case "coin": tone(ctx, d, t, 1318, { type: "square", dur: 0.08, vol: 0.05 }); tone(ctx, d, t + 0.08, 1760, { type: "square", dur: 0.18, vol: 0.05 }); break;
      case "clink": tone(ctx, d, t, 2400, { dur: 0.25, vol: 0.08 }); tone(ctx, d, t + 0.05, 3100, { dur: 0.2, vol: 0.05 }); break;
      case "wrong": tone(ctx, d, t, 220, { type: "sawtooth", dur: 0.35, vol: 0.06, to: 140 }); break;
      case "door": tone(ctx, d, t, 1568, { dur: 0.5, vol: 0.05 }); tone(ctx, d, t + 0.12, 1175, { dur: 0.6, vol: 0.05 }); break;
      case "clear": for (let i = 0; i < 3; i++) { hit(ctx, d, t + i * 0.07, { freq: 2500 + i * 400, q: 6, dur: 0.06, vol: 0.12 }); tone(ctx, d, t + i * 0.07, 2000 + i * 300, { dur: 0.1, vol: 0.03 }); } break;
      case "click": hit(ctx, d, t, { freq: 3000, q: 4, dur: 0.02, vol: 0.06 }); break;
      case "sizzle": hit(ctx, d, t, { type: "highpass", freq: 4000, dur: 0.9, vol: 0.05 }); break;
      case "gong": gong(ctx, d, t, 0.25); break;
      case "lion": for (let i = 0; i < 8; i++) { drum(ctx, d, t + i * 0.18, 0.2); if (i % 2) cymbal(ctx, d, t + i * 0.18, 0.08); } break;
      case "camera": hit(ctx, d, t, { type: "highpass", freq: 3000, dur: 0.05, vol: 0.15 }); tone(ctx, d, t + 0.05, 900, { dur: 0.3, vol: 0.03 }); break;
      case "fanfare": [784, 988, 1175, 1568].forEach((f, i) => tone(ctx, d, t + i * 0.12, f, { type: "triangle", dur: 0.35, vol: 0.08 })); break;
      default: break;
    }
  }
  startPour() {
    if (this.pourNode) return;
    const ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = noise(ctx); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 700; f.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
    f.frequency.linearRampToValueAtTime(1300, ctx.currentTime + 1.6);
    src.connect(f); f.connect(g); g.connect(this.dest); src.start();
    this.pourNode = { src, g };
  }
  stopPour() {
    if (!this.pourNode) return;
    const { src, g } = this.pourNode, t = this.ctx.currentTime;
    g.gain.setTargetAtTime(0, t, 0.05); src.stop(t + 0.3);
    this.pourNode = null;
    this.play("clink");
  }
  ambience() {
    const ctx = this.ctx, mk = (type, freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = noise(ctx); src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.dest); src.start();
      return g;
    };
    const fan = mk("lowpass", 180, 0.7), chatter = mk("bandpass", 900, 0.8), rain = mk("highpass", 2500, 0.3);
    // chatter "wobble" so it sounds like voices rather than hiss
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 3.3; lg.gain.value = 0; lfo.connect(lg); lg.connect(chatter.gain); lfo.start();
    return { fan, chatter, rain, lg };
  }
  setAmbience({ open = false, customers = 0, rain = false, fansOff = false }) {
    const t = this.ctx.currentTime, a = this.amb;
    const crowd = open ? Math.min(1, customers / 18) : 0;
    a.fan.gain.setTargetAtTime(open && !fansOff ? 0.06 : 0, t, 0.5);
    a.chatter.gain.setTargetAtTime(0.025 * crowd, t, 0.8);
    a.lg.gain.setTargetAtTime(0.012 * crowd, t, 0.8);
    a.rain.gain.setTargetAtTime(rain ? 0.05 : 0, t, 1.0);
  }
}
