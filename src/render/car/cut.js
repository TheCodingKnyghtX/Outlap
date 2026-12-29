// Real openings in the bodywork: an outline is cut out of a surface along its own shape, and what was cut out can come back
// as the floor of the pocket or as a flush cover. Wall and skin share exact edge points, so they bend together in a crash
// and the paint and its highlights are untouched around the opening.
import { THREE } from '../shared.js';

const SKIP = 1e-9;

// A surface is { S: Float32Array of 10 numbers a vertex (position, normal, uv, and the two outline coordinates a, b), I: indices }.
// It comes from geometry g and param(i) -> [a, b].
export function surface(g, param) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    T = g.attributes.uv,
    S = [];
  for (let i = 0; i < P.count; i++)
    S.push([P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), T ? T.getX(i) : 0, T ? T.getY(i) : 0, ...param(i)]);
  return { S, I: Array.from(g.index.array) };
}
const lerp = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
// back to plain geometry; points that fall together are joined again
export function solidify({ S, I }, uv) {
  const seen = new Map(),
    to = new Int32Array(S.length).fill(-1),
    P = [],
    N = [],
    T = [],
    J = [];
  for (const i of I) {
    if (to[i] < 0) {
      const v = S[i],
        key = `${Math.round(v[0] * 2e4)},${Math.round(v[1] * 2e4)},${Math.round(v[2] * 2e4)},${Math.round(v[3] * 50)},${Math.round(v[4] * 50)}`;
      let k = seen.get(key);
      if (k === undefined) {
        seen.set(key, (k = P.length / 3));
        const l = Math.hypot(v[3], v[4], v[5]) || 1;
        P.push(v[0], v[1], v[2]);
        N.push(v[3] / l, v[4] / l, v[5] / l);
        T.push(...(uv ? uv(v) : [v[6], v[7]]));
      }
      to[i] = k;
    }
    J.push(to[i]);
  }
  const K = [];
  for (let i = 0; i < J.length; i += 3)
    if (J[i] !== J[i + 1] && J[i + 1] !== J[i + 2] && J[i] !== J[i + 2]) K.push(J[i], J[i + 1], J[i + 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  g.setIndex(K);
  return g;
}

// Takes `outline` ([a, b] points, any simple polygon) out of the surface, in place.
// Gives back { S, I, rim }: the piece that was inside, and the cut edge as pairs of points in order round the opening.
export function cut(surf, outline) {
  const V = outline.map(([x, y]) => new THREE.Vector2(x, y));
  if (THREE.ShapeUtils.area(V) < 0) V.reverse();
  const n = V.length;
  let convex = true;
  for (let i = 0; i < n; i++) {
    const a = V[i],
      b = V[(i + 1) % n],
      c = V[(i + 2) % n];
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < -1e-9) convex = false;
  }
  const pieces = convex ? [V.map((_, i) => i)] : THREE.ShapeUtils.triangulateShape(V, []),
    inner = { S: [], I: [], rim: [] },
    { S } = surf;
  for (const piece of pieces) {
    const m = piece.length,
      E = piece.map((i, k) => {
        const j = piece[(k + 1) % m],
          p = V[i],
          q = V[j],
          l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        // distance to the left of edge p q; `real` when it is part of the outline
        return { nx: -(q.y - p.y) / l, ny: (q.x - p.x) / l, x: p.x, y: p.y, real: (i + 1) % n === j };
      }),
      lo = [1e9, 1e9],
      hi = [-1e9, -1e9];
    for (const i of piece) {
      lo[0] = Math.min(lo[0], V[i].x);
      lo[1] = Math.min(lo[1], V[i].y);
      hi[0] = Math.max(hi[0], V[i].x);
      hi[1] = Math.max(hi[1], V[i].y);
    }
    const keep = [],
      I = surf.I;
    for (let t = 0; t < I.length; t += 3) {
      const tri = [I[t], I[t + 1], I[t + 2]],
        A = tri.map((i) => S[i]);
      if (
        Math.max(A[0][8], A[1][8], A[2][8]) <= lo[0] ||
        Math.min(A[0][8], A[1][8], A[2][8]) >= hi[0] ||
        Math.max(A[0][9], A[1][9], A[2][9]) <= lo[1] ||
        Math.min(A[0][9], A[1][9], A[2][9]) >= hi[1]
      ) {
        keep.push(...tri);
        continue;
      }
      let poly = A.map((v) => ({ v, e: null })); // e: the outline edge the side after this point lies on
      const outs = [];
      for (const e of E) {
        const d = poly.map(({ v }) => {
            const q = (v[8] - e.x) * e.nx + (v[9] - e.y) * e.ny;
            return Math.abs(q) < 1e-7 ? 0 : q;
          }),
          inn = [],
          out = [];
        for (let k = 0; k < poly.length; k++) {
          const j = (k + 1) % poly.length,
            p = poly[k],
            a = d[k],
            b = d[j];
          if (a >= 0) inn.push({ v: p.v, e: a === 0 && b <= 0 ? e : p.e });
          if (a <= 0) out.push({ v: p.v });
          if (a * b < 0) {
            // always cut from the same end, so neighbours get the very same point
            const x = p.v,
              y = poly[j].v,
              sw = x[8] > y[8] || (x[8] === y[8] && x[9] > y[9]),
              c = sw ? lerp(y, x, b / (b - a)) : lerp(x, y, a / (a - b));
            if (a > 0) {
              inn.push({ v: c, e });
              out.push({ v: c });
            } else {
              inn.push({ v: c, e: p.e });
              out.push({ v: c });
            }
          }
        }
        if (out.length > 2 && d.some((q) => q < 0)) outs.push(out);
        poly = inn;
        if (poly.length < 3 || !d.some((q) => q > 0)) {
          poly = [];
          break;
        }
      }
      if (area(poly) < SKIP) {
        keep.push(...tri);
        continue;
      }
      for (const o of outs) if (area(o) > 1e-12) fan(S, keep, o);
      fan(inner.S, inner.I, poly);
      for (let k = 0; k < poly.length; k++) if (poly[k].e?.real) inner.rim.push([poly[k].v, poly[(k + 1) % poly.length].v]);
    }
    surf.I = keep;
  }
  return inner;
}
function area(p) {
  let s = 0;
  for (let k = 1; k < p.length - 1; k++)
    s += Math.abs((p[k].v[8] - p[0].v[8]) * (p[k + 1].v[9] - p[0].v[9]) - (p[k].v[9] - p[0].v[9]) * (p[k + 1].v[8] - p[0].v[8]));
  return s;
}
function fan(S, I, p) {
  const o = S.length;
  for (const q of p) S.push(q.v);
  for (let k = 1; k < p.length - 1; k++) I.push(o, o + k, o + k + 1);
}

// The wall of a pocket: from the cut edge to the same edge moved by push(v) -> [x, y, z].
// steps: [[how far in 0..1, how far], ...] lets the wall start with a small rounded lip.
export function wall(rim, push, uv) {
  const P = [],
    I = [];
  for (const [p, q] of rim) {
    const a = push(p),
      b = push(q),
      o = P.length / 3;
    P.push(p[0], p[1], p[2], q[0], q[1], q[2], a[0], a[1], a[2], b[0], b[1], b[2]);
    I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2).fill(uv || 0), 2));
  g.setIndex(I);
  return crease(g, 40);
}

