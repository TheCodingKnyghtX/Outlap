import { setup, auto, cam } from './lib.mjs';
export default {
  run: async (p, shot) => {
    await setup(p, { car: 'formula', livery: 'chalk', weather: 'heavy', compound: 'wet', track: 'kestrel' });
    await auto(p, 0.86, 21);
    await cam(p, 'chase');
    await p.waitForTimeout(900);
    await shot('a1');
    await cam(p, 'cockpit');
    await p.waitForTimeout(900);
    await shot('a2');
    await setup(p, { car: 'club', livery: 'papaya', weather: 'clear', compound: 'medium', tod: 'evening' });
    await auto(p, 0.86, 40);
    await cam(p, 'tv');
    await p.waitForTimeout(700);
    await shot('a3');
    await cam(p, 'cockpit');
    await p.waitForTimeout(700);
    await shot('a4');
    await setup(p, { car: 'gt', livery: 'violet', weather: 'clear', tod: 'night', track: 'marrow' });
    await auto(p, 0.86, 26);
    await cam(p, 'chase');
    await p.waitForTimeout(700);
    await shot('a5');
    await auto(p, 0.86, 22);
    await cam(p, 'far');
    await p.waitForTimeout(700);
    await shot('a6');
    await setup(p, { car: 'formula', livery: 'racing', weather: 'light', compound: 'inter', tod: 'midday', track: 'marrow' });
    await auto(p, 0.86, 45);
    await cam(p, 'tv');
    await p.waitForTimeout(700);
    await shot('a7');
    await cam(p, 'tcam');
    await p.waitForTimeout(700);
    await shot('a8');
  },
};
