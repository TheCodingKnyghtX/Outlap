// Kestrel Ridge beyond the barriers. Every corner has the thing it is named after: a watermill at Mill Bend, a railway
// viaduct above the Weir, the Long Barn, a rock face at the Quarry, a signal tower on the Summit, an inn at Bellmouth.
// Between them lie dry-stone walls, sheep, plantations, and the camp sites and crowds of a race weekend.
import { THREE, U } from '../shared.js';
import { rng, T, WIN, DOOR, GATE } from './tiles.js';
import { Kit } from './kit.js';
import { chimney, plainHouse } from './plots.js';
import { sides, gable } from './landmarks.js';
import { van, parasol } from './life.js';

const STONE = '#b7ab96',
  DARK = '#8f8676',
  SLATE = '#6d7a84',
  TIMBER = '#7a5a3c',
  LIME = '#efeadb',
  IRON = '#2b3a40',
  smooth = (a, b, v) => {
    const f = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return f * f * (3 - 2 * f);
  };
// fixed places on the map, yaw is where the front looks
const AT = {
    mill: { x: -437, z: -174, yaw: 1.08, r: 15 },
    pond: { x: -423, z: -200, r: 19 },
    viaduct: { x: -88, z: -342, c: 0.74, s: 0.67, half: 45.5, r: 0 },
    barn: { x: -193, z: -552, yaw: 0.877, r: 31 },
    quarry: { x: 100, z: -236, yaw: Math.PI + 0.12, r: 42 },
    tower: { x: -463, z: 606, yaw: 2.0, r: 15 },
    inn: { x: 362, z: -524, yaw: -0.88, r: 20 },
  },
  local = (o, x, z) => {
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw),
      dx = x - o.x,
      dz = z - o.z;
    return [dx * c - dz * s, dx * s + dz * c];
  },
  along = (o, x, z) => [(x - o.x) * o.s + (z - o.z) * o.c, (x - o.x) * o.c - (z - o.z) * o.s];

// the hills as they are, with a pond, a quarry and the banks of the railway worked into them
export function shapeLand(land) {
  const P = AT.pond,
    Q = AT.quarry,
    V = AT.viaduct,
    H = AT.tower;
  P.y = land(P.x, P.z) - 1.6;
  V.y = Math.max(land(V.x, V.z), land(V.x + V.s * 45, V.z + V.c * 45), land(V.x - V.s * 45, V.z - V.c * 45)) + 11.5;
  return (x, z) => {
    let y = land(x, z);
    let d = Math.hypot(x - P.x, z - P.z);
    if (d < P.r + 26) {
      d -= P.r + 2.2 * Math.sin(Math.atan2(x - P.x, z - P.z) * 3);
      y += (P.y + 0.7 - y) * smooth(24, 5, d);
      y += (P.y - 1.8 - y) * smooth(3, -7, d);
    }
    d = Math.hypot(x - H.x, z - H.z);
    if (d < 60) y += 5 * smooth(60, 12, d);
    if (Math.abs(x - Q.x) < 130 && Math.abs(z - Q.z) < 130) {
      const [a, b] = local(Q, x, z),
        back = -b + (a * a) / 190;
      y += 13.5 * smooth(1, 9, back) * smooth(120, 45, back) * smooth(66, 44, Math.abs(a));
    }
    if (Math.abs(x - V.x) < 150 && Math.abs(z - V.z) < 150) {
      const [a, b] = along(V, x, z),
        out = a < 0 ? -a - V.half : a - V.half;
      if (out > -9) {
        const h = V.y - 0.4 - (Math.max(0, Math.abs(b) - 3.4) + Math.max(0, -out) * 1.2) * 0.72 - (a < 0 ? 34 : 24) * smooth(8, 90, out);
        if (h > y) y = h;
      }
    }
    return y;
  };
}
// ground that trees and tents must leave alone
export function onRidge(x, z, m = 0) {
  for (const n in AT) if (AT[n].r && Math.hypot(x - AT[n].x, z - AT[n].z) < AT[n].r + m) return true;
  const [a, b] = along(AT.viaduct, x, z);
  if (Math.abs(b) < 7 + m && Math.abs(a) < 90) return true;
  const [c, d] = local(AT.quarry, x, z);
  return Math.abs(c) < 60 && d > -12 && d < 34;
}
// straight-edged plantations of fir on the slopes: x, z, half length, half depth, direction, how many
export const GROVES = [
  [-500, 500, 60, 26, 0.5, 150],
  [-508, -250, 55, 24, -0.4, 130],
  [-285, -640, 60, 24, 0.9, 140],
  [452, -610, 55, 25, 0.4, 120],
  [20, -170, 50, 18, 0.1, 90],
  [-120, 90, 60, 22, -0.6, 130],
  [180, 560, 70, 22, 1.4, 140],
];

