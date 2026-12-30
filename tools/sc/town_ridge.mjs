// tools/shoot tools/sc/town_ridge.mjs tod=midday|evening|night level=2 at=300,900   what surrounds Kestrel Ridge, from the driver's seat
export default { page: 'studio', size: [900, 500], timeout: 150, run: async (p, shot, o) => {
  const ev = (f, a) => p.evaluate(f, a), out = [];
  out.push('build ms ' + await ev((c) => { const t0 = performance.now(); studio.world(c); return Math.round(performance.now() - t0); }, { track: 'kestrel', tod: o.tod || 'midday', level: o.level ?? 2 }));
  for (const e of String(o.at || '250,700,1150,1600,2050,2500,2950,3400,3850,4300').split(',')) { const [s, lat, look, h] = e.split(':').map(Number);
    const r = await ev(([s, l, k, h]) => studio.view(s, l, h, 60, k, 2.4, 68), [s, lat || 0, look || 0, h || 1.3]); out.push(`${s} ${r.calls} calls ${Math.round(r.tris / 1000)}k`); await shot('s' + s); }
  if (o.air) { await ev(() => { const t = studio.track; let x = 0, z = 0; for (let i = 0; i < t.N; i++) { x += t.x[i] / t.N; z += t.z[i] / t.N; } studio.look([x - 500, 330, z - 700], [x, 0, z], 60); }); await shot('air'); }
  await ev((s) => console.log(s), out.join('\n'));
} };
