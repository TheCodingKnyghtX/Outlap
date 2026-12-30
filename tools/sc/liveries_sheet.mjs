// Contact sheets of the designs. tools/shoot tools/sc/liveries_sheet.mjs ids=waterline,signals car=gt view=chase tod=midday
//   view: chase (what the player sees), front, side, flat (the paint sheet itself), cards (menu pictures)
const V = {
  gt: { chase: [[1.1, 1.75, -6.2], [0, 0.75, 0], 34], front: [[4.4, 1.7, 4.6], [0, 0.5, 0.1], 36], side: [[7.6, 0.85, 0], [0, 0.62, 0], 34], rear: [[3.9, 1.6, -4.7], [0, 0.55, -0.2], 38] },
  formula: { chase: [[1.0, 1.6, -5.6], [0, 0.5, 0], 34], front: [[3.6, 1.9, 5], [0, 0.35, 0.4], 38], side: [[7, 1.1, 0.2], [0, 0.45, 0.2], 36], rear: [[3.6, 1.7, -4.4], [0, 0.4, 0], 40] },
};
export default { page: 'studio', size: [640, 380], timeout: 200, run: async (p, shot, o) => {
  const all = await p.evaluate(() => studio.LIVERIES.map((l) => l.id)), ids = o.ids ? String(o.ids).split(',') : all, cars = String(o.car || 'gt').split(','), views = String(o.view || 'chase').split(',');
  for (const car of cars) {
    await p.evaluate(([car, tod, weather]) => { studio.garage([{ car }], { tod, weather, level: 2 }); studio.cars[0].wheels.forEach((w, i) => i < 2 && (w.rotation.y = 0.12)); }, [car, o.tod || 'midday', o.weather || 'clear']);
    for (const id of ids) {
      const ms = await p.evaluate(([id, n]) => { const t = performance.now(), m = studio.cars[0]; m.repaint(id, n); m.M.paint.map?.image && 0; return performance.now() - t; }, [id, String(o.num || 27)]);
      if (o.times) await p.evaluate((x) => console.log(x), `${car} ${id} ${ms.toFixed(0)} ms`);
      for (const v of views) {
        if (v === 'flat') { await p.evaluate(() => { const c = studio.cars[0].M.paint.map.image, e = document.createElement('canvas'); e.id = 'flat'; e.width = 1280; e.height = 1280 * c.height / c.width; e.getContext('2d').drawImage(c, 0, 0, e.width, e.height); e.style = 'position:fixed;inset:0;width:640px;background:#444'; document.body.append(e); }); await shot(`${car}_${id}_flat`); await p.evaluate(() => document.getElementById('flat').remove()); continue; }
        await p.evaluate((q) => studio.look(...q), (V[car] || V.gt)[v]); await shot(`${car}_${id}_${v}`);
      }
    }
  }
} };