// ---- the landmarks -------------------------------------------------------------------------------------
// small windows with stone surrounds in a rubble wall
function windows(k, R, l, n, rows, w = 0.5, h = 1.35, lit = 0.4, off = 0) {
  for (const y of rows)
    for (let i = 0; i < n; i++) {
      const x = off + ((i + 0.5) / n - 0.5) * (l - 1.4);
      k.box(x - w - 0.14, x + w + 0.14, y - 0.2, y, 0, 0.12, LIME, 'k');
      k.box(x - w - 0.14, x + w + 0.14, y + h, y + h + 0.24, 0, 0.05, LIME, 'k');
      k.glow = R() < lit ? 4 * (9 + Math.floor(R() * 4)) + 1 : 0;
      k.pic(WIN[8 + Math.floor(R() * 2)], x - w, x + w, y, y + h, 0.03);
      k.glow = 0;
    }
}
function mill(k, R, hi) {
  const w = 12,
    d = 8.4,
    H = 8.6;
  sides(k, w, d, (l, i) => {
    k.wall(-l / 2, l / 2, -4, H, 0, T.rubble, STONE, 0.86, 1.02);
    if (i === 2) return;
    windows(k, R, l, i ? 2 : 3, [4.0, 6.5]);
    if (i === 0) windows(k, R, 3.4, 1, [1.0], 0.55, 1.4, 1, -4);
  });
  k.within(1.2, 0, d / 2, 0, () => {
    k.box(-1.0, 1.0, 0, 2.7, 0, 0.1, LIME, 'k');
    k.pic(GATE[0], -0.85, 0.85, 0, 2.55, 0.13, '#8a4a3a');
  });
  const top = gable(k, w, d, H, 4.6, T.slate, SLATE, T.rubble, STONE, 0.45);
  chimney(k, -w / 2 + 0.7, 0, H, top + 1.2, 1.0, 1.4, STONE, T.rubble, 2);
  // the sack hoist sticks out under the roof on the front
  k.box(0.2, 2.6, H - 0.4, H + 2.3, d / 2 - 0.4, d / 2 + 1.7, TIMBER, '', T.boards);
  for (const s of [-1, 1]) {
    const Q = [
      [1.4 + s * 1.5, H + 2.2, d / 2 + (s > 0 ? 2 : -2.6)],
      [1.4 + s * 1.5, H + 2.2, d / 2 + (s > 0 ? -2.6 : 2)],
      [1.4, H + 3.4, d / 2 + (s > 0 ? -2.6 : 2)],
      [1.4, H + 3.4, d / 2 + (s > 0 ? 2 : -2.6)],
    ];
    k.slab(...Q, T.slate, SLATE);
  }
  k.bar([1.4, H - 0.4, d / 2 + 1.4], [1.4, 3.4, d / 2 + 1.4], 0.05, IRON);
  k.box(0.9, 1.9, 2.6, 3.4, d / 2 + 0.9, d / 2 + 1.9, '#c9b48a', '');
  // low wing with a rusty roof
  k.within(-w / 2 - 3.4, 0, -0.4, 0, () => {
    sides(
      k,
      6.8,
      6.4,
      (l, i) => {
        k.wall(-l / 2, l / 2, -3, 3.2, 0, T.rubble, STONE, 0.86, 1);
        if (i === 0) {
          k.pic(DOOR[1], -2.4, -1.4, 0, 2.2, 0.04);
          windows(k, R, 3.2, 1, [1.0], 0.5, 1.2, 1, 1.4);
        }
      },
      [0, 2, 3],
    );
    gable(k, 6.8, 6.4, 3.2, 2.4, T.tin, '#a86a4e', T.rubble, STONE, 0.35);
  });
  // the wheel turns in a stone race; its launder comes from the hill
  const X = w / 2;
  for (const [a, b] of [
    [X + 0.1, X + 0.3],
    [X + 2.4, X + 2.9],
  ])
    k.box(a, b, -4, 0.7, -4.4, 4.4, DARK, 'b', T.rubble);
  k.box(X + 0.7, X + 2.0, 5.5, 5.62, -9, -0.2, TIMBER, '', T.boards);
  for (const x of [X + 0.65, X + 2.0]) k.box(x, x + 0.1, 5.6, 6.05, -9, -0.2, TIMBER, '', T.boards);
  for (const z of [-8.6, -4.8]) for (const x of [X + 0.8, X + 1.95]) k.bar([x, -3, z], [x, 5.5, z], 0.2, TIMBER);
  if (hi) k.light(1.5, 3.2, d / 2 + 2, '#ffc98a', 12, 0.6);
}
function waterWheel(hi) {
  const k = new Kit(300),
    n = hi ? 16 : 10,
    r = 3.1,
    p = (a, q, x) => [x, Math.cos(a) * q, Math.sin(a) * q];
  k.rough = 0.8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = ((i + 1) / n) * 6.2832;
    for (const x of [-0.6, 0.6]) {
      const f = [p(a, r - 0.55, x), p(b, r - 0.55, x), p(b, r, x), p(a, r, x)];
      k.flat(...f, TIMBER, 0.9);
      k.flat(f[1], f[0], f[3], f[2], TIMBER, 0.9);
      if (i % 2 === 0) k.bar(p(a, 0, x), p(a, r - 0.5, x), 0.16, TIMBER);
    }
    k.flat(p(a, r, -0.6), p(b, r - 0.6, -0.6), p(b, r - 0.6, 0.6), p(a, r, 0.6), '#5f4730');
    k.flat(p(b, r - 0.6, -0.6), p(a, r, -0.6), p(a, r, 0.6), p(b, r - 0.6, 0.6), '#8a6a46');
  }
  k.bar([-1.6, 0, 0], [1.4, 0, 0], 0.4, IRON);
  return k;
}
function barn(k, R, hi, ctx) {
  const L = 52,
    D = 12,
    H = 5.6,
    n = 9;
  sides(k, L, D, (l, i) => {
    k.wall(-l / 2, l / 2, -4, H, 0, T.rubble, STONE, 0.86, 1.02);
    if (i === 2) return;
    if (i) {
      k.pic(GATE[0], -1.8, 1.8, 0, 3.7, 0.05, '#7c3b2c');
      return;
    }
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5) / n - 0.5) * l;
      if (j % 4 === 2 || j === 0) {
        k.box(x - 2.1, x + 2.1, 0, 4.4, 0, 0.12, LIME, 'k');
        k.pic(GATE[0], x - 1.8, x + 1.8, 0, 4.1, 0.16, '#a5402c');
      } else {
        // tall air slits, and a buttress between the bays
        for (const o of [-1.1, 0, 1.1]) k.box(x + o - 0.12, x + o + 0.12, 2.2, 3.9, 0, 0.02, '#2a2622', 'k');
      }
      if (hi && j) k.box(x - l / n / 2 - 0.35, x - l / n / 2 + 0.35, -2, 4.2, 0, 0.55, DARK, 'kb', T.rubble);
    }
  });
  k.rough = 0.62;
  gable(k, L, D, H, 5.4, T.tin, '#9c4f38', T.rubble, STONE, 0.6);
  k.rough = 0.88;
  // an old advertisement painted on the roof
  const p = Math.atan2(5.4, D / 2);
  for (const [x, b] of [
    [-13, 4],
    [13, 7],
  ]) {
    const g = ctx.adGeo(b, 21, 3.3);
    g.rotateX(p - Math.PI / 2);
    g.translate(x, H + 2.75, D / 4 + 0.13);
    g.rotateY(k.yaw);
    g.translate(k.ox, k.oy, k.oz);
    ctx.boards.list.push(g);
  }
  for (const x of [-17, 0, 17]) {
    k.box(x - 0.9, x + 0.9, H + 5, H + 6.3, -0.8, 0.8, TIMBER, 'b', T.boards);
    k.within(x, 0, 0, 0, () => gable(k, 2, 1.8, H + 6.3, 0.9, T.tin, '#9c4f38', T.boards, TIMBER, 0.25));
  }
  // straw bales and a trailer in the yard
  for (let j = 0; j < (hi ? 11 : 0); j++) {
    const x = 6 + (j % 5) * 1.7 + (j > 4 ? 0.8 : 0),
      y = j > 8 ? 2.4 : j > 4 ? 1.2 : 0;
    k.box(x - 0.8, x + 0.8, y, y + 1.18, D / 2 + 2, D / 2 + 3.2, '#d3b569', '', T.boards);
  }
}
function tower(k, R, hi, ctx) {
  // round signal tower with a battlement and a beacon, a keeper's cottage beside it
  const n = hi ? 20 : 10;
  k.lathe(
    0,
    0,
    [
      [5.0, -4],
      [4.3, 1.2],
      [3.7, 1.4],
      [3.25, 12],
      [3.9, 12.8],
      [3.9, 14.0],
    ],
    n,
    STONE,
    T.rubble,
  );
  k.lathe(
    0,
    0,
    [
      [3.4, 14.0],
      [3.4, 13.0],
      [0.1, 13.0],
    ],
    n,
    DARK,
    T.rubble,
  );
  for (let i = 0; i < 10; i++) k.within(0, 0, 0, (i / 10) * 6.2832, () => k.box(-0.62, 0.62, 13.9, 14.9, 3.35, 3.92, STONE, 'b', T.rubble));
  for (const [y, a] of [
    [2.8, 0.2],
    [6.0, 0.9],
    [9.2, 0.2],
    [9.2, 2.0],
    [6.0, -1.1],
  ])
    k.within(0, 0, 0, a, () => {
      const r = 3.75 - (y - 1.4) * 0.04;
      k.box(-0.55, 0.55, y - 0.15, y + 1.75, r - 0.4, r + 0.06, LIME, 'k');
      k.glow = 4 * 11 + 1;
      k.pic(WIN[8], -0.38, 0.38, y, y + 1.55, r + 0.08);
      k.glow = 0;
    });
  k.within(0, 0, 0, 0.2, () => {
    k.box(-0.85, 0.85, 0, 2.6, 3.2, 4.35, LIME, 'k');
    k.pic(DOOR[1], -0.6, 0.6, 0, 2.35, 4.38);
  });
  // iron basket of the beacon
  k.lathe(
    0,
    0,
    [
      [0.35, 13],
      [0.3, 16.2],
      [0.95, 17.3],
    ],
    8,
    IRON,
  );
  ctx.bulbs.add(k, 0, 16.6, 0, 1.0, 0.9, '#ff9a4a', 8, '#d9c9a4');
  k.light(0, 16, 0, '#ff9a4a', 22, 0.8);
  if (hi) ctx.flags.pole(k, 2.4, 13, -1.6, 7, '#123c4e', '#f2c11d');
  k.within(9.4, 0, 0.6, 0.35, () => {
    sides(k, 9, 6, (l, i) => {
      k.wall(-l / 2, l / 2, -4, 2.9, 0, T.stucco, LIME, 0.85, 1);
      if (i === 0) {
        windows(k, R, 7.6, 3, [0.95], 0.5, 1.25, 0.7);
      }
    });
    const y = gable(k, 9, 6, 2.9, 2.9, T.slate, SLATE, T.stucco, LIME, 0.4);
    for (const s of [-1, 1]) chimney(k, s * 4, 0, 4, y + 0.7, 0.8, 0.9, STONE, T.rubble, 1);
  });
}
function inn(k, R, hi, ctx) {
  const block = (w, d, H, h, front) => {
    sides(k, w, d, (l, i) => {
      k.wall(-l / 2, l / 2, -4, H, 0, T.stucco, LIME, 0.86, 1);
      k.wall(-l / 2, l / 2, -0.2, 0.7, 0.03, T.stucco, '#2b3236');
      if (i === 2) return;
      windows(k, R, l, i ? 2 : front, H > 4 ? [1.1, 4.1] : [1.1], 0.55, 1.5, 0.75);
      for (const s of [-1, 1]) k.box((s * l) / 2 - 0.25, (s * l) / 2 + 0.25, 0, H, 0, 0.05, '#2b3236', 'kb');
    });
    return gable(k, w, d, H, h, T.slate, SLATE, T.stucco, LIME, 0.45);
  };
  const top = block(17, 8.5, 6.6, 4.4, 6);
  k.within(-12.2, 0, -1, 0, () => block(8, 7, 3.6, 3.2, 3));
  k.within(5.6, 0, 4.6, Math.PI / 2, () => gable(k, 1.2, 4.6, 6.6, 2.6, T.slate, SLATE, T.stucco, LIME, 0.3));
  for (const x of [-7.9, 0.5, 7.9]) chimney(k, x, 0, 7, top + 1.1, 1.4, 0.9, LIME, T.stucco, 3);
  // porch
  k.box(-1.6, 1.6, 2.8, 3.0, 4.25, 6, '#2b3236', '');
  for (const s of [-1, 1]) k.box(s * 1.45 - 0.1, s * 1.45 + 0.1, 0, 2.8, 5.75, 5.95, LIME, 'bt');
  k.pic(DOOR[0], -0.65, 0.65, 0, 2.4, 4.3);
  // the bell that gives the corner its name, in an open turret
  k.within(-4, 0, 0, 0, () => {
    k.box(-1.2, 1.2, top - 1.4, top + 1, -1.2, 1.2, LIME, 'b');
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 1.0 - 0.14, a + 0.14, top + 1, top + 3.2, b - 0.14, b + 0.14, LIME, 'bt');
    k.lathe(
      0,
      0,
      [
        [0.78, top + 1.35],
        [0.62, top + 1.7],
        [0.42, top + 2.5],
        [0.06, top + 2.75],
      ],
      10,
      '#c9963a',
    );
    k.lathe(
      0,
      0,
      [
        [1.95, top + 3.1],
        [1.1, top + 4.0],
        [0.12, top + 5.6],
        [0.03, top + 7],
      ],
      4,
      SLATE,
      T.slate,
      Math.PI / 4,
    );
  });
  k.light(0, 2.6, 5.4, '#ffc98a', 12, 0.8);
  k.light(-8, 3.5, 6, '#ffc98a', 14, 0.6);
  if (hi)
    for (let j = 0; j < 4; j++) {
      parasol(k, -6 + j * 3.6 + (j > 1 ? 3 : 0), 9.2, j % 2 ? ['#1d5a6b', '#efe9da'] : ['#a5341f', '#efe9da'], true);
      ctx.people.add(k, -5 + j * 3.6 + (j > 1 ? 3 : 0), -0.3, 9.4, true, 'inn');
    }
}
function viaduct(k, hi) {
  // x along the line, y 0 at the rails
  const n = 7,
    P = 13,
    W = 2.6,
    m = hi ? 10 : 5,
    r = 5.1,
    foot = -26;
  k.rough = 0.92;
  for (let a = 0; a <= n; a++) {
    const x = (a - n / 2) * P,
      e = a === 0 || a === n ? 2.4 : 1.4;
    k.box(x - e, x + e, foot, -r - 1.2, -W, W, STONE, 'bt', T.rubble);
    k.box(x - e - 0.25, x + e + 0.25, -r - 1.5, -r - 1.1, -W - 0.25, W + 0.25, LIME, '', T.ashlar);
    if (a === n) break;
    const c = x + P / 2;
    for (let j = 0; j < m; j++) {
      const p = (i) => {
          const f = (i / m) * Math.PI;
          return [c - Math.cos(f) * r, -r - 1.2 + Math.sin(f) * r];
        },
        [x0, y0] = p(j),
        [x1, y1] = p(j + 1);
      for (const s of [1, -1]) {
        const Q = [
          [x0, y0, s * W],
          [x1, y1, s * W],
          [x1, 0.1, s * W],
          [x0, 0.1, s * W],
        ];
        const V = [
          [x0, y0, s * (W + 0.05)],
          [x1, y1, s * (W + 0.05)],
          [c + (x1 - c) * 1.14, y1 + (y1 + r + 1.2) * 0.14, s * (W + 0.05)],
          [c + (x0 - c) * 1.14, y0 + (y0 + r + 1.2) * 0.14, s * (W + 0.05)],
        ];
        const uv = (q) => q.flatMap((v) => [v[0] / 2.6, v[1] / 2.6]);
        if (s < 0) {
          Q.reverse();
          V.reverse();
        }
        k.quad(...Q, T.rubble, uv(Q), STONE);
        k.flat(...V, LIME, 0.92);
      }
      k.slab([x1, y1, -W], [x0, y0, -W], [x0, y0, W], [x1, y1, W], T.rubble, STONE, 0.55);
    }
    for (const s of [1, -1])
      k.within(0, 0, s * W, s > 0 ? 0 : Math.PI, () => {
        const a0 = s > 0 ? x : -x;
        for (const [u, v] of s > 0
          ? [
              [a0, c - r],
              [c + r, a0 + P],
            ]
          : [
              [a0 - P, -c - r],
              [-c + r, a0],
            ])
          k.wall(u, v, -r - 1.2, 0.1, 0, T.rubble, STONE);
      });
  }
  const X = (n / 2) * P + 14;
  k.box(-X, X, 0, 0.35, -W - 0.3, W + 0.3, LIME, 'b', T.ashlar);
  for (const s of [-1, 1]) k.box(-X, X, 0.35, 1.35, s * W - 0.2, s * W + 0.2, STONE, 'b', T.rubble);
}
// a faceted rock face in three benches, pale where it was cut last
function rockFace(k, R, hi) {
  const n = hi ? 34 : 14,
    B = [
      [0, 0, 0],
      [0.7, 2.6, 0],
      [1.3, 5.2, 1],
      [3.3, 5.5, 2],
      [3.9, 8.0, 0],
      [4.5, 10.4, 1],
      [6.2, 10.7, 2],
      [6.9, 14.3, 0],
      [11, 15.0, 2],
    ],
    tone = ['#b9a98c', '#a89a82', '#c6b797', '#9b907c'],
    V = [];
  for (let i = 0; i <= n; i++) {
    const a = -58 + (116 * i) / n,
      end = smooth(60, 40, Math.abs(a));
    V.push(
      B.map(([b, h], j) => [
        a + (R() - 0.5) * 1.6,
        h * (0.25 + 0.75 * end) + (j ? (R() - 0.5) * 0.7 : -2.5),
        (a * a) / 190 - b - 0.6 + (R() - 0.5) * (B[j][2] === 2 ? 0.6 : 1.5),
      ]),
    );
  }
  k.rough = 0.95;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < B.length - 1; j++) {
      const top = B[j + 1][2] === 2,
        c = top ? (R() < 0.4 ? '#7d8250' : '#a3987f') : tone[(j + Math.floor(R() * 2.4)) % 4],
        f = 0.9 + R() * 0.16;
      k.slab(V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1], T.stucco, c, f, f);
    }
}
export function rock(k, R, x, y, z, r, col = '#a79c88') {
  const n = 7,
    prof = [0.86, 1, 0.72, 0.1].map((q, j) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.2832,
          v = r * q * (0.78 + R() * 0.44);
        return [x + Math.sin(a) * v, y + r * [-0.35, 0.28, 0.72, 0.9][j] * (0.9 + R() * 0.2), z + Math.cos(a) * v];
      }),
    );
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < n; i++) {
      const b = (i + 1) % n,
        f = 0.86 + R() * 0.2;
      k.flat(prof[j][i], prof[j][b], prof[j + 1][b], prof[j + 1][i], col, f, f);
    }
}
function quarry(k, R, hi) {
  rockFace(k, R, hi);
  // timber derrick with a block of stone on the hook, a shed, sawn blocks
  k.within(-14, 0, 12, 0.4, () => {
    k.bar([0, 0, 0], [0, 13, 0], 0.42, TIMBER);
    for (const [x, z] of [
      [-7, -4],
      [6, -6],
    ])
      k.bar([x, 0, z], [0, 12.4, 0], 0.26, TIMBER);
    k.bar([0, 1.4, 0], [6.5, 12, 6.5], 0.34, TIMBER);
    k.bar([0, 12.8, 0], [6.5, 12, 6.5], 0.06, IRON);
    k.bar([6.5, 12, 6.5], [6.5, 4.6, 6.5], 0.06, IRON);
    k.box(5.5, 7.5, 3.4, 4.6, 5.8, 7.2, '#cbbd9f', '', T.stucco);
    k.box(-1.1, 1.1, 0, 1.5, -1.8, -0.6, '#8a3a2c', '', T.boards);
  });
  k.within(17, 0, 11, -0.35, () => {
    sides(k, 9, 5, (l, i) => {
      k.wall(-l / 2, l / 2, -2, 3.2, 0, T.tin, '#7f8f8c', 0.85, 1);
      if (i === 0) k.pic(GATE[0], -3.6, -0.6, 0, 2.9, 0.04, '#5f6f6c');
    });
    gable(k, 9, 5, 3.2, 1.5, T.tin, '#a05a42', T.tin, '#7f8f8c', 0.3);
  });
  for (let j = 0; j < (hi ? 13 : 5); j++) {
    const x = -4 + (j % 5) * 2.3 + (j > 4 ? 0.9 : 0),
      y = j > 8 ? 2.4 : j > 4 ? 1.2 : 0;
    k.box(x - 1, x + 1, y - (y ? 0 : 0.6), y + 1.16, 13.2 + R() * 0.4, 14.8, ['#cbbd9f', '#bfb196'][j % 2], '', T.stucco);
  }
  if (hi) for (let j = 0; j < 26; j++) rock(k, R, -46 + R() * 92, 0, 3 + R() * R() * 12 + ((j % 3) - 1) * 0.5, 0.5 + R() * R() * 1.6);
}

