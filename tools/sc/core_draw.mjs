// The merged ghost car (all three) and the merged grid and pit bay marks.
export default { page: 'studio', size: [900, 420], run: async (p, shot) => {
  await p.evaluate(() => { studio.garage([{ car: 'gt', x: -4 }], { tod: 'midday' }); let x = -1; for (const id of ['gt', 'club', 'formula']) { const s = studio.CARS[id], g = studio.buildGhost(s); let n = 0, t = 0; g.root.traverse((o) => { if (o.isMesh) { n++; t += o.geometry.index.count / 3; } }); console.log(id, 'ghost', n, 'draws', t, 'triangles'); g.wheels.forEach((w, k) => w.position.set(((k % 2 ? -1 : 1) * (k < 2 ? s.trackF : s.trackR)) / 2, k < 2 ? s.wheel.rF : s.wheel.rR, k < 2 ? s.a : -s.b)); g.root.position.x = x; g.fade(0.42); x += 3; studio.scene.add(g.root); } studio.look([-1, 1.7, -7.5], [0, 0.4, 0], 50); });
  await shot('ghosts');
  await p.evaluate(() => { studio.world({ track: 'kestrel' }); studio.view(-60, 0, 6); }); await shot('grid');
  await p.evaluate(() => { const t = studio.track, P = t.pit; studio.view(t.mod(P.boxS - 25), P.side * P.boxD, 4); }); await shot('bays');
} };
