// Words on the flat panels, to see that none is mirrored: wing from behind and in front, end plates from both sides, tail, nose. car=gt|club|formula
export default { page: 'studio', size: [900, 500], run: async (p, shot, opts = {}) => {
  const car = opts.car || 'gt';
  await p.evaluate(async (car) => {
    studio.garage([{ car }], { tod: 'midday', level: 2 });
    const { paintMap } = window.studio, m = studio.cars[0], tx = m.M.paint.map, g = tx.ctx, P = m.map.panels;
    g.setTransform(tx.canvas.width / m.map.w, 0, 0, tx.canvas.height / m.map.h, 0, 0);
    for (const n in P) { const q = P[n]; g.fillStyle = '#e9e7de'; g.fillRect(q.x, q.y, q.w, q.h); g.fillStyle = '#c12a1d'; g.font = `800 ${Math.min(q.h * 0.8, q.w * 0.25)}px Archivo, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, q.x + q.w / 2, q.y + q.h / 2); }
    tx.needsUpdate = true;
  }, car);
  const V = { back: [[0.6, 1.2, -5.2], [0, 0.95, -1.8], 26], front: [[1.6, 2.6, 5.2], [0, 0.8, 0], 28], left: [[3.6, 1.6, -4], [0.5, 1, -1.8], 26], right: [[-3.6, 1.6, -4], [-0.5, 1, -1.8], 26] };
  for (const v in V) { await p.evaluate((q) => studio.look(...q), V[v]); await shot(`${car}_${v}`); }
} };
