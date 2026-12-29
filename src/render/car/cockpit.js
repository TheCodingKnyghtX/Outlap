// Everything the driver sees and touches: dashboards, seats, steering wheels, gloves, helmet.
// Units are metres in the car's own mesh space. `out` carries the anchor points the game reads:
//   eye, wheelPos, wheelTilt, steer (group that turns), dash {c, g, tx}, lever, driver, head
import { THREE, U, merge, tint, box } from '../shared.js';
import { tube, at, mirrorX, grid } from './geo.js';
import { gloveGeo, helmetGeo, dress, join } from '../skin.js';
import { trimMat } from './trim.js';

export function coupeCockpit({ out, M, D, Hf, rf, gt, spec, interior }) {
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
}

export function formulaCockpit({ out, M, spec, interior }) {
  out.eye = [0, 0.765, -0.165];
  out.wheelPos = [0, 0.612, 0.24];
  out.wheelTilt = -0.2;
  const d = new THREE.Mesh(at(box(0.36, 0.05, 0.1), 0, 0.585, 0.34), M.inner);
  interior.add(d);
}

// gloves are the same for every car and livery, so their shape is worked out once
const GLOVES = {};
const glove = (pose, r, level) =>
  (GLOVES[pose + r + level] ||= gloveGeo({ pose, r, cell: level > 1 ? 0.0038 : level > 0 ? 0.005 : 0.0085, seams: level > 0 }));
// colours of the driver's kit, by part number (see GLOVE and HELMET in skin.js)
export const gloveLook = (L) => [
  [L.glove || '#25313a', 0.9],
  ['#33393d', 0.75],
  [L.a, 0.7],
  ['#161c21', 0.85],
  [L.trim || '#d9d6cc', 0.8],
];
export const helmetLook = (L) => [
  [L.b, 0.3],
  [L.a, 0.3],
  ['#0b0d0f', 0.06, 0.7],
  [L.a, 0.4],
  ['#0c0d0e', 0.8],
  ['#9aa0a4', 0.35, 0.9],
];
// a race suit sleeve from inside the cuff at `a` to the elbow at `b`, with the folds that cloth makes
export function sleeveGeo(a, b, r0 = 0.027, r1 = 0.047, n = 26, m = 18) {
  const A = new THREE.Vector3(...a),
    d = new THREE.Vector3(...b).sub(A),
    len = d.length(),
    t = d.clone().normalize(),
    u = new THREE.Vector3(0, 1, 0).cross(t).normalize(),
    v = t.clone().cross(u),
    rows = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      row = [];
    for (let j = 0; j <= m; j++) {
      const q = (j / m) * Math.PI * 2,
        w = f * (1 - f) * 4,
        fold =
          Math.sin(f * 21 + 1.6 * Math.sin(q) + 0.8 * Math.sin(q * 2 + f * 5)) * 0.0021 * w +
          Math.sin(f * 47 + 2 * Math.cos(q + 1)) * 0.0009 * w,
        r = r0 + (r1 - r0) * Math.pow(f, 0.8) + fold + 0.004 * w,
        c = Math.cos(q) * r,
        s = Math.sin(q) * r * 0.94;
      row.push([
        A.x + d.x * f + u.x * c + v.x * s,
        A.y + d.y * f + u.y * c + v.y * s - 0.05 * len * w * 0.3,
        A.z + d.z * f + u.z * c + v.z * s,
      ]);
    }
    rows.push(row);
  }
  const g = grid(rows, (i, j) => [j / m, i / n]).a,
    N = g.attributes.normal;
  // close the ring's normals
  for (let i = 0; i <= n; i++) {
    const p = i * (m + 1),
      q = p + m,
      x = N.getX(p) + N.getX(q),
      y = N.getY(p) + N.getY(q),
      z = N.getZ(p) + N.getZ(q),
      l = Math.hypot(x, y, z) || 1;
    N.setXYZ(p, x / l, y / l, z / l);
    N.setXYZ(q, x / l, y / l, z / l);
  }
  return g;
}

