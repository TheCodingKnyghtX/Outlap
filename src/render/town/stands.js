// Grandstands, start gantry and footbridges. Stands are drawn along the road, so they follow its curve and slope.
// Kestrel Ridge: steel stands under a raking roof. Marrow Bay: scaffold stands put up for race weekend, striped awnings.
import { T } from './tiles.js';
import { Kit } from './kit.js';

const TREAD = 0.82,
  RISE = 0.44;

// points beside the road: P(j, d, h) at station j, d metres behind the front line, h above the ground there
function stations(ctx, s, sg, len, back) {
  const { t, at } = ctx,
    W = sg > 0 ? t.wallL : t.wallR,
    N = t.N,
    n = Math.round(len / 4),
    front = [],
    S = [];
  for (let j = 0; j <= n; j++) {
    let m = 0;
    for (let a = -8; a <= 8; a += 2) m = Math.max(m, W[at(s + (j / n - 0.5) * len + a)]);
    front.push(m + back);
  }
  for (let j = 0; j <= n; j++) {
    const i = at(s + (j / n - 0.5) * len) % N;
    let f = 0,
      c = 0;
    for (let a = -2; a <= 2; a++)
      if (front[j + a]) {
        f += front[j + a];
        c++;
      }
    S.push({
      x: t.x[i],
      z: t.z[i],
      tx: t.tx[i],
      tz: t.tz[i],
      y: t.y[i],
      f: f / c,
    });
  }
  return {
    n,
    S,
    P: (j, d, h) => [S[j].x + S[j].tz * sg * (S[j].f + d), S[j].y + h, S[j].z - S[j].tx * sg * (S[j].f + d)],
  };
}
// a ribbon along the stand from (d0, h0) to (d1, h1); seen from above when d grows, from the road when h grows
function ribbon(k, L, sg, j, d0, h0, d1, h1, layer, col, s0 = 1, s1 = s0) {
  const q = [L.P(j, d0, h0), L.P(j + 1, d0, h0), L.P(j + 1, d1, h1), L.P(j, d1, h1)];
  if (sg < 0) [q[0], q[1], q[2], q[3]] = [q[1], q[0], q[3], q[2]];
  k.slab(q[0], q[1], q[2], q[3], layer, col, s0, s1);
}

