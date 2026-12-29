// Node side of tools/sc/sound_chrome.mjs
import { readFileSync } from 'fs';
import { OfflineCtx } from './ctx.mjs';
import { CARS } from '../../src/sim/cars.js';
import { Sound } from '../../src/audio.js';
import { ramp } from './ramp.mjs';
export function levels(L, R, sr) {
  const o = [];
  for (let a = 0; a + sr / 2 <= L.length; a += sr / 2) {
    let e = 0,
      h = 0;
    for (let i = a + 1; i < a + sr / 2; i++) {
      e += L[i] ** 2 + R[i] ** 2;
      h += (L[i] - L[i - 1]) ** 2;
    }
    o.push(+(10 * Math.log10(e / sr + 1e-12)).toFixed(1), +(10 * Math.log10((2 * h) / sr + 1e-12)).toFixed(1));
  }
  return o;
}
export function node() {
  const out = {};
  for (const id of ['gt', 'formula', 'club']) {
    globalThis.window = { AudioContext: OfflineCtx };
    const s = new Sound();
    s.init();
    s.loadEngine(CARS[id], 2);
    const f = ramp(CARS[id]),
      r = s.ctx.render(8, (i, t) => f(s, t));
    out[id] = levels(r.L, r.R, 48000);
  }
  return out;
}
if (process.argv[1]?.endsWith('ramp_node.mjs')) {
  const n = node(),
    r = JSON.parse(readFileSync(new URL('../../out/listen/chrome.json', import.meta.url)));
  for (const id in r) {
    const d = r[id].lv.map((v, i) => Math.abs(v - n[id][i])),
      m = (k) => Math.max(...d.filter((_, i) => i % 2 === k)).toFixed(1);
    console.log(`${id}: largest difference between Chrome and Node: level ${m(0)} dB, top end ${m(1)} dB`);
    console.log('  chrome', r[id].lv.join(' ') + '\n  node  ', n[id].join(' '));
  }
}
