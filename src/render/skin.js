// Smooth one-piece shapes for people: gloves and helmets, shared by the driver and the pit crew.
// Everything returns plain geometry with position, normal, uv and `part` (a number per vertex, see GLOVE and HELMET).
// dress(geo, look) turns the part numbers into `color` and `surf` (roughness, metalness, surface kind, glow).
import { THREE, clamp, mix, smooth, merge } from './shared.js';

const V = (a) => new THREE.Vector3(...a);

// ---- smooth skin from simple solids ------------------------------------------------------
// prims: { a, b, ra, rb } a capsule that may taper, or { box: [hx, hy, hz], at, x, y, r } a rounded box with its own axes.
// Each may carry `part` and `k`, the width of its blend into what is already there; a box with `tall`
// colours everything within that height of its middle, so a flat pad keeps a clean outline. cell is the mesh size in metres.
// cuts: planes { at, n } that slice off everything on their n side.
export function skin(prims, { cell = 0.0025, blend = 0.006, cuts = [] } = {}) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  const P = prims.map((p) => {
    const q = { ...p, k: p.k ?? blend, part: p.part || 0 };
    if (p.box) {
      const x = V(p.x || [1, 0, 0]).normalize(),
        y = V(p.y || [0, 1, 0]),
        z = x.clone().cross(y).normalize();
      y.copy(z).cross(x);
      q.ax = [x.toArray(), y.toArray(), z.toArray()];
      q.h = p.box.map((h) => h - p.r);
      q.lo = [0, 1, 2].map((i) => p.at[i] - q.ax.reduce((s, a, j) => s + Math.abs(a[i]) * p.box[j], 0));
      q.hi = [0, 1, 2].map((i) => 2 * p.at[i] - q.lo[i]);
    } else {
      q.rb = p.rb ?? p.ra;
      q.d = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]];
      q.l = 1 / Math.max(1e-9, q.d[0] ** 2 + q.d[1] ** 2 + q.d[2] ** 2);
      q.lo = [0, 1, 2].map((i) => Math.min(p.a[i] - p.ra, p.b[i] - q.rb));
      q.hi = [0, 1, 2].map((i) => Math.max(p.a[i] + p.ra, p.b[i] + q.rb));
    }
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], q.lo[i]);
      hi[i] = Math.max(hi[i], q.hi[i]);
    }
    return q;
  });
  const dist = (q, x, y, z, tall) => {
    if (q.box) {
      const X = x - q.at[0],
        Y = y - q.at[1],
        Z = z - q.at[2],
        A = q.ax,
        a = Math.abs(X * A[0][0] + Y * A[0][1] + Z * A[0][2]) - q.h[0],
        b = Math.abs(X * A[1][0] + Y * A[1][1] + Z * A[1][2]) - q.h[1],
        c = Math.abs(X * A[2][0] + Y * A[2][1] + Z * A[2][2]) - (tall && q.tall ? q.tall : q.h[2]);
      return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - q.r;
    }
    const X = x - q.a[0],
      Y = y - q.a[1],
      Z = z - q.a[2],
      t = clamp((X * q.d[0] + Y * q.d[1] + Z * q.d[2]) * q.l, 0, 1),
      a = X - q.d[0] * t,
      b = Y - q.d[1] * t,
      c = Z - q.d[2] * t;
    return Math.sqrt(a * a + b * b + c * c) - q.ra - (q.rb - q.ra) * t;
  };
  const pad = 2 * cell,
    n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + 2 * pad) / cell) + 1),
    o = lo.map((v) => v - pad),
    sx = n[0],
    sxy = n[0] * n[1],
    F = new Float32Array(sxy * n[2]).fill(1);
  for (const q of P) {
    // only the neighbourhood of each solid is touched, which keeps this quick
    const m = q.k + 2.5 * cell,
      A = [0, 1, 2].map((i) => Math.max(0, Math.floor((q.lo[i] - m - o[i]) / cell))),
      B = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.ceil((q.hi[i] + m - o[i]) / cell)));
    for (let k = A[2]; k <= B[2]; k++)
      for (let j = A[1]; j <= B[1]; j++)
        for (let i = A[0]; i <= B[0]; i++) {
          const w = i + j * sx + k * sxy,
            d = dist(q, o[0] + i * cell, o[1] + j * cell, o[2] + k * cell),
            f = F[w],
            h = Math.max(q.k - Math.abs(f - d), 0);
          F[w] = Math.min(f, d) - (q.k > 0 ? (h * h) / (4 * q.k) : 0);
        }
  }
  for (const c of cuts)
    for (let k = 0, w = 0; k < n[2]; k++)
      for (let j = 0; j < n[1]; j++)
        for (let i = 0; i < n[0]; i++, w++)
          F[w] = Math.max(
            F[w],
            (o[0] + i * cell - c.at[0]) * c.n[0] + (o[1] + j * cell - c.at[1]) * c.n[1] + (o[2] + k * cell - c.at[2]) * c.n[2],
          );
  // nearest solid of each part: which part a point belongs to, and how far it is from the border with the next one
  const near = (x, y, z, only) => {
    let d1 = 1e9,
      a = -1,
      d2 = 1e9,
      b = -1;
    for (const q of P) {
      if (only && q.part !== only[0] && q.part !== only[1]) continue;
      // far solids cannot matter
      const m = 4 * cell + (q.tall || 0);
      if (x < q.lo[0] - m || x > q.hi[0] + m || y < q.lo[1] - m || y > q.hi[1] + m || z < q.lo[2] - m || z > q.hi[2] + m) continue;
      const d = dist(q, x, y, z, true) - (q.over || 0);
      if (d < d1) {
        if (q.part !== a) {
          d2 = d1;
          b = a;
        }
        d1 = d;
        a = q.part;
      } else if (q.part !== a && d < d2) {
        d2 = d;
        b = q.part;
      }
    }
    return only ? (a === only[0] ? d1 - d2 : d2 - d1) : [a, b, d2 - d1];
  };
  // surface nets: one vertex per crossed cell, placed at the mean of its edge crossings
  const own = [], // part of a vertex, -1 next to a border
    id = new Int32Array(F.length).fill(-1),
    pos = [],
    uv = [],
    idx = [],
    f = new Float32Array(8);
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const w = i + j * sx + k * sxy;
        let s = 0;
        for (let c = 0; c < 8; c++) {
          f[c] = F[w + (c & 1) + (c & 2 ? sx : 0) + (c & 4 ? sxy : 0)];
          if (f[c] < 0) s++;
        }
        if (!s || s === 8) continue;
        let x = 0,
          y = 0,
          z = 0,
          m = 0;
        for (let c = 0; c < 8; c++)
          for (let e = 1; e < 8; e <<= 1) {
            if (c & e) continue;
            const g = c | e;
            if (f[c] < 0 === f[g] < 0) continue;
            const t = f[c] / (f[c] - f[g]);
            x += (c & 1) + (e === 1 ? t : 0);
            y += ((c >> 1) & 1) + (e === 2 ? t : 0);
            z += ((c >> 2) & 1) + (e === 4 ? t : 0);
            m++;
          }
        x = o[0] + (i + x / m) * cell;
        y = o[1] + (j + y / m) * cell;
        z = o[2] + (k + z / m) * cell;
        // pull vertices next to a border onto it, so that colour edges run smooth instead of in steps
        const q = near(x, y, z);
        const edge = q[1] >= 0 && q[2] < cell * 1.6;
        own.push(edge ? -1 : q[0]);
        if (edge) {
          const e = cell * 0.2,
            pr = [q[0], q[1]],
            v0 = near(x, y, z, pr),
            a = (near(x + e, y, z, pr) - v0) / e,
            b = (near(x, y + e, z, pr) - v0) / e,
            c = (near(x, y, z + e, pr) - v0) / e,
            l = a * a + b * b + c * c,
            t = v0 / Math.max(l, 0.05);
          if (Math.abs(t) * Math.sqrt(l) < cell * 0.55) {
            x -= a * t;
            y -= b * t;
            z -= c * t;
          }
        }
        id[w] = pos.length / 3;
        pos.push(x, y, z);
        uv.push(x, y);
      }
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const w = i + j * sx + k * sxy,
          a = F[w] < 0;
        for (let e = 0; e < 3; e++) {
          const st = e === 0 ? 1 : e === 1 ? sx : sxy;
          if (F[w + st] < 0 === a) continue;
          const u = e === 0 ? sx : e === 1 ? sxy : 1,
            v = e === 0 ? sxy : e === 1 ? 1 : sx,
            A = id[w],
            B = id[w - u],
            C = id[w - u - v],
            D = id[w - v];
          if (a) idx.push(A, B, C, A, C, D);
          else idx.push(A, C, B, A, D, C);
        }
      }
  const field = (x, y, z) => {
      const a = clamp((x - o[0]) / cell, 0, n[0] - 1.001),
        b = clamp((y - o[1]) / cell, 0, n[1] - 1.001),
        c = clamp((z - o[2]) / cell, 0, n[2] - 1.001),
        i = Math.floor(a),
        j = Math.floor(b),
        k = Math.floor(c),
        w = i + j * sx + k * sxy,
        q = (e) => mix(mix(F[w + e], F[w + e + 1], a - i), mix(F[w + e + sx], F[w + e + sx + 1], a - i), b - j);
      return mix(q(0), q(sxy), c - k);
    },
    normal = (x, y, z) => {
      const e = cell * 0.9,
        a = field(x + e, y, z) - field(x - e, y, z),
        b = field(x, y + e, z) - field(x, y - e, z),
        c = field(x, y, z + e) - field(x, y, z - e),
        l = 1 / (Math.hypot(a, b, c) || 1);
      return [a * l, b * l, c * l];
    };
  const N = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) N.set(normal(pos[i], pos[i + 1], pos[i + 2]), i);
  // the part is decided per triangle, and border vertices are doubled, which gives clean lines
  const key = new Map(),
    p2 = [],
    n2 = [],
    t2 = [],
    part = [];
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3],
      sure = Math.max(own[idx[i]], own[idx[i + 1]], own[idx[i + 2]]),
      m =
        sure >= 0
          ? sure
          : near((pos[a] + pos[b] + pos[c]) / 3, (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3)[0];
    for (let j = 0; j < 3; j++) {
      const v = idx[i + j],
        h = v * 16 + m;
      let w = key.get(h);
      if (w === undefined) {
        key.set(h, (w = part.length));
        p2.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
        n2.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
        t2.push(uv[v * 2], uv[v * 2 + 1]);
        part.push(m);
      }
      idx[i + j] = w;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n2, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t2, 2));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(idx);
  // slide a point onto the surface, `up` metres above it: for seams and prints. Uses the solids themselves, so it works from afar.
  const exact = (x, y, z) => {
    let f = 1e3;
    for (const q of P) {
      const d = dist(q, x, y, z),
        h = Math.max(q.k - Math.abs(f - d), 0);
      f = Math.min(f, d) - (q.k > 0 ? (h * h) / (4 * q.k) : 0);
    }
    return f;
  };
  g.onSkin = (p, up = 0) => {
    let [x, y, z] = p;
    for (let i = 0; i < 5; i++) {
      const e = 4e-4,
        d = exact(x, y, z) - up,
        a = exact(x + e, y, z) - exact(x - e, y, z),
        b = exact(x, y + e, z) - exact(x, y - e, z),
        c = exact(x, y, z + e) - exact(x, y, z - e),
        l = d / (Math.hypot(a, b, c) || 1);
      x -= a * l;
      y -= b * l;
      z -= c * l;
    }
    return [x, y, z];
  };
  return g;
}
export const setPart = (g, n) => {
  g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(n), 1));
  return g;
};
// merge() that also keeps `part` and `surf`
export function join(list) {
  const g = merge(list);
  for (const [name, n] of [
    ['part', 1],
    ['surf', 4],
  ]) {
    if (!list.some((k) => k.attributes[name])) continue;
    const a = new Float32Array(g.attributes.position.count * n);
    let v = 0;
    for (const k of list) {
      if (k.attributes[name]) a.set(k.attributes[name].array, v * n);
      v += k.attributes.position.count;
    }
    g.setAttribute(name, new THREE.BufferAttribute(a, n));
  }
  return g;
}
// look: array by part number of [colour, roughness, metalness, kind, glow]. Kinds are listed in car/trim.js; crew may ignore them.
export function dress(g, look) {
  const p = g.attributes.part?.array || new Float32Array(g.attributes.position.count),
    old = g.attributes.color && g.attributes.surf, // new paint goes into the buffers that are there
    C = old ? g.attributes.color.array : new Float32Array(p.length * 3),
    S = old ? g.attributes.surf.array : new Float32Array(p.length * 4),
    k = look.map((l) => new THREE.Color(l[0]));
  for (let i = 0; i < p.length; i++) {
    const q = Math.min(p[i], look.length - 1),
      l = look[q];
    C.set([k[q].r, k[q].g, k[q].b], i * 3);
    // the third number also says how much sky a spot sees (0 to 0.98), see car/trim.js: here, all of it
    S.set([l[1] ?? 0.8, l[2] ?? 0, (l[3] ?? 0) + 0.98, l[4] ?? 0], i * 4);
  }
  if (old) g.attributes.color.needsUpdate = g.attributes.surf.needsUpdate = true;
  else {
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setAttribute('surf', new THREE.BufferAttribute(S, 4));
  }
  return g;
}

