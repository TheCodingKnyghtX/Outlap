// Every kind of smoke, dust and spray in the studio. tools/shoot tools/sc/fx.mjs only=lock,grass picks a few, level=0 for phones.
const SIDE = [[8.5, 1.6, -3], [0, 0.8, -4.5], 46], CHASE = [[0, 1.55, -5.4], [0, 0.95, 2.2], 55], TV = [[-9, 3.4, 9], [0, 0.7, -5], 40];
const CASES = {
  lock: [{}, { v: 24, slip: 0.7, spin: -20, only: [0, 1], brake: 1 }, SIDE],
  drift: [{}, { v: 16, slip: 0.9, spin: 5, yaw: 0.5, only: [2, 3], turn: 0.4 }, TV],
  driftback: [{ tod: 'evening' }, { v: 16, slip: 0.9, spin: 5, yaw: 0.5, only: [2, 3], turn: 0.4 }, [[7, 1.8, -13], [0, 0.8, -3], 46]],
  burnout: [{}, { v: 0.6, slip: 1, spin: 16, only: [2, 3] }, SIDE],
  grass: [{}, { v: 26, surf: 3, slide: 3 }, SIDE],
  gravel: [{}, { v: 20, surf: 4, slide: 5 }, SIDE],
  kerb: [{}, { v: 40, surf: 1, only: [0, 2] }, [[6, 1.1, -1.5], [0, 0.5, -2.5], 46]],
  wall: [{}, { v: 14, hit: 14, ago: 0.35 }, [[-7, 2.2, 4], [1, 0.7, 0], 46]],
  spray: [{ weather: 'heavy' }, { v: 45, film: 0.6 }, SIDE],
  spraychase: [{ weather: 'heavy' }, { v: 45, film: 0.6, brake: 1 }, CHASE],
  chase: [{}, { v: 22, slip: 0.6, spin: 4, yaw: 0.3, only: [2, 3] }, CHASE],
  oil: [{}, { v: 20, health: 0.2, heat: 130 }, SIDE],
  pop: [{ tod: 'evening' }, { v: 30, pop: 1 }, [[2.6, 1.1, -5.4], [0, 0.4, -2], 34]],
};
export default { page: 'studio', size: [900, 500], run: async (p, shot, o) => {
  // the phone path draws straight to the canvas, so it needs its own page
  if (o.level === 0) { await p.goto(p.url().split('?')[0] + '?level=0'); await p.waitForFunction(() => window.studioReady); }
  const pick = o.only ? String(o.only).split(',') : Object.keys(CASES); let last = '', n = 0;
  for (const k of pick) {
    const [w, s, v] = CASES[k], g = JSON.stringify(w) + (s.car || 'gt');
    if (g !== last) await p.evaluate(([w, c, l]) => studio.garage([{ car: c }], { ...w, level: l }), [w, s.car || 'gt', o.level ?? 2]); last = g;
    if (o.look) await p.evaluate((x) => { for (const k in x) Object.assign(studio.KINDS[k], x[k]); }, JSON.parse(o.look)[pick.indexOf(k)] || {}); // [{ spray: { a: 0.2 } }, ...] one per case
    await p.evaluate(([k, s, v]) => { studio.look(...v); const r = studio.stunt(s); studio.look(...v); console.log(k + ': ' + r); }, [k, s, v]);
    await shot(n++ + k);
  }
} };
