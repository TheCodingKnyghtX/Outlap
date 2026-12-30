// Bodywork of the open-wheel car.
import { THREE, mix, merge, box } from '../shared.js';
import { grid, tube, foil, shape2, at } from './geo.js';
import { dress, loft, sweep, turned, block } from './kit.js';
import { lean, rounded } from './cut.js';
import { element } from './wing.js';
import { formulaShape } from './body.js';

export function formula(out, add, M, spec, map) {
  const F = formulaShape(),
    low = lean.on,
    trim = (g, look, o) => add(dress(g, look), M.trim, { cast: false, ...o }),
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
    rng(...F.tubZ, low ? 40 : 64),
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
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true), low ? 30 : 60, 0.02, low ? 5 : 8, true), M.black);
  }
  // airbox and engine cover
  wrap('cover', F.cover, rng(...F.coverZ, low ? 20 : 34), 0);
  add(at(new THREE.CircleGeometry(1, 20).scale(0.088, 0.095, 1), 0, 0.815, -0.474), M.black, { cast: false });
  add(at(new THREE.TorusGeometry(1, 0.1, 6, 24).scale(0.092, 0.099, 0.14), 0, 0.815, -0.474), M.acc);
  add(at(box(0.4, 0.17, 0.1), 0, 0.655, -0.47), M.black); // headrest
  trim(block(0.013, 0.18, 0.04).translate(0, 0.814, -0.46), 'satin');
  // sidepods
  wrap('pod', F.pod, rng(...F.podZ, low ? 16 : 26), 3);
  for (const s of [1, -1]) {
    // Carry the painted edge of the pod round into a deep radiator duct.
    const edge = F.pod(F.podZ[1]).slice(0, -1);
    if (s > 0) edge.reverse();
    const ring = (k, h, z) =>
      edge.map(([x, y]) => [s * (0.53 + (x - 0.53) * k), 0.28 + (y - 0.28) * h + 0.045 * (1 - h), z + 0.035 * (y - 0.28)]);
    const lip = ring(0.86, 0.64, 0.459),
      throat = ring(0.7, 0.51, 0.283);
    add(
      loft([edge.map(([x, y]) => [s * x, y, 0.42]), ring(0.99, 0.98, 0.45), ring(0.93, 0.77, 0.465), lip], { cap: false, deg: 50 }),
      M.acc,
      { anchor: null },
    );
    trim(loft([lip, throat], { cap: false }), 'satin', { anchor: null });
    trim(loft([throat, ring(0.001, 0.001, 0.282)], { cap: false }), 'deep', { anchor: null });
    if (!low) {
      for (let i = -3; i <= 3; i++) trim(block(0.242, 0.007, 0.014).translate(s * 0.53, 0.3 + i * 0.025, 0.296), 'iron');
      trim(block(0.013, 0.241, 0.127).translate(s * 0.513, 0.297, 0.38), 'satin');
      // Cooling louvres follow the crown of the sidepod.
      for (let i = 0; i < 6; i++) {
        const z = -0.45 - i * 0.048;
        const row = F.pod(z);
        trim(
          sweep(
            row.slice(5, 9).map(([x, y]) => [s * x, y + 0.002, z]),
            0.023,
            0.012,
            [0, 0, 1],
            { bevel: 0 },
          ),
          'deep',
          { frail: true },
        );
      }
    }
    const axis = [-s * 0.31, 0.43, -1],
      origin = [s * 0.41, 0.411, -0.752];
    trim(
      turned(
        [
          [0.091, -0.1],
          [0.079, 0.04],
          [0.053, 0.21],
          [0.05, 0.257],
          [0.039, 0.262],
        ],
        origin,
        axis,
      ),
      'weave',
    );
    trim(
      turned(
        [
          [0.04, 0.224],
          [0.04, 0.33],
          [0.036, 0.337],
          [0.031, 0.337],
        ],
        origin,
        axis,
      ),
      'heat',
    );
    trim(
      turned(
        [
          [0.031, 0.337],
          [0.03, 0.27],
          [0.001, 0.262],
        ],
        origin,
        axis,
      ),
      'deep',
    );
    // Flip-up at the narrowing floor just ahead of the rear tyre.
    if (!low) {
      const rows = [
        [0.71, -0.52, 0.084],
        [0.724, -0.78, 0.106],
        [0.705, -0.92, 0.156],
        [0.665, -1.034, 0.231],
      ].map(([x, z, y]) => [
        [s * (x - 0.16), y - 0.016, z],
        [s * x, y, z],
        [s * x, y + 0.012, z],
        [s * (x - 0.16), y - 0.004, z],
      ]);
      add(loft(rows), M.acc, { frail: true, cast: false });
    }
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
          [0.42, -1.19],
          [-0.42, -1.19],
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
  trim(block(0.24, 0.018, 2.43).translate(0, 0.054, -0.16), 'cast');
  const ramp = (x, t) => [x * (0.91 + 0.09 * t), 0.071 + 0.17 * t * t, -1.182 - 0.696 * t],
    ts = rng(0, 1, low ? 4 : 9);
  trim(
    loft(
      ts.map((t) =>
        [-0.438, 0.438, 0.438, -0.438].map((x, i) => {
          const [u, y, z] = ramp(x, t);
          return [u, y + (i < 2 ? 0 : 0.015), z];
        }),
      ),
    ),
    'weave',
    { anchor: null },
  );
  for (const x of [-0.433, -0.232, 0, 0.232, 0.433]) {
    const sections = ts.map((t) => {
      const [u, y, z] = ramp(x, t),
        foot = 0.052 + (0.074 - 0.095 * Math.abs(x)) * t;
      return [
        [u - 0.005, foot, z + 0.028 * t],
        [u + 0.005, foot, z + 0.028 * t],
        [u + 0.005, y + 0.006, z],
        [u - 0.005, y + 0.006, z],
      ];
    });
    trim(loft(sections), 'deep', { anchor: null });
  }
  // Tapered crash structure carries both the wing pylon and the wet-weather light.
  trim(
    loft(
      [
        [-1.17, 0.19, 0.162, 0.456],
        [-1.54, 0.14, 0.157, 0.433],
        [-1.86, 0.083, 0.246, 0.392],
        [-1.926, 0.071, 0.25, 0.39],
      ].map(([z, w, a, b]) => [
        [-w, a, z],
        [w, a, z],
        [w, b, z],
        [-w, b, z],
      ]),
    ),
    'weave',
    { anchor: null },
  );
  trim(block(0.124, 0.114, 0.022).translate(0, 0.32, -1.93), 'gloss');
  for (let i = -1; i <= 1; i++) add(block(0.097, 0.022, 0.016).translate(0, 0.32 + i * 0.03, -1.946), M.rainL, { cast: false });
  // front wing
  const fw = new THREE.Group();
  out.body.add(fw);
  out.parts.frontWing = fw;
  add(
    element({
      span: 1.52,
      y: 0.104,
      z: 2.591,
      chord: (t) => 0.264 + 0.079 * (2 * t - 1) ** 2,
      ang: 0.135,
      bend: (t) => [0.03 * (2 * t - 1) ** 2, 0],
      steps: low ? 4 : 10,
    }).all(),
    M.carbon,
    { to: fw },
  );
  for (const s of [1, -1]) {
    const sd = s > 0 ? 'L' : 'R';
    const d = (t) => (s > 0 ? t : 1 - t);
    add(
      element({
        span: 0.61,
        x: s * 0.454,
        y: 0.143,
        z: 2.347,
        chord: (t) => 0.107 + 0.031 * d(t),
        ang: 0.37,
        bend: (t) => [0.028 * d(t), -0.045 * d(t)],
        steps: low ? 2 : 5,
      }).all(),
      M.carbon,
      { to: fw },
    );
    painted(0.6, 0.163, 0.018, -0.43, s * 0.455, 0.227, 2.183, 0.09, 'flap' + sd, 'flap' + sd, fw);
    const fence = rounded(
      [
        [2.1, 0.063],
        [2.59, 0.063],
        [2.615, 0.129],
        [2.576, 0.202],
        [2.344, 0.252],
        [2.247, 0.286],
        [2.101, 0.286],
      ],
      0.026,
      low ? 1 : 3,
    );
    add(
      lay(at(shape2(fence, 0.014, 'yz'), s * 0.765, 0, 0), 'nose' + sd, (x, y, z) => [-s * (z - 2.37), y - 0.17]),
      M.paint,
      { to: fw },
    );
    trim(
      sweep(
        [
          [s * 0.79, 0.066, 2.11],
          [s * 0.785, 0.066, 2.51],
          [s * 0.763, 0.071, 2.591],
        ],
        0.069,
        0.013,
        [1, 0, 0],
      ),
      'weave',
      { to: fw },
    );
    if (!low)
      trim(
        sweep(
          [
            [s * 0.77, 0.129, 2.49],
            [s * 0.795, 0.164, 2.27],
            [s * 0.814, 0.204, 2.14],
          ],
          0.082,
          0.012,
          [1, 0, 0],
        ),
        'satin',
        { to: fw, frail: true },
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
        uv.setXY(
          i,
          ...map.uvOn(s > 0 ? 'plateR' : 'plateL', s * (q.attributes.position.getZ(i) + 1.73), q.attributes.position.getY(i) - 0.655),
        );
    add(q, M.paint, { to: rw });
    if (!low)
      for (let i = 0; i < 3; i++) {
        const y = 0.785 + i * 0.039;
        trim(
          sweep(
            [
              [s * 0.505, y, -1.755],
              [s * 0.506, y + 0.012, -1.625],
              [s * 0.506, y + 0.029, -1.565],
            ],
            0.009,
            0.009,
            [1, 0, 0],
            { bevel: 0 },
          ),
          'deep',
          { to: rw },
        );
      }
  }
  add(at(box(0.016, 0.46, 0.16), 0, 0.6, -1.72), M.carbon, { to: rw });

  // suspension
  const arms = [],
    arm = (a, b, r) => sweep([a, b], 4.7 * r, 1.48 * r, [0, 0, 1], { bevel: 0.4 });
  for (const s of [1, -1]) {
    const hx = s * (spec.trackF / 2 - 0.15),
      zF = spec.a,
      zR = -spec.b,
      ry = 0.33;
    arms.push(
      arm([s * 0.13, 0.44, zF + 0.16], [hx, ry + 0.11, zF], 0.0095),
      arm([s * 0.13, 0.44, zF - 0.24], [hx, ry + 0.11, zF], 0.0095),
      arm([s * 0.09, 0.27, zF + 0.16], [hx, ry - 0.12, zF], 0.0095),
      arm([s * 0.12, 0.27, zF - 0.26], [hx, ry - 0.12, zF], 0.0095),
      arm([s * 0.13, 0.46, zF - 0.02], [hx, ry - 0.08, zF], 0.0085),
      arm([s * 0.13, 0.42, zF + 0.1], [hx, ry + 0.07, zF + 0.1], 0.007),
    );
    const rx = s * (spec.trackR / 2 - 0.17);
    arms.push(
      arm([s * 0.12, 0.42, zR + 0.26], [rx, ry + 0.11, zR], 0.0095),
      arm([s * 0.1, 0.42, zR - 0.14], [rx, ry + 0.11, zR], 0.0095),
      arm([s * 0.12, 0.2, zR + 0.26], [rx, ry - 0.12, zR], 0.0095),
      arm([s * 0.1, 0.2, zR - 0.14], [rx, ry - 0.12, zR], 0.0095),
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
      M.black,
    );
    if (!low)
      trim(
        sweep(
          [
            [s * 0.503, 0.085, 0.51],
            [s * 0.508, 0.147, 0.699],
            [s * 0.512, 0.184, 0.92],
          ],
          0.072,
          0.014,
          [1, 0, 0],
        ),
        'weave',
        { frail: true },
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
  const cam = { anchor: [0, 0.924, -0.62], frail: true };
  trim(block(0.039, 0.065, 0.089).translate(0, 0.933, -0.62), 'satin', cam);
  trim(block(0.188, 0.054, 0.097, 0.32).translate(0, 0.976, -0.62), 'gloss', cam);
  for (const s of [1, -1]) trim(block(0.02, 0.053, 0.092).translate(s * 0.091, 0.976, -0.62), 'yellow', cam);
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
