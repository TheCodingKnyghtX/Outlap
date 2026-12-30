// Recipes for ordinary buildings: eight districts, each a table of widths, floors, walls, roofs and shopfronts.
// house() draws one plot in a kit: the street front is at z = 0, the body runs back to z = -D, y = 0 is the pavement.
import { T, REP, WIN, DOOR, GATE, SHOP, SIGN, FRONT, ADVERT } from './tiles.js';

const SLATE = ['#77838b', '#6a747b', '#838a8c'],
  CLAY = ['#c8643c', '#b85a38', '#d27a4c'],
  WHITES = ['#f1ece0', '#e9e4d6', '#f4f1e8'];
// weights: repeat an entry to make it likelier
export const DISTRICTS = {
  exchange: {
    floors: [3, 3, 4],
    width: [8, 13.5],
    walls: [
      [T.ashlar, ['#e6dcc2', '#d9d2bf', '#e9e0ca', '#cfcabb']],
      [T.stucco, ['#eee3c8', '#dfd8c6', '#c8d2ce', '#e7cfae']],
    ],
    roofs: ['parapet', 'parapet', 'mansard', 'mansard', 'hip'],
    tiles: SLATE,
    ground: ['arcade', 'door', 'shop', 'arcade'],
    upper: ['balcony', 'plain', 'plain', 'bay'],
    trim: WHITES,
    wins: [1, 2, 6, 3],
    gap: 0.07,
    shops: [14, 7, 15, 20, 21, 17],
    yards: [7],
  },
  customs: {
    floors: [2, 3, 3, 4],
    width: [5.6, 10.8],
    walls: [
      [T.ashlar, ['#c9c9c4', '#b9bdbd', '#d3cfc4']],
      [T.stucco, ['#ecdfbf', '#c7d5d2', '#e3b48c', '#efe9da', '#a9bfc0']],
      [T.brick, ['#ffffff', '#e8d8cc']],
    ],
    roofs: ['side', 'side', 'side', 'street', 'mansard', 'parapet', 'hip'],
    tiles: SLATE,
    ground: ['shop', 'shop', 'shop', 'door', 'arcade'],
    upper: ['shutters', 'plain', 'bay', 'balcony', 'boxes'],
    trim: WHITES,
    wins: [1, 2, 3, 7, 4],
    gap: 0.12,
    shops: [0, 11, 15, 10, 16, 21, 20, 1, 19, 17, 22, 7, 8],
    yards: [4, 1],
  },
  ropewalk: {
    floors: [1, 2, 2, 3],
    width: [7.5, 15],
    walls: [
      [T.brick, ['#ffffff', '#efe0d4', '#ddc8bc', '#f3d9c0']],
      [T.brick, ['#ffffff', '#e2cfc6']],
      [T.stucco, ['#e4dcc8', '#c9b898']],
    ],
    roofs: ['saw', 'side', 'street', 'side', 'parapet'],
    tiles: ['#6a747b', '#8a5a48', '#777d80'],
    ground: ['gate', 'gate', 'garage', 'door', 'shop'],
    upper: ['works', 'works', 'hoist'],
    trim: ['#e8e2d4', '#3f5a5c', '#ded6c4'],
    wins: [10, 11],
    gap: 0.16,
    shops: [11, 19, 6, 16],
    yards: [3, 13, 6, 3, 11],
  },
  point: {
    floors: [1, 1, 2, 2],
    width: [6, 10.5],
    walls: [
      [T.stucco, ['#f7f4ea', '#f3efe3', '#efe9d8', '#f2e4cf']],
      [T.rubble, ['#f4f0e6', '#d8d0c0']],
    ],
    roofs: ['side', 'side', 'side', 'hip'],
    tiles: SLATE,
    ground: ['door'],
    upper: ['shutters', 'plain', 'boxes'],
    trim: ['#1f6577', '#f1ece0', '#a5341f', '#2f5d4a', '#c4a05c'],
    wins: [1, 2, 4, 5],
    gap: 0.4,
    shops: [17, 18, 8],
    yards: [18],
  },
  boatyard: {
    floors: [1, 2, 2, 3],
    width: [5.5, 11.5],
    walls: [
      [T.tarred, ['#4a4744', '#55504a', '#3f4244']],
      [T.boards, ['#984c3c', '#e6e0d0', '#5b7f84', '#cba860']],
      [T.tin, ['#b9c9c2', '#c9c3b2', '#8fa9ad']],
    ],
    roofs: ['street', 'street', 'street', 'side', 'saw'],
    tiles: ['#6a747b', '#7f8a8c', '#8a5a48'],
    ground: ['gate', 'gate', 'garage', 'door'],
    upper: ['hoist', 'hoist', 'works', 'plain'],
    trim: ['#f1ece0', '#cfae5a', '#d7e0dc'],
    wins: [10, 11, 0, 1],
    gap: 0.3,
    shops: [2, 18, 11],
    yards: [2, 5, 11, 18, 2],
  },
  quay: {
    floors: [2, 3, 3, 4, 4],
    width: [4.9, 9.2],
    walls: [
      [T.stucco, ['#bd6c55', '#d8b469', '#437484', '#eee2c6', '#94ae9d', '#d69a80', '#f3eee1', '#6d93a5', '#c7a873', '#96493d']],
      [T.stucco, ['#d8b469', '#f3eee1', '#437484', '#bd6c55', '#94ae9d']],
      [T.brick, ['#ffffff', '#ecd9cc']],
      [T.boards, ['#f1ece0', '#7d9da6', '#d6bd85']],
    ],
    roofs: ['street', 'stepped', 'bell', 'street', 'stepped', 'side', 'hood'],
    tiles: [...CLAY, ...CLAY, '#77838b'],
    ground: ['cafe', 'shop', 'cafe', 'gate', 'arcade', 'shop'],
    upper: ['hoist', 'hoist', 'shutters', 'shutters', 'balcony', 'bay'],
    trim: WHITES,
    wins: [1, 2, 3, 0, 5, 4],
    gap: 0.05,
    shops: [8, 2, 10, 14, 1, 9, 19, 12, 23, 15, 17, 16, 18, 22, 21],
    yards: [4, 1, 2, 18, 12],
  },
  market: {
    floors: [2, 2, 3],
    width: [5.4, 9.6],
    walls: [
      [T.stucco, ['#dfe6e2', '#e9cfa8', '#9fc0c2', '#cc8369', '#f1ece0']],
      [T.brick, ['#ffffff', '#ead6c8']],
    ],
    roofs: ['side', 'street', 'hip', 'side'],
    tiles: [...CLAY, '#77838b'],
    ground: ['shop', 'shop', 'cafe', 'arcade'],
    upper: ['shutters', 'plain', 'boxes', 'balcony'],
    trim: WHITES,
    wins: [1, 2, 5, 6],
    gap: 0.12,
    shops: [12, 9, 22, 10, 23, 12, 17],
    yards: [12],
  },
  tollgate: {
    floors: [1, 2, 2, 3],
    width: [5, 9.6],
    walls: [
      [T.rubble, ['#efe0c0', '#e3d3b4', '#d8cbb2']],
      [T.stucco, ['#efe0bd', '#e2b98f', '#d9cdb0', '#c98f6a']],
    ],
    roofs: ['side', 'side', 'street', 'hip'],
    tiles: [...CLAY, '#9a6a50'],
    ground: ['door', 'shop', 'door', 'cafe'],
    upper: ['shutters', 'shutters', 'plain', 'boxes'],
    trim: ['#f1ece0', '#3e5f58', '#7b2f22'],
    wins: [1, 3, 4, 7],
    gap: 0.16,
    shops: [16, 15, 10, 13, 22, 21, 9],
    yards: [13],
  },
};
export const HILL = {
  walls: ['#f3eee1', '#ecdfbf', '#e8c8a4', '#dfa98a', '#c9d6d2', '#efe9da', '#e4c878', '#f1ece0', '#a9c0bf', '#d98a6a'],
  tiles: [...CLAY, ...CLAY, ...SLATE],
};
const AWN = [
  ['#c12a1d', '#efe9da'],
  ['#1d5a6b', '#efe9da'],
  ['#e0a92e', '#efe9da'],
  ['#2f6a4d', '#efe9da'],
  ['#17385c', '#e9e2d0'],
];
const pick = (R, a) => a[Math.floor(R() * a.length)],
  between = (R, a) => a[0] + R() * (a[1] - a[0]);
