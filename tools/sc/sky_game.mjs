// The whole game through the new finish: rain, night, cockpit, menu, soft layer, quality change, lost graphics context.
import { go, auto, cam, quiet, settle } from './lib.mjs';
export default { size: [900, 500], timeout: 400, run: async (p, shot) => {
  const say = (x) => p.evaluate((x) => console.log(x), String(x));
  await settle(p); await shot('menu');
  await go(p, { car: 'gt', track: 'kestrel', weather: 'heavy', compound: 'wet', livery: 'green' }); await auto(p, 0.8, 14); await cam(p, 'chase'); await quiet(p); await settle(p); await shot('rain');
  await cam(p, 'cockpit'); await quiet(p); await settle(p); await shot('cockpit');
  await go(p, { car: 'gt', track: 'marrow', tod: 'evening' }); await auto(p, 0.86, 12); await cam(p, 'chase'); await quiet(p); await p.evaluate(() => app.game.post.time.show(true)); await settle(p, 1500); await shot('evening');
  await say(await p.evaluate(async () => { // lose the graphics context and get it back
    const g = app.game, e = g.r.getContext().getExtension('WEBGL_lose_context'), w = (ms) => new Promise((r) => setTimeout(r, ms));
    e.loseContext(); await w(500); e.restoreContext(); await w(2500); return 'context back, lost=' + g.r.getContext().isContextLost() + ' error ' + g.r.getContext().getError(); }));
  await shot('restored');
  await say(await p.evaluate(async () => { // adaptive scale, quality changes, odd sizes
    const g = app.game, w = (ms) => new Promise((r) => setTimeout(r, ms)), o = [];
    for (const s of [0.55, 0.7, 1]) { g.scale = s; g.resize(); await w(200); o.push(g.post.w + 'x' + g.post.h); }
    g.scale = 0.55; g.resize(); await w(300); return o.join(' ') + ' error ' + g.r.getContext().getError(); }));
  await shot('scaled');
  await say(await p.evaluate(async () => { const g = app.game, w = (ms) => new Promise((r) => setTimeout(r, ms)), m = []; g.scale = 1;
    for (const q of [2, 0, 1]) { app.cfg.quality = q; g.resize(); app.go(); await w(2500); m.push(q + ': ' + g.r.info.memory.textures + ' textures, ' + g.post.w + 'x' + g.post.h); } return m.join('; ') + ' error ' + g.r.getContext().getError(); }));
  await shot('quality');
} };
