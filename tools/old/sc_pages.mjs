import { setup, auto, cam } from './lib.mjs';
export default {
  run: async (p, shot) => {
    await p.waitForTimeout(500);
    for (const t of ['setup', 'aids', 'controls', 'display', 'records']) {
      await p.evaluate((t) => {
        app.menu.tab = t;
        app.menu.draw();
      }, t);
      await p.waitForTimeout(250);
      await shot('m' + t);
    }
    await p.evaluate(() => {
      app.menu.tab = 'drive';
      app.menu.draw();
      document.querySelector('.page').scrollTop = 460;
    });
    await p.waitForTimeout(200);
    await shot('n1');
    // concrete crash close-up
    await setup(p, { car: 'gt', track: 'marrow', livery: 'papaya' });
    await p.evaluate(() => {
      const g = app.game,
        t = g.track;
      g.car.place(t.corners[1].s0 - 30, 0, 38, 0.32);
      go2(2.6, { mode: 'direct', delta: 0, steer: 0, throttle: 0, brake: 0 });
      const c = g.car,
        pp = c.pos;
      g.state = 'hold';
      const R = c.R;
      const f = [R[2], R[8]];
      g.cam.position.set(pp[0] + f[0] * 4.6 + f[1] * 2.6, pp[1] + 1.1, pp[2] + f[1] * 4.6 - f[0] * 2.6);
      g.cam.up.set(0, 1, 0);
      g.cam.lookAt(pp[0] + f[0] * 0.6, pp[1], pp[2] + f[1] * 0.6);
      g.cam.fov = 42;
      g.cam.updateProjectionMatrix();
      g.r.render(g.scene, g.cam);
      console.log(JSON.stringify(c.dmg), c.peakG);
    });
    await p.waitForTimeout(400);
    await shot('o1');
    await p.evaluate(() => {
      const g = app.game;
      g.state = 'drive';
      app.game.ses.recover();
    });
    await setup(p, { car: 'formula', track: 'marrow', livery: 'chalk' });
    await p.evaluate(() => {
      const g = app.game,
        t = g.track;
      g.car.place(t.corners[1].s0 - 30, 0, 42, 0.42);
      go2(1.9, { mode: 'direct', delta: 0, steer: 0, throttle: 0, brake: 0 });
      const c = g.car,
        pp = c.pos;
      g.state = 'hold';
      const R = c.R;
      const f = [R[2], R[8]];
      g.cam.position.set(pp[0] + f[0] * 4.6 + f[1] * 2.6, pp[1] + 1.4, pp[2] + f[1] * 4.6 - f[0] * 2.6);
      g.cam.up.set(0, 1, 0);
      g.cam.lookAt(pp[0] + f[0] * 0.6, pp[1], pp[2] + f[1] * 0.6);
      g.cam.fov = 46;
      g.cam.updateProjectionMatrix();
      g.r.render(g.scene, g.cam);
      console.log(JSON.stringify(c.dmg), c.peakG);
    });
    await p.waitForTimeout(400);
    await shot('o2');
  },
};
