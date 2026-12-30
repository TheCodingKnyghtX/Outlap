// The paint picker with mouse, keyboard and controller, a profile from the first version, and blocked storage. Prints pass or FAILED lines.
import { REFS } from '../../src/refs.js';
const OLD = { track: 'marrow', car: 'club', livery: 'violet', number: '88', weather: 'clear', tod: 'midday', compound: 'medium', fuel: null, start: 'rolling', gearbox: 'seq', mph: true, volume: 0.41, setups: { gt: { wingR: 5 } }, quality: 0, adapt: false, aids: { abs: 2 } };
export default { size: [1000, 600], cfg: { quality: 1, mph: true }, timeout: 230, run: async (p, snap) => {
  const ev = (f, a) => p.evaluate(f, a), say = (n, ok, d = '') => ev((x) => console.log(x), `${ok ? 'pass' : 'FAILED'}  ${n}  ${d}`), wait = (ms) => p.waitForTimeout(ms);
  // drawing in software is slow, so the 3D picture is only drawn for the photographs
  const calm = () => ev(() => {
    const g = app.game, draw = g.post.render.bind(g.post);
    // Keep input and animation running, but submit just one complete WebGL frame per photograph.
    g.post.render = () => {};
    window.drawGarage = () => draw(g.scene, g.cam, g.fx);
  });
  const shot = async (n) => { await ev(() => window.drawGarage()); await snap(n); };
  const ready = () => p.waitForFunction(() => window.app?.game?.scene && document.getElementById('load').hidden, null, { timeout: 90000 });
  const now = () => ev(() => ({ cfg: app.cfg.livery, car: app.game.model.livery.id, tab: app.menu.tab, info: document.querySelector('.pinfo')?.textContent, focus: document.activeElement?.className + ' ' + (document.activeElement?.querySelector?.('b')?.textContent || document.activeElement?.textContent) }));
  await calm(); await shot('drive');
  // mouse
  await p.click('.pbtn'); await wait(1500); let r = await ev(() => [document.querySelectorAll('.pcard').length, document.querySelectorAll('.pcard.lock').length]); await say('19 cards, 11 to earn', r[0] === 19 && r[1] === 11, r.join());
  // A direct click can happen before the first hover preview, especially on a touch screen.
  r = await ev(() => {
    const pick = (name) => [...document.querySelectorAll('.pcard')].find(b => b.querySelector('b').textContent === name).click();
    pick('Chalk and red');
    const pair = [app.cfg.livery, app.game.model.livery.id];
    pick('Petrol and yellow');
    return pair;
  });
  await say('first direct pick changes both the saved choice and the car', r.join() === 'chalk,chalk', r.join());
  await p.hover('.pcard:has-text("Waterline")'); await wait(700); r = await now(); await say('hover shows it on the car, does not choose it', r.car === 'waterline' && r.cfg === 'petrol', JSON.stringify(r)); await shot('hover');
  await p.click('.pcard:has-text("Signals")'); await wait(500); r = await now(); await say('click chooses', r.car === 'signals' && r.cfg === 'signals', r.info);
  await p.click('.pcard:has-text("Contour")'); await wait(700); r = await now(); await say('a locked design is tried on, not chosen', r.car === 'contour' && r.cfg === 'signals' && /3 clean laps/.test(r.info), r.info); await shot('locked');
  // keyboard
  await p.focus('.pcard[aria-pressed=true]'); await p.keyboard.press('ArrowRight'); await wait(600); r = await now(); await say('arrow key moves and shows', r.car === 'figure' && /Big Figure/.test(r.focus), JSON.stringify(r));
  await p.keyboard.press('Enter'); await wait(300); r = await now(); await say('Enter chooses', r.cfg === 'figure'); await p.keyboard.press('ArrowDown'); await wait(500); await p.keyboard.press('Escape'); await wait(500); r = await now(); await say('Escape goes back with the chosen paint on the car', r.tab === 'drive' && r.car === 'figure' && /pbtn/.test(r.focus), JSON.stringify(r));
  // controller: a standard pad, pressed through the browser's own interface
  await ev(() => { const b = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), pad = { id: 'pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: b, timestamp: 1 }; navigator.getGamepads = () => [pad]; window.tap = async (i) => { b[i] = { pressed: true, value: 1 }; await new Promise((r) => setTimeout(r, 260)); b[i] = { pressed: false, value: 0 }; await new Promise((r) => setTimeout(r, 260)); }; });
  await ev(() => tap(0)); await wait(500); r = await now(); await say('pad A opens the page', r.tab === 'paint', r.focus); await ev(() => tap(14)); await wait(500); await ev(() => tap(0)); await wait(400); r = await now(); await say('pad left and A choose', r.cfg === 'signals' && r.car === 'signals', JSON.stringify(r)); await ev(() => tap(1)); await wait(400); r = await now(); await say('pad B goes back', r.tab === 'drive' && r.car === 'signals');
  // each car keeps its own
  r = await ev(async () => { const b = [...document.querySelectorAll('.cars button')]; b[1].click(); await new Promise((r) => setTimeout(r, 900)); app.cfg.livery = 'chalk'; (app.cfg.paint ||= {})[app.cfg.car] = 'chalk'; [...document.querySelectorAll('.cars button')][0].click(); await new Promise((r) => setTimeout(r, 900)); const a = app.cfg.livery; [...document.querySelectorAll('.cars button')][1].click(); await new Promise((r) => setTimeout(r, 900)); return [a, app.cfg.livery]; }); await say('each car keeps its own paint', r.join() === 'signals,chalk', r.join());
  // Start a reveal on the open car, then immediately try on another design.
  r = await ev(() => {
    const g = app.game;
    app.prog.on({ type: 'lap', lap: { time: 130, valid: true } }, g.sel, g.track.length);
    app.menu.draw();
    document.querySelector('.pearned').click();
    g.model.glow.tick(0.03);
    const started = g.model.glow.t > 0 && getComputedStyle(document.getElementById('mboard')).visibility === 'hidden';
    document.querySelector('.pbtn').click();
    const card = [...document.querySelectorAll('.pcard')].find(b => b.querySelector('b').textContent === 'Contour');
    card.focus();
    card.click();
    return [g.spec.id, started, g.model.glow.t, app.cfg.livery, g.model.livery.id];
  });
  await say('opening the picker during the Formula reveal preserves the locked preview', r.join() === 'formula,true,-1,lap,contour', r.join());
  await p.keyboard.press('Escape');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  r = await ev(() => {
    const g = app.game;
    app.prog.on({ type: 'service', times: { tyres: 3 } }, g.sel);
    app.prog.on({ type: 'release', t: 5 }, g.sel);
    app.menu.draw();
    document.querySelector('.pearned').click();
    return [g.model.glow.t, app.cfg.livery, g.model.livery.id];
  });
  await say('reduced motion applies a reward instantly', r.join() === '-1,workshop,workshop', r.join());
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  // the first version's profile, with one record at Marrow in the coupe
  await ev(([o, g]) => { localStorage.clear(); localStorage.setItem('outlap.cfg', JSON.stringify(o)); localStorage.setItem('outlap.g.marrow.club.dry', JSON.stringify({ ...g, time: 91.234 })); }, [OLD, REFS['marrow.club']]);
  const before = await ev(() => localStorage.getItem('outlap.g.marrow.club.dry'));
  await p.reload(); await ready(); await calm(); await wait(400); r = await ev(() => ({ l: app.cfg.livery, n: app.cfg.number, v: app.cfg.volume, g: app.cfg.gearbox, s: app.cfg.setups.gt?.wingR, a: app.cfg.aids.abs, t: app.cfg.track, c: app.cfg.car, rec: localStorage.getItem('outlap.g.marrow.club.dry'), fresh: app.prog.fresh() }));
  await say('old profile: paint, number, settings and setup survive', r.l === 'violet' && r.n === '88' && r.v === 0.41 && r.g === 'seq' && r.s === 5 && r.a === 2 && r.t === 'marrow' && r.c === 'club', JSON.stringify({ ...r, rec: 0 })); await say('old record is untouched and earns its paint', before && r.rec === before && r.fresh.sort().join() === 'engraver,lap,launch', `${before?.length} characters`); await shot('oldprofile');
  // storage refused
  await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  await p.reload(); await ready(); await calm(); await p.click('.pbtn'); await wait(900); r = await ev(() => [document.querySelector('.ppage .note')?.textContent, app.prog.kept]); await say('blocked storage is said and works', /not keeping/.test(r[0]) && r[1] === false, r[0]); await p.click('.pcard:has-text("Waterline")'); await wait(300); r = await now(); await say('choosing still works', r.cfg === 'waterline'); await shot('blocked');
} };
