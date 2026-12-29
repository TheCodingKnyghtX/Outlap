// What makes the GT car a GT car: the tail you race behind, its wing, nose and hardware.
import { THREE, mix, smooth } from '../shared.js';
import { rounded, roundRect } from './cut.js';
import { dress, loft, sweep, pipe, turned, block, prism } from './kit.js';
import { element } from './wing.js';

const mirror = (pts) => pts.map(([x, y]) => [-x, y]);

export function gtTail({ out, add, M, B, map, open, spec }) {
  const e = B.ends[0],
    face = (x, y) => e.z - e.r * Math.sin(1.45) + e.off(x, y), // z of the rear face
    trim = (g, look, o) => add(dress(g, look, o), M.trim, { cast: false, ...o }),
    inTo =
      (d, k = 1, cx = 0, cy = 0) =>
      (v) => [cx + (v[0] - cx) * k, cy + (v[1] - cy) * k, v[2] + d];
  // lamps: one dark pocket a side, four blades in it, each shorter than the one above
  for (const s of [1, -1]) {
    const box = rounded([[0.3, 0.838], [0.885, 0.838], [0.892, 0.7], [0.5, 0.7]], [0.03, 0.02, 0.02, 0.05], 4), // prettier-ignore
      side = s > 0 ? box : mirror(box);
    open('tail', side, { push: inTo(0.045, 0.985, s * 0.6, 0.77), wall: [M.trim, 'gloss'], floor: [M.trim, 'deep'] });
    for (let k = 0; k < 4; k++) {
      const y = 0.817 - k * 0.0315,
        x0 = 0.352 + k * 0.052,
        x1 = 0.862,
        P = [];
      for (let i = 0; i <= 12; i++) {
        const x = mix(x0, x1, i / 12);
        P.push([s * x, y, face(x, y) + 0.018 + 0.05 * smooth(0.8, 0.9, x)]);
      }
      add(sweep(P, 0.013, 0.02, [0, 1, 0], { bevel: 0.2 }), M.tail, { cast: false });
      // the dark carrier behind each blade
      trim(
        sweep(
          P.map(([x, v, z]) => [x, v - 0.011, z + 0.012]),
          0.004,
          0.03,
          [0, 1, 0],
          { bevel: 0 },
        ),
        'satin',
      );
    }
  }
  // the outlet: mesh right across, slatted at the corners
  open(
    'tail',
    rounded(
      [
        [-0.64, 0.655],
        [0.64, 0.655],
        [0.56, 0.56],
        [-0.56, 0.56],
      ],
      0.022,
      4,
    ),
    {
      // prettier-ignore
      push: inTo(0.05, 0.97, 0, 0.61),
      wall: [M.trim, 'satin'],
      floor: [M.mesh],
    },
  );
  for (const s of [1, -1]) {
    const q = rounded([[0.69, 0.655], [0.87, 0.655], [0.86, 0.56], [0.61, 0.56]], [0.02, 0.02, 0.02, 0.016], 3); // prettier-ignore
    open('tail', s > 0 ? q : mirror(q), { push: inTo(0.07, 0.96, s * 0.76, 0.61), wall: [M.trim, 'satin'], floor: [M.trim, 'deep'] });
    for (const y of [0.632, 0.608, 0.584]) {
      const x0 = mix(0.61, 0.69, (y - 0.56) / 0.095) + 0.006,
        P = Array.from({ length: 5 }, (_, i) => {
          const x = mix(x0, 0.862, i / 4);
          return [s * x, y, face(x, y) + 0.03 + 0.05 * smooth(0.78, 0.9, x)];
        });
      trim(sweep(P, 0.005, 0.036, [0, 0.8, 0.6], { bevel: 0 }), 'satin');
    }
  }
  // rain light: nine cells in the middle of the mesh
  {
    const z = face(0, 0.61);
    trim(block(0.062, 0.076, 0.03).translate(0, 0.608, z + 0.022), 'gloss');
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        add(block(0.015, 0.018, 0.012).translate((i - 1) * 0.018, 0.608 + (j - 1) * 0.022, z + 0.006), M.rainL, { cast: false });
  }
  // below the paint: a carbon panel with the exhausts, then the diffuser
  const low = 0.505, // where the painted face ends
    lip = 0.372, // the diffuser's trailing edge
    half = 0.615,
    zl = e.z - 0.05;
  add(
    loft(
      [
        [0.0, 0.0],
        [0.0, 0.32],
        [0.03, 0.45],
        [0.03, 0.7],
        [0.004, 0.9],
        [-0.02, 1],
      ].map(([d, t]) =>
        Array.from({ length: 15 }, (_, i) => {
          const u = (2 * i) / 14 - 1;
          return [u * mix(0.72, half + 0.01, t), mix(low + 0.01, lip, t), zl + 0.012 + d + 0.05 * u * u];
        }),
      ),
      { closed: false, uv: (j, i, p) => [p[0] * 4, p[1] * 4] },
    ),
    M.carbon,
    { cast: false, anchor: null },
  );
  for (const s of [1, -1]) {
    const o = [s * 0.082, 0.452, zl + 0.05];
    // tip with a rolled lip, coloured by heat; dark inside
    trim(turned([[0.058, -0.02], [0.06, 0.05], [0.061, 0.1], [0.058, 0.108], [0.053, 0.108], [0.05, 0.1]], o, [0, 0.03, -1], 20), 'heat'); // prettier-ignore
    trim(turned([[0.05, 0.1], [0.049, 0.02]], o, [0, 0.03, -1], 20), 'iron'); // prettier-ignore
    trim(turned([[0.049, 0.02], [0.001, 0.015]], o, [0, 0.03, -1], 20), 'deep'); // prettier-ignore
    trim(turned([[0.074, 0.03], [0.074, 0.046], [0.066, 0.05], [0.06, 0.046]], o, [0, 0, -1], 20), 'satin'); // prettier-ignore
  }
  out.exhaust = [
    [0.082, 0.455, zl - 0.07],
    [-0.082, 0.455, zl - 0.07],
  ];
  // tow eye and strap, air jack socket
  trim(pipe([[0.42, 0.47, zl + 0.03], [0.42, 0.475, zl - 0.035], [0.42, 0.44, zl - 0.055], [0.42, 0.405, zl - 0.035], [0.42, 0.41, zl + 0.03]], 0.0085, 8), 'red'); // prettier-ignore
  trim(turned([[0.028, 0], [0.028, 0.03], [0.018, 0.03], [0.017, 0.01], [0.001, 0.01]], [-0.42, 0.445, zl + 0.045], [0, 0, -1], 14), 'steel'); // prettier-ignore
  diffuser({ add, M, trim, half, lip, z0: -1.42, z1: zl - 0.045 });
  out.lamps = { tail: [[0.6, 0.77, e.z - 0.05], [-0.6, 0.77, e.z - 0.05]], rain: [0, 0.608, e.z - 0.1] }; // prettier-ignore
  wing({ out, add, M, map });
}

