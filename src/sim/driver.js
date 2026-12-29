// Everything between a human's (or the reference driver's) inputs and the car:
// steering filters, automatic gearbox, stability help.
import { speedProfile } from './track.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Controls {
  constructor(car, a) {
    this.car = car;
    this.a = a;
    this.steer = 0;
    this.thr = 0;
    this.brk = 0;
    this.t = 0;
    this.lastShift = -1;
  }
  // raw: {mode:'pad'|'keys'|'wheel'|'direct', steer(-1..1, + left), throttle, brake, clutch, hand}
  update(dt, raw) {
    const c = this.car,
      a = this.a,
      s = c.spec,
      v = Math.abs(c.fwdSpeed);
    this.t += dt;
    const lock = s.steer.lock;
    if (raw.mode === 'direct') c.delta = clamp(raw.delta, -lock, lock);
    else if (raw.mode === 'wheel')
      c.delta = clamp(((raw.steer * ((a.wheelRange * Math.PI) / 360)) / s.steer.ratio) * (a.steerGain || 1), -lock, lock);
    else {
      // analogue stick / keys: the stick asks for a front slip angle, so the
      // wheels follow the car's direction of travel and counter-steer themselves
      const keys = raw.mode === 'keys';
      const rate = keys ? (Math.abs(raw.steer) < 0.01 || raw.steer * this.steer < 0 ? 6.5 : clamp(4.2 - v * 0.024, 2.1, 4.2)) : 11;
      this.steer += clamp(raw.steer - this.steer, -rate * dt, rate * dt);
      const x = this.steer,
        sx = keys ? x : Math.sign(x) * Math.pow(Math.abs(x), a.padCurve || 1.5);
      const wb = c.w,
        vy = c.latSpeed,
        vx = c.fwdSpeed;
      const help = clamp(a.steerHelp ?? 0.8, 0, 1),
        slow = clamp((v - 5) / 9, 0, 1);
      const dir = vx > 3 ? Math.atan2(vy + s.a * wb[1], vx) : 0;
      const ap = s.tyre.ap * (c.compoundWet ? 1.1 : 1);
      const lim = ap * 1.12 + 0.012,
        geo = Math.atan(((s.a + s.b) * 9.81 * (s.tyre.mu * 1.25 + 0.0022 * v * v * (s.aero.CLA / 3))) / Math.max(25, v * v));
      const want = (clamp(dir, -0.6, 0.6) * help + sx * Math.min(lock, lim + geo * (1 - help))) * slow + sx * lock * (1 - slow);
      this.span = lim + geo * (1 - help);
      this.dir = dir * help;
      c.delta += clamp(want - c.delta, -9 * dt, 9 * dt) * (keys ? 0.9 : 1);
      c.delta = clamp(c.delta, -lock, lock);
    }
    const dig = raw.mode === 'keys';
    this.thr += clamp(raw.throttle - this.thr, -(dig ? 9 : 40) * dt, (dig ? 4.5 : 40) * dt);
    this.brk += clamp(raw.brake - this.brk, -(dig ? 10 : 40) * dt, (dig ? 6 : 40) * dt);
    const I = c.input;
    I.throttle = this.thr;
    I.brake = this.brk;
    I.clutch = raw.clutch || 0;
    I.hand = raw.hand || 0;
    // stability help: brake one wheel when yaw and heading disagree
    if (a.esc && v > 8) {
      const beta = Math.atan2(c.latSpeed, Math.max(5, c.fwdSpeed)),
        r = c.w[1],
        lim = 0.07 + 0.02 * (2 - a.esc);
      const ref = (v * c.delta) / (s.a + s.b) / (1 + 0.0009 * v * v),
        e = r - clamp(ref, (-9.81 * 1.5) / v, (9.81 * 1.5) / v);
      const over = Math.max(0, Math.abs(beta) - lim) + Math.max(0, Math.abs(e) - 0.16) * 0.4 * (r * e > 0 ? 1 : 0);
      if (!c.escB) c.escB = [0, 0, 0, 0];
      c.escB[0] = c.escB[1] = c.escB[2] = c.escB[3] = 0;
      c.escOn = over > 0.02;
      if (over > 0) {
        const T = Math.min(2600, over * 26000) * a.esc * 0.5 * (s.mass / 1375);
        if (r > 0) c.escB[1] = T;
        else c.escB[0] = T;
        I.throttle *= clamp(1 - over * 7 * a.esc, 0.0, 1);
      }
    } else {
      c.escB = null;
      c.escOn = false;
    }
    if (a.autoGear) this.autoShift();
    if (
      a.autoReverse &&
      !this.noRev &&
      !c.boxed &&
      c.gearTarget === 1 &&
      raw.brake > 0.5 &&
      raw.throttle < 0.1 &&
      c.fwdSpeed < 0.6 &&
      c.fwdSpeed > -1
    ) {
      this.revT = (this.revT || 0) + dt;
      if (this.revT > 0.35) {
        c.requestGear(-1);
        this.revT = 0;
      }
    } else if (c.gearTarget === -1 && a.autoGear) {
      const t = I.throttle;
      I.throttle = I.brake;
      I.brake = t;
      if (raw.throttle > 0.3 && c.fwdSpeed > -0.8) c.requestGear(1);
    } else this.revT = 0;
    // traction and stability need forward motion to make sense
  }
  autoShift() {
    const c = this.car,
      s = c.spec,
      g = c.gearTarget;
    if (c.shiftT > 0 || g < 1) {
      if (g === 0 && c.shiftT <= 0) c.requestGear(1);
      return;
    }
    const rpm = c.rpm,
      now = this.t,
      n = s.gears.length;
    const wr = ((Math.abs(c.fwdSpeed) / c.wheels[2].r0) * c.finalD * 30) / Math.PI; // rpm per unit ratio from road speed
    if (
      g < n &&
      rpm > c.upRpm[g - 1] &&
      c.input.throttle > 0.3 &&
      now - this.lastShift > 0.22 &&
      wr * s.gears[g - 1] > s.engine.red * 0.55
    ) {
      c.requestGear(g + 1);
      this.lastShift = now;
      return;
    }
    if (g > 1 && now - this.lastShift > (c.input.brake > 0.1 ? 0.14 : 0.45)) {
      // a road car's first gear is for pulling away
      if (g === 2 && s.box.firstMax && Math.abs(c.fwdSpeed) > s.box.firstMax) return;
      const low = wr * s.gears[g - 2],
        braking = c.input.brake > 0.05;
      const sg = Math.min(c.upRpm[g - 2], s.engine.red);
      if (low < sg * (braking ? 0.93 : 0.8) && !(c.input.throttle > 0.2 && Math.abs(c.gLat) > 1.1 && low > sg * 0.72)) {
        c.requestGear(g - 1);
        this.lastShift = now;
      }
    }
  }
}

