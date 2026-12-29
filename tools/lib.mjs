export const setup = async (p, cfg = {}) => {
  await p.evaluate((c) => {
    Object.assign(app.cfg, c);
    app.menu.draw();
  }, cfg);
  await p.evaluate(() => app.go());
  await p.waitForFunction(() => app.game.state === 'drive', null, { timeout: 90000 });
  await p.evaluate(() => {
    const g = app.game;
    if (!window.go2) {
      g.r.render = ((r) =>
        function (...a) {
          if (window.skip) return;
          return r.apply(this, a);
        })(g.r.render);
      window.go2 = (t, inp) => {
        window.skip = true;
        for (let i = 0; i < t * 40; i++) {
          app.input.poll(0.025);
          g.frame(0.025, inp || app.input.s);
        }
        window.skip = false;
      };
    }
  });
};
export const auto = (p, grip, t) =>
  p.evaluate(
    ([g, t]) => {
      app.game.ses.setAuto(true, g);
      go2(t);
    },
    [grip, t],
  );
export const cam = (p, c) =>
  p.evaluate((c) => {
    app.game.setCam(c);
    app.game.camReset = true;
    app.game.tvc = null;
  }, c);
