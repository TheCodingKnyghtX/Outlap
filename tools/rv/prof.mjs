import { buildTrack } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Session } from '../../src/sim/session.js';
const which = process.argv[2] || 'kestrel', car = process.argv[3] || 'gt';
const t = buildTrack(TRACKS[which]);
const s = new Session({ track: t, spec: CARS[car], weather: process.argv[4] || 'clear', tod: 'midday', seed: 7, compound: 'medium', fuel: 20, start: 'rolling', aids: { abs: 1, tc: 1, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5 } });
s.setAuto(true, 0.84); let near = 0, low = 0, n = 0;
const c = s.car, L = c.loc; const cc = c.collide.bind(c);
const t0 = performance.now(); for (let i = 0; i < 100000; i++) { s.update(0.001, null); n++; const room = Math.min(t.wallL[L.i] - L.lat, t.wallR[L.i] + L.lat); if (room < c.reach + 0.8) near++; }
console.log(which, car, 'us/step', ((performance.now() - t0) / n * 1000).toFixed(2), 'steps near a wall', (near / n * 100).toFixed(0) + '%');
