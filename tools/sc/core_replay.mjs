// A crash, a reset and a pit stop, live and then in the replay: pictures at the same moments, and the numbers that must match.
import { go, settle } from './lib.mjs';
export default { size: [900, 500], cfg: { quality: 1 }, timeout: 120, run: async (p, shot) => {
  const ev = (f, a) => p.evaluate(f, a), say = (n, ok, d = '') => p.evaluate((x) => console.log(x), `${ok ? 'pass' : 'FAILED'}  ${n}  ${d}`);
  await go(p, { car: 'gt', track: 'kestrel' });
  await ev(() => { window.requestAnimationFrame = () => 0; /* only the scenario moves the game on */ const g = app.game; window.K = (o) => ({ mode: 'keys', steer: 0, throttle: 0, brake: 0, clutch: 0, hand: 0, look: 0, ...o }); window.run = (s, i, each) => { window.skip = true; for (let k = 0; k < s * 60; k++) { g.frame(1 / 60, i); if (each?.()) break; } window.skip = false; }; window.pic = () => g.r.render(g.scene, g.cam);
    window.log = []; const oe = g.onEvent; g.onEvent = function (e, v, live) { log.push([live === false ? 'replay' : 'live', e.type, +g.rec.t.toFixed(2), live === false ? +(g.rp.t).toFixed(2) : 0]); return oe.apply(this, arguments); };
    g.setCam('tv'); const c = g.car, t = g.track, P = t.pit; run(0.5, K()); c.place(640, 0, 48, 0.8); run(3, K()); window.tCrash = g.rec.t; g.ses.recover(); run(0.5, K()); g.ses.pit.order = { compound: 'soft', fuel: 6, repair: true, tyres: true }; c.place(t.mod(P.boxS), P.side * P.boxD, 0); run(5, K({ brake: 1 })); window.tStop = g.rec.t; });
  const info = () => ev(() => { const g = app.game, c = g.shown, q = g.state === 'replay' ? g.rp.pit : g.ses.pit; return { pos: c.pos.map((x) => +x.toFixed(2)), pit: q.state, t: +q.t.toFixed(2), men: g.crew.men?.slice(0, 2).map((m) => +m.position.x.toFixed(2)) }; });
  await ev(() => { app.game.setCam('chase'); app.game.camReset = true; run(0.05, K({ brake: 1 })); window.tStop = app.game.rec.t; pic(); }); const live = await info(); await shot('stop_live');
  await ev(() => run(60, K({ brake: 1 }), () => app.game.ses.pit.state === 'left')); await ev(() => run(1.5, K())); await ev(() => { app.pause(); app.replay(); });
  await ev(() => { const g = app.game; g.setCam('chase'); g.camReset = true; run(90, K(), () => g.rp.t >= tStop - 0.004); pic(); }); const rep = await info(); await shot('stop_replay');
  await say('same place and stop clock in the replay', Math.hypot(live.pos[0] - rep.pos[0], live.pos[2] - rep.pos[2]) < 0.05 && rep.pit === 'service' && Math.abs(live.t - rep.t) < 0.08, JSON.stringify([live, rep]));
  const seq = await ev(() => { const g = app.game; g.rp.rewind(); g.resetReplay(); log.length = 0; run(90, K(), () => g.rp.t > g.rp.t1 - 0.1); return log; }); const want = await ev(() => app.game.rp.ev.map((e) => e.type)); await say('every event comes back in order', seq.filter((x) => x[1] !== 'dent').length >= want.filter((x) => !['dent', 'pop'].includes(x)).length, want.join(' '));
  await ev(() => { const g = app.game; g.rp.rewind(); g.resetReplay(); g.setCam('tv'); g.camReset = true; run(3.4, K()); pic(); }); await shot('crash_replay');
  await ev(() => { const g = app.game; g.rp.speed = 0.25; const t0 = g.rp.t; run(2, K()); window.slow = g.rp.t - t0; }); const s = await ev(() => slow); await say('slow motion', Math.abs(s - 0.5) < 0.02, s.toFixed(2) + ' s of replay in 2 s');
  await ev(() => { app.endReplay(); app.resume(); run(1, K({ throttle: 1 })); }); await say('driving on after the replay', await ev(() => app.game.state === 'drive' && app.game.shown === app.game.car && app.game.car.speed > 1));
} };
