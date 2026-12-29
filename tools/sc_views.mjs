export default {
  run: async (p, shot) => {
    await p.click('.go');
    await p.waitForFunction(() => app.game.state === 'drive', null, { timeout: 60000 });
    // skip ahead quickly without drawing
    await p.evaluate(() => {
      const g = app.game;
      g.ses.setAuto(true, 0.9);
      g.r.render = ((r) =>
        function (...a) {
          if (window.skip) return;
          return r.apply(this, a);
        })(g.r.render);
      window.skip = true;
      const go = (t) => {
        for (let i = 0; i < t * 40; i++) g.frame(0.025, app.input.s);
      };
      window.go2 = go;
      go(24);
      window.skip = false;
    });
    await p.waitForTimeout(700);
    await shot('v1');
    for (const [i, c] of [
      ['v2', 'cockpit'],
      ['v3', 'bonnet'],
      ['v4', 'tcam'],
      ['v5', 'far'],
    ]) {
      await p.evaluate((c) => {
        app.game.setCam(c);
        app.game.camReset = true;
        window.skip = true;
        go2(3);
        window.skip = false;
      }, c);
      await p.waitForTimeout(500);
      await shot(i);
    }
    await p.evaluate(() => {
      app.game.setCam('chase');
      window.skip = true;
      go2(62);
      window.skip = false;
    });
    await p.waitForTimeout(400);
    await shot('v6');
    console.log(
      await p.evaluate(() =>
        JSON.stringify({
          laps: app.game.ses.timer.laps.map((l) => [l.time, l.valid, l.why]),
          delta: app.game.ses.timer.delta,
          ghost: app.game.ghostWho,
          per: app.hud.perLap,
        }),
      ),
    );
  },
};
