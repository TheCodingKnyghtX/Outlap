// Is it an engine or a hiss, and does it stay on top? node tools/listen/balance.mjs [cars]   (two minutes)
// 1. share of the energy that sits in engine orders at steady revs; wanted: 75 to 90 % under power
// 2. on a lap: engine against wind, road and tyres, dB(A) per half second; wanted: median +3 or more in every car and view
import { OfflineCtx } from './ctx.mjs';
import { buildTrack } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Car } from '../../src/sim/car.js';
import { Controls, LineDriver } from '../../src/sim/driver.js';
import { Sound } from '../../src/audio.js';
import { fft } from '../../src/audio/synth.js';
globalThis.window = { AudioContext: OfflineCtx };
const SR = 48000,
  ids = (process.argv[2] || 'gt,formula,club').split(','),
  power = (x, at, N) => {
    const re = new Float64Array(N),
      im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    return re.slice(0, N / 2).map((v, i) => v * v + im[i] * im[i]);
  },
  A = (f) => ((12194 ** 2 * f ** 4) / ((f * f + 20.6 ** 2) * Math.sqrt((f * f + 107.7 ** 2) * (f * f + 737.9 ** 2)) * (f * f + 12194 ** 2))) ** 2,
  loud = (x, at, N) => power(x, at, N).reduce((s, v, i) => s + v * A((i * SR) / N), 1e-12);
export const share = (id, level = 2) => {
  const S = CARS[id],
    E = S.engine,
    s = new Sound(),
    P = [[0, 0], [0.35, 1], [0.6, 1], [0.95, 1], [0.6, 0]].map(([r, l]) => [r ? E.limit * r : E.idle, l]);
  s.init();
  s.loadEngine(S, level);
  const w = [0, 1, 2, 3].map(() => ({ contact: true, surf: 0, rho: 0, Fz: 3000, slideV: 0, om: 0, r0: 0.33, film: 0 })),
    car = { spec: S, rpm: E.idle, thrEff: 1, burn: 1, engineOn: true, speed: 0, limiterT: 0, scrape: 0, wheels: w, engHeat: 95, engHealth: 1, pos: [0, 0, 0], vel: [0, 0, 0], gear: 0, shiftT: 0 };
  const r = s.ctx.render(P.length * 3, (i, t) => {
    const p = P[Math.min(4, Math.floor(t / 3))];
    car.rpm = p[0];
    car.thrEff = p[1];
    s.update(car, { active: true, view: 'chase', w: { rain: 0 }, crowd: 0 });
  });
  const x = r.L.map((v, i) => (v + r.R[i]) / 2);
  return P.map(([rpm], k) => {
    const N = 65536,
      a = power(x, Math.round((k * 3 + 1.2) * SR), N),
      h = rpm / 120;
    let on = 0,
      all = 0;
    a.forEach((v, i) => {
      const f = (i * SR) / N;
      if (f < 20) return;
      all += v;
      if (Math.abs(f / h - Math.round(f / h)) * h < 1.6) on += v;
    });
    return Math.round((100 * on) / all);
  });
};
if (process.argv[1].endsWith('balance.mjs'))
  for (const id of ids) {
    for (const l of [2, 0]) console.log(`${id} level ${l}: engine orders hold ${share(id, l).join(' / ')} % (idle, 35, 60, 95 % power, 60 % coasting)`);
    const track = buildTrack(TRACKS.kestrel);
    for (const view of ['cockpit', 'chase']) {
      const car = new Car(CARS[id], track, null, { abs: 1, tc: 1, damage: 1 }),
        ctl = new Controls(car, { autoGear: true }),
        drv = new LineDriver(car, +(process.env.GRIP || (id === 'club' ? 0.84 : 0.93))),
        snd = new Sound();
      car.place(track.length - 300, 0, 40);
      const go = () => (ctl.update(0.001, drv.drive(0.001)), car.step(0.001));
      while (car.loc.s > 2000 || car.loc.s < 700) go();
      car.events.length = 0;
      car.engHeat = 95;
      snd.init();
      snd.loadEngine(car.spec, 2);
      const noise = ['wind', 'road', 'sq1', 'sq2', 'sqO', 'scrub', 'dirt', 'hiss', 'scr', 'rainN'].map((k) => snd[k].g),
        r = snd.ctx.render(
          20,
          (i) => {
            for (let k = 0; k < 16 + (i % 3 ? 1 : 0); k++) go();
            for (const e of car.events.splice(0)) if (e.type === 'shift') snd.shift(e);
            snd.update(car, { active: true, view, w: { rain: 0 }, crowd: 0 });
          },
          60,
          [snd.car, ...noise],
        ),
        d = [],
        rest = new Float32Array(r.L.length);
      for (const t of r.taps.slice(1)) for (let i = 0; i < rest.length; i++) rest[i] += t[0][i];
      const eng = r.taps[0][0].map((v, i) => (v + (r.taps[0][1] || r.taps[0][0])[i]) / 2);
      for (let at = SR / 2; at + 24000 < rest.length; at += 24000) d.push(10 * Math.log10(loud(eng, at, 16384) / loud(rest, at, 16384)));
      d.sort((a, b) => a - b);
      const q = (u) => d[Math.floor(u * (d.length - 1))].toFixed(0);
      console.log(`  ${view}: engine over the rest, dB(A): worst tenth ${q(0.1)}, median ${q(0.5)}, best tenth ${q(0.9)}; below it ${Math.round((100 * d.filter((x) => x < 0).length) / d.length)} % of the time`);
    }
  }