// A driver that follows the racing line at a chosen fraction of the limit.
// Used to tune the cars, to set reference laps and to drive the car on demo laps.
export class LineDriver {
  constructor(car, grip = 1) {
    this.car = car;
    this.t = car.track;
    this.grip = grip;
    this.build();
    this.i = 0;
    this.err = 0;
    this.thr = 0;
    this.brk = 0;
  }
  build(mult) {
    const c = this.car,
      s = c.spec,
      g = this.grip;
    const P = Math.max(...s.engine.curve.map(([r, t]) => ((r * Math.PI) / 30) * t)) * 0.9;
    this.prof = speedProfile(this.t, {
      mass: c.m,
      CLA: (c.CLAF + c.CLAR) * 1.08,
      CDA: c.CDA,
      muLat: s.tyre.mu * 0.9 * g,
      muLong: s.tyre.muX * 0.86 * g,
      brakeMax: (c.brakeTot / 0.34 / c.m) * 1.15,
      power: P,
      vmax: 105,
      driveShare: (s.a / (s.a + s.b)) * 1.12,
    });
    this.v = this.prof.v;
    if (mult) for (let i = 0; i < this.v.length; i++) this.v[i] *= mult[i];
  }
  drive(dt) {
    const c = this.car,
      t = this.t,
      l = t.line,
      s = c.loc.s,
      v = Math.max(2, c.fwdSpeed);
    const at = (ss, arr) => {
      const u = (((ss % t.length) + t.length) % t.length) / l.step,
        a = Math.floor(u) % l.n,
        f = u - Math.floor(u);
      return arr[a] + (arr[(a + 1) % l.n] - arr[a]) * f;
    };
    const lat = c.loc.lat,
      off = at(s, l.e),
      e = lat - off;
    // preview steering
    const la = 5 + v * 0.3,
      i2 = Math.round(((s + la) % t.length) / l.step) % l.n;
    const dx = l.x[i2] - c.pos[0],
      dz = l.z[i2] - c.pos[2],
      R = c.R;
    const fwd = dx * R[2] + dz * R[8],
      left = dx * R[0] + dz * R[6],
      D2 = dx * dx + dz * dz;
    const kpp = (2 * left) / D2; // curvature to reach the preview point
    const kff = at(s + v * 0.1 + 1, l.k),
      r = c.w[1];
    const k = kpp * 0.75 + kff * 0.25;
    const L = c.spec.a + c.spec.b,
      beta = Math.atan2(c.latSpeed, v);
    const ap = c.spec.tyre.ap,
      ay = k * v * v,
      ayMax = c.spec.tyre.mu * (9.81 + (0.6 * (c.CLAF + c.CLAR) * v * v) / c.m);
    let d =
      Math.atan(L * k) +
      clamp(ay / ayMax, -1, 1) * ap * 0.22 +
      (k * v - r) * 0.12 -
      beta * 0.35 * clamp((Math.abs(beta) - 0.04) * 20, 0, 1);
    const dir = Math.atan2(c.latSpeed + c.spec.a * r, v);
    d = clamp(d, dir - ap * 1.1, dir + ap * 1.1);
    // speed: aim for the target a moment ahead
    const vt = Math.min(at(s + v * 0.06, this.v), at(s + v * 0.16, this.v) + 0.4),
      dv = vt - v;
    const acc = ((at(s + v * 0.1 + 3, this.v) - at(s + v * 0.1 - 3, this.v)) / 6) * v; // desired acceleration
    let thr = 0,
      brk = 0;
    if (dv > 0 && acc > -2) thr = clamp(dv * 0.7 + 0.25 + Math.max(0, acc) * 0.1, 0, 1);
    else if (dv < 0 || acc < -3) brk = clamp(-dv * 0.22 + (clamp(-acc - 1.5, 0, 60) / (c.brakeTot / 0.34 / c.m)) * 1.0, 0, 1);
    const use = Math.min(1, ((Math.abs(c.gLat) * 9.81) / ayMax) * 1.05); // trade throttle for steering
    if (Math.abs(beta) > 0.09) thr *= clamp(1 - (Math.abs(beta) - 0.09) * 8, 0, 1);
    thr = Math.min(thr, 0.25 + 1.9 * Math.sqrt(Math.max(0, 1 - use * use)));
    this.thr += clamp(thr - this.thr, -14 * dt, 6 * dt);
    this.brk += clamp(brk - this.brk, -9 * dt, 12 * dt);
    this.err = e;
    this.want = d;
    return {
      mode: 'direct',
      delta: c.delta + clamp(d - c.delta, -3.2 * dt, 3.2 * dt),
      throttle: this.thr,
      brake: this.brk,
      clutch: 0,
      hand: 0,
    };
  }
}