function diffuser({ add, M, trim, half, lip, z0, z1 }) {
  const roof = (t) => 0.095 + (lip - 0.095) * (0.35 * t + 0.65 * t * t),
    Z = (t) => mix(z0, z1, t),
    n = 10;
  // roof: one shell, a little thickness at the open end
  add(
    loft(
      [...Array(n + 1).keys()].map((i) => {
        const t = i / n;
        return [
          [half, roof(t), Z(t)],
          [-half, roof(t), Z(t)],
          [-half, roof(t) + 0.014, Z(t)],
          [half, roof(t) + 0.014, Z(t)],
        ];
      }),
      { uv: (j, i, p) => [p[0] * 4, p[2] * 4] },
    ),
    M.carbon,
    { anchor: null },
  );
  // strakes lean and curve outwards; the outer pair are the end fences
  for (const [x, h] of [
    [0.13, 0.62],
    [0.29, 0.7],
    [0.45, 0.78],
    [half - 0.004, 1],
  ])
    // prettier-ignore
    for (const s of [1, -1]) {
      const rings = [];
      for (let i = 0; i <= 6; i++) {
        const t = mix(0.2, 1.0, i / 6),
          y1 = roof(t) + 0.003,
          y0 = mix(0.088, mix(lip - 0.04, 0.125, h), t ** 1.5),
          X = s * (x * mix(0.94, 1, t) + (x < half - 0.01 ? 0.012 * t : 0)),
          z = Z(t) - (i === 6 ? 0.02 : 0),
          w = 0.005;
        rings.push([
          [X - w, y0, z + 0.03 * t],
          [X + w, y0, z + 0.03 * t],
          [X + w, y1, z],
          [X - w, y1, z],
        ]);
      }
      add(loft(rings, { uv: (j, i, p) => [p[2] * 4, p[1] * 4] }), M.carbon, { anchor: null });
      // a thin bright edge on the fences
      if (x > half - 0.01) {
        const r = rings[6][0];
        add(sweep([[X0(r) , r[1] + 0.004, r[2] - 0.004], [X0(rings[6][2]), rings[6][2][1], rings[6][2][2] - 0.004]], 0.012, 0.006, [1, 0, 0], { bevel: 0 }), M.acc, { cast: false }); // prettier-ignore
      }
    }
  function X0(p) {
    return p[0] - Math.sign(p[0]) * 0.004;
  }
  // gearbox casing between the wheels, seen from low down
  trim(block(0.3, 0.2, 0.5, 0.25).translate(0, 0.24, -1.5), 'cast', { anchor: null });
}

