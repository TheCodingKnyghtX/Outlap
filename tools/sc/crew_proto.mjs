// Throwaway test for the ideas round: can a whole crew be one skinned mesh, and does a lofted figure read well at pit distance?
const proto = () => {
  const { THREE } = studio;
  // bones: name, parent, position in the bind pose (standing, arms a little out)
  const B = [
    ['hip', -1, 0, 0.98, 0], ['spine', 0, 0, 1.14, 0], ['chest', 1, 0, 1.3, 0], ['head', 2, 0, 1.54, 0.01],
    ['uaL', 2, 0.2, 1.43, 0], ['faL', 4, 0.27, 1.15, 0], ['haL', 5, 0.32, 0.9, 0.02], ['uaR', 2, -0.2, 1.43, 0], ['faR', 7, -0.27, 1.15, 0], ['haR', 8, -0.32, 0.9, 0.02],
    ['thL', 0, 0.095, 0.94, 0], ['shL', 10, 0.105, 0.51, 0.01], ['ftL', 11, 0.11, 0.09, 0], ['thR', 0, -0.095, 0.94, 0], ['shR', 13, -0.105, 0.51, 0.01], ['ftR', 14, -0.11, 0.09, 0],
  ];
  const ID = Object.fromEntries(B.map((b, i) => [b[0], i]));
  const P = [], N = [], C = [], SI = [], SW = [], I = [], col = new THREE.Color();
  // rings: [x, y, z, rx, rz, boneA, boneB, weightB, colour]
  const tube = (rings, base, n = 10) => {
    const v0 = P.length / 3;
    rings.forEach((r) => {
      col.set(r[8]);
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 0.82; // squarish section, so limbs do not look like pipes
        const x = Math.sign(c) * Math.abs(c) ** p, z = Math.sign(s) * Math.abs(s) ** p;
        P.push(r[0] + x * r[3], r[1], r[2] + z * r[4]); N.push(c / r[3], 0, s / r[4]); C.push(col.r, col.g, col.b);
        SI.push(base + ID[r[5]], base + ID[r[6]], 0, 0); SW.push(1 - r[7], r[7], 0, 0);
      }
    });
    for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < n; k++) { const a = v0 + j * (n + 1) + k, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  const geo = (g, bone, base, c) => {
    const v0 = P.length / 3, p = g.attributes.position; col.set(c); g.computeVertexNormals(); const q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(q.getX(i), q.getY(i), q.getZ(i)); C.push(col.r, col.g, col.b); SI.push(base + ID[bone], 0, 0, 0); SW.push(1, 0, 0, 0); }
    for (let i = 0; i < g.index.count; i++) I.push(g.index.array[i] + v0);
  };
  const figure = (base, L) => {
    const s = L.base, a = L.a, k = '#15191c', w = L.b;
    tube([[0, 0.86, 0, 0.12, 0.1, 'hip', 'hip', 0, s], [0, 0.95, 0, 0.172, 0.122, 'hip', 'hip', 0, s], [0, 1.03, 0, 0.16, 0.112, 'hip', 'spine', 0.4, s], [0, 1.035, 0, 0.166, 0.118, 'hip', 'spine', 0.5, k], [0, 1.075, 0, 0.166, 0.118, 'hip', 'spine', 0.6, k], [0, 1.08, 0, 0.16, 0.112, 'spine', 'spine', 0, s],
      [0, 1.2, 0, 0.178, 0.12, 'spine', 'chest', 0.6, s], [0, 1.205, 0, 0.18, 0.122, 'spine', 'chest', 0.6, a], [0, 1.27, 0, 0.19, 0.126, 'chest', 'chest', 0, a], [0, 1.275, 0, 0.19, 0.126, 'chest', 'chest', 0, s], [0, 1.4, 0, 0.196, 0.118, 'chest', 'chest', 0, s], [0, 1.46, 0, 0.15, 0.092, 'chest', 'chest', 0, s], [0, 1.5, 0, 0.068, 0.066, 'chest', 'chest', 0, s], [0, 1.56, 0, 0.06, 0.06, 'head', 'head', 0, k]], base, 14);
    for (const [m, q] of [['L', 1], ['R', -1]]) {
      tube([[q * 0.155, 1.455, 0, 0.03, 0.05, 'chest', 'ua' + m, 0.4, w], [q * 0.2, 1.44, 0, 0.066, 0.068, 'chest', 'ua' + m, 0.7, w], [q * 0.225, 1.37, 0, 0.062, 0.066, 'ua' + m, 'ua' + m, 0, w], [q * 0.226, 1.365, 0, 0.062, 0.066, 'ua' + m, 'ua' + m, 0, s], [q * 0.258, 1.2, 0, 0.052, 0.056, 'ua' + m, 'fa' + m, 0.15, s], [q * 0.27, 1.15, 0, 0.05, 0.054, 'ua' + m, 'fa' + m, 0.5, s], [q * 0.28, 1.1, 0, 0.05, 0.054, 'ua' + m, 'fa' + m, 0.85, s], [q * 0.31, 0.95, 0.01, 0.038, 0.042, 'fa' + m, 'fa' + m, 0, s], [q * 0.311, 0.945, 0.01, 0.046, 0.05, 'fa' + m, 'ha' + m, 0.3, k], [q * 0.322, 0.885, 0.02, 0.036, 0.054, 'ha' + m, 'ha' + m, 0, k], [q * 0.332, 0.81, 0.03, 0.03, 0.05, 'ha' + m, 'ha' + m, 0, k], [q * 0.334, 0.79, 0.03, 0.012, 0.03, 'ha' + m, 'ha' + m, 0, k]], base);
      tube([[q * 0.085, 0.98, 0, 0.08, 0.1, 'hip', 'th' + m, 0.4, s], [q * 0.095, 0.86, 0, 0.088, 0.1, 'hip', 'th' + m, 0.8, s], [q * 0.1, 0.62, 0.005, 0.072, 0.08, 'th' + m, 'sh' + m, 0.1, s], [q * 0.105, 0.56, 0.012, 0.068, 0.078, 'th' + m, 'sh' + m, 0.3, a], [q * 0.105, 0.5, 0.014, 0.068, 0.08, 'th' + m, 'sh' + m, 0.55, a], [q * 0.106, 0.45, 0.008, 0.066, 0.076, 'th' + m, 'sh' + m, 0.85, s], [q * 0.108, 0.32, -0.008, 0.062, 0.072, 'sh' + m, 'sh' + m, 0, s], [q * 0.11, 0.16, 0, 0.052, 0.06, 'sh' + m, 'sh' + m, 0, s], [q * 0.11, 0.155, 0, 0.05, 0.062, 'sh' + m, 'ft' + m, 0.5, k], [q * 0.11, 0.07, 0.015, 0.05, 0.08, 'ft' + m, 'ft' + m, 0, k]], base);
      const f = new THREE.SphereGeometry(1, 10, 6); f.scale(0.054, 0.05, 0.135); f.translate(q * 0.112, 0.05, 0.045); for (let i = 0; i < f.attributes.position.count; i++) f.attributes.position.setY(i, Math.max(0.004, f.attributes.position.getY(i))); geo(f, 'ft' + m, base, k);
    }
    geo(new THREE.SphereGeometry(0.142, 20, 14).scale(0.92, 1, 1.08).translate(0, 1.665, 0.01), 'head', base, a);
    geo(new THREE.SphereGeometry(0.146, 16, 6, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.38, Math.PI * 0.2).scale(0.92, 1, 1.09).translate(0, 1.665, 0.01), 'head', base, '#0c1013');
    geo(new THREE.CylinderGeometry(0.12, 0.128, 0.05, 18, 1).scale(0.92, 1, 1.05).translate(0, 1.555, 0.008), 'head', base, k);
  };
  const poses = {
    ready: { hip: [0, -0.1, 0], spineX: 0.25, thL: [-0.55, 0, 0.12], shL: [0.75, 0, 0], thR: [-0.35, 0, -0.14], shR: [0.75, 0, 0], ftL: [-0.2, 0, 0], ftR: [-0.4, 0, 0], uaL: [-0.6, 0, 0.1], faL: [-0.9, 0, 0], uaR: [-0.6, 0, -0.1], faR: [-0.9, 0, 0], head: [-0.15, 0, 0] },
    kneel: { hip: [0, -0.46, 0], spineX: 0.3, thL: [-1.62, 0, 0.12], shL: [1.62, 0, 0], ftL: [0, 0, 0], thR: [0.05, 0, -0.1], shR: [1.5, 0, 0], ftR: [0.6, 0, 0], uaL: [-1.15, 0, -0.15], faL: [-0.55, 0, 0], uaR: [-0.9, 0, 0.15], faR: [-0.9, 0, 0], head: [-0.1, 0, 0] },
    hold: { hip: [0, 0, 0], spineX: 0, thL: [-0.1, 0, 0.12], shL: [0.05, 0, 0], ftL: [0, 0, 0], thR: [0.1, 0, -0.12], shR: [0.05, 0, 0], ftR: [0, 0, 0], uaL: [-1.2, 0, -0.1], faL: [-0.7, 0, 0], uaR: [-0.4, 0, 0], faR: [-1.5, 0, 0.3], head: [0.1, 0, 0] },
    cheer: { hip: [0, 0, 0], spineX: -0.1, thL: [-0.2, 0, 0.16], shL: [0.1, 0, 0], ftL: [0, 0, 0], thR: [0.15, 0, -0.16], shR: [0.1, 0, 0], ftR: [0, 0, 0], uaL: [-2.7, 0, 0.3], faL: [-0.5, 0, 0], uaR: [-0.2, 0, -0.2], faR: [-1.2, 0, 0], head: [-0.2, 0, 0] },
  };
  const men = [['kneel', 1.36, 1.42, -Math.PI / 2], ['ready', 1.75, 0.85, -Math.PI / 2], ['kneel', 1.36, -1.28, -Math.PI / 2], ['hold', 0, 3.1, Math.PI], ['cheer', 2.5, -0.2, -1.9], ['ready', 1.9, -2.2, -1.2], ['hold', 3, 2, -1.8], ['kneel', -1.36, 1.42, Math.PI / 2], ['kneel', -1.36, -1.28, Math.PI / 2]];
  const L = studio.LIVERIES[0], bones = [], root = new THREE.Group();
  men.forEach((m, j) => {
    figure(j * 16, L);
    B.forEach((b) => { const o = new THREE.Bone(), q = b[1] < 0 ? null : B[b[1]]; o.position.set(b[2] - (q ? q[2] : 0), b[3] - (q ? q[3] : 0), b[4] - (q ? q[4] : 0)); bones.push(o); (q ? bones[j * 16 + b[1]] : root).add(o); });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(I);
  g.computeVertexNormals();
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  root.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(bones); mesh.add(root); mesh.bind(sk, new THREE.Matrix4());
  const pose = () => men.forEach(([k, x, z, y], j) => {
    const p = poses[k], b = (n) => bones[j * 16 + ID[n]];
    b('hip').position.set(x, 0.98 + p.hip[1], z); b('hip').rotation.set(0, y, 0); b('spine').rotation.x = p.spineX; b('chest').rotation.x = p.spineX;
    for (const n of ['thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'uaR', 'faR', 'head']) b(n).rotation.set(...p[n]);
  });
  pose(); studio.scene.add(mesh);
  const t0 = performance.now(); for (let i = 0; i < 300; i++) { pose(); mesh.updateMatrixWorld(true); sk.update(); } const ms = (performance.now() - t0) / 300;
  return `${men.length} people, ${bones.length} bones, ${I.length / 3} triangles in one mesh, ${ms.toFixed(3)} ms to pose`;
};
export default { page: 'studio', size: [900, 500], run: async (p, shot) => {
  await p.evaluate(() => studio.garage([{ car: 'gt' }], { tod: 'midday' }));
  const a = await p.evaluate(() => studio.look([4.6, 2.0, -5.2], [0.3, 0.75, 0.3], 42));
  const r = await p.evaluate(proto);
  await p.evaluate(() => studio.look([4.6, 2.0, -5.2], [0.3, 0.75, 0.3], 42));
  const b = await p.evaluate(() => studio.look([4.6, 2.0, -5.2], [0.3, 0.75, 0.3], 42)); await shot('box');
  await p.evaluate((x) => console.log(x), `${r}; calls ${a.calls} to ${b.calls}, triangles ${a.tris} to ${b.tris}`);
  await p.evaluate(() => studio.look([4.4, 1.2, 2.9], [1.6, 0.85, 0.7], 36)); await shot('close');
} };
