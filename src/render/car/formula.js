// Bodywork of the open-wheel car.
import { THREE, mix, merge, box } from '../shared.js';
import { grid, tube, foil, shape2, at } from './geo.js';
import { formulaShape } from './body.js';

export function formula(out, add, M, spec, map) {
  const F = formulaShape(),
    { Yc, B } = F,
    rng = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
  // both halves of a surface that wraps the car; section(z) runs from the top down the outside
  const wrap = (name, section, zs, from, pick, o = {}) => {
    const rows = zs.map((z) => section(z).map(([x, y]) => [x, y, z])),
      arcs = rows.map((q) => {
        let a = 0;
        const l = q.map((p, k) => (k ? (a += Math.hypot(p[0] - q[k - 1][0], p[1] - q[k - 1][1])) : 0));
        return l.map((v) => Math.max(0, v - l[from]));
      });
    for (const s of [1, -1])
      add(
        grid(
          s > 0 ? rows : rows.map((r) => r.map(([x, y, z]) => [-x, y, z])),
          (r, c) => map.uv(name, zs[r], arcs[r][c], s),
          pick && ((r, c) => pick((zs[r] + zs[Math.min(r + 1, zs.length - 1)]) / 2, c)),
          s < 0,
        ).a,
        M.paint,
        { anchor: null, ...o },
      );
  };
  // flat panel coordinates for any part: f turns a position into metres across and up the panel
  const lay = (g, name, f) => {
    const p = g.attributes.position,
      uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set(map.uvOn(name, ...f(p.getX(i), p.getY(i), p.getZ(i))), i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  };
  // the two faces of a wing element on their own panels
  const painted = (span, chord, th, ang, x, y, z, up, back, top, to) => {
    for (const side of ['back', 'top']) {
      const g = foil(span, chord, th, ang, x, y, z, up, 9, side),
        n = side === 'top' ? back : top, // the upper face is the one the chase camera sees
        p = map.panels[n],
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = (uv.getX(i) - 0.5) * p.mw,
          t = (uv.getY(i) - 0.5) * p.mh;
        uv.setXY(i, ...map.uvOn(n, side === 'top' ? -u : u, side === 'top' ? -t : t));
      }
      add(g, M.paint, { to });
    }
  };
  // survival cell and nose, open at the cockpit
  wrap(
    'tub',
    F.tub,
    rng(...F.tubZ, 64),
    0,
    (z, k) => (z > -0.47 && z < 0.34 && (k + 0.5) / 28 < 0.125 * Math.min(1, 0.55 + (0.34 - z) * 1.2) ? null : 'a'),
    { tag: 'tub' },
  );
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
  wrap('cover', F.cover, rng(...F.coverZ, 34), 0);
  add(at(new THREE.CircleGeometry(1, 20).scale(0.088, 0.095, 1), 0, 0.815, -0.474), M.black, { cast: false });
  add(at(new THREE.TorusGeometry(1, 0.1, 6, 24).scale(0.092, 0.099, 0.14), 0, 0.815, -0.474), M.acc);
  add(at(box(0.4, 0.17, 0.1), 0, 0.655, -0.47), M.black); // headrest
  // sidepods
  wrap('pod', F.pod, rng(...F.podZ, 26), 3);
  for (const s of [1, -1]) {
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
    const sd = s > 0 ? 'L' : 'R';
    painted(0.6, 0.2, 0.018, -0.5, s * 0.455, 0.185, 2.25, 0.1, 'flap' + sd, 'flap' + sd, fw);
    add(
      lay(at(box(0.016, 0.24, 0.5), s * 0.765, 0.17, 2.37), 'nose' + sd, (x, y, z) => [-s * (z - 2.37), y - 0.17]),
      M.paint,
      { to: fw },
    );
    add(at(box(0.014, 0.15, 0.2), s * 0.085, 0.185, 2.33), M.solid, { to: fw });
  }
  // rear wing
  const rw = new THREE.Group();
  out.body.add(rw);
  out.parts.rearWing = rw;
  add(foil(0.98, 0.3, 0.03, -0.22, 0, 0.82, -1.68, 0.12), M.carbon, { to: rw });
  painted(0.98, 0.16, 0.018, -0.72, 0, 0.9, -1.86, 0.1, 'wingBack', 'wingTop', rw);
  add(foil(0.98, 0.18, 0.018, -0.12, 0, 0.42, -1.8, 0.08), M.carbon, { to: rw });
  for (const s of [1, -1]) {
    const g = shape2(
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
    );
    // the inside carries the other side's drawing, so numbers are never mirrored
    const q = lay(at(g, s * 0.497, 0, 0), s > 0 ? 'plateL' : 'plateR', (x, y, z) => [-s * (z + 1.73), y - 0.655]),
      uv = q.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      if (q.attributes.normal.getX(i) * s < -0.5)
        uv.setXY(i, ...map.uvOn(s > 0 ? 'plateR' : 'plateL', s * (q.attributes.position.getZ(i) + 1.73), q.attributes.position.getY(i) - 0.655));
    add(q, M.paint, { to: rw });
  }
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
    const o = { anchor: [s * 0.28, 0.6, 0.33], frail: true };
    add(
      lay(at(new THREE.SphereGeometry(0.055, 12, 8).scale(1.25, 0.62, 0.7), s * 0.46, 0.7, 0.34), s > 0 ? 'mirrorL' : 'mirrorR', (x, y) => [
        x - s * 0.46,
        y - 0.7,
      ]),
      M.paint,
      o,
    );
    add(tube([s * 0.28, 0.6, 0.33], [s * 0.42, 0.69, 0.34], 0.007), M.black, o);
    out.mirrors.push(
      add(at(new THREE.CircleGeometry(0.05, 18).scale(1.22, 0.6, 1), s * 0.46, 0.7, 0.3, 0, Math.PI), M.metal, {
        ...o,
        own: true,
        cast: false,
      }),
    );
  }
  add(at(box(0.16, 0.05, 0.1), 0, 0.965, -0.62), M.black);
  out.exhaust = [
    [0.29, 0.58, -1.06],
    [-0.29, 0.58, -1.06],
  ];
  out.lamps = { tail: [[0, 0.32, -1.95]], head: [], rain: [0, 0.32, -1.95] };
  out.skid = [0, 0.05, -1.7];
  out.pit = {
    fuel: [
      [0.27, 0.6, -0.62],
      [-0.27, 0.6, -0.62],
    ],
    air: null,
    jackF: 2.2,
    jackR: -1.93,
  };
}
