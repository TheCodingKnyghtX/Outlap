export default { page: 'studio', size: [900, 500], run: async (p, shot) => {
  const ev = (f, a) => p.evaluate(f, a), out = [];
  for (const level of [0, 2]) { out.push('level ' + level + ' build ms ' + await ev((l) => { const t0 = performance.now(); studio.world({ track: 'marrow', tod: 'midday', level: l }); return Math.round(performance.now() - t0); }, level));
    for (const [n, s] of [['exchange', -200], ['customs', 300], ['point', 900], ['boatyard', 1230], ['quay', 2090], ['tollgate', 2480]]) { const r = await ev((s) => studio.view(s, 0, 1.5, 45, 0, 3, 68), s); out.push(`  ${n} ${r.calls} calls ${Math.round(r.tris / 1000)}k`); } }
  await ev((s) => console.log(s), out.join('\n')); await shot('x');
} };
