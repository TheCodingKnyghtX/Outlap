// Exercise missed frames, wet jack drops and clearing a replay without depending on a screenshot.
export default {
  page: 'studio',
  size: [480, 270],
  run: async (p) => p.evaluate(() => {
    const S = studio;
    S.garage([{ car: 'gt' }], { level: 0 });
    const fx = S.fx;
    fx.lay(0, [0, 0, 0], 0.01, 0.05, 0);
    if (fx.lay(0, [8, 0, 0], 0.1, 0.05, 0) !== 16 || fx.q[75] < 7.5) throw Error('trail truncated');
    if (fx.lay(0, [90, 0, 0], 0.01, 0.05, 0)) throw Error('trail across teleport');
    S.G = { fx, model: S.cars[0], spec: S.CARS.gt, weather: { wetness: 1 }, v: Array.from({ length: 4 }, () => new S.THREE.Vector3()) };
    const puff = fx.puff, kinds = [];
    fx.puff = (k) => kinds.push(k);
    S.cue('jackDrop', 0, 0, 0);
    if (kinds.length !== 28 || !kinds.every(k => k === S.KINDS.spray)) throw Error('wet pit dust');
    S.G.weather.wetness = 0;
    S.cue('jackDrop', 0, 0, 0);
    if (kinds.length !== 56 || kinds.at(-1) !== S.KINDS.runoff) throw Error('dry pit spray');
    fx.puff = puff;
    S.cue('gun', 0, 0, 0);
    if (fx.guns.length !== 1) throw Error('missing gun cue');
    fx.clear();
    if (fx.guns.length || fx.any || fx.tr.some(t => t.on)) throw Error('replay residue');
    console.log('pass  capped trail, teleport, wet and dry pit stops, replay reset');
  }),
};
