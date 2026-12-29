// The people themselves: a line-up, close up and at pit distance, then every pose.
export default { page: 'studio', size: [1100, 620], run: async (p, shot) => {
  const line = [{ x: -1.5, pads: true, yaw: 0.35 }, { x: -0.5, girth: 1.08, belly: 0.12, scale: 0.96, yaw: -0.2, pads: true }, { x: 0.5, head: 'open', apron: true, radio: true, yaw: 0.2 }, { x: 1.5, head: 'open', tabard: true, radio: true, scale: 1.03, yaw: -0.3 }];
  await p.evaluate(() => { studio.garage([], { tod: 'midday' }); });
  const t = await p.evaluate((l) => { const t0 = performance.now(), c = studio.people(l.map((q, i) => ({ ...q, pose: ['stand', 'wait', 'hips', 'folded'][i] }))); return `${c.mesh.geometry.index.count / 3 / 4 | 0} triangles each, built in ${(performance.now() - t0).toFixed(0)} ms`; }, line);
  console.log(t);
  await p.evaluate((x) => console.log(x), t);
  await p.evaluate(() => studio.look([0, 1.35, 4.2], [0, 0.95, 0], 40)); await shot('front');
  await p.evaluate(() => studio.look([1.2, 1.5, -4.2], [0, 0.95, 0], 40)); await shot('back');
  await p.evaluate(() => studio.look([-1.1, 1.6, 1.5], [-1.4, 1.4, 0], 40)); await shot('close');
} };
