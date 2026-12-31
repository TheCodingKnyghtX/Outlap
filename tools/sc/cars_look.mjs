// One car close up from the views that matter: chase camera, menu orbit, tail, nose. car=gt v=chase,tail,menu,nose livery= tod= level=
export const V = {
  chase: [[0, 1.55, -5.3], [0, 0.95, 2.2], 34],
  far: [[0, 2.25, -7.4], [0, 0.95, 2.2], 40],
  tail: [[1.9, 1.15, -4.6], [0.05, 0.66, -1.7], 28],
  menu: [[5.2, 1.5, -5.2], [0, 0.55, 0], 32],
  front: [[4.2, 1.35, 5.6], [0, 0.5, 0.3], 32],
  nose: [[1.3, 0.8, 4.7], [0.1, 0.45, 1.9], 30],
  lamp: [[1.9, 0.95, 3.6], [0.72, 0.62, 2.05], 20],
  flank: [[4.6, 1.2, 1.2], [0.6, 0.5, 0.1], 30],
  side: [[7.2, 1.0, 0.2], [0, 0.58, 0], 36],
  wheel: [[2.6, 0.55, 2.3], [0.8, 0.36, 1.35], 26],
  wheelR: [[2.6, 0.7, -2.6], [0.8, 0.36, -1.28], 26],
  top: [[0.01, 7.5, 0], [0, 0.5, 0], 42],
  low: [[1.4, 0.3, -4.4], [0, 0.4, -1.9], 30],
};
export default { page: 'studio', size: [1100, 560], run: async (p, shot, opts = {}) => {
  const o = { car: 'gt', livery: 'petrol', tod: 'midday', level: 2, v: 'chase,tail,menu,front', ...opts };
  await p.evaluate((o) => studio.garage([{ car: o.car, livery: o.livery }], { tod: o.tod, level: +o.level }), o);
  for (const v of String(o.v).split(',')) {
    await p.evaluate((q) => studio.look(...q), V[v]);
    await shot(`${o.car}_${v}`);
  }
} };
