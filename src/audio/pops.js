// Pops and bangs with a reason: a sharp lift at high revs leaves fuel in the pipes, and it goes off in separate bangs.
import { bang, ring, toBuffer } from './strikes.js';
import { baseRate, pipe } from './synth.js';
const bufs = {};
export class Pops {
  // eng: the Engine they belong to, out: where the exhaust goes. fire(strength 0..1, pipe 0|1) is called when each one sounds
  constructor(eng, out) {
    this.out = out;
    this.e = eng;
    this.V = eng.V.pops;
    this.fuel = 0;
    this.due = [];
    this.was = 0;
    const c = eng.ctx,
      sr = baseRate(c.sampleRate),
      key = eng.E.type + sr,
      a = 0.5 + eng.V.width / 2;
    // each bang is sent through the pipe it goes off in, once, here
    this.b = bufs[key] ||= [0, 1, 2].flatMap((k) =>
      [0, 1].map((p) => {
        const x = ring(bang(sr, this.V.tone, 31 + k), pipe(eng.V.pipe, p, sr));
        return toBuffer(c, [x.map((v) => v * (p ? 1 - a : a)), x.map((v) => v * (p ? a : 1 - a))], sr);
      }),
    );
    this.n = 0;
  }
  // one bang, now or at time t
  play(strength, pipe, t = 0) {
    const e = this.e,
      c = e.ctx,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = this.b[((this.n++ * 7) % 3) * 2 + pipe];
    s.playbackRate.value = (0.86 + 0.3 * Math.random()) * (this.slow || 1);
    g.gain.value = this.V.size * (0.3 + 0.7 * strength);
    s.connect(g);
    g.connect(this.out);
    s.onended = () => g.disconnect();
    s.start(t);
  }
  update(load, share, hot, dt, fire) {
    const V = this.V,
      now = this.e.ctx.currentTime;
    // how sharply the throttle shuts, not only that it is shut
    this.high = Math.max(load, (this.high || 0) - dt * 5);
    if (load < 0.08 && this.high > 0.5 && share > V.from && hot && now > (this.rest || 0)) {
      const n = Math.round(V.n[0] + (V.n[1] - V.n[0]) * Math.random() * Math.min(1, (share - V.from) / (0.9 - V.from)));
      let t = now + 0.05 + Math.random() * 0.05;
      for (let i = 0; i < n; i++) {
        this.due.push({
          t,
          s: Math.max(0.15, (1 - i / (n + 1)) * (0.55 + 0.45 * Math.random())) * (0.6 + 0.4 * share),
          p: (i + this.n) & 1,
        });
        t += V.gap[0] + (V.gap[1] - V.gap[0]) * Math.random() * (0.5 + i / n);
      }
      this.rest = now + 0.9;
      this.high = 0;
    }
    if (load > 0.4) this.due.length = 0; // back on the throttle burns it properly
    while (this.due.length && this.due[0].t <= now + 0.02) {
      const d = this.due.shift();
      this.play(d.s, d.p, Math.max(now, d.t));
      fire?.(d.s, d.p);
    }
  }
}
