export default {
  run: async (p, shot) => {
    await p.waitForTimeout(1500);
    await shot('menu');
    await p.evaluate(() => {
      app.cfg.quality = 1;
      app.cfg.adapt = false;
      app.cfg.volume = 0.4;
    });
    await p.click('.go');
    await p.waitForFunction(() => app.game.state === 'drive');
    await p.evaluate(() => {
      app.game.ses.setAuto(true, 0.84);
    });
    await p.waitForTimeout(9000);
    await shot('d1');
    console.log(
      await p.evaluate(() =>
        JSON.stringify({
          v: app.game.car.speed,
          s: app.game.car.loc.s,
          fps: app.game.fps,
          sim: app.game.simMs,
          h: app.game.h,
          calls: app.game.r.info.render,
        }),
      ),
    );
    await p.evaluate(() => {
      app.game.setCam('cockpit');
      app.game.camReset = true;
    });
    await p.waitForTimeout(2500);
    await shot('d2');
    await p.evaluate(() => {
      app.game.setCam('tv');
      app.game.camReset = true;
    });
    await p.waitForTimeout(2500);
    await shot('d3');
  },
};
