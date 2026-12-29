import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Car } from '../src/sim/car.js';
import { Controls } from '../src/sim/driver.js';
const dt = 0.001;
// flat test pad: a giant straight track
const flat = buildTrack({
  name: 'pad',
  clockwise: true,
  width: 400,
  line: 10,
  street: false,
  segments: [
    { t: 'S', len: 6000, free: true },
    { t: 'C', r: 900, a: -90 },
    { t: 'S', len: 3000, free: true },
    { t: 'C', r: 900, a: -90 },
    { t: 'S', len: 5000 },
    { t: 'C', r: 900, a: -90 },
    { t: 'S', len: 3000 },
    { t: 'C', r: 900, a: 0, auto: true },
    { t: 'S', len: 10 },
  ],
  elev: [
    [0, 0.5, 0],
    [4, 0.5, 0],
  ],
  pit: { entry: 5, taper: 2, exit: 5, box: 0, speed: 80 },
});
flat.islands = [];
flat.wallL.fill(1e5);
flat.wallR.fill(1e5);
for (const id of Object.keys(CARS)) {
  const spec = CARS[id];
  const mk = () => {
    const c = new Car(spec, flat, null, { abs: spec.abs ? 1 : 0, wear: 0 });
    const k = new Controls(c, { autoGear: true, wheelRange: 540 });
    c.place(100, 0, 0);
    return [c, k];
  };
  // settle
  let [c, k] = mk();
  for (let i = 0; i < 2000; i++) {
    k.update(dt, { mode: 'direct', delta: 0, throttle: 0, brake: 1 });
    c.step(dt);
  }
  const settle = {
    y: (c.pos[1] - spec.h).toFixed(4),
    v: c.speed.toFixed(4),
    Fz: c.wheels.map((w) => w.Fz.toFixed(0)).join(','),
    pitch: (Math.asin(-c.R[5]) * 57.3).toFixed(2),
    rh: [c.rhF, c.rhR].map((x) => (x * 1000) | 0),
  };
  // accel
  let t100 = 0,
    t200 = 0,
    vmax = 0,
    t = 0,
    d = 0,
    sh = [];
  for (let i = 0; i < 45000; i++) {
    const g0 = c.gearTarget;
    k.update(dt, { mode: 'direct', delta: -c.loc.lat * 0.0005 - c.w[1] * 0.05, throttle: 1, brake: 0 });
    c.step(dt);
    t += dt;
    const v = c.speed * 3.6;
    if (!t100 && v > 100) t100 = t;
    if (!t200 && v > 200) t200 = t;
    vmax = Math.max(v, vmax);
    if (c.gearTarget !== g0) sh.push(v.toFixed(0));
  }
  const df = [c.dfF | 0, c.dfR | 0],
    rh = [c.rhF, c.rhR].map((x) => (x * 1000).toFixed(0));
  // braking from vmax to 0, and 100-0
  const x0 = c.pos.slice();
  let v0 = c.speed,
    tb = 0,
    maxG = 0,
    d100 = 0,
    x100 = null;
  while (c.speed > 0.3 && tb < 12) {
    k.update(dt, { mode: 'direct', delta: -c.loc.lat * 0.0005 - c.w[1] * 0.05, throttle: 0, brake: spec.abs ? 1 : 0.62 });
    c.step(dt);
    tb += dt;
    maxG = Math.max(maxG, -c.gLong);
    if (!x100 && c.speed < 27.78) x100 = c.pos.slice();
  }
  d100 = Math.hypot(c.pos[0] - x100[0], c.pos[2] - x100[2]);
  // skidpad: hold speeds, ramp steer, record peak lateral g
  const res = [];
  for (const sp of [15, 30, 50, 70]) {
    [c, k] = mk();
    c.place(100, 0, sp);
    let mg = 0,
      dm = 0,
      beta = 0;
    for (let i = 0; i < 9000; i++) {
      const thr = Math.max(0, Math.min(1, (sp - c.speed) * 0.8 + 0.1));
      const de = i * dt * 0.02;
      k.update(dt, { mode: 'direct', delta: de, throttle: thr, brake: 0 });
      c.step(dt);
      if (Math.abs(c.gLat) > mg && c.speed > sp * 0.9) {
        mg = Math.abs(c.gLat);
        dm = de;
        beta = Math.atan2(c.latSpeed, c.fwdSpeed);
      }
    }
    res.push(`${(sp * 3.6) | 0}km/h ${mg.toFixed(2)}g d${(dm * 57.3).toFixed(1)} b${(beta * 57.3).toFixed(1)}`);
  }
  console.log(
    id,
    settle,
    '\n  0-100',
    t100.toFixed(2),
    '0-200',
    t200.toFixed(2),
    'vmax',
    vmax.toFixed(0),
    'shifts',
    sh.join(' '),
    'downforce',
    df,
    'rh',
    rh,
    '\n  100-0',
    d100.toFixed(1) + 'm',
    'max brake g',
    maxG.toFixed(2),
    'from',
    (v0 * 3.6).toFixed(0),
    'in',
    tb.toFixed(1) + 's',
    '\n  skid',
    res.join(' | '),
  );
}
