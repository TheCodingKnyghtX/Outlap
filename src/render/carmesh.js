// Procedural car bodies: lofted shells with cut wheel arches, cockpit, wheels.
// Mesh space: x left, y up from the ground, z forward, origin under the CG.
import { THREE, clamp, mix, col, merge, tint, box, cyl, canvasTex } from './shared.js';

export const LIVERIES = [
  { id: 'petrol', name: 'Petrol and yellow', base: '#123c4e', a: '#f2c11d', b: '#eef0ea', num: '#eef0ea' },
  { id: 'chalk', name: 'Chalk and red', base: '#e9e7de', a: '#c12a1d', b: '#1d2a33', num: '#1d2a33' },
  { id: 'papaya', name: 'Tangerine and slate', base: '#e8651a', a: '#22303a', b: '#f1efe6', num: '#f1efe6' },
  { id: 'racing', name: 'Dark green and cream', base: '#143d2b', a: '#e9dfc0', b: '#b98a2e', num: '#e9dfc0' },
  { id: 'violet', name: 'Plum and mint', base: '#3a1f4d', a: '#8fd9c0', b: '#f0eff3', num: '#f0eff3' },
];
const curve = (pts) => {
  // monotone cubic through [z, value]
  pts = pts.slice().sort((a, b) => a[0] - b[0]);
  const n = pts.length,
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2]);
  return (z) => {
    if (z <= pts[0][0]) return pts[0][1];
    if (z >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0;
    while (z > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0],
      t = (z - pts[i][0]) / h,
      t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
};
const spline = (P, n) => {
  const o = [],
    m = P.length - 1;
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * m,
      k = Math.min(m - 1, Math.floor(u)),
      t = u - k,
      a = P[Math.max(0, k - 1)],
      b = P[k],
      c = P[k + 1],
      d = P[Math.min(m, k + 2)];
    const f = (q) =>
      0.5 *
      (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
    o.push([f(0), f(1)]);
  }
  return o;
};
// build an indexed grid from rows of points; pick(row, col) chooses which bucket a quad goes to
function grid(rows, uv, pick, flip) {
  const nr = rows.length,
    nc = rows[0].length,
    P = [],
    T = [];
  for (let r = 0; r < nr; r++)
    for (let c = 0; c < nc; c++) {
      P.push(...rows[r][c]);
      T.push(...uv(r, c));
    }
  const B = {};
  for (let r = 0; r < nr - 1; r++)
    for (let c = 0; c < nc - 1; c++) {
      const k = pick ? pick(r, c) : 'a';
      if (!k) continue;
      const o = r * nc + c,
        I = (B[k] ||= []);
      if (flip) I.push(o, o + 1, o + nc, o + 1, o + nc + 1, o + nc);
      else I.push(o, o + nc, o + 1, o + 1, o + nc, o + nc + 1);
    }
  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  full.setIndex([].concat(...Object.values(B)));
  full.computeVertexNormals();
  const out = {};
  for (const k in B) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(full.attributes.normal.array.slice(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    g.setIndex(B[k]);
    out[k] = g;
  }
  return out;
}
const mirrorX = (g) => {
  const h = g.clone(),
    P = h.attributes.position,
    N = h.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    P.setX(i, -P.getX(i));
    if (N) N.setX(i, -N.getX(i));
  }
  const I = h.index.array;
  for (let i = 0; i < I.length; i += 3) {
    const t = I[i];
    I[i] = I[i + 1];
    I[i + 1] = t;
  }
  return h;
};
const tube = (a, b, r, n = 6) => {
  const A = new THREE.Vector3(...a),
    B = new THREE.Vector3(...b),
    L = A.distanceTo(B),
    g = new THREE.CylinderGeometry(r, r, L, n, 1);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate(...a);
  return g;
};
// aerofoil slab across the car
const foil = (span, chord, th, ang, x, y, z, curveUp = 0.12, n = 9) => {
  const rows = [],
    sec = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    sec.push([(0.5 - u) * chord, th * 1.3 * Math.sqrt(u) * (1 - u) * 1.9 - curveUp * chord * 4 * u * (1 - u)]);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    sec.push([(0.5 - u) * chord, -th * 0.35 * Math.sqrt(u) * (1 - u) - curveUp * chord * 4 * u * (1 - u) - 0.003]);
  }
  const c = Math.cos(ang),
    s = Math.sin(ang);
  for (const e of [-1, 1]) rows.push(sec.map(([a, b]) => [x + (e * span) / 2, y + b * c - a * s, z + a * c + b * s]));
  return grid(rows, (r, k) => [r, k / sec.length], null, false).a;
};
const shape2 = (pts, depth, plane) => {
  const s = new THREE.Shape();
  pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  if (plane === 'yz') {
    g.rotateY(-Math.PI / 2);
    g.translate(depth / 2, 0, 0);
  }
  if (plane === 'xz') {
    g.rotateX(Math.PI / 2);
  }
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', g.attributes.position);
  h.setAttribute('normal', g.attributes.normal);
  h.setAttribute('uv', g.attributes.uv);
  h.setIndex([...Array(g.attributes.position.count).keys()]);
  return h;
};
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => {
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};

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
function liveryTex(L, kind, num) {
  const Wd = 2048,
    Hd = 1024;
  return canvasTex(
    Wd,
    Hd,
    (g) => {
      g.fillStyle = L.base;
      g.fillRect(0, 0, Wd, Hd);
      const F = (w, s) => `${w} ${s}px Archivo, Arial, sans-serif`;
      // u runs tail to nose; v runs bonnet centre to sill, one half per side
      for (const side of [0, 1]) {
        g.save();
        if (side) {
          g.translate(0, Hd);
          g.scale(1, -1);
        }
        g.fillStyle = L.a; // a sash that climbs from the front arch over the tail
        g.beginPath();
        g.moveTo(0, 512);
        g.lineTo(0, 300);
        g.lineTo(560, 300);
        g.lineTo(1080, 430);
        g.lineTo(2048, 452);
        g.lineTo(2048, 512);
        g.closePath();
        g.fill();
        g.fillStyle = L.b;
        g.beginPath();
        g.moveTo(0, 288);
        g.lineTo(565, 288);
        g.lineTo(1086, 418);
        g.lineTo(2048, 440);
        g.lineTo(2048, 448);
        g.lineTo(1080, 428);
        g.lineTo(560, 298);
        g.lineTo(0, 298);
        g.fill();
        g.fillStyle = L.a;
        g.fillRect(0, 0, Wd, 46);
        g.fillStyle = L.b;
        g.fillRect(0, 50, Wd, 9);
        g.strokeStyle = 'rgba(0,0,0,.55)';
        g.lineWidth = 3;
        g.beginPath(); // shut lines
        const X = (z) => ((z - KZ[kind][0]) / (KZ[kind][1] - KZ[kind][0])) * Wd;
        for (const z of [0.52, -0.52]) {
          g.moveTo(X(z), 235);
          g.lineTo(X(z) - (z < 0 ? 12 : -6), 492);
        }
        g.moveTo(X(-0.52), 490);
        g.lineTo(X(0.52), 490);
        g.moveTo(X(0.86), 0);
        g.lineTo(X(0.8), 200);
        g.lineTo(X(1.72), 190);
        g.lineTo(X(1.95), 170);
        g.moveTo(X(-1.72), 0);
        g.lineTo(X(-1.72), 190);
        g.stroke();
        g.restore();
        const word = (txt, x, y, size, fill, wgt = 800, wide = 1) => {
          g.save();
          g.translate(x, side ? Hd - y : y);
          g.scale((side ? 1 : -1) * wide, side ? -1 : 1);
          g.fillStyle = fill;
          g.font = F(wgt, size);
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(txt, 0, size * 0.06);
          g.restore();
        };
        const nx = X(0.02),
          ny = 372;
        g.fillStyle = L.num;
        g.beginPath();
        g.ellipse(nx, side ? Hd - ny : ny, 86, 60, 0, 0, 7);
        g.fill();
        word(num, nx, ny, 92, L.num === L.base ? L.a : L.base, 800, 1.18);
        word('Norbrook', X(0.74), 318, 24, L.b, 700, 1.3);
        word('Outlap', X(kind === 'gt' ? -1.97 : -1.92), 384, 27, L.base, 800, 1.4);
        word('Halden Oil', X(0.02), 462, 26, L.b, 700, 1.3);
      }
    },
    { aniso: 8 },
  );
}
const KZ = { gt: [-2.28, 2.42], club: [-2.2, 2.1], formula: [-1.95, 2.35] };

