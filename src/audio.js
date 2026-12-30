// All sound is synthesised. Engines live in audio/engine.js (pulses through pipes), numbers per car in audio/voices.js,
// what each camera hears in audio/views.js. This file holds the mixer and everything that is shaped noise.
import { Engine, steer } from './audio/engine.js';
import { Pops } from './audio/pops.js';
import { viewOf } from './audio/views.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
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
    // the car: exhaust through what lies between it and the ears, intake, machinery; then distance
    const gain = (to, v = 0) => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    this.car = gain(this.master, 1);
    this.boom = c.createBiquadFilter();
    this.boom.type = 'peaking';
    this.boom.frequency.value = 92;
    this.boom.Q.value = 1.1;
    this.boom.connect(this.car);
    this.dull = c.createBiquadFilter();
    this.dull.type = 'lowpass';
    this.dull.frequency.value = 9000;
    this.dull.Q.value = 0.4;
    this.dull.connect(this.boom);
    this.ex = gain(this.dull, 1);
    this.in = gain(this.boom, 1);
    this.mech = gain(this.boom, 1);
    this.whine.g.disconnect();
    this.whine.g.connect(wf);
    wf.disconnect();
    wf.connect(this.mech);
  }
  loadEngine(spec, level = this.level) {
    if (!this.ctx || (this.loaded === spec.id && this.level === level)) return;
    this.loaded = spec.id;
    this.level = level;
    this.eng?.stop();
    this.eng = new Engine(this.ctx, spec, level ?? 2, this);
    this.pops = new Pops(this.eng, this.ex);
  }
  set(p, v, t = 0.03) {
    steer(this.ctx, p, v, t);
  }
  // o: { active, view, eye (camera position), w (weather), gun, crowd, rate (speed of a replay) }
  update(car, o) {
    if (!this.ctx || !this.eng) return;
    const c = this.ctx,
      A = o.active,
      set = (p, v, t) => steer(c, p, v, t);
    set(this.master.gain, A ? this.vol : 0, 0.06);
    if (!A) return;
    const S = car.spec,
      E = S.engine,
      dt = clamp(c.currentTime - (this.at ?? 0), 0.001, 0.1),
      name = o.view || (o.inside ? 'cockpit' : 'chase'),
      H = viewOf(name, E.type),
      rpm = car.rpm,
      thr = clamp(car.thrEff, 0, 1),
      share = rpm / E.limit;
    this.at = c.currentTime;
    // a camera beside the track: further is softer and duller, and the pitch falls as the car goes by
    let near = 1,
      pitch = o.rate ?? 1,
      lp = H.lp;
    if (name === 'tv' && o.eye) {
      const dx = car.pos[0] - o.eye.x,
        dy = car.pos[1] - o.eye.y,
        dz = car.pos[2] - o.eye.z,
        d = Math.hypot(dx, dy, dz),
        away = (dx * car.vel[0] + dy * car.vel[1] + dz * car.vel[2]) / Math.max(1, d);
      pitch *= 343 / (343 + clamp(away, -110, 110));
      near = 1 / (1 + d / 26);
      // seen from behind you hear the pipes, from the front they are in the car's own shadow
      const tail = clamp(0.5 + (0.5 * away) / Math.max(5, car.speed), 0, 1);
      near *= 0.75 + 0.55 * tail;
      lp = clamp(16000 / (1 + d / 70), 1800, 16000) * (0.6 + 0.4 * tail);
    }
    set(this.car.gain, near * (name === 'tv' ? 1.7 : 1), 0.05);
    set(this.dull.frequency, lp, 0.05);
    set(this.boom.gain, H.boom, 0.08);
    set(this.ex.gain, H.ex, 0.06);
    set(this.in.gain, H.in, 0.06);
    set(this.mech.gain, H.mech, 0.06);
    const e = this.es || (this.es = {});
    e.rpm = rpm;
    e.load = thr;
    e.plate = thr;
    e.pitch = pitch;
    e.alive = car.engineOn ? 1 : clamp(rpm / E.idle - 0.25, 0, 0.5);
    // hold the stutter a little longer than the cut itself, or it would depend on the frame rate
    this.limH = car.limiterT > 0 ? 0.09 : (this.limH || 0) - dt;
    e.limit = this.limH > 0 && thr > 0.2;
    e.slip = car.tcOn && thr > 0.05;
    e.sick = clamp((0.75 - (car.engHealth ?? 1)) * 1.6, 0, 0.7);
    // slow motion: everything takes longer and sinks
    e.slow = this.pops.slow = o.rate ?? 1;
    this.eng.update(e);
    if (!car.replay) this.pops.update(car.engineOn ? thr : 0, share, (car.engHeat ?? 90) > 60, dt, this.onPop);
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
      f0 = (820 + 260 * clamp(v / 50, 0, 1) - lock * 110) * (o.rate ?? 1);
    set(this.sq1.b.frequency, f0 + Math.sin(c.currentTime * 31) * 18, 0.02);
    set(this.sq2.b.frequency, f0 * 1.63, 0.02);
    set(this.sq1.g.gain, sq * 1.5 * H.tyre, 0.03);
    set(this.sq2.g.gain, sq * sq * 0.8 * H.tyre, 0.03);
    set(this.sqO.o.frequency, f0 * 0.985, 0.02);
    set(this.sqO.g.gain, sq * sq * 0.055, 0.03);
    set(this.scrub.g.gain, clamp(slip * 0.2, 0, 0.5) * (1 + wet), 0.05);
    set(this.wind.g.gain, clamp((v * v) / 7000, 0, 0.9) * 0.5 * H.air, 0.1);
    set(this.wind.b.frequency, 300 + v * 14, 0.1);
    set(this.road.g.gain, clamp(v / 60, 0, 1) * 0.42 * H.tyre * (tar ? 1 : 0.2), 0.08);
    set(this.kerb.g.gain, kb ? (clamp(v / 30, 0, 1) * 0.26 * Math.min(2, kb)) / 2 + 0.05 : 0, 0.012);
    set(this.kerb.o.frequency, clamp(v * 1.34, 12, 130) * (o.rate ?? 1), 0.02);
    set(this.dirt.g.gain, clamp(((dirt / 4) * v) / 18, 0, 1) * 0.62 * H.tyre, 0.04);
    set(this.rainN.g.gain, o.w.rain * (name === 'cockpit' ? 0.12 : 0.17), 0.3);
    set(this.hiss.g.gain, wet * clamp(v / 45, 0, 1) * 0.3, 0.08);
    set(this.scr.g.gain, clamp(car.scrape / 22, 0, 1) * 0.32 * H.tyre, 0.02);
    set(this.scr.b.frequency, 1500 + v * 26, 0.05);
    const wh = S.gearbox === 'paddle' ? 1 : 0.18;
    set(this.whine.o.frequency, clamp(Math.abs(W[2].om) * (S.id === 'formula' ? 5.2 : 6.4) + 30, 30, 6000), 0.03);
    set(this.whine.g.gain, clamp(v / 40, 0, 1) * (0.02 + 0.05 * thr) * wh, 0.05);
    set(this.gun.g.gain, o.gun ? 0.1 : 0, 0.01);
    set(this.gun.o.frequency, 190 + Math.sin(c.currentTime * 40) * 40, 0.01);
    set(this.crowd.g.gain, o.crowd || 0, 0.4);
  }
  // a replay plays the pops that were recorded
  pop(strength = 0.6, pipe = 0) {
    this.pops?.play(strength, pipe);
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
  // e: { up, from, to, dur, kind }. The ignition cut is placed to the sample, not to the picture
  shift(e) {
    if (!this.ctx || !this.eng) return;
    const t = this.ctx.currentTime,
      rate = this.es?.pitch || 1;
    if (e.up && e.to > 0 && e.kind === 'dog') this.eng.hole(t, e.dur / rate, 0.02);
    if (e.up && e.to > 0 && e.kind === 'seamless') this.eng.hole(t, e.dur / rate, 0.4);
    const lever = e.kind === 'synchro';
    this.burst(lever ? 0.05 : 0.035, lever ? 900 : 1500, lever ? 0.16 : 0.2, 'bandpass', 1.4);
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
