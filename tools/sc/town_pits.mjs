// tools/shoot tools/sc/town_pits.mjs track=kestrel|marrow tod=midday|evening|night level=2 set=pit|stand|bridge
export default { page: 'studio', size: [900, 500], timeout: 150, run: async (p, shot, o) => {
  const ev = (f, a) => p.evaluate(f, a), out = [], track = o.track || 'kestrel', K = track === 'kestrel';
  out.push('build ms ' + await ev((c) => { const t0 = performance.now(); studio.world(c); return Math.round(performance.now() - t0); }, { track, tod: o.tod || 'midday', level: o.level ?? 2 }));
  const V = K ? { pit: [['lane', [-30, -13, 1.6, 40, -21, 3, 60]], ['box', [20, -12.5, 1.7, -0.5, -26, 2.4, 60]], ['front', [40, 4, 5, -30, -24, 5, 60]]], stand: [['straight', [-60, 0, 1.4, 60, 0, 4, 68]], ['stand', [-110, -3, 1.6, 24, 20, 4, 60]], ['gantry', [-14, 0, 1.5, 17, 0, 6, 60]]], bridge: [['bridge', [3245, 0, 1.5, 45, 0, 5, 60]], ['turn1', [400, 0, 1.4, 45, 14, 4, 65]]] }
    : { pit: [['lane', [-130, 12.5, 1.6, 40, 20, 3, 60]], ['box', [-80, 12, 1.7, 0.5, 26, 2.4, 60]], ['front', [-60, -4, 5, -30, 24, 5, 60]]], stand: [['straight', [-90, 0, 1.4, 60, 0, 4, 68]], ['stand', [10, 3, 1.6, 24, -14, 4, 60]], ['gantry', [-14, 0, 1.5, 17, 0, 6, 60]]], bridge: [['bridge', [1965, 0, 1.5, 45, 0, 5, 60]], ['quaystand', [1775, 0, 1.4, 45, 10, 4, 65]]] };
  for (const g of (o.set || 'pit,stand,bridge').split(',')) for (const [n, a] of V[g]) { const r = await ev((a) => studio.view(...a), a); out.push(`${n} ${r.calls} calls ${Math.round(r.tris / 1000)}k`); await shot(n); }
  await ev((s) => console.log(s), out.join('\n'));
} };
