// what the driver sees, instruments live. tools/shoot tools/sc/ckp.mjs car=gt set=day,eve,turn,night,hide [level=2] [livery=petrol] [cols=2]
const V = {
  day: { tod: 'midday' },
  eve: { tod: 'evening', yaw: 0.5 },
  turn: { tod: 'midday', steer: 95, wide: 0, yaw: -0.9, gear: 2, rpm: 0.72 },
  night: { tod: 'night', gear: 5, rpm: 0.97 },
  hide: { tod: 'midday', hide: 1, wide: 0, yaw: 2.4 },
  hiden: { tod: 'night', hide: 1 },
  std: { tod: 'midday', wide: 0 },
  right: { tod: 'midday', look: -0.75 },
  left: { tod: 'midday', look: 0.7 },
  warn: { tod: 'overcast', gear: 1, rpm: 0.5, warn: 1 },
  out: { tod: 'midday', out: 1, wide: 0 },
};
export default {
  page: 'studio',
  size: [1290, 540],
  timeout: 200,
  run: async (p, shot, o = {}) => {
    for (const k of String(o.set || 'day,eve,turn,night').split(',')) {
      const v = { ...V[k], ...(o.fov ? { fov: o.fov } : {}) },
        size = v.wide === 0 ? [960, 540] : [1290, 540];
      await p.setViewportSize({ width: size[0], height: size[1] });
      await p.evaluate((a) => studio.seat(a), { car: o.car || 'gt', livery: o.livery || 'petrol', level: o.level ?? 2, ...v });
      await shot(k);
    }
  },
};
