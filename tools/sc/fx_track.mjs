// Smoke on the real circuits without running the game: tools/shoot tools/sc/fx_track.mjs only=lock,rain level=2
const CHASE = [[0, 2.1, -6.2], [0, 1, 3], 58], TV = [[-8, 2.6, 7], [0, 0.6, -6], 42], SIDE = [[-7.5, 1.3, -2], [0, 0.8, -5], 48], FAR = [[-15, 3, -3], [0, 0.8, -6.5], 48];
const K = { track: 'kestrel' }, M = { track: 'marrow' };
const CASES = {
  lock: [K, { at: 700, v: 30, slip: 0.8, spin: -25, only: [0, 1], brake: 1 }, CHASE, FAR],
  drift: [K, { at: 700, v: 20, slip: 0.9, spin: 6, yaw: 0.45, only: [2, 3] }, CHASE, FAR],
  eve: [{ ...K, tod: 'evening' }, { at: 700, v: 20, slip: 0.9, spin: 6, yaw: 0.45, only: [2, 3] }, CHASE, FAR],
  gravel: [K, { at: 700, lat: 9, v: 24, surf: 4, slide: 5 }, CHASE, SIDE],
  grass: [K, { at: 700, lat: 9, v: 28, surf: 3, slide: 3 }, CHASE, SIDE],
  rain: [{ ...K, weather: 'heavy' }, { at: 700, v: 48, film: 0.6 }, CHASE, SIDE],
  rainbrake: [{ ...K, weather: 'heavy' }, { at: 700, v: 42, film: 0.6, brake: 1 }, CHASE, FAR],
  night: [{ ...K, tod: 'night' }, { at: 700, v: 22, slip: 0.9, spin: 6, yaw: 0.35, only: [2, 3], brake: 1 }, CHASE, SIDE],
  rainnight: [{ ...K, weather: 'heavy', tod: 'night' }, { at: 700, v: 42, film: 0.6, brake: 1 }, CHASE, SIDE],
  wall: [M, { at: 700, v: 18, hit: 16, ago: 0.4 }, CHASE, FAR],
};
export default { page: 'studio', size: [900, 500], run: async (p, shot, o) => {
  if (o.level === 0) { await p.goto(p.url().split('?')[0] + '?level=0'); await p.waitForFunction(() => window.studioReady); }
  let last = '', n = 0;
  for (const k of o.only ? String(o.only).split(',') : ['lock', 'drift']) {
    const [w, s, ...v] = CASES[k], g = JSON.stringify(w);
    if (g !== last) await p.evaluate(([w, l]) => { studio.world({ ...w, level: l }); studio.cars = [studio.putCar({ car: 'gt' }, { level: l })]; }, [w, o.level ?? 2]); last = g;
    for (const e of v) {
      await p.evaluate(([k, s, e]) => { studio.cars[0].root.updateMatrixWorld(true); const v = Math.abs(e[0][0]) < 1 ? 'chase' : 'tv'; studio.stunt(s, 0.05); studio.near(...e); const r = studio.stunt({ ...s, view: v }, 2.4); studio.near(...e); console.log(k + ': ' + r); }, [k, s, e]);
      await shot(n++ + k);
    }
  }
} };
