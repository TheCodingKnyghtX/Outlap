// What happened in the last three minutes: 30 frames a second, plus every event, and a stand-in
// car that is played back from them. The stand-in has the same field names as sim/car.js, so
// smoke, sound, crew and cockpit need no second version of their code for replays.
const HZ = 30,
  MAX = HZ * 180;
export const PIT = ['none', 'service', 'left', 'done'];
// one float each, blended between two frames
const SMOOTH = [
  ...['px', 'py', 'pz', 'qx', 'qy', 'qz', 'qw', 'vx', 'vy', 'vz'],
  ...['delta', 'thrEff', 'throttle', 'brake', 'clutch', 'rpm', 'fwdSpeed', 'latSpeed', 'gLat', 'gLong', 'gVert'],
  ...['clutchE', 'engHealth', 'engHeat', 'scrape', 'fuel', 'burn', 'pitT', 'pitDist', 'lapT', 'gap'],
];
// one float each, taken from the earlier frame
const STEP = [
  ...['gear', 'gearTarget', 'shiftT', 'shiftDur', 'crankT', 'leverFrom', 'leverTo', 'leverP'],
  ...['flags', 'pit', 'scr', 'sx', 'sy', 'sz', 'snx', 'snz'],
];
const WHEEL = ['d', 'om', 'rho', 'slideV', 'Fz', 'film', 'Tb', 'bend', 'camD', 'code'];
const NS = SMOOTH.length,
  NC = NS + STEP.length,
  NW = WHEEL.length,
  FR = NC + NW * 4;
const I = Object.fromEntries([...SMOOTH, ...STEP].map((k, i) => [k, i]));
const FLAG = {
  engineOn: 1,
  tcOn: 2,
  absOn: 4,
  limiter: 8,
  pitLimiter: 16,
  inLane: 32,
  running: 64,
  hasGap: 128,
  stalled: 256,
  shiftUp: 512,
};
// nothing to see or hear in a replay
const SKIP = new Set(['lap', 'sector', 'invalid', 'start', 'refuse', 'speeding', 'pitIn', 'pitOut', 'nofuel']);

export class Recorder {
  constructor() {
    this.a = new Float32Array(FR * MAX);
    this.at = new Float64Array(MAX); // time of each frame; float32 would get coarse in a long run
    this.reset();
  }
  reset(compound) {
    this.n = 0;
    this.t = 0;
    this.next = 0;
    this.ev = [];
    this.scr = null;
    this.burn = this.steps = 0;
    this.base = { compound, lost: new Set(), hull: null, service: null };
    this.finalD = 0;
  }
  // called after every physics step
  tick(dt, c, ses, scr) {
    for (const e of ses.events) this.event(e, c.vel); // here and not once per screen frame: events and frames must agree
    this.t += dt;
    this.finalD = c.finalD;
    this.burn += c.burn;
    this.steps++;
    if (scr) this.scr = scr;
    if (this.t < this.next) return;
    this.next = this.t + 1 / HZ;
    const k = this.n++ % MAX,
      o = k * FR,
      a = this.a,
      P = ses.pit,
      T = ses.timer,
      put = (n, v) => (a[o + I[n]] = v);
    this.at[k] = this.t;
    a.set(c.pos, o);
    a.set(c.q, o + 3);
    a.set(c.vel, o + 7);
    for (let i = I.delta; i < I.clutch; i++) a[o + i] = c[SMOOTH[i]] ?? 0;
    put('throttle', c.input.throttle);
    put('brake', c.input.brake);
    put('clutch', c.input.clutch);
    for (let i = I.rpm; i < I.pitT; i++) a[o + i] = c[SMOOTH[i]] ?? 0;
    put('burn', this.burn / this.steps); // the limiter and shifts cut in and out much faster than 30 times a second
    this.burn = this.steps = 0;
    put('pitT', P.t);
    put('pitDist', P.dist ?? 0);
    put('lapT', T.t);
    put('gap', T.delta ?? 0);
    put('gear', c.gear);
    put('gearTarget', c.gearTarget);
    put('shiftT', c.shiftT);
    put('shiftDur', c.shiftDur);
    put('crankT', c.crankT);
    put('leverFrom', c.lever.from);
    put('leverTo', c.lever.to);
    put('leverP', c.lever.p);
    put('pit', PIT.indexOf(P.state));
    let f = 0,
      abs = false;
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i],
        q = o + NC + i * NW;
      for (let j = 0; j < NW - 1; j++) a[q + j] = w[WHEEL[j]] || 0;
      a[q + NW - 1] = w.surf + (w.contact ? 16 : 0) + (w.off ? 32 : 0) + (w.punct ? 64 : 0);
      if (w.absF < 0.92) abs = true;
    }
    if (c.engineOn) f |= FLAG.engineOn;
    if (c.tcOn) f |= FLAG.tcOn;
    if (c.stalled) f |= FLAG.stalled;
    if (c.shiftUp) f |= FLAG.shiftUp;
    if (abs && c.input.brake > 0.1) f |= FLAG.absOn;
    if (c.limiterT > 0) f |= FLAG.limiter;
    if (c.pitLimiter) f |= FLAG.pitLimiter;
    if (P.inLane) f |= FLAG.inLane;
    if (T.running) f |= FLAG.running;
    if (T.delta != null) f |= FLAG.hasGap;
    put('flags', f);
    const s = this.scr;
    put('scr', s ? s.wall : -1);
    if (s) a.set([s.x, s.y, s.z, s.nx, s.nz], o + I.sx);
    this.scr = null;
  }
  // e is any event with a type; v is the car's velocity at that moment
  event(e, v) {
    if (e.rec || SKIP.has(e.type)) return;
    e.rec = true; // the game hands over the same event again when it draws the frame
    this.ev.push({ ...e, t: this.t, v: v.slice() });
    // forget what no replay can reach any more, but keep what it did to the car
    if (this.ev.length > 600) {
      const t0 = this.first(),
        n = this.ev.findIndex((x) => x.t >= t0);
      for (const x of this.ev.splice(0, n < 0 ? this.ev.length : n)) fold(this.base, x);
    }
  }
  // time of the oldest frame that is still there
  first() {
    return this.n > MAX ? this.at[this.n % MAX] : this.n ? this.at[0] : 0;
  }
  // the state of the car just before time t: { compound, lost (parts, and wheels by number), hull, service }
  stateAt(t) {
    const s = { ...this.base, lost: new Set(this.base.lost) };
    for (const e of this.ev) {
      if (e.t >= t) break;
      fold(s, e);
    }
    return s;
  }
  // a replay of the last `sec` seconds, or null when there is too little to show
  play(sec, spec) {
    const n = Math.min(this.n, MAX);
    return n < HZ ? null : new Player(this, Math.max(this.first(), this.t - sec), spec);
  }
}
function fold(s, e) {
  if (e.type === 'detach') s.lost.add(e.part === 'wheel' ? e.wheel : e.part);
  else if (e.type === 'dent') s.hull = e.hull;
  else if (e.type === 'service') s.service = e;
  else if (e.type === 'newTyres' || e.type === 'recover' || e.type === 'repaired') {
    for (let i = 0; i < 4; i++) s.lost.delete(i);
    if (e.compound) s.compound = e.compound;
    if (e.type === 'repaired') {
      s.lost.clear();
      s.hull = null;
    }
  }
}