// ---- gloves --------------------------------------------------------------------------------
export const GLOVE = { fabric: 0, palm: 1, pad: 2, cuff: 3, seam: 4 };
// A left hand, seen by its owner: x points away from the body's middle, y up, z away from the owner.
// pose 'rim' holds a bar of radius r standing along y at the origin; 'knob' rests on a ball of radius r at the origin with the
// fingers over its far side; 'open' is a relaxed flat hand, fingers along +y.
// geometry.wrist and geometry.arm give the wrist point and the direction towards the elbow. mirrorX() makes the right hand.
export function gloveGeo({ pose = 'rim', r = 0.0165, cell = 0.0038, seams = true } = {}) {
  const S = [],
    G = GLOVE,
    add = (a, b, ra, rb, part = 0, k = 0.005, over = 0) => S.push({ a, b, ra, rb, part, k, over });
  let wrist, arm;
  const chains = [];
  const finger = (pts, rad) => {
    // glove fingers bunch at the joints, so each bone is its own slightly waisted piece
    chains.push(pts);
    for (let i = 0; i < pts.length - 1; i++) add(pts[i], pts[i + 1], rad[i], rad[i + 1], 0, i ? 0.0028 : 0.007);
    const e = pts[pts.length - 1],
      q = pts[pts.length - 2];
    add(
      [mix(q[0], e[0], 0.55), mix(q[1], e[1], 0.55), mix(q[2], e[2], 0.55)],
      e,
      rad[pts.length - 1] * 0.98,
      rad[pts.length - 1],
      G.palm,
      0.001,
      0.0004,
    );
  };
  if (pose === 'rim') {
    // the palm sits on the outer near side of the bar, the fingers go round the far side and come back to the inner edge
    const f = -0.38,
      n = [Math.cos(f), 0, Math.sin(f)],
      d = [-n[2], 0, n[0]],
      at = (u, v, w) => [n[0] * w + d[0] * u, v, n[2] * w + d[2] * u],
      h = r + 0.0145;
    S.push({ box: [0.043, 0.0385, 0.0145], at: at(-0.012, -0.001, h), x: d, y: [0, 1, 0], r: 0.0125, part: G.fabric, k: 0.004 });
    S.push({ box: [0.03, 0.03, 0.005], at: at(-0.012, 0, h - 0.0115), x: d, y: [0, 1, 0], r: 0.004, part: G.palm, k: 0.003, over: 0.001 });
    const ys = [0.0315, 0.0108, -0.0102, -0.0296],
      len = [1, 1.06, 1, 0.86],
      fr = [0.0106, 0.0108, 0.0104, 0.0094];
    ys.forEach((y, i) => {
      const L = len[i],
        c = r + 0.0118;
      const ring = (ang, q) => [Math.cos(ang) * q, y * (1 + 0.04 * L) + 0.002 * Math.sin(ang), Math.sin(ang) * q];
      finger(
        [
          at(0.03, y, h + 0.001),
          ring(0.78 + 0.05 * L, c + 0.0145),
          ring(1.62 + 0.12 * L, c + 0.005),
          ring(2.5 + 0.2 * L, c + 0.0008),
          ring(3.12 + 0.2 * L, c - 0.0002),
        ],
        [fr[i] + 0.0022, fr[i] + 0.0012, fr[i], fr[i] - 0.0008, fr[i] - 0.0016],
      );
      // knuckle pads, one per finger
      const k = at(0.029, y, h + 0.0122);
      S.push({
        box: [0.0105, 0.0082, 0.0042],
        at: k,
        x: [d[0] - n[0] * 0.3, 0, d[2] - n[2] * 0.3],
        y: [0, 1, 0],
        r: 0.0036,
        part: G.pad,
        k: 0.0012,
        over: 0.003,
        tall: 0.009,
      });
    });
    // thumb: a full base muscle, then along the near inner side of the bar, pointing up
    const t0 = at(-0.044, 0.008, h - 0.012),
      t1 = [-r * 0.35 - 0.004, 0.026, -r - 0.0165],
      t2 = [-r * 0.72 - 0.0045, 0.05, -r - 0.0078],
      t3 = [-r * 0.85 - 0.0042, 0.0685, -r - 0.0025];
    add(t0, t1, 0.0185, 0.0142, 0, 0.012);
    chains.push([t0, t1, t2, t3]);
    add(t1, t2, 0.0133, 0.0118, 0, 0.004);
    add(t2, t3, 0.0122, 0.0105, 0, 0.003);
    add([mix(t2[0], t3[0], 0.4), mix(t2[1], t3[1], 0.4), mix(t2[2], t3[2], 0.4)], t3, 0.0119, 0.0107, G.palm, 0.001, 0.0004);
    wrist = at(-0.066, -0.014, h + 0.004);
    arm = [0.2, -0.46, -0.86];
    // back-of-hand panel
    S.push({
      box: [0.0165, 0.0255, 0.003],
      at: at(-0.0005, 0, h + 0.0138),
      x: d,
      y: [0, 1, 0],
      r: 0.0026,
      part: G.palm,
      k: 0.0015,
      over: 0.004,
      tall: 0.012,
    });
    add(at(-0.03, -0.006, h), wrist, 0.0235, 0.024, 0, 0.012);
  } else if (pose === 'knob') {
    // hand from above and behind: palm on the top near side, fingers curled down over the far side
    const up = [0, 0.82, -0.57],
      d = [0, 0.57, 0.82],
      at = (u, v, w) => [v, up[1] * w + d[1] * u, up[2] * w + d[2] * u],
      h = r + 0.013;
    S.push({ box: [0.042, 0.039, 0.0145], at: at(-0.016, 0, h), x: d, y: [1, 0, 0], r: 0.0125, k: 0.004 });
    [0.0305, 0.0103, -0.0098, -0.0292].forEach((x, i) => {
      const L = [0.95, 1.04, 1, 0.86][i],
        fr = [0.0106, 0.0108, 0.0104, 0.0094][i],
        c = r + 0.011,
        ring = (ang, q) => [x * (1 - 0.28 * ang * 0.55), Math.cos(ang) * q, Math.sin(ang) * q];
      finger(
        [at(0.024, x, h), ring(0.92 * L, c + 0.016), ring(1.6 * L, c + 0.0055), ring(2.25 * L, c)],
        [fr + 0.0022, fr + 0.0012, fr, fr - 0.0014],
      );
      const k = at(0.024, x, h + 0.0122);
      S.push({
        box: [0.0105, 0.0082, 0.0042],
        at: k,
        x: [0, 0.3, 0.95],
        y: [1, 0, 0],
        r: 0.0036,
        part: G.pad,
        k: 0.0012,
        over: 0.003,
        tall: 0.009,
      });
    });
    const t0 = at(-0.046, -0.02, h - 0.01),
      t1 = [-0.034, 0.006, -0.03],
      t2 = [-r - 0.012, -0.008, -0.004],
      t3 = [-r - 0.006, -0.014, 0.014];
    add(t0, t1, 0.0185, 0.0142, 0, 0.012);
    add(t1, t2, 0.0133, 0.0118, 0, 0.004);
    add(t2, t3, 0.0122, 0.0106, 0, 0.003);
    chains.push([t0, t1, t2, t3]);
    S.push({
      box: [0.0165, 0.0255, 0.003],
      at: at(-0.0055, 0, h + 0.0138),
      x: d,
      y: [1, 0, 0],
      r: 0.0026,
      part: G.palm,
      k: 0.0015,
      over: 0.004,
      tall: 0.012,
    });
    wrist = at(-0.07, 0.002, h + 0.002);
    arm = [0.24, -0.1, -0.965];
    add(at(-0.034, 0, h), wrist, 0.0235, 0.024, 0, 0.012);
  } else {
    S.push({ box: [0.0385, 0.044, 0.0145], at: [0, 0.052, 0], r: 0.0125, k: 0.004 });
    [-0.0315, -0.0105, 0.0105, 0.03].forEach((x, i) => {
      const L = [0.94, 1.06, 1, 0.8][i],
        fr = [0.0106, 0.0108, 0.0104, 0.0094][i],
        q = (l, z) => [x * (1 + l * 1.4), 0.094 + l * L, z];
      finger([q(0, 0.001), q(0.034, 0.004), q(0.058, 0.012), q(0.076, 0.022)], [fr + 0.0016, fr + 0.0008, fr, fr - 0.0014]);
    });
    const t = [
      [-0.026, 0.026, 0.006],
      [-0.05, 0.058, 0.014],
      [-0.056, 0.088, 0.02],
      [-0.054, 0.108, 0.026],
    ];
    add(t[0], t[1], 0.0185, 0.0142, 0, 0.012);
    add(t[1], t[2], 0.0133, 0.0118, 0, 0.004);
    add(t[2], t[3], 0.0118, 0.0105, 0, 0.003);
    chains.push(t);
    wrist = [0, 0, 0];
    arm = [0, -1, 0];
    add([0, 0.03, 0], wrist, 0.0235, 0.0235, 0, 0.012);
    S.push({ box: [0.0255, 0.0175, 0.003], at: [0, 0.062, -0.0138], r: 0.0026, part: G.palm, k: 0.0015, over: 0.004, tall: 0.012 });
  }
  // gauntlet: a close wrist, a strap, then a flared open cuff that the sleeve goes into
  const A = V(arm).normalize(),
    along = (l) => [wrist[0] + A.x * l, wrist[1] + A.y * l, wrist[2] + A.z * l];
  add(wrist, along(0.022), 0.0245, 0.0248, 0, 0.006);
  add(along(0.01), along(0.0205), 0.0262, 0.0264, G.cuff, 0.0012, 0.0012);
  add(along(0.028), along(0.074), 0.0262, 0.0325, G.fabric, 0.002);
  add(along(0.064), along(0.08), 0.0322, 0.0342, G.cuff, 0.0012, 0.001);
  const g = skin(S, { cell, cuts: [{ at: along(0.069), n: A.toArray() }] }),
    out = [g];
  if (seams) {
    // raised outside seams along each finger, as on real racing gloves
    for (const c of chains) {
      const cv = new THREE.CatmullRomCurve3(c.map(V)),
        pts = [];
      for (let i = 0; i <= 14; i++) {
        const u = 0.12 + (i / 14) * 0.8,
          p = cv.getPoint(u),
          t = cv.getTangent(u),
          // outwards from the bend, or the back of the hand when there is no bar
          q = pose === 'open' ? new THREE.Vector3(0, 0, -1) : p.clone();
        q.addScaledVector(t, -q.dot(t)).normalize().multiplyScalar(0.012).add(p);
        pts.push(V(g.onSkin([q.x, q.y, q.z], 0.0001)));
      }
      out.push(setPart(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, 0.0007, 4), G.seam));
    }
  }
  const o = join(out);
  for (const k of out) k.dispose();
  o.wrist = wrist;
  o.arm = [A.x, A.y, A.z];
  return o;
}

