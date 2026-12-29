import { go, settle } from './lib.mjs';
export default { size: [500, 300], cfg: { quality: 1 }, timeout: 150, context: { hasTouch: true, isMobile: true }, run: async (p, shot) => {
  const L = (x) => p.evaluate((q) => console.log(q), x);
  await go(p, { car: 'gt', track: 'kestrel' }); await p.evaluate(() => { app.game.ses.setAuto(true, 0.8); }); await settle(p, 1500); await shot('before');
  await p.evaluate(() => { const gl = app.game.r.getContext(); window.ext = gl.getExtension('WEBGL_lose_context'); ext.loseContext(); }); await settle(p, 1200); await p.evaluate(() => ext.restoreContext()); await settle(p, 2500); await shot('after');
  await L('context lost and restored, state ' + (await p.evaluate(() => app.game.state)) + ', lost flag ' + (await p.evaluate(() => app.game.r.getContext().isContextLost())));
  // touch: hold Go with one finger, tap Pause with another, let go of Go while paused, resume
  await p.evaluate(() => { app.game.ses.auto = null; app.pause(); app.resume(); }); await settle(p, 300);
  const cdp = await p.context().newCDPSession(p), box = async (id) => { const b = await p.locator('#' + id).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height * 0.7 }; };
  const go1 = await box('t-th'), pa = await box('t-pause'); const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await T('touchStart', [{ ...go1, id: 1 }]); await settle(p, 300); const a = await p.evaluate(() => app.input.touch.thr); await T('touchStart', [{ ...go1, id: 1 }, { ...pa, id: 2 }]); await settle(p, 500); const st = await p.evaluate(() => app.game.state); await T('touchEnd', [{ ...go1, id: 1 }]); await settle(p, 200); await T('touchEnd', []); await settle(p, 300);
  await p.evaluate(() => app.resume()); await settle(p, 500); await L(`touch: throttle held ${a.toFixed(2)}, state after Pause ${st}, throttle after lifting while paused and resuming ${(await p.evaluate(() => app.input.touch.thr)).toFixed(2)}`);
} };
