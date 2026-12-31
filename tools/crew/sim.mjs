// Plays a pit stop without the game: a stand-in for session.js drives a real car mesh into the box and out again.
// Used by the node preview and test (flat floor) and by the studio page (o.world, o.track: a real circuit).
export function stop(C, o = {}) {
  const { THREE } = C, spec = C.CARS[o.car || 'gt'], root = new THREE.Group(), side = o.track ? o.track.pit.side : (o.side ?? -1);
  const world = o.world || { root, wpos: (s, l, h) => new THREE.Vector3(l, h, s) }, track = o.track || { pit: { side, boxS: 0, boxD: 0 } };
  const L = C.LIVERIES.find((l) => l.id === (o.livery || 'petrol')), crew = new C.PitCrew(world, track, L, { spec, number: '27', level: o.level ?? 1 });
  const model = C.buildCar(spec, { level: o.level ?? 1, livery: L.id, number: '27' });
  const T = { tyres: o.tyres ?? spec.pit.tyres, fuel: o.fuel ?? 0, repair: o.repair ?? 0 }, f = spec.id === 'formula';
  T.total = Math.max(T.tyres, f ? T.fuel : 0) + (f ? 0 : T.fuel) + T.repair;
  const S = { crew, model, spec, root, t: 0, z: -140, v: 22, yaw: o.yaw || 0, x: o.x || 0, stopZ: o.z || 0, cues: [], P: { inLane: true, state: 'none', dist: 140, latErr: side * (o.x || 0), t: 0, penalty: o.penalty || 0, order: { compound: o.compound || 'soft', tyres: T.tyres > 0, fuel: T.fuel * 2 }, times: null, total: 0, done: o.replay ? null : {} } };
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  S.step = (dt) => {
    const P = S.P, d = S.stopZ - S.z;
    if (P.state === 'none') {
      S.v = Math.min(22, Math.sqrt(Math.max(0, 2 * 7 * d)) + 0.05);
      S.z = Math.min(S.stopZ, S.z + S.v * dt);
      if (d < 0.02) { S.z = S.stopZ; P.state = 'service'; P.times = T; P.total = Math.max(1, T.total) + P.penalty; }
    } else if (P.state === 'service') {
      P.t += dt; S.v = 0;
      if (P.t - P.penalty > T.tyres * 0.75 && T.tyres) { if (P.done) P.done.tyres = true; model.M.band.color.set(C.COMPOUNDS[P.order.compound].color); }
      if (P.t >= P.total) P.state = 'left';
    } else { S.v += (f ? 9 : 5.5) * dt; S.z += S.v * dt; if (S.z > 60) P.inLane = false; }
    P.dist = -S.z; S.t += dt;
    S.pose(); crew.update(dt, P, null, model);
    for (const c of crew.cues.splice(0)) S.cues.push({ ...c, t: P.t, st: P.state });
  };
  S.pose = () => {
    const g = crew.g;
    model.root.position.set(S.x, 0, S.z).applyQuaternion(g.quaternion).add(g.position);
    model.root.quaternion.copy(g.quaternion).multiply(q.setFromAxisAngle(up, S.yaw));
    model.wheels.forEach((w, k) => w.position.set(((k % 2 ? -1 : 1) * (k < 2 ? spec.trackF : spec.trackR)) / 2, k < 2 ? spec.wheel.rF : spec.wheel.rR, k < 2 ? spec.a : -spec.b));
    if (model.blob) { model.blob.position.copy(model.root.position); model.blob.quaternion.copy(model.root.quaternion); }
  };
  // run until a named moment: 'in' = metres to go, 'svc' = seconds of service, 'out' = seconds after release
  S.out = 0;
  S.to = (what, n) => { for (let k = 0; k < 60 * 90; k++) { const P = S.P; if ((what === 'in' && P.dist <= n) || (what === 'svc' && P.state !== 'none' && (P.t >= n || P.state === 'left')) || (what === 'out' && P.state === 'left' && S.out >= n)) break; S.step(1 / 60); if (P.state === 'left') S.out += 1 / 60; } return S; };
  S.items = () => [S.crew.cast.mesh, { object: model.root }];
  return S;
}
