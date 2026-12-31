// tools/shoot tools/sc/town_mix.mjs set=day|eve|night|low   Marrow Bay up close, at other times of day and at lowest quality
export default { page: 'studio', size: [900, 500], timeout: 300, run: async (p, shot, o) => {
  const ev = (f, a) => p.evaluate(f, a), out = [];
  const go = async (n, sel, views) => {
    if (o.set && o.set !== n) return;
    out.push(n + ' ' + JSON.stringify(await ev((c) => { const t0 = performance.now(); studio.world({ track: 'marrow', ...c }); return [Math.round(performance.now() - t0), studio.w.root.userData.town]; }, sel)));
    for (const [v, a] of views) { const r = await ev((a) => studio.view(...a), a); out.push(`  ${v} ${r.calls} calls ${Math.round(r.tris / 1000)}k`); await shot(n + '_' + v); }
  };
  await go('day', { tod: 'midday', level: 2 }, [['close', [2150, -4, 1.9, 9, 14, 4.5, 60]], ['shops', [340, -3, 1.6, 10, 14, 3, 60]], ['tv', [1960, -8, 5.6, -60, 0, 1, 40]]]);
  await go('eve', { tod: 'evening', level: 2 }, [['quay', [2090, 0, 1.5, 45, 0, 3, 68]], ['point', [980, 0, 1.5, 45, 0, 3, 68]]]);
  await go('night', { tod: 'night', level: 2 }, [['quay', [2090, 0, 1.5, 45, 0, 3, 68]], ['customs', [300, 0, 1.5, 45, 0, 3, 68]], ['far', [1250, 0, 1.5, 45, -8, 3, 68]]]);
  await go('low', { tod: 'midday', level: 0 }, [['quay', [2090, 0, 1.5, 45, 0, 3, 68]], ['customs', [300, 0, 1.5, 45, 0, 3, 68]]]);
  await ev((s) => console.log(s), out.join('\n'));
} };
