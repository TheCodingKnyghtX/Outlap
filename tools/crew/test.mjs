// Numbers for things the eye misses: hands that lose their tool, people inside each other or in the way, wheels left off. node tools/crew/test.mjs
import { buildSync } from 'esbuild';
import path from 'path';
import { stop } from './sim.mjs';
const root = path.resolve(import.meta.dirname, '../..'), out = `/tmp/crew_test_${process.pid}.mjs`;
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) }), style: {} }) };
buildSync({ stdin: { contents: `export { PitCrew } from './src/render/crew.js'; export { buildCar, LIVERIES } from './src/render/carmesh.js'; export { CARS, COMPOUNDS } from './src/sim/cars.js'; export { THREE } from './src/render/shared.js'; export * from './src/render/crew/figure.js';`, resolveDir: root }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
const C = await import(out), verbose = process.argv[2] === '-v'; let bad = 0;
const hand = new Float64Array(12);
for (const car of ['formula', 'gt', 'club']) for (const side of [-1, 1]) for (const o of [{}, { fuel: 6 }, { x: 0.9, z: 1.6, yaw: 0.08, fuel: 3 }, { tyres: 0, fuel: 4 }, { penalty: 5 }, { replay: true }]) {
  const S = stop(C, { car, side, level: 0, ...o }), T = S.crew.team, D = S.spec.dims, err = {}, close = {}, nut = {}; let clear = 9, who = '', nan = 0, ms = 0, n = 0, foot = 0;
  let left = 0;
  for (let k = 0; k < 60 * 60 && left < 12; k++) {
    if (S.P.state === 'left') left += 1 / 60;
    S.step(1 / 60);
    const P = S.crew.cast.people, live = S.crew.stage === 'work' && S.P.t > 0.4;
    n++;
    P.forEach((p, i) => {
      if (!Number.isFinite(p.M[9] + p.M[60])) nan++;
      for (const h of [0, 1]) { const g = p.grab[h]; if (g.now > 0.99 && g.w > 0.99 && live) { p.handFrame(h, hand, 0); const e = Math.hypot(hand[9] - g.x, hand[10] - g.y, hand[11] - g.z), key = T.roles[i].job + (h ? 'R' : 'L'), q = (err[key] ||= { max: 0, sum: 0, n: 0, over: 0, at: 0 }); q.sum += e; q.n++; if (e > 0.06) q.over++; if (e > q.max) { q.max = e; q.at = S.P.t; } } }
      if (live && p.on >= 0) { const M = S.crew.M, o = S.crew.cast.at('gun' + i), h = S.crew.hub[p.on], g = [0, 1, 2].map((a) => M[o + 9 + a] - M[o + 3 + a] * 0.335 + M[o + 6 + a] * 0.092), e = Math.hypot(g[0] - h.gx - h.ox * h.hw * 0.9, g[1] - h.y, g[2] - h.gz - h.oz * h.hw * 0.9), q = (nut[T.roles[i].job + p.on] ||= { n: 0, over: 0, max: 0 }); q.n++; if (e > 0.08) q.over++; q.max = Math.max(q.max, e); }
      for (const f of p.feet) if (f.y < -0.01) foot++;
      if (S.v > 0.3) { const a = p.x - S.x, b = p.z - S.z, x = Math.abs(a * Math.cos(S.yaw) - b * Math.sin(S.yaw)), z = a * Math.sin(S.yaw) + b * Math.cos(S.yaw); if (z > -D.rear && z < D.front + 0.2) { const c = x - D.wid / 2; if (c < clear) { clear = c; who = T.roles[i].job + ' ' + S.P.state; } } }
      if (live) for (let j = 0; j < i; j++) { const d = Math.hypot(p.x - P[j].x, p.z - P[j].z); if (d < 0.3) close[T.roles[i].job + '/' + T.roles[j].job] = (close[T.roles[i].job + '/' + T.roles[j].job] || 0) + 1; }
    });
  }
  const t0 = performance.now(); for (let k = 0; k < 200; k++) S.crew.play(0.001, S.P, S.model); ms = (performance.now() - t0) / 200;
  const off = S.model.wheels.filter((w) => !w.visible || !w.userData.spin.visible).length, worst = Object.entries(err).filter(([, q]) => q.over / q.n > 0.12).map(([k, q]) => `${k} ${(q.sum / q.n * 100).toFixed(0)}cm avg, ${(100 * q.over / q.n).toFixed(0)}% over, max ${(q.max * 100).toFixed(0)} at ${q.at.toFixed(1)}s`);
  const miss = Object.entries(nut).filter(([, q]) => q.over / q.n > 0.1).map(([k, q]) => `${k} off its nut ${(100 * q.over / q.n).toFixed(0)}% max ${(q.max * 100).toFixed(0)} cm`);
  const ok = !miss.length && !nan && !off && clear > 0.12 && !foot && !worst.length; if (!ok) bad++;
  console.log(`${ok ? 'pass' : 'LOOK'}  ${car} garage ${side < 0 ? 'right' : 'left'} ${JSON.stringify(o)}  clear ${clear.toFixed(2)} m (${who})  ${ms.toFixed(2)} ms${nan ? ' NaN ' + nan : ''}${off ? ' WHEELS OFF ' + off : ''}${worst.length ? '\n        hands: ' + worst.join('; ') : ''}${miss.length ? '\n        guns: ' + miss.join('; ') : ''}${Object.keys(close).length && verbose ? '\n        close: ' + JSON.stringify(close) : ''}`);
}
(await import('fs')).unlinkSync(out);
console.log(bad ? bad + ' to look at' : 'CREW TEST PASSED'); process.exit(bad ? 1 : 0);
