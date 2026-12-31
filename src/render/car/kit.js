// Small parts for the outside of the cars, all drawn with one vertex-coloured material (see trim.js).
import { THREE } from '../shared.js';
import { crease, lean } from './cut.js';

// colour, roughness, metalness, glow
const LOOK = {
  black: ['#0d0e10', 0.55, 0],
  satin: ['#17191b', 0.38, 0.1],
  gloss: ['#08090a', 0.08, 0.2],
  deep: ['#040505', 0.95, 0],
  rubber: ['#131415', 0.92, 0],
  weave: ['#15171a', 0.3, 0.3],
  steel: ['#a4a9ad', 0.26, 0.95],
  cast: ['#5d6266', 0.5, 0.8],
  iron: ['#3c3f42', 0.55, 0.8],
  chrome: ['#dfe4e8', 0.08, 1],
  gold: ['#c99a3a', 0.3, 0.95],
  heat: ['#9a9088', 0.2, 0.95],
  red: ['#c12a1d', 0.45, 0],
  yellow: ['#f2c11d', 0.5, 0],
  white: ['#e9e7de', 0.5, 0],
  amber: ['#d9780e', 0.2, 0],
  blue: ['#2f5f86', 0.3, 0.7],
};
export function dress(g, look, o = {}) {
  const [c, rough, metal, glow = 0] = typeof look === 'string' ? LOOK[look] : look,
    k = new THREE.Color(o.color || c),
    n = g.attributes.position.count,
    C = new Float32Array(n * 3),
    S = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    C.set([k.r, k.g, k.b], i * 3);
    S.set([rough, metal, 0.98, glow], i * 4); // 0.98: open to the whole sky, see trim.js
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(S, 4));
  return g;
}

