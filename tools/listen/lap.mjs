// A real lap through the real sound code, offline. node tools/listen/lap.mjs <car> <track> <from s> <seconds> <view[,view]> [name]
// Writes out/listen/<name>.wav, .f32 (sound left, right, then rpm, throttle, gear) and prints levels, peaks and cost.
import { writeFileSync, mkdirSync } from 'fs';
import { OfflineCtx } from './ctx.mjs';
import { buildTrack } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Car } from '../../src/sim/car.js';
import { Controls, LineDriver } from '../../src/sim/driver.js';
import { Sound } from '../../src/audio.js';
const [id = 'gt', tr = 'kestrel', from = '-300', secs = '30', views = 'cockpit', name = `lap_${id}`] = process.argv.slice(2);
const out = new URL('../../out/listen/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
let seed = 7;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
globalThis.window = { AudioContext: OfflineCtx };
const track = buildTrack(TRACKS[tr]),
  car = new Car(CARS[id], track, null, { abs: 1, tc: 1, damage: 1 }),
  ctl = new Controls(car, { autoGear: true }),
  drv = new LineDriver(car, +(process.env.GRIP || (id === 'club' ? 0.86 : 0.93))),
  snd = new Sound();
// what the town puts over the road
track.over = tr === 'marrow' ? [{ s: 2012, len: 3.4 }, { s: 2512, len: 5.2 }] : [{ s: 2587, len: 3.4 }];
const show = from === 'show';
// drive there from a safe place without sound, so the car arrives as it would on a lap
car.place(track.length - 300, 0, 40);
const L = track.length;
for (let k = 0, on = 0; k < 2e5 && !show && !(on && car.loc.s >= +from) && !(+from < 0 && car.loc.s >= L + +from); k++) {
  ctl.update(0.001, drv.drive(0.001));
  car.step(0.001);
  if (car.loc.s < L / 2) on = 1;
}
if (show) {
  car.place(track.length - 300, 0, 0);
  for (let k = 0; k < 800; k++) car.step(0.001);
}
car.events.length = 0;
car.engHeat = 95;
// 'show': one thing after the other. Idle, launch, lift and back on twice, stop, engine off, pit work, starter, idle
const act = (t) => {
  const I = car.input;
  I.throttle = (t > 1 && t < 5.2) || (t > 6 && t < 6.6) || (t > 7.2 && t < 7.5) ? 1 : 0;
  I.brake = t > 7.6 && t < 11 ? 0.55 : 0;
  I.steer = 0;
  if (t > 10.5 && !act.off) {
    act.off = 1;
    car.boxed = true;
    car.engineOn = false;
  }
  const P = [['jackUp', 11, 0], ['gun', 11.6, 0.5], ['nut', 12.1, 0], ['gun', 12.4, 0.6], ['nut', 13, 0], ['jackDrop', 13.4, 0], ['fuelOn', 13.8, 0.8], ['fuelOff', 14.6, 0]];
  while (P[act.k || 0]?.[1] <= t) {
    const p = P[act.k || 0];
    act.k = (act.k || 0) + 1;
    snd.pit(p[0], act.k, p[2]);
  }
  if (t > 15 && !act.crank) {
    act.crank = 1;
    car.crank(0.8);
  }
};
snd.vol = 0.7;
snd.init();
snd.loadEngine(car.spec, 2);
snd.onPop = (s, p) => ev.push({ t: +snd.ctx.currentTime.toFixed(3), type: 'pop', s, p });
const D = +secs,
  V = views.split(','),
  log = [],
  ev = [],
  weather = { rain: 0 },
  eye = { x: 0, y: 0, z: 0 };
let script = 0;
const c = snd.ctx,
  t0 = performance.now();
const r = c.render(
  D,
  (i, t) => {
    for (let k = 0; k < 17 && k / 1000 < 1 / 60 + 0.0003; k++) {
      if (show) {
        act(t);
        const calm = car.gear > 0 && car.shiftT <= 0;
        if (t > 1 && car.gearTarget < 1) car.requestGear(1);
        if (calm && car.rpm > car.spec.engine.limit * 0.975 && t < 6.5) car.paddle(1);
        if (calm && car.gear > 1 && car.rpm < car.spec.engine.limit * 0.45 && t > 7.5) car.paddle(-1);
      } else ctl.update(0.001, drv.drive(0.001));
      car.step(0.001);
    }
    const a = performance.now(),
      // trackside: a new spot every 9 seconds, 12 m off the road and ahead of the car
      view = V[Math.min(V.length - 1, Math.floor((t / D) * V.length))];
    if (view === 'tv' && (i % 540 === 0 || !eye.on)) {
      const k = (car.loc.i + 90) % track.N;
      Object.assign(eye, { x: track.x[k] + track.tz[k] * 11, y: car.pos[1] + 3, z: track.z[k] - track.tx[k] * 11, on: 1 });
    }
    for (const e of car.events.splice(0)) {
      if (e.type === 'shift') snd.shift(e);
      else if (snd[e.type]) snd[e.type](e.type === 'impact' ? e.g : e);
      ev.push({ t: +t.toFixed(3), ...e });
    }
    snd.update(car, { active: true, view, eye, w: weather, crowd: 0, rate: 1, track });
    script += performance.now() - a;
    log.push([t, car.rpm, car.thrEff, car.gear, car.speed]);
  },
  60,
  [snd.mech, snd.hits],
); // the gearbox by itself goes to <name>_box
const el = performance.now() - t0,
  n = r.L.length,
  f = new Float32Array(n * 5),
  w = Buffer.alloc(44 + n * 4);
let pk = 0;
w.write('RIFF', 0);
w.writeUInt32LE(36 + n * 4, 4);
w.write('WAVEfmt ', 8);
[
  [16, 4, 16],
  [1, 2, 20],
  [2, 2, 22],
  [48000, 4, 24],
  [192000, 4, 28],
  [4, 2, 32],
  [16, 2, 34],
].forEach(([v, b, o]) => (b === 4 ? w.writeUInt32LE(v, o) : w.writeUInt16LE(v, o)));
w.write('data', 36);
w.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) {
  const l = log[Math.min(log.length - 1, Math.floor((i / 48000) * 60))];
  f.set([r.L[i], r.R[i], l[1], l[2], l[3]], i * 5);
  pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i]));
  w.writeInt16LE(Math.max(-32767, Math.min(32767, r.L[i] * 32767)) | 0, 44 + i * 4);
  w.writeInt16LE(Math.max(-32767, Math.min(32767, r.R[i] * 32767)) | 0, 46 + i * 4);
}
writeFileSync(out + name + '.wav', w);
writeFileSync(out + name + '.f32', Buffer.from(f.buffer));
for (let i = 0; i < n; i++) f[i * 5] = f[i * 5 + 1] = r.taps[0][0][i] + r.taps[1][0][i];
writeFileSync(out + name + '_box.f32', Buffer.from(f.buffer));
writeFileSync(out + name + '_box.json', JSON.stringify(ev));
writeFileSync(out + name + '.json', JSON.stringify(ev));
console.log(
  `${name}: ${D} s, peak ${(20 * Math.log10(pk)).toFixed(1)} dB, script ${(script / log.length).toFixed(3)} ms a frame, rendered at ${(el / D / 10).toFixed(0)} % of real time, ${ev.filter((e) => e.type === 'shift').length} shifts`,
);
