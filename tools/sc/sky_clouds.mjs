// The sky alone. opts: only=a+b full=1 (real size: slow) fov=20
export default { page: 'studio', size: [900, 420], timeout: 150, run: async (p, shot, o) => {
  await p.evaluate((f) => { globalThis.fullSky = f; }, !!o.full);
  const V = [['clear', 'midday', 'clear', 100], ['sun', 'midday', 'clear', 150], ['gold', 'evening', 'clear', 235], ['goldback', 'evening', 'clear', 75], ['morning', 'morning', 'clear', 100], ['broken', 'midday', 'drying', 100], ['change', 'evening', 'change', 215], ['cloudy', 'midday', 'cloudy', 100], ['heavy', 'midday', 'heavy', 100], ['light', 'morning', 'light', 100], ['night', 'night', 'clear', 280]];
  for (const [n, tod, weather, look] of V) { if (o.only && !String(o.only).split('+').includes(n)) continue;
    const i = await p.evaluate(([tod, weather, look, fov]) => { const t = performance.now(); studio.garage([], { tod, weather }); const g = studio.r.getContext(); g.finish(); const a = look / 57.3, ms = performance.now() - t; studio.look([0, 2, 0], [Math.sin(a) * 100, fov < 40 ? 30 : 24, Math.cos(a) * 100], fov); return ms.toFixed(0) + ' ms gl ' + g.getError() + ' ' + studio.sky.clouds.w; }, [tod, weather, look, o.fov || 60]);
    await p.evaluate((x) => console.log(x), n + ' ' + i); await shot(n); }
} };
