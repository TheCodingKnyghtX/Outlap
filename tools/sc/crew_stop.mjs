// A pit stop from arrival to release on a real circuit: chase camera, cockpit and close up. CAR=gt|formula|club in the scenario name's list below
const V = {
  chase: [[0, 1.75, -6.0], [0, 0.85, 3], 62, 'car'],
  eye: { gt: [[0.36, 1.0, -0.3], [0.3, 0.93, 3], 64, 'car'], formula: [[0, 0.93, -0.05], [0, 0.8, 3], 66, 'car'], club: [[-0.36, 1.05, -0.2], [-0.3, 0.95, 3], 64, 'car'] },
  out: [[5.2, 1.9, 3.4], [0.3, 0.55, 0.2], 46, 'box'],
  gar: [[-3.6, 1.7, 4.6], [0, 0.55, 0], 50, 'box'],
};
export const run = (car, track, tod, fuel, list) => async (p, shot) => {
  await p.evaluate(([c, t, tod, fuel]) => { studio.world({ track: t, tod }); studio.pitStop({ car: c, fuel }); }, [car, track, tod, fuel]);
  for (const [w, n, v] of list) {
    const q = v === 'eye' ? V.eye[car] : V[v];
    const r = await p.evaluate(([w, n, q, eye]) => { const S = studio.stop; S.to(w, n); if (eye) studio.driverView(S.model, true); const r = studio.pitLook(...q); if (eye) studio.driverView(S.model, false); return r; }, [w, n, q, v === 'eye']);
    console.log(w, n, v, JSON.stringify(r));
    await shot(`${w}${n}_${v}`);
  }
};
export default { page: 'studio', size: [900, 500], run: run('formula', 'kestrel', 'midday', 0, [['in', 22, 'chase'], ['svc', 0.75, 'chase'], ['svc', 1.2, 'out'], ['out', 0.4, 'chase']]) };
