// Exterior views of all three cars, with triangle and draw call counts for each.
export default { page: 'studio', size: [900, 500], run: async (p, shot) => {
  await p.evaluate(() => studio.garage([{ car: 'gt' }, { car: 'formula', livery: 'chalk' }, { car: 'club', livery: 'papaya' }], { tod: 'midday' }));
  const n = await p.evaluate(() => studio.cars.map((m, i) => { const by = {}; let calls = 0, tris = 0; m.root.traverse((o) => { if (!o.isMesh) return; calls++; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += t; const k = Object.keys(m.M).find((k) => m.M[k] === o.material) || 'other'; (by[k] ||= [0, 0])[0]++; by[k][1] += Math.round(t); }); return m.spec.id + ' meshes ' + calls + ' tris ' + Math.round(tris) + ' soft ' + m.soft.length + ' softverts ' + m.soft.reduce((a, s) => a + s.geometry.attributes.position.count, 0) + ' ' + JSON.stringify(by); }).join('\n'));
  await p.evaluate((x) => console.log(x), n);
  await p.evaluate(() => studio.look([1.2, 1.7, -6.2], [2.6, 0.55, 0], 50)); await shot('rear');
  await p.evaluate(() => studio.look([9.6, 1.3, 4.6], [6.2, 0.55, 0.2], 38)); await shot('club');
} };
