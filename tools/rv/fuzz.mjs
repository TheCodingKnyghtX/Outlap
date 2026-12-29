import { buildTrack } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Session } from '../../src/sim/session.js';
let sd = 12345; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const W = ['clear', 'light', 'heavy', 'drying', 'change']; const T = { kestrel: buildTrack(TRACKS.kestrel), marrow: buildTrack(TRACKS.marrow) };
const t0 = performance.now(); let runs = 0; const bad = {}; const note = (k, d) => { (bad[k] ||= []).push(d); };
while (performance.now() - t0 < 100000) {
  const tid = r() < 0.5 ? 'kestrel' : 'marrow', id = ['gt', 'formula', 'club'][Math.floor(r() * 3)], t = T[tid], w = W[Math.floor(r() * 5)], h = r() < 0.5 ? 0.001 : 0.002, seed = sd;
  const S = new Session({ track: t, spec: CARS[id], weather: w, tod: 'midday', compound: CARS[id].compounds[Math.floor(r() * CARS[id].compounds.length)], fuel: 3 + r() * 30, start: ['grid', 'rolling', 'garage'][Math.floor(r() * 3)], seed: 3 + (sd % 100), aids: { abs: 1, tc: Math.floor(r() * 3), esc: Math.floor(r() * 3), damage: 1, wear: 6, fuelUse: 3, autoGear: r() < 0.7, autoReverse: true, autoLimiter: r() < 0.7, steerHelp: r(), padCurve: 1.5, wheelRange: 540 } }), c = S.car; runs++;
  let raw = { mode: 'pad', steer: 0, throttle: 1, brake: 0 }; const mode = ['pad', 'keys', 'wheel'][Math.floor(r() * 3)]; if (r() < 0.5) c.place(r() * t.length, (r() - 0.5) * 14, r() * 75, (r() - 0.5) * 3);
  let peak = 0, out = 0;
  for (let k = 0; k < 40 / h / 1; k++) {
    if (k % Math.round(0.4 / h) === 0) { const q = r(); raw = { mode, steer: mode === 'keys' ? Math.round(r() * 2 - 1) : (r() * 2 - 1) * r(), throttle: q < 0.7 ? 1 : 0, brake: q > 0.85 ? 1 : 0, hand: r() < 0.05 ? 1 : 0, clutch: r() < 0.05 ? 1 : 0 }; if (r() < 0.06) S.recover(); if (r() < 0.08) c.requestGear(Math.floor(r() * 9) - 1); if (r() < 0.05) S.pit.order = { compound: 'medium', fuel: r() * 20, repair: r() < 0.5, tyres: r() < 0.5 }; }
    S.update(h, raw); S.events.length = 0;
    const tag = `${tid} ${id} ${w} h${h} seed${seed} t${(k * h).toFixed(1)}`;
    if (!Number.isFinite(c.pos[0] + c.pos[1] + c.pos[2] + c.w[0] + c.we + c.q[0] + c.wheels[0].Ts + c.fuel)) { note('NaN', tag); break; }
    const L = c.loc, W2 = L.lat > 0 ? t.wallL[L.i] : t.wallR[L.i]; if (Math.abs(L.lat) > W2 + 1) out += h; if (out > 1) { note('outside wall >1 s', tag + ` s${L.s.toFixed(0)} lat${L.lat.toFixed(1)} W${W2.toFixed(1)}`); break; }
    if (c.pos[1] - t.y[L.i] > 8 || c.pos[1] - t.y[L.i] < -6) { note('height', tag + ' ' + (c.pos[1] - t.y[L.i]).toFixed(1)); break; }
    if (c.speed > 130) { note('speed', tag + ' ' + c.speed.toFixed(0)); break; }
  }
}
console.log('runs', runs); for (const k in bad) console.log(k, bad[k].length, bad[k].slice(0, 8).join('\n   '));