class Player {
  constructor(rec, t0, spec) {
    this.rec = rec;
    this.t0 = t0;
    this.t1 = rec.t;
    this.speed = 1;
    let k = Math.max(0, rec.n - MAX);
    while (k < rec.n - 2 && rec.at[(k + 1) % MAX] <= t0) k++;
    this.k0 = k;
    this.ev = rec.ev.filter((e) => e.t >= t0);
    const wheel = (i) => ({
      i,
      front: i < 2,
      left: i % 2 === 0,
      wid: i < 2 ? spec.wheel.wF : spec.wheel.wR,
      r0: i < 2 ? spec.wheel.rF : spec.wheel.rR,
      ang: 0,
      wear: 0,
      C: [0, 0, 0],
      P: [0, 0, 0],
      lf: [1, 0, 0],
      fw: [0, 0, 1],
    });
    this.car = {
      replay: true,
      spec,
      pos: [0, 0, 0],
      vel: [0, 0, 0],
      q: [0, 0, 0, 1],
      R: new Float64Array(9),
      input: { steer: 0, throttle: 0, brake: 0, clutch: 0, hand: 0 },
      redline: spec.engine.red,
      finalD: rec.finalD || spec.final,
      wheels: [0, 1, 2, 3].map(wheel),
      loc: { i: -1, d: 0, lat: 0, s: 0 },
      lever: { from: 0, to: 0, p: 1 },
      scr: null,
      scrBuf: { x: 0, y: 0, z: 0, nx: 0, nz: 0, wall: 0 },
    };
    this.pit = { state: 'none', t: 0, dist: 0, inLane: false, times: null, total: 0, penalty: 0, order: {} };
    this.timer = { running: false, t: 0, delta: null };
    this.rewind();
  }
  rewind() {
    this.t = this.t0;
    this.k = this.k0;
    this.e = 0;
    this.start = this.rec.stateAt(this.t0);
    this.service(this.start.service);
    this.car.compound = this.start.compound;
    this.read(0);
  }
  service(e) {
    if (e) Object.assign(this.pit, { times: e.times, total: e.total, penalty: e.penalty, order: e.order });
  }
  // move on by dt seconds of real time; returns false at the end
  step(dt) {
    const h = dt * this.speed;
    this.t += h;
    if (this.t > this.t1 - 0.05) return false;
    this.read(h);
    return true;
  }
  // the next event that is due, or null
  due() {
    const e = this.ev[this.e];
    if (!e || e.t > this.t) return null;
    this.e++;
    if (e.type === 'service') this.service(e);
    if (e.compound) this.car.compound = e.compound;
    return e;
  }
  read(h) {
    const { rec, car: c, pit: P } = this,
      { a, at } = rec;
    while (this.k < rec.n - 2 && at[(this.k + 1) % MAX] < this.t) this.k++;
    const i0 = this.k % MAX,
      i1 = (this.k + 1) % MAX,
      o = i0 * FR,
      p = i1 * FR,
      gap = at[i1] - at[i0];
    // back to track, or a new start: jump, do not glide across the infield
    const far = Math.hypot(a[p] - a[o], a[p + 1] - a[o + 1], a[p + 2] - a[o + 2]) > 6 + 200 * gap,
      u = far ? 0 : Math.min(1, Math.max(0, (this.t - at[i0]) / Math.max(1e-4, gap))),
      L = (n) => a[o + I[n]] + (a[p + I[n]] - a[o + I[n]]) * u;
    if (Math.hypot(a[o] - c.pos[0], a[o + 2] - c.pos[2]) > 20) c.loc.i = -1; // the search for the place on the circuit starts afresh
    for (let i = 0; i < 3; i++) {
      c.pos[i] = a[o + i] + (a[p + i] - a[o + i]) * u;
      c.vel[i] = a[o + 7 + i] + (a[p + 7 + i] - a[o + 7 + i]) * u;
    }
    let dot = 0,
      len = 0;
    for (let i = 3; i < 7; i++) dot += a[o + i] * a[p + i];
    for (let i = 0; i < 4; i++) {
      c.q[i] = a[o + 3 + i] * (1 - u) + a[p + 3 + i] * (dot < 0 ? -u : u);
      len += c.q[i] * c.q[i];
    }
    len = Math.sqrt(len) || 1;
    for (let i = 0; i < 4; i++) c.q[i] /= len;
    const [x, y, z, w] = c.q,
      R = c.R;
    R[0] = 1 - 2 * (y * y + z * z);
    R[1] = 2 * (x * y - w * z);
    R[2] = 2 * (x * z + w * y);
    R[3] = 2 * (x * y + w * z);
    R[4] = 1 - 2 * (x * x + z * z);
    R[5] = 2 * (y * z - w * x);
    R[6] = 2 * (x * z - w * y);
    R[7] = 2 * (y * z + w * x);
    R[8] = 1 - 2 * (x * x + y * y);
    for (let i = I.delta; i < I.throttle; i++) c[SMOOTH[i]] = L(SMOOTH[i]);
    for (let i = I.rpm; i < I.pitT; i++) c[SMOOTH[i]] = L(SMOOTH[i]);
    c.input.throttle = L('throttle');
    c.input.brake = L('brake');
    c.input.clutch = L('clutch');
    c.we = (c.rpm * Math.PI) / 30;
    c.speed = Math.hypot(c.vel[0], c.vel[1], c.vel[2]);
    const S = (n) => a[o + I[n]],
      f = S('flags');
    c.gear = S('gear');
    c.gearTarget = S('gearTarget');
    c.shiftT = S('shiftT');
    c.shiftDur = S('shiftDur');
    c.crankT = S('crankT');
    c.lever.from = S('leverFrom');
    c.lever.to = S('leverTo');
    // the lever moves on between two frames, a change is only a handful of them long
    c.lever.p = S('leverP') < 1 && a[p + I.leverP] >= S('leverP') ? L('leverP') : S('leverP');
    c.engineOn = !!(f & FLAG.engineOn);
    c.tcOn = !!(f & FLAG.tcOn);
    c.stalled = !!(f & FLAG.stalled);
    c.shiftUp = !!(f & FLAG.shiftUp);
    c.absOn = !!(f & FLAG.absOn);
    c.limiterT = f & FLAG.limiter ? 0.02 : 0;
    c.pitLimiter = !!(f & FLAG.pitLimiter);
    P.inLane = !!(f & FLAG.inLane);
    P.state = P.times ? PIT[S('pit')] : 'none';
    // the clock restarts at each stop, so it must not be blended across the start of one
    P.t = a[p + I.pitT] < S('pitT') ? S('pitT') : L('pitT');
    P.dist = L('pitDist');
    c.boxed = P.state === 'service';
    this.timer.running = !!(f & FLAG.running);
    this.timer.t = a[p + I.lapT] < S('lapT') ? S('lapT') : L('lapT');
    this.timer.delta = f & FLAG.hasGap ? L('gap') : null;
    if (S('scr') >= 0) {
      const s = (c.scr = c.scrBuf);
      s.wall = S('scr');
      s.x = S('sx');
      s.y = S('sy');
      s.z = S('sz');
      s.nx = S('snx');
      s.nz = S('snz');
    } else c.scr = null;
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i],
        q = NC + i * NW;
      for (let j = 0; j < NW - 1; j++) w[WHEEL[j]] = a[o + q + j] + (a[p + q + j] - a[o + q + j]) * u;
      const code = a[o + q + NW - 1];
      w.surf = code & 15;
      w.contact = !!(code & 16);
      w.off = !!(code & 32);
      w.punct = !!(code & 64);
      w.ang = (w.ang + w.om * h) % (Math.PI * 2);
    }
  }
}
