// What the shafts and plates behind the gearbox do: slack taken up with a knock and a wobble, a clutch that judders as it bites,
// limited-slip plates that groan in tight corners, and the starter. Sound only, nothing here touches the driving.
import { hit, rub, starter, toBuffer } from './strikes.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  TAU = Math.PI * 2;
// wob: wobble after a knock [Hz, depth, seconds], judder: clutch [Hz, depth], start: starter [Hz, chugs a second]
const D = {
  dog: { knock: 0.42, thump: 96, wob: [13, 0.007, 0.1], judder: [15, 0.4], plate: 0.2, start: [610, 9.5] },
  seamless: { knock: 0.22, thump: 120, wob: [21, 0.004, 0.05], judder: [24, 0.12], plate: 0.1, start: [900, 14] },
  synchro: { knock: 0.5, thump: 66, wob: [7, 0.009, 0.14], judder: [9, 0.1], plate: 0.1, start: [470, 7.5] },
};
export class Driveline {
  // box: the gearbox, which plays the sounds
  constructor(ctx, spec, box) {
    const d = (this.d = D[spec.box.kind]),
      sr = ctx.sampleRate,
      b = (x) => toBuffer(ctx, [x]),
      R = Math.random;
    Object.assign(this, { ctx, spec, box, R });
    Object.assign(box.s, {
      knock: [0, 1].map((k) =>
        b(
          hit(
            sr,
            {
              len: 0.14,
              modes: [
                [310, 0.014, 0.3],
                [540, 0.008, 0.16],
              ],
              thump: [d.thump, 0.03, 1],
              soft: 0.003,
            },
            80 + k,
          ),
        ),
      ),
      plate: [0, 1, 2].map((k) =>
        b(
          hit(
            sr,
            {
              len: 0.05,
              modes: [
                [260, 0.012, 0.8],
                [590, 0.007, 0.5],
                [1130, 0.004, 0.3],
              ],
              noise: [0.4, 0.004, 0.3],
              soft: 0.001,
            },
            84 + k,
          ),
        ),
      ),
      groan: [b(rub(sr, 0.22, 150, 105, 7, 88, 0.7))],
      starter: [b(starter(sr, 0.95, ...d.start, 90))],
    });
    this.was = 0;
    this.amp = 0;
    this.ph = 0;
    this.next = 0;
    this.pitch = 1;
    this.gain = 1;
  }
  // sets pitch and gain: factors for the engine, near 1
  update(car, load, dt) {
    const d = this.d,
      now = this.ctx.currentTime,
      v = Math.abs(car.fwdSpeed ?? car.speed),
      W = car.wheels,
      box = this.box;
    // slack: which way the torque pushes, and how suddenly it turned round
    const way = load > 0.3 ? 1 : load < 0.06 ? -1 : 0,
      calm = car.shiftT > 0 || car.gear === 0;
    if (calm) this.hush = now + 0.12;
    if (way && way !== this.way) {
      if (this.way && now > (this.hush || 0) && now - this.wayT < 0.14 && v > 2 && car.clutchE > 0.8) {
        const k = clamp(1.25 - car.gear * 0.15, 0.4, 1); // low gears hit harder
        box.play('knock', now, d.knock * k, way > 0 ? 1 : 0.9);
        this.amp = d.wob[1] * k * way;
        this.ph = 0;
      }
      this.way = way;
    }
    if (way) this.wayT = now;
    this.ph += dt;
    let p = 1 + this.amp * Math.sin(TAU * d.wob[0] * this.ph) * Math.exp(-this.ph / d.wob[2]),
      g = 1;
    // clutch slipping under load
    const slip =
      car.gear !== 0 && !calm && load > 0.15 && car.clutchE > 0.05 && car.clutchE < 0.97
        ? clamp((car.rpm / this.spec.engine.idle - 1) * 1.6, 0, 1) * clamp(1 - v / 11, 0, 1)
        : 0;
    if (slip > 0) {
      const s = Math.sin(TAU * d.judder[0] * now);
      p *= 1 + 0.02 * d.judder[1] * slip * s;
      g *= 1 - d.judder[1] * slip * (0.5 + 0.5 * s);
    }
    this.pitch = p;
    this.gain = g;
    // the inner wheel turns slower: the plates stick and slip
    const dw = Math.abs(W[2].om * W[2].r0 - W[3].om * W[3].r0);
    if (dw > 0.5 && dw < 6 && v > 1.5 && v < 17 && W[2].contact && W[3].contact && now > this.next) {
      this.next = now + (0.05 + 0.16 * this.R()) / clamp(dw, 0.6, 2.5);
      box.play('plate', now, d.plate * (0.4 + 0.6 * this.R()) * (0.5 + load), 0.9 + 0.2 * this.R());
      if (this.R() < 0.22) box.play('groan', now, d.plate * 1.6 * (0.6 + load), 0.9 + 0.25 * this.R());
    }
  }
  crank(t = 0.8) {
    this.box.play('starter', this.ctx.currentTime, 0.5, clamp(0.9 / t, 0.8, 1.3));
  }
  stall() {
    for (let i = 0, t = this.ctx.currentTime; i < 4; i++) {
      this.box.play('knock', t, 0.8 - i * 0.16, 1.1 - i * 0.1);
      t += 0.07 + i * 0.03;
    }
  }
}
