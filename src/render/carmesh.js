// Procedural car bodies: lofted shells with cut wheel arches, cockpit, wheels.
// Mesh space: x left, y up from the ground, z forward, origin under the CG.
import { THREE, clamp, mix, merge, box, canvasTex } from './shared.js';
import { curve, spline, grid, mirrorX, tube, foil, shape2, at } from './car/geo.js';
import { LIVERIES, liveryTex, formulaTex } from './car/liveries.js';
import { wheelMesh } from './car/wheels.js';
import { formula } from './car/formula.js';
import { coupeCockpit, formulaCockpit, driverAndWheel } from './car/cockpit.js';
export { LIVERIES };

const COUPE = {
  gt: {
    z0: -2.28,
    z1: 2.42,
    axF: 1.42,
    axR: -1.28,
    rF: 0.345,
    rR: 0.355,
    sill: 0.13,
    W: [
      [-2.28, 0.86],
      [-2.0, 0.955],
      [-1.28, 1.0],
      [-0.75, 0.955],
      [-0.1, 0.925],
      [0.6, 0.93],
      [1.1, 0.965],
      [1.42, 0.99],
      [1.8, 0.97],
      [2.1, 0.9],
      [2.3, 0.77],
      [2.42, 0.58],
    ],
    H: [
      [-2.28, 0.9],
      [-1.9, 0.96],
      [-1.4, 0.955],
      [-0.8, 0.93],
      [0.2, 0.89],
      [0.72, 0.86],
      [1.2, 0.8],
      [1.7, 0.715],
      [2.1, 0.62],
      [2.3, 0.53],
      [2.42, 0.42],
    ],
    S: [
      [-2.28, 0.84],
      [-1.9, 0.91],
      [-1.28, 0.925],
      [-0.7, 0.86],
      [0, 0.8],
      [0.7, 0.79],
      [1.1, 0.815],
      [1.42, 0.82],
      [1.8, 0.745],
      [2.1, 0.64],
      [2.3, 0.53],
      [2.42, 0.41],
    ],
    cab: {
      z0: -1.72,
      z1: 0.7,
      base: [
        [-1.72, 0.42],
        [-1.4, 0.6],
        [-0.9, 0.735],
        [-0.3, 0.775],
        [0.2, 0.765],
        [0.5, 0.71],
        [0.7, 0.6],
      ],
      roof: [
        [-1.72, 0.962],
        [-1.35, 1.045],
        [-0.9, 1.135],
        [-0.45, 1.182],
        [-0.12, 1.178],
        [0.12, 1.12],
        [0.42, 1.0],
        [0.7, 0.868],
      ],
      in: 0.755,
      wsTop: 0.02,
      rgTop: -0.88,
      rgBot: -1.56,
      sideA: 0.36,
      sideB: -1.02,
    },
    eye: [0.36, 0.985, -0.34],
    dash: 0.42,
    wing: 'gt',
  },
  club: {
    z0: -2.2,
    z1: 2.1,
    axF: 1.27,
    axR: -1.31,
    rF: 0.318,
    rR: 0.325,
    sill: 0.17,
    W: [
      [-2.2, 0.72],
      [-2.0, 0.83],
      [-1.31, 0.905],
      [-0.75, 0.875],
      [0, 0.855],
      [0.7, 0.86],
      [1.27, 0.885],
      [1.6, 0.86],
      [1.88, 0.77],
      [2.03, 0.65],
      [2.1, 0.5],
    ],
    H: [
      [-2.2, 0.86],
      [-2.0, 0.93],
      [-1.55, 0.955],
      [-0.8, 0.955],
      [0.2, 0.93],
      [0.62, 0.9],
      [1.1, 0.845],
      [1.6, 0.75],
      [1.88, 0.665],
      [2.03, 0.58],
      [2.1, 0.49],
    ],
    S: [
      [-2.2, 0.78],
      [-2.0, 0.85],
      [-1.31, 0.885],
      [-0.7, 0.85],
      [0, 0.825],
      [0.7, 0.81],
      [1.27, 0.805],
      [1.6, 0.735],
      [1.88, 0.645],
      [2.03, 0.56],
      [2.1, 0.47],
    ],
    cab: {
      z0: -1.86,
      z1: 0.62,
      base: [
        [-1.86, 0.44],
        [-1.5, 0.6],
        [-1.0, 0.7],
        [-0.4, 0.735],
        [0.15, 0.725],
        [0.42, 0.68],
        [0.62, 0.57],
      ],
      roof: [
        [-1.86, 0.955],
        [-1.5, 1.05],
        [-1.0, 1.18],
        [-0.5, 1.262],
        [-0.14, 1.268],
        [0.08, 1.205],
        [0.35, 1.065],
        [0.62, 0.905],
      ],
      in: 0.765,
      wsTop: 0.0,
      rgTop: -0.98,
      rgBot: -1.7,
      sideA: 0.32,
      sideB: -1.16,
    },
    eye: [0.34, 1.055, -0.36],
    dash: 0.4,
    wing: 'duck',
  },
};
function carbon() {
  return canvasTex(
    64,
    64,
    (g) => {
      g.fillStyle = '#16181a';
      g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          g.fillStyle = (x + y) % 4 < 2 ? '#1e2124' : '#121416';
          g.fillRect(x * 8, y * 8, 8, 8);
        }
    },
    { repeat: true },
  );
}

