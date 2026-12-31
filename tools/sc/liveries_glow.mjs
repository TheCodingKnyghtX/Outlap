// Harbour Lights after dark, and the reveal in the garage at four moments
export default { page: 'studio', size: [760, 400], timeout: 120, run: async (p, shot, o) => {
  await p.evaluate(() => { studio.garage([{ car: 'gt', livery: 'lights' }], { tod: 'night', level: 2 }); studio.cars[0].glow.dark(1); });
  await p.evaluate(() => studio.look([1.1, 1.75, -6.2], [0, 0.75, 0], 34)); await shot('night_chase');
  await p.evaluate(() => studio.look([5.2, 1.2, -3.2], [0, 0.6, 0], 36)); await shot('night_side');
  await p.evaluate((car) => { studio.garage([{ car, livery: 'petrol' }], { tod: 'midday', level: 2 }); const c = studio.cars[0]; c.glow.reveal(() => c.repaint('contour', '27')); }, o.car || 'gt');
  for (const n of [4, 9, 7, 11]) { await p.evaluate((n) => { for (let i = 0; i < n; i++) studio.cars[0].glow.tick(0.035); studio.look([5.4, 1.5, 3.6], [0, 0.55, 0], 36); }, n); await shot('reveal' + n); }
} };
