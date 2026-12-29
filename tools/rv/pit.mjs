import { buildTrack, groundHeight } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Session } from '../../src/sim/session.js';
const A = { abs: 1, tc: 1, esc: 0, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoReverse: true, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5, wheelRange: 540 };
const mk = (t, id = 'gt', a = {}, o = {}) => new Session({ track: t, spec: CARS[id], weather: 'clear', tod: 'midday', compound: 'medium', fuel: 20, start: 'grid', seed: 3, aids: { ...A, ...a }, ...o });
const K = (f) => ({ mode: 'keys', steer: 0, throttle: 0, brake: 0, ...f });
for (const tid of ['kestrel', 'marrow']) {
  const t = buildTrack(TRACKS[tid]), p = t.pit, m = (s) => ((s % t.length) + t.length) % t.length;
  // A. recover in the entry and exit tapers
  let worst = [];
  for (let s = p.s0 + 5; s < p.s3 - 2; s += 5) {
    const S = mk(t), c = S.car, i = Math.round(m(s) / t.ds) % t.N, lat = p.center[i];
    if (Math.abs(lat) < t.hwL[i] + 1.4) continue;
    c.place(m(s), lat, 5); S.update(0.001, K({}));
    if (!S.pit.inLane) continue;
    S.recover(); S.events.length = 0; const dmg0 = c.dmg.total; let g = 0, off = 0;
    for (let k = 0; k < 2000; k++) { S.update(0.001, K({})); for (const e of S.events.splice(0)) if (e.type === 'impact') g = Math.max(g, e.g); }
    if (g > 0 || c.dmg.total > 0) worst.push([s.toFixed(0), 'lat', c.loc.lat.toFixed(1), 'wall', (p.side > 0 ? t.wallL : t.wallR)[i].toFixed(1), 'laneD', p.laneD.toFixed(1), g.toFixed(0) + 'g', 'dmg', c.dmg.total.toFixed(2), 'wing', c.dmg.wingF, 'off', c.wheels.filter((w) => w.off).length].join(' '));
  }
  console.log(tid, 'recover in pit tapers, hits:', worst.length); console.log(worst.join('\n'));
  // Q. running along the track side of the pit wall
  for (const over of [1.0, 1.3, 1.6]) {
    const S = mk(t), c = S.car; c.place(m(-100), p.side * (t.hwL[0] + over), 60); let v0 = c.fwdSpeed, ev = [];
    for (let k = 0; k < 500; k++) { S.update(0.001, { mode: 'direct', delta: 0, throttle: 1, brake: 0 }); for (const e of S.events.splice(0)) if (e.type !== 'shift') ev.push(e.type + (e.g ? e.g.toFixed(0) : '')); }
    console.log(tid, 'beside pit wall, centre', over, 'm past the line: 0.5 s at full throttle from 60 m/s ->', c.fwdSpeed.toFixed(1), 'm/s, brake', c.input.brake.toFixed(2), 'inLane', S.pit.inLane, ev.join());
  }
  // C. stop a little past the box, hold brake to reverse
  for (const past of [2.5, 3.5, 4.5, 5.5]) {
    const S = mk(t, 'gt'), c = S.car; c.place(m(p.boxS + past), p.side * p.boxD, 0); let g = 0;
    for (let k = 0; k < 5000; k++) { S.update(0.001, K({ brake: 1 })); g = Math.min(g, c.gearTarget); }
    console.log(tid, 'stopped', past, 'm past box, hold brake 5 s: state', S.pit.state, 'reverse', g < 0, 'dist', S.pit.dist.toFixed(1));
  }
  // D. speeding counter carries over
  { const S = mk(t, 'gt', { autoLimiter: false }), c = S.car; const go = (v, ms) => { c.place(m(p.s0 + 60 + 40), p.side * p.laneD, 5); };
    const run = (ms) => { let ev = 0; c.place(m(p.limitS0 + 10), p.side * p.laneD, p.speed + 1.5); for (let k = 0; k < ms; k++) { S.update(0.001, { mode: 'direct', delta: 0, throttle: 0, brake: 0 }); for (const e of S.events.splice(0)) if (e.type === 'speeding') ev = k + 1; } return ev; };
    const a = run(400); c.place(m(p.s3 + 60), 0, 20); S.update(0.001, K({})); const b = run(400); console.log(tid, 'speeding flagged after ms: first visit', a, 'second visit', b); }
}
