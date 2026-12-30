// The formula car in all five liveries, from the side and from behind.
export default { page: 'studio', size: [1000, 420], run: async (p, shot) => {
  await p.evaluate(() => studio.garage(studio.LIVERIES.map((l, i) => ({ car: 'formula', livery: l.id, x: i * 2.6, z: -i * 0.4, yaw: -1.15 })), { tod: 'midday', level: 1 }));
  await p.evaluate(() => studio.look([4.2, 1.4, 6.6], [4.2, 0.5, -1], 48)); await shot('side');
  await p.evaluate(() => studio.look([-1.2, 1.5, 4.6], [0.6, 0.55, 0], 32)); await shot('near');
} };
