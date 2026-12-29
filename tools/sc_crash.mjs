import { setup, auto, cam } from './lib.mjs';
export default {
  run: async (p, shot) => {
    await setup(p, { car: 'gt', livery: 'petrol', weather: 'clear', tod: 'midday', track: 'kestrel' });
    await auto(p, 0.86, 3);
    // aim at the outside barrier of turn 1 without braking
    await p.evaluate(() => {
      const g = app.game;
      g.ses.setAuto(false);
      g.car.place(300, 0, 62);
      window.inp = { mode: 'direct', delta: 0, steer: 0, throttle: 0.4, brake: 0 };
      go2(2.55, window.inp);
    });
    await cam(p, 'far');
    await p.evaluate(() => {
      window.skip = true;
    });
    for (const [n, t] of [
      ['c1', 0.15],
      ['c2', 0.4],
      ['c3', 1.2],
    ]) {
      await p.evaluate((t) => {
        go2(t, { ...inp, throttle: 0 });
        window.skip = true;
        const g = app.game;
        const f = g.frame.bind(g);
        window.skip = false;
        g.r.render(g.scene, g.cam);
        app.game.state = 'paused';
      }, t);
      await p.waitForTimeout(500);
      await shot(n);
      await p.evaluate(() => {
        app.game.state = 'drive';
      });
    }
    console.log(
      await p.evaluate(() =>
        JSON.stringify({
          d: app.game.car.dmg,
          peak: app.game.car.peakG,
          v: app.game.car.speed,
          off: app.game.car.wheels.map((w) => w.off),
          deb: app.game.debris.list.length,
        }),
      ),
    );
    await p.evaluate(() => {
      app.pause();
    });
    await p.waitForTimeout(500);
    await shot('c4');
    await p.evaluate(() => {
      app.replay();
    });
    await p.waitForTimeout(2500);
    await shot('c5');
    await p.evaluate(() => {
      app.endReplay();
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      app.menu.pitOrder();
    });
    await p.waitForTimeout(400);
    await shot('c6');
    await p.evaluate(() => {
      app.menu.shut();
      app.resume();
      app.game.ses.recover();
    });
    await p.waitForTimeout(600);
    await shot('c7');
    // pit box service
    await p.evaluate(() => {
      const g = app.game,
        t = g.track,
        P = t.pit;
      const c = g.car;
      c.place(t.mod(P.boxS - 26), P.side * P.laneD, 12);
      g.ses.pit.inLane = false;
      g.setCam('far');
      g.camReset = true;
    });
    await p.evaluate(() => {
      const g = app.game,
        t = g.track,
        P = t.pit,
        c = g.car;
      window.skip = true;
      for (let i = 0; i < 600; i++) {
        let s = c.loc.s;
        if (s > t.length / 2) s -= t.length;
        const d = P.boxS - s,
          e = c.loc.lat * P.side - (d < 24 ? P.boxD : P.laneD),
          L = c.loc.i,
          yaw = Math.atan2(c.R[2] * t.tz[L] - c.R[8] * t.tx[L], c.R[2] * t.tx[L] + c.R[8] * t.tz[L]);
        const need = c.speed ** 2 / 2 / Math.max(0.2, d);
        app.game.frame(0.02, {
          mode: 'direct',
          steer: 0,
          delta: -Math.max(-2, Math.min(2, e)) * P.side * 0.12 - yaw * 1.1,
          throttle: need < 3 && c.speed < 6 && d > 0.6 ? 0.25 : 0,
          brake: d < 0.7 ? 1 : need > 3 ? Math.min(1, need / 9) : 0,
        });
        if (g.ses.pit.state === 'service' && g.ses.pit.t > 3) break;
      }
      window.skip = false;
      console.log(g.ses.pit.state, g.ses.pit.dist);
    });
    await p.waitForTimeout(500);
    await shot('c8');
  },
};