function formulaTex(L, num) {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = L.base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = L.a;
    g.fillRect(0, 0, w, 26);
    g.fillRect(0, h - 26, w, 26);
    g.fillStyle = L.b;
    g.fillRect(0, 26, w, 7);
    g.fillRect(0, h - 33, w, 7);
    for (const s of [0, 1]) {
      const Y = (v) => (s ? h - v : v);
      g.fillStyle = L.a;
      g.beginPath();
      g.moveTo(0, Y(120));
      g.lineTo(420, Y(200));
      g.lineTo(560, Y(330));
      g.lineTo(560, Y(390));
      g.lineTo(0, Y(390));
      g.fill();
      g.save();
      g.translate(300, Y(205));
      g.scale(s ? 1 : -1, s ? -1 : 1);
      g.fillStyle = L.num;
      g.font = '800 74px Archivo, Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(num, 0, 0);
      g.restore();
    }
  });
}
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

function wheelMesh(r, w, spec, i, M, comp) {
  const front = i < 2,
    out = i % 2 === 0 ? 1 : -1,
    g = new THREE.Group(),
    spin = new THREE.Group(),
    open = spec.dims.open,
    rim = open ? r * 0.55 : r * 0.735,
    hw = w / 2;
  const pr = [
    [rim, -hw * 0.94],
    [rim + 0.012, -hw * 0.99],
    [r - 0.045, -hw],
    [r - 0.016, -hw * 0.95],
    [r - 0.004, -hw * 0.84],
    [r, -hw * 0.6],
    [r, hw * 0.6],
    [r - 0.004, hw * 0.84],
    [r - 0.016, hw * 0.95],
    [r - 0.045, hw],
    [rim + 0.012, hw * 0.99],
    [rim, hw * 0.94],
  ].map((p) => new THREE.Vector2(p[0], p[1]));
  const ty = new THREE.LatheGeometry(pr, 40);
  ty.rotateZ((-Math.PI / 2) * out);
  const tm = new THREE.Mesh(ty, M.tyre);
  tm.castShadow = true;
  spin.add(tm);
  // compound band on the outer sidewall
  const band = new THREE.RingGeometry(rim + (r - rim) * 0.42, rim + (r - rim) * 0.62, 40, 1);
  band.rotateY((Math.PI / 2) * out);
  band.translate(out * (hw + 0.0025), 0, 0);
  const bm = new THREE.Mesh(band, M.band);
  spin.add(bm);
  const parts = [],
    barrel = new THREE.CylinderGeometry(rim * 0.985, rim * 0.985, w * 0.92, 32, 1, true);
  barrel.rotateZ(Math.PI / 2);
  const bar = new THREE.Mesh(barrel, M.rimIn);
  spin.add(bar);
  const lip = new THREE.TorusGeometry(rim * 0.965, 0.011, 6, 40);
  lip.rotateY(Math.PI / 2);
  lip.translate(out * hw * 0.9, 0, 0);
  parts.push(lip);
  const n = open ? 7 : spec.id === 'club' ? 5 : 10;
  for (let k = 0; k < n; k++)
    for (const s of open ? [0] : spec.id === 'club' ? [-0.17, 0.17] : [-0.085, 0.085]) {
      const L = rim * 0.9,
        sp = box(0.022, L, open ? 0.042 : 0.026, 0, L / 2 + 0.03, 0);
      const P = sp.attributes.position;
      for (let a = 0; a < P.count; a++) {
        const y = P.getY(a) / L;
        P.setX(a, P.getX(a) + out * (hw * (0.62 + 0.24 * y)));
        P.setZ(a, P.getZ(a) * (1.25 - 0.35 * y) + s * y * rim * 0.95);
      }
      sp.rotateX((k / n) * Math.PI * 2);
      parts.push(sp);
    }
  const hub = new THREE.CylinderGeometry(0.05, 0.062, 0.05, 14);
  hub.rotateZ(Math.PI / 2);
  hub.translate(out * hw * 0.66, 0, 0);
  parts.push(hub);
  const nut = new THREE.CylinderGeometry(0.03, 0.034, 0.05, 6);
  nut.rotateZ(Math.PI / 2);
  nut.translate(out * hw * 0.8, 0, 0);
  const rm = new THREE.Mesh(merge(parts), M.rim);
  rm.castShadow = !open;
  spin.add(rm);
  spin.add(new THREE.Mesh(nut, M.nut));
  const disc = new THREE.CylinderGeometry(rim * 0.74, rim * 0.74, 0.03, 32);
  disc.rotateZ(Math.PI / 2);
  disc.translate(out * hw * 0.1, 0, 0);
  const dm = new THREE.MeshStandardMaterial({
    color: '#4d4f51',
    metalness: 0.6,
    roughness: 0.45,
    emissive: '#ff4a10',
    emissiveIntensity: 0,
  });
  spin.add(new THREE.Mesh(disc, dm));
  const cal = new THREE.Mesh(at(box(0.075, rim * 0.62, 0.08), out * hw * 0.1, 0.0, (front ? -1 : 1) * rim * 0.7), M.cal);
  g.add(spin, cal);
  g.userData = { spin, disc: dm, r, tyre: tm, band: bm };
  return g;
}
function steeringWheel(M, open) {
  const G = new THREE.Group(),
    p = [],
    R = open ? 0.125 : 0.158;
  const pts = [];
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * Math.PI * 2,
      y = Math.sin(a) * R * (open ? 0.72 : 1),
      x = Math.cos(a) * R;
    pts.push(new THREE.Vector3(x, Math.max(y, -R * (open ? 0.6 : 0.78)) * (y > 0 && open ? 0.8 : 1), 0));
  }
  p.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 60, 0.0165, 8, true));
  p.push(box(R * 1.86, 0.045, 0.016, 0, 0, 0.004), box(0.135, 0.105, 0.03, 0, 0, 0.002));
  const m = new THREE.Mesh(merge(p), M.grip);
  G.add(m);
  const bt = [];
  const C = ['#d8291f', '#2aa35a', '#f2c417', '#2b6fd6'];
  for (let k = 0; k < 8; k++)
    bt.push(
      tint(
        at(
          new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 10),
          (k % 2 ? 1 : -1) * 0.052,
          0.036 - Math.floor(k / 2) * 0.024,
          -0.017,
          Math.PI / 2,
        ),
        C[k % 4],
      ),
    );
  G.add(new THREE.Mesh(merge(bt), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })));
  // gloves
  const gl = [];
  for (const s of [-1, 1]) {
    gl.push(at(new THREE.SphereGeometry(0.043, 12, 10).scale(0.72, 1.2, 0.95), s * R * 1.01, 0.012, -0.012));
    for (let k = 0; k < 4; k++)
      gl.push(at(new THREE.SphereGeometry(0.0135, 8, 6).scale(1.7, 0.85, 1), s * (R - 0.012), 0.042 - k * 0.021, 0.022));
    gl.push(
      tube([s * R * 1.04, -0.014, -0.022], [s * (R + 0.018), -0.052, -0.066], 0.03, 14),
      at(new THREE.SphereGeometry(0.03, 14, 10), s * (R + 0.018), -0.052, -0.066),
    );
  }
  const gm = new THREE.Mesh(merge(gl), M.glove);
  G.add(gm);
  return G;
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
    // cockpit
    const ey = D.eye,
      dz = D.dash,
      dy = Hf(dz) - 0.045;
    const I = (g, m) => {
      const k = new THREE.Mesh(g, m);
      k.castShadow = false;
      interior.add(k);
      return k;
    };
    I(at(box(1.36, 0.05, 0.42), 0, dy, dz + 0.1, 0.06), M.inner);
    I(at(box(1.36, 0.2, 0.03), 0, dy - 0.11, dz - 0.1, -0.2), M.inner);
    I(at(box(0.52, 0.09, 0.16), ey[0], dy + 0.02, dz - 0.02, 0.05), M.inner);
    I(at(box(0.23, 0.125, 0.02), ey[0], dy + 0.052, dz - 0.112), M.black);
    I(at(box(0.26, 0.3, 0.8), 0, 0.45, 0.0), M.inner);
    I(at(box(1.5, 0.04, 2.0), 0, 0.2, -0.4), M.inner);
    const seat = (x) => [
      at(box(0.42, 0.12, 0.5), x, 0.36, ey[2] - 0.02),
      at(box(0.46, 0.72, 0.12), x, 0.68, ey[2] - 0.3, -0.22),
      at(box(0.24, 0.2, 0.1), x, 1.0 + (gt ? -0.03 : 0.02), ey[2] - 0.36, -0.15),
    ];
    I(merge(seat(ey[0])), M.black);
    if (!gt) I(merge(seat(-ey[0])), M.black);
    const cage = [];
    for (const s of [1, -1])
      cage.push(
        tube([s * 0.66, 0.35, 0.4], [s * 0.655, 0.9, 0.36], 0.016, 8),
        tube([s * 0.655, 0.9, 0.36], [s * 0.55, rf(-0.12) - 0.05, -0.12], 0.016, 8),
        tube([s * 0.53, rf(-0.12) - 0.06, -0.12], [s * 0.53, rf(-0.75) - 0.06, -0.75], 0.02, 8),
        tube([s * 0.53, rf(-0.75) - 0.06, -0.75], [s * 0.62, 0.35, -0.8], 0.02, 8),
        tube([s * 0.6, 0.42, -0.76], [s * 0.62, 0.62, 0.36], 0.018, 8),
      );
    cage.push(
      tube([-0.55, rf(-0.12) - 0.05, -0.12], [0.55, rf(-0.12) - 0.05, -0.12], 0.017, 8),
      tube([-0.53, rf(-0.75) - 0.06, -0.75], [0.53, rf(-0.75) - 0.06, -0.75], 0.02, 8),
      tube([-0.53, rf(-0.75) - 0.08, -0.76], [0.6, 0.45, -0.8], 0.018, 8),
    );
    I(merge(cage), new THREE.MeshStandardMaterial({ color: gt ? '#b9bdbf' : '#22272b', roughness: 0.5, metalness: 0.4 }));
    out.eye = ey;
    out.wheelPos = [ey[0], dy - 0.128, dz - 0.19];
    out.wheelTilt = -0.34;
    out.dashPos = [ey[0], dy + 0.052, dz - 0.124];
    out.dashTilt = -0.05;
    if (spec.gearbox === 'manual') {
      const lv = new THREE.Group();
      lv.position.set(0.04, 0.6, 0.02);
      const k = new THREE.Mesh(
        merge([tube([0, 0, 0], [0, 0.17, -0.01], 0.008), at(new THREE.SphereGeometry(0.026, 14, 10), 0, 0.185, -0.01)]),
        M.metal,
      );
      lv.add(k);
      interior.add(lv);
      out.lever = lv;
    }
  } else formula(out, add, M, spec, interior, L);

  // driver
  {
    const e = out.eye,
      d = new THREE.Group();
    body.add(d);
    out.driver = d;
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.135, 22, 16).scale(0.92, 1, 1.08), M.helmet);
    h.position.set(e[0], e[1] - 0.005, e[2] - 0.05);
    const v = new THREE.Mesh(
      new THREE.SphereGeometry(0.138, 22, 10, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.36, Math.PI * 0.24).scale(0.93, 1, 1.09),
      M.visor,
    );
    v.position.copy(h.position);
    const st = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.012, 6, 28), M.acc);
    st.rotation.y = Math.PI / 2;
    st.position.copy(h.position);
    const sh = new THREE.Mesh(at(new THREE.SphereGeometry(0.2, 16, 12).scale(1.15, 1.0, 0.72), e[0], e[1] - 0.33, e[2] - 0.1), M.glove);
    d.add(h, v, st, sh);
    for (const m of d.children) m.castShadow = !open || m === h;
    out.head = h;
  }
  const sw = steeringWheel(M, open),
    sg = new THREE.Group();
  sg.position.set(...out.wheelPos);
  sg.rotation.x = out.wheelTilt;
  sg.add(sw);
  interior.add(sg);
  out.steer = sw;
  {
    // dash display
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 192;
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(open ? 0.105 : 0.2, open ? 0.0525 : 0.1),
      new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }),
    );
    if (open) {
      m.position.set(0, 0.018, -0.0175);
      m.rotation.y = Math.PI;
      sw.add(m);
    } else {
      m.position.set(...out.dashPos);
      m.rotation.set(-out.dashTilt, Math.PI, 0);
      interior.add(m);
    }
    out.dash = { c, g: c.getContext('2d'), tx };
  }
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

function formula(out, add, M, spec, interior, L) {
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
  out.eye = [0, 0.765, -0.165];
  out.wheelPos = [0, 0.612, 0.24];
  out.wheelTilt = -0.2;
  const d = new THREE.Mesh(at(box(0.36, 0.05, 0.1), 0, 0.585, 0.34), M.inner);
  interior.add(d);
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
