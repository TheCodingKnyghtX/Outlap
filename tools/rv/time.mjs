import { buildTrack, speedProfile } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Session } from '../../src/sim/session.js';
import { Car } from '../../src/sim/car.js';
import { LineDriver } from '../../src/sim/driver.js';
import { packGhost, unpackGhost, ghostTrace } from '../../src/sim/timing.js';
import { REFS } from '../../src/refs.js';
const ms = (n, f, k = 5) => { const a = []; let r; for (let i = 0; i < k; i++) { const t = performance.now(); r = f(); a.push(performance.now() - t); } a.sort((x, y) => x - y); console.log(n.padEnd(40), 'first/median/min', a[k >> 1].toFixed(1), a[0].toFixed(1)); return r; };
for (const id in TRACKS) {
  const t = ms('buildTrack ' + id, () => buildTrack(TRACKS[id]));
  console.log(id, 'N', t.N, 'L', t.length.toFixed(0), 'line n', t.line.n, 'corners', t.corners.length, 'island', t.islands, 'pit', JSON.stringify({ ...t.pit, center: 0, half: 0 }));
  ms('car+LineDriver', () => new LineDriver(new Car(CARS.gt, t, null, {}), 0.88));
  const u = unpackGhost(REFS[id + '.gt']);
  ms('ghostTrace', () => ghostTrace(u, t));
  for (const car of ['gt', 'formula']) {
    const s = new Session({ track: t, spec: CARS[car], weather: 'clear', tod: 'midday', seed: 7, compound: 'medium', fuel: 20, start: 'rolling', aids: { abs: 1, tc: 1, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5 } });
    s.setAuto(true, 0.84);
    for (let i = 0; i < 5000; i++) s.update(0.001, null);
    const t0 = performance.now(); for (let i = 0; i < 40000; i++) s.update(0.001, null); const e = performance.now() - t0;
    console.log(car, 'sim us/step', (e / 40000 * 1000).toFixed(2), '=> ms per 60Hz frame', (e / 40000 * 16.67).toFixed(3));
  }
}