export function buildStand(ctx, mat, people, flags, boards, o) {
  const { t, q, street, root } = ctx,
    { s, sg, len, rows, back } = o,
    L = stations(ctx, s, sg, len, back),
    k = new Kit(2500),
    hi = q.level > 0,
    D = rows * TREAD + 1.4,
    base = 1.35,
    top = base + rows * RISE,
    steel = street ? '#9aa6aa' : '#e4e6e2',
    seats = street ? ['#1d5fa8', '#e9e7de'] : ['#123c4e', '#f2c11d'];
  // the town keeps its houses behind the stands
  (ctx.taken ||= []).push({ s, sg, half: len / 2 + 4, depth: back + D + 3.6 });
  const roofH = top + 3.3,
    stripe = street ? ['#1d5fa8', '#efece2'] : null;
  for (let j = 0; j < L.n; j++) {
    // the front wall, printed boards on it at Kestrel, cloth at Marrow
    ribbon(k, L, sg, j, 0, -1.4, 0, base + 0.75, T.stucco, street ? (j % 2 ? '#1d5fa8' : '#e9e7de') : '#d5d6d0', 0.75, 1);
    ribbon(k, L, sg, j, 0, base + 0.75, 0.12, base + 0.75, T.stucco, steel);
    ribbon(k, L, sg, j, 0.12, base, 1.4, base, T.stucco, '#8f9698', 0.8);
    for (let r = 0; r < rows; r++) {
      const d = 1.4 + r * TREAD,
        h = base + r * RISE,
        aisle = j % 3 === 1;
      ribbon(k, L, sg, j, d, h, d, h + RISE, T.stucco, '#a9adab', 0.62, 0.95);
      ribbon(k, L, sg, j, d, h + RISE, d + TREAD, h + RISE, T.stucco, '#9da2a1', 1, 0.6);
      // seats, with the colours making a pattern where nobody sits
      if (!hi && r % 2) continue;
      const c = seats[(Math.floor((j + r * 0.5) / 3) + (r > rows - 3 ? 1 : 0)) % 2];
      ribbon(k, L, sg, j, d + 0.42, h + RISE + 0.4, d + 0.5, h + RISE + 0.82, T.stucco, c, 0.85, 1);
      if (aisle) continue;
    }
    // gangway behind the top row, back wall
    ribbon(k, L, sg, j, D, top, D, top + 1.1, T.stucco, street ? '#8d989c' : '#c9cbc6', 0.8, 1);
    const B = [L.P(j + 1, D + 0.12, -1.4), L.P(j, D + 0.12, -1.4), L.P(j, D + 0.12, top + 1.1), L.P(j + 1, D + 0.12, top + 1.1)];
    if (sg < 0) [B[0], B[1], B[2], B[3]] = [B[1], B[0], B[3], B[2]];
    k.slab(...B, street ? T.boards : T.tin, street ? '#e2dfd4' : '#a9b3b6', 0.8, 1);
    // roof
    if (!street) {
      const a = 0.4,
        hb = roofH - 0.5,
        hf = roofH + 0.9;
      ribbon(k, L, sg, j, a, hf, D + 1, hb, T.tin, '#e7e8e3');
      const u = [L.P(j + 1, a, hf - 0.22), L.P(j, a, hf - 0.22), L.P(j, D + 1, hb - 0.22), L.P(j + 1, D + 1, hb - 0.22)];
      if (sg < 0) [u[0], u[1], u[2], u[3]] = [u[1], u[0], u[3], u[2]];
      k.slab(...u, T.tin, '#c3c8c6', 0.6);
      ribbon(k, L, sg, j, a, hf - 0.75, a, hf + 0.06, T.stucco, '#123c4e');
      ribbon(k, L, sg, j, a - 0.02, hf - 0.8, a - 0.02, hf - 0.68, T.stucco, '#f2c11d');
    } else {
      // canvas awnings, one stripe a metre wide, each bay sagging a little
      const a = 1.0,
        b = D + 0.2,
        hb = roofH + 0.2,
        hf = roofH - 0.7,
        m = 4,
        A = [L.P(j, a, hf), L.P(j + 1, a, hf), L.P(j + 1, b, hb), L.P(j, b, hb)],
        mixp = (p, r, f) => p.map((v, i) => v + (r[i] - v) * f);
      for (let i = 0; i < m; i++) {
        const c = stripe[i % 2],
          Q = [mixp(A[0], A[1], i / m), mixp(A[0], A[1], (i + 1) / m), mixp(A[3], A[2], (i + 1) / m), mixp(A[3], A[2], i / m)];
        if (sg < 0) [Q[0], Q[1], Q[2], Q[3]] = [Q[1], Q[0], Q[3], Q[2]];
        const sag = Q.map(([x, y, z]) => [x, y - 0.05, z]);
        k.flat(...Q, c, 0.95, 1);
        k.flat(sag[1], sag[0], sag[3], sag[2], c, 0.62);
        // scalloped edge
        const mid = mixp(Q[0], Q[1], 0.5),
          dn = (p, h) => [p[0], p[1] - h, p[2]];
        k.flat(dn(Q[0], 0.28), dn(mid, 0.5), mid, Q[0], c, 0.97);
        k.flat(dn(mid, 0.5), dn(Q[1], 0.28), Q[1], mid, c, 0.97);
      }
    }
  }
  // frames: every 8 m (12 at Kestrel), and both ends
  const step = street ? 2 : 3;
  for (let j = 0; j <= L.n; j++) {
    const end = j === 0 || j === L.n;
    if (j % step && !end) continue;
    if (!street) {
      k.bar(L.P(j, D + 0.4, -1.2), L.P(j, D + 0.4, roofH - 0.55), 0.34, '#39474e');
      k.bar(L.P(j, D + 0.3, roofH - 0.75), L.P(j, 0.6, roofH + 0.5), 0.26, '#39474e');
      if (hi) {
        k.bar(L.P(j, D + 0.4, roofH - 3), L.P(j, D * 0.45, roofH + 0.0), 0.18, '#39474e');
        k.bar(L.P(j, D + 0.4, roofH - 1.2), L.P(j, D + 2.6, -1), 0.2, '#39474e');
      }
    } else {
      k.bar(L.P(j, D + 0.05, -1.2), L.P(j, D + 0.05, roofH + 0.15), 0.1, steel);
      k.bar(L.P(j, 1.05, base), L.P(j, 1.05, roofH - 0.75), 0.09, steel);
      if (hi && j < L.n) {
        k.bar(L.P(j, D + 0.3, -0.6), L.P(Math.min(L.n, j + step), D + 0.3, top), 0.07, steel);
        k.bar(L.P(j, 1.05, roofH - 0.75), L.P(j, D + 0.05, roofH + 0.1), 0.08, steel);
      }
    }
    if (end) {
      // closed side wall under the seats
      const f = j === 0 ? -1 : 1,
        out = f * sg > 0;
      for (let r = 0; r < rows; r += 2) {
        const d0 = r ? 1.4 + r * TREAD : 0,
          d1 = Math.min(D, 1.4 + (r + 2) * TREAD),
          h = base + r * RISE + (r ? 0 : 0.3),
          h1 = base + Math.min(rows, r + 2) * RISE;
        const Q = [L.P(j, d1, -1.4), L.P(j, d0, -1.4), L.P(j, d0, h + 0.5), L.P(j, d1, h1 + 0.5)];
        if (!out) Q.reverse();
        k.slab(Q[0], Q[1], Q[2], Q[3], street ? T.boards : T.tin, street ? '#e2dfd4' : '#a9b3b6', 0.75, 1);
      }
    }
  }
  if (flags && hi)
    for (let j = 1; j < L.n; j += street ? 4 : 6) {
      const [x, y, z] = L.P(j, street ? D + 0.05 : D + 0.8, roofH + (street ? 0.1 : -0.5));
      k.frame(x, y, z, 0);
      const c = street
        ? ['#c12a1d', '#efece2']
        : [
            ['#f2c11d', '#123c4e'],
            ['#efece2', '#c12a1d'],
            ['#1b7f86', '#efece2'],
          ][(j >> 1) % 3];
      flags.pole(k, 0, 0, 0, 3.6, c[0], c[1]);
      k.frame(0, 0, 0, 0);
    }
  if (street && flags)
    for (let j = 0; j + 4 <= L.n; j += 4)
      flags.bunting(L.P(j, 0.7, roofH - 1), L.P(j + 4, 0.7, roofH - 1), ['#f2c11d', '#efece2', '#c12a1d', '#1d5fa8'], 0.7);
  // sponsor boards along the roof edge or the front wall
  for (let j = 1; j + 2 <= L.n; j += 3) {
    const a = street ? L.P(j, -0.03, base - 0.12) : L.P(j, 0.36, roofH + 0.52),
      b = street ? L.P(j + 2, -0.03, base - 0.12) : L.P(j + 2, 0.36, roofH + 0.52);
    boards.between(a, b, 0.62, sg);
  }
  // the crowd
  const R = people.R,
    full = q.level > 1 ? 0.98 : q.level ? 0.8 : 0.45,
    seat = 0.62;
  for (let r = 0; r < rows; r++) {
    const d = 1.4 + r * TREAD + 0.3,
      h = base + (r + 1) * RISE,
      m = Math.round(len / seat);
    for (let i = 0; i < m; i++) {
      const f = ((i + 0.5 + (r % 2) * 0.4) / m) * L.n,
        j = Math.min(L.n - 1, Math.floor(f)),
        u = f - j;
      if (j % 3 === 1 && u > 0.4 && u < 0.62) continue; // steps
      // thinner towards the ends and in clumps, as people sit
      const clump = 0.75 + 0.4 * Math.sin(i * 0.21 + r * 1.3 + s) * Math.sin(i * 0.053 + r * 0.6);
      if (R() > full * clump) continue;
      const a = L.P(j, d, h),
        b = L.P(j + 1, d, h),
        y = a[1] + (b[1] - a[1]) * u;
      people.at(a[0] + (b[0] - a[0]) * u, y - 0.32, a[2] + (b[2] - a[2]) * u, false, 'stand' + Math.round(s), 0.92 + 0.08 * (1 - r / rows));
    }
  }
  k.self(0);
  const mesh = k.mesh(mat);
  mesh.castShadow = hi;
  mesh.receiveShadow = true;
  root.add(mesh);
  return t && k.tris;
}

