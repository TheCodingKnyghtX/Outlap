import { go } from './lib.mjs';
export default { size: [900, 500], cfg: { quality: 2 }, timeout: 168, run: async (p) => {
  const L = (x) => p.evaluate((q) => console.log(q), x);
  await go(p, { car: 'gt', track: 'kestrel', ghost: 'ref' });
  await p.evaluate(() => {
    const g = app.game;
    window.at = (s, cam) => { const c = g.car, t = g.track; c.place(((s % t.length) + t.length) % t.length, 0, 0); g.setCam(cam); g.camReset = true; g.tvc = null; window.skip = true; for (let i = 0; i < 4; i++) g.frame(0.025, { mode: 'keys', steer: 0, throttle: 0, brake: 1, clutch: 0, hand: 0, look: 0 }); window.skip = false; };
    window.draw = () => { g.r.render(g.scene, g.cam); const i = g.r.info.render; return [i.calls, i.triangles]; };
    window.without = (f) => { const h = []; g.scene.traverse((o) => { if (o.isMesh && o.visible && f(o)) { h.push(o); o.visible = false; } }); const r = draw(); h.forEach((o) => (o.visible = true)); return [h.length, ...r]; };
  });
  for (const [track, spots] of [['kestrel', [-60, 0, 100, 450, 1100, 1900, 2700, 3300]], ['marrow', [-120, 0, 250, 800, 1500, 2200, 2600]]]) {
    if (track !== 'kestrel') await p.evaluate(() => { app.game.start({ ...app.sel(), track: 'marrow' }, { ...app.cfg.aids }, null); });
    await L(track + ' ' + (await p.evaluate(() => { const g = app.game, by = {}; let n = 0; g.world.root.traverse((o) => { if (!o.isMesh) return; n++; const m = o.material, k = (o.isInstancedMesh ? 'inst ' : '') + (o.geometry.type === 'BufferGeometry' ? 'merged' : o.geometry.type) + ' ' + m.uuid.slice(0, 4) + (m.polygonOffset ? ' paint' : '') + (m.map ? ' map' : '') + (o.castShadow ? ' cast' : ''); by[k] ||= [0, 0]; by[k][0]++; by[k][1] += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); }); return n + ' meshes in the world. ' + Object.entries(by).sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([k, v]) => `${k}: ${v[0]} / ${(v[1] / 1000).toFixed(1)}k`).join('; '); })));
    for (const s of spots) await L(track + ' ' + (await p.evaluate((s) => { at(s, 'chase'); const g = app.game, a = draw(), paint = without((o) => o.geometry.type === 'PlaneGeometry' && o.material.polygonOffset), sh = g.r.shadowMap; const G = g.ghostM; let gh = 0; const v = G && G.root.visible; if (G) { G.root.visible = true; G.root.position.copy(g.model.root.position).add({ x: 6, y: 0, z: 6 }); G.root.updateMatrixWorld(true); const b = draw(); gh = b[0] - a[0]; G.root.visible = v; } sh.enabled = false; g.sky.sun.castShadow = false; const ns = draw(); g.sky.sun.castShadow = true; sh.enabled = true; const car = without((o) => { let q = o; while (q) { if (q === g.model.root) return true; q = q.parent; } return false; }); return `s ${s}: ${a[0]} calls, ${(a[1] / 1000).toFixed(0)}k tris; shadow pass ${a[0] - ns[0]} calls ${((a[1] - ns[1]) / 1000).toFixed(0)}k; painted marks ${a[0] - paint[1]} calls; own car ${a[0] - car[1]}; ghost adds ${gh}`; }, s)));
  }
} };
