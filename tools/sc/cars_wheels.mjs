// Wheels and tyres: close up standing, then at speed; compounds on the formula car; the road car. level=
export default { page: 'studio', size: [900, 500], run: async (p, shot, opts = {}) => {
  await p.evaluate((l) => { studio.garage([{ car: 'gt' }, { car: 'formula', livery: 'chalk' }, { car: 'club', livery: 'papaya' }], { tod: 'midday', level: l }); }, +(opts.level ?? 2));
  const V = (x, q) => [[q[0][0] + x, q[0][1], q[0][2]], [q[1][0] + x, q[1][1], q[1][2]], q[2]];
  const f = [[2.6, 0.6, 2.5], [0.8, 0.34, 1.4], 24], r = [[2.7, 0.75, -3.0], [0.7, 0.36, -1.28], 26];
  await p.evaluate((q) => studio.look(...q), V(0, f)); await shot('gt');
  await p.evaluate((q) => { studio.cars[1].setCompound?.({ id: 'wet', color: '#2b6fd6' }); studio.cars[0].root.visible = false; studio.look(...q); }, V(3.2, f)); await shot('v10_wet');
  await p.evaluate((q) => { studio.cars[1].setCompound({ id: 'soft', color: '#d8291f' }); studio.look(...q); }, V(3.2, r)); await shot('v10_soft');
  await p.evaluate((q) => { studio.cars[1].root.visible = false; studio.look(...q); }, V(6.4, f)); await shot('club');
  await p.evaluate((q) => { studio.cars[0].root.visible = true; studio.cars[0].wheels.forEach((w) => { w.userData.speed(80); w.userData.disc.emissiveIntensity = 1; }); studio.look(...q); }, V(0, f)); await shot('gt_fast');
  await p.evaluate((q) => { studio.cars[0].wheels.forEach((w, i) => { w.userData.speed(0); studio.cars[0].showWheel(i, false); }); studio.look(...q); }, V(0, f)); await shot('gt_hub');
} };
