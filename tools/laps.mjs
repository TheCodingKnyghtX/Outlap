import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Car } from '../src/sim/car.js';
import { Controls, LineDriver } from '../src/sim/driver.js';
export function runLap(track, id, grip, o = {}) {
  const spec = CARS[id],
    c = new Car(spec, track, o.env, { abs: 1, tc: 1, wear: 1, compound: o.compound, setup: o.setup, damage: 1 });
  const k = new Controls(c, { autoGear: true }),
    b = new LineDriver(c, grip);
  if (o.mult) b.build(o.mult);
  c.place(track.length - 300, 0, 40);
  const dt = 0.001;
  let t = 0,
    laps = [],
    start = -1,
    last = c.loc.s,
    off = 0,
    maxB = 0,
    maxE = 0,
    log = [],
    gl = 0,
    br = 0,
    where = [],
    temps = [],
    n = 0,
    vmin = 99,
    vmax = 0;
  while (laps.length < (o.laps || 2) && t < (o.max || 400)) {
    k.update(dt, b.drive(dt));
    c.step(dt);
    t += dt;
    const s = c.loc.s;
    if (last > track.length * 0.9 && s < track.length * 0.1) {
      if (start >= 0) laps.push(t - start);
      start = t;
    }
    last = s;
    if (start >= 0) {
      const i = c.loc.i,
        all = c.wheels.every((w) => {
          const l = w.loc.lat;
          return l > 0 ? l > track.hwL[w.loc.i] + 0.1 : -l > track.hwR[w.loc.i] + 0.1;
        });
      if (all) {
        off += dt;
        if (where.length < 12 && (!where.length || Math.abs(where[where.length - 1] - s) > 30)) where.push(s | 0);
      }
      const be = Math.abs(Math.atan2(c.latSpeed, Math.max(3, c.fwdSpeed)));
      if (be > maxB) maxB = be;
      maxE = Math.max(maxE, Math.abs(b.err));
      gl = Math.max(gl, Math.abs(c.gLat));
      br = Math.max(br, -c.gLong);
      vmin = Math.min(vmin, c.fwdSpeed);
      vmax = Math.max(vmax, c.fwdSpeed);
      if (o.trace && n++ % 200 === 0)
        log.push(
          [
            s | 0,
            (c.fwdSpeed * 3.6) | 0,
            (b.v[Math.floor(s / track.line.step) % track.line.n] * 3.6) | 0,
            b.err.toFixed(1),
            (be * 57).toFixed(1),
            c.gear,
            c.input.throttle.toFixed(1),
            c.input.brake.toFixed(1),
            c.gLat.toFixed(1),
          ].join('\t'),
        );
    }
    if (Math.abs(c.pos[1]) > 500 || Number.isNaN(c.pos[0])) {
      return { err: 'NaN/fly', t, s: last };
    }
    if (c.speed < 1 && t > 5) {
      return { err: 'stopped', t, s: last, dmg: c.dmg.total, laps };
    }
  }
  return {
    laps,
    off,
    where,
    maxB: maxB * 57.3,
    maxE,
    gl,
    br,
    dmg: c.dmg.total,
    Ts: c.wheels.map((w) => w.Ts | 0),
    Tc: c.wheels.map((w) => w.Tc | 0),
    wear: c.wheels.map((w) => +w.wear.toFixed(3)),
    Tb: c.wheels.map((w) => w.Tb | 0),
    fuel: c.fuelUsed,
    vmin: vmin * 3.6,
    vmax: vmax * 3.6,
    log,
  };
}
if (process.argv[1].endsWith('laps.mjs')) {
  const tid = process.argv[2] || 'kestrel',
    t = buildTrack(TRACKS[tid]);
  for (const id of (process.argv[3] || 'gt,formula,club').split(','))
    for (const g of (process.argv[4] || '0.8,0.9,1.0').split(',').map(Number)) {
      const r = runLap(t, id, g, { trace: process.argv[5] === 'trace' });
      if (r.err) console.log(id, g, r);
      else
        console.log(
          id,
          g,
          'laps',
          r.laps.map((x) => x.toFixed(2)).join(' '),
          'off',
          r.off.toFixed(1),
          r.where.join(','),
          'β',
          r.maxB.toFixed(0),
          'err',
          r.maxE.toFixed(1),
          'g',
          r.gl.toFixed(1),
          r.br.toFixed(1),
          'v',
          r.vmin | 0,
          r.vmax | 0,
          'Ts',
          r.Ts.join('/'),
          'Tc',
          r.Tc.join('/'),
          'wear',
          r.wear.join('/'),
          'Tb',
          r.Tb.join('/'),
          'fuel',
          r.fuel.toFixed(1),
          'dmg',
          r.dmg.toFixed(2),
        );
      if (r.log && process.argv[5] === 'trace') console.log(r.log.join('\n'));
    }
}