// ---- race weekend --------------------------------------------------------------------------------------
function tent(k, col, w = 1.7, l = 2.6) {
  const h = 1.75;
  for (const s of [-1, 1]) {
    const Q = [
      [s * w, 0, s > 0 ? l : -l],
      [s * w, 0, s > 0 ? -l : l],
      [0, h, s > 0 ? -l * 0.7 : l * 0.7],
      [0, h, s > 0 ? l * 0.7 : -l * 0.7],
    ];
    k.flat(...Q, col, 0.94, 1.05);
    const e = [
      [-w, 0, l],
      [0, 0, l * 1.02],
      [0, h, l * 0.7],
      [0, h, l * 0.7],
    ];
    if (s < 0) k.within(0, 0, 0, Math.PI, () => k.flat(...e, col, 0.8));
    else k.flat(...e, '#2a2f33', 0.8);
    const g = [
      [0, 0, l * 1.02],
      [w, 0, l],
      [0, h, l * 0.7],
      [0, h, l * 0.7],
    ];
    k.within(0, 0, 0, s < 0 ? Math.PI : 0, () => k.flat(...g, col, 0.84));
  }
}
function pavilion(k, a, b) {
  // open-sided, with a pointed roof
  const w = 2.6,
    n = 8;
  for (const x of [-w, w]) for (const z of [-w, w]) k.box(x - 0.05, x + 0.05, 0, 2.3, z - 0.05, z + 0.05, '#e9e7de', 'bt');
  for (let s = 0; s < 4; s++)
    k.within(0, 0, 0, (s * Math.PI) / 2, () => {
      for (let i = 0; i < n / 2; i++) {
        const u = -w + (i * 4 * w) / n,
          v = u + (4 * w) / n,
          c = i % 2 ? a : b;
        k.flat([u, 2.3, w], [v, 2.3, w], [v * 0.05, 3.9, 0], [u * 0.05, 3.9, 0], c);
        k.flat([u, 2.0, w + 0.02], [v, 2.0, w + 0.02], [v, 2.32, w + 0.02], [u, 2.32, w + 0.02], c, 0.95);
      }
    });
}
function caravan(k, R) {
  const c = ['#efece2', '#dfe6e4', '#efe3c8'][Math.floor(R() * 3)],
    b = ['#1d5a6b', '#a5341f', '#d9a514'][Math.floor(R() * 3)];
  k.box(-2.4, 2.4, 0.45, 2.45, -1.05, 1.05, c, 'b');
  k.box(-2.42, 2.42, 1.0, 1.22, -1.07, 1.07, b, 'bt');
  for (const s of [0, Math.PI])
    k.within(0, 0, 0, s, () => {
      for (const x of [-1.5, 0.2]) k.box(x - 0.5, x + 0.5, 1.4, 2.0, 1.05, 1.08, '#27343a', 'k');
      k.box(1.2, 1.8, 0.5, 2.2, 1.05, 1.07, '#d5d2c6', 'k');
      k.box(-0.35, 0.35, 0.05, 0.7, 0.85, 1.06, '#1b1c1e', 'k');
    });
}
function marshalPost(k, hi, bulbs) {
  // a hut on a low platform, with the light panel the drivers look for; z points at the road
  const O = '#d9691a';
  k.box(-1.6, 1.6, -0.6, 0.35, -1.2, 1.4, '#8f8676', 'b', T.boards);
  k.box(-1.4, 1.4, 0.35, 1.35, 0.55, 0.62, O, '');
  for (const s of [-1, 1]) {
    k.box(s * 1.4 - 0.05, s * 1.4 + 0.05, 0.35, 2.5, 0.52, 0.62, O, 'b');
    k.box(s * 1.4 - 0.05, s * 1.4 + 0.05, 0.35, 2.5, -1.05, 0.55, O, 'b');
  }
  k.box(-1.4, 1.4, 0.35, 2.5, -1.1, -1.03, O, 'b');
  k.flat([-1.75, 2.45, 1.0], [1.75, 2.45, 1.0], [1.75, 2.75, -1.35], [-1.75, 2.75, -1.35], '#eceae2');
  k.flat([1.75, 2.45, 1.0], [-1.75, 2.45, 1.0], [-1.75, 2.75, -1.35], [1.75, 2.75, -1.35], '#eceae2', 0.55);
  k.box(-1.75, 1.75, 2.36, 2.46, 0.98, 1.02, O, '');
  if (!hi) return;
  k.bar([2.3, -0.5, 0.9], [2.3, 3.1, 0.9], 0.1, IRON);
  k.box(1.75, 2.85, 2.2, 3.1, 0.84, 0.95, '#14181a', '');
  bulbs.quad(
    k,
    [
      [1.83, 2.27, 0.97],
      [2.77, 2.27, 0.97],
      [2.77, 3.03, 0.97],
      [1.83, 3.03, 0.97],
    ],
    '#1fae5c',
    1.1,
    0.55,
  );
  k.box(-0.95, -0.55, 0.35, 0.9, 0.7, 0.85, '#c12a1d', '');
}