// low houses between tall ones: rarely two the same height side by side
const rhythm = (R, st, last) => {
  let f = pick(R, st.floors);
  for (let i = 0; i < 3 && f === last; i++) f = pick(R, st.floors);
  return f;
};
// names are used in turn, so a street does not have three bakeries side by side
const turn = (st, key) => {
  const n = (st[key + 'N'] = (st[key + 'N'] || 0) + 1);
  return st[key][(n - 1) % st[key].length];
};
const glowOf = (R, p, lo, hi) => (R() < p ? Math.floor((lo + R() * (hi - lo)) * 16) * 4 + (R() < 0.08 ? 3 : Math.floor(R() * 3)) : 0);

// triangle or gable end facing +z
function tri(k, x0, x1, y0, xm, y1, z, layer, col, s0 = 1, s1 = s0) {
  const r = 1 / REP[layer];
  k.quad(
    [x0, y0, z],
    [x1, y0, z],
    [xm, y1, z],
    [xm, y1, z],
    layer,
    [x0 * r, y0 * r, x1 * r, y0 * r, xm * r, y1 * r, xm * r, y1 * r],
    col,
    s0,
    s1,
  );
}
// one floor of a front: solid wall between the openings, openings set back by their own depth
function storey(k, x0, x1, y0, y1, ops, layer, col, s0, s1) {
  let x = x0;
  const mixS = (y) => s0 + ((s1 - s0) * (y - y0)) / (y1 - y0);
  for (const o of ops) {
    k.wall(x, o.x0, y0, y1, 0, layer, col, s0, s1);
    k.wall(o.x0, o.x1, y0, o.y0, 0, layer, col, s0, mixS(o.y0));
    k.wall(o.x0, o.x1, o.y1, y1, 0, layer, col, mixS(o.y1), s1);
    const d = o.d || 0;
    k.glow = o.glow || 0;
    k.pic(o.pic, o.x0, o.x1, o.y0, o.y1, -d, o.col, d ? 0.94 : 1);
    k.glow = 0;
    if (d) {
      const c = o.rev || col;
      k.flat([o.x0, o.y0, 0], [o.x0, o.y0, -d], [o.x0, o.y1, -d], [o.x0, o.y1, 0], c, 0.8);
      k.flat([o.x1, o.y0, -d], [o.x1, o.y0, 0], [o.x1, o.y1, 0], [o.x1, o.y1, -d], c, 0.8);
      k.flat([o.x0, o.y1, -d], [o.x1, o.y1, -d], [o.x1, o.y1, 0], [o.x0, o.y1, 0], c, 0.5);
      k.flat([o.x0, o.y0, 0], [o.x1, o.y0, 0], [o.x1, o.y0, -d], [o.x0, o.y0, -d], c, 0.9);
    }
    x = o.x1;
  }
  k.wall(x, x1, y0, y1, 0, layer, col, s0, s1);
}
// wall top cut to a shape: pts run left to right, y0 is the wall head, the slab is z1 (front) to z0 (back) thick
export function profile(k, pts, y0, z0, z1, layer, col, cap) {
  const r = 1 / REP[layer];
  for (let i = 0; i < pts.length - 1; i++) {
    const [xa, ya] = pts[i],
      [xb, yb] = pts[i + 1];
    if (xb - xa > 0.01) {
      k.quad(
        [xa, y0, z1],
        [xb, y0, z1],
        [xb, yb, z1],
        [xa, ya, z1],
        layer,
        [xa * r, y0 * r, xb * r, y0 * r, xb * r, yb * r, xa * r, ya * r],
        col,
      );
      k.quad(
        [xb, y0, z0],
        [xa, y0, z0],
        [xa, ya, z0],
        [xb, yb, z0],
        layer,
        [xb * r, y0 * r, xa * r, y0 * r, xa * r, ya * r, xb * r, yb * r],
        col,
        0.9,
      );
    }
    // coping follows the outline, a little proud
    const e = 0.07;
    if (xb - xa < 0.01) {
      const up = yb > ya;
      if (up) k.flat([xa, ya, z0 - e], [xa, ya, z1 + e], [xb, yb, z1 + e], [xb, yb, z0 - e], cap, 0.9);
      else k.flat([xa, yb, z1 + e], [xa, yb, z0 - e], [xa, ya, z0 - e], [xa, ya, z1 + e], cap, 0.9);
    } else {
      const h = 0.14;
      k.flat([xa, ya, z1 + e], [xb, yb, z1 + e], [xb, yb, z0 - e], [xa, ya, z0 - e], cap);
      k.flat([xa, ya - h, z1 + e], [xb, yb - h, z1 + e], [xb, yb, z1 + e], [xa, ya, z1 + e], cap, 0.96);
    }
  }
}
export function chimney(k, x, z, y0, y1, w, d, col, layer, pots) {
  k.box(x - w / 2, x + w / 2, y0, y1, z - d / 2, z + d / 2, col, 'bt', layer);
  if (!pots) return;
  k.box(x - w / 2 - 0.08, x + w / 2 + 0.08, y1, y1 + 0.16, z - d / 2 - 0.08, z + d / 2 + 0.08, '#b9b2a2', '');
  for (let i = 0; i < pots; i++) {
    const q = z + ((i + 0.5) / pots - 0.5) * d * 0.9;
    k.box(x - 0.13, x + 0.13, y1 + 0.16, y1 + 0.62, q - 0.13, q + 0.13, '#c0633f', 'b');
  }
}
function dormer(k, x, y, z, R, wall, roofL, roofC, trim, hi) {
  const w = 0.75,
    h = 1.5,
    d = 1.9;
  k.glow = glowOf(R, 0.35, 0.5, 0.8);
  k.pic(WIN[R() > 0.5 ? 0 : 1], x - w + 0.12, x + w - 0.12, y + 0.08, y + h - 0.05, z + 0.02, trim);
  k.glow = 0;
  k.box(x - w, x + w, y - 0.4, y + h, z - d, z, wall, hi ? 'kbt' : 'kbtlr', T.stucco);
  const o = 0.18,
    r = 0.62;
  k.slab(
    [x - w - o, y + h - o * 0.8, z - d],
    [x - w - o, y + h - o * 0.8, z + o],
    [x, y + h + r, z + o],
    [x, y + h + r, z - d],
    roofL,
    roofC,
    0.8,
  );
  k.slab(
    [x + w + o, y + h - o * 0.8, z + o],
    [x + w + o, y + h - o * 0.8, z - d],
    [x, y + h + r, z - d],
    [x, y + h + r, z + o],
    roofL,
    roofC,
    0.8,
  );
  tri(k, x - w, x + w, y + h, x, y + h + r - 0.06, z, T.stucco, trim, 0.95);
}
function eave(k, W, y, z, trim, hi) {
  // fascia, and the shaded underside that makes the roof sit on the wall
  k.flat([-W / 2, y - 0.2, z], [W / 2, y - 0.2, z], [W / 2, y, z], [-W / 2, y, z], trim, 0.92);
  if (hi) k.flat([-W / 2, y - 0.2, 0], [W / 2, y - 0.2, 0], [W / 2, y - 0.2, z], [-W / 2, y - 0.2, z], trim, 0.45);
}
const farQ = (k, W, y0, y1, layer, col, off, g) => {
  // whole wall with its windows painted on, always a round number of bays
  const n = Math.max(1, Math.round(W / 2.7)) / 4,
    f = Math.max(1, Math.round((y1 - Math.max(0, y0)) / 3.2)) / 2,
    v0 = y0 < 0 ? (y0 / 3.2) * 0.5 : 0;
  k.glow = g;
  k.quad([-W / 2, y0, 0], [W / 2, y0, 0], [W / 2, y1, 0], [-W / 2, y1, 0], layer, [off, v0, off + n, v0, off + n, f, off, f], col, 0.82, 1);
  k.glow = 0;
};

