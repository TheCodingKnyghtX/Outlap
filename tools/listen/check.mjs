// Numbers that must hold, straight from the sound code. node tools/listen/check.mjs   (about a minute)
import { OfflineCtx } from './ctx.mjs';
import { CARS } from '../../src/sim/cars.js';
import { Sound } from '../../src/audio.js';
import { Engine } from '../../src/audio/engine.js';
import { fft } from '../../src/audio/synth.js';
globalThis.window = { AudioContext: OfflineCtx };
let bad = 0;
const SR = 48000,
  say = (n, ok, d) => (ok || bad++, console.log(`${ok ? 'pass' : 'FAIL'}  ${n}  ${d}`)),
  spec = (x, at, N = 32768) => {
    const re = new Float64Array(N),
      im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    return re.slice(0, N / 2).map((v, i) => Math.hypot(v, im[i]));
  },
  dummy = (S, o) => ({
    spec: S,
    rpm: S.engine.idle,
    thrEff: 0,
    burn: 1,
    engineOn: true,
    speed: 40,
    fwdSpeed: 40,
    gear: 3,
    gearTarget: 3,
    shiftT: 0,
    limiterT: 0,
    scrape: 0,
    clutchE: 1,
    engHeat: 90,
    engHealth: 1,
    finalD: S.final,
    pos: [0, 0, 0],
    vel: [0, 0, 40],
    wheels: [0, 1, 2, 3].map((i) => ({ i, contact: true, surf: 0, rho: 0, Fz: 3000, slideV: 0, om: 100, r0: S.wheel.rR, film: 0 })),
    ...o,
  }),
  start = (S, level = 2) => {
    const s = new Sound();
    s.init();
    s.loadEngine(S, level);
    return s;
  },
  O = { active: true, view: 'cockpit', w: { rain: 0 }, crowd: 0 };
for (const id in CARS) {
  const S = CARS[id],
    E = S.engine;
  // 1. the whine is the teeth times the shaft, in every gear
  let worst = 0;
  for (let g = 1; g <= S.gears.length; g++) {
    const s = start(S, 0),
      rpm = E.limit * 0.8,
      om = ((rpm / S.gears[g - 1] / S.final) * Math.PI) / 30,
      car = dummy(S, { rpm, gear: g, gearTarget: g, thrEff: 1 });
    for (const w of car.wheels) w.om = om;
    const r = s.ctx.render(1, () => s.update(car, O), 60, [s.mech]),
      want = (rpm / 60 / (S.drop || 1)) * S.teeth[g - 1][0],
      a = spec(r.taps[0][0], 14000),
      hz = SR / 32768;
    let pk = 0;
    for (let i = Math.floor((want * 0.9) / hz); i < (want * 1.1) / hz; i++) if (a[i] > a[pk]) pk = i;
    worst = Math.max(worst, Math.abs((pk * hz) / want - 1));
  }
  say(`${id} whine follows the teeth`, worst < 0.005, `${(worst * 100).toFixed(2)} % off at worst, ${S.gears.length} gears`);
  // 2. loops of neighbouring speeds stay in step after 20 s of wild revs: firing note half way between two loops
  const mid = (after) => {
    const c = new OfflineCtx(),
      ex = c.createGain(),
      e = new Engine(c, S, 2, { ex, in: c.createGain() }),
      L = e.layers,
      rpm = Math.sqrt(L[3].rpm * L[4].rpm),
      r = c.render(
        after + 1.2,
        (i, t) => {
          // between the wild part and the measurement the rev counter is steady
          e.update({
            rpm: t < after ? E.idle + (E.limit - E.idle) * Math.abs(Math.sin(t * 3.1) * Math.sin(t * 7.7)) : rpm,
            load: 1,
            plate: 1,
            alive: 1,
            pitch: 1,
          });
        },
        60,
        [ex],
      ),
      a = spec(r.taps[0][0], Math.round((after + 0.4) * SR)),
      f = ((rpm / 120) * E.cyl || (rpm / 120) * { v8: 8, v10: 10, i6: 6 }[E.type]) / (SR / 32768);
    let m = 0;
    for (let i = Math.floor(f - 6); i < f + 6; i++) m = Math.max(m, a[i]);
    return 20 * Math.log10(m);
  };
  const d = mid(20) - mid(1);
  say(`${id} loops stay in step`, Math.abs(d) < 1.5, `firing note ${d.toFixed(1)} dB after 20 s of random revs`);
  // 3. nothing but numbers, no clipping, no clicks when everything happens at once
  const s = start(S);
  let k = 0;
  const car = dummy(S),
    r = s.ctx.render(6, (i, t) => {
      car.thrEff = Math.sin(t * 9) > 0 ? 1 : 0;
      car.rpm = E.idle + (E.limit - E.idle) * (0.5 + 0.5 * Math.sin(t * 5));
      car.limiterT = Math.sin(t * 2) > 0.8 ? 0.02 : 0;
      if (i % 25 === 0) s.shift({ up: k & 1, from: 2 + (k & 1), to: 3 - (k++ & 1), dur: S.shiftUp, kind: S.box.kind });
      if (i % 40 === 0) (s.grind({ k: 1 }), s.refuse());
      if (i % 90 === 0) s.impact(60);
      if (i === 200) (s.crank({ t: 0.8 }), s.stall(), s.pit('gun', 1, 0.6), s.pit('jackUp'));
      s.update(car, { ...O, view: ['chase', 'cockpit', 'nose', 'tcam'][(i / 60) & 3] });
    });
  let pk = 0,
    nan = 0;
  for (const v of r.L) (Number.isFinite(v) || nan++, (pk = Math.max(pk, Math.abs(v))));
  say(`${id} everything at once`, !nan && pk < 1, `peak ${(20 * Math.log10(pk)).toFixed(1)} dB, ${nan} broken samples`);
}
// 4. three different gear changes: the shape of the sound over time and frequency may not match between cars
const shape = (id) => {
    const S = CARS[id],
      s = start(S),
      car = dummy(S, { rpm: S.engine.limit * 0.8, thrEff: 0 }),
      r = s.ctx.render(
        1,
        (i) => {
          if (i === 20) s.shift({ up: true, from: 2, to: 3, dur: S.box.cross?.[0] ?? S.shiftUp, kind: S.box.kind });
          s.update(car, O);
        },
        60,
        [s.hits],
      ),
      v = [];
    for (let a = 16000; a < 32000; a += 512) {
      const f = spec(r.taps[0][0], a, 1024);
      for (let b = 1; b < 256; b = Math.ceil(b * 1.5)) v.push(Math.log10(1e-3 + f.slice(b, Math.ceil(b * 1.5)).reduce((x, y) => x + y, 0)));
    }
    const m = v.reduce((x, y) => x + y) / v.length;
    return v.map((x) => x - m);
  },
  H = Object.fromEntries(Object.keys(CARS).map((id) => [id, shape(id)])),
  cor = (a, b) => a.reduce((x, y, i) => x + y * b[i], 0) / Math.sqrt(a.reduce((x, y) => x + y * y, 0) * b.reduce((x, y) => x + y * y, 0));
for (const [a, b] of [
  ['gt', 'formula'],
  ['gt', 'club'],
  ['formula', 'club'],
])
  say(`gear change ${a} against ${b}`, cor(H[a], H[b]) < 0.6, `likeness ${cor(H[a], H[b]).toFixed(2)}`);
console.log(bad ? `${bad} FAILED` : 'SOUND OK');
process.exitCode = bad ? 1 : 0;
