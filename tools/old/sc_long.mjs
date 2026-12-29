import { setup, auto, cam } from './lib.mjs';
export default {
  cfg: { quality: 0 },
  run: async (p, shot) => {
    for (const [car, track, w, comp] of [
      ['formula', 'marrow', 'change', 'medium'],
      ['club', 'kestrel', 'change', 'medium'],
      ['gt', 'marrow', 'drying', 'inter'],
    ]) {
      await setup(p, { car, track, weather: w, compound: comp, fuel: null });
      const r = await p.evaluate(async () => {
        const g = app.game,
          S = g.ses;
        S.setAuto(true, 0.72);
        const t0 = performance.now();
        let n = 0,
          maxR = 0;
        window.skip = true;
        for (let k = 0; k < 260 * 40; k++) {
          if (k % 400 === 0) {
            const wet = S.weather.B > 0.05;
            S.setAuto(true, wet ? 0.8 : 0.8);
            if (S.weather.rain > 0.1 && ['medium', 'soft', 'hard'].includes(g.car.compound)) g.car.newTyres({ id: 'wet', opt: 58 });
          }
          app.input.poll(0.025);
          g.frame(0.025, app.input.s);
          if (k % 40 === 0) app.hud.update(g, app.input.s);
          maxR = Math.max(maxR, S.weather.rain);
          g.events.length = 0;
          n++;
        }
        window.skip = false;
        return JSON.stringify({
          msPerFrame40Hz: ((performance.now() - t0) / n).toFixed(2),
          laps: S.timer.laps.map((l) => l.time.toFixed(1) + (l.valid ? '' : 'x')),
          maxR: maxR.toFixed(2),
          B: S.weather.B.toFixed(2),
          rec: g.rec.n,
          dmg: g.car.dmg.total,
        });
      });
      console.log(car, track, w, r);
      await p.waitForTimeout(600);
      await shot();
    }
    await p.evaluate(() => {
      app.pause();
      app.replay();
    });
    await p.waitForTimeout(3000);
    console.log('replay', await p.evaluate(() => app.game.state + ' ' + app.game.rp.t.toFixed(1)));
    await shot();
  },
};
