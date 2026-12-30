// What makes the GT car a GT car: the tail you race behind, its wing, nose and hardware.
import { THREE, mix, smooth } from '../shared.js';
import { mirrorX } from './geo.js';
import { rounded } from './cut.js';
import { dress, loft, sweep, pipe, turned, block, prism } from './kit.js';
import { element } from './wing.js';

// weave of all flat carbon parts: true size, seen from above
const weave = (j, i, p) => [p[0] * 4, p[2] * 4],
  mirror = (pts) => pts.map(([x, y]) => [-x, y]);

// small parts in the vertex-coloured material; on Low only those marked `big` are built. g may be a function, so nothing is wasted
const trimmer =
  (add, M, low, base = {}) =>
  (g, look, o) => {
    if (low && !o?.big) return;
    add(dress(typeof g === 'function' ? g() : g, look, o), M.trim, { cast: false, ...base, ...o });
  };

export function gtTail({ out, add, M, B, map, open, low }) {
  const e = B.ends[0],
    face = (x, y) => e.z - e.r * Math.sin(1.45) + e.off(x, y), // z of the rear face
    trim = trimmer(add, M, low),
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
  const hem = 0.54, // where the painted face ends
    lip = 0.372, // the diffuser's trailing edge
    half = 0.615,
    zl = e.z - 0.05;
  add(
    loft(
      [
        [0.0, 0.0],
        [0.0, 0.32],
        [0.03, 0.5],
        [0.03, 0.72],
        [0.004, 0.9],
        [-0.02, 1],
      ].map(([d, t]) =>
        Array.from({ length: 15 }, (_, i) => {
          const u = (2 * i) / 14 - 1;
          return [u * mix(0.72, half + 0.01, t), mix(hem + 0.01, lip, t), zl + 0.012 + d + 0.05 * u * u];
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
    trim(turned([[0.058, -0.02], [0.06, 0.05], [0.061, 0.1], [0.058, 0.108], [0.053, 0.108], [0.05, 0.1]], o, [0, 0.03, -1], 20), 'heat', { big: true }); // prettier-ignore
    trim(turned([[0.05, 0.1], [0.049, 0.02]], o, [0, 0.03, -1], 20), 'iron'); // prettier-ignore
    trim(turned([[0.049, 0.02], [0.001, 0.015]], o, [0, 0.03, -1], 20), 'deep', { big: true }); // prettier-ignore
    trim(turned([[0.074, 0.03], [0.074, 0.046], [0.066, 0.05], [0.06, 0.046]], o, [0, 0, -1], 20), 'satin'); // prettier-ignore
  }
  out.exhaust = [
    [0.082, 0.455, zl - 0.07],
    [-0.082, 0.455, zl - 0.07],
  ];
  // tow eye and strap, air jack socket
  trim(pipe([[0.42, 0.47, zl + 0.03], [0.42, 0.475, zl - 0.035], [0.42, 0.44, zl - 0.055], [0.42, 0.405, zl - 0.035], [0.42, 0.41, zl + 0.03]], 0.0085, 8), 'red'); // prettier-ignore
  trim(turned([[0.028, 0], [0.028, 0.03], [0.018, 0.03], [0.017, 0.01], [0.001, 0.01]], [-0.42, 0.445, zl + 0.045], [0, 0, -1], 14), 'steel'); // prettier-ignore
  // underside of the bumper, so nobody looks up into the shell
  const hemLine = Array.from({ length: 13 }, (_, i) => {
    const x = 0.84 * (1 - i / 6);
    return [x, face(x, 0.51) + 0.012];
  });
  add(
    prism([[-0.9, -1.7], [0.9, -1.7], ...hemLine], (x, z, t) => [x, (z < -2 ? 0.545 : 0.5) + 0.012 * t, z]), // prettier-ignore
    M.black,
    { cast: false, anchor: null },
  );
  diffuser({ add, M, trim, half, lip, z0: -1.42, z1: zl - 0.045 });
  out.lamps = { tail: [[0.6, 0.77, e.z - 0.05], [-0.6, 0.77, e.z - 0.05]], rain: [0, 0.608, e.z - 0.1] }; // prettier-ignore
  wing({ out, add, M, map, low });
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
        add(sweep([[X0(r) , r[1] + 0.004, r[2] - 0.004], [X0(rings[6][2]), rings[6][2][1], rings[6][2][2] - 0.004]], 0.012, 0.006, [1, 0, 0], { bevel: 0 }), M.acc, { cast: false, anchor: null }); // prettier-ignore
      }
    }
  function X0(p) {
    return p[0] - Math.sign(p[0]) * 0.004;
  }
  // gearbox casing between the wheels, seen from low down
  trim(block(0.3, 0.2, 0.5, 0.25).translate(0, 0.24, -1.5), 'cast', { anchor: null });
}

function wing({ out, add, M, map, low }) {
  const rw = new THREE.Group(),
    trim = trimmer(add, M, low, { to: rw, cast: true });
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
      { big: true },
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

// Nose: a deep mouth with a painted blade across it, brake ducts at the corners, splitter and dive planes.
export function gtNose({ out, add, M, B, open, low }) {
  const e = B.ends[1],
    face = (x, y) => e.z + e.r * Math.sin(1.45) + e.off(x, y),
    trim = trimmer(add, M, low),
    back =
      (d, k = 1, cx = 0, cy = 0) =>
      (v) => [cx + (v[0] - cx) * k, cy + (v[1] - cy) * k, v[2] - d];
  open(
    'nose',
    rounded(
      [
        [-0.45, 0.4],
        [0.45, 0.4],
        [0.51, 0.243],
        [-0.51, 0.243],
      ],
      0.03,
      4,
    ),
    {
      // prettier-ignore
      push: back(0.1, 0.95, 0, 0.3),
      wall: [M.trim, 'satin'],
      floor: [M.mesh],
    },
  );
  const bar = (y, w, dz) => Array.from({ length: 13 }, (_, i) => [w * (1 - i / 6), y, face(w * (1 - i / 6), y) - dz]);
  add(sweep(bar(0.342, 0.478, 0.03), 0.05, 0.02, [0, 0.12, 1], { bevel: 0.35 }), M.solid, { cast: false, anchor: null });
  trim(sweep(bar(0.284, 0.498, 0.045), 0.03, 0.007, [0, 0.1, 1], { bevel: 0.3 }), 'satin', { anchor: null });
  for (const s of [1, -1]) {
    const q = rounded([[0.535, 0.4], [0.7, 0.378], [0.72, 0.265], [0.594, 0.243]], [0.03, 0.025, 0.025, 0.02], 3); // prettier-ignore
    open('nose', s > 0 ? q : mirror(q), { push: back(0.09, 0.93, s * 0.63, 0.3), wall: [M.trim, 'satin'], floor: [M.trim, 'deep'] });
    trim(sweep([[s * 0.57, 0.325, face(0.57, 0.325) - 0.03], [s * 0.71, 0.322, face(0.71, 0.322) - 0.05]], 0.03, 0.006, [0, 0.1, 1]), 'satin'); // prettier-ignore
  }
  // splitter: follows the nose in plan, stands out by 5 cm, with a raised edge at the corners
  const fw = new THREE.Group(),
    W = B.Wf,
    plan = [];
  out.body.add(fw);
  out.parts.frontWing = fw;
  // along the flank, then round the corner on a squarish ellipse
  for (let i = 0; i <= 6; i++) {
    const z = mix(1.84, 2.1, i / 6);
    plan.push([W(z) + 0.03, z]);
  }
  const x0 = W(2.1) + 0.03,
    zf = face(0, 0.2) + 0.055;
  for (let i = 1; i <= 14; i++) {
    const a = ((i / 14) * Math.PI) / 2;
    plan.push([x0 * Math.max(0, Math.cos(a)) ** 0.72, 2.1 + (zf - 2.1) * Math.sin(a) ** 0.72]);
  }
  const flat = [...plan, ...plan.slice(0, -1).reverse().map(([x, z]) => [-x, z])]; // prettier-ignore
  add(
    prism(flat, (x, z, t) => [x, 0.088 + 0.016 * t, z], { uv: weave }),
    M.carbon,
    { to: fw },
  );
  // its lip, turned up all the way round
  const lipPath = flat.slice(5, -5);
  trim(
    loft(
      lipPath.map(([x, z], i) => {
        const a = lipPath[Math.max(0, i - 1)],
          b = lipPath[Math.min(lipPath.length - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          nx = (b[1] - a[1]) / l,
          nz = -(b[0] - a[0]) / l;
        return [
          [0.0, 0.09],
          [0.009, 0.094],
          [0.013, 0.122],
          [0.008, 0.124],
          [-0.004, 0.105],
        ].map(([d, y]) => [x + nx * d, y, z + nz * d]);
      }),
      { deg: 40 },
    ),
    'gloss',
    { to: fw, big: true },
  );
  // air dam between nose and splitter, set back all round so the painted chin ends in a clean shadow gap
  const dam = [];
  for (const z of [1.86, 1.95, 2.04, 2.13, 2.2, 2.26, 2.31, 2.36, 2.4]) {
    const x = W(z) * 0.9;
    dam.push([x - 0.035, B.real(x, 0.19, z) - 0.025]);
  }
  for (let i = 9; i >= 0; i--) dam.push([0.067 * i, face(0.067 * i, 0.2) - (i > 8 ? 0.06 : 0.05)]);
  const damAll = [...dam, ...dam.slice(0, -1).reverse().map(([x, z]) => [-x, z])]; // prettier-ignore
  add(
    loft(
      [0.225, 0.1].map((y) => damAll.map(([x, z]) => [x, y, z])),
      { closed: false, deg: 50 },
    ),
    M.black,
    { cast: false, anchor: null },
  );
  for (const s of [1, -1]) {
    trim(turned([[0.005, 0], [0.005, 0.13]], [s * 0.3, 0.1, face(0.3, 0.2) + 0.03], [0, 1, -0.32], 6), 'steel', { to: fw }); // prettier-ignore
    // end fence of the splitter
    add(
      prism(
        [
          [1.84, 0.1],
          [2.13, 0.1],
          [2.1, 0.15],
          [1.9, 0.225],
          [1.84, 0.225],
        ],
        (z, y, t) => [s * (W(z) + 0.02 + 0.007 * t), y, z],
      ),
      M.carbon,
      { to: fw, cast: false },
    );
    // dive planes: curved blades growing out of the corner
    for (const [y0, y1, z0, z1, w] of [
      [0.27, 0.365, 2.2, 1.9, 0.085],
      [0.385, 0.475, 2.17, 1.915, 0.07],
    ]) {
      const rings = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8,
          z = mix(z0, z1, t),
          y = mix(y0, y1, t ** 1.5),
          { p, n } = B.spot(z, { y }),
          l = Math.hypot(n[0], n[2]),
          h = w * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.62)) ** 0.8,
          at = (d, v) => [s * (p[0] + (n[0] / l) * d), y + v, p[2] + (n[2] / l) * d];
        rings.push([at(-0.02, 0), at(h, 0.002), at(h + 0.004, 0.016), at(h - 0.001, 0.016), at(h - 0.004, 0.007), at(-0.02, 0.006)]);
      }
      add(loft(rings, { deg: 25 }), M.carbon, { to: fw, frail: true, cast: false });
    }
  }
  trim(pipe([[-0.62, 0.2, face(0.62, 0.2) - 0.03], [-0.62, 0.18, face(0.62, 0.2) + 0.03], [-0.62, 0.15, face(0.62, 0.2) + 0.035], [-0.62, 0.135, face(0.62, 0.2) - 0.02]], 0.0075, 8), 'red'); // prettier-ignore
}

// Lamps, vents and hardware along the flank. Outlines are given as (z, x) on top of the car or (z, y) on its side.
export function gtFlank({ add, M, B, open, low }) {
  const on = (pts, k = 'x') => pts.map(([z, v]) => [z, B.spot(z, { [k]: v }).a]),
    trim = trimmer(add, M, low),
    both = (f) => [1, -1].forEach(f);
  // ---- headlamps ----
  // outer edge of the pocket from the front corner round to the tip; the light blades run along inside it
  const rim = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12,
        q = (a, b, c) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
      return on([[q(2.33, 2.27, 1.9), q(0.665, 0.845, 0.868)]])[0];
    }),
    lamp = [...rounded([rim[12], on([[1.945, 0.765]])[0], on([[2.335, 0.5]])[0], rim[0]], [0, 0.05, 0.03, 0], 4).slice(1, -1), ...rim]; // prettier-ignore
  open('flank', lamp, {
    push: (v) => [v[0] * 0.985 - 0.004, v[1] - 0.075, v[2] - 0.02],
    wall: [M.trim, 'gloss'],
    floor: [M.trim, 'deep'],
    cover: M.clear,
  });
  // a strip lying `down` below the skin along points (z, arc)
  const strip = (pts, w, down, th) => {
    const P = pts.map(([z, a]) => B.spot(z, { a })),
      v = (p) => new THREE.Vector3(...p);
    return P.map(({ p, n }, i) => {
      const N = v(n),
        c = v(P[Math.min(i + 1, P.length - 1)].p)
          .sub(v(P[Math.max(i - 1, 0)].p))
          .cross(N)
          .normalize(),
        at = (x, y) =>
          v(p)
            .addScaledVector(c, x * w)
            .addScaledVector(N, -y);
      return [at(-0.5, down + th), at(0.5, down + th), at(0.5, down), at(-0.5, down)].map((q) => q.toArray());
    });
  };
  const side = (g, s) => (s > 0 ? g : mirrorX(g));
  both((s) => {
    for (const [z, x, r] of [
      [2.215, 0.59, 0.034],
      [2.1, 0.69, 0.034],
    ]) {
      const { p } = B.spot(z, { x }),
        o = [s * p[0], p[1] - 0.052, p[2] - 0.06],
        d = [s * 0.12, 0.02, 1];
      trim(turned([[r + 0.004, -0.02], [r + 0.006, 0.05], [r + 0.002, 0.056], [r - 0.004, 0.05]], o, d, 20), 'satin', { frail: true }); // prettier-ignore
      trim(turned([[r - 0.004, 0.05], [r - 0.008, 0.034]], o, d, 20), 'chrome', { frail: true }); // prettier-ignore
      add(turned([[r - 0.008, 0.034], [r * 0.6, 0.04], [r * 0.3, 0.043], [0.0005, 0.044]], o, d, 20, 60), M.head, { cast: false, frail: true }); // prettier-ignore
    }
    const anchor = B.spot(2.15, { x: 0.75 }).p.map((v, i) => (i ? v : s * v));
    // running lights: three blades that follow the outer edge, stepped like the tail lamps
    for (let k = 0; k < 3; k++) {
      const pts = rim.slice(1 + k, 12 - k).map(([z, a]) => [z - 0.006 * k, a - 0.0165 - 0.0165 * k]);
      add(side(loft(strip(pts, 0.0075, 0.007, 0.006), { deg: 50 }), s), M.drl, { cast: false, frail: true, anchor });
      trim(side(loft(strip(pts, 0.0095, 0.012, 0.04), { deg: 50 }), s), 'satin', { frail: true, anchor });
    }
  });
  // ---- bonnet: hot air outlets, fender louvres, pins ----
  open(
    'flank',
    rounded(
      on([
        [1.68, 0.215],
        [1.62, 0.47],
        [1.38, 0.5],
        [1.44, 0.215],
      ]),
      0.02,
      3,
    ),
    {
      // prettier-ignore
      push: (v) => [v[0], v[1] - 0.05, v[2] + 0.015],
      wall: [M.trim, 'satin'],
      floor: [M.mesh],
    },
  );
  both((s) => {
    for (const z of [1.61, 1.55, 1.49, 1.43]) {
      const P = [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const x = mix(0.21, 0.5, t),
          q = B.spot(z - 0.05 * t, { x }).p;
        return [s * x, q[1] - 0.012, q[2]];
      });
      trim(sweep(P, 0.034, 0.004, [0, -0.5, 1], { bevel: 0 }), 'satin', { anchor: null });
    }
  });
  for (let k = 0; k < (low ? 0 : 6); k++) {
    const z = 1.6 - k * 0.056;
    open(
      'flank',
      rounded(
        on([
          [z, 0.74],
          [z - 0.014, 0.885],
          [z - 0.046, 0.885],
          [z - 0.032, 0.74],
        ]),
        0.008,
        2,
      ),
      {
        // prettier-ignore
        push: (v) => [v[0], v[1] - 0.03, v[2] + 0.022],
        wall: [M.trim, 'satin'],
        floor: [M.trim, 'deep'],
      },
    );
  }
  const stand = (z, x, prof, look, n = 10, o) =>
    both((s) => {
      const { p, n: d } = B.spot(z, { x });
      trim(turned(prof, [s * p[0], p[1] - 0.001, p[2]], [s * d[0], d[1], d[2]], n), look, o);
    });
  for (const [z, x] of [
    [2.18, 0.4],
    [1.02, 0.62],
  ]) {
    stand(z, x, [[0.02, 0], [0.02, 0.002], [0.017, 0.003], [0.001, 0.003]], 'satin', 14); // prettier-ignore
    stand(z, x, [[0.006, 0.003], [0.006, 0.01], [0.001, 0.011]], 'steel', 8); // prettier-ignore
  }
  // ---- sides: outlet behind the front wheel, intake ahead of the rear one ----
  open(
    'flank',
    rounded(
      on(
        [
          [0.965, 0.64],
          [0.83, 0.64],
          [0.7, 0.3],
          [0.94, 0.3],
        ],
        'y',
      ),
      [0.02, 0.03, 0.05, 0.02],
      3,
    ),
    {
      // prettier-ignore
      push: (v) => [v[0] - 0.07, v[1], v[2] + 0.035],
      wall: [M.trim, 'satin'],
      floor: [M.trim, 'deep'],
    },
  );
  open(
    'flank',
    rounded(
      on(
        [
          [-0.55, 0.665],
          [-0.8, 0.735],
          [-0.845, 0.5],
          [-0.68, 0.4],
        ],
        'y',
      ),
      [0.03, 0.04, 0.03, 0.05],
      3,
    ),
    {
      // prettier-ignore
      push: (v) => [v[0] - 0.045 - 0.05 * smooth(-0.55, -0.8, v[8]), v[1], v[2] - 0.05],
      wall: [M.trim, 'satin'],
      floor: [M.mesh],
    },
  );
  both((s) => {
    for (const y of [0.57, 0.5, 0.43, 0.36]) {
      const z0 = mix(0.7, 0.83, (y - 0.3) / 0.34),
        P = [0, 0.5, 1].map((t) => {
          const { p } = B.spot(mix(z0, 0.955, t), { y });
          return [s * (p[0] - 0.02), y - 0.012 * t, p[2]];
        });
      trim(sweep(P, 0.036, 0.005, [1, 0.6, 0], { bevel: 0 }), 'satin', { anchor: null });
    }
    // side blade under the door, turned up ahead of the rear wheel
    const rings = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14,
        z = mix(0.99, -0.85, t),
        up = 0.09 * smooth(0.84, 1, t),
        x = B.Wf(z) - 0.01,
        w = 0.05 * smooth(0, 0.12, t) + 0.018 * smooth(0.8, 1, t);
      rings.push([[s * (x - 0.09), 0.105, z], [s * (x + w), 0.1, z], [s * (x + w + 0.006), 0.112 + up, z], [s * (x + w - 0.004), 0.112 + up, z], [s * (x + w - 0.01), 0.116, z], [s * (x - 0.09), 0.135, z]]); // prettier-ignore
    }
    add(loft(rings, { deg: 28, uv: (j, i, p) => [p[2] * 4, (p[0] + p[1]) * 4] }), M.carbon, { anchor: null });
    // fuel filler on the haunch
    const { p, n } = B.spot(-1.62, { x: 0.79 }),
      o = [s * p[0], p[1], p[2]],
      d = [s * n[0], n[1], n[2]];
    trim(turned([[0.066, -0.004], [0.066, 0.004], [0.06, 0.007], [0.052, 0.006]], o, d, 24), 'steel'); // prettier-ignore
    trim(turned([[0.052, 0.006], [0.05, 0.003], [0.024, 0.004], [0.02, 0.012], [0.001, 0.013]], o, d, 24), 'satin'); // prettier-ignore
  });
}
