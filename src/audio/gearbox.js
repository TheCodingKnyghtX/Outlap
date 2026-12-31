// The gearbox: a whine for every gear, worked out from its real teeth, and what a gear change sounds like in each kind of box.
import { rng } from './synth.js';
import { hit, chatter, rub, toBuffer } from './strikes.js';
import { steer } from './engine.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  TAU = Math.PI * 2,
  TURN = 4096; // samples in one turn of a gear
// whine: [tooth note and its overtones], gain, axle: level of the final drive, err: how uneven the teeth are (rough sidebands),
//        body: [Hz, dB] the casing rings along
// The hits: see hit() in strikes.js
const BOX = {
  // race box with straight-cut gears and dog rings: loud all the time, hard metal at every change
  dog: {
    teeth: [1, 0.42, 0.2, 0.08],
    gain: 0.046,
    axle: 0.012,
    err: 0.35,
    body: [2300, 5],
    air: [0.055, 5200, 3600, 1.2, 0.1],
    clack: {
      len: 0.09,
      modes: [
        [1410, 0.013, 0.7],
        [2320, 0.011, 0.9],
        [3640, 0.007, 0.7],
        [5900, 0.003, 0.35],
      ],
      thump: [128, 0.022, 1.1],
      noise: [0.9, 0.0025, 0.9],
      again: 0.011,
    },
    level: 0.54,
  },
  // light seamless box: thin and high, a dry tick and a push in the back
  seamless: {
    teeth: [1, 0.35, 0.12],
    gain: 0.03,
    axle: 0.007,
    err: 0.2,
    body: [3400, 6],
    tick: {
      len: 0.03,
      modes: [
        [2900, 0.003, 0.6],
        [4450, 0.0026, 0.9],
        [6900, 0.0018, 0.6],
      ],
      noise: [0.8, 0.0012, 1],
    },
    thump: { len: 0.10, modes: [[310, 0.007, 0.12]], thump: [74, 0.021, 1], soft: 0.003 },
    level: 0.42,
  },
  // road box with a lever: helical gears, nearly silent, and a string of small mechanical sounds
  synchro: {
    teeth: [1, 0.12],
    gain: 0.013,
    axle: 0.026,
    err: 0.5,
    body: [900, 4],
    clutch: { len: 0.07, modes: [[420, 0.008, 0.25]], thump: [88, 0.016, 1], soft: 0.004, noise: [0.3, 0.006, 0.2] },
    out: {
      len: 0.05,
      modes: [
        [980, 0.006, 0.7],
        [1890, 0.004, 0.6],
      ],
      thump: [190, 0.009, 0.6],
      noise: [0.5, 0.002, 0.7],
    },
    gate: {
      len: 0.05,
      modes: [
        [720, 0.007, 0.8],
        [1420, 0.005, 0.45],
      ],
      thump: [240, 0.008, 0.4],
      soft: 0.0006,
    },
    in: {
      len: 0.11,
      modes: [
        [610, 0.011, 0.6],
        [1180, 0.008, 0.55],
        [2250, 0.004, 0.3],
      ],
      thump: [112, 0.026, 1.1],
      noise: [0.5, 0.003, 0.6],
      again: 0.014,
    },
    level: 0.5,
  },
};
// one turn of a gear: every tooth a push, slightly uneven, which puts the true side notes round the whine
function wheel(ctx, n, tone, err, seed) {
  const R = rng(seed),
    x = new Float32Array(TURN),
    a = [1, 2, 3, 5].map((k) => [k, (err * (0.4 + 0.6 * R())) / k, TAU * R()]);
  for (let i = 0; i < TURN; i++) {
    const p = (TAU * i) / TURN;
    let w = 0,
      v = 0;
    for (const [k, g, o] of a) w += g * Math.sin(k * p + o);
    for (let h = 0; h < tone.length; h++) v += tone[h] * Math.cos((h + 1) * (n * p + w) + h);
    x[i] = v * (1 + w * 0.5) * 0.6;
  }
  return toBuffer(ctx, [x]);
}
export class Box {
  constructor(ctx, spec, out) {
    const kind = spec.box.kind,
      B = BOX[kind],
      sr = ctx.sampleRate,
      buf = (x) => toBuffer(ctx, [x]),
      three = (h, s) => [0, 1, 2].map((k) => buf(hit(sr, h, s + k)));
    Object.assign(this, { ctx, spec, B, kind, out });
    // reverse is straight-cut in every one of them
    this.gears = spec.teeth.map(([a], i) => wheel(ctx, a, B.teeth, B.err, 40 + i));
    this.back = wheel(ctx, 14, BOX.dog.teeth, 0.5, 60);
    this.axleB = wheel(ctx, spec.finalTeeth[0], kind === 'synchro' ? [1, 0.3] : [1, 0.4, 0.2], 0.4, 61);
    this.s = {};
    for (const k of ['clack', 'tick', 'thump', 'clutch', 'out', 'gate', 'in']) if (B[k]) this.s[k] = three(B[k], 70);
    if (B.air) this.s.air = [buf(rub(sr, ...B.air.slice(0, 4), 5))];
    if (kind === 'synchro') this.s.rub = [0, 1, 2].map((k) => buf(rub(sr, 0.12, 1500, 620, 3, 9 + k, 0.35)));
    const metal = B.clack || B.tick || B.in;
    this.s.crunch = [0, 1].map((k) => buf(chatter(sr, { ...metal, thump: null, again: 0, len: 0.03 }, 0.24, 95, 60, 17 + k)));
    // whine: casing resonance, then level
    this.body = ctx.createBiquadFilter();
    this.body.type = 'peaking';
    this.body.frequency.value = B.body[0];
    this.body.gain.value = B.body[1];
    this.body.Q.value = 0.9;
    this.soft = ctx.createBiquadFilter();
    this.soft.type = 'lowpass';
    this.soft.Q.value = 0.3;
    this.soft.frequency.value = 4000;
    this.body.connect(this.soft);
    this.soft.connect(out.mech);
    this.axle = this.voice(this.axleB);
    this.on = null;
    this.g = 0;
    this.k = 0;
  }
  voice(b, rate = 1) {
    const c = this.ctx,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
    s.loop = true;
    s.playbackRate.value = rate;
    g.gain.value = 0;
    s.connect(g);
    g.connect(this.body);
    s.start();
    s.onended = () => g.disconnect();
    return { s, g: g.gain };
  }
  fade(v) {
    if (!v) return;
    v.g.setTargetAtTime(0, this.ctx.currentTime, 0.012);
    v.s.stop(this.ctx.currentTime + 0.1);
  }
  // om: speed of the driven wheels, load 0..1, pitch as for the engine
  update(car, load, pitch) {
    const c = this.ctx,
      S = this.spec,
      om = Math.abs(car.wheels[2].om + car.wheels[3].om) / 2,
      final = S.finalTeeth[1] / S.finalTeeth[0],
      shaft = (om * final * (car.finalD ? car.finalD / S.final : 1)) / TAU, // turns per second behind the gears
      g = car.gear;
    const per = TURN / c.sampleRate,
      free = g === 0 || car.shiftT > 0, // no torque through the teeth
      drive = free ? 0.12 : 0.22 + 0.78 * Math.pow(load, 0.7),
      k = g || this.g,
      turn = shaft * (k > 0 ? S.gears[k - 1] : -S.rev),
      speed = Math.max(0.01, turn * per * pitch);
    if (g !== this.g && g !== 0) {
      this.fade(this.on);
      this.on = this.voice(g > 0 ? this.gears[g - 1] : this.back, speed);
      this.g = g;
    }
    if (this.on) {
      this.on.s.playbackRate.setTargetAtTime(speed, c.currentTime, 0.012);
      const fast = clamp(turn / ((S.engine.limit / 60 / (S.drop || 1)) * 0.9), 0, 1.1),
        plain = this.g < 0 ? (this.kind === 'synchro' ? 9 : 1.4) : 1;
      steer(c, this.on.g, this.B.gain * plain * drive * Math.pow(fast, 0.8), free ? 0.006 : 0.025);
    }
    this.axle.s.playbackRate.setTargetAtTime(Math.max(0.01, shaft * per * pitch), c.currentTime, 0.02);
    // the crown wheel sings most when the car drives the engine
    steer(c, this.axle.g, this.B.axle * clamp(shaft / 45, 0, 1) * (load > 0.12 ? 0.45 : 1), 0.06);
    steer(c, this.soft.frequency, 3200 + 7000 * load, 0.04);
  }
  play(name, t, gain = 1, rate = 1) {
    const L = this.s[name];
    if (!L) return;
    const c = this.ctx,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = L[this.k++ % L.length];
    s.playbackRate.value = rate * (0.98 + 0.04 * Math.random());
    g.gain.value = gain * this.B.level;
    s.connect(g);
    g.connect(this.out.hits);
    s.onended = () => g.disconnect();
    s.start(t);
  }
  // e: { up, from, to, dur, held }. Everything is laid out in time at once, so it stays in step with the change itself
  shift(e, rate = 1) {
    const t = this.ctx.currentTime,
      d = e.dur / rate,
      at = (u) => t + d * u;
    this.nag = 0;
    if (this.kind === 'dog') {
      if (e.to === 0) return this.play('clack', t, 0.5, 1.1);
      // A short pneumatic lead before the dogs seat. Keep the initial tick
      // and load transfer much closer together on the seamless box.
      this.play('air', t, 0.085);
      this.play('clack', at(e.up ? 0.83 : 0.8), e.up ? 1 : 0.8, e.up ? 1 : 0.93);
    } else if (this.kind === 'seamless') {
      this.play('tick', t, e.up ? 1 : 0.85);
      if (e.to === 0) return;
      if (e.up) this.play('thump', t + 0.007, 0.9);
      else {
        this.play('tick', at(0.9), 0.7, 0.86);
        this.play('thump', at(0.9), 0.3, 1.2);
      }
    } else {
      if (e.to === 0) return this.play('out', t, 0.5);
      const cross = (e.from + 1) >> 1 !== (e.to + 1) >> 1;
      if (!e.held) {
        this.play('clutch', t, 0.45);
        this.play('out', at(0.2), 0.5);
        if (cross) this.play('gate', at(0.44), 0.42);
      }
      this.play('rub', at(e.held ? 0 : 0.5), e.up ? 0.16 : 0.24, e.up ? 1 : 1.18);
      this.play('in', at(e.held ? 0.8 : 0.84), 1, e.up ? 1 : 0.94);
      if (!e.held) this.play('clutch', at(1.05), 0.6, 0.8);
    }
  }
  grind(k = 1) {
    this.play('crunch', this.ctx.currentTime, 0.35 + 0.5 * k, 0.95);
  }
  // a gear that will not go in says so once, not for as long as the lever is held there
  refuse() {
    const t = this.ctx.currentTime;
    if (t < (this.nag || 0)) return void (this.nag = t + 0.6);
    this.nag = t + 0.6;
    if (this.kind === 'dog') this.play('clack', t, 0.4, 1.25);
    else if (this.kind === 'seamless') this.play('crunch', t, 0.25, 1.6);
    else this.play('rub', t, 0.4, 1.1);
  }
  stop() {
    this.fade(this.on);
    this.fade(this.axle);
    setTimeout(() => this.soft.disconnect(), 200);
  }
}
