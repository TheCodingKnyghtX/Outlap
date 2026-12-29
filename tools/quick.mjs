// Fast driving regression: a scripted driver on a controller, on keys and in the wet, plus a few crashes.
import { buildTrack, WALL } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Session } from '../src/sim/session.js';
import { LineDriver } from '../src/sim/driver.js';
import { Car } from '../src/sim/car.js';
let bad = 0;
const T = {}, say = (n, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${n}  ${d}`); }, cl = (v, a, b) => Math.min(b, Math.max(a, v));
const lap = (tid, id, w, grip, comp, mode) => {
  const t = (T[tid] ||= buildTrack(TRACKS[tid])), s = new Session({ track: t, spec: CARS[id], weather: w, tod: 'midday', seed: 7, compound: comp, fuel: 20, start: 'rolling', aids: { abs: 1, tc: 1, esc: mode === 'keys' ? 1 : 0, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5 } }), c = s.car, L = new LineDriver(c, grip);
  let hits = 0, time = 0, key = 0, kt = 0, clock = 0, shifts = 0;
  while (!time && clock < 230) {
    const d = L.drive(0.002), x = cl((L.want - (s.ctl.dir ?? 0)) / (s.ctl.span ?? 0.2), -1, 1); let raw = { mode: 'pad', steer: Math.sign(x) * Math.pow(Math.abs(x), 1 / 1.5), throttle: d.throttle, brake: d.brake };
    if (mode === 'keys') { if ((kt -= 0.002) < 0) { kt = 0.05; const u = s.ctl.steer; key = x > u + 0.12 ? 1 : x < u - 0.12 ? -1 : 0; if (Math.abs(x) > 0.5 && x * u > 0 && Math.abs(u) > 0.3) key = x > 0 ? (u < x + 0.1 ? 1 : 0) : u > x - 0.1 ? -1 : 0; } raw = { mode: 'keys', steer: key, throttle: d.throttle > 0.35 ? 1 : 0, brake: d.brake > 0.25 ? 1 : 0 }; }
    s.update(0.002, raw); clock += 0.002; if (!Number.isFinite(c.pos[0])) break; for (const e of s.events.splice(0)) { if (e.type === 'lap') time = e.lap.time; if (e.type === 'impact') hits++; if (e.type === 'shift') shifts++; }
  }
  say(`${id} ${tid} ${w} ${mode}`, time > 0 && !hits, `${time.toFixed(1)} s, ${shifts} shifts, ${hits} hits`);
};
lap('kestrel', 'gt', 'clear', 0.8, 'medium', 'pad'); lap('kestrel', 'club', 'clear', 0.74, 'medium', 'keys'); lap('marrow', 'formula', 'clear', 0.76, 'medium', 'pad'); lap('kestrel', 'gt', 'heavy', 0.5, 'wet', 'pad');
const t = T.kestrel; t.wtL.fill(WALL.CONCRETE); for (const id in CARS) { const c = new Car(CARS[id], t, null, {}); c.place(100, 5, 45, 1.1); let ok = true; for (let i = 0; i < 3000; i++) { c.step(0.001); if (!Number.isFinite(c.pos[0] + c.w[1])) { ok = false; break; } } say(`${id} crash`, ok && c.dmg.front > 0.3 && c.speed < 30, `peak ${c.peakG?.toFixed(0)} g, front damage ${c.dmg.front.toFixed(2)}`); }
process.exit(bad ? 1 : 0);
