import { setup, auto, cam } from './lib.mjs';
export default {
  cfg: { quality: 0 },
  run: async (p, shot) => {
    await setup(p, { car: 'gt', track: 'kestrel', fuel: 12 });
    await p.evaluate(() => {
      app.game.ses.setAuto(true, 0.9);
    });
    await p.evaluate(() => {
      const S = app.game.ses;
      let n = 0;
      window.skip = true;
      while (S.timer.laps.length < 1 && n++ < 6000) {
        app.input.poll(0.025);
        app.game.frame(0.025, app.input.s);
      }
      window.skip = false;
    });
    await p.waitForTimeout(1400);
    await shot('l1');
    await p.evaluate(() => {
      const S = app.game.ses;
      let n = 0;
      window.skip = true;
      while (S.timer.laps.length < 2 && n++ < 6000) {
        app.input.poll(0.025);
        app.game.frame(0.025, app.input.s);
      }
      window.skip = false;
    });
    await p.waitForTimeout(1400);
    await shot('l2');
    await p.evaluate(() => app.pause());
    await p.waitForTimeout(300);
    await shot('l3');
    console.log(
      await p.evaluate(() =>
        JSON.stringify({
          laps: app.game.ses.timer.laps.map((l) => [l.time.toFixed(3), l.valid, l.why, l.record]),
          store: Object.keys(localStorage),
          who: app.game.ghostWho,
          per: app.hud.perLap,
          wear: app.game.car.wheels.map((w) => w.wear.toFixed(3)),
        }),
      ),
    );
    await p.evaluate(() => app.toMenu());
    await p.waitForFunction(() => app.game.state === 'menu' && document.getElementById('load').hidden, null, { timeout: 60000 });
    await p.evaluate(() => {
      app.menu.tab = 'records';
      app.menu.draw();
    });
    await p.waitForTimeout(500);
    await shot('l4');
    // audio levels
    for (const car of ['gt', 'formula', 'club']) {
      await setup(p, { car, fuel: null });
      console.log(
        car,
        await p.evaluate(async () => {
          const s = app.sound,
            c = s.ctx,
            a = c.createAnalyser();
          a.fftSize = 8192;
          s.master.connect(a);
          const D = new Float32Array(8192),
            F = new Float32Array(4096);
          const out = [];
          const real = app.game.frame.bind(app.game);
          app.game.frame = () => {};
          for (const [n, rpm, thr, v] of [
            ['idle', 0.1, 0, 0],
            ['mid on', 0.6, 1, 30],
            ['red on', 0.98, 1, 50],
            ['red off', 0.95, 0, 50],
          ]) {
            const G = app.game.car;
            G.we = (Math.max(G.spec.engine.idle, rpm * G.spec.engine.red) * Math.PI) / 30;
            G.thrEff = thr;
            G.vel = [0, 0, v];
            for (let i = 0; i < 25; i++) {
              s.update(G, { active: true, inside: false, w: { rain: 0 } });
              await new Promise((r) => setTimeout(r, 25));
            }
            a.getFloatTimeDomainData(D);
            a.getFloatFrequencyData(F);
            let e = 0,
              pk = 0;
            for (const x of D) {
              e += x * x;
              pk = Math.max(pk, Math.abs(x));
            }
            let bi = 0,
              bv = -999,
              cen = 0,
              tot = 0;
            for (let i = 2; i < 4096; i++) {
              if (F[i] > bv) {
                bv = F[i];
                bi = i;
              }
              const w = 10 ** (F[i] / 10);
              cen += w * i;
              tot += w;
            }
            out.push(
              `${n}: rms ${Math.sqrt(e / 8192).toFixed(3)} peak ${pk.toFixed(2)} main ${((bi * c.sampleRate) / 8192).toFixed(0)}Hz centroid ${(((cen / tot) * c.sampleRate) / 8192).toFixed(0)}Hz`,
            );
          }
          app.game.frame = real;
          return out.join(' | ') + ' state ' + c.state;
        }),
      );
    }
  },
};