// lattice beam between two points: four chords and a zigzag on each face
function truss(k, A, B, w, h, n, col, t = 0.11, faces = 'fbtu') {
  const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
    l = Math.hypot(d[0], d[2]) || 1,
    up = Math.abs(d[1]) > l,
    // side is level and square to the beam, lift is square to both
    side = up ? [1, 0, 0] : [-d[2] / l, 0, d[0] / l],
    lift = up ? [0, 0, 1] : [0, 1, 0],
    P = (f, a, b) => [0, 1, 2].map((i) => A[i] + d[i] * f + side[i] * a * w * 0.5 + lift[i] * b * h * 0.5);
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    k.bar(P(0, a, b), P(1, a, b), t, col);
  for (let i = 0; i < n; i++) {
    const f = i / n,
      g = (i + 1) / n,
      z = i % 2 ? 1 : -1;
    if (faces.includes('f')) k.bar(P(f, 1, -z), P(g, 1, z), t * 0.6, col);
    if (faces.includes('b')) k.bar(P(f, -1, z), P(g, -1, -z), t * 0.6, col);
    if (faces.includes('t')) k.bar(P(f, -z, 1), P(g, z, 1), t * 0.6, col);
    if (faces.includes('u')) k.bar(P(f, z, -1), P(g, -z, -1), t * 0.6, col);
  }
}
const roadFrame = (ctx, k, s) => {
  // x to the left of the road, z back towards the cars that are coming
  const { wpos, yawAt } = ctx,
    o = wpos(s, 0);
  k.frame(o.x, o.y, o.z, yawAt(s) + Math.PI);
};

