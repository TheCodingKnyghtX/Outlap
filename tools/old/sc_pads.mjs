import { setup, auto, cam } from './lib.mjs';
const fake = () => {
  window.FP = [];
  const mk = (id, mapping, na, nb, index) => ({
    id,
    mapping,
    index,
    connected: true,
    axes: new Array(na).fill(0),
    buttons: Array.from({ length: nb }, () => ({ value: 0, pressed: false })),
    vibrationActuator: {
      effects: ['dual-rumble'],
      playEffect: (t, o) => {
        (window.RB ||= []).push([t, o.strongMagnitude, o.weakMagnitude]);
        return Promise.resolve();
      },
      reset: () => Promise.resolve(),
    },
  });
  navigator.getGamepads = () => FP;
  window.mk = mk;
  window.press = (p, i, v) => {
    p.buttons[i] = { value: v, pressed: v > 0.5 };
  };
};
const T = (p, ms = 250) => p.waitForTimeout(ms);
export default {
  run: async (p, shot) => {
    await p.evaluate(fake);
    // ----- controller: menu navigation and driving
    await p.evaluate(() => {
      FP.push(mk('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b12)', 'standard', 4, 17, 0));
      window.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: FP[0] }));
    });
    const tap = async (i) => {
      await p.evaluate((i) => press(FP[0], i, 1), i);
      await T(p, 90);
      await p.evaluate((i) => press(FP[0], i, 0), i);
      await T(p, 90);
    };
    const foc = () =>
      p.evaluate(
        () =>
          document.activeElement?.textContent?.slice(0, 40) +
          '|' +
          (document.activeElement?.getAttribute('aria-pressed') ?? document.activeElement?.getAttribute('aria-selected') ?? ''),
      );
    await T(p, 400);
    console.log('focus', await foc());
    await tap(12);
    console.log('up', await foc());
    await tap(12);
    console.log('up', await foc());
    await tap(12);
    console.log('up', await foc());
    await tap(0);
    await T(p, 1500);
    console.log('A', await foc(), await p.evaluate(() => app.cfg.car + ' ' + app.game.carK));
    await tap(5);
    console.log('RB tab', await foc());
    await tap(5);
    console.log('RB tab', await foc());
    await tap(13);
    await tap(13);
    console.log('down x2', await foc());
    await shot('w0');
    await tap(4);
    await tap(4);
    console.log('LB back', await foc());
    await tap(9);
    await p.waitForFunction(() => app.game.state === 'drive', null, { timeout: 60000 });
    await T(p, 300);
    await p.evaluate(() => {
      press(FP[0], 7, 1);
      FP[0].axes[0] = 0;
    });
    await T(p, 1500);
    console.log(
      'drive',
      await p.evaluate(() =>
        JSON.stringify([app.input.mode, app.game.car.input.throttle, app.game.car.speed.toFixed(1), app.game.car.gear]),
      ),
    );
    await p.evaluate(() => {
      FP[0].axes[0] = -0.6;
    });
    await T(p, 500);
    console.log(
      'steer left',
      await p.evaluate(() =>
        JSON.stringify([
          app.input.s.steer.toFixed(2),
          app.game.car.delta.toFixed(3),
          app.game.car.w[1].toFixed(3),
          'rumbles',
          window.RB?.length,
          RB?.slice(-1),
        ]),
      ),
    );
    await p.evaluate(() => {
      FP[0].axes[0] = 0;
      press(FP[0], 7, 0);
    });
    await tap(3);
    console.log('cam', await p.evaluate(() => app.cfg.cam));
    await tap(12);
    await T(p, 300);
    console.log('pit dialog', await p.evaluate(() => [document.getElementById('dlg').open, app.game.state].join()));
    await tap(13);
    await tap(1);
    await T(p, 300);
    console.log('after B', await p.evaluate(() => [document.getElementById('dlg').open, app.game.state, app.menu.root.hidden].join()));
    await tap(9);
    await T(p, 300);
    console.log('pause', await p.evaluate(() => app.game.state));
    await tap(9);
    await T(p, 300);
    console.log('resume', await p.evaluate(() => app.game.state));
    await tap(9);
    await T(p, 200);
    await p.evaluate(() => app.toMenu());
    await p.waitForFunction(() => app.game.state === 'menu' && document.getElementById('load').hidden, null, { timeout: 60000 });
    // ----- wheel: MOZA-like device, separate pedals that rest at +1 and only report once moved
    await p.evaluate(() => {
      FP.length = 0;
      FP.push(
        mk('MOZA R3 Base (Vendor: 346e Product: 0005)', '', 8, 128, 0),
        mk('SR-P Lite pedals (Vendor: 346e Product: 0003)', '', 3, 0, 1),
      );
      FP[1].axes = [0, 0, 0];
      window.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: FP[0] }));
    });
    await T(p, 300);
    await shot('w1');
    await p.evaluate(() => {
      const g = app.game,
        r = g.r.render;
      g.r.render = function (...a) {
        if (!window.skip) r.apply(this, a);
      };
      window.skip = true;
      app.menu.wizard();
    });
    await T(p, 600);
    const step = () =>
      p.evaluate(() => document.querySelector('#dlg .step')?.textContent + ' / ' + document.querySelector('#dlg p')?.textContent);
    console.log(await step());
    const ramp = async (d, a, from, to, n = 8) => {
      for (let i = 0; i <= n; i++) {
        await p.evaluate(
          ([d, a, v]) => {
            FP[d].axes[a] = v;
          },
          [d, a, from + ((to - from) * i) / n],
        );
        await T(p, 30);
      }
    };
    await ramp(0, 0, 0, -0.16);
    await T(p, 1100);
    console.log(await step());
    await ramp(0, 0, -0.16, 0, 3);
    for (const a of [2, 1]) {
      await ramp(1, a, a === 2 ? 0.96 : 0.35, -1);
      await T(p, 700);
      await ramp(1, a, -1, 1);
      await T(p, 1300);
      console.log(await step());
    }
    await p.evaluate(() => [...document.querySelectorAll('#dlg button')].find((b) => /no clutch/.test(b.textContent)).click());
    await T(p, 600);
    console.log(await step());
    for (const b of [13, 12]) {
      await p.evaluate((b) => press(FP[0], b, 1), b);
      await T(p, 120);
      await p.evaluate((b) => press(FP[0], b, 0), b);
      await T(p, 1100);
      console.log(await step());
    }
    console.log(await p.evaluate(() => JSON.stringify(app.cfg.wheel)));
    await p.evaluate(() => {
      app.cfg.gearbox = 'seq';
      window.skip = false;
    });
    await setup(p, { cam: 'cockpit' });
    await p.evaluate(() => {
      app.game.setCam('cockpit');
      FP[0].axes[0] = -0.25;
      FP[1].axes[2] = -1;
      FP[1].axes[1] = 1;
    });
    await T(p, 900);
    console.log(
      'wheel drive',
      await p.evaluate(() =>
        JSON.stringify([app.input.mode, app.input.s, app.game.car.delta.toFixed(3), app.game.car.gear, app.game.car.speed.toFixed(1)]),
      ),
    );
    await p.evaluate(() => press(FP[0], 13, 1));
    await T(p, 300);
    console.log('upshift', await p.evaluate(() => app.game.car.gearTarget));
    await shot('w3');
  },
};