// ---- helmet ---------------------------------------------------------------------------------
export const HELMET = { shell: 0, band: 1, visor: 2, trim: 3, dark: 4, metal: 5 };
// Full-face helmet, facing +z, origin at the middle of the head. About 27 cm tall. level 0 is about 700 triangles, 2 about 5,000.
export function helmetGeo(level = 2) {
  const D = Math.PI / 180,
    na = [18, 32, 56][level] ?? 56,
    H = HELMET;
  // rows by height angle, doubled where the visor starts and ends so the step stays sharp
  const top = 21,
    bot = -13,
    rowsN = [
      [-66, -60, -48, -34, -22, bot - 1.6, bot, bot + 1.2, 4, top - 1.2, top, top + 1.4, top + 5.5, top + 6.4, 42, 58, 74, 90],
      [
        -68,
        -63,
        -56,
        -48,
        -40,
        -32,
        -25,
        -19,
        bot - 1.6,
        bot,
        bot + 1.2,
        -6,
        2,
        10,
        top - 5.5,
        top - 1.2,
        top,
        top + 1.4,
        top + 5.5,
        top + 6.4,
        32,
        38,
        46,
        54,
        62,
        70,
        80,
        90,
      ],
    ],
    R = rowsN[Math.min(1, level)].slice();
  if (level > 1) for (let i = R.length - 1; i > 0; i--) if (R[i] - R[i - 1] > 3) R.splice(i, 0, (R[i] + R[i - 1]) / 2);
  const side = 84, // the visor reaches this far round
    A = [],
    nf = Math.round(na * 0.5),
    nb = na - nf;
  for (let i = 0; i <= nb >> 1; i++) A.push(-180 + ((180 - side - 1.8) * i) / (nb >> 1));
  for (let i = 0; i <= nf; i++) A.push(-side + (2 * side * i) / nf);
  for (let i = nb >> 1; i >= 0; i--) A.push(180 - ((180 - side - 1.8) * i) / (nb >> 1));
  const inV = (a, e) => Math.abs(a) <= side + 0.01 && e >= bot - 0.01 && e <= top + 0.01,
    pt = (a, e, plain) => {
      const ca = Math.cos(a * D),
        sa = Math.sin(a * D),
        front = Math.max(0, ca),
        // the eye port narrows and drops a little towards the pivots; everything above and below follows
        w = smooth(8, side + 8, Math.min(Math.abs(a), side + 8)) * smooth(180, 110, Math.abs(a)),
        T = mix(top, 9.5, w),
        L = mix(bot, -8.5, w),
        E =
          e > top
            ? 90 - ((90 - e) * (90 - T)) / (90 - top)
            : e < bot
              ? -90 + ((90 + e) * (90 + L)) / (90 + bot)
              : mix(L, T, (e - bot) / (top - bot)),
        ce = Math.cos(E * D),
        se = Math.sin(E * D),
        plan = Math.pow(Math.pow(Math.abs(sa), 2.3) + Math.pow(Math.abs(ca), 2.3), -1 / 2.3),
        n = Math.pow(Math.pow(Math.abs(ce), 2.2) + Math.pow(Math.abs(se), 2.2), -1 / 2.2),
        low = smooth(-2, -36, E);
      let x = ce * sa * plan * n * 0.121,
        y = se * n * (se > 0 ? 0.131 : 0.139),
        z = ce * ca * plan * n * (ca > 0 ? 0.138 : 0.15);
      z += low * front * front * 0.02; // chin bar
      x *= 1 - low * (0.05 + 0.07 * front);
      if (ca < 0) z *= 1 - 0.22 * smooth(-12, -62, E) * -ca; // tucked in at the neck
      if (ca < 0) y += 0.006 * smooth(10, 40, E) * smooth(85, 50, E) * -ca; // the back carries a little higher
      let o = 0.0032 * smooth(-19, -23, E) * smooth(-58, -50, E) * smooth(-0.62, -0.4, ca); // raised jaw panel
      if (!plain && inV(a, e)) o = Math.abs(a) < side - 0.5 && e > bot + 0.5 && e < top - 0.5 ? 0.0022 : -0.0026;
      if (e > top + 1 && e < top + 6 && Math.abs(a) < side && !plain) o = 0.0012;
      if (e < -62) o = -0.007;
      const l = Math.hypot(x, y, z);
      return [x * (1 + o / l), y * (1 + o / l) + 0.004, z * (1 + o / l)];
    };
  const pos = [],
    uv = [],
    B = {},
    nc = A.length;
  for (const e of R) for (const a of A) (pos.push(...pt(a, e)), uv.push(0.5 + a / 360, (e + 70) / 160));
  for (let r = 0; r < R.length - 1; r++)
    for (let c = 0; c < nc - 1; c++) {
      const e = (R[r] + R[r + 1]) / 2,
        a = (A[c] + A[c + 1]) / 2,
        v = Math.abs(a) < side && e > bot && e < top,
        edge = v && (e < bot + 1.2 || e > top - 1.2 || R[r + 1] > top + 0.5),
        k =
          v && !edge
            ? H.visor
            : edge
              ? H.dark
              : e > top + 1.4 && e < top + 5.5 && Math.abs(a) < side
                ? H.band
                : e < -60
                  ? H.dark
                  : e > bot - 1.6 && e < bot && Math.abs(a) < side
                    ? H.dark
                    : H.shell,
        o = r * nc + c;
      (B[k] ||= []).push(o, o + 1, o + nc, o + 1, o + nc + 1, o + nc);
    }
  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  full.setIndex([].concat(...Object.values(B)));
  full.computeVertexNormals();
  // columns of very different width would crease the paint, so smooth surfaces get their normals from the shape itself
  const N = full.attributes.normal,
    dir = (e, a) => {
      const E = clamp(e, -65, 88),
        p = V(pt(a + 1.5, E, true)).sub(V(pt(a - 1.5, E, true))),
        q = V(pt(a, E + 1.2, true)).sub(V(pt(a, E - 1.2, true)));
      return p.cross(q).normalize();
    };
  R.forEach((e, r) =>
    A.forEach((a, c) => {
      if (e > bot - 1 && e < bot + 0.6 && Math.abs(a) < side) return;
      const d = e > 89 ? new THREE.Vector3(0, 1, 0) : dir(e, a);
      N.setXYZ(r * nc + c, d.x, d.y, d.z);
    }),
  );
  const list = Object.keys(B).map((k) => {
    // each part gets its own vertices so colours do not bleed over the edges
    const map = new Map(),
      p = [],
      n = [],
      t = [],
      I = B[k].map((i) => {
        if (!map.has(i)) {
          map.set(i, map.size);
          p.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
          n.push(N.getX(i), N.getY(i), N.getZ(i));
          t.push(uv[i * 2], uv[i * 2 + 1]);
        }
        return map.get(i);
      }),
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
    g.setIndex(I);
    return setPart(g, +k);
  });
  full.dispose();
  if (level > 0) {
    // pivots, chin vent, brow vents, tear-off post and a small lip at the back
    const put = (g, part, p, rx = 0, ry = 0, rz = 0) => {
      g.rotateX(rx)
        .rotateY(ry)
        .rotateZ(rz)
        .translate(...p);
      list.push(setPart(g, part));
    };
    for (const s of [-1, 1]) {
      const p = pt(s * (side + 6), 1);
      put(new THREE.CylinderGeometry(0.0135, 0.016, 0.006, 20), H.trim, [p[0] + s * 0.001, p[1], p[2]], 0, 0, (-s * Math.PI) / 2);
      put(new THREE.CylinderGeometry(0.0062, 0.0062, 0.002, 12), H.metal, [p[0] + s * 0.0045, p[1], p[2]], 0, 0, (-s * Math.PI) / 2);
      const c = pt(s * 20, -33);
      put(
        new THREE.CapsuleGeometry(0.0045, 0.018, 3, 10).scale(1, 1, 0.5),
        H.dark,
        [c[0], c[1], c[2] + 0.0006],
        0,
        0,
        Math.PI / 2 + s * 0.12,
      );
    }
    // one wide brow vent in the middle: two small ones look like eyes from above
    const b = pt(0, 41);
    put(new THREE.CapsuleGeometry(0.0062, 0.036, 3, 10).scale(1, 1, 0.6), H.shell, [b[0], b[1], b[2] + 0.0004], -0.8, 0, Math.PI / 2);
    const f = pt(0, 37.2);
    put(new THREE.CapsuleGeometry(0.0026, 0.032, 3, 8).scale(1, 1, 0.8), H.dark, [f[0], f[1], f[2] + 0.0014], -0.8, 0, Math.PI / 2);
    const c = pt(0, -30);
    put(new THREE.CapsuleGeometry(0.0055, 0.03, 3, 10).scale(1, 1, 0.5), H.dark, [c[0], c[1], c[2] + 0.0008], 0, 0, Math.PI / 2);
    const rows = [],
      m = 14;
    for (let i = 0; i <= m; i++) {
      const a = 180 + (i / m - 0.5) * 92,
        w = Math.sin(((i + 0.3) / (m + 0.6)) * Math.PI), // never quite 0, a face without area has no normal
        p = pt(a > 180 ? a - 360 : a, 36),
        q = pt(a > 180 ? a - 360 : a, 27);
      rows.push([
        p,
        [p[0] * (1 + 0.06 * w), p[1] + 0.002 * w, p[2] - 0.017 * w],
        [p[0] * (1 + 0.05 * w), p[1] - 0.004 * w, p[2] - 0.017 * w],
        q,
      ]);
    }
    const lp = [],
      li = [];
    rows.forEach((q) => q.forEach((p) => lp.push(...p)));
    for (let i = 0; i < m; i++)
      for (let j = 0; j < 3; j++) {
        const o = i * 4 + j;
        li.push(o, o + 4, o + 1, o + 1, o + 4, o + 5);
      }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lg.setIndex(li);
    lg.computeVertexNormals();
    list.push(setPart(lg, H.shell));
  }
  const g = join(list);
  for (const k of list) k.dispose();
  return g;
}
