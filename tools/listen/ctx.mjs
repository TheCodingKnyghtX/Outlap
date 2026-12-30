// A small offline stand-in for the Web Audio nodes the game uses, so sound can be rendered and measured in Node in
// seconds without a browser. Same block size (128) and same formulas as the specification; tools/listen/chrome.mjs
// checks it against the real thing.
const Q = 128;
class Param {
  constructor(c, v) {
    this.c = c;
    this.v = v;
    this.ev = [];
    this.in = [];
    this.buf = new Float32Array(Q);
    this.t = -1;
  }
  get value() {
    return this.v;
  }
  set value(x) {
    this.ev.length = 0;
    this.v = x;
  }
  add(e) {
    let i = this.ev.length;
    while (i && this.ev[i - 1].t > e.t) i--;
    this.ev.splice(i, 0, e);
    return this;
  }
  setValueAtTime(v, t) {
    return this.add({ k: 's', v, t: Math.max(t, this.c.currentTime) });
  }
  linearRampToValueAtTime(v, t) {
    return this.add({ k: 'l', v, t });
  }
  exponentialRampToValueAtTime(v, t) {
    return this.add({ k: 'e', v, t });
  }
  setTargetAtTime(v, t, tau) {
    return this.add({ k: 't', v, t: Math.max(t, this.c.currentTime), tau });
  }
  cancelScheduledValues(t) {
    this.ev = this.ev.filter((e) => e.t < t);
    return this;
  }
  // values for the block starting at time t; steady parameters return quickly
  run(t, sr) {
    if (this.t === t) return this.buf;
    this.t = t;
    const b = this.buf,
      E = this.ev;
    if (!E.length) b.fill(this.v);
    else {
      for (let i = 0; i < Q; i++) {
        const now = t + i / sr;
        while (E.length > 1 && E[1].t <= now) {
          const e = E.shift();
          if (e.k !== 't') this.v = e.v;
          this.from = undefined;
        }
        const e = E[0];
        if (!e) {
          b.fill(this.v, i);
          break;
        }
        if (e.k === 's') {
          if (e.t <= now) {
            this.v = e.v;
            E.shift();
            if (!E.length) {
              b.fill(this.v, i);
              break;
            }
          }
        } else if (e.k === 't') {
          if (e.t <= now) {
            const nx = E[1];
            this.v += (e.v - this.v) * (e.tau > 0 ? 1 - Math.exp(-1 / sr / e.tau) : 1);
            if (!nx && Math.abs(this.v - e.v) < 1e-7 + Math.abs(e.v) * 1e-7) {
              this.v = e.v;
              E.shift();
              b.fill(this.v, i);
              break;
            }
          }
        } else {
          if (this.from === undefined) {
            this.from = this.v;
            this.t0 = this.lastT ?? now;
          }
          const f = Math.min(1, (now - this.t0) / Math.max(1e-9, e.t - this.t0));
          this.v = e.k === 'l' ? this.from + (e.v - this.from) * f : this.from * Math.pow(e.v / this.from, f);
          if (now >= e.t) {
            this.v = e.v;
            E.shift();
            this.from = undefined;
          }
        }
        if (!E.length || E[0].k === 's' || E[0].k === 't') this.lastT = now;
        b[i] = this.v;
      }
    }
    for (const n of this.in) {
      const o = n.pull(t);
      for (let i = 0; i < Q; i++) b[i] += (o[0][i] + (o[1] || o[0])[i]) / 2;
    }
    return b;
  }
}
class Node {
  constructor(c, ch = 1) {
    this.c = c;
    this.in = [];
    this.t = -1;
    this.out = [new Float32Array(Q), new Float32Array(Q)];
    this.ch = ch;
    this.context = c;
  }
  connect(d, o = 0, i = 0) {
    const src = o || this.split ? { pull: (t) => [this.pull(t)[o]] } : this;
    src.of = this;
    if (d instanceof Param) d.in.push(src);
    else d.in.push(Object.assign(Object.create(null), { pull: (t) => src.pull(t), of: this, i }));
    (this.to ||= []).push(d);
    return d;
  }
  disconnect(dest) {
    for (const d of this.to || []) if (!dest || d === dest) d.in = d.in.filter((x) => x.of !== this);
    this.to = dest ? (this.to || []).filter(d => d !== dest) : [];
  }
  // sum of inputs with up-mixing
  mix(t) {
    const m = (this.m ||= [new Float32Array(Q), new Float32Array(Q)]);
    m[0].fill(0);
    m[1].fill(0);
    let st = false;
    for (const s of this.in) {
      const o = s.pull(t);
      if (!o) continue;
      const a = o[0],
        b = o[1] || a;
      if (o[1]) st = true;
      for (let i = 0; i < Q; i++) {
        m[0][i] += a[i];
        m[1][i] += b[i];
      }
    }
    if (this.channelCount === 1 && this.channelCountMode === 'explicit' && st) {
      for (let i = 0; i < Q; i++) m[0][i] = m[1][i] = (m[0][i] + m[1][i]) / 2;
      st = false;
    }
    this.st = st;
    return m;
  }
  pull(t) {
    if (this.t !== t) {
      this.t = t;
      this.res = this.run(t);
    }
    return this.res;
  }
  as(st) {
    return st ? this.out : [this.out[0]];
  }
}
class Dest extends Node {
  run(t) {
    const m = this.mix(t);
    return [m[0], m[1]];
  }
}
class Gain extends Node {
  constructor(c) {
    super(c);
    this.gain = new Param(c, 1);
  }
  run(t) {
    const m = this.mix(t),
      g = this.gain.run(t, this.c.sampleRate);
    for (let k = 0; k < (this.st ? 2 : 1); k++) for (let i = 0; i < Q; i++) this.out[k][i] = m[k][i] * g[i];
    return this.as(this.st);
  }
}
class Source extends Node {
  constructor(c) {
    super(c);
    this.playbackRate = new Param(c, 1);
    this.detune = new Param(c, 0);
    this.loop = false;
    this.pos = 0;
    this.t0 = Infinity;
    this.t1 = Infinity;
    this.c.live.add(this);
  }
  start(t = 0, off = 0) {
    this.t0 = Math.max(t, this.c.currentTime);
    this.pos = off * this.buffer.sampleRate;
  }
  stop(t = 0) {
    this.t1 = Math.max(t, this.c.currentTime);
  }
  run(t) {
    const b = this.buffer,
      sr = this.c.sampleRate,
      st = b && b.numberOfChannels > 1;
    this.out[0].fill(0);
    this.out[1].fill(0);
    if (!b || t + Q / sr <= this.t0 || t >= this.t1 || this.done) return this.as(st);
    const r = (this.playbackRate.run(t, sr)[0] * b.sampleRate) / sr,
      n = b.length;
    for (let i = 0; i < Q; i++) {
      const now = t + i / sr;
      if (now < this.t0 || now >= this.t1) continue;
      if (this.pos >= n) {
        if (!this.loop) {
          this.done = true;
          break;
        }
        this.pos -= n;
      }
      const k = Math.floor(this.pos),
        f = this.pos - k,
        k2 = k + 1 < n ? k + 1 : this.loop ? 0 : k;
      for (let c = 0; c < (st ? 2 : 1); c++) {
        const d = b.d[c];
        this.out[c][i] = d[k] + (d[k2] - d[k]) * f;
      }
      this.pos += r;
    }
    return this.as(st);
  }
}
class Osc extends Node {
  constructor(c) {
    super(c);
    this.frequency = new Param(c, 440);
    this.detune = new Param(c, 0);
    this.type = 'sine';
    this.ph = 0;
    this.t0 = Infinity;
    this.t1 = Infinity;
  }
  start(t = 0) {
    this.t0 = Math.max(t, this.c.currentTime);
  }
  stop(t = 0) {
    this.t1 = t;
  }
  run(t) {
    const f = this.frequency.run(t, this.c.sampleRate),
      sr = this.c.sampleRate,
      o = this.out[0];
    for (let i = 0; i < Q; i++) {
      const now = t + i / sr;
      if (now < this.t0 || now >= this.t1) {
        o[i] = 0;
        continue;
      }
      const p = this.ph,
        dp = f[i] / sr;
      const blep = (x) => (x < dp ? (x / dp) * 2 - (x / dp) ** 2 - 1 : x > 1 - dp ? ((x - 1) / dp) ** 2 + (2 * (x - 1)) / dp + 1 : 0);
      if (this.type === 'sine') o[i] = Math.sin(2 * Math.PI * p);
      else if (this.type === 'triangle') o[i] = p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
      else if (this.type === 'square') o[i] = (p < 0.5 ? 1 : -1) + blep(p) - blep((p + 0.5) % 1);
      else o[i] = 2 * ((p + 0.5) % 1) - 1 - blep((p + 0.5) % 1);
      this.ph = (p + dp) % 1;
    }
    return this.as(false);
  }
}
class Biquad extends Node {
  constructor(c) {
    super(c);
    this.type = 'lowpass';
    this.frequency = new Param(c, 350);
    this.Q = new Param(c, 1);
    this.gain = new Param(c, 0);
    this.detune = new Param(c, 0);
    this.z = new Float64Array(8);
  }
  run(t) {
    const sr = this.c.sampleRate,
      m = this.mix(t),
      f = Math.min(this.frequency.run(t, sr)[0], sr * 0.4999),
      q = this.Q.run(t, sr)[0],
      A = Math.pow(10, this.gain.run(t, sr)[0] / 40),
      w = (2 * Math.PI * f) / sr,
      cs = Math.cos(w),
      sn = Math.sin(w),
      al = sn / (2 * Math.max(1e-4, q)),
      alq = sn / (2 * Math.pow(10, q / 20)),
      as = (sn / 2) * Math.SQRT2,
      sA = 2 * Math.sqrt(A) * as;
    let b0, b1, b2, a0, a1, a2;
    switch (this.type) {
      case 'lowpass':
        b1 = 1 - cs;
        b0 = b2 = b1 / 2;
        a0 = 1 + alq;
        a1 = -2 * cs;
        a2 = 1 - alq;
        break;
      case 'highpass':
        b1 = -(1 + cs);
        b0 = b2 = -b1 / 2;
        a0 = 1 + alq;
        a1 = -2 * cs;
        a2 = 1 - alq;
        break;
      case 'bandpass':
        b0 = al;
        b1 = 0;
        b2 = -al;
        a0 = 1 + al;
        a1 = -2 * cs;
        a2 = 1 - al;
        break;
      case 'peaking':
        b0 = 1 + al * A;
        b1 = a1 = -2 * cs;
        b2 = 1 - al * A;
        a0 = 1 + al / A;
        a2 = 1 - al / A;
        break;
      case 'lowshelf':
        b0 = A * (A + 1 - (A - 1) * cs + sA);
        b1 = 2 * A * (A - 1 - (A + 1) * cs);
        b2 = A * (A + 1 - (A - 1) * cs - sA);
        a0 = A + 1 + (A - 1) * cs + sA;
        a1 = -2 * (A - 1 + (A + 1) * cs);
        a2 = A + 1 + (A - 1) * cs - sA;
        break;
      case 'highshelf':
        b0 = A * (A + 1 + (A - 1) * cs + sA);
        b1 = -2 * A * (A - 1 + (A + 1) * cs);
        b2 = A * (A + 1 + (A - 1) * cs - sA);
        a0 = A + 1 - (A - 1) * cs + sA;
        a1 = 2 * (A - 1 - (A + 1) * cs);
        a2 = A + 1 - (A - 1) * cs - sA;
        break;
      default:
        throw new Error('no filter type ' + this.type);
    }
    const z = this.z,
      ch = this.st || this.was ? 2 : 1;
    if (this.st) this.was = true;
    for (let k = 0; k < ch; k++) {
      const x = m[k],
        o = this.out[k],
        j = k * 4;
      let x1 = z[j],
        x2 = z[j + 1],
        y1 = z[j + 2],
        y2 = z[j + 3];
      for (let i = 0; i < Q; i++) {
        const v = x[i],
          y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
        x2 = x1;
        x1 = v;
        y2 = y1;
        y1 = y;
        o[i] = y;
      }
      z[j] = x1;
      z[j + 1] = x2;
      z[j + 2] = y1;
      z[j + 3] = y2;
    }
    return this.as(ch === 2);
  }
}
class Shaper extends Node {
  constructor(c) {
    super(c);
    this.curve = null;
    this.oversample = 'none';
    this.p = [0, 0];
  }
  run(t) {
    const m = this.mix(t),
      C = this.curve,
      n = C.length - 1,
      f = (x) => {
        const v = Math.min(n, Math.max(0, ((x + 1) / 2) * n)),
          k = Math.min(n - 1, Math.floor(v));
        return C[k] + (C[k + 1] - C[k]) * (v - k);
      };
    for (let k = 0; k < (this.st ? 2 : 1); k++) {
      let p = this.p[k];
      for (let i = 0; i < Q; i++) {
        const x = m[k][i];
        // a plain two-point version of 2x oversampling
        this.out[k][i] = this.oversample === 'none' ? f(x) : (f(x) + f((x + p) / 2)) / 2;
        p = x;
      }
      this.p[k] = p;
    }
    return this.as(this.st);
  }
}
class Delay extends Node {
  constructor(c, max = 1) {
    super(c);
    this.delayTime = new Param(c, 0);
    this.n = Math.ceil(max * c.sampleRate) + Q + 4;
    this.b = [new Float32Array(this.n), new Float32Array(this.n)];
    this.w = 0;
  }
  run(t) {
    const m = this.mix(t),
      sr = this.c.sampleRate,
      d = this.delayTime.run(t, sr),
      n = this.n;
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < Q; i++) {
        const w = (this.w + i) % n;
        this.b[k][w] = m[k][i];
        const p = (w - Math.max(0, d[i]) * sr + n * 2) % n,
          a = Math.floor(p),
          f = p - a;
        this.out[k][i] = this.b[k][a] * (1 - f) + this.b[k][(a + 1) % n] * f;
      }
    this.w = (this.w + Q) % n;
    return this.as(this.st);
  }
}
class Split extends Node {
  constructor(c) {
    super(c);
    this.split = true;
  }
  run(t) {
    const m = this.mix(t);
    if (!this.st) m[1].fill(0);
    return m;
  }
}
class Merge extends Node {
  run(t) {
    this.out[0].fill(0);
    this.out[1].fill(0);
    for (const s of this.in) {
      const o = s.pull(t),
        b = o[1];
      for (let i = 0; i < Q; i++) this.out[s.i][i] += b ? (o[0][i] + b[i]) / 2 : o[0][i];
    }
    return this.out;
  }
}
class Pan extends Node {
  constructor(c) {
    super(c);
    this.pan = new Param(c, 0);
  }
  run(t) {
    const m = this.mix(t),
      p = this.pan.run(t, this.c.sampleRate);
    for (let i = 0; i < Q; i++) {
      const v = Math.max(-1, Math.min(1, p[i]));
      if (!this.st) {
        const x = ((v + 1) / 2) * (Math.PI / 2);
        this.out[0][i] = m[0][i] * Math.cos(x);
        this.out[1][i] = m[0][i] * Math.sin(x);
      } else {
        const x = ((v <= 0 ? v + 1 : v) * Math.PI) / 2,
          L = m[0][i],
          R = m[1][i];
        this.out[0][i] = v <= 0 ? L + R * Math.cos(x) : L * Math.cos(x);
        this.out[1][i] = v <= 0 ? R * Math.sin(x) : R + L * Math.sin(x);
      }
    }
    return this.out;
  }
}
// uniform partitioned convolution, no latency
const N2 = Q * 2;
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let l = 2; l <= n; l <<= 1) {
    const h = l >> 1,
      a = (-2 * Math.PI) / l;
    for (let k = 0; k < h; k++) {
      const c = Math.cos(a * k),
        s = Math.sin(a * k);
      for (let i = k; i < n; i += l) {
        const j = i + h,
          x = re[j] * c - im[j] * s,
          y = re[j] * s + im[j] * c;
        re[j] = re[i] - x;
        im[j] = im[i] - y;
        re[i] += x;
        im[i] += y;
      }
    }
  }
}
class Conv extends Node {
  constructor(c) {
    super(c);
    this.normalize = true;
  }
  set buffer(b) {
    this.b = b;
    let k = 1;
    if (this.normalize) {
      let p = 0;
      for (const d of b.d) for (const v of d) p += v * v;
      p = Math.sqrt(p / (b.d.length * b.length));
      k = (1 / Math.max(p, 0.000125)) * Math.pow(10, -58 / 20) * (this.c.sampleRate > 0 ? 44100 / this.c.sampleRate : 1);
    }
    this.P = Math.ceil(b.length / Q);
    this.H = b.d.map((d) =>
      Array.from({ length: this.P }, (_, p) => {
        const re = new Float64Array(N2),
          im = new Float64Array(N2);
        for (let i = 0; i < Q; i++) re[i] = (d[p * Q + i] || 0) * k;
        fft(re, im);
        return [re, im];
      }),
    );
    this.X = [0, 1].map(() => Array.from({ length: this.P }, () => [new Float64Array(N2), new Float64Array(N2)]));
    this.last = [new Float32Array(Q), new Float32Array(Q)];
    this.k = 0;
  }
  get buffer() {
    return this.b;
  }
  run(t) {
    const m = this.mix(t),
      st = this.st || this.H.length > 1,
      re = (this.re ||= new Float64Array(N2)),
      im = (this.im ||= new Float64Array(N2));
    this.k = (this.k + this.P - 1) % this.P;
    for (let c = 0; c < (st ? 2 : 1); c++) {
      const X = this.X[c][this.k];
      X[0].fill(0);
      X[1].fill(0);
      for (let i = 0; i < Q; i++) {
        X[0][i] = this.last[c][i];
        X[0][i + Q] = m[c][i];
        this.last[c][i] = m[c][i];
      }
      fft(X[0], X[1]);
      re.fill(0);
      im.fill(0);
      const H = this.H[c] || this.H[0];
      for (let p = 0; p < this.P; p++) {
        const [a, b] = this.X[c][(this.k + p) % this.P],
          [g, h] = H[p];
        for (let i = 0; i < N2; i++) {
          re[i] += a[i] * g[i] - b[i] * h[i];
          im[i] += a[i] * h[i] + b[i] * g[i];
        }
      }
      for (let i = 0; i < N2; i++) im[i] = -im[i];
      fft(re, im);
      for (let i = 0; i < Q; i++) this.out[c][i] = re[i + Q] / N2;
    }
    return this.as(st);
  }
}
class Comp extends Node {
  constructor(c) {
    super(c);
    this.threshold = new Param(c, -24);
    this.knee = new Param(c, 30);
    this.ratio = new Param(c, 12);
    this.attack = new Param(c, 0.003);
    this.release = new Param(c, 0.25);
    this.reduction = 0;
    this.g = 1;
    this.d = [new Float32Array(1024), new Float32Array(1024)];
    this.w = 0;
  }
  curve(x) {
    // input level in dB to output level in dB, soft knee, as in the specification
    const T = this.threshold.v,
      K = this.knee.v,
      R = this.ratio.v;
    if (x < T) return x;
    if (x > T + K) return T + K / 2 + K / (2 * R) + (x - T - K) / R;
    const u = x - T;
    return x + ((1 / R - 1) * u * u) / (2 * Math.max(K, 1e-6));
  }
  run(t) {
    const m = this.mix(t),
      sr = this.c.sampleRate,
      la = Math.round(0.006 * sr),
      mk = Math.pow(10, (-this.curve(0) * 0.6) / 20),
      at = 1 - Math.exp(-1 / (sr * Math.max(1e-4, this.attack.v))),
      rl = 1 - Math.exp(-1 / (sr * this.release.v));
    for (let i = 0; i < Q; i++) {
      const a = Math.max(Math.abs(m[0][i]), Math.abs(m[1][i])),
        db = 20 * Math.log10(a + 1e-9),
        want = Math.pow(10, (this.curve(db) - db) / 20);
      this.g += (want - this.g) * (want < this.g ? at : rl);
      for (let k = 0; k < 2; k++) {
        this.d[k][this.w] = m[k][i];
        this.out[k][i] = this.d[k][(this.w - la + 1024) & 1023] * this.g * mk;
      }
      this.w = (this.w + 1) & 1023;
    }
    this.reduction = 20 * Math.log10(this.g);
    return this.out;
  }
}
export class OfflineCtx {
  constructor(sr = 48000) {
    this.sampleRate = sr;
    this.currentTime = 0;
    this.state = 'running';
    this.live = new Set();
    this.destination = new Dest(this);
    this.listener = {};
  }
  createBuffer(ch, n, sr) {
    const d = Array.from({ length: ch }, () => new Float32Array(n));
    return {
      d,
      length: n,
      sampleRate: sr,
      duration: n / sr,
      numberOfChannels: ch,
      getChannelData: (k) => d[k],
      copyToChannel: (x, k) => d[k].set(x),
    };
  }
  createGain() {
    return new Gain(this);
  }
  createBufferSource() {
    return new Source(this);
  }
  createOscillator() {
    return new Osc(this);
  }
  createBiquadFilter() {
    return new Biquad(this);
  }
  createWaveShaper() {
    return new Shaper(this);
  }
  createDelay(m) {
    return new Delay(this, m);
  }
  createChannelSplitter() {
    return new Split(this);
  }
  createChannelMerger() {
    return new Merge(this);
  }
  createStereoPanner() {
    return new Pan(this);
  }
  createConvolver() {
    return new Conv(this);
  }
  createDynamicsCompressor() {
    return new Comp(this);
  }
  resume() {}
  // render `sec` seconds; frame(i) is called at 60 Hz like the game loop. tap: extra nodes to record
  render(sec, frame, fps = 60, taps = []) {
    const n = Math.ceil((sec * this.sampleRate) / Q),
      L = new Float32Array(n * Q),
      R = new Float32Array(n * Q),
      X = taps.map(() => [new Float32Array(n * Q), new Float32Array(n * Q)]);
    let k = 0;
    for (let b = 0; b < n; b++) {
      const t = (b * Q) / this.sampleRate;
      this.currentTime = t;
      while (k <= t * fps + 1e-6) frame(k++, t);
      const o = this.destination.pull(t);
      L.set(o[0], b * Q);
      R.set(o[1], b * Q);
      taps.forEach((x, j) => {
        const p = x.pull(t);
        X[j][0].set(p[0], b * Q);
        X[j][1].set(p[1] || p[0], b * Q);
      });
    }
    return { L, R, taps: X };
  }
}
