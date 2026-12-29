import { setup, auto, cam } from './lib.mjs';
export default {
  cfg: { quality: 2 },
  run: async (p, shot) => {
    await setup(p, { car: 'gt', livery: 'racing', weather: 'heavy', compound: 'wet', track: 'kestrel' });
    await auto(p, 0.86, 21);
    await cam(p, 'chase');
    await p.waitForTimeout(1500);
    await shot('a1');
    await cam(p, 'cockpit');
    await p.waitForTimeout(1200);
    await shot('a2');
    await auto(p, 0.86, 30);
    await cam(p, 'tv');
    await p.waitForTimeout(1200);
    await shot('a3');
    await auto(p, 0.86, 9);
    await cam(p, 'chase');
    await p.waitForTimeout(1200);
    await shot('a4');
  },
};
