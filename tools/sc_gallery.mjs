import { setup, auto, cam } from './lib.mjs';
const quiet = (p) => p.evaluate(() => document.getElementById('h-msg').replaceChildren());
export default {
  page: { viewport: { width: 1600, height: 900 } },
  cfg: { quality: 2, adapt: false, hud: true },
  run: async (p, shot) => {
    const W = (ms) => p.waitForTimeout(ms),
      base = { weather: 'clear', tod: 'midday', compound: 'medium', track: 'kestrel', fuel: null, start: 'rolling' };
    const snap = async (n, ms = 2200) => {
      await W(ms);
      await quiet(p);
      await W(250);
      await shot(n);
      console.log('shot', n);
    };
    await W(2500);
    await shot('01');
    console.log('menu');
    await setup(p, { ...base, car: 'gt', livery: 'petrol' });
    await auto(p, 0.9, 24);
    await cam(p, 'chase');
    await snap('02');
    await auto(p, 0.9, 5.2);
    await cam(p, 'cockpit');
    await snap('03');
    await setup(p, { ...base, car: 'formula', livery: 'chalk' });
    await auto(p, 0.9, 31);
    await cam(p, 'cockpit');
    await snap('04');
    await setup(p, { ...base, car: 'gt', livery: 'racing', weather: 'heavy', compound: 'wet' });
    await auto(p, 0.86, 60.5);
    await cam(p, 'chase');
    await snap('05');
    await setup(p, { ...base, car: 'gt', livery: 'violet', tod: 'night', track: 'marrow' });
    await auto(p, 0.86, 26);
    await cam(p, 'chase');
    await snap('06');
    await setup(p, { ...base, car: 'club', livery: 'papaya', tod: 'evening', track: 'marrow' });
    await auto(p, 0.86, 74);
    await cam(p, 'far');
    await snap('07');
    // pit stop
    await setup(p, { ...base, car: 'gt', livery: 'petrol' });
    await p.evaluate(() => {
      const g = app.game,
        t = g.track,
        P = t.pit,
        c = g.car;
      c.place(t.mod(P.boxS - 26), P.side * P.laneD, 12);
      g.setCam('far');
      g.camReset = true;
      g.ses.pit.order = { compound: 'soft', fuel: 20, repair: true, tyres: true, set: true };
      window.skip = true;
      for (let i = 0; i < 600; i++) {
        let s = c.loc.s;
        if (s > t.length / 2) s -= t.length;
        const d = P.boxS - s,
          e = c.loc.lat * P.side - (d < 24 ? P.boxD : P.laneD),
          L = c.loc.i,
          yaw = Math.atan2(c.R[2] * t.tz[L] - c.R[8] * t.tx[L], c.R[2] * t.tx[L] + c.R[8] * t.tz[L]),
          need = c.speed ** 2 / 2 / Math.max(0.2, d);
        g.frame(0.02, {
          mode: 'direct',
          steer: 0,
          delta: -Math.max(-2, Math.min(2, e)) * P.side * 0.12 - yaw * 1.1,
          throttle: need < 3 && c.speed < 6 && d > 0.6 ? 0.25 : 0,
          brake: d < 0.7 ? 1 : need > 3 ? Math.min(1, need / 9) : 0,
        });
        if (g.ses.pit.state === 'service' && g.ses.pit.t > 1.6) break;
      }
      window.skip = false;
    });
    await snap('08', 900);
    // crash: concrete wall on the street circuit, chase view
    await setup(p, { ...base, car: 'gt', livery: 'chalk', track: 'marrow' });
    await p.evaluate(() => {
      const g = app.game;
      g.setCam('far');
      g.car.place(2000, 0, 44, 0.55);
      go2(0.95, { mode: 'direct', delta: 0, steer: 0, throttle: 0, brake: 0.3 });
      g.input.poll = ((f) =>
        function (dt) {
          const s = f.call(this, dt);
          s.mode = 'direct';
          s.delta = 0;
          s.brake = 0.6;
          return s;
        })(g.input.poll);
    });
    await snap('09', 1500);
    console.log(
      await p.evaluate(() => JSON.stringify([app.game.car.dmg.front, app.game.car.wheels.map((w) => w.off), app.game.car.peakG | 0])),
    );
  },
};