function steeringWheel(M, open, L, level) {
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
  // hands: the left one, and its mirror image
  const g = glove('rim', 0.0165, level),
    w = g.wrist,
    d = g.arm,
    left = [
      dress(g.clone(), gloveLook(L)),
      dress(
        sleeveGeo(
          [w[0] + d[0] * 0.052, w[1] + d[1] * 0.052, w[2] + d[2] * 0.052],
          [w[0] + d[0] * 0.33, w[1] + d[1] * 0.33, w[2] + d[2] * 0.33],
        ),
        [[(L.suit || L).base, 0.92]],
      ),
    ];
  for (const k of left) k.translate(R, open ? 0.006 : 0.012, 0);
  const hands = new THREE.Mesh(join([...left, ...left.map(mirrorX)]), M.kit);
  G.add(hands);
  return G;
}

export function driverAndWheel({ out, M, body, interior, open, level = 2 }) {
  M.kit = trimMat();
  M.kitGloss = trimMat({ gloss: level > 0 });
  // driver
  {
    const e = out.eye,
      d = new THREE.Group();
    body.add(d);
    out.driver = d;
    const h = new THREE.Mesh(dress(helmetGeo(Math.min(level, 2)), helmetLook(out.livery)), M.kitGloss);
    h.position.set(e[0], e[1] - 0.005, e[2] - 0.05);
    const sh = new THREE.Mesh(at(new THREE.SphereGeometry(0.2, 16, 12).scale(1.15, 1.0, 0.72), e[0], e[1] - 0.33, e[2] - 0.1), M.glove);
    d.add(h, sh);
    for (const m of d.children) m.castShadow = !open || m === h;
    out.head = h;
  }
  const sw = steeringWheel(M, open, out.livery, level),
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
}

// the live display. G is the Game; T is the lap timer or null in a replay
export function drawDash(G, gear, v, rpm, T) {
  const D = G.model.dash;
  G.dT = (G.dT || 0) + 1;
  if (G.dT % 3 || !D) return;
  const g = D.g,
    s = G.spec,
    f = rpm / s.engine.red;
  g.fillStyle = '#05080a';
  g.fillRect(0, 0, 384, 192);
  const n = 14;
  for (let i = 0; i < n; i++) {
    const on = f > 0.62 + (i / n) * 0.37,
      fl = f > 0.985 && (U.uTime.value * 16) % 1 < 0.5;
    g.fillStyle = fl ? '#3a7bff' : on ? (i < 6 ? '#25c764' : i < 11 ? '#ff4030' : '#3a7bff') : '#1a2024';
    g.fillRect(10 + i * 26.3, 8, 20, 16);
  }
  g.fillStyle = '#f4f6f2';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 118px Archivo, Arial';
  g.fillText(gear === 0 ? 'N' : gear < 0 ? 'R' : gear, 192, 108);
  g.font = '700 46px Archivo, Arial';
  g.fillText(Math.max(0, Math.round(v * (G.cfg.mph ? 2.237 : 3.6))), 64, 70);
  g.fillStyle = '#93a1a6';
  g.font = '600 20px Archivo, Arial';
  g.fillText(G.cfg.mph ? 'mph' : 'km/h', 64, 102);
  if (T?.running) {
    g.fillStyle = '#f4f6f2';
    g.font = '700 30px Archivo, Arial';
    const t = T.t,
      m = Math.floor(t / 60);
    g.fillText(`${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`, 320, 64);
    if (T.delta != null) {
      g.fillStyle = T.delta < 0 ? '#25c764' : '#ff5a48';
      g.font = '700 34px Archivo, Arial';
      g.fillText((T.delta < 0 ? '−' : '+') + Math.abs(T.delta).toFixed(2), 320, 104);
    }
  }
  if (G.car) {
    g.fillStyle = '#93a1a6';
    g.font = '600 20px Archivo, Arial';
    g.fillText(`${G.car.fuel.toFixed(1)} L`, 64, 160);
    g.fillText(G.car.pitLimiter ? 'LIMITER' : `${Math.round(rpm / 10) * 10}`, 320, 160);
  }
  D.tx.needsUpdate = true;
}
