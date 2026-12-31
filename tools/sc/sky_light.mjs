// Sun shadows over the whole land, sky light in streets and under roofs, street lamps, mist. opts: only=name
export default { page: 'studio', size: [900, 500], timeout: 500, run: async (p, shot, o) => {
  const car = `(s, lat, c = 'gt', livery) => { const q = studio.w.wpos(s, lat, 0); const m = studio.putCar({ car: c, livery, x: q.x, y: q.y, z: q.z, yaw: studio.w.yawAt(s) }); return m; }`;
  const V = [
    ['ridge', { track: 'kestrel', tod: 'morning' }, `put(985, 1); studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60)`],
    ['stands', { track: 'kestrel', tod: 'midday' }, `put(60, 1); studio.view(48, 2.4, 1.6, 40, -6, 1.5, 62)`],
    ['street', { track: 'marrow', tod: 'midday' }, `put(1712, 0); studio.view(1704, 1.6, 1.7, 40, 0, 1.2, 62)`],
    ['gold', { track: 'marrow', tod: 'evening' }, `put(1712, 0, 'club', 'orange'); studio.view(1704, 1.6, 1.7, 40, 0, 1.2, 62)`],
    ['wet', { track: 'kestrel', tod: 'evening', weather: 'heavy' }, `put(985, 1); studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60)`],
    ['rain', { track: 'kestrel', tod: 'midday', weather: 'heavy' }, `put(985, 1); studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60)`],
    ['noon', { track: 'kestrel', tod: 'midday' }, `put(985, 1); studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60)`],
    ['dusk', { track: 'kestrel', tod: 'evening' }, `put(985, 1); studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60)`],
  ];
  for (const [n, w, f] of V) { if (o.only && !String(o.only).split('+').includes(n)) continue;
    const i = await p.evaluate(`(() => { studio.world(${JSON.stringify(w)}); const put = ${car}; ${f}; const i = ${f.split('; ').pop()}; return ${JSON.stringify(n)} + ' ' + JSON.stringify(i) + ' lamps ' + studio.w.lamps.length + ' still ' + studio.sky.still.length + ' gl ' + studio.r.getContext().getError(); })()`);
    await p.evaluate((x) => console.log(x), i); await shot(n); }
} };
