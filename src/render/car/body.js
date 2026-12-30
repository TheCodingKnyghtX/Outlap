// The shapes the bodies are built from, as plain numbers: sections along each car, wheel arches, cabin.
// Both the meshes and the paint map read these, so paint always follows the bodywork.
// Mesh space: x left, y up from the ground, z forward, origin under the CG.
import { clamp, mix, smooth } from '../shared.js';
import { curve, spline } from './geo.js';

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
      [-2.28, 0.915],
      [-2.0, 0.96],
      [-1.28, 0.985],
      [-0.75, 0.955],
      [-0.1, 0.925],
      [0.6, 0.93],
      [1.1, 0.955],
      [1.42, 0.975],
      [1.8, 0.965],
      [2.1, 0.925],
      [2.3, 0.84],
      [2.42, 0.735],
    ],
    H: [
      [-2.28, 0.922],
      [-2.12, 0.928],
      [-1.9, 0.95],
      [-1.4, 0.955],
      [-0.8, 0.93],
      [0.2, 0.89],
      [0.72, 0.86],
      [1.2, 0.8],
      [1.7, 0.715],
      [2.1, 0.625],
      [2.3, 0.55],
      [2.42, 0.485],
    ],
    S: [
      [-2.28, 0.868],
      [-1.9, 0.91],
      [-1.28, 0.925],
      [-0.7, 0.86],
      [0, 0.8],
      [0.7, 0.79],
      [1.1, 0.815],
      [1.42, 0.82],
      [1.8, 0.745],
      [2.1, 0.65],
      [2.3, 0.555],
      [2.42, 0.475],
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
    lip: 0.03, // how far the wheel arches stand out
    scallop: 0.034, // how deep the door side is drawn in
    cutoff: 0.47, // behind the rear wheels the body ends this high, so the tyres show
    // ends: z is where the flank stops, r the radius it turns the corner with, then a face whose depth is off(x, y)
    tail: {
      z: -2.25,
      r: 0.055,
      face: [
        [0.46, 0.02],
        [0.5, 0.004],
        [0.56, -0.02],
        [0.64, -0.024],
        [0.675, -0.004],
        [0.7, 0.014],
        [0.84, 0.014],
        [0.87, -0.006],
        [0.9, -0.034],
        [0.93, -0.036],
      ],
      bow: 0.06,
    },
    nose: {
      z: 2.28,
      r: 0.06,
      face: [
        [0.16, -0.05],
        [0.2, -0.012],
        [0.26, 0.004],
        [0.4, 0.006],
        [0.44, -0.004],
        [0.48, -0.03],
      ],
      bow: 0.09,
    },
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
    lip: 0.016,
    scallop: 0.02,
    tail: { z: -2.17, r: 0.03, face: [[0, 0], [1, 0]], bow: 0 }, // prettier-ignore
    nose: { z: 2.08, r: 0.02, face: [[0, 0], [1, 0]], bow: 0 }, // prettier-ignore
  },
};

