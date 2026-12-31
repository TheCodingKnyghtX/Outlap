// The pit building. Bays line up with the painted boxes, so every car stands in front of an open garage door.
// Kestrel Ridge: stone piers, timber and glass under a long folded roof. Marrow Bay: arched brick goods sheds.
// Drawn in a bay's own frame: x along the pit lane, z out over the apron, the front of the building at z = 0.
import { THREE, canvasTex } from '../shared.js';
import { rng, T, REP, GATE, SIGN, PIT, EXTRA, WIN, DOOR } from './tiles.js';
import { Kit } from './kit.js';
import { profile } from './plots.js';

const PITCH = 13.5, // from box to box, see the markings in world.js
  ROOM = 7,
  DEEP = 12;
// colours of the teams next door, in the order of their signs in tiles.js
const TEAMS = [
  ['#0e3b6b', '#f4f1e6'],
  ['#d9a514', '#17191b'],
  ['#e9e9e4', '#c5281c'],
  ['#a31c17', '#ffffff'],
  ['#1b7f86', '#ffffff'],
  ['#3a4046', '#f5e9c8'],
  ['#20452f', '#e8e4d8'],
  ['#20303a', '#f0c419'],
];
const pick = (R, a) => a[Math.floor(R() * a.length)];

function tyre(k, x, y, z, r, w, band) {
  // lying on its side when seen from the rack's front: axis along z
  const n = 10,
    p = (a, q, d) => [x + Math.sin(a) * q, y + Math.cos(a) * q, z + d];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = ((i + 1) / n) * 6.2832;
    k.flat(p(a, r, 0), p(b, r, 0), p(b, r, -w), p(a, r, -w), '#1b1c1e', 0.9);
    k.flat(p(b, r, 0), p(a, r, 0), p(a, r * 0.86, 0.02), p(b, r * 0.86, 0.02), '#232527');
    k.flat(p(b, r * 0.86, 0.02), p(a, r * 0.86, 0.02), p(a, r * 0.8, 0.02), p(b, r * 0.8, 0.02), band);
    k.flat(p(b, r * 0.8, 0.02), p(a, r * 0.8, 0.02), p(a, r * 0.6, 0), p(b, r * 0.6, 0), '#232527');
    k.flat(p(b, r * 0.6, 0), p(a, r * 0.6, 0), p(a, 0, -0.05), p(b, 0, -0.05), i % 2 ? '#8d9396' : '#5d6468');
  }
}
// a car under its dust sheet
function covered(k, x, z, yaw, col) {
  k.within(x, 0, z, yaw, () => {
    const S = [
      // half width, height, z
      [0.86, 0.42, 2.25],
      [0.95, 0.74, 1.95],
      [0.98, 0.86, 1.0],
      [0.92, 1.26, 0.1],
      [0.9, 1.3, -0.7],
      [0.97, 1.02, -1.6],
      [0.95, 0.96, -2.1],
      [0.88, 0.5, -2.3],
    ];
    const ring = ([w, h, zz], j) =>
      [
        [w + 0.06, 0.06 + (j % 2) * 0.05],
        [w, h * 0.62],
        [w * 0.74, h * 0.97],
        [0, h],
        [-w * 0.74, h * 0.97],
        [-w, h * 0.62],
        [-w - 0.06, 0.06 + (j % 2) * 0.05],
      ].map(([a, b]) => [a, b, zz]);
    for (let j = 0; j < S.length - 1; j++) {
      const a = ring(S[j], j),
        b = ring(S[j + 1], j + 1);
      for (let i = 0; i < 6; i++) k.flat(a[i], b[i], b[i + 1], a[i + 1], col, i === 0 || i === 5 ? 0.82 : 1);
    }
    const f = ring(S[0], 0);
    for (let i = 0; i < 3; i++) k.flat(f[i], f[i + 1], f[5 - i], f[6 - i], col, 0.9);
  });
}
// the garage itself: 7 m deep, open to the front from -w to w
function room(k, R, bulbs, o) {
  const { w, team, hi, level } = o,
    [main, second] = team,
    h = 3.6,
    z = -ROOM,
    wall = '#dcdfdb';
  k.rough = 0.35;
  k.self(0.34, 0.5);
  k.flat([-w, 0.02, 0.5], [w, 0.02, 0.5], [w, 0.02, z], [-w, 0.02, z], '#969b9b');
  k.rough = 0.8;
  k.self(0.42, 0.62);
  // painted band round the room
  k.wall(-w, w, 0, 1.15, z, T.stucco, main);
  k.wall(-w, w, 1.15, h, z, T.stucco, wall);
  for (const s of [-1, 1])
    k.within(s * w, 0, z / 2, (-s * Math.PI) / 2, () => {
      k.wall(z / 2, -z / 2, 0, 1.15, 0, T.stucco, main, 0.94);
      k.wall(z / 2, -z / 2, 1.15, 1.25, 0, T.stucco, second, 0.94);
      k.wall(z / 2, -z / 2, 1.25, h, 0, T.stucco, wall, 0.94);
    });
  k.self(0.3);
  k.flat([-w, h, z], [w, h, z], [w, h, 0], [-w, h, 0], '#b9bfbf', 0.8);
  // two rows of tubes, and the light they throw on the floor
  for (const x of [-w * 0.42, w * 0.42])
    bulbs.quad(
      k,
      [
        [x - 0.12, h - 0.06, z + 0.6],
        [x + 0.12, h - 0.06, z + 0.6],
        [x + 0.12, h - 0.06, -0.7],
        [x - 0.12, h - 0.06, -0.7],
      ],
      '#f1f6ff',
      4,
      1.7,
    );
  k.light(0, 3.2, 0.6, '#e9f1ff', 9, 0.55);
  // team name on the back wall, tools under it
  k.self(0.55);
  k.pic(SIGN[24 + o.name], -2.6, 2.6, 2.55, 3.2, z + 0.03);
  k.pic(PIT.tools, -2.1, 0.5, 0.05, 2.4, z + 0.04);
  if (level < 1) {
    k.self(0);
    return;
  }
  k.glow = 4 * 15 + 3;
  k.pic(PIT.screens, 1.0, 3.4, 1.55, 2.15, z + 0.35);
  k.glow = 0;
  k.box(1.0, 3.4, 0, 0.92, z, z + 0.62, '#3a434a', 'kb');
  k.box(0.95, 3.45, 0.92, 0.98, z, z + 0.7, '#c9cdca', 'kb');
  k.box(-4.1, -2.4, 0, 1.0, z, z + 0.6, second === '#ffffff' ? '#59646b' : second, 'kb');
  // tyre rack on one side wall, tool trolley on the other
  const side = R() > 0.5 ? 1 : -1,
    bands = ['#c9302a', '#e6c02a', '#e9e9e4', '#3f9a52'];
  k.within(side * (w - 0.05), 0, -3.4, (-side * Math.PI) / 2, () => {
    for (const y of [0.42, 1.24, 2.06]) {
      k.box(-1.75, 1.75, y - 0.42, y - 0.36, 0, 0.5, '#6d767b', 'k');
      if (level > 1 || y < 1) for (let i = 0; i < 4; i++) tyre(k, -1.25 + i * 0.83, y, 0.5, 0.35, 0.4, bands[(i + Math.round(y)) % 4]);
      else k.box(-1.6, 1.6, y - 0.34, y + 0.34, 0.1, 0.46, '#1d1f21', 'kb');
    }
    for (const x of [-1.78, 1.78]) k.box(x - 0.04, x + 0.04, 0, 2.6, 0, 0.5, '#6d767b', 'kb');
  });
  k.within(-side * (w - 0.1), 0, -2.6, (side * Math.PI) / 2, () => {
    k.box(-0.55, 0.55, 0.12, 1.0, 0, 0.6, '#a5281d', 'k');
    for (let i = 0; i < 4; i++) k.box(-0.5, 0.5, 0.2 + i * 0.2, 0.22 + i * 0.2, 0.6, 0.62, '#e3ddd2', 'k');
    k.box(-0.57, 0.57, 1.0, 1.05, -0.02, 0.64, '#33393d', 'kb');
  });
  if (o.car) covered(k, 0.2 - side * 0.6, -4.1, R() * 0.16 - 0.08, pick(R, ['#aab4b8', '#3b5a70', '#c4bfb2', main]));
  if (hi && !o.car) for (let i = 0; i < 3; i++) tyre(k, -side * (w - 1.2), 0.36, -5.2 - i * 0.44, 0.35, 0.36, bands[(o.name + i) % 4]); // rolled up against the back wall
  k.self(0);
}
// door rolled up under its lintel, or let down part of the way
function shutter(k, w, y0, y1, z, col) {
  k.pic(GATE[1], -w, 0, y0, y1, z, col, 0.85);
  k.pic(GATE[1], 0, w, y0, y1, z, col, 0.85);
  k.box(-w, w, y0 - 0.12, y0, z - 0.06, z + 0.05, '#2a3035', 'k');
}
function number(k, n, x, y, z, s = 1) {
  const d = String(n);
  for (let i = 0; i < d.length; i++)
    k.pic(PIT.digit[+d[i]], x + (i - d.length / 2) * 0.5 * s, x + (i + 1 - d.length / 2) * 0.5 * s, y, y + 0.92 * s, z);
}
function rail(k, x0, x1, y, z, col, hi) {
  k.box(x0, x1, y + 1.02, y + 1.09, z - 0.05, z + 0.02, col, '');
  if (!hi) return;
  const n = Math.round((x1 - x0) / 1.5);
  for (let i = 0; i <= n; i++)
    k.box(x0 + ((x1 - x0) * i) / n - 0.025, x0 + ((x1 - x0) * i) / n + 0.025, y, y + 1.02, z - 0.04, z + 0.01, col, 'bkt');
  for (const h of [0.28, 0.52, 0.77]) k.box(x0, x1, y + h, y + h + 0.025, z - 0.025, z, col, 'bk');
}