// skin over a row of rings (each a list of [x, y, z], same length). closed: the ring joins up; cap: fill both ends
export function loft(rings, { closed = true, cap = true, deg = 35, uv } = {}) {
  const n = rings[0].length,
    P = [],
    T = [],
    I = [];
  rings.forEach((r, j) =>
    r.forEach((p, i) => {
      P.push(p[0], p[1], p[2]);
      T.push(...(uv ? uv(j, i, p) : [0, 0]));
    }),
  );
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = j * n + i,
        b = j * n + ((i + 1) % n);
      I.push(a, b, a + n, b, b + n, a + n);
    }
  if (cap && closed) {
    // ends are simple outlines: triangulate them in their own plane
    for (const [j, flip] of [
      [0, true],
      [rings.length - 1, false],
    ]) {
      const f = flatten(rings[j]);
      for (const t of THREE.ShapeUtils.triangulateShape(f, [])) {
        const [a, b, c] = t.map((k) => j * n + k);
        if (flip) I.push(a, c, b);
        else I.push(a, b, c);
      }
    }
  }
  if (cap && closed) {
    // outlines may be given either way round: a solid with negative volume is inside out
    let v = 0;
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3,
        b = I[i + 1] * 3,
        c = I[i + 2] * 3;
      v +=
        P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) +
        P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) +
        P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
    }
    if (v < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  g.setIndex(I);
  return crease(g, deg);
}
// a ring in the plane it lies in, running counterclockwise about that plane's own normal
function flatten(r) {
  const N = new THREE.Vector3(),
    n = r.length;
  for (let i = 0; i < n; i++) {
    const a = r[i],
      b = r[(i + 1) % n];
    N.x += (a[1] - b[1]) * (a[2] + b[2]);
    N.y += (a[2] - b[2]) * (a[0] + b[0]);
    N.z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  N.normalize();
  const U = new THREE.Vector3(Math.abs(N.y) < 0.9 ? 0 : 1, Math.abs(N.y) < 0.9 ? 1 : 0, 0).cross(N).normalize(),
    W = N.clone().cross(U);
  return r.map((p) => new THREE.Vector2(p[0] * U.x + p[1] * U.y + p[2] * U.z, p[0] * W.x + p[1] * W.y + p[2] * W.z));
}
// prism from an outline [[a, b], ...]: place(a, b, t) puts a point in space for t = 0 and 1 (steps for curved ones)
export const prism = (pts, place, { steps = 1, deg = 35, uv } = {}) =>
  loft(
    Array.from({ length: steps + 1 }, (_, j) => pts.map(([a, b]) => place(a, b, j / steps))),
    { deg, uv },
  );
// a bar with a rounded-off box section swept along points; w across `side`, h across the other way
export function sweep(path, w, h, side, { bevel = 0.2, cap = true, deg = 30, taper } = {}) {
  if (lean.on) bevel = 0;
  const V = path.map((p) => new THREE.Vector3(...p)),
    rings = V.map((p, i) => {
      const t = V[Math.min(i + 1, V.length - 1)]
          .clone()
          .sub(V[Math.max(i - 1, 0)])
          .normalize(),
        s = new THREE.Vector3(...(typeof side === 'function' ? side(i / (V.length - 1)) : side)),
        u = s.addScaledVector(t, -s.dot(t)).normalize(),
        v = t.clone().cross(u),
        k = taper ? taper(i / (V.length - 1)) : 1,
        a = (w / 2) * k,
        b = (h / 2) * k,
        e = Math.min(a, b) * bevel * 2,
        q = bevel
          ? [
              [a - e, b],
              [a, b - e],
              [a, -b + e],
              [a - e, -b],
              [-a + e, -b],
              [-a, -b + e],
              [-a, b - e],
              [-a + e, b],
            ]
          : [
              [a, b],
              [a, -b],
              [-a, -b],
              [-a, b],
            ];
      return q.reverse().map(([x, y]) => [p.x + u.x * x + v.x * y, p.y + u.y * x + v.y * y, p.z + u.z * x + v.z * y]);
    });
  return loft(rings, { cap, deg });
}
// round tube through points
export function pipe(path, r, n = 8, { cap = false, seg } = {}) {
  if (lean.on) n = 5;
  const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))),
    m = seg || Math.max(1, (path.length - 1) * 4),
    f = c.computeFrenetFrames(m, false),
    rings = [];
  for (let i = 0; i <= m; i++) {
    const p = c.getPointAt(i / m),
      R = typeof r === 'function' ? r(i / m) : r;
    rings.push(
      Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2,
          x = Math.cos(a) * R,
          y = Math.sin(a) * R,
          N = f.normals[i],
          B = f.binormals[i];
        return [p.x + N.x * x + B.x * y, p.y + N.y * x + B.y * y, p.z + N.z * x + B.z * y];
      }),
    );
  }
  return loft(rings, { cap, deg: 60 });
}
// turned part: profile [[radius, along], ...] about an axis through `o` in direction `d`
export function turned(prof, o, d, n = 16, deg = 35) {
  if (lean.on) n = Math.max(6, Math.round(n * 0.5));
  const D = new THREE.Vector3(...d).normalize(),
    U = new THREE.Vector3(Math.abs(D.y) < 0.9 ? 0 : 1, Math.abs(D.y) < 0.9 ? 1 : 0, 0).cross(D).normalize(),
    W = D.clone().cross(U);
  return loft(
    prof.map(([r, t]) =>
      Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2,
          x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        return [o[0] + U.x * x + W.x * y + D.x * t, o[1] + U.y * x + W.y * y + D.y * t, o[2] + U.z * x + W.z * y + D.z * t];
      }),
    ),
    { cap: false, deg },
  );
}
// box with its edges taken off; size w h d, centre at 0
export function block(w, h, d, e = 0.15) {
  const c = Math.min(w, h, d) * e,
    ring = (z, k) => {
      const x = w / 2 - k,
        y = h / 2 - k,
        q = c;
      return [
        [x - q, -y, z],
        [x, -y + q, z],
        [x, y - q, z],
        [x - q, y, z],
        [-x + q, y, z],
        [-x, y - q, z],
        [-x, -y + q, z],
        [-x + q, -y, z],
      ];
    };
  return loft([ring(-d / 2, c), ring(-d / 2 + c, 0), ring(d / 2 - c, 0), ring(d / 2, c)], { deg: 30 });
}
