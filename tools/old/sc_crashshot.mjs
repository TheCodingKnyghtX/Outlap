import { setup, cam } from './lib.mjs';
export default {
  page: { viewport: { width: 1600, height: 900 } },
  cfg: { quality: 2, adapt: false },
  run: async (p, shot) => {
    await setup(p, {
      weather: 'clear',
      tod: 'midday',
      compound: 'medium',
      track: 'marrow',
      fuel: null,
      start: 'rolling',
      car: 'gt',
      livery: 'petrol',
    });
    await p.evaluate(() => {
      const g = app.game;
      g.setCam('tv');
      g.camReset = true;
      g.input.poll = ((f) =>
        function (dt) {
          const s = f.call(this, dt);
          s.mode = 'direct';
          s.delta = 0;
          s.brake = 0.5;
          s.throttle = 0;
          return s;
        })(g.input.poll);
    });
    // the game's own trackside cameras, at a few points along the seafront straight
    let k = 0;
    for (const [s, yaw, t] of [
      [1930, 0.75, 1.0],
      [2010, 0.9, 1.3],
      [2090, -0.8, 1.1],
      [1850, -0.9, 1.4],
    ]) {
      await p.evaluate(
        ([s, yaw, t]) => {
          const g = app.game;
          g.car.resetDamage();
          g.car.newTyres();
          g.car.deformed = 0;
          g.defAt = 0;
          g.debris.clear();
          g.fx.clear();
          g.resetModel();
          g.car.place(s, 0, 36, yaw);
          g.tvc = null;
          g.camReset = true;
          go2(t, { mode: 'direct', delta: 0, steer: 0, throttle: 0, brake: 0.4 });
        },
        [s, yaw, t],
      );
      await p.waitForTimeout(1300);
      await p.evaluate(() => document.getElementById('h-msg').replaceChildren());
      await shot('t' + k++);
    }
  },
};
