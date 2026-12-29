// Bodywork of the open-wheel car.
import { THREE, mix, merge, box } from '../shared.js';
import { curve, spline, grid, tube, foil, shape2, at } from './geo.js';

export function formula(out, add, M, spec, interior, L) {
  const ring = (cx, cy, a, b, n, k = 22, half = false) => {
    const p = [];
    for (let i = 0; i <= k; i++) {
      const t = -Math.PI / 2 + ((half ? Math.PI : Math.PI * 2) * i) / k,
        c = Math.cos(t),
        s = Math.sin(t);
      p.push([cx + Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * a, cy + Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * b]);
    }
    return p;
  };
  const loft = (zs, f, uv, pick) =>
      grid(
        zs.map((z) => f(z).map(([x, y]) => [x, y, z])),
        uv,
        pick,
        true,
      ),
    rng = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
  const KU = (z) => (z + 1.95) / 4.3;
  // survival cell and nose
  const A = curve([
      [2.35, 0.055],
      [2.2, 0.085],
      [1.66, 0.135],
      [1.1, 0.2],
      [0.55, 0.27],
      [0.2, 0.315],
      [-0.5, 0.33],
      [-0.8, 0.3],
    ]),
    B = curve([
      [2.35, 0.035],
      [2.2, 0.055],
      [1.66, 0.105],
      [1.1, 0.15],
      [0.55, 0.195],
      [0.2, 0.215],
      [-0.5, 0.225],
      [-0.8, 0.22],
    ]),
    Yc = curve([
      [2.35, 0.245],
      [2.2, 0.265],
      [1.66, 0.36],
      [1.1, 0.415],
      [0.55, 0.43],
      [0.2, 0.425],
      [-0.5, 0.42],
      [-0.8, 0.4],
    ]);
  const zs = rng(-0.8, 2.35, 64),
    K = 28,
    hole = (r, c) => {
      const z = (zs[r] + zs[Math.min(r + 1, 64)]) / 2,
        m = (c + 0.5) / K;
      return z > -0.47 && z < 0.34 && Math.abs(m - 0.5) < 0.125 * Math.min(1, 0.55 + (0.34 - z) * 1.2) ? null : 'a';
    };
  const cell = loft(
    zs,
    (z) => ring(0, Yc(z), A(z), B(z), 2.7, K),
    (r, c) => {
      const m = c / K;
      return [KU(zs[r]), m < 0.5 ? 1 - Math.abs(0.5 - m) : Math.abs(m - 0.5)];
    },
    hole,
  ).a;
  add(cell, M.paint);
  const lin = cell.clone();
  const lm = new THREE.Mesh(lin, M.liner);
  lm.castShadow = false;
  interior.add(lm);
  add(at(new THREE.SphereGeometry(1, 16, 10).scale(0.055, 0.035, 0.05), 0, 0.245, 2.35), M.acc);
  // cockpit rim
  {
    const p = [];
    for (let k = 0; k <= 30; k++) {
      const a = (k / 30) * Math.PI * 2,
        z = -0.065 + Math.cos(a) * 0.41,
        x = Math.sin(a) * 0.235 * (z > 0.1 ? 0.88 : 1);
      p.push(new THREE.Vector3(x, Yc(z) + B(z) * 0.93, z));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), 60, 0.02, 8, true), M.black);
  }
  // airbox and engine cover
  const et = curve([
      [-0.48, 0.905],
      [-0.62, 0.93],
      [-0.9, 0.86],
      [-1.3, 0.66],
      [-1.7, 0.5],
      [-1.9, 0.44],
    ]),
    ew = curve([
      [-0.48, 0.31],
      [-0.8, 0.3],
      [-1.2, 0.22],
      [-1.6, 0.135],
      [-1.9, 0.09],
    ]),
    tw = curve([
      [-0.48, 0.105],
      [-0.9, 0.075],
      [-1.4, 0.05],
      [-1.9, 0.045],
    ]),
    ez = rng(-1.9, -0.48, 34);
  const cov = loft(
    ez,
    (z) => {
      const h = et(z),
        w = ew(z),
        t = tw(z),
        y0 = 0.3;
      const half = spline(
        [
          [w, y0],
          [w * 1.0, y0 + 0.12],
          [mix(w, t, 0.55), mix(y0, h, 0.55)],
          [t * 1.05, h - 0.09],
          [t * 0.8, h - 0.02],
          [0, h],
        ],
        14,
      );
      return [
        ...half,
        ...half
          .slice(0, -1)
          .reverse()
          .map(([x, y]) => [-x, y]),
      ];
    },
    (r, c) => [KU(ez[r]), c <= 14 ? 0.62 + (c / 14) * 0.34 : 0.38 - ((28 - c) / 14) * 0.34 + 0.0],
  ).a;
  add(cov, M.paint);
  add(at(new THREE.CircleGeometry(1, 20).scale(0.088, 0.095, 1), 0, 0.815, -0.474), M.black, { cast: false });
  add(at(new THREE.TorusGeometry(1, 0.1, 6, 24).scale(0.092, 0.099, 0.14), 0, 0.815, -0.474), M.acc);
  add(at(box(0.4, 0.17, 0.1), 0, 0.655, -0.47), M.black); // headrest
  // sidepods
  for (const s of [1, -1]) {
    const sz = rng(-1.55, 0.42, 26),
      sx = curve([
        [-1.55, 0.18],
        [-1.1, 0.3],
        [-0.6, 0.45],
        [-0.1, 0.515],
        [0.42, 0.53],
      ]),
      sw = curve([
        [-1.55, 0.09],
        [-1.1, 0.15],
        [-0.6, 0.215],
        [-0.1, 0.235],
        [0.42, 0.22],
      ]),
      sh = curve([
        [-1.55, 0.09],
        [-1.1, 0.14],
        [-0.6, 0.195],
        [-0.1, 0.225],
        [0.42, 0.205],
      ]);
    const g = grid(
      sz.map((z) => ring(0, 0.075 + sh(z), sw(z), sh(z), 3.4, 24).map(([x, y]) => [s * (sx(z) + x), y, z])),
      (r, c) => {
        const m = c / 24;
        return [KU(sz[r]), s > 0 ? 0.8 - Math.abs(m - 0.5) * 0.36 : 0.2 + Math.abs(m - 0.5) * 0.36];
      },
      null,
      s > 0,
    ).a;
    add(g, M.paint);
    add(at(new THREE.PlaneGeometry(0.36, 0.33), s * 0.53, 0.285, 0.424), M.black, { cast: false });
    add(at(box(0.36, 0.03, 0.06), s * 0.53, 0.485, 0.41), M.acc);
    add(tube([s * 0.4, 0.44, -0.78], [s * 0.3, 0.57, -1.02], 0.045, 12), M.black);
  }
  // floor and plank
  add(
    at(
      shape2(
        [
          [0.12, 1.15],
          [0.62, 0.62],
          [0.7, 0.3],
          [0.7, -0.85],
          [0.42, -1.12],
          [0.42, -1.75],
          [-0.42, -1.75],
          [-0.42, -1.12],
          [-0.7, -0.85],
          [-0.7, 0.3],
          [-0.62, 0.62],
          [-0.12, 1.15],
        ],
        0.02,
        'xz',
      ),
      0,
      0.075,
      0,
    ),
    M.carbon,
  );
  for (let k = -2; k <= 2; k++) add(at(box(0.01, 0.2, 0.42), k * 0.19, 0.17, -1.72, 0.3), M.carbon);
  // front wing
  const fw = new THREE.Group();
  out.body.add(fw);
  out.parts.frontWing = fw;
  add(foil(1.52, 0.3, 0.026, -0.05, 0, 0.115, 2.42, 0.09), M.carbon, { to: fw });
  for (const s of [1, -1]) {
    add(foil(0.6, 0.2, 0.018, -0.5, s * 0.455, 0.185, 2.25, 0.1), M.acc, { to: fw });
    add(at(box(0.016, 0.24, 0.5), s * 0.765, 0.17, 2.37), M.acc, { to: fw });
    add(at(box(0.014, 0.15, 0.2), s * 0.085, 0.185, 2.33), M.solid, { to: fw });
  }
  // rear wing
  const rw = new THREE.Group();
  out.body.add(rw);
  out.parts.rearWing = rw;
  add(foil(0.98, 0.3, 0.03, -0.22, 0, 0.82, -1.68, 0.12), M.carbon, { to: rw });
  add(foil(0.98, 0.16, 0.018, -0.72, 0, 0.9, -1.86, 0.1), M.acc, { to: rw });
  add(foil(0.98, 0.18, 0.018, -0.12, 0, 0.42, -1.8, 0.08), M.carbon, { to: rw });
  for (const s of [1, -1])
    add(
      at(
        shape2(
          [
            [-1.96, 0.34],
            [-1.62, 0.34],
            [-1.5, 0.62],
            [-1.5, 0.86],
            [-1.6, 0.95],
            [-1.96, 0.97],
          ],
          0.014,
          'yz',
        ),
        s * 0.497,
        0,
        0,
      ),
      M.solid,
      { to: rw },
    );
  add(at(box(0.016, 0.46, 0.16), 0, 0.6, -1.72), M.carbon, { to: rw });
  add(at(box(0.1, 0.09, 0.03), 0, 0.32, -1.93), M.rainL, { cast: false });
  // suspension
  const arms = [];
  for (const s of [1, -1]) {
    const hx = s * (spec.trackF / 2 - 0.15),
      zF = spec.a,
      zR = -spec.b,
      ry = 0.33;
    arms.push(
      tube([s * 0.13, 0.44, zF + 0.16], [hx, ry + 0.11, zF], 0.0095),
      tube([s * 0.13, 0.44, zF - 0.24], [hx, ry + 0.11, zF], 0.0095),
      tube([s * 0.09, 0.27, zF + 0.16], [hx, ry - 0.12, zF], 0.0095),
      tube([s * 0.12, 0.27, zF - 0.26], [hx, ry - 0.12, zF], 0.0095),
      tube([s * 0.13, 0.46, zF - 0.02], [hx, ry - 0.08, zF], 0.0085),
      tube([s * 0.13, 0.42, zF + 0.1], [hx, ry + 0.07, zF + 0.1], 0.007),
    );
    const rx = s * (spec.trackR / 2 - 0.17);
    arms.push(
      tube([s * 0.12, 0.42, zR + 0.26], [rx, ry + 0.11, zR], 0.0095),
      tube([s * 0.1, 0.42, zR - 0.14], [rx, ry + 0.11, zR], 0.0095),
      tube([s * 0.12, 0.2, zR + 0.26], [rx, ry - 0.12, zR], 0.0095),
      tube([s * 0.1, 0.2, zR - 0.14], [rx, ry - 0.12, zR], 0.0095),
      tube([s * 0.1, 0.33, zR], [rx, ry, zR], 0.02, 8),
    );
  }
  add(merge(arms), M.black);
  // bargeboards, mirrors, camera
  for (const s of [1, -1]) {
    add(
      at(
        shape2(
          [
            [0.55, 0.09],
            [1.15, 0.1],
            [1.1, 0.3],
            [0.75, 0.4],
            [0.55, 0.36],
          ],
          0.01,
          'yz',
        ),
        s * 0.43,
        0,
        0,
        0,
        s * 0.06,
      ),
      M.carbon,
    );
    add(at(new THREE.SphereGeometry(0.055, 12, 8).scale(1.25, 0.62, 0.7), s * 0.46, 0.7, 0.34), M.acc);
    add(tube([s * 0.28, 0.6, 0.33], [s * 0.42, 0.69, 0.34], 0.007), M.black);
  }
  add(at(box(0.16, 0.05, 0.1), 0, 0.965, -0.62), M.black);
  out.exhaust = [
    [0.29, 0.58, -1.06],
    [-0.29, 0.58, -1.06],
  ];
}