export function buildGantry(ctx, k, bulbs, boards) {
  const { t, q, street, at } = ctx,
    s = 3,
    i = at(s),
    hi = q.level > 0;
  // in this frame x points to the right of the road as the driver sees it
  const pit = t.pit.side,
    room = (sg) => (sg === pit ? t.hwL[i] + 1.55 : Math.min((sg > 0 ? t.wallL : t.wallR)[i] + 0.9, t.hwL[i] + 9)),
    xl = -room(1),
    xr = room(-1),
    col = street ? '#23333b' : '#e4e7e4',
    y = 7.0;
  roadFrame(ctx, k, s);
  k.rough = 0.45;
  for (const x of [xl, xr]) {
    truss(k, [x, -0.4, -0.35], [x, y + 0.6, -0.35], 0.62, 0.62, hi ? 9 : 3, col, 0.12);
    k.box(x - 0.55, x + 0.55, -0.4, 0.45, -0.9, 0.2, '#e8c21c', '');
  }
  const n = Math.round((xr - xl) / 0.95);
  truss(k, [xl, y, -0.35], [xr, y, -0.35], 0.7, 1.15, hi ? n : n >> 1, col, 0.12);
  // name board in front of the beam
  k.box(-5.4, 5.4, y - 0.72, y + 0.72, 0.06, 0.2, '#17242b', 'k');
  k.box(-5.5, 5.5, y + 0.72, y + 0.82, 0.02, 0.26, '#f2c11d', 'k');
  // five light pods under a black visor board
  k.box(-2.0, 2.0, y - 1.95, y - 0.86, -0.1, 0.02, '#101417', '');
  for (const x of [-1.7, 1.7]) k.box(x - 0.05, x + 0.05, y - 0.9, y - 0.5, -0.12, 0.0, '#101417', '');
  for (let a = 0; a < 5; a++) {
    const x = (a - 2) * 0.74;
    for (const [b, on] of [
      [y - 1.17, 0],
      [y - 1.64, 1],
    ]) {
      const m = hi ? 12 : 6,
        P = (r, j, z) => [x + Math.sin((j / m) * 6.2832) * r, b + Math.cos((j / m) * 6.2832) * r, z];
      for (let j = 0; j < m; j += 1) {
        // hood over the lamp
        if (j < m * 0.25 || j >= m * 0.75) {
          k.flat(P(0.2, j, 0.02), P(0.2, j + 1, 0.02), P(0.2, j + 1, 0.3), P(0.2, j, 0.3), '#1a1f22');
          k.flat(P(0.2, j + 1, 0.02), P(0.2, j, 0.02), P(0.2, j, 0.3), P(0.2, j + 1, 0.3), '#1a1f22', 0.5);
        }
        if (j % 2 === 0)
          bulbs.quad(
            k,
            [P(0, j, 0.05), P(0.17, j + 2, 0.05), P(0.17, j + 1, 0.05), P(0.17, j, 0.05)],
            on ? '#1fe06a' : '#3a0d0b',
            on ? 3.2 : 0.5,
            on ? 1.6 : 0.6,
          );
      }
    }
  }
  k.rough = 0.88;
  return { y, boards };
}

