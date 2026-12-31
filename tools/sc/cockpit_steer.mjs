// Holds a steering key in the real game, in the cockpit. The steering wheel must turn the way the road wheels do:
// delta is positive to the left, so the wheel's rotation.z must have the opposite sign (owner playtest, issue #13).
import { go, cam, quiet } from './lib.mjs';
export default { size: [800, 450], run: async (p, shot) => {
  for (const car of ((globalThis.__ck || {}).cars || ['gt', 'formula', 'club'])) {
    await go(p, { car, track: 'kestrel' });
    await cam(p, 'cockpit');
    await p.waitForTimeout(1500);
    await shot(`${car}_0_straight`);
    for (const [key, n] of [['ArrowLeft', 'left'], ['ArrowRight', 'right']]) {
      const h0 = await p.evaluate(() => { const c = app.game.car; return Math.atan2(c.R[2], c.R[8]); });
      await p.keyboard.down(key);
      await p.waitForTimeout(900);
      const r = await p.evaluate(() => { const g = app.game, c = g.car, m = g.model; return { d: c.delta, w: m.steer.rotation.z, front: m.wheels[0].rotation.y, h: Math.atan2(c.R[2], c.R[8]) }; });
      await quiet(p);
      await p.waitForTimeout(300);
      await shot(`${car}_1_${n}`);
      await p.keyboard.up(key);
      if (!(r.d * r.w < 0)) throw new Error(`${car} ${n}: steering wheel turns against the road wheels (delta ${r.d}, wheel ${r.w})`);
      console.log(`${car} ${n}: delta ${r.d.toFixed(3)} (+ left), wheel rotation.z ${r.w.toFixed(3)}, car heading changed ${(r.h - h0).toFixed(3)} (+ left)`);
      await p.evaluate(() => { app.game.paused = false; });
      await p.waitForTimeout(600);
    }
  }
} };
