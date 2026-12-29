// do the proposed fixes work? patched copies of session.js and driver.js behaviour, no source touched
import { buildTrack } from '../../src/sim/track.js'; import { TRACKS } from '../../src/sim/trackdata.js'; import { CARS } from '../../src/sim/cars.js';
import { readFileSync, writeFileSync } from 'fs';
let s = readFileSync('src/sim/session.js', 'utf8'); const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing ' + a); s = s.replace(a, b); };
rep('t.pit.side * t.pit.laneD : t.lineLat', 't.pit.center[c.loc.i] : t.lineLat');
rep('const lane = pc > 0 &&', 'const w = t.islands[0], onTrack = s > w.s0 && s < w.s1 && side < Math.abs(w.d0); const lane = pc > 0 && !onTrack &&');
rep('Math.abs(P.dist ?? 99) < 5', '(P.dist ?? 99) < 5 && P.dist > -2.2');
rep("P.warned = false;\n      }", "P.warned = false;\n        P.speeding = 0;\n      }");
s = s.replaceAll("'./", "'../../src/sim/"); writeFileSync('tools/rv/session_fixed.mjs', s); const { Session } = await import('./session_fixed.mjs');
const A = { abs: 1, tc: 1, esc: 0, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoReverse: true, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5, wheelRange: 540 };
for (const id in TRACKS) for (const car in CARS) { const t = buildTrack(TRACKS[id]), p = t.pit, m = (x) => ((x % t.length) + t.length) % t.length, mk = (a = {}) => new Session({ track: t, spec: CARS[car], weather: 'clear', tod: 'midday', compound: 'medium', fuel: 20, start: 'grid', seed: 3, aids: { ...A, ...a } }); let hits = 0, n = 0;
  for (let x = p.s0 + 3; x < p.s3 - 2; x += 3) { const S = mk(), c = S.car, i = Math.round(m(x) / t.ds) % t.N; if (Math.abs(p.center[i]) < t.hwL[i] + 1.4) continue; c.place(m(x), p.center[i], 5); S.update(0.001, { mode: 'keys', steer: 0, throttle: 0, brake: 0 }); if (!S.pit.inLane) { hits += 100; continue; } n++; S.recover(); S.events.length = 0; for (let k = 0; k < 1500; k++) S.update(0.001, { mode: 'keys', steer: 0, throttle: 0, brake: 0 }); hits += S.events.filter((e) => e.type === 'impact').length; }
  const S = mk(), c = S.car; c.place(m(-100), p.side * (t.hwL[0] + 1.3), 50); for (let k = 0; k < 500; k++) S.update(0.001, { mode: 'direct', delta: 0, throttle: 1, brake: 0 });
  const S2 = mk(), d = S2.car; d.place(m(p.boxS + 3.5), p.side * p.boxD, 0); let g = 0; for (let k = 0; k < 6000 && S2.pit.state === 'none'; k++) { S2.update(0.001, { mode: 'keys', steer: 0, throttle: 0, brake: S2.pit.dist < -1.5 || k < 1000 ? 1 : 0 }); g = Math.min(g, d.gearTarget); }
  console.log(id, car, `recover at ${n} places in the lane: ${hits} impacts; beside pit wall brake ${c.input.brake.toFixed(1)} inLane ${S.pit.inLane}; 3.5 m past the box: reverse ${g < 0}, state ${S2.pit.state}`); }