// ---- Kestrel Ridge ------------------------------------------------------------------------------
const PINE = '#a5764a',
  DARK = '#2a3a42',
  STONE = '#cfcdc6';
function kestrelBay(k, R, bulbs, o) {
  const X = PITCH / 2,
    w = 5.3,
    { hi, level, people } = o;
  room(k, R, bulbs, { ...o, w: w + 0.06 });
  // stone piers, half of each on either side
  for (const s of [-1, 1]) {
    const a = s < 0 ? -X : w,
      b = s < 0 ? -w : X;
    k.box(a, b, -1.2, 3.55, -0.6, 0.12, STONE, 'kb', T.rubble);
    k.box(a, b, 3.55, 3.7, -0.4, 0.2, '#b9bab4', 'k');
    if (level) k.box(s * 6.1 - 0.05, s * 6.1 + 0.05, 2.35, 2.75, 0.12, 0.3, '#22282c', 'k');
  }
  number(k, o.n, X - 0.72, 1.55, 0.14, 0.95);
  shutter(k, w, 3.55 - (o.shut || 0.3), 3.55, -0.3, o.team[0]);
  // lintel, then the balcony with its timber edge
  k.box(-X, X, 3.7, 4.35, -0.4, 0.1, DARK, 'k');
  k.box(-X, X, 4.35, 4.62, -0.5, 1.9, PINE, 'k', T.boards);
  rail(k, -X, X, 4.62, 1.82, '#dfe3e0', hi);
  if (hi) k.box(-X, X, 4.27, 4.35, 0.9, 1.0, '#e8f0f4', 'k');
  // lounge glass between timber posts
  const n = 6,
    y0 = 4.62,
    y1 = 7.35;
  k.rough = 0.3;
  for (let i = 0; i < n; i++) {
    const a = -X + (i * PITCH) / n;
    k.glow = 4 * (R() < 0.75 ? 9 : 0) + 1;
    k.pic(PIT.lounge, a, a + PITCH / n, y0, y1, -0.5);
    k.glow = 0;
    if (level) k.box(a - 0.09, a + 0.09, y0, y1, -0.5, -0.16, PINE, 'kbt');
  }
  k.rough = 0.85;
  k.box(-X, X, y1, y1 + 0.24, -0.5, -0.1, PINE, 'k');
  // one fold of the roof, its ridge pointing at the track
  const F = 3.1,
    B = -DEEP - 0.8,
    e = 7.6,
    r = 9.75,
    t = 0.34;
  k.glow = 4 * 7 + 1;
  // glazed triangle under the fold: three panes a side
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const a = (s * X * i) / 3,
        b = (s * X * (i + 1)) / 3,
        ya = r - t - ((r - e) * i) / 3,
        yb = r - t - ((r - e) * (i + 1)) / 3,
        P = PIT.lounge,
        u = P[1] + 0.02,
        v = P[3] - 0.27;
      const q = [
        [a, y1 + 0.24, -0.5],
        [b, y1 + 0.24, -0.5],
        [b, Math.max(yb, y1 + 0.25), -0.5],
        [a, ya, -0.5],
      ];
      if (s < 0) q.reverse();
      k.quad(...q, P[0], [u, 0.86, v, 0.86, v, 0.9, u, 0.9], '#ffffff', 0.9);
      if (level) k.bar([b, y1 + 0.2, -0.42], [b, Math.max(yb, y1 + 0.3), -0.42], 0.12, PINE);
    }
  k.glow = 0;
  k.rough = 0.5;
  for (const s of [-1, 1]) {
    const top = [
      [s * X, e, F],
      [s * X, e, B],
      [0, r, B],
      [0, r, F],
    ];
    if (s < 0) top.reverse();
    // standing seam metal above, boards below, a thick timber edge
    k.slab(...top, T.tin, '#55656d');
    const under = top.map(([x, y, z]) => [x, y - t, z]).reverse();
    k.rough = 0.9;
    k.slab(...under, T.boards, '#b98a5c', 0.62);
    const f = [
      [0, r - t, F],
      [s * X, e - t, F],
      [s * X, e, F],
      [0, r, F],
    ];
    if (s < 0) f.reverse();
    k.flat(...f, PINE);
    k.rough = 0.5;
  }
  k.rough = 0.88;
  // raking struts from the pier heads
  if (level) {
    k.bar([X, 4.62, 1.55], [X, e - t, 2.6], 0.2, PINE);
    k.bar([-X, 4.62, 1.55], [-X, e - t, 2.6], 0.2, PINE);
  }
  // party walls show where the floor steps with the hill
  for (const s of [-1, 1])
    k.within(s * X, 0, -DEEP / 2, (s * Math.PI) / 2, () => {
      if (s > 0 ? o.endR : o.endL) {
        k.wall(-DEEP / 2, DEEP / 2, -2.5, 4.4, 0, T.rubble, STONE, 0.8, 1);
        k.wall(-DEEP / 2, DEEP / 2, 4.4, e - 0.1, 0, T.boards, PINE);
        for (let i = 0; i < 3; i++) k.pic(WIN[8], -4 + i * 3, -2 + i * 3, 4.9, 6.9, 0.03, '#e6e8e4');
      } else k.wall(-DEEP / 2, DEEP / 2, 4.2, e - 0.1, 0, T.boards, PINE, 0.8);
    });
  back(k, X, e - 0.1, T.boards, '#8d8f8a', level);
  if (people) for (let i = 0; i < 9; i++) if (R() < 0.55) people.add(k, -X + 0.9 + i * 1.48 + R() * 0.5, 4.62, 1.3 + R() * 0.3, true);
}
function back(k, X, h, layer, col, level) {
  k.within(0, 0, -DEEP, Math.PI, () => {
    k.wall(-X, X, -2.5, h, 0, layer, col, 0.85, 1);
    if (!level) return;
    k.pic(GATE[1], -4.6, -1.4, 0, 3.1, 0.03, '#8f9aa0');
    for (let i = 0; i < 3; i++) k.pic(WIN[8], 0.6 + i * 2, 1.7 + i * 2, 4.9, 6.7, 0.03, '#e6e8e4');
  });
}
// race control, on the finish line: a stone foot, a timber shaft and a glass bridge that leans out
function kestrelTower(k, R, bulbs, o) {
  const X = PITCH / 2,
    { hi, level } = o;
  k.box(-X, X, -1.2, 5.2, -DEEP, 0.12, STONE, 'b', T.rubble);
  k.box(-X - 0.05, X + 0.05, 5.2, 5.5, -DEEP, 0.6, '#b9bab4', '');
  k.glow = 4 * 13 + 1;
  for (let i = 0; i < 4; i++) k.pic(PIT.lounge, -5 + i * 2.5, -2.6 + i * 2.5, 0.05, 3.1, 0.15);
  k.glow = 0;
  k.box(-5.3, 5.3, 3.2, 3.5, 0, 1.9, DARK, 'k');
  k.glow = 4 * 14 + 1;
  k.pic(PIT.control, -4.4, 4.4, 3.6, 5.05, 0.17);
  k.glow = 0;
  const w = 3.6,
    z0 = -8.4,
    z1 = -1.2,
    y1 = 14;
  k.box(-w, w, 5.5, y1, z0, z1, PINE, 'bt', T.boards);
  if (level)
    for (let i = 0; i <= 6; i++) k.box(-w + (i * 2 * w) / 6 - 0.07, -w + (i * 2 * w) / 6 + 0.07, 5.5, y1, z1, z1 + 0.22, '#7d5734', 'kbt');
  // the glass bridge
  const a = [-w - 0.5, w + 0.5, z0 - 0.5, z1 + 0.5],
    b = [-w - 1.5, w + 1.5, z0 - 1.5, z1 + 1.5],
    ya = y1 + 0.35,
    yb = y1 + 3.3;
  k.box(a[0], a[1], y1, ya, a[2], a[3], DARK, '');
  k.glow = 4 * 14;
  k.rough = 0.2;
  const P = PIT.lounge,
    side = (p, q, r, s, m) => {
      const mixp = (u, v, f) => u.map((c, i) => c + (v[i] - c) * f);
      for (let i = 0; i < m; i++)
        k.quad(
          mixp(p, q, i / m),
          mixp(p, q, (i + 1) / m),
          mixp(s, r, (i + 1) / m),
          mixp(s, r, i / m),
          P[0],
          [P[1], P[2], P[3], P[2], P[3], P[4], P[1], P[4]],
          '#ffffff',
        );
    };
  side([a[0], ya, a[3]], [a[1], ya, a[3]], [b[1], yb, b[3]], [b[0], yb, b[3]], 4);
  side([a[1], ya, a[3]], [a[1], ya, a[2]], [b[1], yb, b[2]], [b[1], yb, b[3]], 4);
  side([a[0], ya, a[2]], [a[0], ya, a[3]], [b[0], yb, b[3]], [b[0], yb, b[2]], 4);
  side([a[1], ya, a[2]], [a[0], ya, a[2]], [b[0], yb, b[2]], [b[1], yb, b[2]], 4);
  k.glow = 0;
  k.rough = 0.6;
  k.box(b[0] - 0.7, b[1] + 0.7, yb, yb + 0.45, b[2] - 0.7, b[3] + 0.7, '#55656d', '');
  k.box(b[0] - 0.72, b[1] + 0.72, yb + 0.12, yb + 0.26, b[2] - 0.72, b[3] + 0.72, '#f2c11d', 'tb');
  k.box(-1.2, 1.2, yb + 0.45, yb + 1.3, -6, -3.4, '#8b9599', 'b');
  if (hi) {
    k.lathe(
      2.6,
      -4.6,
      [
        [0.09, yb + 0.4],
        [0.05, yb + 5.5],
      ],
      6,
      '#e3e6e4',
    );
    k.lathe(
      -2.8,
      -4.6,
      [
        [0.75, yb + 0.9],
        [0.8, yb + 1.05],
        [0.02, yb + 1.3],
      ],
      10,
      '#dfe3e2',
    );
  }
  back(k, X, 5.2, T.rubble, STONE, 0);
  o.flags?.pole(k, -w - 1.6, 5.5, -1, 7.5, '#123c4e', '#f2c11d');
}

