import { buildTrack } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Session } from '../../src/sim/session.js';
const t = buildTrack(TRACKS.kestrel);
const A = { abs: 1, tc: 1, esc: 0, damage: 1, wear: 1, fuelUse: 1, autoGear: false, autoReverse: false, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5, wheelRange: 540 };
for (const id in CARS) for (const gap of [40, 60, 400]) {
  const S = new Session({ track: t, spec: CARS[id], weather: 'clear', tod: 'midday', compound: 'medium', fuel: 20, start: 'grid', seed: 3, aids: A }), c = S.car;
  c.place(3550, 0, 60); const g0 = c.gear; let refused = 0, mx = 0, mb = 0;
  for (let k = 0; k < 2500; k++) {
    if (k >= 100 && (k - 100) % gap === 0 && (k - 100) / gap < 4) c.requestGear(c.gearTarget - 1);
    S.update(0.001, { mode: 'pad', steer: 0, throttle: 0, brake: 0 });
    for (const e of S.events.splice(0)) if (e.type === 'refuse') refused++;
    mx = Math.max(mx, c.rpm); mb = Math.max(mb, Math.abs(Math.atan2(c.latSpeed, Math.max(3, c.fwdSpeed))) * 57.3);
  }
  console.log(id, `4 downshifts ${gap} ms apart at 60 m/s: gear ${g0} -> ${c.gear}, refused ${refused}, peak rpm ${mx.toFixed(0)} (limit ${c.spec.engine.limit}), slide ${mb.toFixed(0)} deg, speed ${c.speed.toFixed(0)}`);
}
