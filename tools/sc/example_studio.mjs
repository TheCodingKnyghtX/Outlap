export default { page: 'studio', size: [900, 500], run: async (p, shot) => {
  await p.evaluate(() => studio.garage([{ car: 'gt' }, { car: 'formula', livery: 'chalk' }], { tod: 'midday' })); await p.evaluate(() => studio.look([5, 1.5, 5], [1.5, 0.5, 0], 38)); await shot('cars');
  await p.evaluate(() => { studio.driverView(studio.cars[0]); studio.look([0.36, 0.985, -0.34], [0.36, 0.9, 3], 60); }); await shot('cockpit');
  await p.evaluate(() => studio.world({ track: 'marrow' })); console.log(JSON.stringify(await p.evaluate(() => studio.view(1700, 0, 1.6)))); await shot('street');
} };