// roofs return the height of the highest point, so that chimneys and weather vanes know where to stand
function roof(k, R, type, W, D, H, c) {
  const { rl, rc, layer, col, trim, hi, openL, openR } = c,
    o = 0.42;
  const sides = (h, xm = 0) => {
    // triangle above each party wall; also seen above lower neighbours
    k.within(-W / 2, 0, -D / 2, -Math.PI / 2, () => tri(k, -D / 2, D / 2, H, xm, H + h, 0, layer, col, 0.94));
    k.within(W / 2, 0, -D / 2, Math.PI / 2, () => tri(k, -D / 2, D / 2, H, -xm, H + h, 0, layer, col, 0.94));
  };
  if (type === 'side' || type === 'hip') {
    const p = c.pitch || 0.72 + R() * 0.22,
      h = (D / 2) * p,
      e = H - o * p,
      vl = openL ? 0.2 : 0,
      vr = openR ? 0.2 : 0,
      hip = type === 'hip' ? Math.min(D / 2, W * 0.42) : 0,
      xl = -W / 2 - vl,
      xr = W / 2 + vr;
    k.slab([xl, e, o], [xr, e, o], [W / 2 + (hip ? -hip : vr), H + h, -D / 2], [-W / 2 + (hip || -vl), H + h, -D / 2], rl, rc);
    k.slab([xr, e, -D - o], [xl, e, -D - o], [-W / 2 + (hip || -vl), H + h, -D / 2], [W / 2 + (hip ? -hip : vr), H + h, -D / 2], rl, rc);
    if (hip) {
      const tip = (x, xo, a, b) => k.slab([xo, e, a], [xo, e, b], [x, H + h, -D / 2], [x, H + h, -D / 2], rl, rc);
      tip(-W / 2 + hip, xl, -D - o, o);
      tip(W / 2 - hip, xr, o, -D - o);
    } else {
      sides(h);
      if (hi) k.box(-W / 2 - vl, W / 2 + vr, H + h - 0.05, H + h + 0.13, -D / 2 - 0.16, -D / 2 + 0.16, rc, 'b');
    }
    eave(k, W, e, o, trim, hi);
    if (c.dormers && W > 6)
      for (let i = 0; i < c.dormers; i++) dormer(k, ((i + 0.5) / c.dormers - 0.5) * W, H + 0.5, -0.5, R, col, rl, rc, trim, hi);
    return H + h;
  }
  if (type === 'street' || type === 'stepped' || type === 'bell' || type === 'hood') {
    const p = c.pitch || 1 + R() * 0.35,
      h = (W / 2) * p,
      front = type === 'street' ? 0.34 : type === 'hood' ? 1.3 : 0,
      s = 0.1;
    k.slab([-W / 2 - s, H - s * p, -D], [-W / 2 - s, H - s * p, front], [0, H + h, front], [0, H + h, -D], rl, rc);
    k.slab([W / 2 + s, H - s * p, front], [W / 2 + s, H - s * p, -D], [0, H + h, -D], [0, H + h, front], rl, rc);
    k.within(0, 0, -D, Math.PI, () => tri(k, -W / 2, W / 2, H, 0, H + h, 0, layer, col, 0.9));
    if (type === 'street' || type === 'hood') {
      tri(k, -W / 2, W / 2, H, 0, H + h, 0, layer, col, 1, 0.8);
      // bargeboards
      const t = 0.24;
      k.flat([-W / 2 - s, H - s * p - t, front], [0, H + h - t, front], [0, H + h, front], [-W / 2 - s, H - s * p, front], trim);
      k.flat([0, H + h - t, front], [W / 2 + s, H - s * p - t, front], [W / 2 + s, H - s * p, front], [0, H + h, front], trim);
      if (hi) {
        k.flat([-W / 2, H - t, 0], [0, H + h - t, 0], [0, H + h - t, front], [-W / 2, H - t, front], trim, 0.42);
        k.flat([0, H + h - t, 0], [W / 2, H - t, 0], [W / 2, H - t, front], [0, H + h - t, front], trim, 0.42);
      }
    } else if (type === 'stepped') {
      const n = Math.max(3, Math.round(W / 1.5)),
        a = [];
      for (let i = 0; i < n; i++) {
        const x0 = -W / 2 + (i * W * 0.5 * 0.86) / n,
          y = H + 0.75 + (i * (h + 0.35)) / n;
        a.push([x0, i ? a[a.length - 1][1] : H], [x0, y]);
      }
      const last = a[a.length - 1],
        b = a.map(([x, y]) => [-x, y]).reverse();
      a.push([last[0], last[1]]);
      profile(k, [...a, ...b], H, -0.34, 0.03, layer, col, trim);
    } else {
      // curved gable
      const P = [
          [-0.5, 0],
          [-0.5, 0.16],
          [-0.43, 0.2],
          [-0.38, 0.34],
          [-0.3, 0.5],
          [-0.22, 0.62],
          [-0.22, 0.74],
          [-0.16, 0.8],
          [-0.12, 0.94],
          [-0.05, 1.05],
          [0, 1.08],
        ],
        pts = [
          ...P,
          ...P.slice(0, -1)
            .map(([x, y]) => [-x, y])
            .reverse(),
        ].map(([x, y]) => [x * W, H + y * (h + 0.5)]);
      profile(k, pts, H, -0.34, 0.03, layer, col, trim);
    }
    return H + h;
  }
  if (type === 'mansard') {
    const h = 2.7,
      i = 0.95,
      t = 0.7;
    k.slab([-W / 2, H, 0.12], [W / 2, H, 0.12], [W / 2, H + h, -i], [-W / 2, H + h, -i], rl, rc);
    k.slab([W / 2, H, -D - 0.12], [-W / 2, H, -D - 0.12], [-W / 2, H + h, -D + i], [W / 2, H + h, -D + i], rl, rc);
    k.slab([-W / 2, H + h, -i], [W / 2, H + h, -i], [W / 2, H + h + t, -D / 2], [-W / 2, H + h + t, -D / 2], T.tin, '#8d979b');
    k.slab([W / 2, H + h, -D + i], [-W / 2, H + h, -D + i], [-W / 2, H + h + t, -D / 2], [W / 2, H + h + t, -D / 2], T.tin, '#8d979b');
    for (const [x, yaw] of [
      [-W / 2, -Math.PI / 2],
      [W / 2, Math.PI / 2],
    ])
      k.within(x, 0, -D / 2, yaw, () =>
        k.slab([-D / 2, H, 0], [D / 2, H, 0], [D / 2 - i, H + h + 0.1, 0], [-D / 2 + i, H + h + 0.1, 0], layer, col, 0.94),
      );
    k.box(-W / 2, W / 2, H - 0.32, H + 0.05, 0, 0.42, trim, 'k');
    const n = Math.max(2, Math.round(W / 3));
    for (let j = 0; j < n; j++) dormer(k, ((j + 0.5) / n - 0.5) * W, H + 0.55, 0.02, R, trim, rl, rc, trim, hi);
    return H + h + t;
  }
  if (type === 'saw') {
    const n = Math.max(2, Math.round(W / 4.2)),
      w = W / n,
      h = 2;
    for (let j = 0; j < n; j++) {
      const x = -W / 2 + j * w;
      k.slab([x + w, H, 0.1], [x + w, H, -D], [x, H + h, -D], [x, H + h, 0.1], rl, rc);
      k.glow = glowOf(R, 0.5, 0.5, 0.8);
      k.within(x, 0, -D / 2, -Math.PI / 2, () => {
        const m = Math.round(D / 3);
        for (let q = 0; q < m; q++) k.pic(WIN[10], -D / 2 + (q * D) / m, -D / 2 + ((q + 1) * D) / m, H, H + h, 0, '#d9dedb');
      });
      k.glow = 0;
      tri(k, x, x + w, H, x, H + h, 0, layer, col);
      k.within(0, 0, -D, Math.PI, () => tri(k, -x - w, -x, H, -x, H + h, 0, layer, col, 0.9));
      k.flat([x, H + h - 0.22, 0.12], [x + w, H - 0.2, 0.12], [x + w, H + 0.02, 0.12], [x, H + h + 0.02, 0.12], trim);
    }
    return H + h;
  }
  // flat roof behind a parapet
  const h = 1.05;
  k.slab([-W / 2, H, 0], [W / 2, H, 0], [W / 2, H, -D], [-W / 2, H, -D], T.stucco, '#8f8d86');
  k.box(-W / 2 - 0.02, W / 2 + 0.02, H - 0.35, H - 0.05, 0, 0.45, trim, 'k');
  if (hi) k.box(-W / 2, W / 2, H - 0.62, H - 0.45, 0, 0.2, trim, 'k');
  const mid = W > 8 && R() > 0.4;
  profile(
    k,
    mid
      ? [
          [-W / 2, H],
          [-W / 2, H + h],
          [-W * 0.18, H + h],
          [-W * 0.18, H + h + 0.5],
          [0, H + h + 1.05],
          [W * 0.18, H + h + 0.5],
          [W * 0.18, H + h],
          [W / 2, H + h],
          [W / 2, H],
        ]
      : [
          [-W / 2, H],
          [-W / 2, H + h],
          [W / 2, H + h],
          [W / 2, H],
        ],
    H - 0.05,
    -0.3,
    0.02,
    layer,
    col,
    trim,
  );
  for (const [x, yaw] of [
    [-W / 2, -Math.PI / 2],
    [W / 2, Math.PI / 2],
  ])
    k.within(x, 0, -D / 2, yaw, () => {
      k.wall(-D / 2, D / 2, H, H + 0.6, 0, layer, col, 0.94);
      k.flat([D / 2, H, -0.25], [-D / 2, H, -0.25], [-D / 2, H + 0.6, -0.25], [D / 2, H + 0.6, -0.25], col, 0.8);
      k.flat([-D / 2, H + 0.6, 0], [D / 2, H + 0.6, 0], [D / 2, H + 0.6, -0.25], [-D / 2, H + 0.6, -0.25], trim);
    });
  if (R() > 0.35) k.box(-W * 0.2, W * 0.12, H, H + 2.3, -D * 0.75, -D * 0.45, '#c9c5b8', 'b');
  return H + h;
}

