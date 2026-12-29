import { go } from './lib.mjs';
export default { size: [500, 300], cfg: { quality: 1 }, timeout: 168, run: async (p) => {
  const L = (x) => p.evaluate((q) => console.log(q), x), ev = (f, a) => p.evaluate(f, a);
  await go(p, { car: 'gt', track: 'marrow' });
  const mem = (n) => ev((n) => { const i = app.game.r.info; return `${n}: geometries ${i.memory.geometries}, textures ${i.memory.textures}, programs ${i.programs.length}`; }, n);
  await ev(() => { window.one = () => { app.game.r.render(app.game.scene, app.game.cam); }; window.cyc = (s) => { app.game.load({ ...app.sel(), ...s }); one(); }; });
  await L(await mem('start marrow'));
  for (let k = 0; k < 3; k++) { await ev(() => { const g = app.game, S = []; const o = g.dropScene; g.dropScene = function () { if (this.sky) S.push(this.sky.sun.shadow); return o.call(this); }; window.sh = S; cyc({ track: 'kestrel' }); g.dropScene = o; }); await L(await mem(`round ${k + 1} kestrel`)); await L('old shadow map still allocated: ' + (await ev(() => sh.map((s) => !!s.map && s.mapSize.x).join()))); await ev(() => cyc({ track: 'marrow' })); await L(await mem(`round ${k + 1} marrow`)); }
  for (let k = 0; k < 3; k++) { await ev((k) => { app.game.load({ ...app.sel(), track: 'marrow', livery: ['chalk', 'petrol'][k % 2], number: String(10 + k) }); one(); }, k); } await L(await mem('after 3 paint changes'));
  await ev(() => { app.game.start({ ...app.sel(), track: 'marrow' }, { ...app.cfg.aids }, null); one(); }); await L(await mem('run started'));
  for (let k = 0; k < 5; k++) await ev(() => { app.game.start({ ...app.sel(), track: 'marrow' }, { ...app.cfg.aids }, null); app.game.ribbon.mesh.visible = true; one(); }); await L(await mem('after 5 restarts'));
  await ev(() => { const g = app.game; g.state = 'drive'; for (let k = 0; k < 5; k++) { g.start({ ...app.sel(), track: 'marrow' }, { ...app.cfg.aids }, null); g.ribbon.mesh.visible = true; g.detach({ part: 'rearWing' }, [0, 0, 0]); g.detach({ part: 'frontWing' }, [0, 0, 0]); one(); } }); await L(await mem('after 5 runs with both wings lost'));
} };
