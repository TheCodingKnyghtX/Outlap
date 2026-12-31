// Lap timing, sectors, live delta, track limits and ghost capture.
const STEP = 5; // metres between delta samples
export class LapTimer {
  constructor(track, car) {
    this.track = track;
    this.car = car;
    this.n = Math.ceil(track.length / STEP) + 1;
    this.laps = [];
    this.best = null;
    this.ref = null;
    this.bestSect = [Infinity, Infinity, Infinity];
    this.sessBest = [Infinity, Infinity, Infinity];
    this.lastS = car.loc.s;
    this.running = false;
    this.t = 0;
    this.delta = null;
    this.events = [];
    this.reset();
  }
  reset() {
    this.running = false;
    this.t = 0;
    this.sect = 0;
    this.sectT = [];
    this.sectStart = 0;
    this.valid = true;
    this.why = '';
    this.trace = new Float32Array(this.n).fill(-1);
    this.frames = [];
    this.fT = 0;
    this.delta = null;
    this.pitted = false;
    this.maxFilm = 0;
    this.travel = 0;
    this.lastS = this.car.loc.s;
    this.vmax = 0;
    this.off = false;
  }
  begin(t0) {
    this.off = false; // check the new lap even when still outside the line
    this.running = true;
    this.t = t0;
    this.sect = 0;
    this.sectT = [];
    this.sectStart = 0;
    this.valid = true;
    this.why = '';
    this.trace.fill(-1);
    this.trace[0] = 0;
    this.frames = [];
    this.fT = 0;
    this.pitted = false;
    this.maxFilm = 0;
    this.travel = 0;
    this.vmax = 0;
  }
  invalidate(why) {
    if (this.running && this.valid) {
      this.valid = false;
      this.why = why;
      this.events.push({ type: 'invalid', why });
    }
  }
  update(dt, inPit, noLimits) {
    const c = this.car,
      t = this.track,
      L = t.length,
      s = c.loc.s;
    let ds = s - this.lastS;
    if (ds < -L / 2) ds += L;
    else if (ds > L / 2) ds -= L;
    const crossed = this.lastS > L * 0.75 && s < L * 0.25 && ds > 0,
      back = this.lastS < L * 0.25 && s > L * 0.75 && ds < 0;
    this.travel += ds;
    if (this.running) {
      this.t += dt;
      this.vmax = Math.max(this.vmax, c.fwdSpeed);
      this.maxFilm = Math.max(this.maxFilm, c.wheels[0].film);
      if (inPit) this.pitted = true;
      // four wheels over the white line
      let all = !inPit && !noLimits;
      for (const w of c.wheels) {
        const q = w.loc,
          a = Math.abs(q.lat),
          h = q.lat > 0 ? t.hwL[q.i] : t.hwR[q.i];
        if (a < h + 0.12) {
          all = false;
          break;
        }
      }
      if (all && !this.off) {
        this.off = true;
        this.invalidate('Track limits');
      } else if (!all) this.off = false;
      const f = ds !== 0 ? dt * (ds > 0 ? 1 : 0) : 0;
      if (!crossed && !back) {
        const a = Math.floor(s / STEP);
        if (this.trace[a] < 0 && a < this.n) this.trace[a] = this.t;
      }
      if (this.ref) {
        const u = s / STEP,
          a = Math.floor(u),
          r0 = this.ref[a],
          r1 = this.ref[a + 1];
        if (r0 >= 0 && r1 >= 0) this.delta = this.t - (r0 + (r1 - r0) * (u - a));
      }
      if (this.sect < 2 && s >= t.sectors[this.sect] && this.lastS < t.sectors[this.sect] && ds > 0) this.endSector(this.t);
      // ghost frames at 20 Hz
      if (this.t >= this.fT) {
        this.fT = this.t + 0.05;
        this.capture();
      }
      if (this.t > 900) {
        this.reset();
      }
    }
    if (crossed) {
      const over = (s / Math.max(ds, 1e-6)) * dt; // time since the line
      if (this.running && this.travel > L * 0.9) {
        if (this.sect === 2) this.finish(this.t - over);
        else this.begin(over);
      }
      if (!this.running || this.travel > L * 0.5 || this.travel < 0) this.begin(over);
      else this.travel = 0;
    } else if (back) {
      this.reset();
    }
    this.lastS = s;
  }
  capture() {
    const c = this.car;
    this.frames.push([
      this.t,
      c.pos[0],
      c.pos[1],
      c.pos[2],
      c.q[0],
      c.q[1],
      c.q[2],
      c.q[3],
      c.delta,
      c.input.throttle,
      c.input.brake,
      c.gear,
      c.fwdSpeed,
      c.rpm,
    ]);
  }
  endSector(t) {
    const d = t - this.sectStart,
      i = this.sect,
      pb = this.bestSect[i];
    this.sectT.push(d);
    this.sectStart = t;
    const color = !this.valid ? 'none' : d <= pb + 1e-6 ? (this.refSect ? (d < this.refSect[i] ? 'purple' : 'green') : 'purple') : 'yellow';
    this.events.push({ type: 'sector', i, t: d, color, diff: Number.isFinite(pb) ? d - pb : null, delta: this.delta });
    if (this.valid && d < pb) this.bestSect[i] = d;
    this.sect++;
  }
  finish(t) {
    this.endSector(t);
    this.capture();
    const lap = {
      n: this.laps.length + 1,
      time: t,
      sect: this.sectT.slice(),
      valid: this.valid && !this.pitted,
      why: this.pitted ? 'Pit stop' : this.why,
      frames: this.frames,
      trace: this.trace.slice(),
      wet: this.maxFilm > 0.06,
      compound: this.car.compound,
      vmax: this.vmax,
      fuel: this.car.fuel,
    };
    lap.trace[this.n - 1] = t;
    for (let i = 1; i < this.n; i++) if (lap.trace[i] < 0) lap.trace[i] = lap.trace[i - 1];
    this.laps.push(lap);
    const pb = lap.valid && (!this.best || t < this.best.time);
    if (pb) this.best = lap;
    this.events.push({ type: 'lap', lap, pb });
    this.last = lap;
  }
}
// ghosts are packed into int16 so that they fit in browser storage
export function packGhost(lap, hz = 10) {
  const F = lap.frames,
    dt = 1 / hz,
    n = Math.floor(lap.time / dt) + 1,
    A = new Int16Array(n * 9);
  let j = 0;
  for (let k = 0; k < n; k++) {
    const T = k * dt;
    while (j < F.length - 2 && F[j + 1][0] < T) j++;
    const a = F[j],
      b = F[Math.min(j + 1, F.length - 1)],
      u = b[0] > a[0] ? Math.min(1, Math.max(0, (T - a[0]) / (b[0] - a[0]))) : 0,
      m = (i) => a[i] + (b[i] - a[i]) * u,
      o = k * 9;
    A[o] = Math.round(m(1) * 20);
    A[o + 1] = Math.round(m(2) * 100);
    A[o + 2] = Math.round(m(3) * 20);
    const sg = a[4] * b[4] + a[5] * b[5] + a[6] * b[6] + a[7] * b[7] < 0 ? -1 : 1;
    for (let q = 0; q < 4; q++) A[o + 3 + q] = Math.round((a[4 + q] + (b[4 + q] * sg - a[4 + q]) * u) * 32000);
    A[o + 7] = Math.round(m(8) * 10000);
    A[o + 8] = (Math.round(a[9] * 100) << 8) | Math.round(a[10] * 100);
  }
  const u8 = new Uint8Array(A.buffer);
  let s = '';
  for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return { time: lap.time, sect: lap.sect, hz, n, data: btoa(s), compound: lap.compound };
}
export function unpackGhost(g) {
  const s = atob(g.data),
    u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return Object.assign({}, g, { a: new Int16Array(u8.buffer) });
}
export function sampleGhost(g, T, out) {
  const u = Math.min(g.n - 1.001, Math.max(0, T * g.hz)),
    k = Math.floor(u),
    f = u - k,
    A = g.a,
    o = k * 9,
    p = o + 9,
    o0 = Math.max(0, k - 1) * 9,
    p1 = Math.min(g.n - 1, k + 2) * 9;
  const cr = (i, q) => {
    const a = A[o0 + i],
      b = A[o + i],
      c = A[p + i],
      d = A[p1 + i];
    return (b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))) / q;
  };
  out.x = cr(0, 20);
  out.y = cr(1, 100);
  out.z = cr(2, 20);
  let sg = 0;
  for (let q = 3; q < 7; q++) sg += A[o + q] * A[p + q];
  sg = sg < 0 ? -1 : 1;
  const qx = A[o + 3] + (A[p + 3] * sg - A[o + 3]) * f,
    qy = A[o + 4] + (A[p + 4] * sg - A[o + 4]) * f,
    qz = A[o + 5] + (A[p + 5] * sg - A[o + 5]) * f,
    qw = A[o + 6] + (A[p + 6] * sg - A[o + 6]) * f,
    l = Math.hypot(qx, qy, qz, qw) || 1;
  out.qx = qx / l;
  out.qy = qy / l;
  out.qz = qz / l;
  out.qw = qw / l;
  out.steer = (A[o + 7] + (A[p + 7] - A[o + 7]) * f) / 10000;
  out.thr = (A[o + 8] >> 8) / 100;
  out.brk = (A[o + 8] & 255) / 100;
  out.done = T > g.time;
  return out;
}
// distance-indexed reference times for a ghost, used for the live delta
export function ghostTrace(g, track) {
  const n = Math.ceil(track.length / STEP) + 1,
    tr = new Float32Array(n).fill(-1),
    o = {},
    L = { i: -1, d: 0, lat: 0, s: 0 };
  tr[0] = 0;
  let last = 0, prevS = 0, prevT = 0;
  for (let T = 0; T < g.time; T += 0.02) {
    sampleGhost(g, T, o);
    track.locate(o.x, o.z, L.i, L);
    if (T < 2 && L.s > track.length / 2) continue;
    if (T > g.time - 2 && L.s < track.length / 2) break;
    const a = Math.floor(L.s / STEP);
    // Use the crossing between samples, not the following 20 ms tick.
    while (last < a && last < n - 1) {
      last++;
      tr[last] = prevT + ((T - prevT) * (last * STEP - prevS)) / (L.s - prevS);
    }
    prevS = L.s;
    prevT = T;
  }
  for (let i = last + 1; i < n; i++) tr[i] = g.time;
  return tr;
}
export const fmt = (t, d = 3) => {
  if (t == null || !Number.isFinite(t)) return '–:––.–––';
  const m = Math.floor(t / 60),
    s = t - m * 60;
  return `${m}:${s.toFixed(d).padStart(3 + d, '0')}`;
};
export const fmtDelta = (d, n = 2) => (d == null ? '' : (d < 0 ? '−' : '+') + Math.abs(d).toFixed(n));
