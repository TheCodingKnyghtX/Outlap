// Offline synthesis: everything here turns numbers into sample buffers once, at load. No Web Audio nodes, no randomness from
// outside (own seeded generator), so the same car always sounds the same and can be measured.
export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// sounds are made at 44 or 48 kHz whatever the sound card runs at: four times the samples would only cost four times the loading
export const baseRate = (sr) => (sr > 150000 ? sr / 4 : sr > 60000 ? sr / 2 : sr);
const TAU = Math.PI * 2;
let tw = null; // twiddles, kept for the largest size used
export function fft(re, im, inv) {
  const n = re.length;
  if (!tw || tw.n < n) {
    tw = { n, c: new Float64Array(n / 2), s: new Float64Array(n / 2) };
    for (let i = 0; i < n / 2; i++) {
      tw.c[i] = Math.cos((TAU * i) / n);
      tw.s[i] = Math.sin((TAU * i) / n);
    }
  }
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      const a = re[i],
        c = im[i];
      re[i] = re[j];
      im[i] = im[j];
      re[j] = a;
      im[j] = c;
    }
  }
  const g = inv ? 1 : -1;
  for (let l = 2; l <= n; l <<= 1) {
    const h = l >> 1,
      st = tw.n / l;
    for (let i = 0; i < n; i += l)
      for (let k = 0, w = 0; k < h; k++, w += st) {
        const c = tw.c[w],
          s = tw.s[w] * g,
          p = i + k,
          q = p + h,
          x = re[q] * c - im[q] * s,
          y = re[q] * s + im[q] * c;
        re[q] = re[p] - x;
        im[q] = im[p] - y;
        re[p] += x;
        im[p] += y;
      }
  }
}
// a band-limited click at a fractional position: 16-tap windowed sinc, wraps round the loop
function click(a, pos, amp) {
  const n = a.length,
    k = Math.floor(pos),
    f = pos - k;
  for (let i = -7; i <= 8; i++) {
    const x = i - f,
      w = 0.5 + 0.5 * Math.cos((Math.PI * x) / 8.5);
    a[(((k + i) % n) + n) % n] += amp * w * (Math.abs(x) < 1e-6 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  }
}
// One steady engine loop, dry: the pressure pulses as they leave the ports, one channel per exhaust pipe.
// The loop holds a whole number of engine cycles and starts on cylinder one, so loops of different speeds stay in step.
export function engineLoop(v, rpm, power, n, sr, seed) {
  const R = rng(seed),
    C = Math.max(2, Math.round((rpm / 120) * (n / sr))),
    cyl = v.bank.length,
    cyc = n / C, // samples per engine cycle
    re = new Float64Array(n),
    im = new Float64Array(n),
    P = power ? v.power : v.coast,
    hi = Math.min(1, rpm / v.top), // 0..1 through the rev range
    vary = P.vary[0] + (P.vary[1] - P.vary[0]) * hi,
    late = P.jit[0] + (P.jit[1] - P.jit[0]) * hi,
    turn = cyc / 720; // samples per degree of crank
  const t1 = P.width * turn + P.widthT * sr,
    t2 = t1 * (P.edge[0] + (P.edge[1] - P.edge[0]) * hi),
    hiss = P.hiss,
    air = 1 - Math.exp((-TAU * 1500) / sr),
    fall = Math.exp(-1 / t1);
  for (let c = 0; c < C; c++)
    for (let k = 0; k < cyl; k++) {
      const pos = (c + k / cyl) * cyc + (R() - 0.5) * late * turn * 2 + (v.lag?.[k] || 0) * turn,
        amp = v.amp[k] * (1 + (R() - 0.5) * 2 * vary),
        ch = v.bank[k] ? im : re;
      click(ch, pos, amp);
      // gas noise rides on each pulse: breath, not rumble, so only what lies above 1.5 kHz
      if (hiss) {
        const len = Math.min(n, (t1 * 5) | 0);
        let p = ((Math.floor(pos) % n) + n) % n,
          low = 0,
          e = hiss * amp;
        for (let i = 0; i < len; i++) {
          const x = R() - 0.5;
          low += (x - low) * air;
          ch[p] += (x - low) * e;
          e *= fall;
          if (++p === n) p = 0;
        }
      }
    }
  // shape every click into a pulse: fast rise, slower fall, then a weak suction dip
  fft(re, im);
  // The half orders of the two pipes are in opposite phase and would cancel for a listener who hears both. A steady turn of
  // phase between the pipes keeps them, as different distances to the ear do, but the same at every engine speed.
  if (v.split) {
    const ca = Math.cos(v.split),
      sa = Math.sin(v.split);
    for (let k = 1; k < n / 2; k++) {
      const q = n - k,
        // split the packed spectrum into pipe A and pipe B, turn B, pack again
        ar = (re[k] + re[q]) / 2,
        ai = (im[k] - im[q]) / 2,
        br = (im[k] + im[q]) / 2,
        bi = (re[q] - re[k]) / 2,
        cr = br * ca + bi * sa,
        ci = bi * ca - br * sa;
      re[k] = ar - ci;
      im[k] = ai + cr;
      re[q] = ar + ci;
      im[q] = cr - ai;
    }
  }
  const g = 1 / n;
  for (let i = 0; i < n; i++) {
    const k = i <= n / 2 ? i : i - n,
      w = (TAU * k) / n;
    // 1/(a + jw) - 1/(b + jw)
    const f = (a) => {
      const d = a * a + w * w;
      return [a / d, -w / d];
    };
    const A = f(1 / t1),
      B = f(1 / t2),
      D = f(1 / (t1 * 3.2));
    let hr = (A[0] - B[0]) / t1 - (D[0] / (t1 * 3.2)) * P.dip,
      hi2 = (A[1] - B[1]) / t1 - (D[1] / (t1 * 3.2)) * P.dip;
    // gentle top end so nothing folds back when the loop is played faster
    const hz = (Math.abs(k) * sr) / n,
      lp = hz > 15000 ? Math.max(0, 1 - (hz - 15000) / 5000) : 1;
    if (k === 0) hr = hi2 = 0;
    hr *= lp * g;
    hi2 *= lp * g;
    const a = re[i],
      b = im[i];
    re[i] = a * hr - b * hi2;
    im[i] = a * hi2 + b * hr;
  }
  fft(re, im, true);
  const A = new Float32Array(n),
    B = new Float32Array(n);
  let e = 0;
  for (let i = 0; i < n; i++) e += re[i] * re[i] + im[i] * im[i];
  const k = 0.16 / Math.sqrt(e / n / 2);
  for (let i = 0; i < n; i++) {
    A[i] = re[i] * k;
    B[i] = im[i] * k;
  }
  return { A, B, rpm: (120 * C * sr) / n };
}
// What a pipe does to a pulse: the pulse itself, echoes from the far end, ringing metal and air, a little diffuse tail.
export function pipe(p, side, sr) {
  const n = Math.round(p.len * sr),
    x = new Float32Array(n),
    R = rng(77 + side),
    s = side ? p.other : 1;
  const put = (t, a, w) => {
    // smooth bump of width w seconds
    const c = t * sr,
      h = Math.max(1.5, w * sr);
    for (let i = Math.max(0, Math.floor(c - 3 * h)); i < Math.min(n, c + 3 * h); i++) x[i] += (a * Math.exp(-0.5 * ((i - c) / h) ** 2)) / h;
  };
  x[0] += p.direct;
  // open end returns the pulse upside down, softer and duller every trip
  let a = 1;
  for (let k = 1; k < 14; k++) {
    a *= -p.back;
    put(p.trip * s * k, a, p.soft * k);
  }
  for (const [f, tau, g] of p.modes) {
    const w = (TAU * f * (side ? p.otherF : 1)) / sr;
    for (let i = 0; i < n; i++) x[i] += (g * Math.sin(w * i) * Math.exp(-i / (tau * sr)) * TAU * f) / sr;
  }
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp += (R() - 0.5 - lp) * p.tailLp;
    x[i] += lp * p.tail * Math.exp(-i / (p.tailT * sr));
    if (i > n * 0.8) x[i] *= 1 - (i - n * 0.8) / (n * 0.2);
  }
  return x;
}
// soft clipping that leans one way, so even harmonics appear too
export function clipCurve(lean = 0.12) {
  const c = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) {
    const x = (i / 1024 - 1) * 3;
    c[i] = Math.tanh(x + lean * x * x * Math.exp(-x * x * 0.4)) * 0.98;
  }
  return c;
}
// white noise loops without a seam: neighbouring samples have nothing to do with each other
export function noise(n, seed = 5) {
  const R = rng(seed),
    d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = R() * 2 - 1;
  return d;
}
