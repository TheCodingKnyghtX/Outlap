// The real sound code in the real browser, rendered offline, saved for `node tools/listen/ramp_node.mjs`, which compares it
// with the Node stand-in: level and top-end level every half second.
import { ramp } from '../listen/ramp.mjs';
import { writeFileSync } from 'fs';
import { levels } from '../listen/ramp_node.mjs';
import { CARS } from '../../src/sim/cars.js';
export default { size: [400, 240], run: async (p) => {
  const r = await p.evaluate(async ([rs, ls, cars]) => {
    window.requestAnimationFrame = () => 0; await new Promise((q) => setTimeout(q, 400)); const ramp = eval('(' + rs + ')'), levels = eval('(' + ls + ')'), Sound = app.sound.constructor, out = {}, AC = window.AudioContext, D = 8, sr = 48000;
    for (const id of ['gt', 'formula', 'club']) {
      const c = new OfflineAudioContext(2, D * sr, sr); window.AudioContext = function () { return c; };
      const s = new Sound(), t0 = performance.now(); s.init(); s.loadEngine(cars[id], 2); const load = performance.now() - t0, f = ramp(cars[id]);
      let js = 0, n = 0;
      for (let i = 0; i < D * 60; i++) c.suspend(Math.ceil((i / 60) * sr / 128) * 128 / sr).then(() => { const a = performance.now(); f(s, c.currentTime); js += performance.now() - a; n++; c.resume(); });
      const t1 = performance.now(), b = await c.startRendering(), el = performance.now() - t1;
      out[id] = { load: Math.round(load), js: +(js / n).toFixed(3), cost: Math.round((el - js) / D / 10), lv: levels(b.getChannelData(0), b.getChannelData(1), sr) };
    }
    window.AudioContext = AC; return out;
  }, [ramp.toString(), levels.toString(), CARS]);
  writeFileSync(new URL('../../out/listen/chrome.json', import.meta.url), JSON.stringify(r)); await p.evaluate((x) => console.log(x), Object.entries(r).map(([k, v]) => `${k}: load ${v.load} ms, script ${v.js} ms, ${v.cost} % of a core`).join('; '));
} };
