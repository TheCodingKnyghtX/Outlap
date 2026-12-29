import { setup, auto, cam } from './lib.mjs';
export default {
  page: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  cfg: { quality: 0 },
  run: async (p, shot) => {
    await p.waitForTimeout(600);
    await shot('m1');
    await setup(p, {});
    await auto(p, 0.86, 18);
    await p.waitForTimeout(500);
    await shot('m2');
    await p.evaluate(() => app.pause());
    await p.waitForTimeout(300);
    await shot('m3');
    await p.evaluate(() => {
      app.cfg.gearbox = 'seq';
      app.resume();
    });
    await p.waitForTimeout(300);
    await p.touchscreen.tap(560, 300);
    await p.waitForTimeout(200);
    console.log(
      await p.evaluate(() =>
        JSON.stringify([
          app.input.mode,
          app.input.touch,
          innerWidth,
          app.game.q.level,
          app.game.r.info.render.calls,
          app.game.r.info.render.triangles,
        ]),
      ),
    );
    await shot('m4');
  },
};
