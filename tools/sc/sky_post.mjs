// The finish at Medium (HDR picture) against Low (straight to the canvas): they should look like the same game.
// tools/shoot tools/sc/sky_post.mjs cols=2 width=1800
export default { page: 'studio', size: [900, 500], timeout: 400, run: async (p, shot) => {
  const url = p.url().split('?')[0];
  const views = [
    ['cars', () => { studio.garage([{ car: 'gt' }, { car: 'formula', livery: 'chalk' }], { tod: 'midday' }); studio.cars[0].M.tail.emissiveIntensity = 3.4; return studio.look([4.4, 1.5, -5], [1.5, 0.5, 0], 42); }],
    ['ridge', () => { studio.world({ track: 'kestrel', tod: 'midday' }); return studio.view(905, 2, 2.2, 90, 0, 0.5, 60); }],
    ['town', () => { studio.world({ track: 'marrow', tod: 'evening' }); return studio.view(1700, 0, 1.6); }],
    ['night', () => { studio.world({ track: 'marrow', tod: 'night' }); return studio.view(1700, 0, 1.6); }],
  ];
  for (const [n, f] of views) for (const l of [1, 0]) {
    if (!p.url().endsWith('level=' + l)) { await p.goto(url + '?level=' + l); await p.waitForFunction(() => window.studioReady); }
    const i = await p.evaluate(f); await p.evaluate((x) => console.log(x), `${n} ${l} ${JSON.stringify(i)} hdr ${await p.evaluate(() => studio.post.hdr)} gl ${await p.evaluate(() => studio.r.getContext().getError())}`); await shot(n + l);
  }
} };
