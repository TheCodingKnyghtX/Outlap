import { setup, auto, cam } from './lib.mjs';
export default {
  page: { viewport: { width: 1720, height: 720 } },
  cfg: { quality: 1, adapt: false },
  run: async (p, shot) => {
    await p.waitForTimeout(800);
    await shot('z0');
    await setup(p, { track: 'marrow', car: 'formula', livery: 'racing' });
    await cam(p, 'tv');
    for (let k = 1; k < 6; k++) {
      await auto(p, 0.86, k === 1 ? 8 : 9.3);
      await p.waitForTimeout(900);
      await shot('z' + k);
    }
    await cam(p, 'cockpit');
    await p.waitForTimeout(900);
    await shot('z6');
    await cam(p, 'chase');
    await p.waitForTimeout(900);
    await shot('z7');
  },
};
