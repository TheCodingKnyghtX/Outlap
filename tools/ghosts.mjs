// Finds a quick, repeatable reference lap for each car and circuit by raising the
// target speed corner by corner until the car runs out of grip.
import { writeFileSync } from 'fs';
import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Session } from '../src/sim/session.js';
import { LineDriver } from '../src/sim/driver.js';
import { packGhost, fmt } from '../src/sim/timing.js';
const out = {};
const only = process.argv[2];
const ITER = +(process.argv[3] || 34);
for (const tid in TRACKS) {
  const t = buildTrack(TRACKS[tid]),
    l = t.line,
    nR = t.corners.length;
  const reg = new Int16Array(l.n);
  for (let i = 0; i < l.n; i++) {
    const s = i * l.step;
    let best = 0,
      bd = 1e9;
    t.corners.forEach((c, k) => {
      let d = (((c.mid - s) % t.length) + t.length) % t.length;
      if (d > t.length - 60) d = t.length - d;
      if (d < bd) {
        bd = d;
        best = k;
      }
    });
    reg[i] = best;
  }
  for (const id in CARS) {
    if (only && only !== id && only !== tid) continue;
    const sc = new Float64Array(nR).fill(1),
      st = new Float64Array(nR).fill(0.022);
    let best = null;
    for (let it = 0; it < ITER; it++) {
      const s = new Session({
          track: t,
          spec: CARS[id],
          weather: 'clear',
          tod: 'midday',
          seed: 7,
          compound: 'medium',
          fuel: Math.min(20, CARS[id].fuelStart),
          aids: { abs: 1, tc: 1, esc: 0, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoLimiter: true, steerHelp: 0 },
        }),
        c = s.car,
        L = new LineDriver(c, 0.86);
      for (const w of c.wheels) {
        w.Ts = w.Tc = 88;
      }
      const m = new Float64Array(l.n);
      for (let i = 0; i < l.n; i++) m[i] = sc[reg[i]];
      for (let p = 0; p < 6; p++) for (let i = 0; i < l.n; i++) m[i] = (m[(i + l.n - 1) % l.n] + 2 * m[i] + m[(i + 1) % l.n]) / 4;
      L.build(m);
      s.auto = L;
      const bad = new Float64Array(nR);
      let lap = null,
        T = 0;
      while (!lap && T < 190) {
        s.update(0.001, null);
        T += 0.001;
        const k = Math.floor(c.loc.s / l.step) % l.n,
          r = reg[k];
        if (Math.round(T * 1000) % 10 === 0) {
          const b = Math.abs(Math.atan2(c.latSpeed, Math.max(6, c.fwdSpeed))),
            hw = c.loc.lat > 0 ? t.hwL[c.loc.i] : t.hwR[c.loc.i],
            over = Math.abs(c.loc.lat) - hw + 0.75;
          bad[r] = Math.max(
            bad[r],
            Math.max(0, b - 0.11) * 12,
            Math.max(0, Math.abs(L.err) - 1.25) * 1.2,
            Math.max(0, over - (t.def.street ? 0.25 : 0.55)) * 3,
            Math.max(0, c.fwdSpeed - L.v[k] - 3.5) * 0.25,
          );
        }
        for (const e of s.events.splice(0)) {
          if (e.type === 'lap') lap = e.lap;
          if (e.type === 'impact') {
            bad[r] = 9;
          }
        }
        if (c.speed < 1 && T > 4) {
          bad[r] = 9;
          break;
        }
        if (bad.some((x) => x >= 9)) break;
      }
      if (lap && lap.valid && (!best || lap.time < best.time)) best = lap;
      let first = true;
      for (let r = 0; r < nR; r++) {
        if (bad[r] > 0) {
          sc[r] *= 1 - Math.min(0.05, 0.008 + bad[r] * 0.012);
          st[r] = Math.max(0.003, st[r] * 0.45);
        } else if (lap) {
          sc[r] *= 1 + st[r];
        }
      }
    }
    if (!best) {
      console.log(tid, id, 'no lap');
      continue;
    }
    out[`${tid}.${id}`] = packGhost(best, 10);
    console.log(
      tid,
      id,
      fmt(best.time),
      best.sect.map((x) => x.toFixed(2)).join(' '),
      'vmax',
      (best.vmax * 3.6).toFixed(0),
      'scales',
      [...sc].map((x) => x.toFixed(2)).join(' '),
    );
  }
}
if (!only) writeFileSync('src/refs.js', 'export const REFS = ' + JSON.stringify(out) + ';\n');
console.log('done');
