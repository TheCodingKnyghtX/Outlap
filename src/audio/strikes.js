// Short sounds made once: bangs in the exhaust, metal on metal. Plain sample buffers, a few variants of each.
import { rng } from './synth.js';
const TAU = Math.PI * 2;
export const toBuffer = (ctx, chans) => {
  const b = ctx.createBuffer(chans.length, chans[0].length, ctx.sampleRate);
  chans.forEach((x, i) => b.copyToChannel(x, i));
  return b;
};
// unburnt fuel going off in a pipe: a hard front, a body that sinks in pitch, torn gas behind it
export function bang(sr, tone, seed) {
  const R = rng(seed),
    n = Math.round((0.05 / Math.sqrt(tone)) * sr),
    x = new Float32Array(n),
    f0 = (150 + 60 * R()) * tone,
    tb = 0.007 / tone,
    tn = (0.006 + 0.005 * R()) / tone;
  let ph = 0,
    lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr,
      end = i > n * 0.8 ? (n - i) / (n * 0.2) : 1;
    ph += (TAU * f0 * (0.6 + 0.9 * Math.exp(-t / tb))) / sr;
    lp += (R() * 2 - 1 - lp) * 0.55;
    x[i] = Math.min(1, i / 5) * (Math.sin(ph) * Math.exp(-t / tb) + lp * 1.5 * Math.exp(-t / tn)) * end;
  }
  return x;
}
// x played through an impulse response, overdriven a little, peak 1
export function ring(x, h) {
  const y = new Float32Array(x.length + h.length);
  for (let i = 0; i < x.length; i++) if (x[i]) for (let k = 0; k < h.length; k++) y[i + k] += x[i] * h[k];
  let pk = 0;
  for (const v of y) pk = Math.max(pk, Math.abs(v));
  for (let i = 0; i < y.length; i++) y[i] = Math.tanh((2.2 * y[i]) / pk) * 0.98;
  return y;
}
// Something struck. modes: [Hz, ring seconds, level], thump: [Hz, seconds, level] sinking a little, noise: [level, seconds, how bright 0..1],
// soft: seconds to reach full force (metal on metal is almost none), again: second contact after so many seconds.
export function hit(sr, h, seed) {
  const R = rng(seed),
    n = Math.round(h.len * sr),
    x = new Float32Array(n),
    off = 1 + (R() - 0.5) * 0.05,
    one = (t0, g) => {
      const i0 = Math.round(t0 * sr),
        at = Math.max(2, (h.soft || 0.0002) * sr);
      const ph = h.modes.map(() => R() * 0.6),
        jit = h.modes.map(() => off * (1 + (R() - 0.5) * 0.02));
      let lp = 0,
        pt = 0;
      for (let i = i0; i < n; i++) {
        const k = i - i0,
          t = k / sr,
          a = g * Math.min(1, k / at);
        let v = 0;
        for (let m = 0; m < h.modes.length; m++) {
          const M = h.modes[m];
          v += M[2] * Math.sin(TAU * M[0] * jit[m] * t + ph[m]) * Math.exp(-t / M[1]);
        }
        if (h.thump) {
          pt += (TAU * h.thump[0] * (1 + 0.8 * Math.exp(-t / 0.008))) / sr;
          v += h.thump[2] * Math.sin(pt) * Math.exp(-t / h.thump[1]);
        }
        if (h.noise) {
          lp += (R() * 2 - 1 - lp) * h.noise[2];
          v += h.noise[0] * lp * Math.exp(-t / h.noise[1]);
        }
        x[i] += v * a;
      }
    };
  one(0, 1);
  if (h.again) one(h.again * (0.85 + 0.3 * R()), 0.55);
  finish(x, h.peak ?? 0.9);
  return x;
}
const finish = (x, peak) => {
  const n = x.length;
  let pk = 1e-9;
  for (let i = 0; i < n; i++) {
    if (i > n * 0.75) x[i] *= 1 - (i - n * 0.75) / (n * 0.25);
    pk = Math.max(pk, Math.abs(x[i]));
  }
  for (let i = 0; i < n; i++) x[i] *= peak / pk;
};
// teeth that do not quite engage: many small hits, uneven, through the same metal. from, to: hits per second
export function chatter(sr, h, len, from, to, seed) {
  const R = rng(seed),
    n = Math.round(len * sr),
    x = new Float32Array(n),
    one = [0, 1, 2].map((k) => hit(sr, { ...h, peak: 1 }, seed + k));
  for (let t = 0, k = 0; t < len * 0.92; k++) {
    const u = t / len,
      y = one[k % 3],
      g = (0.45 + 0.55 * R()) * Math.min(1, u * 9) * (1 - u * 0.5),
      i0 = Math.round(t * sr);
    for (let i = 0; i < y.length && i0 + i < n; i++) x[i0 + i] += y[i] * g;
    t += ((1 / (from + (to - from) * u)) * (0.6 + 0.8 * R())) / 1;
  }
  finish(x, 0.9);
  return x;
}
// cone rubbing on cone, air rushing out: noise in a band that slides from f0 to f1
export function rub(sr, len, f0, f1, q, seed, rough = 0) {
  const R = rng(seed),
    n = Math.round(len * sr),
    x = new Float32Array(n);
  let a = 0,
    b = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n,
      f = 2 * Math.sin((Math.PI * f0 * Math.pow(f1 / f0, u)) / sr),
      v = R() * 2 - 1;
    a += f * b;
    b += f * (v - a - b / q);
    x[i] = b * Math.sin(Math.PI * Math.pow(u, 0.6)) * (1 - rough * (0.5 + 0.5 * Math.sin((TAU * 70 * i) / sr)));
  }
  finish(x, 0.9);
  return x;
}