export function buildRidge(ctx) {
  const { t, q, root, at, T: land, clear, keepOut, tiles, bulbs, people, flags, near, wpos, yawAt } = ctx,
    hi = q.level > 0,
    R = rng(6021),
    L = t.length,
    kits = {},
    kit = (x, z) => {
      const n = Math.floor((x + 3000) / 380) + ':' + Math.floor((z + 3000) / 380),
        k = (kits[n] ||= new Kit(1500));
      k.lamps = ctx.lamps;
      k.rough = 0.9;
      k.glow = 0;
      return k;
    },
    eye = (x, z, m) => t.tvSpots.some((c) => Math.hypot(c.x - x, c.z - z) < m),
    // the lowest ground under a footprint, so that nothing floats
    low = (o, r) => Math.min(...[0, 1, 2, 3].map((i) => land(o.x + r * Math.sin(i * 1.57 + o.yaw), o.z + r * Math.cos(i * 1.57 + o.yaw)))),
    stand = (o, y, fn) => {
      const k = kit(o.x, o.z);
      k.frame(o.x, y, o.z, o.yaw);
      fn(k);
      k.frame(0, 0, 0, 0);
    };
  stand(AT.barn, Math.max(low(AT.barn, 7), land(AT.barn.x, AT.barn.z) - 0.6), (k) => barn(k, R, hi, ctx));
  stand(AT.tower, land(AT.tower.x, AT.tower.z), (k) => tower(k, R, hi, ctx));
  stand(AT.inn, land(AT.inn.x, AT.inn.z), (k) => inn(k, R, hi, ctx));
  stand(AT.quarry, low({ x: AT.quarry.x, z: AT.quarry.z - 10, yaw: 0 }, 5), (k) => quarry(k, R, hi));
  stand({ ...AT.viaduct, yaw: Math.atan2(-AT.viaduct.c, AT.viaduct.s) }, AT.viaduct.y, (k) => viaduct(k, hi));
  const pond = AT.pond;
  stand(AT.mill, pond.y + 1.0, (k) => mill(k, R, hi));
  // wheel and water
  {
    const w = waterWheel(hi).mesh(tiles),
      c = Math.cos(AT.mill.yaw),
      s = Math.sin(AT.mill.yaw),
      turn = new THREE.Group();
    turn.position.set(AT.mill.x + 7.35 * c, pond.y + 2.3, AT.mill.z - 7.35 * s);
    turn.rotation.y = AT.mill.yaw;
    w.onBeforeRender = () => {
      w.rotation.x = U.uTime.value * 0.5;
    };
    w.userData.live = true;
    w.castShadow = hi;
    turn.add(w);
    root.add(turn);
    const g = new THREE.CircleGeometry(pond.r + 12, hi ? 32 : 14).rotateX(-Math.PI / 2),
      m = new THREE.MeshStandardMaterial({ color: '#2b4a48', roughness: 0.12, metalness: 0.1 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform sampler2D uNoise; uniform float uTime;')
        .replace(
          '#include <normal_fragment_maps>',
          'vec2 a=texture2D(uNoise,vWp.xz*.05+uTime*vec2(.008,.005)).gb+texture2D(uNoise,vWp.xz*.13-uTime*vec2(.01,-.012)).gb-1.; normal=normalize(normal+(viewMatrix*vec4(a.x*.22,0.,a.y*.22,0.)).xyz);',
        );
    };
    const o = new THREE.Mesh(g, m);
    o.position.set(pond.x, pond.y, pond.z);
    o.receiveShadow = true;
    root.add(o);
  }
  // marshal posts at the start of every corner
  for (const c of t.corners) {
    const s = c.s0 + 8,
      sg = c.left ? -1 : 1,
      i = at(s),
      p = wpos(s, sg * ((sg > 0 ? t.wallL : t.wallR)[i] + 3.6)),
      k = kit(p.x, p.z);
    k.frame(p.x, land(p.x, p.z) + 0.3, p.z, yawAt(s) - (sg * Math.PI) / 2);
    marshalPost(k, hi, bulbs);
    if (hi) for (const x of [-0.7, 0.5]) people.add(k, x, 0.35, 0.1, true, 'posts');
    k.frame(0, 0, 0, 0);
  }
  if (!hi) return finish();

  // ---- fields: dry-stone walls that run away from the road, and one that follows it ----
  const free = (x, z, m) => clear(x, z, m) && !keepOut(x, z) && !onRidge(x, z, 3) && !eye(x, z, 7),
    dyke = (pts) => {
      for (let j = 0; j < pts.length - 1; j++) {
        const [a, b] = [pts[j], pts[j + 1]];
        if (!a || !b) continue;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          nx = (b[1] - a[1]) / l,
          nz = -(b[0] - a[0]) / l,
          k = kit(a[0], a[1]),
          ya = land(...a),
          yb = land(...b),
          p = ([x, z], y, o, h) => [x + nx * o, y + h, z + nz * o],
          c = j % 3 ? '#a89d8a' : '#988e7d';
        k.slab(p(b, yb, 0.3, -0.5), p(a, ya, 0.3, -0.5), p(a, ya, 0.2, 1.05), p(b, yb, 0.2, 1.05), T.rubble, c, 0.75, 1);
        k.slab(p(a, ya, -0.3, -0.5), p(b, yb, -0.3, -0.5), p(b, yb, -0.2, 1.05), p(a, ya, -0.2, 1.05), T.rubble, c, 0.75, 1);
        k.slab(p(b, yb, 0.24, 1.05), p(a, ya, 0.24, 1.05), p(a, ya, -0.24, 1.05), p(b, yb, -0.24, 1.05), T.rubble, '#c2b7a2', 1.05);
      }
    },
    out = (s, sg, e) => {
      const i = at(s),
        l = sg * ((sg > 0 ? t.wallL : t.wallR)[i] + e);
      return [t.x[i] + t.tz[i] * l, t.z[i] - t.tx[i] * l];
    },
    ok = (p, m = 7) => (free(p[0], p[1], m) ? p : null);
  let fields = [];
  for (let s = 470; s < L - 330; s += 95 + R() * 40)
    for (const sg of [1, -1]) {
      if (R() < 0.22) continue;
      const pts = [],
        bend = (R() - 0.5) * 0.7;
      const [x, z] = out(s, sg, 11),
        i = at(s);
      for (let d = 0; d < 170; d += 5.5) {
        const a = bend * (d / 170) + 0.02 * Math.sin(d * 0.11 + s),
          dx = sg * (t.tz[i] * Math.cos(a) - t.tx[i] * Math.sin(a)),
          dz = sg * (-t.tx[i] * Math.cos(a) - t.tz[i] * Math.sin(a)),
          p = ok([x + dx * d, z + dz * d], 9);
        if (!p && d > 0) break;
        pts.push(p);
      }
      dyke(pts);
      if (pts.length > 12) fields.push([s, sg]);
      // the cross wall, a field's length up the slope
      if (R() < 0.75) {
        const e = 44 + R() * 50,
          q = [];
        for (let u = 0; u < 90; u += 5.5) q.push(ok(out(s + u, sg, e + 5 * Math.sin(u * 0.05)), 25));
        dyke(q);
      }
    }
  // sheep, in loose flocks that mostly face the same way
  for (const [s, sg] of fields) {
    if (R() < 0.45) continue;
    const [x, z] = out(s + 30, sg, 30 + R() * 35),
      a = R() * 6;
    for (let j = 0; j < 5 + R() * 9; j++) {
      const px = x + (R() - 0.5) * 34,
        pz = z + (R() - 0.5) * 26;
      if (!free(px, pz, 12)) continue;
      const k = kit(px, pz);
      k.frame(px, land(px, pz), pz, a + (R() - 0.5) * 1.6);
      k.box(-0.3, 0.3, 0.32, 0.95, -0.55, 0.5, '#e6e0d0', 'b');
      k.box(-0.36, 0.36, 0.42, 0.84, -0.6, 0.55, '#ddd6c4', '');
      const g = R() < 0.6;
      k.box(-0.13, 0.13, g ? 0.1 : 0.72, g ? 0.4 : 1.06, 0.5, 0.86, '#2f2a26', '');
      for (const u of [-0.2, 0.2]) for (const v of [-0.4, 0.35]) k.box(u - 0.05, u + 0.05, 0, 0.35, v - 0.05, v + 0.05, '#2f2a26', 'bt');
    }
  }
  // farms: a house, a byre and a yard wall, up the slopes
  for (const [x, z, a] of [
    [-20, 640, 2.8],
    [-535, 330, 1.4],
    [-150, 235, 2.2],
    [-470, 30, 1.2],
    [190, -560, -0.4],
    [-30, -500, 2.4],
    [480, -330, -1.4],
    [500, 330, -1.6],
  ]) {
    if (!free(x, z, 24)) continue;
    const k = kit(x, z);
    k.frame(x, land(x, z), z, a);
    plainHouse(k, R, 11, 6.5, 2, { col: LIME, tile: '#6d7a84', roof: 'side' });
    k.within(13, 0, 2, 0.1, () => {
      sides(k, 13, 6, (l, i) => {
        k.wall(-l / 2, l / 2, -3, 3, 0, T.rubble, STONE, 0.86, 1);
        if (i === 0) k.pic(GATE[0], -1.4, 1.4, 0, 2.7, 0.04, '#5a7a6a');
      });
      gable(k, 13, 6, 3, 2.3, T.tin, '#8f5a48', T.rubble, STONE, 0.4);
    });
    k.frame(0, 0, 0, 0);
  }
  // boulders and gorse
  for (let j = 0; j < 240; j++) {
    const [x, z] = out(R() * L, R() < 0.5 ? 1 : -1, 9 + R() * R() * 90);
    if (!free(x, z, 7)) continue;
    const k = kit(x, z),
      g = R() < 0.6;
    for (let m = 0; m < (g ? 3 : 1 + R() * 2); m++) {
      const a = x + (R() - 0.5) * 3.4,
        b = z + (R() - 0.5) * 3.4;
      rock(k, R, a, land(a, b), b, g ? 0.7 + R() * 0.5 : 0.35 + R() * 0.8, g ? (R() < 0.4 ? '#c2a637' : '#5d6b33') : '#a19885');
    }
  }
  // ---- the crowd: standing along the fence, camping behind ----
  const tents = ['#c9762f', '#2f6577', '#7d8a4a', '#d9c9a4', '#9c3f32', '#e0b84a'];
  for (const [s0, s1, sg, camp] of [
    [632, 742, -1, 0],
    [890, 1015, -1, 1],
    [1105, 1190, 1, 0],
    [1228, 1312, 1, 1],
    [1660, 1850, -1, 1],
    [2006, 2118, 1, 0],
    [2282, 2366, -1, 0],
    [2402, 2476, 1, 1],
    [2655, 2715, 1, 0],
    [2905, 3010, 1, 0],
    [3096, 3178, -1, 0],
    [3352, 3470, 1, 1],
  ]) {
    const g = 'bank' + s0;
    for (let s = s0; s < s1; s += 0.62) {
      if (Math.sin(s * 0.21) + Math.sin(s * 0.083 + 1) < -0.75) continue;
      const [x, z] = out(s, sg, 4.6 + R() * R() * 9);
      if (free(x, z, 4)) people.at(x, land(x, z), z, R() < 0.5, g);
    }
    for (let s = s0 + 6; s < s1; s += 17 + R() * 9) {
      const p = ok(out(s, sg, 14.5 + R() * 3), 10);
      if (!p) continue;
      const k = kit(...p);
      k.frame(p[0], land(...p) - 0.05, p[1], yawAt(s) - (sg * Math.PI) / 2);
      const c = R();
      if (c < 0.45) pavilion(k, '#efece2', ['#a5341f', '#1d5a6b', '#d9a514', '#2f6a4d'][Math.floor(R() * 4)]);
      else if (c < 0.7)
        flags.pole(
          k,
          0,
          0,
          0,
          7.5,
          ...[
            ['#c12a1d', '#efece2'],
            ['#123c4e', '#f2c11d'],
            ['#1b7f86', '#efece2'],
          ][Math.floor(R() * 3)],
        );
      else parasol(k, 0, 0, ['#efe9da', '#1d5a6b'], true);
      k.frame(0, 0, 0, 0);
    }
    if (!camp) continue;
    for (let j = 0; j < 34; j++) {
      const s = s0 + (s1 - s0) * R(),
        p = ok(out(s, sg, 22 + R() * 34), 18);
      if (!p || fields.some((f) => f[1] === sg && Math.abs(f[0] - s) < 4)) continue;
      const k = kit(...p);
      k.frame(p[0], land(...p) - 0.08, p[1], yawAt(s) + (Math.floor(R() * 4) * Math.PI) / 2 + (R() - 0.5) * 0.5);
      const c = R();
      if (c < 0.62) tent(k, tents[Math.floor(R() * 6)], 1.3 + R() * 0.7, 1.8 + R());
      else if (c < 0.84) caravan(k, R);
      else van(k, 24 + Math.floor(R() * 8), ['#e9e7de', '#2f6577', '#a5341f', '#d9a514'][Math.floor(R() * 4)]);
      if (R() < 0.6) people.add(k, 2.6, 0, 1.5, true, g);
      k.frame(0, 0, 0, 0);
    }
  }
  finish();
  function finish() {
    for (const k of Object.values(kits)) {
      const m = k.mesh(tiles);
      m.castShadow = hi;
      m.receiveShadow = true;
      root.add(m);
    }
  }
}
