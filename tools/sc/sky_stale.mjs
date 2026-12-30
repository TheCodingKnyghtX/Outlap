// Change the time of day without building the circuit again: shadows must follow the sun. Grandstand and garages at midday, start at night.
export default { page: 'studio', size: [900, 420], run: async (p, shot) => {
  const go = (f) => p.evaluate(f).then((x) => p.evaluate((y) => console.log(y), JSON.stringify(x)));
  await go(`studio.world({ track: 'kestrel', tod: 'morning' }); studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60); studio.sky.lights[2].position.toArray().map(Math.round)`);
  const tod = (t, w = 'clear') => `Object.assign(studio.weather, new studio.weather.constructor('${w}', '${t}', 5)); studio.sky.apply(studio.weather); studio.U.uFilm.value = studio.weather.B; `;
  await go(tod('evening') + `studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60); studio.sky.lights[2].position.toArray().map(Math.round)`); await shot('evening');
  await go(tod('midday') + `studio.view(48, 2.4, 1.6, 40, -6, 1.5, 62)`); await shot('stands');
  await go(tod('midday') + `studio.view(60, 4, 2, 25, 14, 3, 62)`); await shot('stand');
  await go(tod('midday') + `studio.view(60, 4, 2, 25, -14, 2, 62)`); await shot('garages');
} };
