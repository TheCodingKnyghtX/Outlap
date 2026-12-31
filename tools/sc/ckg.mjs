// cockpit in the real game. car=gt track=kestrel tod=midday weather=clear hide=0 t=9 (seconds driven) shots=2
import { go, auto, cam, quiet, settle } from './lib.mjs';
export default {
  size: [1290, 540],
  timeout: 220,
  run: async (p, shot, o = {}) => {
    await go(p, { car: o.car || 'gt', track: o.track || 'kestrel', tod: o.tod || 'midday', weather: o.weather || 'clear', compound: o.weather === 'heavy' ? 'wet' : 'medium', livery: o.livery || 'petrol', hideWheel: !!o.hide, fov: 50 });
    await cam(p, 'cockpit');
    for (let i = 0; i < (o.shots || 2); i++) {
      await auto(p, 0.86, i ? 5 : o.t || 9);
      await quiet(p);
      await settle(p, 700);
      await shot(`${o.car || 'gt'}_${o.track || 'kestrel'}_${o.tod || 'midday'}${i}`);
    }
  },
};
