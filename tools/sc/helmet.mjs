// the driver's helmet from outside, all three cars
export default {
  page: 'studio',
  size: [900, 420],
  run: async (p, shot) => {
    for (const [car, livery, e, t] of [
      ['formula', 'petrol', [1.1, 1.25, 1.7], [0, 0.68, -0.2]],
      ['formula', 'chalk', [-0.75, 0.95, 0.9], [0, 0.76, -0.2]],
      ['gt', 'chalk', [1.7, 1.25, 1.9], [0.35, 0.85, -0.3]],
    ]) {
      await p.evaluate(({ car, livery, e, t }) => {
        studio.garage([{ car, livery }], { tod: 'midday', level: 2 });
        studio.look(e, t, 24);
      }, { car, livery, e, t });
      await shot(car + '_' + livery);
    }
  },
};