export function buildCar(spec, opt = {}) {
  const L = LIVERIES.find((l) => l.id === opt.livery) || LIVERIES[0],
    open = !!spec.dims.open,
    hi = opt.level > 0,
    root = new THREE.Group(),
    body = new THREE.Group(),
    num = opt.number || '27';
  root.add(body);
  const P = (o) =>
    hi
      ? new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05, roughness: 0.42, metalness: 0.12, ...o })
      : new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.1, ...o });
  const map = open ? formulaTex(L, num) : liveryTex(L, spec.id, num),
    cb = carbon();
  cb.repeat.set(6, 6);
  const M = {
    paint: P({ map }),
    solid: P({ color: L.base }),
    acc: P({ color: L.a }),
    carbon: new THREE.MeshStandardMaterial({ map: cb, roughness: 0.38, metalness: 0.2 }),
    black: new THREE.MeshStandardMaterial({ color: '#0c0d0e', roughness: 0.75 }),
    liner: new THREE.MeshStandardMaterial({ color: '#111314', roughness: 0.95, side: THREE.BackSide }),
    inner: new THREE.MeshStandardMaterial({ color: '#17191b', roughness: 0.9, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({
      color: '#0a1013',
      roughness: 0.03,
      metalness: 0.5,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
    tyre: new THREE.MeshStandardMaterial({ color: '#191a1b', roughness: 0.88 }),
    band: new THREE.MeshStandardMaterial({ color: '#f2c417', roughness: 0.7 }),
    rim: new THREE.MeshStandardMaterial({ color: spec.id === 'club' ? '#c7ccd0' : '#3a3f44', metalness: 0.85, roughness: 0.32 }),
    rimIn: new THREE.MeshStandardMaterial({ color: '#1b1d1f', metalness: 0.5, roughness: 0.6, side: THREE.DoubleSide }),
    nut: new THREE.MeshStandardMaterial({ color: '#c12a1d', metalness: 0.6, roughness: 0.35 }),
    cal: new THREE.MeshStandardMaterial({ color: L.a, roughness: 0.5 }),
    head: new THREE.MeshStandardMaterial({
      color: '#cfd8dd',
      roughness: 0.08,
      metalness: 0.3,
      emissive: '#eef4ff',
      emissiveIntensity: 0.25,
    }),
    tail: new THREE.MeshStandardMaterial({ color: '#5c0d0a', roughness: 0.2, emissive: '#ff1a0c', emissiveIntensity: 0.35 }),
    rainL: new THREE.MeshStandardMaterial({ color: '#3a0a08', emissive: '#ff2010', emissiveIntensity: 0 }),
    grip: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.85 }),
    glove: new THREE.MeshStandardMaterial({ color: L.base === '#e9e7de' ? '#1d2a33' : '#d9d6cc', roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: '#8d9396', metalness: 0.9, roughness: 0.35 }),
    helmet: P({ color: L.b }),
    visor: new THREE.MeshStandardMaterial({ color: '#0b0d0f', roughness: 0.05, metalness: 0.6 }),
  };
  const soft = []; // meshes that deform in a crash
  const add = (g, m, o = {}) => {
    const k = new THREE.Mesh(g, m);
    k.castShadow = o.cast !== false;
    k.receiveShadow = true;
    (o.to || body).add(k);
    if (o.soft !== false) soft.push(k);
    return k;
  };
  const out = { root, body, M, soft, livery: L, spec, parts: {}, ext: [], int: [], wheels: [] };
  const interior = new THREE.Group();
  body.add(interior);

  if (!open) {
    const D = COUPE[spec.id],
      Wf = curve(D.W),
      Hf = curve(D.H),
      Sf = curve(D.S),
      rows = [],
      zs = [];
    for (let z = D.z0; z <= D.z1 + 1e-6; z += 0.045) zs.push(Math.min(z, D.z1));
    for (const [ax, r] of [
      [D.axF, D.rF],
      [D.axR, D.rR],
    ])
      for (const q of [-1, -0.97, -0.9, 0.9, 0.97, 1]) zs.push(ax + q * (r + 0.05));
    zs.push(D.z1);
    zs.sort((a, b) => a - b);
    const Z = zs.filter((z, i) => !i || z - zs[i - 1] > 0.008);
    const arch = (z) => {
      let y =
          D.sill + 0.05 * Math.pow(clamp((z - D.z1 + 0.5) / 0.5, 0, 1), 2) + 0.17 * Math.pow(clamp((D.z0 + 0.42 - z) / 0.42, 0, 1), 1.6),
        wheel = false;
      for (const [ax, r] of [
        [D.axF, D.rF],
        [D.axR, D.rR],
      ]) {
        const R = r + 0.05,
          d = z - ax;
        if (Math.abs(d) < R) {
          y = Math.max(y, r + Math.sqrt(R * R - d * d));
          wheel = true;
        }
      }
      return y;
    };
    const NC = 26,
      sect = (z) => {
        const w = Wf(z),
          h = Hf(z),
          s = Sf(z),
          a = arch(z),
          top = Math.max(s, a + 0.045),
          m = Math.min(top - 0.12, a + (top - a) * 0.55);
        return spline(
          [
            [0, h],
            [w * 0.3, h - 0.004],
            [w * 0.58, mix(h, top, 0.45) - 0.012],
            [w * 0.8, top - 0.004],
            [w * 0.925, top - 0.028],
            [w * 0.985, Math.max(top - 0.105, a + 0.02)],
            [w, Math.max(m, a + 0.012)],
            [w * 0.992, a + 0.008],
            [w * 0.955, a],
            [w * 0.9, a + 0.004],
          ],
          NC,
        );
      };
    for (const z of Z) rows.push(sect(z).map(([x, y]) => [x, y, z]));
    const arcs = rows.map((q) => {
      let a = 0;
      return q.map((p, k) => (k ? (a += Math.hypot(p[0] - q[k - 1][0], p[1] - q[k - 1][1])) : 0));
    });
    const uvS = (r, c, sd) => {
      const v = Math.min(0.5, (arcs[r][c] / 1.72) * 0.5);
      return [(Z[r] - D.z0) / (D.z1 - D.z0), sd > 0 ? 1 - v : v];
    };
    const cbf = curve(D.cab.base),
      open0 = (r, c) => {
        const z = (Z[r] + Z[Math.min(r + 1, Z.length - 1)]) / 2;
        return z > D.cab.z0 + 0.35 && z < D.cab.z1 - 0.18 && rows[r][c + 1][0] < cbf(z) - 0.015 ? null : 'a';
      }; // the cabin is open inside
    const left = grid(rows, (r, c) => uvS(r, c, 1), open0).a,
      right = grid(
        rows.map((r) => r.map(([x, y, z]) => [-x, y, z])),
        (r, c) => uvS(r, c, -1),
        open0,
        true,
      ).a;
    add(merge([left, right]), M.paint);
    add(merge([left.clone(), right.clone()]), M.liner, { cast: false });
    // front and rear closures
    const cap = (row, z, nz) => {
      const pts = row.map(([x, y]) => [x, y]),
        yb = pts[pts.length - 1][1],
        P2 = [],
        I = [],
        n = pts.length;
      for (const s of [1, -1]) for (const [x, y] of pts) P2.push(s * x, y, z, 0, 0, 0);
      const pos = [];
      for (const s of [1, -1]) for (const [x, y] of pts) pos.push(s * x, y, z);
      const c = pos.length / 3;
      pos.push(0, yb, z);
      for (let k = 0; k < n - 1; k++) {
        if (nz > 0) {
          I.push(c, k + 1, k);
          I.push(c, n + k, n + k + 1);
        } else {
          I.push(c, k, k + 1);
          I.push(c, n + k + 1, n + k);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const uv = new Float32Array((pos.length / 3) * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    };
    add(cap(rows[rows.length - 1], D.z1, 1), M.solid);
    add(cap(rows[0], D.z0, -1), M.solid);
    // surface-following patches for lamps, vents and grilles
    const patch = (z0, z1, u0, u1, off, taper = 0) => {
      const R = [];
      const n = 10;
      for (let i = 0; i <= n; i++) {
        const z = mix(z0, z1, i / n),
          s = sect(z),
          q = [];
        for (let k = 0; k <= 6; k++) {
          const u = mix(u0 + (taper * i) / n, u1, k / 6) * NC,
            a = Math.min(NC - 1, Math.floor(u)),
            f = u - a;
          q.push([mix(s[a][0], s[a + 1][0], f), mix(s[a][1], s[a + 1][1], f), z]);
        }
        R.push(q);
      }
      const g = grid(R, () => [0, 0]).a,
        N = g.attributes.normal,
        Q = g.attributes.position;
      for (let k = 0; k < Q.count; k++) Q.setXYZ(k, Q.getX(k) + N.getX(k) * off, Q.getY(k) + N.getY(k) * off, Q.getZ(k) + N.getZ(k) * off);
      return merge([g, mirrorX(g)]);
    };
    const f0 = D.z1,
      gt = spec.id === 'gt';
    add(patch(f0 - 0.5, f0 - 0.16, 0.3, 0.45, 0.004, 0.05), M.head, { cast: false });
    add(patch(f0 - 0.53, f0 - 0.13, 0.285, 0.47, 0.002, 0.05), M.black, { cast: false });
    if (gt) {
      add(patch(1.05, 1.52, 0.07, 0.17, 0.004), M.carbon, { cast: false });
      add(patch(1.22, 1.62, 0.36, 0.44, 0.005), M.carbon, { cast: false });
      add(patch(-1.55, -1.05, 0.36, 0.44, 0.005), M.carbon, { cast: false });
    }
    // nose: grille, splitter, canards
    const wn = Wf(f0 - 0.02),
      gy = gt ? 0.29 : 0.34;
    add(at(box(wn * 1.5, gt ? 0.17 : 0.15, 0.05), 0, gy, f0 + 0.002), M.black);
    for (let k = 0; k < 3; k++) add(at(box(wn * 1.46, 0.012, 0.05), 0, gy - 0.05 + k * 0.05, f0 + 0.006), M.metal, { cast: false });
    for (const s of [1, -1]) add(at(box(0.16, 0.13, 0.05), s * wn * 1.0, gy + 0.005, f0 - 0.085, 0, s * 0.62), M.black);
    const sill = [],
      edge = [];
    for (let k = 0; k <= 12; k++) {
      const z = mix(D.axF + D.rF + 0.07, f0 + 0.05, k / 12);
      edge.push([Math.max(0.12, Wf(Math.min(z, f0)) * (z > f0 ? 0.94 : 1) + (gt ? 0.03 : 0.004)), z]);
    }
    const poly = [
      ...edge.map(([x, z]) => [x, z]),
      ...edge
        .slice()
        .reverse()
        .map(([x, z]) => [-x, z]),
    ];
    const fw = new THREE.Group();
    body.add(fw);
    out.parts.frontWing = fw;
    add(at(shape2(poly, gt ? 0.018 : 0.05, 'xz'), 0, gt ? 0.1 : 0.21, 0), gt ? M.carbon : M.black, { to: fw });
    if (gt) {
      for (const s of [1, -1])
        for (const [y, z] of [
          [0.33, 1.93],
          [0.45, 1.9],
        ])
          add(at(box(0.09, 0.008, 0.26), s * (Wf(z) + 0.032), y, z, -0.24, 0, s * 0.12), M.carbon, { to: fw });
      for (const s of [1, -1]) add(at(box(0.02, 0.1, 0.34), s * (Wf(2.05) + 0.02), 0.145, 2.02), M.carbon, { to: fw });
    }
    // sills, floor, arch liners
    for (const s of [1, -1]) {
      add(
        at(box(0.1, 0.09, D.axF - D.axR - D.rF - D.rR - 0.14), s * (Wf(0) - 0.03), D.sill + 0.005, (D.axF + D.axR) / 2 + (D.rR - D.rF) / 2),
        gt ? M.carbon : M.solid,
      );
    }
    add(at(box(1.62, 0.02, D.z1 - D.z0 - 0.25), 0, D.sill - 0.02, (D.z1 + D.z0) / 2), M.black, { cast: true });
    for (const [ax, r, tw] of [
      [D.axF, D.rF, spec.trackF],
      [D.axR, D.rR, spec.trackR],
    ])
      for (const s of [1, -1]) {
        const g = new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.42, 20, 1, true, 0, Math.PI);
        g.rotateZ(Math.PI / 2);
        at(g, s * (tw / 2 - 0.1), r, ax);
        add(g, M.liner, { cast: false });
        add(at(new THREE.CircleGeometry(r * 0.94, 20), s * (tw / 2 - 0.3), r, ax, 0, (s * Math.PI) / 2), M.black, { cast: false });
      }
    // cabin
    const C = D.cab,
      bf = curve(C.base),
      rf = curve(C.roof),
      cz = [],
      NG = 14;
    for (let z = C.z0; z < C.z1; z += 0.05) cz.push(z);
    cz.push(C.z1);
    const skin = (z, x) => {
      const q = sect(z);
      for (let k = 1; k < q.length; k++)
        if (q[k][0] >= x) return mix(q[k - 1][1], q[k][1], (x - q[k - 1][0]) / Math.max(1e-4, q[k][0] - q[k - 1][0]));
      return Hf(z);
    };
    const crow = cz.map((z) => {
      const b = bf(z),
        y0 = skin(z, b) - 0.022,
        yr = Math.max(rf(z), y0 + 0.01),
        w = b * mix(0.96, C.in, clamp((yr - y0) / 0.24, 0, 1));
      return spline(
        [
          [0, yr],
          [w * 0.55, yr - 0.006],
          [w * 0.88, yr - 0.022],
          [w, yr - 0.05 * clamp((yr - y0) / 0.2, 0.1, 1)],
          [mix(w, b, 0.5), mix(yr, y0, 0.52)],
          [b, y0],
        ],
        NG,
      ).map(([x, y], k) => {
        if (k <= 7) return [x, y, z];
        const f = (k - 7) / (NG - 7),
          front = clamp((z + 0.35) / 0.5, 0, 1) * clamp((C.z1 - z) / 0.42, 0, 1),
          rear = clamp((-0.6 - z) / 0.5, 0, 1) * clamp((z - C.z0) / 0.4, 0, 1),
          dz = f * (0.3 * front - 0.16 * rear),
          z2 = z + dz;
        return [mix(x, bf(z2), f * f), k === NG ? skin(z2, bf(z2)) - 0.022 : y, z2];
      });
    });
    const kind = (r, c) => {
      const z = (cz[r] + cz[Math.min(r + 1, cz.length - 1)]) / 2,
        top = c < 7,
        u = c / NG;
      if (top) return z > C.wsTop && z < C.z1 - 0.03 && c < 7 ? 'glass' : z < C.rgTop && z > C.rgBot && c < 6 ? 'glass' : 'paint';
      const lean = (z - 0) * 0;
      if (c >= 8 && c < NG - 1 && z < C.sideA - 0.2 && z > C.sideB + 0.1 && Math.abs(z + (gt ? 0.62 : 0.66)) > 0.035) return 'glass';
      return 'paint';
    };
    const cl = grid(crow, () => [0.5, 0.86], kind),
      cr = grid(
        crow.map((r) => r.map(([x, y, z]) => [-x, y, z])),
        () => [0.5, 0.14],
        kind,
        true,
      );
    add(merge([cl.paint, cr.paint]), M.solid);
    out.ext.push(add(merge([cl.glass, cr.glass]), M.glass, { cast: true }));
    add(merge([cl.paint.clone(), cr.paint.clone()]), M.liner, { cast: false });
    add(at(box(0.5, 0.004, 0.62), 0, rf(-0.4) + 0.001, -0.42, 0.0), M.acc, { cast: false });
    // mirrors
    for (const s of [1, -1]) {
      add(at(new THREE.SphereGeometry(0.1, 14, 10).scale(1.0, 0.62, 0.62), s * (bf(0.4) + 0.27), 0.97 + (gt ? 0 : 0.03), 0.42), M.acc);
      add(tube([s * (bf(0.4) + 0.02), 0.9, 0.4], [s * (bf(0.4) + 0.22), 0.965, 0.42], 0.013), M.black);
      const mg = add(
        at(new THREE.CircleGeometry(0.075, 18).scale(1.05, 0.62, 1), s * (bf(0.4) + 0.27), 0.97 + (gt ? 0 : 0.03), 0.352, 0, Math.PI),
        M.metal,
        { cast: false },
      );
    }
    // tail
    const zr = D.z0;
    add(at(box(Wf(zr) * 1.72, 0.2, 0.02), 0, Hf(zr) - 0.17, zr - 0.004), M.black);
    for (const s of [1, -1]) {
      add(at(box(Wf(zr) * 0.62, 0.035, 0.02), s * Wf(zr) * 0.52, Hf(zr) - 0.12, zr - 0.014), M.tail, { cast: false });
      add(at(box(Wf(zr) * 0.62, 0.012, 0.02), s * Wf(zr) * 0.52, Hf(zr) - 0.19, zr - 0.014), M.tail, { cast: false });
    }
    add(at(box(Wf(zr) * 1.66, gt ? 0.24 : 0.16, 0.02), 0, gt ? 0.415 : 0.36, zr - 0.004), gt ? M.carbon : M.black);
    add(at(box(Wf(zr) * 1.5, 0.014, 0.03), 0, gt ? 0.545 : 0.45, zr - 0.006), M.acc, { cast: false });
    const rl = add(at(box(0.09, 0.12, 0.03), 0, 0.42, zr - 0.02), M.rainL, { cast: false });
    add(at(box(1.35, 0.02, 0.62), 0, 0.26, zr + 0.24, 0.32), M.carbon);
    for (let k = -2; k <= 2; k++) add(at(box(0.012, 0.19, 0.56), k * 0.26, 0.22, zr + 0.16, 0.16), M.carbon);
    for (const s of [1, -1]) {
      const ex = new THREE.CylinderGeometry(0.05, 0.05, 0.14, 14, 1, true);
      ex.rotateX(Math.PI / 2);
      add(at(ex, s * (gt ? 0.24 : 0.42), gt ? 0.44 : 0.3, zr - 0.02), M.rimIn, { cast: false });
    }
    out.exhaust = [
      [0.24, gt ? 0.44 : 0.3, zr - 0.08],
      [-0.24, gt ? 0.44 : 0.3, zr - 0.08],
    ];
    const rw = new THREE.Group();
    body.add(rw);
    out.parts.rearWing = rw;
    if (D.wing === 'gt') {
      add(foil(1.84, 0.36, 0.04, -0.16, 0, 1.235, -2.16, 0.1), M.carbon, { to: rw });
      add(foil(1.84, 0.1, 0.018, -0.75, 0, 1.268, -2.36, 0.08), M.acc, { to: rw });
      for (const s of [1, -1]) {
        add(
          at(
            shape2(
              [
                [-2.44, 1.1],
                [-1.95, 1.1],
                [-1.93, 1.24],
                [-2.0, 1.33],
                [-2.44, 1.36],
              ].map(([a, b]) => [a, b]),
              0.012,
              'yz',
            ),
            s * 0.925,
            0,
            0,
          ),
          M.acc,
          { to: rw },
        );
        add(
          at(
            shape2(
              [
                [-1.92, 0.93],
                [-1.78, 0.93],
                [-2.02, 1.3],
                [-2.14, 1.31],
                [-2.16, 1.25],
                [-2.08, 1.25],
              ],
              0.014,
              'yz',
            ),
            s * 0.42,
            0,
            0,
          ),
          M.black,
          { to: rw },
        );
      }
    } else {
      add(foil(1.4, 0.34, 0.05, -0.3, 0, Hf(-2.05) + 0.045, -2.06, 0.02), M.acc, { to: rw });
      add(at(box(1.36, 0.08, 0.16), 0, Hf(-2.05) - 0.01, -2.08, -0.15), M.acc, { to: rw });
    }
    coupeCockpit({ out, M, D, Hf, rf, gt, spec, interior });
  } else {
    formula(out, add, M, spec, interior, L);
    formulaCockpit({ out, M, spec, interior });
  }

  driverAndWheel({ out, M, body, interior, open, level: opt.level || 0 });
  // wheels
  for (let i = 0; i < 4; i++) {
    const fr = i < 2,
      w = wheelMesh(fr ? spec.wheel.rF : spec.wheel.rR, fr ? spec.wheel.wF : spec.wheel.wR, spec, i, M);
    root.add(w);
    out.wheels.push(w);
  }
  // soft contact shadow
  {
    const tx = canvasTex(
      128,
      256,
      (g) => {
        g.clearRect(0, 0, 128, 256);
        g.fillStyle = 'rgba(0,0,0,.085)';
        for (let k = 0; k < 26; k++) {
          const q = 4 + k * 1.75,
            r = 34 - k * 0.7;
          g.beginPath();
          g.moveTo(q + r, q);
          g.arcTo(128 - q, q, 128 - q, 256 - q, r);
          g.arcTo(128 - q, 256 - q, q, 256 - q, r);
          g.arcTo(q, 256 - q, q, q, r);
          g.arcTo(q, q, 128 - q, q, r);
          g.fill();
        }
      },
      { aniso: 1 },
    );
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.dims.wid * 1.55, spec.dims.len * 1.22).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: tx,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        toneMapped: false,
      }),
    );
    m.renderOrder = 1;
    out.blob = m;
  }
  // keep pristine positions for repair
  for (const m of soft) {
    m.userData.p0 = m.geometry.attributes.position.array.slice();
    m.userData.n0 = m.geometry.attributes.normal.array.slice();
  }
  out.interior = interior;
  out.dispose = () => {
    root.traverse((o) => {
      o.geometry?.dispose();
    });
    map.dispose();
    cb.dispose();
    out.dash.tx.dispose();
    for (const k in M) M[k].dispose();
  };
  return out;
}