// ---- Marrow Bay ---------------------------------------------------------------------------------
const BRICK = ['#ffffff', '#efdccf', '#e2cbbf'];
// wall from y0 up to y1 with a round-arched hole, centre x = 0, half width w, springing at ys, rise r
function archWall(k, X, y0, y1, w, ys, r, layer, col, trim, deep, hi) {
  const m = hi ? 14 : 8,
    P = [],
    R = 1 / REP[layer];
  for (let i = 0; i <= m; i++) {
    const a = Math.PI * (1 - i / m);
    P.push([Math.cos(a) * w, ys + Math.sin(a) * r]);
  }
  k.wall(-X, -w, y0, y1, 0, layer, col, 0.78, 1);
  k.wall(w, X, y0, y1, 0, layer, col, 0.78, 1);
  for (let i = 0; i < m; i++) {
    const [a, b] = P[i],
      [c, d] = P[i + 1];
    k.quad([a, b, 0], [c, d, 0], [c, y1, 0], [a, y1, 0], layer, [a * R, b * R, c * R, d * R, c * R, y1 * R, a * R, y1 * R], col, 1);
    k.flat([a, b, -deep], [c, d, -deep], [c, d, 0.1], [a, b, 0.1], trim, 0.72);
    // ring of pale stones, every other one a little longer
    const e = 1 + (i % 2 ? 0.075 : 0.1),
      f = (x, y, s) => [x * s, ys + (y - ys) * s + (s - 1) * 0.6, 0.1];
    k.flat([a, b, 0.1], [c, d, 0.1], f(c, d, e), f(a, b, e), trim, i % 2 ? 1 : 0.93);
  }
  for (const s of [-1, 1]) {
    k.box(s * w + (s < 0 ? -0.42 : 0), s * w + (s < 0 ? 0 : 0.42), y0, ys, 0, 0.1, trim, 'kb', T.ashlar);
    k.within(s * w, 0, -deep / 2, (-s * Math.PI) / 2, () => k.wall(-deep / 2, deep / 2, y0, ys, 0, T.ashlar, trim, 0.75));
  }
  if (hi) k.box(-0.28, 0.28, ys + r - 0.05, ys + r + 0.75, 0, 0.2, trim, 'k');
}
function marrowBay(k, R, bulbs, o) {
  const X = PITCH / 2,
    w = 4.7,
    { hi, level, people, n } = o,
    kind = [0, 1, 0, 2][n % 4],
    col = BRICK[(n * 7) % 3],
    trim = '#d9d2c0',
    H = 7.4;
  room(k, R, bulbs, { ...o, w: 5 });
  k.wall(-X, X, -1.2, 0.02, 0, T.brick, col, 0.7);
  archWall(k, X, 0, 4.7, w, 2.15, 1.5, T.brick, col, trim, 0.55, hi);
  // the door leaf hangs behind the arch
  const y = 3.7 - (o.shut || 0.25);
  k.flat([-5, y, -0.5], [5, y, -0.5], [5, 4.2, -0.5], [-5, 4.2, -0.5], o.team[0], 0.5);
  if (o.shut) shutter(k, w, y, 3.62, -0.48, o.team[0]);
  number(k, n, X - 0.95, 1.7, 0.12, 0.95);
  if (level) k.box(-X - 0.07, -X + 0.07, 0, H, 0, 0.16, '#33434a', 'kb'); // downpipe between two sheds
  k.box(-X, X, 4.7, 4.95, 0, 0.14, trim, 'k');
  // upper floor
  const win = (cx, a, b, W) => {
    k.glow = 4 * (R() < 0.6 ? 10 : 0) + 1;
    k.pic(EXTRA_ARCH, cx - W, cx + W, a, b, -0.02);
    k.glow = 0;
  };
  k.wall(-X, X, 4.95, H, 0, T.brick, col);
  if (kind === 2) {
    // counting house: a balcony along the front, tall doors behind it
    k.box(-X + 0.5, X - 0.5, 4.7, 4.92, 0, 1.7, '#4b5b60', 'k');
    rail(k, -X + 0.5, X - 0.5, 4.92, 1.64, '#33434a', hi);
    if (level) for (const x of [-5.7, 5.7]) k.bar([x, 3.9, 0.05], [x, 4.72, 1.5], 0.12, '#33434a');
    for (let i = 0; i < 5; i++) {
      k.glow = 4 * (R() < 0.8 ? 11 : 0) + 1;
      k.pic(WIN[8 + (i % 2)], -5.6 + i * 2.4, -4.0 + i * 2.4, 4.95, 7.0, 0.02, '#efe9da');
      k.glow = 0;
    }
    if (people) for (let i = 0; i < 7; i++) if (R() < 0.8) people.add(k, -5.2 + i * 1.7 + R() * 0.5, 4.92, 1.1 + R() * 0.3, true);
  } else for (const cx of [-4.4, 0, 4.4]) win(cx, 4.95, 7.1, 1.25);
  k.box(-X, X, H, H + 0.22, 0, 0.18, trim, 'k');
  // roofs: gable, stepped gable, or a parapet with its name on it
  const Z = -DEEP,
    p = 0.62,
    top = H + X * p;
  const gable = (z, yaw) =>
    k.within(0, 0, z, yaw, () => {
      const r = 1 / REP[T.brick];
      k.quad([-X, H, 0], [X, H, 0], [0, top, 0], [0, top, 0], T.brick, [-X * r, H * r, X * r, H * r, 0, top * r, 0, top * r], col);
    });
  if (kind < 2) {
    k.rough = 0.75;
    const f = kind ? -0.25 : 0.4;
    k.slab([-X, H, Z], [-X, H, f], [0, top, f], [0, top, Z], T.slate, '#6f7a80');
    k.slab([X, H, f], [X, H, Z], [0, top, Z], [0, top, f], T.slate, '#6f7a80');
    k.rough = 0.88;
    if (kind) {
      const s = 5,
        a = [];
      for (let i = 0; i < s; i++) {
        const x0 = -X + (i * X * 0.86) / s;
        a.push([x0, i ? a[a.length - 1][1] : H], [x0, H + 0.95 + (i * (top - H + 0.3)) / s]);
      }
      const b = a.map(([x, y]) => [-x, y]).reverse();
      profile(k, [...a, ...b], H, -0.36, 0.03, T.brick, col, trim);
    } else {
      gable(0, 0);
      for (const s of [-1, 1]) {
        const q = [
          [0, top - 0.05, 0.42],
          [s * X, H - 0.05, 0.42],
          [s * X, H - 0.4, 0.42],
          [0, top - 0.4, 0.42],
        ];
        if (s > 0) q.reverse();
        k.flat(...q, trim);
      }
    }
    gable(Z, Math.PI);
    // round window and a name in the gable, lantern light along the ridge
    k.glow = 4 * 9 + 1;
    disc(k, 0, H + 1.75, 0.06, 0.78, trim);
    disc(k, 0, H + 1.75, 0.08, 0.6, null);
    k.glow = 0;
    if (level) {
      k.pic(SIGN[24 + o.name], -2.5, 2.5, H + 0.3, H + 0.3 + 0.62, 0.07);
      k.box(-0.8, 0.8, top - 0.6, top + 0.55, -9.5, -3, '#dfe3e0', 'b', T.stucco);
      k.slab([-1, top + 0.5, -9.8], [-1, top + 0.5, -2.7], [0, top + 1.05, -2.7], [0, top + 1.05, -9.8], T.tin, '#6d8a80');
      k.slab([1, top + 0.5, -2.7], [1, top + 0.5, -9.8], [0, top + 1.05, -9.8], [0, top + 1.05, -2.7], T.tin, '#6d8a80');
    }
  } else {
    k.slab([-X, H, 0], [X, H, 0], [X, H, Z], [-X, H, Z], T.stucco, '#8f8d86');
    profile(
      k,
      [
        [-X, H],
        [-X, H + 1.1],
        [-3.4, H + 1.1],
        [-3.4, H + 1.9],
        [0, H + 2.5],
        [3.4, H + 1.9],
        [3.4, H + 1.1],
        [X, H + 1.1],
        [X, H],
      ],
      H,
      -0.36,
      0.03,
      T.brick,
      col,
      trim,
    );
    k.pic(SIGN[24 + o.name], -3, 3, H + 0.45, H + 1.2, 0.07);
    if (o.flags) o.flags.pole(k, 0, H + 2.4, -0.2, 4.2, o.team[0], o.team[1]);
  }
  for (const s of [-1, 1])
    k.within(s * X, 0, Z / 2, (s * Math.PI) / 2, () => {
      if (s > 0 ? o.endR : o.endL) {
        k.wall(Z / 2, -Z / 2, -1.5, H, 0, T.brick, col, 0.8, 1);
        for (let i = 0; i < 3; i++) k.pic(EXTRA_ARCH, -4.6 + i * 3.4, -2.4 + i * 3.4, 1.2, 3.6, 0.03);
      }
      if (kind === 2) k.wall(Z / 2, -Z / 2, H, H + 1.1, 0, T.brick, col, 0.94);
    });
  back(k, X, H, T.brick, col, level);
}
const EXTRA_ARCH = EXTRA.arch;
function disc(k, x, y, z, r, col) {
  const n = 14,
    P = PIT.lounge;
  for (let i = 0; i < n; i += 2) {
    const p = (j) => [x + Math.cos((j / n) * 6.2832) * r, y + Math.sin((j / n) * 6.2832) * r, z];
    if (col) k.flat([x, y, z], p(i), p(i + 1), p(i + 2), col);
    else
      k.quad(
        [x, y, z],
        p(i),
        p(i + 1),
        p(i + 2),
        P[0],
        [P[1] + 0.03, 0.8, P[1] + 0.1, 0.8, P[1] + 0.1, 0.86, P[1] + 0.03, 0.86],
        '#ffffff',
      );
  }
}
// harbour master's house and signal tower on the finish line
function marrowTower(k, R, bulbs, o) {
  const X = PITCH / 2,
    { hi, level } = o,
    trim = '#d9d2c0',
    col = '#efe2d0';
  k.box(-X, X, -1.2, 7.4, -DEEP, 0, '#ffffff', 'bf', T.brick);
  archWall(k, X, 0, 4.7, 1.7, 2.1, 1.3, T.brick, '#ffffff', trim, 0.4, hi);
  k.wall(-X, X, 4.7, 7.4, 0, T.brick, '#ffffff');
  k.self(0.3);
  k.pic(DOOR[0], -1.7, 1.7, 0, 3.5, -0.4, trim);
  k.self(0);
  k.glow = 4 * 12 + 1;
  for (const x of [-5.2, -3, 3, 5.2]) k.pic(EXTRA_ARCH, x - 0.95, x + 0.95, 0.9, 3.5, 0.03);
  for (const x of [-5.2, -2.6, 0, 2.6, 5.2]) k.pic(WIN[1], x - 0.6, x + 0.6, 5.2, 7.0, 0.03, trim);
  k.pic(PIT.control, -3.4, 3.4, 3.98, 4.95, 0.22);
  k.glow = 0;
  k.box(-X - 0.1, X + 0.1, 7.4, 7.75, -DEEP - 0.1, 0.3, trim, '');
  // the tower stands on the front half
  const w = 3.1,
    z0 = -7,
    z1 = -0.8,
    y1 = 15.2;
  k.box(-w, w, 7.75, y1, z0, z1, col, 'bt', T.ashlar);
  for (const [cx, cz, yaw] of [
    [0, z1, 0],
    [w, (z0 + z1) / 2, Math.PI / 2],
    [-w, (z0 + z1) / 2, -Math.PI / 2],
  ])
    k.within(cx, 0, cz, yaw, () => {
      k.glow = 4 * 12 + 1;
      k.pic(EXTRA_ARCH, -0.9, 0.9, 8.6, 11.2, 0.04);
      k.pic(EXTRA.clock, -1.15, 1.15, 12.0, 14.3, 0.1);
      k.glow = 0;
      for (const s of [-1, 1]) k.box(s * w - 0.3, s * w + 0.3, 7.75, y1, -0.3, 0.12, trim, 'kbt', T.ashlar);
    });
  k.box(-w - 0.7, w + 0.7, y1, y1 + 0.4, z0 - 0.7, z1 + 0.7, trim, '');
  k.within(0, y1 + 0.4, 0, 0, () => {
    rail(k, -w - 0.6, w + 0.6, 0, z1 + 0.6, '#33434a', hi);
    // the lookout: glass all round under a copper cap
    k.glow = 4 * 15;
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * 6.2832;
      k.within(Math.sin(a) * 2.3, 0, (z0 + z1) / 2 + Math.cos(a) * 2.3, a, () => k.pic(PIT.lounge, -0.96, 0.96, 0, 2.5, 0));
    }
    k.glow = 0;
    k.rough = 0.55;
    k.lathe(
      0,
      (z0 + z1) / 2,
      [
        [2.95, 2.45],
        [2.95, 2.7],
        [2.5, 3.3],
        [1.4, 4.2],
        [0.35, 4.8],
        [0.3, 5.3],
        [0.02, 6.4],
      ],
      8,
      '#5f9483',
      T.tin,
      Math.PI / 8,
    );
    k.rough = 0.88;
  });
  if (level) o.flags?.pole(k, -5.4, 7.7, -1.5, 6.5, '#1d5fa8', '#f1efe8');
  back(k, X, 7.4, T.brick, '#ffffff', 0);
}

