// Six-degree-of-freedom car on four sprung wheels.
// Body frame: +x left, +y up, +z forward. World: y up.
import { groundHeight, microHeight, surfaceAt, SURF, SURF_PROPS, WALL } from './track.js';
import { COMPOUNDS, defaultSetup } from './cars.js';
import { fitCurve, mf, wetGrip, tempGrip, wearGrip } from './tyre.js';

const G = 9.81,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  sgn = Math.sign;
const lut = (c, x) => {
  if (x <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++)
    if (x <= c[i][0]) {
      const a = c[i - 1],
        b = c[i];
      return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    }
  return c[c.length - 1][1];
};
export const DEFAULT_ENV = { tAir: 20, tTrack: 28, rho: 1.2, windX: 0, windZ: 0, grip: 1, film: () => 0 };

export class Car {
  constructor(spec, track, env, opt = {}) {
    this.spec = spec;
    this.track = track;
    this.env = env || DEFAULT_ENV;
    this.opt = Object.assign({ damage: 1, wear: 1, fuelUse: 1, abs: 1, tc: 1, esc: 0, heat: 1 }, opt);
    this.setup = Object.assign(defaultSetup(), opt.setup || {});
    this.pos = [0, 0, 0];
    this.vel = [0, 0, 0];
    this.q = [0, 0, 0, 1];
    this.w = [0, 0, 0]; // w in body frame
    this.R = new Float64Array(9);
    this.F = [0, 0, 0];
    this.T = [0, 0, 0];
    this.acc = [0, 0, 0];
    this.gLat = 0;
    this.gLong = 0;
    this.gVert = 1;
    this.loc = { i: -1, d: 0, lat: 0, s: 0 };
    this.fuel = opt.fuel ?? spec.fuelStart;
    this.fuelUsed = 0;
    this.events = [];
    this.time = 0;
    this.scrape = 0;
    this.wallF = 0;
    this.vF = 0;
    this.tcOn = false;
    this.gear = 1;
    this.gearTarget = 1;
    this.shiftT = 0;
    this.shiftFrom = 1;
    this.we = (spec.engine.idle * Math.PI) / 30;
    this.thrEff = 0;
    this.limiterT = 0;
    this.clutch = 1;
    this.engineOn = true;
    this.engHeat = 90;
    this.engHealth = 1;
    this.pitLimiter = false;
    this.boxed = false;
    this.input = { steer: 0, throttle: 0, brake: 0, clutch: 0, hand: 0 };
    this.delta = 0;
    this.ffb = 0;
    this.rack = 0;
    this.fitCompound(opt.compound || spec.compounds[1] || 'medium', true);
    this.resetDamage();
    this.applySetup();
    this.buildHull();
  }
  fitCompound(id, first) {
    const s = this.spec,
      C = COMPOUNDS[id];
    this.compound = id;
    if (first) {
      this.wheels = [0, 1, 2, 3].map((i) => {
        const front = i < 2,
          left = i % 2 === 0,
          ws = s.wheel;
        return {
          i,
          front,
          left,
          x: ((left ? 1 : -1) * (front ? s.trackF : s.trackR)) / 2,
          z: front ? s.a : -s.b,
          r0: front ? ws.rF : ws.rR,
          wid: front ? ws.wF : ws.wR,
          I: front ? ws.iF : ws.iR,
          mu: front ? s.unsprung[0] : s.unsprung[1],
          d: 0,
          w: 0,
          om: 0,
          ang: 0,
          u: 0,
          v: 0,
          Fz: 0,
          Fx: 0,
          Fy: 0,
          defl: 0,
          sx: 0,
          sy: 0,
          rho: 0,
          slideV: 0,
          surf: 0,
          film: 0,
          contact: false,
          Ts: 75,
          Tc: 75,
          wear: 0,
          flat: 0,
          punct: false,
          press: 1,
          Tb: 200,
          bt: 0,
          absF: 1,
          bend: 0,
          camD: 0,
          hits: 0,
          off: false,
          loc: { i: -1, d: 0, lat: 0, s: 0 },
          P: [0, 0, 0],
          N: [0, 1, 0],
          C: [0, 0, 0],
          fw: [0, 0, 1],
          lf: [1, 0, 0],
          fs: 0,
        };
      });
    }
    this.newTyres(C);
  }
  newTyres(C = COMPOUNDS[this.compound]) {
    this.compound = C.id;
    for (const w of this.wheels) {
      w.Ts = w.Tc = C.opt - (this.spec.id === 'club' ? 30 : 14);
      w.wear = 0;
      w.flat = 0;
      w.punct = false;
      w.press = 1;
      w.u = w.v = 0;
    }
  }
  resetDamage() {
    this.dmg = { front: 0, rear: 0, left: 0, right: 0, floor: 0, engine: 0, total: 0, wingF: false, wingR: false };
    if (this.wheels)
      for (const w of this.wheels) {
        w.bend = 0;
        w.camD = 0;
        w.hits = 0;
        w.off = false;
        w.d = 0;
        w.w = 0;
      }
    if (this.hull)
      for (const h of this.hull) {
        h.p[0] = h.o[0];
        h.p[1] = h.o[1];
        h.p[2] = h.o[2];
        h.c = 0;
        h.cb = 0;
        h.on = false;
      }
    this.engHealth = 1;
    this.engineOn = true;
    this.engHeat = 90;
  }
  applySetup() {
    const s = this.spec,
      u = this.setup,
      t = s.tyre,
      dg = Math.PI / 180;
    this.cLat = fitCurve(t.qy, t.cy);
    this.cLong = fitCurve(t.qx, t.cx);
    this.kF = (s.susp.kF * u.springF) / 100;
    this.kR = (s.susp.kR * u.springR) / 100;
    this.aF = (s.susp.arbF * u.arbF) / 100;
    this.aR = (s.susp.arbR * u.arbR) / 100;
    this.dF = [(s.susp.bumpF * u.damp) / 100, (s.susp.rebF * u.damp) / 100];
    this.dR = [(s.susp.bumpR * u.damp) / 100, (s.susp.rebR * u.damp) / 100];
    this.rideF = s.susp.rideF + u.rideF / 1000;
    this.rideR = s.susp.rideR + u.rideR / 1000;
    this.camF = s.align.camF + u.camF * 0.1 * dg;
    this.camR = s.align.camR + u.camR * 0.1 * dg;
    const A = s.aero,
      wf = A.wingF * u.wingF * 0.075,
      wr = A.wingR * u.wingR * 0.075;
    this.CLAF = A.CLA * A.bal + wf;
    this.CLAR = A.CLA * (1 - A.bal) + wr;
    this.CDA = A.CDA + (Math.max(0, wf) * 0.1 + wf * 0.12 + wr * 0.24);
    this.finalD = s.final * (1 + u.final / 100);
    this.bias = clamp(s.brakes.bias + u.bias / 100, 0.35, 0.8);
    this.press = u.press / 100;
    this.diffP = clamp(s.diff.power + u.diffP / 100, 0, 0.9);
    this.diffC = clamp(s.diff.coast + u.diffC / 100, 0, 0.9);
    this.brakeTot = s.brakes.front + s.brakes.rear;
    this.updateMass();
    // best upshift points: where the next gear pulls harder at the wheels
    this.upRpm = s.gears.map((g, i) => {
      if (i === s.gears.length - 1) return 1e9;
      const n = s.gears[i + 1];
      for (let r = s.engine.curve[3][0]; r < s.engine.red; r += 50)
        if (lut(s.engine.curve, r) * g < lut(s.engine.curve, (r * n) / g) * n) return r;
      return s.engine.red - 40;
    });
  }
  updateMass() {
    const s = this.spec;
    this.m = s.mass + this.fuel * 0.745;
    const un = 2 * (s.unsprung[0] + s.unsprung[1]);
    this.ms = this.m - un;
    const k = this.m / s.mass;
    this.I = [s.inertia[0] * k, s.inertia[1] * k, s.inertia[2] * k];
    const L = s.a + s.b;
    this.sF = (this.ms * G * s.b) / L / 2;
    this.sR = (this.ms * G * s.a) / L / 2; // static spring loads
  }
  buildHull() {
    const d = this.spec.dims,
      h = this.spec.h,
      f = d.front,
      r = -d.rear,
      w = d.wid / 2,
      y0 = d.floor - h + 0.06,
      H = [];
    const add = (x, y, z, zone, k = 1, cap = 0.55) => H.push({ o: [x, y, z], p: [x, y, z], zone, k, cap, c: 0, cb: 0, on: false, F: 0 });
    const mid = d.open ? 0.18 : 0.38,
      tw = d.open ? 0.72 : 0.96;
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      add(x * w * (d.open ? 0.9 : 0.93), y0 + (d.open ? 0.02 : 0.1), f - (d.open ? Math.abs(x) * 0.12 : x * x * 0.16), 'front', 1, 0.62);
      if (!d.open) add(x * w * 0.88, y0 + mid + 0.12, f - 0.12 - x * x * 0.2, 'front', 0.9, 0.6);
    }
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      add(x * w * (d.open ? 0.55 : 0.93), y0 + 0.14, r + x * x * 0.08, 'rear', 1, 0.5);
      add(x * w * (d.open ? 0.55 : 0.85), y0 + mid + (d.open ? 0.5 : 0.25), r + 0.06, 'rear', 0.8, 0.45);
    }
    for (const sx of [-1, 1])
      for (const z of d.open ? [-0.6, 0, 0.6] : [-1.0, -0.4, 0.2, 0.8]) {
        add(sx * w * tw, y0 + 0.08, z, sx > 0 ? 'left' : 'right', 0.9, 0.35);
        add(sx * w * tw * 0.97, y0 + mid + 0.1, z, sx > 0 ? 'left' : 'right', 0.8, 0.35);
      }
    for (const sx of [-1, 1]) {
      add(sx * w * (d.open ? 0.12 : 0.6), d.high - h, d.open ? -0.55 : 0.15, 'roof', 1, 0.12);
      add(sx * w * (d.open ? 0.12 : 0.58), d.high - h - (d.open ? 0.0 : 0.02), d.open ? -0.75 : -0.75, 'roof', 1, 0.12);
      if (d.open) add(sx * 0.18, 0.35, 1.0, 'roof', 1, 0.12);
    }
    // underfloor rub points
    for (const z of [f * 0.72, 0.0, r * 0.72])
      for (const sx of [-1, 1]) add(sx * w * (d.open ? 0.4 : 0.55), d.floor - h + (z < 0 ? 0.012 : 0), z, 'floor', 1, 0.02);
    this.hull = H;
    this.reach = Math.hypot(Math.max(f, -r), w) + 0.4;
  }

  place(s, lat, speed = 0, yaw = 0) {
    const t = this.track,
      i = ((Math.round(s / t.ds) % t.N) + t.N) % t.N;
    const x = t.x[i] + t.tz[i] * lat,
      z = t.z[i] - t.tx[i] * lat,
      y = groundHeight(t, i, 0, lat);
    const psi = Math.atan2(t.tx[i], t.tz[i]) + yaw,
      pitch = -Math.atan(t.slopeY[i]);
    this.pos = [x, y + this.spec.h + 0.004, z];
    const cy = Math.cos(psi / 2),
      sy = Math.sin(psi / 2),
      cp = Math.cos(pitch / 2),
      sp = Math.sin(pitch / 2);
    this.q = [cy * sp, sy * cp, -sy * sp, cy * cp];
    this.vel = [Math.sin(psi) * speed, speed * t.slopeY[i], Math.cos(psi) * speed];
    this.w = [0, 0, 0];
    this.loc.i = i;
    this.loc.s = i * t.ds;
    this.loc.lat = lat;
    for (const w of this.wheels) {
      w.loc.i = i;
      w.om = speed / w.r0;
      w.d = 0;
      w.w = this.vel[1];
      w.u = w.v = 0;
      w.defl = 0;
    }
    if (speed > 5) {
      let g = 1;
      const G0 = this.spec.gears;
      while (g < G0.length && ((speed / this.wheels[2].r0) * G0[g - 1] * this.finalD * 30) / Math.PI > this.spec.engine.red * 0.9) g++;
      this.gear = this.gearTarget = g;
      this.we = (speed / this.wheels[2].r0) * G0[g - 1] * this.finalD;
    } else {
      this.gear = this.gearTarget = 1;
      this.we = (this.spec.engine.idle * Math.PI) / 30;
    }
    this.shiftT = 0;
    this.updateR();
    this.acc = [0, 0, 0];
  }
  updateR() {
    const [x, y, z, w] = this.q,
      R = this.R;
    R[0] = 1 - 2 * (y * y + z * z);
    R[1] = 2 * (x * y - w * z);
    R[2] = 2 * (x * z + w * y);
    R[3] = 2 * (x * y + w * z);
    R[4] = 1 - 2 * (x * x + z * z);
    R[5] = 2 * (y * z - w * x);
    R[6] = 2 * (x * z - w * y);
    R[7] = 2 * (y * z + w * x);
    R[8] = 1 - 2 * (x * x + y * y);
  }
  get speed() {
    return Math.hypot(this.vel[0], this.vel[1], this.vel[2]);
  }
  get fwdSpeed() {
    const R = this.R,
      v = this.vel;
    return v[0] * R[2] + v[1] * R[5] + v[2] * R[8];
  }
  get latSpeed() {
    const R = this.R,
      v = this.vel;
    return v[0] * R[0] + v[1] * R[3] + v[2] * R[6];
  }
  get rpm() {
    return (this.we * 30) / Math.PI;
  }
  get redline() {
    return this.spec.engine.red;
  }

  requestGear(g) {
    const s = this.spec;
    if (g === this.gearTarget && this.shiftT <= 0) return false;
    if (g > s.gears.length || g < -1) return false;
    // refuse a downshift that would over-rev the engine badly
    if (g > 0 && this.gear > 0) {
      const r = ((Math.abs(this.fwdSpeed) / this.wheels[2].r0) * s.gears[g - 1] * this.finalD * 30) / Math.PI;
      if (r > s.engine.limit * 1.03 && this.opt.overrev !== true) {
        this.events.push({ type: 'refuse' });
        return false;
      }
    }
    if (g < 0 && this.fwdSpeed > 3) return false;
    this.shiftFrom = this.gear;
    this.gearTarget = g;
    this.shiftUp = g > this.gear;
    this.shiftT = this.shiftUp ? (s.shiftUp ?? 0.05) : (s.shiftDn ?? 0.09);
    if (this.opt.hpattern) this.shiftT = 0.02;
    this.gear = 0;
    this.events.push({ type: 'shift', up: this.shiftUp });
    return true;
  }

  // force at a world point
  force(fx, fy, fz, px, py, pz) {
    this.F[0] += fx;
    this.F[1] += fy;
    this.F[2] += fz;
    const rx = px - this.pos[0],
      ry = py - this.pos[1],
      rz = pz - this.pos[2];
    this.T[0] += ry * fz - rz * fy;
    this.T[1] += rz * fx - rx * fz;
    this.T[2] += rx * fy - ry * fx;
  }

  step(dt) {
    const s = this.spec,
      t = this.track,
      R = this.R,
      inp = this.input,
      env = this.env,
      opt = this.opt;
    this.time += dt;
    const F = this.F,
      T = this.T;
    F[0] = F[1] = F[2] = 0;
    T[0] = T[1] = T[2] = 0;
    const pos = this.pos,
      vel = this.vel;
    // world angular velocity
    const wb = this.w,
      wx = R[0] * wb[0] + R[1] * wb[1] + R[2] * wb[2],
      wy = R[3] * wb[0] + R[4] * wb[1] + R[5] * wb[2],
      wz = R[6] * wb[0] + R[7] * wb[1] + R[8] * wb[2];
    const ux = R[1],
      uy = R[4],
      uz = R[7],
      fx = R[2],
      fy = R[5],
      fz = R[8],
      lx = R[0],
      ly = R[3],
      lz = R[6];
    t.locate(pos[0], pos[2], this.loc.i, this.loc);
    const vF = vel[0] * fx + vel[1] * fy + vel[2] * fz,
      vL = vel[0] * lx + vel[1] * ly + vel[2] * lz,
      spd = Math.hypot(vel[0], vel[1], vel[2]);
    this.vF = vF;

    // ---- engine, clutch, gearbox ------------------------------------------
    const E = s.engine,
      rpm = (this.we * 30) / Math.PI;
    let thr = this.engineOn ? clamp(inp.throttle, 0, 1) : 0;
    if (this.boxed) thr = Math.min(thr, 0.0);
    if (this.pitLimiter) {
      const lim = t.pit.speed - 0.4;
      if (vF > lim - 1.5) thr = Math.min(thr, clamp((lim - vF) * 0.8, 0, 1));
    }
    const [wFL, wFR, wRL, wRR] = this.wheels;
    if (opt.tc && !this.tcOff) {
      const kp = s.tyre.kp,
        use = (w) =>
          w.sx - kp * (opt.tc === 2 ? 0.85 : 1.15) * Math.sqrt(Math.max(0.03, 1 - Math.min(1, (w.sy / (s.tyre.ap * 1.15)) ** 2))),
        over = Math.max(0, use(wRL), use(wRR)) / kp;
      const tgt = vF < 1.5 ? 1 : clamp(1 - over * (opt.tc === 2 ? 1.6 : 1.1), 0.08, 1);
      this.tcF = this.tcF === undefined ? 1 : this.tcF + (tgt - this.tcF) * Math.min(1, dt / (tgt < this.tcF ? 0.012 : 0.09));
      this.tcOn = this.tcF < 0.9 && thr > 0.2;
      thr *= this.tcF;
    } else this.tcOn = false;
    if (rpm > E.limit) this.limiterT = 0.022;
    if (this.limiterT > 0) {
      this.limiterT -= dt;
      thr = 0;
    }
    const Tfric = E.fric + E.fricK * rpm;
    let blip = 0;
    if (this.shiftT > 0) {
      this.shiftT -= dt;
      const g = this.gearTarget,
        sync = g === 0 ? 0 : Math.abs(((wRL.om + wRR.om) / 2) * (g > 0 ? s.gears[g - 1] : s.rev) * this.finalD);
      if (this.shiftUp) thr = 0;
      else if (this.we < sync * 0.985) {
        blip = 1;
        thr = Math.max(thr, 0.75);
      } else thr = 0;
      if (this.shiftUp && this.we > sync) this.we -= (this.we - sync) * Math.min(1, dt / 0.03);
      if (this.shiftT <= 0) {
        this.gear = g;
        this.engageT = 0.06;
      }
    }
    this.thrEff += (thr - this.thrEff) * Math.min(1, dt / 0.018);
    const full = lut(E.curve, rpm) * this.engHealth * (env.rho / 1.2);
    let Te = this.thrEff * (full + Tfric) - Tfric;
    if (!this.engineOn) Te = -Tfric;
    else if (rpm < E.idle && this.thrEff < 0.9) Te += (E.idle - rpm) * 0.12 * (Tfric / 30 + 1);
    this.torque = Te;
    this.we = Math.max(0, this.we + (Te / E.inertia) * dt);
    const ratio = this.gear === 0 ? 0 : (this.gear > 0 ? s.gears[this.gear - 1] : s.rev) * this.finalD;

    // clutch: automatic near idle, or by pedal
    let cl = 1 - clamp(inp.clutch, 0, 1);
    cl = cl * cl * (3 - 2 * cl);
    if (!opt.manualClutch) {
      const lo = E.idle * 1.05,
        hi = Math.min(E.idle * 2.1, E.red * 0.46),
        r2 = (Math.abs(((wRL.om + wRR.om) / 2) * ratio) * 30) / Math.PI;
      const bite = clamp((rpm - lo) / (hi - lo), 0, 1),
        locked = clamp((r2 - lo * 0.9) / (lo * 0.35), 0, 1);
      cl = Math.max(bite * (0.35 + 0.65 * this.thrEff) * (this.thrEff > 0.02 ? 1 : 0), locked) * (inp.clutch > 0.05 ? cl : 1);
      if (this.boxed) cl = 0;
    }
    this.clutchE = cl;

    // ---- wheels: suspension and tyre -----------------------------------------
    const lock = s.steer.lock,
      d0 = clamp(this.delta, -lock, lock);
    const tan0 = Math.tan(d0),
      Lw = s.a + s.b,
      ack = s.steer.ackermann;
    const dL = Math.atan(tan0 / (1 - (ack * tan0 * s.trackF) / 2 / Lw)),
      dR = Math.atan(tan0 / (1 + (ack * tan0 * s.trackF) / 2 / Lw));
    let rackM = 0,
      sumFz = 0,
      nCon = 0;
    const steerV = this.ffbK || 0;
    for (const w of this.wheels) {
      const front = w.front,
        rideDrop = front ? this.rideF - s.susp.rideF : this.rideR - s.susp.rideR;
      const hy = w.r0 - 0.012 - s.h - rideDrop + w.d; // hub height in the body frame
      const hx = w.x,
        hz = w.z;
      const rx = lx * hx + ux * hy + fx * hz,
        ry = ly * hx + uy * hy + fy * hz,
        rz = lz * hx + uz * hy + fz * hz;
      const Hx = pos[0] + rx,
        Hy = pos[1] + ry,
        Hz = pos[2] + rz;
      w.P[0] = Hx;
      w.P[1] = Hy;
      w.P[2] = Hz;
      // corner velocity along the strut
      const vbx = vel[0] + wy * rz - wz * ry,
        vby = vel[1] + wz * rx - wx * rz,
        vbz = vel[2] + wx * ry - wy * rx;
      const vUp = vbx * ux + vby * uy + vbz * uz;
      const dd = w.w - vUp;
      w.d += dd * dt;
      const other = this.wheels[w.i ^ 1];
      const k = front ? this.kF : this.kR,
        arb = front ? this.aF : this.aR,
        D = front ? this.dF : this.dR,
        st = front ? this.sF : this.sR;
      let Fs = st + k * w.d;
      if (Fs < 0) Fs = 0;
      const c = dd > 0 ? D[0] : D[1],
        ad = Math.abs(dd),
        kn = 0.11;
      Fs += sgn(dd) * (ad < kn ? c * ad : c * kn + c * 0.42 * (ad - kn));
      if (!other.off) Fs += arb * (w.d - other.d);
      if (w.d > s.susp.travel) Fs += 5.5e5 * (w.d - s.susp.travel) + (dd > 0 ? 4000 * dd : 0);
      if (w.d < -s.susp.droop) Fs += 2.5e5 * (w.d + s.susp.droop) + 1500 * dd;
      if (w.d > 0.16) w.d = 0.16;
      else if (w.d < -0.2) w.d = -0.2;
      // ground under the hub
      t.locate(Hx, Hz, w.loc.i, w.loc);
      const li = w.loc.i,
        ld = w.loc.d,
        lat = w.loc.lat;
      const surf = (w.surf = surfaceAt(t, li, lat)),
        sp = SURF_PROPS[surf];
      const gh = groundHeight(t, li, ld, lat),
        gl = (groundHeight(t, li, ld, lat + 0.12) - groundHeight(t, li, ld, lat - 0.12)) / 0.24;
      const gs = t.slopeY[li] + ((t.bank[(li + 1) % t.N] - t.bank[li]) / t.ds) * clamp(lat, -8, 8);
      let nx = -(gs * t.tx[li] + gl * t.tz[li]),
        nz = -(gs * t.tz[li] - gl * t.tx[li]),
        ny = 1;
      {
        const n = 1 / Math.sqrt(nx * nx + nz * nz + 1);
        nx *= n;
        ny = n;
        nz *= n;
      }
      const gy = gh + microHeight(w.loc.s, lat, surf, li, t);
      const r0 = w.off ? 0.13 : w.r0 - (w.punct ? 0.035 : 0) - (w.flat > 0.02 ? w.flat * 0.004 * Math.max(0, Math.cos(w.ang)) : 0);
      const dist = (Hy - gy) * ny;
      let defl = r0 - dist;
      const dv = (defl - w.defl) / dt;
      w.defl = defl;
      let Fz = 0;
      w.contact = defl > 0;
      if (defl > 0) {
        Fz = (w.off ? 3e5 : s.wheel.kt * (w.punct ? 0.35 : 1)) * defl + 500 * clamp(dv, -3, 3);
        if (defl > 0.07) Fz += 1.2e6 * (defl - 0.07);
        if (Fz < 0) Fz = 0;
      }
      w.Fz = Fz;
      w.N[0] = nx;
      w.N[1] = ny;
      w.N[2] = nz;
      sumFz += Fz;
      // unsprung mass along the strut
      const nu = nx * ux + ny * uy + nz * uz;
      w.w += ((Fz * nu - Fs) / w.mu - G * uy) * dt;
      // the strut pushes the body
      this.force(ux * Fs, uy * Fs, uz * Fs, Hx, Hy, Hz);
      w.fs = Fs;
      w.sx = w.sy = w.rho = w.slideV = 0;
      w.Fx = w.Fy = 0;
      const prevU = w.u,
        prevV = w.v;
      if (Fz <= 1 || nu < 0.15) {
        w.u *= 0.98;
        w.v *= 0.98;
        w.bt = 0;
        w.mz = 0;
        w.vx = vF;
        continue;
      }
      nCon++;
      // steering and toe
      const toe = (front ? s.align.toeF : s.align.toeR) * (w.left ? -1 : 1);
      const del = (front ? (w.left ? dL : dR) : 0) + toe + w.bend,
        cs = Math.cos(del),
        sn = Math.sin(del);
      let hxw = lx * sn + fx * cs,
        hyw = ly * sn + fy * cs,
        hzw = lz * sn + fz * cs; // heading
      const dn = hxw * nx + hyw * ny + hzw * nz;
      hxw -= dn * nx;
      hyw -= dn * ny;
      hzw -= dn * nz;
      {
        const n = 1 / Math.sqrt(hxw * hxw + hyw * hyw + hzw * hzw);
        hxw *= n;
        hyw *= n;
        hzw *= n;
      }
      const Lx = ny * hzw - nz * hyw,
        Ly = nz * hxw - nx * hzw,
        Lz = nx * hyw - ny * hxw;
      w.fw[0] = hxw;
      w.fw[1] = hyw;
      w.fw[2] = hzw;
      w.lf[0] = Lx;
      w.lf[1] = Ly;
      w.lf[2] = Lz;
      const Cx = Hx - nx * dist,
        Cy = Hy - ny * dist,
        Cz = Hz - nz * dist;
      w.C[0] = Cx;
      w.C[1] = Cy;
      w.C[2] = Cz;
      const cx = Cx - pos[0],
        cy = Cy - pos[1],
        cz = Cz - pos[2];
      const pvx = vel[0] + wy * cz - wz * cy,
        pvy = vel[1] + wz * cx - wx * cz,
        pvz = vel[2] + wx * cy - wy * cx;
      const Vx = pvx * hxw + pvy * hyw + pvz * hzw,
        Vy = pvx * Lx + pvy * Ly + pvz * Lz;
      w.vx = Vx;
      if (w.off) {
        // bare hub dragging
        const v = Math.hypot(Vx, Vy),
          m = (0.55 * Fz) / Math.max(v, 0.4);
        this.force(-(hxw * Vx + Lx * Vy) * m, -(hyw * Vx + Ly * Vy) * m, -(hzw * Vx + Lz * Vy) * m, Cx, Cy, Cz);
        w.slideV = v;
        w.drag = v;
        continue;
      }
      const re = w.r0 - defl * 0.35,
        Vsx = Vx - w.om * re,
        aVx = Math.abs(Vx);
      const ty = s.tyre,
        lr = Fz / ty.fz0;
      const sigA = ty.sigA * clamp(0.6 + 0.4 * lr, 0.5, 1.8),
        sigK = ty.sigK * clamp(0.6 + 0.4 * lr, 0.5, 1.8);
      w.u = (w.u - Vsx * dt) / (1 + (aVx * dt) / sigK);
      w.v = (w.v - Vy * dt) / (1 + (aVx * dt) / sigA);
      let kap = w.u / sigK,
        tal = w.v / sigA;
      const apk = ty.ap * Math.pow(clamp(lr, 0.15, 4), 0.14) * (surf >= 3 ? 1.9 : 1),
        kpk = ty.kp * Math.pow(clamp(lr, 0.15, 4), 0.08) * (surf >= 3 ? 1.9 : 1);
      let rx1 = kap / kpk,
        ry1 = tal / apk,
        rho = Math.hypot(rx1, ry1);
      if (rho > 6) {
        const q = 6 / rho;
        w.u *= q;
        w.v *= q;
        rx1 *= q;
        ry1 *= q;
        kap *= q;
        tal *= q;
        rho = 6;
      }
      if (aVx < 5) {
        const q = (1 - aVx / 5) * 0.028;
        rx1 -= ((Vsx * q) / (sigK * kpk)) * 0.25;
        ry1 -= ((Vy * q) / (sigA * apk)) * 0.35;
        rho = Math.hypot(rx1, ry1);
      }
      // grip budget
      const Cmp = COMPOUNDS[this.compound];
      const film = (w.film = surf === SURF.GRASS || surf === SURF.GRAVEL ? 0 : env.film(w.loc.s, lat, t));
      const Tm = w.Ts * 0.55 + w.Tc * 0.45;
      let mu = Math.pow(clamp(lr, 0.08, 5), -ty.n) * Cmp.mu * tempGrip(Tm, Cmp.opt, Cmp.win) * wearGrip(w.wear) * env.grip;
      const wetAll = env.wetness || 0;
      mu *= sp.mu + (sp.muWet * sp.mu - sp.mu) * Math.min(1, wetAll * 2.5);
      if (surf <= SURF.RUNOFF || surf === SURF.PIT) mu *= wetGrip(Cmp.tread, film, aVx, w.wear);
      else mu *= 1 + 0.18 * Cmp.tread;
      if (w.punct) mu *= 0.45;
      // camber
      const roll = lx * nx + ly * ny + lz * nz; // body lean relative to the road
      const cam = (front ? this.camF : this.camR) + w.camD + (w.left ? -roll : roll) * 0.55;
      const camOpt = -0.045 * (ry1 * (w.left ? -1 : 1) > 0 ? 1 : 0.2),
        dc = cam - camOpt;
      const muY = ty.mu * mu * (1 - clamp(dc * dc * 9, 0, 0.12)),
        muX = ty.muX * mu * (1 - clamp(cam * cam * 11, 0, 0.12));
      w.cam = cam;
      const fX = mf(this.cLong, rho),
        fY = mf(this.cLat, rho);
      let Fxt = 0,
        Fyt = 0;
      if (rho > 1e-6) {
        Fxt = (muX * Fz * fX * rx1) / rho;
        Fyt = (muY * Fz * fY * ry1) / rho;
      }
      Fyt += (w.left ? 1 : -1) * cam * Fz * 0.55 * Math.max(0, 1 - rho); // camber thrust
      w.sx = kap;
      w.sy = tal;
      w.rho = rho;
      w.Fx = Fxt;
      w.Fy = Fyt;
      w.mu = front ? s.unsprung[0] : s.unsprung[1];
      w.muNow = muY;
      w.slideV = Math.hypot(Vsx, Vy);
      // soft ground ploughs
      let px = 0,
        py = 0;
      const roll0 = (0.012 + (w.punct ? 0.05 : 0)) * Fz * clamp(Vx, -1, 1);
      if (sp.drag) {
        const v = Math.hypot(Vx, Vy),
          q = (sp.drag * Fz * Math.min(1, v / 1.5)) / Math.max(v, 0.2);
        px = -Vx * q;
        py = -Vy * q * 1.5;
      }
      const tx = Fxt + px - roll0,
        tyy = Fyt + py;
      this.force(hxw * tx + Lx * tyy, hyw * tx + Ly * tyy, hzw * tx + Lz * tyy, Cx, Cy, Cz);
      w.tq = -Fxt * re;
      // aligning moment
      const tp = (ty.trail * Math.sqrt(clamp(lr, 0.1, 3))) / Math.pow(1 + 1.3 * rho * rho, 1.6);
      if (front) {
        rackM -= Fyt * (tp + ty.mech);
        rackM += (w.left ? -1 : 1) * (Fxt + px) * 0.012;
      }
      // yaw moment from pneumatic trail
      {
        const mz = -Fyt * tp;
        T[0] += nx * mz;
        T[1] += ny * mz;
        T[2] += nz * mz;
      }
      // heat and wear
      if (opt.heat) {
        const Pslide = Math.abs(Fxt * Vsx) + Math.abs(Fyt * Vy),
          q = Math.min(Pslide, 260e3) * 0.62 * Cmp.heat;
        const wetC = Math.min(1, film * 3),
          hAir = (14 + 2.7 * Math.pow(aVx, 0.8)) * (1 + wetC * 3.2);
        const Csurf = 1900 * Fz0Ratio(ty.fz0),
          Ccore = 11500 * Fz0Ratio(ty.fz0);
        const road = 38 * Math.min(1, lr) * (1 + wetC * 1.5),
          sc = 210;
        w.Ts += ((q - hAir * 0.62 * (w.Ts - env.tAir) - road * (w.Ts - (env.tTrack + 14)) - sc * (w.Ts - w.Tc)) / Csurf) * dt;
        w.Tc += ((sc * (w.Ts - w.Tc) + 0.0105 * Fz * aVx * Cmp.heat - 38 * (w.Tc - env.tAir)) / Ccore) * dt;
        if (opt.wear) {
          const over = Math.max(0, w.Ts - (Cmp.opt + Cmp.win * 0.9)) / 30,
            dry = Cmp.tread > 0 ? 1 + 3.5 * Cmp.tread * (1 - Math.min(1, film * 6)) : 1;
          w.wear = Math.min(
            1,
            w.wear +
              ((Pslide * 1.5e-8 * Cmp.wear * ty.wearK * (1 + over) * dry * opt.wear * dt * 4200) / ty.fz0) * (surf === SURF.GRAVEL ? 2 : 1),
          );
          if (aVx > 6 && Math.abs(w.om) * w.r0 < aVx * 0.12 && surf <= 2)
            w.flat = Math.min(1, w.flat + Fz * aVx * 2.2e-6 * dt * opt.wear * (film > 0.1 ? 0.2 : 1));
          if (w.wear >= 1 && !w.punct && Math.random() < dt * 0.25) {
            w.punct = true;
            this.events.push({ type: 'puncture', wheel: w.i });
          }
        }
      }
    }
    this.grounded = nCon;
    this.ffb = rackM; // N·m about the kingpins

    // ---- drivetrain and brakes -------------------------------------------------
    for (const w of this.wheels) {
      if (!w.off) w.om += (((w.contact ? w.tq || 0 : 0) - w.om * 0.05) / w.I) * dt;
      w.tq = 0;
    }
    let Jc = 0;
    if (ratio !== 0 && cl > 0.001) {
      const wd = ((wRL.om + wRR.om) / 2) * ratio,
        meff = 1 / (1 / E.inertia + (ratio * ratio) / (2 * wRL.I)),
        max = s.clutch * cl * dt;
      Jc = clamp((this.we - wd) * meff, -max, max);
      this.we -= Jc / E.inertia;
      const jw = (Jc * ratio) / 2; // shared between the driven wheels
      wRL.om += (jw / wRL.I) * (Jc * ratio > 0 ? 0.93 : 1);
      wRR.om += (jw / wRR.I) * (Jc * ratio > 0 ? 0.93 : 1);
    }
    {
      // limited-slip differential
      const Tax = Math.abs((Jc / dt) * ratio),
        pw = Jc * ratio > 0,
        Tl = (s.diff.preload + (pw ? this.diffP : this.diffC) * Tax) * dt,
        j = clamp(((wRL.om - wRR.om) * wRL.I) / 2, -Tl, Tl);
      wRL.om -= j / wRL.I;
      wRR.om += j / wRR.I;
    }
    if (this.we < 0) this.we = 0;
    const brk = clamp(inp.brake, 0, 1) * this.press;
    for (const w of this.wheels) {
      if (w.off) continue;
      const share = w.front ? this.bias : 1 - this.bias,
        fade =
          1 -
          0.38 * clamp((w.Tb - (this.spec.brakes.opt + 330)) / 300, 0, 1) -
          0.12 * clamp((160 - w.Tb) / 160, 0, 1) * (s.id === 'formula' ? 1.4 : 0.3);
      let Tb = ((this.brakeTot * share) / 2) * brk * fade;
      if (opt.abs) {
        const kp =
            s.tyre.kp *
            (opt.abs === 2 ? 0.85 : 1.1) *
            (w.front ? 1 : 0.85) *
            Math.sqrt(Math.max(0.04, 1 - Math.min(1, (w.sy / (s.tyre.ap * 1.15)) ** 2))),
          over = Math.max(0, -w.sx - kp) / s.tyre.kp,
          tg = Math.abs(w.vx || 0) < 2.5 ? 1 : clamp(1 - over * 1.3, 0.05, 1);
        w.absF += (tg - w.absF) * Math.min(1, dt / (tg < w.absF ? 0.008 : 0.045));
        Tb *= w.absF;
      } else w.absF = 1;
      if (this.escB && this.escB[w.i]) Tb += this.escB[w.i];
      if (!w.front) Tb += clamp(inp.hand, 0, 1) * this.brakeTot * 0.34;
      if (this.boxed) Tb = 5000;
      const dv = (Tb / w.I) * dt,
        o = w.om;
      if (Math.abs(o) <= dv) w.om = 0;
      else w.om -= sgn(o) * dv;
      const P = Math.abs((((o - w.om) * w.I) / dt) * o);
      w.bt = Tb;
      w.Tb += ((P * 0.92 - (18 + 2.6 * spd) * 0.72 * s.brakes.cool * (w.Tb - env.tAir)) / (s.brakes.cap * (w.front ? 0.42 : 0.3))) * dt;
      w.ang = (w.ang + w.om * dt) % (Math.PI * 2);
    }

    // ---- aerodynamics ------------------------------------------------------------
    {
      const ax = vel[0] - env.windX,
        ay = vel[1],
        az = vel[2] - env.windZ,
        va = Math.hypot(ax, ay, az),
        vf = ax * fx + ay * fy + az * fz;
      if (va > 0.5) {
        const q = 0.5 * env.rho * va,
          D = this.dmg,
          cb = clamp(vf / va, -1, 1),
          eff = cb > 0 ? cb * cb : -0.25 * cb * cb;
        // ride heights at the axles
        const rhF = this.rideF - (wFL.d + wFR.d) / 2 - (wFL.defl + wFR.defl) / 2 + 0.012,
          rhR = this.rideR - (wRL.d + wRR.d) / 2 - (wRL.defl + wRR.defl) / 2 + 0.012;
        this.rhF = rhF;
        this.rhR = rhR;
        const ge = (h, h0) => {
          const x = clamp(1 - h / h0, -1.2, 0.95);
          return 1 + s.aero.ge * (x < 0.7 ? x * 0.55 : 0.385 - (x - 0.7) * 1.4);
        };
        const fD = D.wingF ? 0.28 : 1 - 0.45 * D.front,
          rD = (D.wingR ? 0.38 : 1 - 0.4 * D.rear) * (1 - 0.25 * D.floor);
        const LF = q * va * this.CLAF * ge(rhF, s.susp.rideF) * fD * eff,
          LR = q * va * this.CLAR * ge(rhR, s.susp.rideR) * rD * eff;
        this.dfF = LF;
        this.dfR = LR;
        const zf = s.a,
          zr = -s.b,
          yo = -s.h * 0.4;
        this.force(-ux * LF, -uy * LF, -uz * LF, pos[0] + fx * zf, pos[1] + fy * zf, pos[2] + fz * zf);
        this.force(-ux * LR, -uy * LR, -uz * LR, pos[0] + fx * zr, pos[1] + fy * zr, pos[2] + fz * zr);
        const cd = (this.CDA * (1 + 0.25 * (D.front + D.rear)) - (D.wingR ? s.aero.drag * 0.8 : 0)) * (1 + 1.6 * (1 - cb * cb)),
          hd = 0.06;
        this.force(-ax * q * cd, -ay * q * cd, -az * q * cd, pos[0] + ux * hd, pos[1] + uy * hd, pos[2] + uz * hd);
        this.force(-lx * q * vL * 1.3, -ly * q * vL * 1.3, -lz * q * vL * 1.3, pos[0] - fx * 0.25, pos[1] - fy * 0.25, pos[2] - fz * 0.25);
        T[0] -= wx * va * s.inertia[0] * 0.004;
        T[1] -= wy * va * s.inertia[1] * 0.004;
        T[2] -= wz * va * s.inertia[2] * 0.004;
      }
    }

    this.collide(dt, wx, wy, wz);

    // ---- integrate -----------------------------------------------------------------
    const im = 1 / this.m,
      Fu = (F[0] * ux + F[1] * uy + F[2] * uz) * (1 / this.ms - im);
    const ax = F[0] * im + ux * Fu,
      ay = F[1] * im + uy * Fu - G,
      az = F[2] * im + uz * Fu;
    vel[0] += ax * dt;
    vel[1] += ay * dt;
    vel[2] += az * dt;
    const k = Math.min(1, dt / 0.025),
      gx = ax / G,
      gy = (ay + G) / G,
      gz = az / G;
    this.gLat += (gx * lx + gy * ly + gz * lz - this.gLat) * k;
    this.gLong += (gx * fx + gy * fy + gz * fz - this.gLong) * k;
    this.gVert += (gx * ux + gy * uy + gz * uz - this.gVert) * k;
    const tb0 = R[0] * T[0] + R[3] * T[1] + R[6] * T[2],
      tb1 = R[1] * T[0] + R[4] * T[1] + R[7] * T[2],
      tb2 = R[2] * T[0] + R[5] * T[1] + R[8] * T[2],
      I = this.I;
    const w0 = wb[0],
      w1 = wb[1],
      w2 = wb[2];
    wb[0] += ((tb0 - (I[2] - I[1]) * w1 * w2) / I[0]) * dt;
    wb[1] += ((tb1 - (I[0] - I[2]) * w2 * w0) / I[1]) * dt;
    wb[2] += ((tb2 - (I[1] - I[0]) * w0 * w1) / I[2]) * dt;
    const wm = Math.hypot(wb[0], wb[1], wb[2]);
    if (wm > 25) {
      const q = 25 / wm;
      wb[0] *= q;
      wb[1] *= q;
      wb[2] *= q;
    }
    pos[0] += vel[0] * dt;
    pos[1] += vel[1] * dt;
    pos[2] += vel[2] * dt;
    const q = this.q,
      hx = (wb[0] * dt) / 2,
      hy = (wb[1] * dt) / 2,
      hz = (wb[2] * dt) / 2,
      [qx, qy, qz, qw] = q;
    q[0] = qx + qw * hx + qy * hz - qz * hy;
    q[1] = qy + qw * hy + qz * hx - qx * hz;
    q[2] = qz + qw * hz + qx * hy - qy * hx;
    q[3] = qw - qx * hx - qy * hy - qz * hz;
    const n = 1 / Math.hypot(q[0], q[1], q[2], q[3]);
    q[0] *= n;
    q[1] *= n;
    q[2] *= n;
    q[3] *= n;
    this.updateR();

    // fuel and engine condition
    if (this.engineOn) {
      const Pk = Math.max(0, this.thrEff * lut(E.curve, rpm) * this.we);
      const use = ((Pk * s.burn) / 1e6 + 0.0004) * opt.fuelUse * dt; // litres
      this.fuel -= use;
      this.fuelUsed += use;
      if (this.fuel <= 0) {
        this.fuel = 0;
        this.engineOn = false;
        this.events.push({ type: 'nofuel' });
      }
      const leak = this.dmg.front > 0.55 ? (this.dmg.front - 0.55) * 34 : 0;
      this.engHeat += ((86 + 14 * this.thrEff + leak * 6 - this.engHeat) * dt) / 25;
      if (this.engHeat > 128) this.engHealth = Math.max(0.15, this.engHealth - (this.engHeat - 128) * 0.0006 * dt);
    }
    this.mt = (this.mt || 0) + dt;
    if (this.mt > 0.25) {
      this.mt = 0;
      this.updateMass();
    }
  }

  // Contact points on the bodywork against walls, the pit wall and the ground.
  // Each point is a crushable strut: elastic until it yields, then it stays bent.
  collide(dt, wx, wy, wz) {
    const t = this.track,
      R = this.R,
      pos = this.pos,
      vel = this.vel,
      L = this.loc,
      sc = this._sc || (this._sc = { i: 0, d: 0, lat: 0, s: 0 });
    const li = L.i,
      room = Math.min(t.wallL[li] - L.lat, t.wallR[li] + L.lat),
      isl = t.islands,
      up = R[4];
    let near = room < this.reach + 0.8;
    let island = null;
    for (const w of isl) {
      let s = L.s;
      if (w.s0 < 0 && s > t.length + w.s0 - 8) s -= t.length;
      if (s > w.s0 - 8 && s < w.s1 + 8) {
        const a = Math.min(Math.abs(L.lat - w.d0), Math.abs(L.lat - w.d1));
        if (a < this.reach + 0.8) {
          island = w;
          near = true;
        }
      }
    }
    const gy = groundHeight(t, li, L.d, L.lat),
      low = pos[1] - gy < this.spec.h + 0.02 || up < 0.8 || pos[1] - gy < this.spec.h * 1.25;
    this.wallF = 0;
    this.scrape = 0;
    if (!near && !low) {
      for (const h of this.hull)
        if (h.on) {
          h.on = false;
          h.cb = 0;
        }
      if (this.blow?.hit) this.sendBlow();
      this.wCont = false;
      return;
    }
    const kc = this.spec.dims.open ? 0.62 : 1;
    let peak = 0,
      hit = null;
    const contact = (h, px, py, pz, isWheel) => {
      const rx = px - pos[0],
        ry = py - pos[1],
        rz = pz - pos[2];
      const vx = vel[0] + wy * rz - wz * ry,
        vy = vel[1] + wz * rx - wx * rz,
        vz = vel[2] + wx * ry - wy * rx;
      sc.i = li;
      t.locate(px, pz, li, sc);
      let any = false;
      const push = (nx, ny, nz, pen, wall, mu) => {
        any = true;
        // wall stiffness and yield force, per contact point
        const kw = wall === WALL.TYRE ? 1.2e5 : wall === WALL.ARMCO ? 7e5 : wall === 9 ? 9e5 : 6e6,
          fw = wall === WALL.TYRE ? 3.0e4 * (1 + 5.5 * Math.pow(h.cb / 0.8, 2)) : wall === WALL.ARMCO ? 1.7e5 : 1e9;
        const k0 = 9e5 * h.k * kc,
          ks = (k0 * kw) / (k0 + kw);
        const vn = vx * nx + vy * ny + vz * nz;
        let p = pen - h.cb;
        if (p < 0) {
          h.cb = Math.max(0, pen);
          p = 0;
        }
        let Fn = ks * p;
        if (Fn > fw) {
          h.cb += (Fn - fw) / ks;
          Fn = fw;
        }
        const Fy = (4.2e4 + 2.1e5 * h.c + (h.c > h.cap ? 2.5e6 * (h.c - h.cap) : 0)) * h.k * kc;
        if (Fn > Fy && wall !== 9) {
          const dx = Math.min((Fn - Fy) / ks, Math.max(0, -vn) * dt * 1.2 + 0.0005);
          Fn = Math.min(Fn, Fy + ks * 0.02);
          this.crush(h, wall === WALL.TYRE && isWheel ? dx * 0.22 : dx, nx, ny, nz, isWheel);
        }
        Fn = vn > 0 ? Fn * 0.35 : Fn * (1 + Math.min(0.5, -vn * 0.02));
        if (Fn <= 0) return;
        let tx = vx - vn * nx,
          ty = vy - vn * ny,
          tz = vz - vn * nz;
        const vt = Math.hypot(tx, ty, tz),
          f = (mu * Fn) / Math.max(vt, 0.6);
        this.force(nx * Fn - tx * f, ny * Fn - ty * f, nz * Fn - tz * f, px, py, pz);
        h.F = Fn;
        this.scrape = Math.max(this.scrape, vt * Math.min(1, Fn / 4000));
        if (wall !== 9) this.wallF += Fn;
        if (wall !== 9 && (!hit || Fn > hit.F)) hit = { F: Fn, x: px, y: py, z: pz, nx, ny, nz, vt, vn, wall, zone: h.zone };
      };
      if (near) {
        const i = sc.i,
          lat = sc.lat,
          left = lat > 0,
          W = left ? t.wallL : t.wallR,
          WT = left ? t.wtL : t.wtR;
        const f = Math.abs(sc.d) / t.ds,
          j = sc.d >= 0 ? (i + 1) % t.N : (i + t.N - 1) % t.N,
          wd = W[i] + (W[j] - W[i]) * f,
          pen = Math.abs(lat) - wd;
        if (pen > 0) {
          const sl = (W[(i + 2) % t.N] - W[(i + t.N - 2) % t.N]) / (4 * t.ds),
            sg = left ? 1 : -1; // wall slope
          let nx = -sg * t.tz[i] + sl * t.tx[i],
            nz = sg * t.tx[i] + sl * t.tz[i];
          const n = 1 / Math.hypot(nx, nz);
          const above = py - groundHeight(t, i, sc.d, clamp(lat, -wd, wd)) > 1.25;
          push(nx * n, 0, nz * n, pen, above ? WALL.TYRE : WT[i], WT[i] === WALL.TYRE ? 0.75 : 0.32);
        }
        if (island) {
          let s = sc.s;
          if (island.s0 < 0 && s > t.length / 2) s -= t.length;
          const a = Math.min(island.d0, island.d1),
            b = Math.max(island.d0, island.d1);
          if (s > island.s0 && s < island.s1 && lat > a && lat < b && py - gy < 1.6) {
            const pa = lat - a,
              pb = b - lat,
              pe = s - island.s0,
              px2 = island.s1 - s,
              cS = L.s > t.length / 2 && island.s0 < 0 ? L.s - t.length : L.s;
            const mid = (a + b) / 2,
              i2 = sc.i;
            if (cS < island.s0 && pe < 1.2) push(-t.tx[i2], 0, -t.tz[i2], pe, WALL.TYRE, 0.6);
            else if (cS > island.s1 && px2 < 1.2) push(t.tx[i2], 0, t.tz[i2], px2, WALL.CONCRETE, 0.4);
            else if (L.lat > mid) push(t.tz[i2], 0, -t.tx[i2], pb, WALL.CONCRETE, 0.32);
            else push(-t.tz[i2], 0, t.tx[i2], pa, WALL.CONCRETE, 0.32);
          }
        }
      }
      if (!isWheel && low) {
        const g = groundHeight(t, sc.i, sc.d, sc.lat),
          pen = g - py;
        if (pen > 0) {
          const sf = surfaceAt(t, sc.i, sc.lat),
            soft = sf === SURF.GRASS || sf === SURF.GRAVEL;
          push(
            -t.slopeY[sc.i] * t.tx[sc.i],
            1,
            -t.slopeY[sc.i] * t.tz[sc.i],
            pen,
            h.zone === 'floor' || soft ? 9 : WALL.CONCRETE,
            h.zone === 'floor' ? (soft ? 0.5 : 0.18) : soft ? 0.7 : 0.42,
          );
          if (h.zone === 'floor' && !soft && this.speed > 15) this.spark = { x: px, y: g, z: pz };
        }
      }
      if (!any && h.on) {
        h.cb = 0;
        h.F = 0;
      }
      h.on = any;
    };
    for (const h of this.hull) {
      if (h.zone === 'floor' && !low) continue;
      const p = h.p;
      contact(
        h,
        pos[0] + R[0] * p[0] + R[1] * p[1] + R[2] * p[2],
        pos[1] + R[3] * p[0] + R[4] * p[1] + R[5] * p[2],
        pos[2] + R[6] * p[0] + R[7] * p[1] + R[8] * p[2],
        null,
      );
    }
    if (near)
      for (const w of this.wheels) {
        if (w.off) continue;
        const sx = w.left ? 1 : -1,
          ow = w.wid / 2;
        if (!w.hp)
          w.hp = [0, 1, 2].map(() => ({ o: [0, 0, 0], p: [0, 0, 0], zone: 'wheel', k: 0.55, cap: 0.3, c: 0, cb: 0, on: false, F: 0 }));
        const fw = w.fw,
          st = [0, 0.8, -0.8];
        for (let q = 0; q < 3; q++) {
          const h = w.hp[q],
            e = w.r0 * st[q];
          h.c = 0;
          contact(h, w.P[0] + R[0] * ow * sx + fw[0] * e, w.P[1] + R[3] * ow * sx + fw[1] * e, w.P[2] + R[6] * ow * sx + fw[2] * e, w);
        }
      }
    if (hit) {
      const g = this.wallF / this.m / G;
      this.wCont = true;
      this.hitPt = hit;
      this.peakG = Math.max(this.peakG || 0, g);
      // One event per blow, sent once the force has peaked: at first touch it is still close to nothing.
      // Sliding along stays quiet until something clearly harder comes.
      const B = this.blow || (this.blow = { g: 0, t: 0, hit: null, last: 0 });
      if (B.hit ? g > B.g : g > B.last * 1.3 + (B.last ? 1 : 0)) {
        if (!B.hit) B.t = 0;
        B.g = g;
        B.hit = hit;
      }
      B.t += dt;
      if (B.hit && (g < B.g * 0.8 || B.t > 0.03)) this.sendBlow();
      B.last += (g - B.last) * dt * (g > B.last ? 10 : 5); // follows a steady scrape, not a blow
    } else {
      if (this.blow?.hit) this.sendBlow();
      if (this.blow) this.blow.last = 0;
      this.wCont = false;
    }
  }
  sendBlow() {
    const { g, hit: h } = this.blow;
    this.events.push({
      type: 'impact',
      g,
      F: h.F,
      x: h.x,
      y: h.y,
      z: h.z,
      nx: h.nx,
      ny: h.ny,
      nz: h.nz,
      vt: h.vt,
      vn: h.vn,
      wall: h.wall,
      zone: h.zone,
    });
    this.blow.hit = null;
    this.blow.last = g;
  }

  crush(h, dx, nx, ny, nz, wheel) {
    if (!this.opt.damage) return;
    dx *= this.opt.damage;
    const D = this.dmg,
      R = this.R;
    if (wheel) {
      // suspension takes it
      wheel.hits += dx;
      const side = wheel.left ? 1 : -1;
      if (wheel.hits > 0.035) {
        wheel.bend = clamp(wheel.bend + dx * 0.55 * (wheel.front ? -side : side) * (Math.sin(wheel.i * 7 + 2) > 0 ? 1 : -1), -0.16, 0.16);
        wheel.camD = clamp(wheel.camD - dx * 0.5, -0.25, 0.25);
        this.bent = true;
      }
      if (wheel.hits > (this.spec.dims.open ? 0.2 : 0.42) && !wheel.off) this.loseWheel(wheel);
      else if (wheel.hits > 0.12 && !wheel.punct && Math.sin(wheel.hits * 900) > 0.96) {
        wheel.punct = true;
        this.events.push({ type: 'puncture', wheel: wheel.i });
      }
      return;
    }
    if (h.zone === 'floor') return;
    h.c += dx;
    // move the point inwards, in the body frame
    const bx = R[0] * nx + R[3] * ny + R[6] * nz,
      by = R[1] * nx + R[4] * ny + R[7] * nz,
      bz = R[2] * nx + R[5] * ny + R[8] * nz;
    h.p[0] += bx * dx;
    h.p[1] += by * dx;
    h.p[2] += bz * dx;
    for (const o of this.hull)
      if (o !== h && o.zone === h.zone) {
        const q = Math.hypot(o.o[0] - h.o[0], o.o[1] - h.o[1], o.o[2] - h.o[2]);
        if (q < 0.7) {
          const f = dx * 0.35 * (1 - q / 0.7);
          o.p[0] += bx * f;
          o.p[1] += by * f;
          o.p[2] += bz * f;
          o.c += f * 0.5;
        }
      }
    this.deformed = (this.deformed || 0) + dx;
    if (h.zone in D) D[h.zone] = Math.min(1, D[h.zone] + dx * (h.zone === 'front' ? 0.62 : h.zone === 'rear' ? 0.7 : 0.5));
    D.total = Math.min(1, D.total + dx * 0.12);
    if (h.zone === 'front' && !D.wingF && D.front > (this.spec.dims.open ? 0.14 : 0.5)) {
      D.wingF = true;
      this.events.push({ type: 'detach', part: 'frontWing' });
    }
    if (h.zone === 'rear' && !D.wingR && D.rear > (this.spec.dims.open ? 0.3 : 0.55)) {
      D.wingR = true;
      this.events.push({ type: 'detach', part: 'rearWing' });
    }
    // a front corner hit reaches the suspension behind it
    if (h.zone === 'front' || h.zone === 'rear') {
      const fr = h.zone === 'front',
        w = this.wheels[(fr ? 0 : 2) + (h.o[0] > 0 ? 0 : 1)];
      if (Math.abs(h.o[0]) > this.spec.dims.wid * 0.3 && h.c > 0.22) {
        w.hits += dx * 0.5;
        w.bend = clamp(w.bend - (w.left ? 1 : -1) * dx * 0.12, -0.16, 0.16);
        if (w.hits > (this.spec.dims.open ? 0.2 : 0.42) && !w.off) this.loseWheel(w);
      }
      if (fr && D.front > 0.7) this.engHealth = Math.max(0.3, this.engHealth - dx * 0.2);
      if (!fr && D.rear > 0.8) this.engHealth = Math.max(0.2, this.engHealth - dx * 0.4);
    }
  }
  loseWheel(w) {
    w.off = true;
    w.om = 0;
    this.events.push({ type: 'detach', part: 'wheel', wheel: w.i, vel: this.vel.slice() });
  }
}
const Fz0Ratio = (f) => 0.55 + (0.45 * f) / 4200;
