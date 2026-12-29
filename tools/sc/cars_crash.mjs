// The three cars after a crash into concrete: head on, at an angle, and backwards.
export default { page: 'studio', size: [900, 500], run: async (p, shot) => {
  await p.evaluate(() => studio.garage([{ car: 'gt' }, { car: 'formula', livery: 'chalk' }, { car: 'club', livery: 'papaya' }], { tod: 'midday' }));
  await p.evaluate(() => console.log('off: ' + JSON.stringify([studio.dent(studio.cars[0], 30, 1.57), studio.dent(studio.cars[1], 26, 0.9), studio.dent(studio.cars[2], 34, 0.7)])));
  await p.evaluate(() => studio.look([5, 1.5, 5], [2.6, 0.5, 0], 52)); await shot('front');
  await p.evaluate(() => studio.look([-3.4, 1.2, 4.2], [0, 0.5, 0.8], 40)); await shot('gt');
  await p.evaluate(() => { studio.dent(studio.cars[0], -26, -1.4); studio.look([1.8, 1.7, -5.4], [0.6, 0.5, -1.2], 45); }); await shot('gt_rear');
} };
