// Street lamps and moonlight, close and far
export default { page: 'studio', size: [900, 500], run: async (p, shot) => {
  const V = [['town', { track: 'marrow', tod: 'night' }, 1712, 'formula', 'chalk', [1704, 1.6, 1.7, 40, 0, 1.2, 62]], ['town2', { track: 'marrow', tod: 'night' }, 700, 'gt', 'petrol', [691, 1.6, 1.9, 40, 0, 1.2, 62]], ['ridge', { track: 'kestrel', tod: 'night' }, 985, 'gt', 'petrol', [966, 1.2, 2.4, 90, 0, 0.5, 60]], ['pits', { track: 'kestrel', tod: 'night' }, 60, 'club', 'orange', [50, 2.4, 1.6, 40, -3, 1.5, 62]]];
  let last; for (const [n, w, s, car, livery, v] of V) { const k = w.track;
    const i = await p.evaluate(([w, s, car, livery, v, same]) => { if (!same) studio.world(w); const q = studio.w.wpos(s, 0, 0); studio.putCar({ car, livery, x: q.x, y: q.y, z: q.z, yaw: studio.w.yawAt(s) }); return JSON.stringify(studio.view(...v)) + ' gl ' + studio.r.getContext().getError(); }, [w, s, car, livery, v, last === k]); last = k;
    await p.evaluate((x) => console.log(x), n + i); await shot(n); }
} };
