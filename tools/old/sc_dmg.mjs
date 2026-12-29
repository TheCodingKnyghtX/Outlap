import { setup, auto, cam } from './lib.mjs';
export default {
  run: async (p, shot) => {
    let k = 0;
    for (const [car, liv, v, yaw] of [
      ['gt', 'petrol', 34, 0.7],
      ['club', 'papaya', 30, 1.2],
      ['formula', 'chalk', 40, 0.5],
    ]) {
      await setup(p, { car, track: 'marrow', livery: liv });
      await p.evaluate(
        ([v, yaw]) => {
          const g = app.game,
            t = g.track;
          g.car.place(2000, 0, v, yaw);
          go2(2.2, { mode: 'direct', delta: 0, steer: 0, throttle: 0, brake: 0.5 });
          const c = g.car,
            pp = c.pos;
          g.state = 'hold';
          const i = c.loc.i,
            sg = -1,
            nx = t.tz[i] * sg,
            nz = -t.tx[i] * sg,
            R = c.R;
          g.fx.clear();
          g.cam.position.set(pp[0] + nx * 4.6 + R[2] * 3.2, pp[1] + 1.5, pp[2] + nz * 4.6 + R[8] * 3.2);
          g.cam.up.set(0, 1, 0);
          g.cam.lookAt(pp[0] + R[2] * 0.7, pp[1], pp[2] + R[8] * 0.7);
          g.cam.fov = 44;
          g.cam.updateProjectionMatrix();
          g.r.render(g.scene, g.cam);
          console.log(
            JSON.stringify(c.dmg),
            'peak',
            c.peakG.toFixed(0),
            c.wheels.map((w) => w.off),
          );
        },
        [v, yaw],
      );
      await p.waitForTimeout(400);
      await shot('o' + k++);
      await p.evaluate(() => {
        app.game.state = 'drive';
      });
    }
  },
};