export function awning(k, R, x0, x1, y, out, hi) {
  const [a, b] = pick(R, AWN),
    n = hi ? Math.max(4, Math.round((x1 - x0) / 0.5)) : 2,
    dy = out * 0.42;
  for (let i = 0; i < n; i++) {
    const p = x0 + ((x1 - x0) * i) / n,
      q = x0 + ((x1 - x0) * (i + 1)) / n,
      c = i % 2 ? b : a;
    k.flat([p, y - dy, out], [q, y - dy, out], [q, y, 0.02], [p, y, 0.02], c);
    k.flat([p, y - dy - 0.24, out], [q, y - dy - 0.24, out], [q, y - dy, out], [p, y - dy, out], c, 0.96);
    if (hi) k.flat([q, y - dy, out], [p, y - dy, out], [p, y, 0.02], [q, y, 0.02], c, 0.55);
  }
}
function railing(k, x0, x1, y, z0, z1, col) {
  const n = Math.max(4, Math.round((x1 - x0) / 0.17));
  k.box(x0, x1, y + 0.96, y + 1.03, z1 - 0.06, z1, col, '');
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    k.flat([x - 0.022, y, z1 - 0.03], [x + 0.022, y, z1 - 0.03], [x + 0.022, y + 0.96, z1 - 0.03], [x - 0.022, y + 0.96, z1 - 0.03], col);
  }
  for (const x of [x0, x1]) k.box(x - 0.03, x + 0.03, y, y + 1.03, z0, z1, col, 'b');
}
function hangingSign(k, x, y, sign, col) {
  k.box(x - 0.03, x + 0.03, y + 0.42, y + 0.48, 0, 1.15, '#23282b', 'k');
  for (const s of [-1, 1])
    k.within(x, 0, 0.62, (s * Math.PI) / 2, () => {
      k.pic(sign, -0.46, 0.46, y + 0.0, y + 0.4, 0.035, col);
    });
}

