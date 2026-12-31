// tools/shoot tools/sc/town_quay.mjs tod=midday|evening|night level=2 only=a,b   the harbour from the car, the trackside cameras and the air
export default { page: 'studio', size: [900, 500], timeout: 150, run: async (p, shot, o) => {
  const ev = (f, a) => p.evaluate(f, a), out = [];
  out.push('build ms ' + await ev((c) => { const t0 = performance.now(); studio.world(c); return Math.round(performance.now() - t0); }, { track: 'marrow', tod: o.tod || 'midday', level: o.level ?? 2 }));
  const V = [['drive', [1765, 1.5, 1.4, 60, -10, 2.2, 64]], ['tv', [1960, -8, 5.6, -80, -13, 1, 50]], ['ship', [2062, -4, 2.2, 38, -18, 5, 62]], ['slip', [1640, 0, 1.4, 50, -26, 7, 60]], ['yard', [1250, 0, 1.4, 70, -10, 2, 62]]];
  for (const [n, a] of V.filter(([n]) => !o.only || o.only.split(',').includes(n))) { const r = await ev((a) => studio.view(...a), a); out.push(`${n} ${r.calls} calls ${Math.round(r.tris / 1000)}k`); await shot(n); }
  if (!o.only || o.only.includes('air')) { const r = await ev(() => studio.look([470, 95, -330], [120, 0, -110], 58)); out.push(`air ${r.calls} calls ${Math.round(r.tris / 1000)}k`); await shot('air'); }
  await ev((s) => console.log(s), out.join('\n'));
} };
