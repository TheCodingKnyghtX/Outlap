// Car models without a browser: paint map there and back, damage and repair, counts. node tools/test_cars.mjs
import './dom_stub.mjs';
const { buildCar, deformCar } = await import('../src/render/carmesh.js');
const { paintMap } = await import('../src/render/car/sheet.js');
const { CARS } = await import('../src/sim/cars.js');
const { Car } = await import('../src/sim/car.js');
const { buildTrack, WALL } = await import('../src/sim/track.js');
const { TRACKS } = await import('../src/sim/trackdata.js');
let bad = 0;
const say = (n, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${n}  ${d}`); };
const t = buildTrack(TRACKS.kestrel);
t.wtL.fill(WALL.CONCRETE);
for (const id in CARS) {
  // paint map: a point on the car comes back to the same place
  const M = paintMap(id), [z0, z1] = { gt: [-2.1, 2.3], club: [-2.0, 2.0], formula: [-1.8, 2.2] }[id];
  let worst = 0, n = 0, where = '';
  for (let z = z0; z < z1; z += 0.11) for (const s of [1, -1]) for (let y = 0.4; y < 0.8; y += 0.08) {
    if (id !== 'formula' && [0, 1].some((k) => Math.abs(z - [CARS[id].a, -CARS[id].b][k]) < 0.42)) continue; // wheel openings
    if (id === 'formula' && z > -0.82 && z < -0.46) continue; // tub and cover share this stretch
    const [px, py] = M.side(z, y, s), q = M.inverse(px, py); n++;
    if (!q) { worst = 9; where = `side ${z.toFixed(2)} ${y.toFixed(2)} hits a gap`; continue; }
    if (py > 1 && py < M.h - 1 && Math.abs(q.z - z) + Math.abs(q.y - y) > worst && Math.abs(q.x) > 0.02) { const e = Math.abs(q.z - z) + Math.abs(q.y - y); if (e > 0.03 && y > 0.45) { worst = e; where = `side z ${z.toFixed(2)} y ${y.toFixed(2)} s ${s} -> ${JSON.stringify(q)}`; } }
  }
  say(`${id} paint map`, worst < 0.12, `${n} points, worst ${worst.toFixed(3)} m ${where}`);
  const over = M.parts.filter((a, i) => M.parts.some((b, j) => j > i && a.name !== 'cover' && b.name !== 'cover' && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
  say(`${id} sheet has no overlaps`, !over.length && M.parts.every((q) => q.x >= 0 && q.y >= 0 && q.x + q.w <= M.w && q.y + q.h <= M.h), over.map((q) => q.name).join());
  for (const [name, o] of [['High', { level: 2 }], ['Low', { level: 0 }], ['ghost', { level: 0, ghost: true }]]) {
    const t0 = performance.now(), m = buildCar(CARS[id], o), ms = performance.now() - t0;
    let calls = 0, cast = 0, tris = 0, nan = 0;
    m.root.traverse((k) => { if (!k.isMesh) return; calls++; if (k.castShadow) cast++; tris += k.geometry.index ? k.geometry.index.count / 3 : k.geometry.attributes.position.count / 3; for (const a in k.geometry.attributes) for (const v of k.geometry.attributes[a].array) if (!Number.isFinite(v)) nan++; });
    const verts = m.soft.reduce((a, s) => a + s.geometry.attributes.position.count, 0);
    say(`${id} ${name}`, !nan && m.wheels.length === 4 && m.parts.frontWing && m.parts.rearWing, `${calls} meshes (${cast} cast), ${(tris / 1000).toFixed(1)}k triangles, ${verts} soft vertices, built in ${ms.toFixed(0)} ms${nan ? ', ' + nan + ' NaN' : ''}`);
    if (o.ghost) { m.dispose(); continue; }
    const facesBack = m.mirrors.length === 2 && m.mirrors.every(({ geometry }) => {
      const a = geometry.attributes.normal;
      let z = 0;
      for (let i = 0; i < a.count; i++) z += a.getZ(i);
      return z / a.count < -0.9;
    });
    say(`${id} ${name} mirrors face the driver`, facesBack);
    const w = m.wheels[0].userData;
    w.speed(90);
    const fast = m.M.tyre.userData.uSmear.value > 0;
    w.speed(0);
    say(`${id} ${name} tyre smear resets`, fast && !m.M.tyre.userData.uSmear.value);
    const c = new Car(CARS[id], t, null, {});
    c.place(100, 5, 30, 1.2);
    const pristine = c.hull.map((h) => ({ o: h.o, p: h.o, zone: h.zone }));
    for (let i = 0; i < 1200; i++) c.step(0.001);
    const T = performance.now();
    for (let i = 0; i < 5; i++) deformCar(c, m);
    const dt = (performance.now() - T) / 5, bent = m.soft.filter((s) => s.userData.bent).length;
    let far = 0;
    for (const s of m.soft) { const A = s.geometry.attributes.position.array, p0 = s.userData.p0; for (let i = 0; i < A.length; i += 3) if (!Number.isFinite(A[i])) far = 99; else if (!s.geometry.userData.segs.some((g) => g.frail)) far = Math.max(far, Math.hypot(A[i] - p0[i], A[i + 1] - p0[i + 1], A[i + 2] - p0[i + 2])); }
    deformCar({ spec: CARS[id], hull: pristine }, m);
    const back = m.soft.every((s) => s.geometry.attributes.position.array.every((v, i) => v === s.userData.p0[i]) && s.geometry.attributes.normal.array.every((v, i) => v === s.userData.n0[i]));
    say(`${id} ${name} crash and repair`, bent > 0 && back && far < 1.2, `${bent} of ${m.soft.length} bent, up to ${far.toFixed(2)} m, ${dt.toFixed(1)} ms a call, repaired ${back}`);
    m.dispose();
  }
}
process.exit(bad ? 1 : 0);