// Shades a mesh flat across edges sharper than `deg` and smooth everywhere else.
export function crease(g, deg = 35) {
  const P = g.attributes.position.array,
    I = g.index ? g.index.array : P.map((_, i) => i).slice(0, P.length / 3),
    T = g.attributes.uv?.array,
    C = g.attributes.color?.array,
    nt = I.length / 3,
    F = new Float32Array(nt * 3),
    U = new Float32Array(nt * 3),
    at = new Map(),
    id = new Int32Array(P.length / 3),
    c = Math.cos((deg * Math.PI) / 180);
  let n = 0;
  for (let i = 0; i < P.length / 3; i++) {
    const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`;
    let v = at.get(k);
    if (v === undefined) at.set(k, (v = n++));
    id[i] = v;
  }
  const faces = Array.from({ length: n }, () => []);
  for (let t = 0; t < nt; t++) {
    const a = I[t * 3] * 3,
      b = I[t * 3 + 1] * 3,
      d = I[t * 3 + 2] * 3,
      ux = P[b] - P[a],
      uy = P[b + 1] - P[a + 1],
      uz = P[b + 2] - P[a + 2],
      vx = P[d] - P[a],
      vy = P[d + 1] - P[a + 1],
      vz = P[d + 2] - P[a + 2],
      x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx,
      l = Math.hypot(x, y, z);
    if (l < 1e-14) continue;
    F.set([x, y, z], t * 3);
    U.set([x / l, y / l, z / l], t * 3);
    for (const v of new Set([id[a / 3], id[b / 3], id[d / 3]])) faces[v].push(t);
  }
  const p = [],
    N = [],
    uv = [],
    col = [],
    J = [],
    seen = new Map();
  for (let t = 0; t < nt; t++) {
    if (!U[t * 3] && !U[t * 3 + 1] && !U[t * 3 + 2]) continue;
    for (let k = 0; k < 3; k++) {
      const i = I[t * 3 + k];
      let x = 0,
        y = 0,
        z = 0;
      for (const f of faces[id[i]])
        if (U[f * 3] * U[t * 3] + U[f * 3 + 1] * U[t * 3 + 1] + U[f * 3 + 2] * U[t * 3 + 2] > c) {
          x += F[f * 3];
          y += F[f * 3 + 1];
          z += F[f * 3 + 2];
        }
      const l = Math.hypot(x, y, z) || 1,
        key = `${id[i]},${Math.round((x / l) * 60)},${Math.round((y / l) * 60)},${Math.round((z / l) * 60)},${T ? Math.round(T[i * 2] * 4e3) + ',' + Math.round(T[i * 2 + 1] * 4e3) : ''}${C ? ',' + C[i * 3].toFixed(2) + C[i * 3 + 1].toFixed(2) : ''}`;
      let v = seen.get(key);
      if (v === undefined) {
        seen.set(key, (v = p.length / 3));
        p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        N.push(x / l, y / l, z / l);
        uv.push(T ? T[i * 2] : 0, T ? T[i * 2 + 1] : 0);
        if (C) col.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]);
      }
      J.push(v);
    }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (C) o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  o.setIndex(J);
  return o;
}

// outline helpers, all in the surface's own two coordinates
export const roundRect = (x0, y0, x1, y1, r = 0.01, k = 3) => rounded([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r, k); // prettier-ignore
// any polygon with its corners rounded off (r may be a list, one per corner)
export function rounded(pts, r, k = 3) {
  const o = [],
    n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[(i + n - 1) % n],
      c = pts[i],
      q = pts[(i + 1) % n],
      l1 = Math.hypot(p[0] - c[0], p[1] - c[1]),
      l2 = Math.hypot(q[0] - c[0], q[1] - c[1]),
      e = Math.min(Array.isArray(r) ? r[i % r.length] : r, l1 * 0.48, l2 * 0.48);
    if (e < 1e-4) {
      o.push(c);
      continue;
    }
    const a = [c[0] + ((p[0] - c[0]) / l1) * e, c[1] + ((p[1] - c[1]) / l1) * e],
      b = [c[0] + ((q[0] - c[0]) / l2) * e, c[1] + ((q[1] - c[1]) / l2) * e];
    for (let j = 0; j <= k; j++) {
      const t = j / k,
        u = 1 - t;
      o.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    }
  }
  return o;
}
