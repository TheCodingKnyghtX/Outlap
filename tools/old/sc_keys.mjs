export default {
  page: { viewport: { width: 800, height: 450 } },
  cfg: { quality: 0 },
  run: async (p, shot) => {
    const g = (f) => p.evaluate(f),
      T = (ms) => p.waitForTimeout(ms);
    await p.waitForFunction(() => document.activeElement.className === 'go');
    console.log('focused', await g(() => document.activeElement.className));
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => app.game.state === 'drive', null, { timeout: 60000 });
    await T(1500);
    await g(() => {
      const G = app.game,
        r = G.r.render;
      G.r.render = function (...a) {
        if (!window.skip) r.apply(this, a);
      };
      window.skip = true;
    });
    await T(300);
    const v0 = await g(() => app.game.car.speed);
    await p.keyboard.down('w');
    await T(2500);
    console.log('throttle', v0.toFixed(1), '→', await g(() => app.game.car.speed.toFixed(1) + ' ' + app.input.mode));
    await p.keyboard.down('a');
    await T(300);
    console.log('left', await g(() => app.game.car.delta.toFixed(3) + ' yaw ' + app.game.car.w[1].toFixed(2)));
    await p.keyboard.up('a');
    await p.keyboard.up('w');
    await p.keyboard.down('ArrowDown');
    await T(1500);
    console.log('brake', await g(() => app.game.car.speed.toFixed(1)));
    await p.keyboard.up('ArrowDown');
    await p.keyboard.press('c');
    await T(200);
    console.log('cam', await g(() => app.cfg.cam));
    await p.keyboard.press('r');
    await T(300);
    console.log('recover', await g(() => app.game.car.speed.toFixed(1) + ' ' + app.game.ses.timer.valid));
    await p.keyboard.press('p');
    await T(300);
    console.log('pit', await g(() => document.getElementById('dlg').open + ' ' + app.game.state));
    await p.keyboard.press('Escape');
    await T(300);
    console.log('esc', await g(() => document.getElementById('dlg').open + ' ' + app.game.state));
    await p.keyboard.press('Escape');
    await T(300);
    console.log('pause', await g(() => app.game.state));
    await p.keyboard.press('Escape');
    await T(300);
    console.log('resume', await g(() => app.game.state));
    await p.keyboard.press('Backspace');
    await T(1500);
    console.log('restart', await g(() => app.game.state + ' ' + app.game.car.speed.toFixed(1)));
    await p.keyboard.press('t');
    await T(100);
    await g(() => {
      window.skip = false;
    });
    await p.keyboard.down('w');
    await T(1500);
    await shot('k');
  },
};
