// Engine alone, steady sweeps, straight from the graph: for shaping the voices.
import { writeFileSync, mkdirSync } from 'fs';
import { OfflineCtx } from './ctx.mjs';
import { CARS } from '../../src/sim/cars.js';
import { Engine } from '../../src/audio/engine.js';
const out = new URL('../../out/listen/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
for (const id of (process.argv[2] || 'gt,formula,club').split(',')) {
  const S = CARS[id],
    E = S.engine;
  for (const [name, load] of [
    ['power', 1],
    ['coast', 0],
  ]) {
    const c = new OfflineCtx(),
      ex = c.createGain(),
      inn = c.createGain(),
      t0 = performance.now(),
      e = new Engine(c, S, 2, { ex, in: inn }),
      built = performance.now() - t0;
    const D = 16,
      rpmAt = (t) => E.idle * Math.pow(E.limit / E.idle, Math.min(1, Math.max(0, (t - 1) / (D - 2))));
    const r = c.render(D, (i, t) => e.update({ rpm: rpmAt(t), load, plate: load, alive: 1, pitch: 1 }), 60, [ex, inn]);
    const f = new Float32Array(r.L.length * 4);
    for (let i = 0; i < r.L.length; i++) {
      f[i * 4] = r.taps[0][0][i];
      f[i * 4 + 1] = r.taps[0][1][i];
      f[i * 4 + 2] = r.taps[1][0][i];
      f[i * 4 + 3] = rpmAt(i / 48000);
    }
    writeFileSync(`${out}sweep_${id}_${name}.f32`, Buffer.from(f.buffer));
    console.log(
      id,
      name,
      `built in ${built.toFixed(0)} ms, rendered at ${((performance.now() - t0 - built) / D / 10).toFixed(0)} % of real time`,
    );
  }
}
