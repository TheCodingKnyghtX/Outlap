// All sound is synthesised: engine loops are rendered once per car, the rest is shaped noise.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ENG = {
  v8: {
    cyl: 8,
    amp: [1, 0.86, 1.05, 0.9, 0.78, 1.08, 0.92, 0.82],
    bank: [0, 1, 0, 0, 1, 0, 1, 1],
    jit: 0.02,
    form: [
      [95, 3, 1.1],
      [190, 3.2, 1.0],
      [360, 3, 0.8],
      [820, 2.4, 0.72],
      [1700, 2, 0.5],
      [3300, 1.6, 0.3],
    ],
    drive: 2.0,
    width: 0.26,
    noise: 0.35,
  },
  v10: {
    cyl: 10,
    amp: [1, 0.95, 1.03, 0.97, 1.02, 0.96, 1.01, 0.94, 1.04, 0.98],
    bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    jit: 0.006,
    form: [
      [320, 2, 0.5],
      [760, 3, 0.9],
      [1500, 3, 1.0],
      [2700, 2.6, 0.7],
      [4600, 2.2, 0.4],
      [7200, 2, 0.2],
    ],
    drive: 2.6,
    width: 0.34,
    noise: 0.28,
  },
  i6: {
    cyl: 6,
    amp: [1, 0.93, 1.05, 0.9, 1.02, 0.95],
    bank: [0, 0, 0, 0, 0, 0],
    jit: 0.012,
    form: [
      [140, 3, 0.9],
      [290, 3, 1.1],
      [610, 3, 0.85],
      [1250, 2.6, 0.7],
      [2500, 2, 0.46],
      [4300, 1.6, 0.24],
    ],
    drive: 2.2,
    width: 0.3,
    noise: 0.25,
  },
};
function engineLoop(ctx, e, rpm, load) {
  const sr = ctx.sampleRate,
    cyc = 120 / rpm,
    C = Math.max(6, Math.round(0.85 / cyc)),
    n = Math.round(C * cyc * sr),
    x = new Float32Array(n),
    iv = cyc / e.cyl,
    A = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < C; c++)
    for (let k = 0; k < e.cyl; k++) {
      const t0 = (c * e.cyl + k) * iv + (Math.random() - 0.5) * iv * e.jit * 2 + Math.sin(k * 2.4) * iv * e.jit,
        amp = e.amp[k] * (load ? 1 : 0.42) * (0.94 + Math.random() * 0.12),
        T1 = iv * e.width * (load ? 1 : 0.7),
        T2 = T1 * 0.22,
        i0 = Math.round(t0 * sr),
        len = Math.min(n, Math.round(T1 * 6 * sr)),
        B = A[e.bank[k]];
      for (let i = 0; i < len; i++) {
        const t = i / sr,
          v = (Math.exp(-t / T1) - Math.exp(-t / T2)) * amp;
        B[(((i0 + i) % n) + n) % n] += v + (Math.random() - 0.5) * e.noise * v * (load ? 1.3 : 0.5);
      }
    }
  const res = (S, f, q, g) => {
    const w = (2 * Math.PI * Math.min(f, sr * 0.44)) / sr,
      al = Math.sin(w) / 2 / q,
      a0 = 1 + al,
      b0 = al / a0,
      a1 = (-2 * Math.cos(w)) / a0,
      a2 = (1 - al) / a0;
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let p = 0; p < 2; p++)
      for (let i = 0; i < n; i++) {
        const v = S[i],
          y = b0 * v - b0 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = v;
        y2 = y1;
        y1 = y;
        if (p) x[i] += y * g;
      }
  };
  for (let b = 0; b < 2; b++) {
    let m = 0;
    for (let i = 0; i < n; i++) m += A[b][i];
    m /= n;
    for (let i = 0; i < n; i++) {
      A[b][i] -= m;
      x[i] += A[b][i] * 0.5;
    }
    for (const [f, q, g] of e.form) res(A[b], f * (b ? 1.07 : 1), q, g * 2.2 * (load ? 1 : f > 1000 ? 0.35 : 0.9));
  }
  let pk = 0;
  for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(x[i]));
  const g = (e.drive * (load ? 1 : 0.6)) / pk;
  for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * g) * (load ? 0.8 : 0.5);
  const buf = ctx.createBuffer(1, n, sr);
  buf.copyToChannel(x, 0);
  buf.rpm = 120 / (n / sr / C);
  return buf;
}
export class Sound {
  constructor() {
    this.ctx = null;
    this.vol = 0.7;
  }
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp);
    comp.connect(c.destination);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 2000; i++) d[d.length - 1 - i] = d[d.length - 1 - i] * (i / 2000) + d[2000 - i] * (1 - i / 2000);
    this.nb = nb;
    const noise = (type, f, q) => {
      const s = c.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      s.playbackRate.value = 0.9 + Math.random() * 0.2;
      const b = c.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(b);
      b.connect(g);
      g.connect(this.master);
      s.start(0, Math.random());
      return { s, b, g };
    };
    this.wind = noise('lowpass', 500, 0.3);
    this.road = noise('lowpass', 160, 0.6);
    this.sq1 = noise('bandpass', 1050, 7);
    this.sq2 = noise('bandpass', 1700, 9);
    this.scrub = noise('bandpass', 420, 1.2);
    this.dirt = noise('bandpass', 700, 0.7);
    this.rainN = noise('highpass', 2600, 0.4);
    this.hiss = noise('bandpass', 3600, 0.6);
    this.scr = noise('bandpass', 2300, 3);
    this.crowd = noise('bandpass', 620, 0.5);
    const osc = (type, f) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.value = 0;
      o.connect(g);
      g.connect(this.master);
      o.start();
      return { o, g };
    };
    this.kerb = osc('triangle', 60);
    this.whine = osc('sawtooth', 300);
    const wf = c.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 1500;
    wf.Q.value = 1.2;
    this.whine.g.disconnect();
    this.whine.g.connect(wf);
    wf.connect(this.master);
    this.gun = osc('sawtooth', 210);
    this.sqO = osc('triangle', 940);
    this.engF = c.createBiquadFilter();
    this.engF.type = 'lowpass';
    this.engF.frequency.value = 9000;
    this.engG = c.createGain();
    this.engG.gain.value = 0;
    this.engF.connect(this.engG);
    this.engG.connect(this.master);
  }
  loadEngine(spec) {
    if (!this.ctx || this.loaded === spec.id) return;
    this.loaded = spec.id;
    for (const l of this.layers || []) {
      l.on.stop();
      l.off.stop();
      l.gn.disconnect();
      l.gf.disconnect();
    }
    const c = this.ctx,
      E = spec.engine,
      e = ENG[E.type],
      N = 7,
      lo = E.idle,
      hi = E.limit;
    this.layers = [];
    for (let i = 0; i < N; i++) {
      const rpm = lo * Math.pow(hi / lo, i / (N - 1)),
        mk = (ld) => {
          const s = c.createBufferSource();
          s.buffer = engineLoop(c, e, rpm, ld);
          s.loop = true;
          const g = c.createGain();
          g.gain.value = 0;
          s.connect(g);
          g.connect(this.engF);
          s.start();
          return [s, g];
        };
      const [on, gn] = mk(1),
        [off, gf] = mk(0);
      this.layers.push({ rpm: on.buffer.rpm, rf: off.buffer.rpm, on, off, gn, gf });
    }
  }
  set(p, v, t = 0.03) {
    if (Number.isFinite(v)) p.setTargetAtTime(v, this.ctx.currentTime, t);
  }
  update(car, o) {
    // o: {inside, w, active, pitGun}
    if (!this.ctx || !this.layers) return;
    const c = this.ctx,
      A = o.active,
      set = (p, v, t) => this.set(p, v, t);
    set(this.master.gain, A ? this.vol : 0, 0.06);
    if (!A) return;
    const S = car.spec,
      rpm = clamp(car.rpm, S.engine.idle * 0.55, S.engine.limit * 1.06),
      n = this.layers.length,
      u = clamp((Math.log(rpm / this.layers[0].rpm) / Math.log(this.layers[n - 1].rpm / this.layers[0].rpm)) * (n - 1), 0, n - 1);
    const thr = clamp(car.thrEff * (car.limiterT > 0 ? 0.15 : 1), 0, 1),
      alive = car.engineOn ? 1 : clamp(rpm / 900 - 0.6, 0, 0.6);
    this.layers.forEach((l, i) => {
      const d = Math.abs(u - i),
        g = d < 1 ? Math.cos((d * Math.PI) / 2) : 0;
      set(l.gn.gain, g * Math.pow(thr, 0.6) * 0.9, 0.02);
      set(l.gf.gain, g * (1 - thr * 0.8) * 0.75, 0.03);
      if (g > 0) {
        set(l.on.playbackRate, rpm / l.rpm, 0.012);
        set(l.off.playbackRate, rpm / l.rf, 0.012);
      }
    });
    set(this.engG.gain, alive * (o.inside ? 0.62 : 0.5) * (0.55 + (0.45 * rpm) / S.engine.red), 0.05);
    set(this.engF.frequency, (o.inside ? 2600 : 5200) + thr * (o.inside ? 3600 : 7600), 0.05);
    const v = car.speed,
      W = car.wheels;
    let slip = 0,
      lock = 0,
      kb = 0,
      dirt = 0,
      film = 0,
      tar = 0;
    for (const w of W) {
      if (!w.contact) continue;
      const hard = w.surf <= 2 || w.surf === 5;
      if (hard) {
        tar++;
        const e = clamp((w.rho - 0.82) / 0.9, 0, 1) * clamp(w.Fz / 4000, 0, 1.4) * clamp(w.slideV / 2.2, 0, 1);
        slip += e;
        if (w.om * w.r0 < v * 0.4 && v > 5) lock += e;
      }
      if (w.surf === 1) kb++;
      if (w.surf === 3 || w.surf === 4) dirt++;
      film = Math.max(film, w.film);
    }
    const wet = clamp(film * 4, 0, 1),
      sq = clamp(slip * 0.34, 0, 1) * (1 - wet * 0.85),
      f0 = 820 + 260 * clamp(v / 50, 0, 1) - lock * 110;
    set(this.sq1.b.frequency, f0 + Math.sin(c.currentTime * 31) * 18, 0.02);
    set(this.sq2.b.frequency, f0 * 1.63, 0.02);
    set(this.sq1.g.gain, sq * 1.5, 0.03);
    set(this.sq2.g.gain, sq * sq * 0.8, 0.03);
    set(this.sqO.o.frequency, f0 * 0.985, 0.02);
    set(this.sqO.g.gain, sq * sq * 0.055, 0.03);
    set(this.scrub.g.gain, clamp(slip * 0.2, 0, 0.5) * (1 + wet), 0.05);
    set(this.wind.g.gain, clamp((v * v) / 7000, 0, 0.9) * (S.dims.open ? 0.6 : o.inside ? 0.26 : 0.34), 0.1);
    set(this.wind.b.frequency, 300 + v * 14, 0.1);
    set(this.road.g.gain, clamp(v / 60, 0, 1) * 0.42 * (tar ? 1 : 0.2), 0.08);
    set(this.kerb.g.gain, kb ? (clamp(v / 30, 0, 1) * 0.26 * Math.min(2, kb)) / 2 + 0.05 : 0, 0.012);
    set(this.kerb.o.frequency, clamp(v * 1.34, 12, 130), 0.02);
    set(this.dirt.g.gain, clamp(((dirt / 4) * v) / 18, 0, 1) * 0.75, 0.04);
    set(this.rainN.g.gain, o.w.rain * (o.inside ? 0.12 : 0.17), 0.3);
    set(this.hiss.g.gain, wet * clamp(v / 45, 0, 1) * 0.3, 0.08);
    set(this.scr.g.gain, clamp(car.scrape / 22, 0, 1) * 0.55, 0.02);
    set(this.scr.b.frequency, 1500 + v * 26, 0.05);
    const wh = S.gearbox === 'paddle' ? 1 : 0.18;
    set(this.whine.o.frequency, clamp(Math.abs(W[2].om) * (S.id === 'formula' ? 5.2 : 6.4) + 30, 30, 6000), 0.03);
    set(this.whine.g.gain, clamp(v / 40, 0, 1) * (0.012 + 0.03 * thr) * wh * (o.inside ? 1.6 : 0.6), 0.05);
    set(this.gun.g.gain, o.gun ? 0.1 : 0, 0.01);
    set(this.gun.o.frequency, 190 + Math.sin(c.currentTime * 40) * 40, 0.01);
    set(this.crowd.g.gain, o.crowd || 0, 0.4);
    if (thr < 0.05 && this.pt > 0.6 && rpm > S.engine.red * 0.62 && Math.random() < 0.8) this.pops = 3 + Math.floor(Math.random() * 4);
    this.pt = thr;
    if (this.pops > 0 && Math.random() < 0.25) {
      this.pops--;
      this.burst(0.05, 180 + Math.random() * 200, 0.32 * (S.id === 'club' ? 0.6 : 1), 'lowpass');
      this.onPop?.();
    }
  }
  burst(len, f, g, type = 'bandpass', q = 0.8, when = 0) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      s = c.createBufferSource();
    s.buffer = this.nb;
    const b = c.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    const a = c.createGain();
    a.gain.setValueAtTime(g, t);
    a.gain.exponentialRampToValueAtTime(0.0006, t + len);
    s.connect(b);
    b.connect(a);
    a.connect(this.master);
    s.start(t, Math.random());
    s.stop(t + len + 0.02);
  }
  tone(f, len, g = 0.12, type = 'triangle', when = 0) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + when,
      o = c.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const a = c.createGain();
    a.gain.setValueAtTime(0, t);
    a.gain.linearRampToValueAtTime(g, t + 0.008);
    a.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(a);
    a.connect(this.master);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  grind(e) {
    this.burst(0.18, 2100, 0.18 * (e.k || 1), 'bandpass', 5);
  }
  shift(e) {
    const manual = e.kind === 'synchro';
    this.burst(manual ? 0.05 : 0.035, manual ? 900 : 1500, manual ? 0.16 : 0.2, 'bandpass', 1.4);
    this.burst(0.07, 140, 0.3, 'lowpass');
  }
  impact(g) {
    const k = clamp(g / 22, 0.05, 1);
    this.burst(0.12 + 0.35 * k, 220 + 300 * k, 0.5 + 0.7 * k, 'lowpass');
    this.burst(0.25 + 0.5 * k, 1900, 0.45 * k, 'bandpass', 1.2);
    for (let i = 0; i < 4; i++)
      this.tone(420 + Math.random() * 1500, 0.12 + Math.random() * 0.3 * k, 0.05 * k, 'square', Math.random() * 0.05);
    if (k > 0.4)
      for (let i = 0; i < 7; i++) this.burst(0.06, 2500 + Math.random() * 3000, 0.16 * k, 'bandpass', 3, 0.1 + Math.random() * 0.7);
  }
  thunder(d) {
    this.burst(2.6, 110, 0.9, 'lowpass', 0.5, d);
    this.burst(1.2, 260, 0.4, 'lowpass', 0.5, d + 0.05);
  }
}