// a board over the player's own garage. Changing paint does not rebuild the world, so this one can be redrawn
function playerBoard(ctx) {
  const tex = canvasTex(1024, 96, () => {}),
    m = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 0.62),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.5,
        emissive: '#fff',
        emissiveMap: tex,
        emissiveIntensity: ctx.night ? 0.7 : 0.08,
      }),
    );
  ctx.dress = (livery, number) => {
    const g = tex.ctx;
    g.fillStyle = livery.base;
    g.fillRect(0, 0, 1024, 96);
    g.fillStyle = livery.a;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(210, 0);
    g.lineTo(150, 96);
    g.lineTo(0, 96);
    g.fill();
    g.fillRect(238, 0, 18, 96);
    g.fillRect(0, 88, 1024, 8);
    const c = new THREE.Color(livery.base),
      d = new THREE.Color(livery.a),
      ink = (q) => (q.r * 0.3 + q.g * 0.6 + q.b * 0.1 > 0.3 ? '#15191b' : '#f4f2ea');
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = '800 78px Archivo, Arial';
    g.fillStyle = ink(d);
    g.fillText(String(number || ''), 84, 50);
    g.fillStyle = ink(c);
    g.font = '800 62px Archivo, Arial';
    g.fillText('OUTLAP RACING', 640, 50);
    tex.needsUpdate = true;
  };
  ctx.dress({ base: '#123c4e', a: '#f2c11d' }, '');
  return m;
}

