// tools/shoot tools/sc/town_marks.mjs tod=midday|evening|night level=2 set=far|near|all   Marrow Bay's landmarks as the driver meets them
export default { page: 'studio', size: [900, 500], timeout: 150, run: async (p, shot, o) => {
  const ev = (f, a) => p.evaluate(f, a), out = [];
  out.push('build ms ' + await ev((c) => { const t0 = performance.now(); studio.world(c); return Math.round(performance.now() - t0); }, { track: 'marrow', tod: o.tod || 'midday', level: o.level ?? 2 }));
  const near = [['customs', [178, 0, 1.4, 45, -26, 9, 62]], ['chandlery', [440, 0, 1.4, 45, 18, 7, 62]], ['rope', [560, -2, 1.4, 40, 9, 5, 62]], ['light', [1070, 0, 1.4, 50, -26, 11, 62]], ['gate', [2478, 0, 1.4, 34, 0, 6, 62]], ['market', [2325, 0, 1.4, 50, 16, 5, 62]], ['toll', [2615, 0, 1.4, 55, -22, 5, 62]], ['sail', [1372, 0, 1.4, 75, 14, 6, 62]]];
  const far = [['customs', [120, 0, 1.4, 60, 0, 8, 60]], ['chandlery', [385, 0, 1.4, 60, 0, 6, 60]], ['water', [590, 0, 1.4, 50, 0, 6, 60]], ['light', [980, 0, 1.4, 90, 0, 9, 55]], ['gate', [2440, 0, 1.4, 60, 0, 5, 60]], ['church', [2150, -5, 1.6, -60, 12, 9, 60]]];
  let L = o.set === 'far' ? far : near; if (o.only) L = [...near, ...far].filter(([n]) => o.only.split(',').includes(n));
  for (const [n, a] of L) { const r = await ev((a) => studio.view(...a), a); out.push(`${n} ${r.calls} calls ${Math.round(r.tris / 1000)}k`); await shot(n); }
  await ev((s) => console.log(s), out.join('\n'));
} };
