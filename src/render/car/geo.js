// Shape-building helpers shared by every car part.
// Mesh space: x left, y up from the ground, z forward, origin under the CG.
import { THREE } from '../shared.js';

export const curve = (pts) => {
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
export const spline = (P, n) => {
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
// drop the vertices no triangle uses
export function compact(g, keep) {
  const I = g.index.array,
    n = g.attributes.position.count,
    to = new Int32Array(n).fill(-1);
  let k = 0;
  for (let i = 0; i < I.length; i++) if (to[I[i]] < 0) to[I[i]] = k++;
  // keep: remember which grid point each vertex was
  if (keep) {
    g.userData.at = new Int32Array(k);
    for (let i = 0; i < n; i++) if (to[i] >= 0) g.userData.at[to[i]] = i;
  }
  if (k === n) return g;
  for (const name in g.attributes) {
    const a = g.attributes[name],
      s = a.itemSize,
      o = new Float32Array(k * s);
    for (let i = 0; i < n; i++) if (to[i] >= 0) for (let j = 0; j < s; j++) o[to[i] * s + j] = a.array[i * s + j];
    g.setAttribute(name, new THREE.BufferAttribute(o, s));
  }
  g.setIndex(Array.from(I, (i) => to[i]));
  return g;
}
// build an indexed grid from rows of points; pick(row, col) chooses which bucket a quad goes to
export function grid(rows, uv, pick, flip, keep) {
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
  // halves meet on the centreline: level the normal there so no crease shows
  const fn = full.attributes.normal.array;
  for (let i = 0; i < P.length; i += 3)
    if (Math.abs(P[i]) < 1e-6 && Math.abs(fn[i]) < 0.7) {
      const l = Math.hypot(fn[i + 1], fn[i + 2]) || 1;
      fn[i] = 0;
      fn[i + 1] /= l;
      fn[i + 2] /= l;
    }
  const out = {};
  for (const k in B) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(full.attributes.normal.array.slice(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    g.setIndex(B[k]);
    out[k] = compact(g, keep);
  }
  return out;
}
export const mirrorX = (g) => {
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
export const tube = (a, b, r, n = 6) => {
  const A = new THREE.Vector3(...a),
    B = new THREE.Vector3(...b),
    L = A.distanceTo(B),
    g = new THREE.CylinderGeometry(r, r, L, n, 1);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate(...a);
  return g;
};
// aerofoil slab across the car; side 'top' or 'back' gives just that face, with uv = [across, along the chord]
export const foil = (span, chord, th, ang, x, y, z, curveUp = 0.12, n = 9, side) => {
  const rows = [];
  let sec = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    sec.push([(0.5 - u) * chord, th * 1.3 * Math.sqrt(u) * (1 - u) * 1.9 - curveUp * chord * 4 * u * (1 - u)]);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    sec.push([(0.5 - u) * chord, -th * 0.35 * Math.sqrt(u) * (1 - u) - curveUp * chord * 4 * u * (1 - u) - 0.003]);
  }
  if (side) sec = side === 'top' ? sec.slice(0, n + 1) : sec.slice(n);
  const c = Math.cos(ang),
    s = Math.sin(ang);
  for (const e of [-1, 1]) rows.push(sec.map(([a, b]) => [x + (e * span) / 2, y + b * c - a * s, z + a * c + b * s]));
  return grid(rows, (r, k) => [r, k / (sec.length - 1)], null, false).a;
};
export const shape2 = (pts, depth, plane) => {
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
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => {
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};

// Collects parts and gives back one geometry per material, so detail costs triangles and not draw calls.
// Every part keeps its place in `segs`, which is what crash damage works on (see damage.js):
//   v0, v1, i0, i1  its vertices and indices
//   a               anchor: a small part moves rigidly with this point of the skin instead of being bent
//   frail           it breaks off when the anchor has moved too far
export function join(list) {
  let nv = 0,
    ni = 0,
    color = false,
    surf = false;
  for (const { g } of list) {
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
    color ||= !!g.attributes.color;
    surf ||= !!g.attributes.surf;
  }
  const P = new Float32Array(nv * 3),
    N = new Float32Array(nv * 3),
    T = new Float32Array(nv * 2),
    C = color ? new Float32Array(nv * 3).fill(1) : null,
    S = surf ? new Float32Array(nv * 4) : null,
    I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni),
    segs = [];
  let v = 0,
    k = 0;
  for (const { g, anchor, frail, tag } of list) {
    const A = g.attributes,
      n = A.position.count;
    if (!A.normal) g.computeVertexNormals();
    P.set(A.position.array.subarray(0, n * 3), v * 3);
    N.set(g.attributes.normal.array.subarray(0, n * 3), v * 3);
    if (A.uv) T.set(A.uv.array.subarray(0, n * 2), v * 2);
    if (C && A.color) C.set(A.color.array.subarray(0, n * 3), v * 3);
    if (S && A.surf) S.set(A.surf.array.subarray(0, n * 4), v * 4);
    const i0 = k;
    if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v;
    else for (let i = 0; i < n; i++) I[k++] = i + v;
    segs.push({ v0: v, v1: v + n, i0, i1: k, a: anchor || null, frail: !!frail, tag });
    v += n;
    g.dispose();
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(P, 3));
  o.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  o.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  if (C) o.setAttribute('color', new THREE.BufferAttribute(C, 3));
  if (S) o.setAttribute('surf', new THREE.BufferAttribute(S, 4));
  o.setIndex(new THREE.BufferAttribute(I, 1));
  o.userData.segs = segs;
  return o;
}
// a second geometry over the same vertices with only the parts carrying one of these tags (the dark inside of a shell)
// keep(z) can leave out what nobody can look into
export function sharing(g, tags, keep) {
  const I = [],
    J = g.index.array,
    P = g.attributes.position;
  for (const s of g.userData.segs)
    if (tags.includes(s.tag)) for (let i = s.i0; i < s.i1; i += 3) if (!keep || keep(P.getZ(J[i]))) I.push(J[i], J[i + 1], J[i + 2]);
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', g.attributes.position);
  o.setAttribute('normal', g.attributes.normal);
  o.setAttribute('uv', g.attributes.uv);
  o.setIndex(I);
  return o;
}