function wing({ out, add, M, map }) {
  const rw = new THREE.Group(),
    trim = (g, look, o) => add(dress(g, look, o), M.trim, { to: rw, ...o });
  out.body.add(rw);
  out.parts.rearWing = rw;
  const main = element({ span: 1.86, y: 1.232, z: -1.93, chord: 0.33, th: 0.115, camber: 0.075, ang: 0.07, n: 12 }),
    flap = element({ span: 1.86, y: 1.272, z: -2.252, chord: 0.155, th: 0.1, camber: 0.09, ang: 0.56, n: 9 });
  add(main.all(), M.carbon, { to: rw });
  const lay = (g, name, sx) => {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ...map.uvOn(name, sx * uv.getX(i), -uv.getY(i)));
    return g;
  };
  add(lay(flap.back(), 'wingBack', -1), M.paint, { to: rw });
  add(lay(flap.top(), 'wingTop', 1), M.paint, { to: rw });
  // a small upright lip on the trailing edge, and three brackets that hold the flap
  const te = flap.at(0.5, 1);
  add(
    block(1.85, 0.016, 0.004)
      .rotateX(0.3)
      .translate(0, te[1] + 0.006, te[2] - 0.002),
    M.carbon,
    { to: rw, cast: false },
  );
  for (const x of [-0.42, 0, 0.42])
    trim(
      prism(
        [
          [-2.2, 1.262],
          [-2.3, 1.285],
          [-2.385, 1.35],
          [-2.36, 1.362],
          [-2.27, 1.318],
          [-2.17, 1.285],
        ],
        (z, y, t) => [x + (t - 0.5) * 0.008, y, z],
      ),
      'satin',
      { cast: false },
    );
  for (const s of [1, -1]) {
    // end plate: notched at the back, a foot at the bottom; the inside carries the other side's drawing so it is never mirrored
    const pts = rounded(
        [
          [-1.86, 1.12],
          [-1.86, 1.3],
          [-2.02, 1.395],
          [-2.43, 1.395],
          [-2.43, 1.315],
          [-2.385, 1.25],
          [-2.385, 1.12],
        ],
        [0.05, 0.05, 0.05, 0.025, 0.02, 0.02, 0.05],
        4,
      ),
      g = prism(pts, (z, y, t) => [s * 0.936 + (t - 0.5) * 0.013, y, z]),
      p = g.attributes.position,
      N = g.attributes.normal,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const o = N.getX(i) < 0 ? -1 : 1;
      uv.setXY(i, ...map.uvOn(o > 0 ? 'plateL' : 'plateR', -o * (p.getZ(i) + 2.145), p.getY(i) - 1.2575));
    }
    add(g, M.paint, { to: rw });
    add(
      prism(
        [
          [0, 0],
          [-0.045, 0.004],
          [-0.045, 0.014],
          [0, 0.012],
        ],
        (x, y, t) => [s * (0.932 + x), 1.122 + y, mix(-1.9, -2.37, t)],
      ),
      M.carbon,
      { to: rw, cast: false },
    );
    // swan necks: they come up from the deck and hold the wing from above, so its belly stays clean
    const neck = [
      [0.9, -1.8, 0.115],
      [1.0, -1.815, 0.092],
      [1.12, -1.835, 0.074],
      [1.24, -1.86, 0.066],
      [1.315, -1.9, 0.066],
      [1.335, -1.965, 0.06],
      [1.315, -2.03, 0.05],
      [1.262, -2.075, 0.046],
    ];
    const V = neck.map(([y, z]) => [y, z]),
      L = [],
      R = [];
    for (let i = 0; i < V.length; i++) {
      const a = V[Math.max(0, i - 1)],
        b = V[Math.min(V.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l],
        w = neck[i][2] / 2;
      L.push([V[i][1] + n[1] * w, V[i][0] + n[0] * w]);
      R.unshift([V[i][1] - n[1] * w, V[i][0] - n[0] * w]);
    }
    trim(
      prism([...L, ...R], (z, y, t) => [s * 0.43 + (t - 0.5) * 0.014, y, z]),
      'satin',
    );
    trim(
      block(0.05, 0.012, 0.14)
        .rotateX(-0.03)
        .translate(s * 0.43, 0.945, -1.8),
      'satin',
      { cast: false },
    );
    for (const z of [-1.75, -1.85]) trim(turned([[0.009, 0], [0.009, 0.007], [0.001, 0.008]], [s * 0.445, 0.95, z], [0, 1, 0], 6), 'steel', { cast: false }); // prettier-ignore
    trim(
      block(0.05, 0.008, 0.1)
        .rotateX(0.05)
        .translate(s * 0.43, 1.262, -2.07),
      'satin',
      { cast: false },
    );
  }
}
export { roundRect };
