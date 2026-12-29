// Plays a pit stop without a browser: a stand-in for session.js drives a real car mesh into the box and out again.
export function stop(C, o = {}) {
  const { THREE } = C, side = o.side ?? -1, spec = C.CARS[o.car || 'gt'], root = new THREE.Group();
  const world = { root, wpos: (s, l, h) => new THREE.Vector3(l, h, s), yawAt: () => 0 }, track = { pit: { side, boxS: 0, boxD: 0 } };
  const L = C.LIVERIES[0], crew = new C.PitCrew(world, track, L, { spec, number: '27', level: o.level ?? 1 }), model = C.buildCar(spec, { level: 1, livery: 'petrol', number: '27' });
  const T = { tyres: o.tyres ?? spec.pit.tyres, fuel: o.fuel ?? 0, repair: 0 }, f = spec.id === 'formula';
  T.total = Math.max(T.tyres, f ? T.fuel : 0) + (f ? 0 : T.fuel);
  const S = { crew, model, spec, root, t: 0, z: -140, v: 22, yaw: o.yaw || 0, x: o.x || 0, stopZ: o.z || 0, P: { inLane: true, state: 'none', dist: 140, latErr: side * (o.x || 0), t: 0, penalty: o.penalty || 0, order: { compound: 'soft', tyres: true }, times: null, total: 0, done: {} } };
  S.step = (dt) => {
    const P = S.P, d = S.stopZ - S.z;
    if (P.state === 'none') { S.v = Math.min(22, Math.sqrt(Math.max(0, 2 * 7 * d)) + 0.05); S.z = Math.min(S.stopZ, S.z + S.v * dt); if (d < 0.02) { S.z = S.stopZ; P.state = 'service'; P.times = T; P.total = Math.max(1, T.total) + P.penalty; } }
    else if (P.state === 'service') { P.t += dt; if (P.t - P.penalty > T.tyres * 0.75 && T.tyres) P.done.tyres = true; if (P.t >= P.total) P.state = 'left'; S.v = 0; }
    else { S.v += 5 * dt; S.z += S.v * dt; if (S.z > 60) P.inLane = false; }
    P.dist = -S.z; S.t += dt; model.root.position.set(S.x, 0, S.z); model.root.rotation.set(0, S.yaw, 0);
    model.wheels.forEach((w, k) => w.position.set(((k % 2 ? -1 : 1) * (k < 2 ? spec.trackF : spec.trackR)) / 2, k < 2 ? spec.wheel.rF : spec.wheel.rR, k < 2 ? spec.a : -spec.b));
    crew.update(dt, P, null, model);
  };
  // run until a named moment: 'in' = metres to go, 'svc' = seconds of service, 'out' = seconds after release
  S.to = (what, n) => { let k = 0, r = 0; for (; k < 60 * 90; k++) { const P = S.P; if (what === 'in' && P.dist <= n) break; if (what === 'svc' && P.state === 'service' && P.t >= n) break; if (what === 'out' && P.state === 'left') { if (r >= n) break; r += 1 / 60; } S.step(1 / 60); } return S; };
  S.items = () => [S.crew.cast.mesh, { object: model.root }];
  return S;
}
