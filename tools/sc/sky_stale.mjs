// Change the time of day without building the circuit again: shadows must follow the sun. Grandstand and garages at midday.
export default { page: 'studio', size: [900, 420], run: async (p, shot) => {
  const go = (f) => p.evaluate(f).then((x) => p.evaluate((y) => console.log(y), JSON.stringify(x)));
  await go(`studio.world({ track: 'kestrel', tod: 'morning' }); studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60); studio.sky.lights[2].position.toArray().map(Math.round)`);
  await p.evaluate(() => {
    const {sky,w,track} = studio;
    studio.crew();
    sky.bake(w,track);
    let moving = 0;
    studio.pc.g.traverse(o => {
      if (sky.still.includes(o)) throw Error('Static pit crew shadow');
      if (o.castShadow) moving++;
    });
    if (!moving) throw Error('No moving pit crew shadows');
    studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60);
  });
  const tod = (t, w = 'clear') => `Object.assign(studio.weather, new studio.weather.constructor('${w}', '${t}', 5)); studio.sky.apply(studio.weather); studio.U.uFilm.value = studio.weather.B; `;
  await go(tod('evening') + `studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60); studio.sky.lights[2].position.toArray().map(Math.round)`); await shot('evening');
  await p.evaluate(() => {
    const {sky,r} = studio;
    for (const light of sky.lights.slice(1)) {
      const dir = light.position.clone().sub(light.target.position).normalize();
      if (!light.shadow.map || dir.dot(sky.dir) < .99999) throw Error('Static shadow points away from the sun');
    }
    if (r.getContext().getError()) throw Error('GL error at dusk');
  });
  await go(tod('midday') + `studio.view(48, 2.4, 1.6, 40, -6, 1.5, 62)`); await shot('stands');
  await go(tod('midday') + `studio.view(60, 4, 2, 25, 14, 3, 62)`); await shot('stand');
  await go(tod('midday') + `studio.view(60, 4, 2, 25, -14, 2, 62)`); await shot('garages');
} };
