import { setup, auto, cam } from './lib.mjs';
export default {
  page: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  cfg: { quality: 0 },
  run: async (p, shot) => {
    await p.waitForTimeout(600);
    await shot('m1');
    await setup(p, {});
    await auto(p, 0.86, 18);
    await p.waitForTimeout(500);
    await shot('m2');
    await p.evaluate(() => app.menu.pitOrder());
    await p.waitForTimeout(300);
    await shot('m3');
  },
};