// push body vertices with the crushed hull points
export function deformCar(car, model) {
  const H = car.hull
    .filter((h) => h.zone !== 'floor')
    .map((h) => [h.o[0], h.o[1] + car.spec.h, h.o[2], h.p[0] - h.o[0], h.p[1] - h.o[1], h.p[2] - h.o[2]])
    .filter((h) => Math.abs(h[3]) + Math.abs(h[4]) + Math.abs(h[5]) > 0.004);
  for (const m of model.soft) {
    const P = m.geometry.attributes.position,
      p0 = m.userData.p0,
      A = P.array;
    if (!H.length) {
      if (m.userData.bent) {
        A.set(p0);
        m.geometry.attributes.normal.array.set(m.userData.n0);
        P.needsUpdate = m.geometry.attributes.normal.needsUpdate = true;
        m.userData.bent = false;
      }
      continue;
    }
    let any = false;
    for (let i = 0; i < A.length; i += 3) {
      const x = p0[i],
        y = p0[i + 1],
        z = p0[i + 2];
      let w = 0,
        dx = 0,
        dy = 0,
        dz = 0;
      for (const h of H) {
        const a = x - h[0],
          b = (y - h[1]) * 0.8,
          c = z - h[2],
          d2 = a * a + b * b + c * c;
        if (d2 > 0.7) continue;
        const g = Math.exp(-d2 / 0.115);
        w += g;
        dx += g * h[3];
        dy += g * h[4];
        dz += g * h[5];
      }
      if (w > 0.01) {
        const k = 1 / Math.max(1, w);
        dx *= k;
        dy *= k;
        dz *= k;
        const amt = Math.hypot(dx, dy, dz),
          n1 = Math.sin(x * 23.1 + z * 17.3) * Math.sin(y * 29.7 + z * 11.9),
          n2 = Math.sin(x * 41.7 - y * 37.1 + z * 9.1);
        A[i] = x + dx + n1 * amt * 0.22;
        A[i + 1] = y + dy + n2 * amt * 0.24;
        A[i + 2] = z + dz + n1 * amt * 0.16;
        any = true;
      } else {
        A[i] = x;
        A[i + 1] = y;
        A[i + 2] = z;
      }
    }
    if (any || m.userData.bent) {
      P.needsUpdate = true;
      m.geometry.computeVertexNormals();
      m.userData.bent = any;
    }
  }
}