export function buildBridge(ctx, k, bulbs, flags, boards, s) {
  const { t, q, street, at } = ctx,
    i = at(s),
    hi = q.level > 0,
    a = t.wallL[i] + 1.9,
    b = t.wallR[i] + 1.9;
  roadFrame(ctx, k, s);
  // for the echo under it
  (t.over ||= []).push({ s, len: 3.4 });
  if (!street) {
    // a modern truss: two tall sides leaning in, boards between, stairs in glass and pine at both ends
    const x0 = -a,
      x1 = b,
      y = 6.0,
      n = 2 * Math.round((x1 - x0) / 4.4);
    k.box(x0 - 2.4, x1 + 2.4, y - 0.12, y + 0.14, -1.5, 1.5, '#a5764a', '', T.boards);
    for (const z of [-1.55, 1.55]) {
      const zt = z * 0.86;
      k.bar([x0 - 2.4, y, z], [x1 + 2.4, y, z], 0.34, '#123c4e');
      k.bar([x0, y + 2.7, zt], [x1, y + 2.7, zt], 0.26, '#123c4e');
      for (let j = 0; j < n; j++) {
        const A = x0 + ((x1 - x0) * j) / n,
          B = x0 + ((x1 - x0) * (j + 1)) / n;
        k.bar([A, j % 2 ? y + 2.7 : y, j % 2 ? zt : z], [B, j % 2 ? y : y + 2.7, j % 2 ? z : zt], 0.2, '#e4e7e4');
      }
      k.bar([x0 - 2.4, y + 1.1, z * 0.96], [x1 + 2.4, y + 1.1, z * 0.96], 0.07, '#e4e7e4');
    }
    if (hi)
      for (let j = 0; j <= n; j += 2)
        k.bar([x0 + ((x1 - x0) * j) / n, y + 2.7, -1.33], [x0 + ((x1 - x0) * j) / n, y + 2.7, 1.33], 0.12, '#123c4e');
    for (const [x, d] of [
      [x0 - 0.9, -1],
      [x1 + 0.9, 1],
    ]) {
      k.box(x - 0.9, x + 0.9, -2, y - 0.1, -1.4, 1.4, '#cfcdc6', 'bt', T.rubble);
      stairs(k, x + d * 0.9, d, y, '#cfcdc6', '#e4e7e4', T.stucco);
    }
    boards.at(k, [-5.4, -1.8, 1.8], y + 1.35, 1.84, 3.3, 0.9);
  } else {
    // riveted iron: one arch springing from brick stair towers, spandrels in open lattice
    const x0 = -a - 0.2,
      x1 = b + 0.2,
      y = 6.25,
      n = hi ? 16 : 8,
      col = '#1f4f5c',
      mid = (x0 + x1) / 2,
      hw = (x1 - x0) / 2,
      arch = (x) => 4.35 + 1.55 * (1 - ((x - mid) / hw) ** 2);
    k.box(x0, x1, y - 0.1, y + 0.12, -1.5, 1.5, '#7a5a3c', '', T.boards);
    for (const z of [-1.5, 1.5]) {
      for (let j = 0; j < n; j++) {
        const A = x0 + ((x1 - x0) * j) / n,
          B = x0 + ((x1 - x0) * (j + 1)) / n;
        k.bar([A, arch(A), z], [B, arch(B), z], 0.26, col);
        k.bar([A, arch(A), z], [A, y, z], 0.1, col);
        if (hi && Math.abs(A + B - 2 * mid) > hw * 0.7) k.bar([A, arch(A), z], [B, y, z], 0.07, col);
      }
      k.bar([x0, y, z], [x1, y, z], 0.24, col);
      k.bar([x0, y + 1.15, z], [x1, y + 1.15, z], 0.1, col);
      // cast railing: uprights and a row of rings
      const m = Math.round((x1 - x0) / (hi ? 0.42 : 1.6));
      for (let j = 0; j <= m; j++) {
        const x = x0 + ((x1 - x0) * j) / m;
        k.box(x - 0.02, x + 0.02, y, y + 1.12, z - 0.02, z + 0.02, col, 'tb');
      }
    }
    for (const [x, d] of [
      [x0, -1],
      [x1, 1],
    ]) {
      const X = [x + (d < 0 ? -2.6 : 0), x + (d < 0 ? 0 : 2.6)];
      k.box(X[0], X[1], -1.5, y + 0.3, -1.7, 1.7, '#ffffff', 'b', T.brick);
      k.box(X[0] - 0.12, X[1] + 0.12, y + 0.2, y + 0.45, -1.82, 1.82, '#d9d2c0', '');
      for (const z of [-1.55, 1.55])
        for (const u of X) k.box(u - 0.2, u + 0.2, y + 0.45, y + 3.1, z - 0.2, z + 0.2, '#ffffff', 'b', T.brick);
      const c = (X[0] + X[1]) / 2;
      k.rough = 0.6;
      k.lathe(
        c,
        0,
        [
          [2.75, y + 3.05],
          [2.7, y + 3.2],
          [1.5, y + 4.2],
          [0.18, y + 4.8],
          [0.14, y + 5.5],
          [0.02, y + 6.3],
        ],
        4,
        '#5f9483',
        T.slate,
        Math.PI / 4,
      );
      k.rough = 0.88;
      bulbs.add(k, c, y + 2.2, 0, 0.42, 0.55, '#ffc98a', 9);
      k.light(c, y + 2.2, 0, '#ffc98a', 12, 0.7);
      stairs(k, x + d * 2.6, d, y, '#ffffff', col, T.brick);
    }
    boards.at(k, [mid], y + 0.62, 1.66, 6, 0.75);
    if (flags && hi)
      flags.bunting(
        [k.ox + x0 * k.c, k.oy + y + 3, k.oz - x0 * k.s],
        [k.ox + x1 * k.c, k.oy + y + 3, k.oz - x1 * k.s],
        ['#f2c11d', '#efece2', '#c12a1d', '#1d5fa8'],
        1.1,
      );
  }
}
// a flight down to the ground behind the barrier, away from the road
function stairs(k, x, d, y, wall, metal, layer) {
  const n = 14,
    l = 6.4;
  for (let j = 0; j < n; j++) {
    const a = x + (d * l * j) / n,
      b = x + (d * l * (j + 1)) / n,
      h = y - ((j + 1) * (y + 0.3)) / n;
    k.box(Math.min(a, b), Math.max(a, b), h - 0.5, h, -0.9, 0.9, '#b9bbb6', 'b');
  }
  for (const z of [-0.95, 0.95]) {
    k.bar([x, y + 1, z], [x + d * l, 0.7, z], 0.07, metal);
    k.bar([x, y - 0.25, z], [x + d * l, -0.55, z], 0.28, metal);
  }
  k.box(x + d * l * 0.5 - 0.3, x + d * l * 0.5 + 0.3, -1, y * 0.5 - 0.5, -0.7, 0.7, wall, 'bt', layer);
}