// a plot on the street; o: { level, openL, openR, advert }
export function house(k, R, W, D, st, o) {
  const hi = o.level > 0,
    [layer, cols] = pick(R, st.walls);
  let col = pick(R, cols);
  for (let i = 0; i < 6 && col === o.last; i++) col = pick(R, cols);
  const trim = pick(R, st.trim),
    ind = st.wins[0] === 10,
    floors = o.floors || rhythm(R, st, o.lastFloors),
    lift = R() * 0.45, // no two eaves quite level
    type = o.roof || pick(R, st.roofs),
    clay = pick(R, st.tiles),
    rl = clay[1] > 'a' || /^#(b8|c8|d2|9a)/.test(clay) ? T.pantile : layer === T.tin ? T.tin : T.slate,
    ground = pick(R, st.ground),
    upper = pick(R, st.upper),
    dep = hi ? 0.2 : 0,
    gh = (ground === 'gate' || ground === 'arcade' ? 3.9 : ground === 'door' ? 3.1 : 3.7) + (ground === 'door' ? lift * 0.5 : 0),
    bays = Math.max(2, Math.round(W / (ind ? 2.9 : 2.55))),
    bw = W / bays,
    nWin = pick(R, st.wins),
    ww = Math.min(bw * 0.56, ind ? 1.7 : 1.15),
    hs = [gh];
  for (let i = 1; i < floors; i++) hs.push(3 - i * 0.12 + lift + (ind ? 0.3 : 0));
  const H = hs.reduce((a, b) => a + b, 0),
    x0 = -W / 2,
    x1 = W / 2;
  const shutter = upper === 'shutters' ? pick(R, ['#2c5f55', '#24516a', '#8f2f22', '#e6e0d0', '#4a5b4a']) : null,
    door = pick(R, DOOR),
    hoist = upper === 'hoist' && bays > 1,
    mid = (bays - 1) / 2;
  k.rough = 0.9;
  // plinth down into the ground, then the ground floor
  k.wall(x0, x1, -1.7, 0.0, 0, layer, col, 0.62, 0.7);
  if (hi) k.box(x0, x1, 0, 0.55, 0, 0.07, trim === '#f1ece0' ? '#a9a294' : '#b3ab9a', 'kb');
  const ops = [];
  const oneWin = (i, y, h, pic, extra = {}) => {
    const cx = x0 + (i + 0.5) * bw;
    return {
      x0: cx - ww / 2,
      x1: cx + ww / 2,
      y0: y,
      y1: y + h,
      pic,
      col: trim,
      d: dep,
      glow: glowOf(R, 0.36, 0.45, 0.85),
      ...extra,
    };
  };
  const shopLike = ground === 'shop' || ground === 'cafe';
  if (!hi) {
    // lowest quality: the whole front is one wall with its windows painted on, the shop a picture on it
    const lay = [T.boards, T.tarred, T.tin].includes(layer) || !shutter ? T.farA : T.farB;
    farQ(k, W, 0, H, lay, col, Math.floor(R() * 4) / 4, glowOf(R, 0.8, 0.45, 0.85));
    if (shopLike || ground === 'arcade') {
      const name = shopLike ? turn(st, 'shops') : -1,
        c = pick(R, ['#1d4a57', '#7e1f18', '#24402c', '#efe9da', '#25282c', '#c79a3a', '#3d6f86']),
        sw = Math.min(W - 1, 5.4);
      k.glow = glowOf(R, 0.85, 0.8, 1.25);
      k.pic(SHOP[shopLike ? FRONT[name] : 4], x0 + 0.35, x1 - 0.35, 0.05, 2.8, 0.04, c);
      k.glow = 0;
      k.flat([x0 + 0.2, 2.8, 0.06], [x1 - 0.2, 2.8, 0.06], [x1 - 0.2, 3.5, 0.06], [x0 + 0.2, 3.5, 0.06], shopLike ? c : trim);
      if (shopLike) {
        k.pic(SIGN[name], -sw / 2, sw / 2, 2.86, 2.86 + Math.min(0.54, sw / 8), 0.09);
        if (R() < 0.7) awning(k, R, x0 + 0.4, x1 - 0.4, 2.86, 1.4, false);
      }
    } else if (ground === 'gate' || ground === 'garage') {
      const sw = Math.min(W * 0.72, 6.4);
      k.pic(GATE[ground === 'gate' ? 0 : 1], -1.5, 1.5, 0.03, 2.95, 0.04, pick(R, ['#2c5f6b', '#8f2f22', '#3f5a48']));
      k.pic(SIGN[turn(st, 'yards')], -sw / 2, sw / 2, 3.1, 3.1 + sw / 8, 0.05);
    } else k.pic(door, -0.6, 0.6, 0.1, 2.5, 0.04, trim);
  } else if (shopLike) {
    const n = W > 9.5 ? 2 : 1,
      side = W > 6.4 && n === 1 ? 1.5 : 0,
      f = R() > 0.5,
      a = x0 + 0.35 + (side && f ? side : 0),
      b = x1 - 0.35 - (side && !f ? side : 0),
      paintC = pick(R, ['#1d4a57', '#7e1f18', '#24402c', '#efe9da', '#25282c', '#c79a3a', '#3d6f86']),
      name = turn(st, 'shops'),
      list = [];
    for (let i = 0; i < n; i++) {
      const p = a + ((b - a) * i) / n + (i ? 0.2 : 0),
        q = a + ((b - a) * (i + 1)) / n - (i < n - 1 ? 0.2 : 0);
      list.push({
        x0: p,
        x1: q,
        y0: 0.05,
        y1: 2.75,
        pic: SHOP[FRONT[name]],
        col: paintC,
        rev: paintC,
        d: hi ? 0.24 : 0,
        glow: glowOf(R, 0.82, 0.8, 1.25),
      });
    }
    if (side) {
      const cx = f ? x0 + 0.95 : x1 - 0.95;
      list.push({
        x0: cx - 0.5,
        x1: cx + 0.5,
        y0: 0.05,
        y1: 2.45,
        pic: door,
        col: trim,
        d: dep,
        glow: glowOf(R, 0.5, 0.5, 0.8),
      });
    }
    list.sort((p, q) => p.x0 - q.x0);
    storey(k, x0, x1, 0, gh, list, layer, col, 0.74, 1);
    // fascia with the shop's name, awning, bracket sign
    const sign = SIGN[name],
      sw = Math.min(b - a - 0.3, 5.4),
      cx = (a + b) / 2;
    k.box(a - 0.12, b + 0.12, 2.82, 3.42, 0, 0.16, paintC, 'k');
    k.box(a - 0.18, b + 0.18, 3.42, 3.52, 0, 0.3, trim, 'k');
    k.glow = R() < 0.55 ? 4 * 14 + 1 : 0;
    k.pic(sign, cx - sw / 2, cx + sw / 2, 2.86, 2.86 + Math.min(0.54, sw / 8), 0.185);
    k.glow = 0;
    if (R() < (ground === 'cafe' ? 0.95 : 0.62)) awning(k, R, a, b, 2.86, 1.25 + R() * 0.5, hi);
    if (hi && R() < 0.5) hangingSign(k, f ? x1 - 0.3 : x0 + 0.3, 3.7, sign, '#ffffff');
    const lit = list.find((q) => q.glow && q.x1 - q.x0 > 2);
    if (lit) k.light(cx, 1.9, 1.3, '#ffc27a', 7.5, 0.3);
  } else if (ground === 'gate' || ground === 'garage') {
    const gw = Math.min(W * 0.42, 3.1),
      g = GATE[ground === 'gate' ? 0 : 1],
      c = ground === 'gate' ? pick(R, ['#2c5f6b', '#8f2f22', '#3f5a48', '#5d5044']) : pick(R, ['#2f6577', '#c9c4b6', '#a63d2f']),
      list = [];
    const at = R() > 0.5 ? 0 : (R() > 0.5 ? 1 : -1) * W * 0.18;
    for (let i = 0; i < bays; i++) {
      const w = oneWin(i, 1.1, 1.6, WIN[ind ? 10 : nWin]);
      if (w.x1 < at - gw / 2 - 0.25 || w.x0 > at + gw / 2 + 0.25) list.push(w);
    }
    list.push({
      x0: at - gw / 2,
      x1: at + gw / 2,
      y0: 0.03,
      y1: 2.95,
      pic: g,
      col: c,
      d: hi ? 0.3 : 0,
      glow: 0,
    });
    list.sort((p, q) => p.x0 - q.x0);
    storey(k, x0, x1, 0, gh, list, layer, col, 0.74, 1);
    k.box(at - gw / 2 - 0.25, at + gw / 2 + 0.25, 2.95, 3.3, 0, 0.12, '#b9b2a2', 'k');
    if (R() < 0.7) {
      const sw = Math.min(W * 0.72, 6.4);
      k.pic(
        SIGN[turn(st, 'yards')],
        at - sw / 2 < x0 ? x0 + 0.2 : at - sw / 2,
        at - sw / 2 < x0 ? x0 + 0.2 + sw : Math.min(at + sw / 2, x1 - 0.1),
        3.36,
        3.36 + sw / 8,
        0.05,
      );
    }
  } else if (ground === 'arcade') {
    const n = Math.max(2, Math.round(W / 3.1)),
      w = W / n,
      list = [];
    for (let i = 0; i < n; i++) {
      const cx = x0 + (i + 0.5) * w;
      list.push({
        x0: cx - w * 0.38,
        x1: cx + w * 0.38,
        y0: 0.05,
        y1: 3.15,
        pic: i === n >> 1 ? DOOR[i % 4] : SHOP[(i * 2 + 1) % 6],
        col: trim,
        d: hi ? 1.5 : 0,
        glow: glowOf(R, 0.9, 0.8, 1.2),
      });
    }
    if (list.length > 2) list[n >> 1].pic = SHOP[4];
    k.wash(0.12); // lamps under the arches
    storey(k, x0, x1, 0, gh, list, layer, col, 0.74, 1);
    k.wash(0);
    k.box(x0, x1, 3.45, 3.72, 0, 0.16, trim, 'k');
    if (hi) for (const q of list) k.box((q.x0 + q.x1) / 2 - 0.16, (q.x0 + q.x1) / 2 + 0.16, 3.05, 3.5, 0, 0.1, trim, 'k');
  } else {
    const di = Math.floor(R() * bays);
    for (let i = 0; i < bays; i++) {
      const cx = x0 + (i + 0.5) * bw;
      if (i === di)
        ops.push({
          x0: cx - 0.55,
          x1: cx + 0.55,
          y0: 0.28,
          y1: 2.6,
          pic: door,
          col: trim,
          d: hi ? 0.28 : 0,
          glow: glowOf(R, 0.6, 0.6, 0.9),
        });
      else ops.push(oneWin(i, 0.95, 1.65, WIN[nWin]));
    }
    storey(k, x0, x1, 0, gh, ops, layer, col, 0.74, 1);
    const cx = x0 + (di + 0.5) * bw;
    k.box(cx - 0.8, cx + 0.8, 0, 0.27, 0, 0.5, '#b7b0a0', 'kb');
    if (hi) {
      k.box(cx - 0.85, cx + 0.85, 2.72, 2.86, 0, 0.55, trim, 'k');
      for (const w of ops)
        if (w.y0 > 0.5) {
          k.box(w.x0 - 0.12, w.x1 + 0.12, w.y0 - 0.12, w.y0, 0, 0.13, trim, 'k');
          if (shutter) shutters(k, w, shutter);
        }
    }
  }
  // upper floors
  let y = gh;
  for (let f = 1; f < floors && hi; f++) {
    const h = hs[f],
      list = [],
      french = upper === 'balcony' && f < 3,
      wy = y + (french ? 0.12 : 0.85),
      wh = Math.min(h - (french ? 0.6 : 1.3), ww * 2.05);
    for (let i = 0; i < bays; i++) {
      if (hoist && Math.abs(i - mid) < 0.6) {
        if (i !== Math.floor(mid)) continue;
        const cx = 0;
        list.push({
          x0: cx - 0.75,
          x1: cx + 0.75,
          y0: y + 0.2,
          y1: y + h - 0.65,
          pic: WIN[R() > 0.6 ? 15 : 14],
          col: pick(R, ['#7a5a3c', '#2c5f6b', '#8f2f22']),
          d: dep * 1.3,
          glow: glowOf(R, 0.3, 0.6, 0.8),
        });
      } else if (R() < (ind ? 0.05 : 0.02)) continue;
      else
        list.push(
          oneWin(
            i,
            wy,
            french ? h - 0.7 : ind ? 2 : wh,
            WIN[french ? 8 + (i % 2) : ind ? 10 + (R() > 0.6 ? 1 : 0) : R() > 0.45 ? nWin : pick(R, st.wins)],
          ),
        );
    }
    list.sort((p, q) => p.x0 - q.x0);
    storey(k, x0, x1, y, y + h, list, layer, col, 1, f === floors - 1 ? 0.84 : 1);
    if (hi)
      for (const w of list) {
        if (!french) k.box(w.x0 - 0.12, w.x1 + 0.12, w.y0 - 0.12, w.y0, 0, 0.14, trim, 'k');
        if (layer !== T.tarred && layer !== T.tin) k.box(w.x0 - 0.14, w.x1 + 0.14, w.y1, w.y1 + 0.17, 0, 0.07, trim, 'kt');
        if (shutter) shutters(k, w, shutter);
        if (upper === 'boxes' && R() < 0.6) {
          k.box(w.x0, w.x1, w.y0 - 0.02, w.y0 + 0.2, 0.02, 0.28, '#7a5a3c', 'kb');
          for (let j = 0; j < 4; j++) {
            const q = w.x0 + ((j + 0.5) * (w.x1 - w.x0)) / 4;
            k.box(
              q - 0.12,
              q + 0.12,
              w.y0 + 0.18,
              w.y0 + 0.4 + R() * 0.1,
              0.02,
              0.32,
              pick(R, ['#c8453a', '#4f7f45', '#e7b8c0', '#4f7f45']),
              'kb',
            );
          }
        }
      }
    if (french) {
      const a = list[0].x0 - 0.35,
        b = list[list.length - 1].x1 + 0.35;
      if (R() < 0.45 || !hi) {
        k.box(a, b, y - 0.05, y + 0.08, 0, 0.85, trim, 'k');
        if (hi) railing(k, a, b, y + 0.08, 0, 0.85, '#262b2e');
        else k.flat([a, y + 0.08, 0.84], [b, y + 0.08, 0.84], [b, y + 0.95, 0.84], [a, y + 0.95, 0.84], '#5b6468');
      } else
        for (const w of list) {
          k.box(w.x0 - 0.2, w.x1 + 0.2, y - 0.02, y + 0.09, 0, 0.55, trim, 'k');
          railing(k, w.x0 - 0.2, w.x1 + 0.2, y + 0.09, 0, 0.55, '#262b2e');
        }
    }
    if (hi && f === 1 && !french && R() < 0.5) k.box(x0, x1, y - 0.1, y + 0.08, 0, 0.09, trim, 'k');
    y += h;
  }
  // hides hairline gaps between wall pieces; an arcade is deeper than this and has to stay open
  const y0 = ground === 'arcade' ? gh : 0;
  if (hi) k.flat([x0, y0, -0.34], [x1, y0, -0.34], [x1, H, -0.34], [x0, H, -0.34], col, 0.4);
  if (hi && upper === 'bay' && floors > 2) {
    // a glazed bay over two floors
    const cx = bays % 2 ? 0 : (R() > 0.5 ? 0.5 : -0.5) * bw,
      w = 1.25,
      z = 0.8,
      ya = gh + 0.35,
      yb = gh + hs[1] + hs[2] - 0.6;
    k.box(cx - w, cx + w, ya - 0.25, ya + 0.6, 0, z, trim, 'k');
    for (let f = 0; f < 2; f++) {
      const a = ya + 0.6 + f * ((yb - ya - 0.6) / 2),
        b = a + (yb - ya - 0.6) / 2 - 0.3;
      k.glow = glowOf(R, 0.5, 0.6, 0.9);
      k.pic(WIN[2], cx - w, cx, a, b, z, trim);
      k.pic(WIN[2], cx, cx + w, a, b, z, trim);
      k.within(cx - w, 0, z / 2, -Math.PI / 2, () => k.pic(WIN[0], -z / 2, z / 2, a, b, 0, trim, 0.94));
      k.within(cx + w, 0, z / 2, Math.PI / 2, () => k.pic(WIN[0], -z / 2, z / 2, a, b, 0, trim, 0.94));
      k.glow = 0;
      k.box(cx - w, cx + w, b, b + 0.3, 0, z, trim, 'k');
    }
    k.slab([cx - w - 0.1, yb, z + 0.1], [cx + w + 0.1, yb, z + 0.1], [cx + w - 0.2, yb + 0.6, 0], [cx - w + 0.2, yb + 0.6, 0], rl, clay);
  }
  // sides and back: painted windows are enough there
  const plain = layer === T.stucco ? T.farA : 0,
    g = glowOf(R, 0.7, 0.45, 0.75);
  for (const s of [-1, 1]) {
    const open = s < 0 ? o.openL : o.openR;
    k.within((s * W) / 2, 0, -D / 2, (s * Math.PI) / 2, () => {
      if (open && plain && D > 6) farQ(k, D, -1.7, H, R() > 0.5 ? T.farA : T.farB, col, Math.floor(R() * 4) / 4, g);
      else k.wall(-D / 2, D / 2, -1.7, H, 0, layer, col, 0.8, 0.94);
      if (open && o.advert !== undefined && D > 7.5 && H > 8.5)
        k.pic(ADVERT[o.advert % 2], -D * 0.36, D * 0.36, H - D * 0.42, H - D * 0.06, 0.06);
      else if (open && hi && !plain) {
        for (const x of [-D * 0.22, D * 0.22]) {
          k.glow = glowOf(R, 0.4, 0.5, 0.8);
          k.pic(WIN[nWin], x - 0.5, x + 0.5, gh + 0.8, gh + 2.5, 0.05, trim);
          k.glow = 0;
        }
      }
    });
  }
  k.within(0, 0, -D, Math.PI, () => {
    if (plain) farQ(k, W, -1.7, H, T.farA, col, Math.floor(R() * 4) / 4, g);
    else k.wall(-W / 2, W / 2, -1.7, H, 0, layer, col, 0.8, 0.94);
  });
  k.rough = rl === T.slate ? 0.78 : rl === T.tin ? 0.5 : 0.85;
  const dormers = hi && type === 'side' && R() < 0.45 ? Math.max(1, Math.round(W / 4)) : 0,
    top = roof(k, R, type, W, D, H, {
      rl,
      rc: clay,
      layer,
      col,
      trim,
      hi,
      openL: o.openL,
      openR: o.openR,
      dormers,
    });
  k.rough = 0.9;
  if (hi && hoist && /street|hood|stepped|bell/.test(type)) {
    // hatch in the gable and the beam that lifts sacks up to it
    k.pic(WIN[14], -0.6, 0.6, H + 0.35, H + 2, 0.05, '#7a5a3c');
    k.box(-0.11, 0.11, H + 2.25, H + 2.5, 0, 1.5, '#3d342b', 'k');
    k.box(-0.02, 0.02, H + 1.2, H + 2.25, 1.32, 1.36, '#2b2723', 'b');
  } else if (hi && /street|hood|stepped|bell/.test(type)) {
    k.glow = glowOf(R, 0.4, 0.5, 0.8);
    const q = Math.min(0.55, W * 0.09);
    k.pic(WIN[nWin], -q, q, H + 0.45, H + 0.45 + q * 3.4, 0.05, trim);
    k.glow = 0;
    if (hi) k.box(-q - 0.12, q + 0.12, H + 0.33, H + 0.45, 0, 0.15, trim, 'k');
  }
  if (/side|hip|street|mansard/.test(type) && R() < 0.8) {
    const brick = layer === T.brick || R() > 0.4;
    chimney(
      k,
      /street/.test(type) ? W * 0.28 : W / 2 - 0.4,
      -D * (/street/.test(type) ? 0.6 : 0.5),
      H,
      top + (/street/.test(type) ? -0.3 : 1.15),
      0.7,
      1.3,
      brick ? '#ffffff' : col,
      brick ? T.brick : T.stucco,
      hi ? 3 : 0,
    );
  }
  // how high this house hides the wall next to it
  const shoulder = H + (/side|mansard|saw/.test(type) ? (top - H) * 0.62 : /parapet/.test(type) ? 1 : 0.3);
  return { col, H, D, top, floors, shoulder, layer, trim, win: WIN[nWin], ground, upper, gh };
}
// the party wall of a tall house beside a low one: small windows, a chimney breast or an old painted advert.
// h is the house as house() returned it, side -1 left or 1 right, y0 the height from which it can be seen
export function bareWall(k, R, h, side, W, y0, n) {
  const room = h.H - y0;
  if (room < 1.7) return false;
  k.within((side * W) / 2, 0, -h.D / 2, (side * Math.PI) / 2, () => {
    const d = h.D;
    if (room > 3.6 && d > 7.5 && n % 3 === 0) {
      const w = Math.min(d * 0.8, (room - 0.7) * 2);
      k.pic(ADVERT[(n / 3) % 2], -w / 2, w / 2, h.H - 0.4 - w / 2, h.H - 0.4, 0.05);
      return;
    }
    const breast = n % 2 ? 0.22 * d : -0.22 * d;
    if (h.layer !== T.boards && h.layer !== T.tarred)
      k.box(breast - 0.65, breast + 0.65, y0 - 2.5, h.H + 0.1, 0, 0.32, '#f0ded2', 'kb', T.brick);
    for (let y = h.H - 2.2; y > y0 + 0.1; y -= 3)
      for (const x of [-breast * 1.1, -breast * 0.1 + (n % 2 ? -0.4 : 0.4)]) {
        k.glow = glowOf(R, 0.4, 0.5, 0.8);
        k.pic(h.win, x - 0.42, x + 0.42, y, y + 1.45, 0.05, h.trim);
        k.glow = 0;
        k.box(x - 0.55, x + 0.55, y - 0.12, y, 0, 0.12, h.trim, 'k');
      }
  });
  return true;
}
// shop names start from the top of each list again whenever a town is built; half: the other side of the street
export function resetNames(half) {
  for (const st of Object.values(DISTRICTS))
    for (const key of ['shops', 'yards']) st[key + 'N'] = half ? Math.floor(st[key].length / 2) : 0;
}
function shutters(k, w, c) {
  const sw = (w.x1 - w.x0) * 0.48;
  for (const [a, b] of [
    [w.x0 - sw - 0.03, w.x0 - 0.03],
    [w.x1 + 0.03, w.x1 + sw + 0.03],
  ]) {
    k.box(a, b, w.y0, w.y1, 0, 0.07, c, 'kbt');
    k.flat(
      [a + 0.06, w.y0 + 0.1, 0.085],
      [b - 0.06, w.y0 + 0.1, 0.085],
      [b - 0.06, w.y1 - 0.1, 0.085],
      [a + 0.06, w.y1 - 0.1, 0.085],
      c,
      0.8,
    );
  }
}

