import assert from 'node:assert/strict';
import { OfflineCtx } from './ctx.mjs';
import { CARS } from '../../src/sim/cars.js';
import { Sound } from '../../src/audio.js';
globalThis.window = { AudioContext: OfflineCtx };
const s = new Sound();
s.init();
for (const level of [0, 2, 0, 1, 0]) {
  s.loadEngine(CARS.gt, level);
  assert.equal(!!s.room, level !== 0);
  assert.ok(s.car.to.includes(s.master));
  assert.equal(s.car.to.length, level ? 2 : 1);
}
console.log('pass  changing audio quality releases echo and preserves the direct output');
