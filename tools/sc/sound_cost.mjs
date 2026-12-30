// What the sound costs in the real browser: % of a core on the audio thread, script per frame, loading. Compares with an older
// audio.js bundled into one file, if OLD names one.
import { readFileSync } from 'fs';
import { CARS } from '../../src/sim/cars.js';
export default { size: [400, 240], run: async (p) => {
  const old = !process.env.OLD ? '' : readFileSync(process.env.OLD, 'utf8').replace(/export class Sound/, 'class Sound') + '\n;Sound';
  const r = await p.evaluate(async ([old, cars]) => {
    window.requestAnimationFrame = () => 0; await new Promise((q) => setTimeout(q, 300));
    const Old = old.length > 9 && (0, eval)('(()=>{' + old.replace(/;Sound$/, ';return Sound') + '})()'), New = app.sound.constructor, AC = window.AudioContext, sr = 48000, D = 10, out = [];
    for (let rep = 0; rep < 2; rep++) for (const id of ['gt', 'formula']) for (const [n, K, lev] of [['old', Old, 0], ['level 0', New, 0], ['level 2', New, 2]]) {
      if (!K) continue;
      const c = new OfflineAudioContext(2, D * sr, sr); window.AudioContext = function () { return c; };
      const S = cars[id], E = S.engine, s = new K(); s.init(); const t0 = performance.now(); s.loadEngine(S, lev); const load = performance.now() - t0; window.AudioContext = AC;
      const w = [0,1,2,3].map(() => ({ contact: true, surf: 0, rho: 0, Fz: 3000, slideV: 0, om: 90, r0: .33, film: 0 })), car = { spec: S, rpm: 0, thrEff: 1, burn: 1, engineOn: true, speed: 40, limiterT: 0, scrape: 0, wheels: w, engHeat: 95, engHealth: 1, pos: [0,0,0], vel: [0,0,40] };
      let js = 0; for (let i = 0; i < D * 60; i++) c.suspend(Math.ceil((i / 60) * sr / 128) * 128 / sr).then(() => { const a = performance.now(), t = c.currentTime; car.rpm = E.limit * (.6 + .35 * ((t / 2) % 1)); car.thrEff = t % 3 < 2 ? 1 : 0; s.update(car, { active: true, view: 'chase', inside: false, w: { rain: 0 }, crowd: 0 }); js += performance.now() - a; c.resume(); });
      const t1 = performance.now(); await c.startRendering(); out.push(`${id} ${n}: ${((performance.now() - t1 - js) / D / 10).toFixed(1)} % core, script ${(js / 600).toFixed(3)} ms, load ${load | 0} ms`);
    }
    return out;
  }, [old, CARS]);
  for (const l of r) await p.evaluate((x) => console.log(x), l);
} };
