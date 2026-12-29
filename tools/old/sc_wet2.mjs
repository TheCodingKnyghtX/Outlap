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
    await setup(p, { car: 'formula', livery: 'papaya', weather: 'drying', compound: 'inter', track: 'kestrel', tod: 'morning' });
    await auto(p, 0.86, 30);
    await cam(p, 'cockpit');
    await p.waitForTimeout(1200);
    await shot('a4');
    await setup(p, { car: 'gt', livery: 'chalk', weather: 'clear', compound: 'soft', track: 'kestrel', tod: 'night' });
    await auto(p, 0.86, 14);
    await cam(p, 'chase');
    await p.waitForTimeout(1200);
    await shot('a5');
    await setup(p, { car: 'club', livery: 'violet', weather: 'clear', compound: 'medium', track: 'marrow', tod: 'evening' });
    await auto(p, 0.86, 74);
    await cam(p, 'far');
    await p.waitForTimeout(1200);
    await shot('a6');
  },
};
