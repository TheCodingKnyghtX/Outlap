// Marrow Bay from the driver's seat and the air. tools/shoot tools/sc/town.mjs tod=evening set=lap|air|night
export default { page: 'studio', size: [900, 500], timeout: 260, run: async (p, shot, o) => {
  const ev = (f, a) => p.evaluate(f, a), tod = o.tod || 'midday';
  const ms = await ev((c) => { const t0 = performance.now(); studio.world({ track: 'marrow', tod: c.tod, level: c.level }); return [Math.round(performance.now() - t0), studio.w.root.userData.town]; }, { tod, level: o.level ?? 2 });
  const line = [JSON.stringify(ms)];
  const S = { lap: [['exchange', -200, 0], ['customs', 300, 0], ['ropewalk', 560, 0], ['point', 900, 0], ['boatyard', 1230, 0], ['quay', 1760, 0], ['quay2', 2090, 0], ['market', 2320, 0], ['tollgate', 2480, 0]], few: [['customs', 300, 0], ['quay', 1780, 0], ['point', 900, 0], ['tollgate', 2480, 0]] };
  if (o.set !== 'air') for (const [n, s, lat] of S[o.set || 'lap']) { const r = await ev((a) => studio.view(a[0], a[1], 1.5, 45, 0, 2.6, 68), [s, lat]); line.push(n + ' ' + r.calls + ' calls ' + Math.round(r.tris / 1000) + 'k'); await shot(n); }
  if (o.set === 'air' || !o.set) { for (const [n, a, b] of [['air_bay', [480, 90, -330], [-80, 0, -60]], ['air_in', [-330, 70, 120], [60, 0, -120]], ['air_point', [330, 60, 560], [60, 4, 330]]]) { const r = await ev((c) => studio.look(c[0], c[1], 55), [a, b]); line.push(n + ' ' + r.calls + ' calls ' + Math.round(r.tris / 1000) + 'k'); await shot(n); } }
  await ev((s) => console.log(s), line.join('\n'));
} };