export function buildPits(ctx, mat, bulbs, people, flags) {
  const { t, q, street, wpos, yawAt, root } = ctx,
    p = t.pit,
    sd = p.side,
    R = rng(street ? 61 : 47),
    hi = q.level > 1,
    lo = Math.ceil((p.s1 + 14 + PITCH / 2 - p.boxS) / PITCH),
    up = Math.floor((p.s2 - 10 - PITCH / 2 - p.boxS) / PITCH),
    ctl = Math.round((4 - p.boxS) / PITCH),
    kits = [];
  let name = 0;
  const G = p.garageD + 0.3;
  for (let j = lo; j <= up; j++) {
    const s = p.boxS + j * PITCH,
      c = Math.floor((j - lo) / 9),
      k = (kits[c] ||= new Kit(q.level ? 9000 : 1500)),
      o = wpos(s, sd * G);
    k.lamps = ctx.lamps;
    k.frame(o.x, o.y, o.z, yawAt(s) - (sd * Math.PI) / 2);
    // x runs forward on the left-hand side of the road and backwards on the other
    const first = sd > 0 ? j === lo : j === up,
      last = sd > 0 ? j === up : j === lo,
      tm = j === 0 ? 7 : name++ % 7,
      e = {
        n: j - lo + 1,
        team: TEAMS[tm],
        name: tm,
        hi,
        level: q.level,
        people: q.level ? people : null,
        flags,
        endL: first,
        endR: last,
        car: j && R() < 0.45,
        shut: j && Math.abs(j) > 1 ? [0, 0, 0.55, 0.9, 0][Math.floor(R() * 5)] : 0,
      };
    if (j === ctl) (street ? marrowTower : kestrelTower)(k, R, bulbs, e);
    else (street ? marrowBay : kestrelBay)(k, R, bulbs, e);
    if (!j) {
      const b = playerBoard(ctx);
      b.position.set(o.x, o.y + (street ? 4.32 : 4.02), o.z);
      b.rotation.y = k.yaw;
      b.translateZ(street ? 0.24 : 0.13);
      root.add(b);
    }
  }
  for (const k of kits) {
    const m = k.mesh(mat);
    m.castShadow = q.level > 0;
    m.receiveShadow = true;
    root.add(m);
  }
  // for crew, smoke and the menu: the clear width of the player's door and where its front stands
  t.pit.door = { half: street ? 4.7 : 5.3, high: 3.4, front: G };
  return kits.reduce((a, k) => a + k.tris, 0);
}