const memo = {};
// everything about a closed body that depends only on numbers; built once per car
export function coupeShape(id, low = false) {
  const slot = id + (low ? 0 : 1);
  if (memo[slot]) return memo[slot];
  const D = COUPE[id],
    gt = id === 'gt',
    Wf = curve(D.W),
    Hf = curve(D.H),
    Sf = curve(D.S),
    axles = [
      [D.axF, D.rF],
      [D.axR, D.rR],
    ];
  const zs = [];
  for (let z = D.z0; z <= D.z1 + 1e-6; z += low ? 0.075 : 0.045) zs.push(Math.min(z, D.z1));
  for (const [ax, r] of axles) for (const q of low ? [-1, -0.94, 0.94, 1] : [-1, -0.97, -0.9, 0.9, 0.97, 1]) zs.push(ax + q * (r + 0.05));
  zs.push(D.z1);
  if (D.cutoff) zs.push(D.axR - Math.sqrt((D.rR + 0.05) ** 2 - (D.cutoff - D.rR) ** 2));
  zs.sort((a, b) => a - b);
  const Z = zs.filter((z, i) => !i || z - zs[i - 1] > 0.008);
  // lower edge of the flank: sill, wheel openings, lifted a little at both ends
  const arch = (z) => {
    let y = D.sill + 0.05 * Math.pow(clamp((z - D.z1 + 0.5) / 0.5, 0, 1), 2) + 0.17 * Math.pow(clamp((D.z0 + 0.42 - z) / 0.42, 0, 1), 1.6);
    for (const [ax, r] of axles) {
      const R = r + 0.05,
        d = z - ax;
      if (Math.abs(d) < R) y = Math.max(y, r + Math.sqrt(R * R - d * d));
    }
    if (D.cutoff && z < D.axR) y = Math.max(y, D.cutoff + 0.03 * clamp((-1.68 - z) / 0.6, 0, 1));
    return y;
  };
  // the arches swell out towards the wheels, the doors are drawn in between them
  const swell = (z, y) => {
    let d = 9;
    for (const [ax, r] of axles) d = Math.min(d, Math.hypot(z - ax, y - r) - r - 0.05);
    return (
      D.lip * (1 - smooth(0.01, 0.15, d)) * (1 - smooth(-0.05, 0.03, y - Sf(z))) -
      D.scallop *
        smooth(D.axF - D.rF - 0.1, D.axF - D.rF - 0.5, z) *
        smooth(D.axR + D.rR + 0.06, D.axR + D.rR + 0.2, z) *
        smooth(0.7, 0.6, y) *
        smooth(0.2, 0.36, y)
    );
  };
  // half section at z, from the centreline over the shoulder down to the sill
  const NC = low ? 20 : 30,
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
      ).map(([x, y], k) => [k ? x + swell(z, y) : x, y]);
    };
  // the ends of the car: `real` moves a point from the plain sections to where it is on the car
  const ends = [
      [D.tail, D.z0, 1],
      [D.nose, D.z1, -1],
    ].map(([e, z0, d]) => {
      const f = curve(e.face);
      return { ...e, z0, d, off: (x, y) => f(y) - d * e.bow * (1 - Math.min(1, (x / Wf(z0)) ** 2)) };
    }),
    real = (x, y, z) => {
      for (const e of ends) {
        const k = smooth(0.45, 0, (z - e.z0) * e.d);
        if (k) z += k * (e.z - e.z0 + e.off(x, y));
      }
      return z;
    };
  // a place on the flank, given by its distance x from the centreline, its height y (the outermost point there) or a:
  // a: distance round the section, p: where it is on the car, n: which way the skin faces (left side)
  const spot = (z, { x, y, a: arc }) => {
    const find = (z) => {
        const q = sect(z);
        let a = 0,
          hit = null;
        for (let k = 1; k < q.length; k++) {
          const [x0, y0] = q[k - 1],
            [x1, y1] = q[k],
            l = Math.hypot(x1 - x0, y1 - y0),
            t = arc !== undefined ? (arc - a) / l : x !== undefined ? (x - x0) / (x1 - x0 || 1e-9) : (y - y0) / (y1 - y0 || 1e-9);
          if (t >= 0 && t <= 1 && (y === undefined || x0 > Wf(z) * 0.6))
            hit ||= { a: a + l * t, x: mix(x0, x1, t), y: mix(y0, y1, t), u: [(x1 - x0) / l, (y1 - y0) / l] };
          a += l;
        }
        return hit || { a, x: q[q.length - 1][0], y: q[q.length - 1][1], u: [0, -1] };
      },
      h = find(z),
      f = find(z + 0.01),
      b = find(z - 0.01),
      P = [h.x, h.y, real(h.x, h.y, z)],
      w = [f.x - b.x, f.y - b.y, real(f.x, f.y, z + 0.01) - real(b.x, b.y, z - 0.01)],
      n = [-h.u[1] * w[2], h.u[0] * w[2], h.u[1] * w[0] - h.u[0] * w[1]],
      l = Math.hypot(...n) || 1;
    return { a: h.a, p: P, n: n.map((v) => v / l) };
  };
  // height of the painted skin at a distance x from the centreline
  const skin = (z, x) => {
    const q = sect(z);
    for (let k = 1; k < q.length; k++)
      if (q[k][0] >= x) return mix(q[k - 1][1], q[k][1], (x - q[k - 1][0]) / Math.max(1e-4, q[k][0] - q[k - 1][0]));
    return Hf(z);
  };
  // cabin: half sections from the roof centreline down to the waist
  const C = D.cab,
    bf = curve(C.base),
    rf = curve(C.roof),
    NG = 14,
    cz = [];
  for (let z = C.z0; z < C.z1; z += 0.05) cz.push(z);
  cz.push(C.z1);
  const cabin = (z) => {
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
      // the lower edge leans away from the glass at both ends
      const f = (k - 7) / (NG - 7),
        front = clamp((z + 0.35) / 0.5, 0, 1) * clamp((C.z1 - z) / 0.42, 0, 1),
        rear = clamp((-0.6 - z) / 0.5, 0, 1) * clamp((z - C.z0) / 0.4, 0, 1),
        z2 = z + f * (0.3 * front - 0.16 * rear);
      return [mix(x, bf(z2), f * f), k === NG ? skin(z2, bf(z2)) - 0.022 : y, z2];
    });
  };
  return (memo[slot] = { D, gt, Wf, Hf, Sf, Z, NC, arch, sect, ends, real, spot, skin, C, bf, rf, NG, cz, cabin });
}

// superellipse ring from the bottom, up the left side (x > 0), over the top and back
export const ring = (cx, cy, a, b, n, k = 22) => {
  const p = [];
  for (let i = 0; i <= k; i++) {
    const t = -Math.PI / 2 + (Math.PI * 2 * i) / k,
      c = Math.cos(t),
      s = Math.sin(t);
    p.push([cx + Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * a, cy + Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * b]);
  }
  return p;
};
export function formulaShape() {
  if (memo.formula) return memo.formula;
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
    ]),
    et = curve([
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
  // all three return half sections with x >= 0, starting at the top (or the inner top edge) and running down the outside
  const tub = (z) => {
    const p = ring(0, Yc(z), A(z), B(z), 2.7, 28).slice(0, 15).reverse();
    p[0][0] = p[14][0] = 0;
    return p;
  };
  const cover = (z) => {
    const h = et(z),
      w = ew(z),
      t = tw(z),
      y0 = 0.3;
    return spline(
      [
        [w, y0],
        [w, y0 + 0.12],
        [mix(w, t, 0.55), mix(y0, h, 0.55)],
        [t * 1.05, h - 0.09],
        [t * 0.8, h - 0.02],
        [0, h],
      ],
      14,
    ).reverse();
  };
  // ring index 0 is the inner side; 24 steps over the top, down the outside, along the floor and back
  const pod = (z) => {
    const r = ring(0, 0.075 + sh(z), sw(z), sh(z), 3.4, 24).map(([x, y]) => [sx(z) + x, y]),
      o = [];
    for (let i = 0; i <= 24; i++) o.push(r[(18 - i + 24) % 24]);
    return o;
  };
  return (memo.formula = { A, B, Yc, et, tub, cover, pod, tubZ: [-0.8, 2.35], coverZ: [-1.9, -0.48], podZ: [-1.55, 0.42] });
}
