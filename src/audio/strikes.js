// Short sounds made once: bangs in the exhaust, metal on metal. Plain sample buffers, a few variants of each.
import { rng, fft } from './synth.js';
const TAU = Math.PI * 2;
export const toBuffer = (ctx, chans, sr = ctx.sampleRate) => {
  const b = ctx.createBuffer(chans.length, chans[0].length, sr);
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
  let n = 1;
  while (n < y.length) n *= 2;
  // both real signals through one transform: x in the real part, h in the imaginary part
  const re = new Float64Array(n),
    im = new Float64Array(n);
  re.set(x);
  im.set(h);
  fft(re, im);
  const a = new Float64Array(n),
    b = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const q = (n - k) & (n - 1),
      xr = (re[k] + re[q]) / 2,
      xi = (im[k] - im[q]) / 2,
      hr = (im[k] + im[q]) / 2,
      hi = (re[q] - re[k]) / 2;
    a[k] = (xr * hr - xi * hi) / n;
    b[k] = (xr * hi + xi * hr) / n;
  }
  fft(a, b, true);
  for (let i = 0; i < y.length; i++) y[i] = a[i];
  let pk = 0;
  for (const v of y) pk = Math.max(pk, Math.abs(v));
  for (let i = 0; i < y.length; i++) y[i] = Math.tanh((2.2 * y[i]) / pk) * 0.98;
  return y;
}
