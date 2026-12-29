// Whole-game smoke test with numbers to compare: menu, a drive in two cars, pause, replay.
// Small picture on purpose: this runs before every landing and pixels are what this machine is slow at.
import { go, auto, cam, settle } from './lib.mjs';
export default { size: [512, 288], run: async (p, shot) => {
  for (const c of [{ car: 'gt', track: 'kestrel' }, { car: 'formula', track: 'marrow', weather: 'light', compound: 'inter', tod: 'night' }]) {
    await go(p, c); await auto(p, 0.84, 16); await cam(p, 'chase'); await settle(p); await shot(c.car);
    console.log; const n = await p.evaluate(() => { const g = app.game, t0 = performance.now(); go2(6); const js = (performance.now() - t0) / 240, i = g.r.info; return `drive ok, ${js.toFixed(2)} ms of script per frame, ${i.render.calls} draw calls, ${(i.render.triangles / 1000).toFixed(0)}k triangles, ${i.memory.textures} textures, ${i.programs.length} shaders`; }); await p.evaluate((x) => console.log(x), c.car + ' ' + n);
  }
  await p.evaluate(() => { app.pause(); app.replay(); }); await settle(p, 1200); await p.evaluate(() => { if (app.game.state !== 'replay') console.error('replay did not start'); app.endReplay(); app.resume(); }); await settle(p, 400);
} };
