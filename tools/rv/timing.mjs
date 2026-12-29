import { buildTrack } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Session } from '../../src/sim/session.js';
import { packGhost, unpackGhost, ghostTrace } from '../../src/sim/timing.js';
const t = buildTrack(TRACKS.kestrel);
const A = { abs: 1, tc: 1, esc: 0, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoReverse: false, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5, wheelRange: 540 };
const S = new Session({ track: t, spec: CARS.gt, weather: 'clear', tod: 'midday', compound: 'medium', fuel: 60, start: 'rolling', seed: 3, aids: A }); S.setAuto(true, 0.84);
global.gc?.(); const h0 = process.memoryUsage().heapUsed; let n = 0; const laps = [];
for (let i = 0; i < 700000 && n < 5; i++) { S.update(0.001, null); for (const e of S.events.splice(0)) if (e.type === 'lap') { n++; laps.push(e.lap); } }
global.gc?.(); console.log('5 laps kept', ((process.memoryUsage().heapUsed - h0) / 1e6).toFixed(1), 'MB; frames per lap', laps[0].frames.length, laps.map((l) => l.time.toFixed(3) + (l.valid ? '' : l.why)).join(' '));
{ const l = laps[1], r = ghostTrace(unpackGhost(packGhost(l)), t); const d = []; for (let i = 5; i < r.length - 5; i++) d.push(l.trace[i] - r[i]); d.sort((a, b) => a - b); console.log('own ghost vs same lap: mean', (d.reduce((a, b) => a + b) / d.length * 1000).toFixed(1), 'ms, min', (d[0] * 1000).toFixed(0), 'max', (d.at(-1) * 1000).toFixed(0), 'median', (d[d.length >> 1] * 1000).toFixed(1)); console.log('lap end trace', l.trace.at(-3), r.at(-3), l.time); }
// off at the line
{ const S2 = new Session({ track: t, spec: CARS.gt, weather: 'clear', tod: 'midday', compound: 'medium', fuel: 60, start: 'rolling', seed: 3, aids: A }); const c = S2.car;
  c.place(t.length - 60, t.hwL[t.N - 60] + 3.5, 40); let log = []; 
  // steady: need prior running lap for off flag
  S2.timer.running = true; S2.timer.travel = 10;
  for (let i = 0; i < 4000; i++) { S2.update(0.001, { mode: 'direct', delta: 0, throttle: 0.4, brake: 0 }); for (const e of S2.events.splice(0)) if (e.type !== 'shift') log.push(e.type + '@' + c.loc.s.toFixed(0)); if (i % 1000 === 0) log.push(`s${c.loc.s.toFixed(0)} lat${c.loc.lat.toFixed(1)} valid ${S2.timer.valid} run ${S2.timer.running} t${S2.timer.t.toFixed(1)}`); }
  console.log('four wheels off across the line:', log.join(' | ')); }