// second row and hillside: true roof and chimney, painted windows. far = 1 leaves out all but the outline
export function plainHouse(k, R, W, D, floors, o = {}) {
  const col = o.col || pick(R, HILL.walls),
    clay = o.tile || pick(R, HILL.tiles),
    rl = SLATE.includes(clay) ? T.slate : T.pantile,
    H = floors * 3.05 + 0.3,
    lay = R() > 0.6 ? T.farB : T.farA,
    g = glowOf(R, 0.75, 0.45, 0.85),
    off = Math.floor(R() * 4) / 4;
  farQ(k, W, -2.5, H, lay, col, off, g);
  k.within(-W / 2, 0, -D / 2, -Math.PI / 2, () => farQ(k, D, -2.5, H, lay, col, off + 0.25, g));
  k.within(W / 2, 0, -D / 2, Math.PI / 2, () => farQ(k, D, -2.5, H, lay, col, off + 0.5, g));
  if (!o.far) k.within(0, 0, -D, Math.PI, () => farQ(k, W, -2.5, H, lay, col, off + 0.75, g));
  k.rough = rl === T.slate ? 0.78 : 0.85;
  const type = o.roof || pick(R, ['side', 'side', 'street', 'hip']),
    p = 0.62 + R() * 0.25,
    e = 0.35;
  let top;
  if (type === 'street') {
    const h = (W / 2) * (p + 0.15);
    top = H + h;
    const s = 0.2;
    k.slab([-W / 2 - s, H - s * p, -D - s], [-W / 2 - s, H - s * p, s], [0, top, s], [0, top, -D - s], rl, clay);
    k.slab([W / 2 + s, H - s * p, s], [W / 2 + s, H - s * p, -D - s], [0, top, -D - s], [0, top, s], rl, clay);
    tri(k, -W / 2, W / 2, H, 0, top, 0, T.stucco, col);
    k.within(0, 0, -D, Math.PI, () => tri(k, -W / 2, W / 2, H, 0, top, 0, T.stucco, col));
  } else {
    const h = (D / 2) * p,
      hip = type === 'hip' ? Math.min(D / 2, W * 0.42) : -0.2,
      y = H - e * p,
      X = W / 2 + 0.2;
    top = H + h;
    k.slab([-X, y, e], [X, y, e], [W / 2 - hip, top, -D / 2], [-W / 2 + hip, top, -D / 2], rl, clay);
    k.slab([X, y, -D - e], [-X, y, -D - e], [-W / 2 + hip, top, -D / 2], [W / 2 - hip, top, -D / 2], rl, clay);
    if (hip > 0) {
      k.slab([-X, y, -D - e], [-X, y, e], [-W / 2 + hip, top, -D / 2], [-W / 2 + hip, top, -D / 2], rl, clay);
      k.slab([X, y, e], [X, y, -D - e], [W / 2 - hip, top, -D / 2], [W / 2 - hip, top, -D / 2], rl, clay);
    } else {
      k.within(-W / 2, 0, -D / 2, -Math.PI / 2, () => tri(k, -D / 2, D / 2, H, 0, top, 0, T.stucco, col));
      k.within(W / 2, 0, -D / 2, Math.PI / 2, () => tri(k, -D / 2, D / 2, H, 0, top, 0, T.stucco, col));
    }
  }
  k.rough = 0.9;
  if (R() < (o.low ? 0.3 : 0.75)) {
    const x = (W / 2 - 0.5) * (R() > 0.5 ? 1 : -1) * (type === 'street' ? 0.5 : 1),
      z = -D / 2;
    if (o.far) k.box(x - 0.4, x + 0.4, H, top + 1, z - 0.5, z + 0.5, '#b06a4c', 'btk');
    else chimney(k, x, z, H, top + 1, 0.7, 1.1, '#ffffff', T.brick, 2);
  }
}
