import { buildTrack } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Session } from '../../src/sim/session.js';
const t = buildTrack(TRACKS.kestrel);
const A = { abs: 1, tc: 1, esc: 0, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoReverse: false, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5, wheelRange: 540 };
for (const side of [1, -1]) {
const S2 = new Session({ track: t, spec: CARS.gt, weather: 'clear', tod: 'midday', compound: 'medium', fuel: 60, start: 'rolling', seed: 3, aids: A }); const c = S2.car;
c.place(t.length - 40, side * (t.hwL[t.N - 60] + (side > 0 ? 3.5 : 1.1)), 40); const log = [];
S2.timer.running = true; S2.timer.travel = t.length * 0.95; S2.timer.sect = 2; S2.timer.lastS = c.loc.s;
for (let i = 0; i < 3000; i++) { S2.update(0.001, { mode: 'direct', delta: 0, throttle: 0.4, brake: 0 }); for (const e of S2.events.splice(0)) if (e.type !== 'shift') log.push(e.type + (e.lap ? ' valid=' + e.lap.valid : '') + '@' + c.loc.s.toFixed(0)); if (i % 1000 === 999) log.push(`s${c.loc.s.toFixed(0)} lat${c.loc.lat.toFixed(1)} newlap valid ${S2.timer.valid} off ${S2.timer.off} t${S2.timer.t.toFixed(1)}`); }
console.log(side > 0 ? 'left' : 'right (pit side)', log.join(' | ')); }
// last-corner cut on the previous lap: does the new lap count?
// frame stepping
for (const hz of [60, 144, 165, 240]) for (const h of [0.001, 0.002]) { let acc = 0; const a = []; for (let k = 0; k < 2000; k++) { acc += 1 / hz; const n = Math.floor(acc / h); acc -= n * h; a.push(n * h * hz); } const m = Math.max(...a.slice(10)), l = Math.min(...a.slice(10)); console.log(hz + ' Hz', 'step', h, 'motion per frame', (l * 100).toFixed(0) + '%..' + (m * 100).toFixed(0) + '% of true'); }
