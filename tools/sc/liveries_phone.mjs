// The picker on a phone, by touch: upright and sideways. Every target must be 44 px, nothing may stick out sideways.
export default { size: [390, 760], context: { hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, cfg: { quality: 0, mph: false }, timeout: 120, run: async (p, snap) => {
  const ev = (f, a) => p.evaluate(f, a), say = (n, ok, d = '') => ev((x) => console.log(x), `${ok ? 'pass' : 'FAILED'}  ${n}  ${d}`), wait = (ms) => p.waitForTimeout(ms);
  const calm = () => ev(() => {
    const g = app.game, draw = g.post.render.bind(g.post);
    // Keep input and animation running, but submit just one complete WebGL frame per photograph.
    g.post.render = () => {};
    window.drawGarage = () => draw(g.scene, g.cam, g.fx);
  });
  const shot = async (n) => { await ev(() => window.drawGarage()); await snap(n); };
  await calm();
  const fits = () => ev(() => { const o = []; for (const e of document.querySelectorAll('#menu button')) { const q = e.getBoundingClientRect(); if (e.offsetParent && /pcard|pbtn|go|pearned|quiet/.test(e.className) && (q.height < 43.5 || q.right > innerWidth + 1 || q.left < -1)) o.push(e.className + ' ' + Math.round(q.height)); } const s = document.querySelector('.page'); return [o.join(), s.scrollWidth - s.clientWidth]; });
  await p.locator('.pbtn').scrollIntoViewIfNeeded(); await shot('row'); await p.tap('.pbtn'); await wait(1200); let r = await fits(); await say('upright: targets and width', !r[0] && r[1] <= 0, r.join(' | '));
  await p.locator('.pcard:has-text("Your Lap")').tap(); await wait(400); r = await ev(() => [app.cfg.livery, app.game.model.livery.id, document.querySelector('.pinfo').textContent]); await say('a tap tries on a locked design', r[0] === 'petrol' && r[1] === 'lap', r[2]); await shot('upright');
  await p.setViewportSize({ width: 780, height: 360 }); await wait(500); r = await fits(); await say('sideways: targets and width', !r[0] && r[1] <= 0, r.join(' | ')); await p.locator('.pcard:has-text("Waterline")').tap(); await wait(400); r = await ev(() => [app.cfg.livery, app.game.model.livery.id]); await say('a tap chooses', r.join() === 'waterline,waterline', r.join()); await shot('sideways');
  // earned while away: the line in the garage and the message on the track
  await ev(() => { app.menu.close(); app.prog.on({ type: 'lap', lap: { time: 120, valid: true, wet: false } }, { track: 'kestrel', car: 'gt', tod: 'midday' }, 3877); app.menu.open(false); }); await wait(500); r = await ev(() => document.querySelector('.pearned')?.textContent || ''); await say('garage line', /New paint: Your Lap/.test(r), r); r = await fits(); await say('and it fits', !r[0], r.join(' | '));
  await shot('garage'); await p.locator('.pearned').tap(); await wait(400); r = await ev(() => [app.cfg.livery, app.game.model.livery.id, getComputedStyle(document.getElementById('mboard')).visibility]);
  await say('put it on with the car in view', r.join() === 'lap,lap,hidden', r.join());
  await shot('reward');
  await wait(2200);
  await say('lap board returns', await ev(() => getComputedStyle(document.getElementById('mboard')).visibility === 'visible'));
} };
