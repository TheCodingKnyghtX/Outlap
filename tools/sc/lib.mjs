// Helpers for scenarios that run the whole game.
//   go(p, cfg)        change settings and go to the track, e.g. { car:'gt', track:'marrow', weather:'heavy', compound:'wet', tod:'night', livery:'chalk' }
//   auto(p, grip, s)  let the scripted driver drive s seconds without drawing (0.86 is brisk, use about the same in the wet)
//   cam(p, id)        chase far cockpit bonnet nose tcam tv
//   quiet(p)          clear pop-up messages before a picture
export const go = async (p, cfg = {}) => {
  await p.evaluate((c) => { Object.assign(app.cfg, { weather: 'clear', tod: 'midday', compound: 'medium', fuel: null, start: 'rolling' }, c); app.go(); }, cfg);
  await p.waitForFunction(() => app.game.state === 'drive' && document.getElementById('load').hidden, null, { timeout: 90000 });
  await p.evaluate(() => { const g = app.game; if (window.go2) return; const r = g.r.render; g.r.render = function (...a) { if (!window.skip) return r.apply(this, a); }; window.go2 = (t, inp) => { window.skip = true; for (let i = 0; i < t * 40; i++) { app.input.poll(0.025); g.frame(0.025, inp || app.input.s); } window.skip = false; g.sky.clouds?.whole(); }; });
};
export const auto = (p, grip, t) => p.evaluate(([g, t]) => { app.game.ses.setAuto(true, g); go2(t); }, [grip, t]);
export const cam = (p, c) => p.evaluate((c) => { app.game.setCam(c); app.game.camReset = true; app.game.tvc = null; }, c);
export const quiet = (p) => p.evaluate(() => document.getElementById('h-msg').replaceChildren());
export const settle = (p, ms = 900) => p.waitForTimeout(ms);
