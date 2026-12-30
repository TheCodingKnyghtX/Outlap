// The buildings you steer by. Each stands at the end of a straight, so that the lap is learnt by looking up.
// They are drawn by hand from the same kit as the terraces. place() reserves the ground before the streets are laid.
import { THREE, U } from '../shared.js';
import { rng, T, REP, WIN, DOOR, GATE, SHOP, SIGN, SIGNS, EXTRA } from './tiles.js';
import { profile, chimney, awning } from './plots.js';

const COPPER = '#5f9483',
  STONE = '#d8d1bf',
  PALE = '#efe9da',
  IRON = '#24505c';
const sign = (name) => SIGN[SIGNS.findIndex((s) => s[0] === name)];

// ---- shared pieces ----------------------------------------------------------------------------------
// four walls of a block with a function drawing on each; z is the wall, x runs along it
export function sides(k, w, d, fn, list = [0, 1, 2, 3]) {
  for (const i of list) {
    const yaw = (i * Math.PI) / 2,
      l = i % 2 ? d : w,
      o = i % 2 ? w : d;
    k.within((Math.sin(yaw) * o) / 2, 0, (Math.cos(yaw) * o) / 2, yaw, () => fn(l, i));
  }
}
function arched(k, x, w, y0, y1, trim, lit, z = 0.03) {
  k.glow = lit ? 4 * lit + 1 : 0;
  k.pic(EXTRA.arch, x - w / 2, x + w / 2, y0, y1, z, trim);
  k.glow = 0;
}
function pillar(k, x, z, y0, y1, r, col, n = 10) {
  k.box(x - r * 1.45, x + r * 1.45, y0, y0 + 0.35, z - r * 1.45, z + r * 1.45, col, 'b');
  k.lathe(
    x,
    z,
    [
      [r * 1.2, y0 + 0.35],
      [r, y0 + 0.6],
      [r * 0.86, y1 - 0.5],
      [r * 1.15, y1 - 0.42],
      [r * 1.3, y1 - 0.25],
    ],
    n,
    col,
  );
  k.box(x - r * 1.45, x + r * 1.45, y1 - 0.25, y1, z - r * 1.45, z + r * 1.45, col, '');
}
function balustrade(k, x0, x1, y, z, col, hi) {
  k.box(x0, x1, y, y + 0.16, z - 0.3, z, col, 'b');
  k.box(x0, x1, y + 0.84, y + 1.0, z - 0.3, z, col, '');
  const n = Math.round((x1 - x0) / (hi ? 0.5 : 2));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n,
      w = i % 6 ? 0.09 : 0.2;
    k.box(Math.max(x0, x - w), Math.min(x1, x + w), y + 0.16, y + 0.84, z - 0.24, z - 0.06, col, 'bt');
  }
}
const vane = (k, y, h = 2.2) => {
  k.box(-0.05, 0.05, y, y + h, -0.05, 0.05, '#2a3135', 'b');
  k.box(-0.9, 0.9, y + h * 0.62, y + h * 0.62 + 0.06, -0.03, 0.03, '#c9a23a', '');
  k.lathe(
    0,
    0,
    [
      [0.02, y + h * 0.9],
      [0.17, y + h],
      [0.02, y + h * 1.1],
    ],
    6,
    '#d9b03f',
  );
};
// a true gable roof with overhang, ridge along x (l long, d deep), walls end at y
export function gable(k, l, d, y, h, layer, col, wall, wcol, over = 0.4) {
  const p = h / (d / 2),
    e = y - over * p,
    X = l / 2 + 0.25,
    Z = d / 2 + over;
  k.slab([-X, e, Z], [X, e, Z], [X, y + h, 0], [-X, y + h, 0], layer, col);
  k.slab([X, e, -Z], [-X, e, -Z], [-X, y + h, 0], [X, y + h, 0], layer, col);
  k.flat([-X, e - 0.2, Z], [X, e - 0.2, Z], [X, e, Z], [-X, e, Z], PALE, 0.9);
  k.flat([X, e - 0.2, -Z], [-X, e - 0.2, -Z], [-X, e, -Z], [X, e, -Z], PALE, 0.9);
  const r = 1 / REP[wall];
  for (const s of [1, -1])
    k.within((s * l) / 2, 0, 0, (s * Math.PI) / 2, () =>
      k.quad(
        [-d / 2, y, 0],
        [d / 2, y, 0],
        [0, y + h, 0],
        [0, y + h, 0],
        wall,
        [(-d / 2) * r, y * r, (d / 2) * r, y * r, 0, (y + h) * r, 0, (y + h) * r],
        wcol,
      ),
    );
  return y + h;
}

// ---- Customs House ------------------------------------------------------------------------------------
function customs(k, R, o) {
  const W = 31,
    D = 13,
    { hi } = o,
    G = '#e2dccd',
    y1 = 4.6,
    y2 = 9.6,
    y3 = 13.2;
  // rusticated arcade, tall state rooms, low attic
  k.wash(0.5, 0.42);
  k.within(0, 0, -D / 2, 0, () => {
    k.box(-W / 2 - 0.5, W / 2 + 0.5, -3, 0.35, -D / 2 - 0.5, D / 2 + 0.5, '#b9b3a4', 'b', T.ashlar);
    sides(k, W, D, (l, i) => {
      const n = Math.round(l / 3.05),
        b = l / n;
      k.wall(-l / 2, l / 2, 0.35, y1, 0, T.rubble, '#d6cfbf', 0.85, 1);
      k.wash(0.42, 0.34);
      k.wall(-l / 2, l / 2, y1, y2, 0, T.ashlar, G);
      k.wash(0.3, 0.22);
      k.wall(-l / 2, l / 2, y2, y3, 0, T.ashlar, G, 1, 0.86);
      k.box(-l / 2 - 0.12, l / 2 + 0.12, y1 - 0.05, y1 + 0.28, 0, 0.2, PALE, 'k');
      k.box(-l / 2 - 0.35, l / 2 + 0.35, y3 - 0.1, y3 + 0.15, 0, 0.45, PALE, 'k');
      k.box(-l / 2 - 0.55, l / 2 + 0.55, y3 + 0.15, y3 + 0.4, -0.1, 0.65, PALE, 'k');
      if (hi && i !== 2)
        for (let j = 0; j < l / 0.7; j++) k.box(-l / 2 + j * 0.7, -l / 2 + j * 0.7 + 0.3, y3 - 0.35, y3 - 0.1, 0, 0.28, PALE, 'kt');
      for (let j = 0; j < n; j++) {
        const x = -l / 2 + (j + 0.5) * b,
          mid = !i && Math.abs(x) < 5.6;
        k.wash(0.4);
        if (!mid) {
          arched(k, x, 1.9, 0.9, 3.9, PALE, R() < 0.6 ? 11 : 0);
          k.glow = 4 * (R() < 0.7 ? 12 : 0) + 1;
          k.pic(WIN[1], x - 0.72, x + 0.72, y1 + 0.95, y1 + 3.75, 0.04, PALE);
          k.glow = 0;
          if (hi) {
            k.box(x - 0.95, x + 0.95, y1 + 0.78, y1 + 0.95, 0, 0.22, PALE, 'k');
            // little pediments, pointed and flat in turn
            k.box(x - 1.0, x + 1.0, y1 + 3.9, y1 + 4.05, 0, 0.25, PALE, 'k');
            if (j % 2) {
              k.flat([x - 1, y1 + 4.05, 0.22], [x + 1, y1 + 4.05, 0.22], [x, y1 + 4.6, 0.22], [x, y1 + 4.6, 0.22], PALE);
              k.flat([x - 1, y1 + 4.05, 0.22], [x, y1 + 4.6, 0.22], [x, y1 + 4.6, 0], [x - 1, y1 + 4.05, 0], PALE, 0.9);
              k.flat([x, y1 + 4.6, 0.22], [x + 1, y1 + 4.05, 0.22], [x + 1, y1 + 4.05, 0], [x, y1 + 4.6, 0], PALE, 0.9);
            }
          }
          k.glow = 4 * (R() < 0.3 ? 9 : 0) + 1;
          k.pic(WIN[0], x - 0.6, x + 0.6, y2 + 0.75, y2 + 2.45, 0.04, PALE);
          k.glow = 0;
          if (hi) k.box(x - 0.8, x + 0.8, y2 + 0.6, y2 + 0.75, 0, 0.16, PALE, 'k');
        }
      }
      for (const s of [-1, 1])
        k.box((s * l) / 2 - 0.55 - s * 0.1, (s * l) / 2 + 0.55 - s * 0.1, 0.35, y3 - 0.1, 0, 0.16, '#cdc6b5', 'kbt', T.ashlar);
      k.wash(0.2);
      balustrade(k, -l / 2, l / 2, y3 + 0.4, 0.1, PALE, hi && i !== 2);
    });
    k.wash(0);
    k.slab(
      [-W / 2, y3 + 0.35, D / 2],
      [W / 2, y3 + 0.35, D / 2],
      [W / 2, y3 + 0.35, -D / 2],
      [-W / 2, y3 + 0.35, -D / 2],
      T.tin,
      '#77858a',
    );
  });
  // the porch: four columns, steps, a pediment with the harbour's arms
  const pz = 3.0;
  k.wash(0.55, 0.5);
  for (let i = 0; i < 6; i++)
    k.box(-6 - i * 0.35, 6 + i * 0.35, 1.0 - (i + 1) * 0.22, 1.0 - i * 0.22, 0, pz + 0.5 + i * 0.35, '#c9c3b4', 'kb');
  k.wall(-5.6, 5.6, 1, y2, 0.08, T.ashlar, G, 0.7);
  k.glow = 4 * 13 + 1;
  k.pic(DOOR[1], -1.15, 1.15, 1, 4.6, 0.12, PALE);
  for (const x of [-3.7, 3.7]) k.pic(EXTRA.arch, x - 1, x + 1, 1.3, 4.6, 0.12, PALE);
  for (const x of [-3.7, 0, 3.7]) k.pic(WIN[1], x - 0.8, x + 0.8, 5.5, 8.7, 0.12, PALE);
  k.glow = 0;
  for (const x of [-5, -1.75, 1.75, 5]) pillar(k, x, pz, 1, y2 - 0.1, 0.46, PALE, hi ? 14 : 7);
  k.box(-6, 6, y2 - 0.1, y2 + 1.15, 0, pz + 0.65, PALE, 'k');
  k.wash(0.5);
  k.pic(sign('CUSTOMS HOUSE'), -4.3, 4.3, y2 + 0.05, y2 + 1.05, pz + 0.7);
  k.box(-6.4, 6.4, y2 + 1.15, y2 + 1.4, 0, pz + 0.95, PALE, 'k');
  const py = y2 + 1.4,
    ph = 2.4;
  k.flat([-6.2, py, pz + 0.5], [6.2, py, pz + 0.5], [0, py + ph, pz + 0.5], [0, py + ph, pz + 0.5], G);
  k.wash(0);
  for (const s of [-1, 1]) {
    const q = [
      [0, py + ph + 0.3, -2],
      [0, py + ph + 0.3, pz + 1],
      [s * 6.6, py + 0.1, pz + 1],
      [s * 6.6, py + 0.1, -2],
    ];
    if (s > 0) q.reverse();
    k.slab(...q, T.slate, '#6f7a80');
    const f = [
      [0, py + ph + 0.02, pz + 1],
      [s * 6.6, py - 0.2, pz + 1],
      [s * 6.6, py + 0.1, pz + 1],
      [0, py + ph + 0.32, pz + 1],
    ];
    if (s < 0) f.reverse();
    k.flat(...f, PALE);
  }
  k.wash(0.5);
  k.pic(EXTRA.anchor, -0.85, 0.85, py + 0.25, py + 1.75, pz + 0.56);
  // clock tower
  k.within(0, 0, -D * 0.42, 0, () => {
    const w = 6.6,
      a = y3,
      b = 24.6;
    k.wash(0.34, 0.5);
    k.box(-w / 2 - 0.5, w / 2 + 0.5, a - 0.5, a + 2.2, -w / 2 - 0.5, w / 2 + 0.5, '#cdc6b5', 'b', T.ashlar);
    k.box(-w / 2, w / 2, a + 2.2, b, -w / 2, w / 2, G, 'bt', T.ashlar);
    sides(k, w, w, (l, i) => {
      for (const s of [-1, 1]) k.box((s * l) / 2 - 0.45, (s * l) / 2 + 0.45, a + 2.2, b, 0, 0.18, PALE, 'kbt');
      k.wash(0.6);
      k.glow = 4 * 15 + 1;
      k.pic(EXTRA.clock, -2.05, 2.05, b - 4.9, b - 0.8, 0.12);
      k.glow = 0;
      k.box(-0.6, 0.6, a + 2.9, a + 3.05, 0, 0.2, PALE, 'k');
      k.wash(0.4);
    });
    k.box(-w / 2 - 0.55, w / 2 + 0.55, b, b + 0.5, -w / 2 - 0.55, w / 2 + 0.55, PALE, '');
    if (hi) sides(k, w + 0.9, w + 0.9, (l) => balustrade(k, -l / 2, l / 2, b + 0.5, 0, PALE, hi));
    // open belfry: eight piers round a lit room, then the copper dome
    const y = b + 0.5,
      n = 8;
    k.wash(0.5);
    k.lathe(
      0,
      0,
      [
        [2.7, y],
        [2.7, y + 0.9],
        [2.5, y + 1],
      ],
      16,
      PALE,
    );
    k.self(0.5);
    k.lathe(
      0,
      0,
      [
        [1.7, y + 1],
        [1.7, y + 4.4],
      ],
      12,
      '#8a7f68',
    );
    k.wash(0.5);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * Math.PI * 2;
      k.within(Math.sin(t) * 2.35, 0, Math.cos(t) * 2.35, t, () => k.box(-0.3, 0.3, y + 1, y + 4.3, -0.3, 0.28, PALE, 'b'));
    }
    k.lathe(
      0,
      0,
      [
        [2.45, y + 4.05],
        [2.75, y + 4.3],
        [3.05, y + 4.55],
        [3.05, y + 4.8],
        [2.8, y + 4.85],
      ],
      16,
      PALE,
    );
    k.rough = 0.55;
    k.wash(0.3, 0.2);
    const n0 = k.n,
      prof = [];
    for (let i = 0; i <= 7; i++) {
      const t = (i / 7) * 1.42;
      prof.push([2.85 * Math.cos(t), y + 4.85 + 3.7 * Math.sin(t)]);
    }
    k.lathe(0, 0, prof, hi ? 20 : 10, COPPER, T.tin);
    const cx = k.ox,
      cy = k.oy + y + 4.4,
      cz = k.oz;
    k.round(n0, (X, Y, Z) => [X - cx, (Y - cy) * 0.75, Z - cz]);
    k.rough = 0.88;
    k.lathe(
      0,
      0,
      [
        [0.62, y + 8.45],
        [0.62, y + 9.7],
        [0.85, y + 9.8],
        [0.7, y + 10],
        [0.05, y + 10.9],
      ],
      8,
      PALE,
    );
    vane(k, y + 10.8, 2.4);
  });
  k.wash(0);
  for (const x of [-9.5, 9.5]) lit(k, x, 0.4, 3.2);
}

// ---- Pell & Rowe, ship chandlers ----------------------------------------------------------------------
function chandlery(k, R, o) {
  const { hi } = o,
    r = 7.2,
    n = hi ? 14 : 8,
    G = '#1f4a3a',
    hs = [4.2, 7.7, 11];
  // the round corner faces you; two wings run back from it at right angles
  const facet = (i, fn) => {
    const a = -1.35 + (2.7 * (i + 0.5)) / n,
      w = 2 * r * Math.sin(1.35 / n);
    k.within(Math.sin(a) * r * Math.cos(1.35 / n), 0, -r + Math.cos(a) * r * Math.cos(1.35 / n), a, () => fn(w));
  };
  const S = sign('PELL & ROWE'),
    S2 = sign('SHIP CHANDLERS'),
    band = (p, i, m, w, y0, y1, z) => {
      const f = (i % m) / m,
        g = ((i % m) + 1) / m,
        u = p[3] - p[1];
      k.pic([p[0], p[1] + u * f, p[2], p[1] + u * g, p[4]], -w / 2 - 0.01, w / 2 + 0.01, y0, y1, z);
    };
  const m = n / 2;
  for (let i = 0; i < n; i++)
    facet(i, (w) => {
      k.wash(0.4);
      k.wall(-w / 2, w / 2, -2.5, 0.5, 0, T.stucco, G, 0.7);
      k.glow = 4 * 15 + 1;
      const P = SHOP[(i >> 1) % 2 ? 5 : 0],
        u = P[3] - P[1];
      k.pic([P[0], P[1] + u * 0.03, P[2] + 0.1, P[1] + u * 0.33, P[4]], -w / 2 + 0.08, w / 2 - 0.08, 0.5, 3.1, 0.0, G);
      k.glow = 0;
      k.box(-w / 2 - 0.05, -w / 2 + 0.1, 0, 3.1, 0, 0.14, G, 'kbt');
      // fascia with the name all the way round
      k.wash(0.45);
      k.box(-w / 2 - 0.03, w / 2 + 0.03, 3.1, 4.2, 0, 0.2, G, 'k');
      band(S, i, m, w, 3.18, 4.1, 0.22);
      k.box(-w / 2 - 0.05, w / 2 + 0.05, 4.2, 4.35, 0, 0.4, '#e8c866', 'k');
      k.wash(0.3, 0.2);
      k.wall(-w / 2, w / 2, 4.2, hs[2] + 0.9, 0, T.stucco, '#efe6d0');
      for (const f of [0, 1]) {
        k.glow = 4 * (R() < 0.6 ? 11 : 0) + 1;
        k.pic(WIN[1 + f], -w * 0.3, w * 0.3, hs[f] + 0.9, hs[f] + 2.9, 0.03, '#ffffff');
        k.glow = 0;
        if (hi) k.box(-w * 0.36, w * 0.36, hs[f] + 0.75, hs[f] + 0.9, 0, 0.16, G, 'k');
      }
      k.box(-w / 2 - 0.03, w / 2 + 0.03, 7.55, 7.75, 0, 0.12, '#ffffff', 'k');
      k.box(-w / 2 - 0.03, w / 2 + 0.03, 11.0, 11.9, 0, 0.18, G, 'k');
      band(S2, i, m, w, 11.08, 11.82, 0.2);
      k.box(-w / 2 - 0.08, w / 2 + 0.08, 11.9, 12.15, 0, 0.5, '#ffffff', 'k');
    });
  if (hi) for (let i = 0; i < n; i += 1) facet(i, (w) => awning(k, () => 0.45, -w / 2, w / 2, 3.12, 1.3, true));
  // conical slate roof with a lookout and a gilded anchor on top
  k.rough = 0.75;
  k.wash(0);
  k.within(0, 0, -r, 0, () => {
    k.lathe(
      0,
      0,
      [
        [r + 0.55, 12.1],
        [r * 0.62, 14.7],
        [2.3, 15.9],
      ],
      hi ? 24 : 12,
      '#66757d',
      T.slate,
    );
    k.rough = 0.88;
    k.wash(0.3);
    k.lathe(
      0,
      0,
      [
        [2.1, 15.5],
        [2.1, 16.4],
      ],
      8,
      G,
    );
    k.glow = 4 * 14;
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      k.within(Math.sin(a) * 1.94, 0, Math.cos(a) * 1.94, a, () => k.pic(WIN[1], -0.8, 0.8, 16.4, 18.1, 0, '#ffffff'));
    }
    k.glow = 0;
    k.lathe(
      0,
      0,
      [
        [2.5, 18.05],
        [2.5, 18.25],
        [1.3, 19.3],
        [0.2, 19.9],
      ],
      8,
      COPPER,
      T.tin,
      Math.PI / 8,
    );
    k.wash(0.6);
    anchor(k, 19.8, 2.9, '#e0b23c');
  });
  // the wings: plain shopfronts and warehouse floors
  for (const s of [-1, 1])
    k.within(s * r * 0.96, 0, -r - 1.2, (s * Math.PI) / 2, () => {
      const L = 15,
        x0 = s > 0 ? 0 : -L,
        x1 = s > 0 ? L : 0;
      k.wash(0.25, 0.1);
      k.wall(x0, x1, -2.5, 12, 0, T.stucco, '#efe6d0', 0.9, 1);
      for (let i = 0; i < 4; i++) {
        const x = x0 + 2 + i * 3.6;
        k.glow = 4 * 13 + 1;
        k.pic(SHOP[(i * 3 + 1) % 6], x - 1.6, x + 1.6, 0.05, 2.9, 0.05, G);
        k.glow = 0;
        for (const f of [0, 1]) {
          k.glow = 4 * (R() < 0.4 ? 11 : 0) + 1;
          k.pic(WIN[f ? 14 : 2], x - 0.6, x + 0.6, hs[f] + 0.9, hs[f] + 2.9, 0.03, '#ffffff');
          k.glow = 0;
        }
      }
      k.box(x0, x1, 3.05, 3.9, 0, 0.16, G, 'k');
      k.pic(S, (x0 + x1) / 2 - 3.3, (x0 + x1) / 2 + 3.3, 3.08, 3.88, 0.18);
      k.wash(0);
      k.box(x0, x1, 11.9, 12.15, 0, 0.5, '#ffffff', 'k');
      k.slab([x0, 12.1, 0.4], [x1, 12.1, 0.4], [x1, 15.4, -5], [x0, 15.4, -5], T.slate, '#66757d');
      k.slab([x1, 12.1, -10.4], [x0, 12.1, -10.4], [x0, 15.4, -5], [x1, 15.4, -5], T.slate, '#66757d');
      k.within(s > 0 ? L : -L, 0, -5, (s * Math.PI) / 2, () => {
        k.wall(-5, 5, -2.5, 12, 0, T.stucco, '#e6dcc4');
        k.quad([-5, 12, 0], [5, 12, 0], [0, 15.4, 0], [0, 15.4, 0], T.stucco, [0, 0, 2, 0, 1, 1, 1, 1], '#e6dcc4');
      });
      if (hi) chimney(k, (x0 + x1) / 2, -5, 14, 17, 0.8, 1.6, '#ffffff', T.brick, 3);
    });
  k.wash(0);
  // the anchor out of the old harbour tug, on a stone by the door
  k.within(0, 0, 2.4, 0.5, () => {
    k.box(-1.1, 1.1, -1.5, 0.5, -0.7, 0.7, STONE, 'b', T.ashlar);
    anchor(k, 0.45, 2.7, '#2b3236');
  });
  lit(k, 0, 2.6, 3.4, 0.5);
}
function anchor(k, y, h, col) {
  k.box(-0.09, 0.09, y + 0.1 * h, y + 0.88 * h, -0.08, 0.08, col, '');
  k.box(-0.27 * h, 0.27 * h, y + 0.72 * h, y + 0.77 * h, -0.06, 0.06, col, '');
  const n = 8,
    P = (i, r) => {
      const a = Math.PI * (1.08 + (0.84 * i) / n);
      return [Math.cos(a) * r, y + h * 0.46 + Math.sin(a) * r * 1.12];
    };
  for (let i = 0; i < n; i++) {
    const [a, b] = P(i, h * 0.4),
      [c, d] = P(i + 1, h * 0.4),
      e = 0.09 * (1.6 - Math.abs(i - 3.5) * 0.16);
    k.bar([a, b, 0], [c, d, 0], e * 2, col);
  }
  for (const s of [-1, 1]) {
    const x = s * h * 0.39,
      yy = y + h * 0.36;
    k.flat(
      [x - 0.16 * h * 0.8, yy - 0.05, 0.05],
      [x + 0.16 * h * 0.8, yy - 0.05, 0.05],
      [x, yy + 0.2 * h, 0.05],
      [x, yy + 0.2 * h, 0.05],
      col,
    );
    k.flat(
      [x + 0.16 * h * 0.8, yy - 0.05, -0.05],
      [x - 0.16 * h * 0.8, yy - 0.05, -0.05],
      [x, yy + 0.2 * h, -0.05],
      [x, yy + 0.2 * h, -0.05],
      col,
    );
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832,
      b = ((i + 1) / 8) * 6.2832,
      r = 0.075 * h;
    k.bar([Math.sin(a) * r, y + 0.94 * h + Math.cos(a) * r, 0], [Math.sin(b) * r, y + 0.94 * h + Math.cos(b) * r, 0], 0.09, col);
  }
}

// ---- Lighthouse and its point -------------------------------------------------------------------------
function lighthouse(k, R, o) {
  const { hi, bulbs, beam } = o,
    n = hi ? 24 : 10;
  // rocks: rough lumps piled round the foot, running out into the water
  k.rough = 0.95;
  const rock = (x, z, r, top) => {
    const y = o.sea - 1.5,
      h = top - y;
    const m = hi ? 9 : 6,
      a0 = R() * 6,
      n0 = R() * 9,
      j = (a, q) => 1 + 0.2 * Math.sin(a * 2.1 + n0 + q) + 0.13 * Math.sin(a * 5 + n0 * 2 + q * 3),
      P = [
        [1.12, -1],
        [1.0, 0.25],
        [0.78, 0.7],
        [0.4, 0.96],
        [0.02, 1],
      ];
    for (let l = 0; l < P.length - 1; l++)
      for (let i = 0; i < m; i++) {
        const p = (q, [f, g]) => {
          const a = a0 + (q / m) * 6.2832;
          return [
            x + Math.sin(a) * r * f * j(q % m, l * 0),
            y + h * g * (0.92 + 0.1 * Math.sin((q % m) * 3 + n0)),
            z + Math.cos(a) * r * f * j(q % m, 0),
          ];
        };
        k.slab(
          p(i, P[l]),
          p(i + 1, P[l]),
          p(i + 1, P[l + 1]),
          p(i, P[l + 1]),
          T.rubble,
          ['#8f8a80', '#9b968b', '#7f7b73'][Math.floor(R() * 3)],
          l ? 0.95 : 0.6,
          1,
        );
      }
  };
  rock(0, 0, 14, 1.9);
  for (const [x, z, r, h] of [
    [-11, 3, 8, 0.6],
    [10, 5, 8.5, 0.9],
    [6, -12, 9, -0.6],
    [-8, -12, 8, -1.2],
    [17, -5, 6.5, -2],
    [-18, -6, 6.5, -2.4],
    [2, -21, 7, -3.2],
    [22, 3, 5, -3],
    [-4, 15, 10, 0.4],
    [-24, 4, 4, -3.4],
  ])
    rock(x, z, r, h);
  k.rough = 0.8;
  // tower: white, tapering in a soft curve, one broad petrol band
  const y = 1.6,
    H = 25,
    rad = (f) => 3.5 - 1.55 * f + 0.55 * (1 - f) ** 3;
  k.lathe(
    0,
    0,
    [
      [5.4, y - 3],
      [5.4, y + 0.9],
      [5.1, y + 1.1],
      [4.2, y + 1.1],
    ],
    n,
    STONE,
    T.ashlar,
  );
  const n0 = k.n,
    st = 10;
  for (let i = 0; i < st; i++) {
    const a = i / st,
      b = (i + 1) / st;
    k.wash(0.75 - a * 0.35, 0.75 - b * 0.35);
    k.lathe(
      0,
      0,
      [
        [rad(a), y + 1 + a * H],
        [rad(b), y + 1 + b * H],
      ],
      n,
      i > 4 && i < 8 ? '#c33a2a' : '#f3f1ea',
      T.stucco,
    );
  }
  const cx = k.ox,
    cz = k.oz;
  k.round(n0, (X, Y, Z) => [X - cx, 0.4, Z - cz]);
  k.wash(0.5);
  const t = y + 1 + H;
  for (const [f, a] of [
    [0.18, 0.35],
    [0.42, 0.1],
    [0.64, 0.35],
    [0.84, 0.1],
  ])
    k.within(Math.sin(a) * (rad(f) + 0.03), y + 1 + f * H, Math.cos(a) * (rad(f) + 0.03), a, () => {
      k.box(-0.62, 0.62, -0.25, 1.75, -0.4, 0.12, '#dcd6c8', 'k');
      k.glow = 4 * 14;
      k.pic(WIN[0], -0.42, 0.42, 0, 1.6, 0.14, '#ffffff');
      k.glow = 0;
    });
  k.within(0, y + 1, rad(0) - 0.25, 0, () => {
    k.box(-1.1, 1.1, 0, 3, -0.6, 0.45, STONE, 'kb', T.ashlar);
    k.pic(DOOR[1], -0.65, 0.65, 0, 2.4, 0.47, PALE);
  });
  // gallery on brackets, lantern room, copper cap
  k.wash(0.4);
  k.lathe(
    0,
    0,
    [
      [1.95, t - 0.5],
      [2.9, t + 0.1],
      [3.05, t + 0.1],
      [3.05, t + 0.35],
      [1.6, t + 0.36],
    ],
    n,
    '#e4e0d4',
  );
  const m = hi ? 24 : 8;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * 6.2832,
      b = ((i + 1) / m) * 6.2832,
      p = (q, r, h) => [Math.sin(q) * r, h, Math.cos(q) * r];
    k.bar(p(a, 2.95, t + 0.35), p(a, 2.95, t + 1.4), 0.06, IRON);
    k.bar(p(a, 2.95, t + 1.4), p(b, 2.95, t + 1.4), 0.08, IRON);
    if (hi) k.bar(p(a, 2.95, t + 0.85), p(b, 2.95, t + 0.85), 0.05, IRON);
  }
  k.wash(0);
  k.lathe(
    0,
    0,
    [
      [1.75, t + 0.35],
      [1.75, t + 1.2],
      [1.65, t + 1.25],
    ],
    12,
    IRON,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832,
      s = Math.sin(a) * 1.68,
      c = Math.cos(a) * 1.68;
    k.bar([s, t + 1.2, c], [s, t + 3.6, c], 0.09, IRON);
  }
  k.rough = 0.5;
  k.lathe(
    0,
    0,
    [
      [2.15, t + 3.5],
      [2.15, t + 3.7],
      [1.75, t + 4.4],
      [0.9, t + 5.1],
      [0.35, t + 5.35],
      [0.42, t + 5.8],
      [0.1, t + 6.1],
    ],
    12,
    COPPER,
    T.tin,
  );
  k.rough = 0.88;
  vane(k, t + 6, 1.8);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832,
      b = ((i + 1) / 12) * 6.2832,
      q = (h, r, u) => [Math.sin(u) * r, t + h, Math.cos(u) * r];
    bulbs.quad(k, [q(1.5, 0.7, a), q(1.5, 0.7, b), q(3.2, 0.7, b), q(3.2, 0.7, a)], '#ffe9b0', 14, 1.3);
  }
  beam(k.ox, k.oy + t + 2.35, k.oz);
  k.light(0, t + 2.3, 0, '#ffe9b0', 30, 0.8);
  // keeper's cottage inside a white garden wall
  k.within(8.5, 0.6, 5.2, -0.5, () => {
    k.box(-4.2, 4.2, -3, 3, -2.6, 2.6, '#f3f1ea', 'bt', T.stucco);
    gable(k, 8.4, 5.2, 3, 2.3, T.slate, '#66757d', T.stucco, '#f3f1ea');
    for (const s of [-1, 1]) chimney(k, s * 3.7, 0, 4, 6.3, 0.7, 0.9, '#f3f1ea', T.stucco, 2);
    k.glow = 4 * 12;
    for (const x of [-2.6, 2.6]) k.pic(WIN[1], x - 0.55, x + 0.55, 0.9, 2.3, 2.64, '#ffffff');
    k.glow = 0;
    k.pic(DOOR[1], -0.55, 0.55, 0.1, 2.3, 2.64, '#ffffff');
  });
  for (let i = 0; i < 12; i++) {
    const a = -0.9 + (i / 12) * 3.1,
      b = -0.9 + ((i + 1) / 12) * 3.1,
      r = 13.2;
    k.bar([Math.sin(a) * r, 1.1, Math.cos(a) * r], [Math.sin(b) * r, 1.1, Math.cos(b) * r], 0.42, '#f3f1ea');
    k.bar([Math.sin(a) * r, 0.4, Math.cos(a) * r], [Math.sin(b) * r, 0.4, Math.cos(b) * r], 1.0, '#e6e2d6');
  }
}

// ---- Fish Market --------------------------------------------------------------------------------------
function market(k, R, o) {
  // a three-aisled iron hall: a high glazed gable in the middle, lower aisles beside it, open arcade below
  const { hi, bulbs } = o,
    W = 24,
    D = 26,
    w = 6.6,
    e = 7.2,
    top = 12.6,
    a0 = 4.6;
  k.within(0, 0, -D / 2, 0, () => {
    k.box(-W / 2 - 0.6, W / 2 + 0.6, -3, 0.3, -D / 2 - 0.6, D / 2 + 1.4, '#a9a498', 'b', T.ashlar);
    k.self(0.5);
    k.flat([-W / 2, 0.32, D / 2], [W / 2, 0.32, D / 2], [W / 2, 0.32, -D / 2], [-W / 2, 0.32, -D / 2], '#8f979a');
    k.wall(-W / 2, W / 2, 0.3, a0, -D / 2 + 1, T.stucco, '#e6ece8');
    k.self(0);
    for (const f of [1, -1])
      k.within(0, 0, (f * D) / 2, f > 0 ? 0 : Math.PI, () => {
        // columns and arched fanlights
        const n = 9;
        for (let i = 0; i <= n; i++) pillarIron(k, -W / 2 + (i * W) / n, 0, 0.3, a0, hi);
        for (let i = 0; i < n; i++) {
          const x = -W / 2 + ((i + 0.5) * W) / n,
            b = W / n / 2;
          for (const s of [-1, 1])
            for (let j = 0; j < 4; j++) {
              const p = (q) => {
                const t = (q / 4) * (Math.PI / 2);
                return [x + s * b * Math.cos(t), a0 - 1.3 + 1.2 * Math.sin(t)];
              };
              const [u, v] = p(j),
                [c, d] = p(j + 1);
              const Q = [
                [u, v, 0.1],
                [c, d, 0.1],
                [c, a0, 0.1],
                [u, a0, 0.1],
              ];
              if (s > 0) k.flat(Q[1], Q[0], Q[3], Q[2], IRON);
              else k.flat(...Q, IRON);
            }
        }
        k.box(-W / 2 - 0.2, W / 2 + 0.2, a0, a0 + 0.35, -0.2, 0.3, IRON, 'k');
        k.wash(0.4);
        k.box(-5, 5, a0 + 0.3, a0 + 1.55, 0.1, 0.35, IRON, 'k');
        k.pic(sign('FISH MARKET'), -4.8, 4.8, a0 + 0.38, a0 + 1.5, 0.38);
        k.wash(0);
        // Recess the lamps under the canopy so they light the stalls
        // without bleaching the ironwork or the road ahead.
        for (const x of [-6, 0, 6]) k.light(x, 3.6, -1.4, '#ffc37c', 8, 0.68);
        // glass gable, a fan of bars
        k.glow = 4 * 15 + 1;
        const L = EXTRA.lattice,
          tile = (x0, x1, ya, yb0, yb1) =>
            k.quad(
              [x0, ya, 0],
              [x1, ya, 0],
              [x1, yb1, 0],
              [x0, yb0, 0],
              L[0],
              [L[1], 0.72, L[3], 0.72, L[3], 0.72 + (yb1 - ya) * 0.035, L[1], 0.72 + (yb0 - ya) * 0.035],
              '#ffffff',
            );
        const h = (x) => (Math.abs(x) <= w ? top - (Math.abs(x) / w) * (top - 8.9) : e - ((Math.abs(x) - w) / (W / 2 - w)) * (e - 5.4));
        for (let i = 0; i < 12; i++) {
          const x0 = -W / 2 + i * 2,
            x1 = x0 + 2,
            m = (x0 + x1) / 2;
          tile(
            x0,
            x1,
            a0 + 0.35,
            Math.abs(x0) > w - 0.01 && Math.abs(m) > w ? h(x0 + (m > 0 ? 0.02 : 0)) : h(x0),
            Math.abs(m) > w && Math.abs(x1) <= w + 0.01 ? h(x1 - 0.02) : h(x1),
          );
        }
        k.glow = 0;
        const rib = (p, q, t) => k.bar([p[0], p[1], 0.12], [q[0], q[1], 0.12], t, IRON);
        for (const s of [-1, 1]) {
          rib([s * (w + 0.3), 8.8], [0, top + 0.1], 0.4);
          rib([s * (W / 2 + 0.3), 5.3], [s * w, e + 0.1], 0.34);
          rib([s * w, a0], [s * w, 9], 0.36);
          for (let i = 1; i < 6; i++) {
            const t = (i / 6) * Math.PI * 0.5;
            if (hi)
              rib(
                [s * Math.cos(t) * 1.6, a0 + 1.7 + Math.sin(t) * 1.6],
                [s * Math.cos(t) * 6, Math.min(h(s * Math.cos(t) * 6), a0 + 1.7 + Math.sin(t) * 7)],
                0.09,
              );
          }
        }
        k.pic(EXTRA.clock, -1.2, 1.2, 7.4, 9.8, 0.2);
      });
    // side walls: brick to sill height, glass above
    for (const s of [-1, 1])
      k.within((s * W) / 2, 0, 0, (s * Math.PI) / 2, () => {
        k.wash(0.3);
        for (let i = 0; i < 9; i++) {
          const x = -D / 2 + (i + 0.5) * (D / 9);
          k.wall(x - D / 18, x + D / 18, -2, 1.3, 0, T.brick, '#ffffff');
          k.glow = 4 * 14 + 1;
          k.pic(EXTRA.lattice, x - D / 18, x + D / 18, 1.3, 5.3, 0, '#ffffff');
          k.glow = 0;
          k.box(x - D / 18 - 0.14, x - D / 18 + 0.14, 0, 5.4, 0, 0.2, IRON, 'kbt');
        }
        k.wash(0);
      });
    // roofs: tin aisles, a glazed clerestory, slates with a long lantern on the nave
    for (const s of [-1, 1]) {
      const Z = D / 2 + 0.5,
        q = (x0, y0, x1, y1, layer, col, gl) => {
          const p = [
            [s * x0, y0, s > 0 ? Z : -Z],
            [s * x0, y0, s > 0 ? -Z : Z],
            [s * x1, y1, s > 0 ? -Z : Z],
            [s * x1, y1, s > 0 ? Z : -Z],
          ];
          k.glow = gl || 0;
          if (gl) {
            const L = EXTRA.lattice;
            for (let i = 0; i < 6; i++) {
              const u = (f) => p[0].map((v, c) => v + (p[1][c] - v) * f),
                v = (f) => p[3].map((z, c) => z + (p[2][c] - z) * f);
              k.quad(u(i / 6), u((i + 1) / 6), v((i + 1) / 6), v(i / 6), L[0], [L[1], 0.75, L[3], 0.75, L[3], 0.95, L[1], 0.95], '#ffffff');
            }
          } else k.slab(...p, layer, col);
          k.glow = 0;
        };
      q(W / 2 + 0.5, 5.15, w, e + 0.1, T.tin, '#7fa396');
      q(w, e, w, 8.9, 0, 0, 4 * 13 + 1);
      q(w + 0.5, 8.65, 1.3, 11.95, T.slate, '#62717a');
      q(1.3, 11.9, 1.3, 13.1, 0, 0, 4 * 13 + 1);
      q(1.7, 12.95, 0, 14.0, T.tin, '#7fa396');
    }
    // stalls under the arcade: striped awnings, crates of ice and fish
    for (let i = 0; i < 6; i++)
      k.within(-9.6 + i * 3.85, 0.3, D / 2 + 1.0, 0, () => {
        const c = ['#dfe9ea', '#8fa9b0', '#c98f7a', '#dfe9ea'][i % 4];
        k.self(0.35);
        k.box(-1.4, 1.4, 0, 0.85, -0.6, 0.5, ['#1d5fa8', '#a5341f', '#2f6a4d'][i % 3], 'b');
        for (let j = 0; j < 4; j++) k.box(-1.3 + j * 0.68, -0.7 + j * 0.68, 0.85, 1.05, -0.5, 0.45, j % 2 ? c : '#eef4f4', 'b');
        k.self(0);
      });
  });
  for (const x of [-7, 0, 7]) {
    bulbs.add(k, x, 3.0, -3, 0.5, 0.5, '#ffd9a0', 7);
    lit(k, x, 1, 3, 0.6);
  }
}
function pillarIron(k, x, z, y0, y1, hi) {
  k.box(x - 0.24, x + 0.24, y0, y0 + 0.5, z - 0.24, z + 0.24, IRON, 'b');
  k.lathe(
    x,
    z,
    [
      [0.17, y0 + 0.5],
      [0.12, y1 - 0.9],
      [0.24, y1 - 0.75],
      [0.14, y1 - 0.6],
      [0.14, y1],
    ],
    hi ? 8 : 5,
    IRON,
  );
}

// ---- the old town gate, over the road ------------------------------------------------------------------
// x across the road, z towards the cars that are coming. a, b: where the piers begin, left and right
function gate(k, R, o) {
  const { a, b, hi, bulbs } = o,
    d = 2.6, // half its depth
    w = (a + b) / 2,
    m = (b - a) / 2, // middle of the opening
    spring = 5.2,
    rise = 2.6,
    top = 11.4,
    n = hi ? 18 : 10,
    col = '#e6d8b8',
    arc = (i) => {
      const t = Math.PI * (1 - i / n);
      return [m + Math.cos(t) * w, spring + Math.sin(t) * rise];
    };
  for (const f of [1, -1])
    k.within(0, 0, 0, f > 0 ? 0 : Math.PI, () => {
      const r = 1 / REP[T.rubble],
        X = (x) => (f > 0 ? x : -x);
      for (let i = 0; i < n; i++) {
        let p = arc(i),
          q = arc(i + 1);
        if (f < 0) [p, q] = [q, p];
        const [u, v] = [X(p[0]), p[1]],
          [c, e] = [X(q[0]), q[1]];
        k.wash(0.45, 0.15);
        k.quad([u, v, d], [c, e, d], [c, top, d], [u, top, d], T.rubble, [u * r, v * r, c * r, e * r, c * r, top * r, u * r, top * r], col);
        // ring of dressed stones
        const g = (x, y, s) => [X(m) + (x - X(m)) * s, spring + (y - spring) * s + (s - 1) * 1.2, d + 0.12];
        k.flat([u, v, d + 0.12], [c, e, d + 0.12], g(c, e, i % 2 ? 1.1 : 1.075), g(u, v, i % 2 ? 1.1 : 1.075), '#d8d1bf', i % 2 ? 1 : 0.9);
      }
      k.wash(0.3);
      k.box(X(m) - 0.5, X(m) + 0.5, spring + rise - 0.05, spring + rise + 1.2, d, d + 0.3, '#e9e1cd', 'k');
      // a panel with the town's arms, slit windows either side
      k.box(X(m) - 1.5, X(m) + 1.5, 9.1, 11, d, d + 0.14, '#d8d1bf', 'k');
      k.pic(EXTRA.anchor, X(m) - 0.75, X(m) + 0.75, 9.25, 10.85, d + 0.16);
      for (const s of [-1, 1]) {
        k.glow = 4 * 12 + 1;
        k.pic(EXTRA.arch, X(m) + s * 4.4 - 0.55, X(m) + s * 4.4 + 0.55, 9, 10.7, d + 0.04);
        k.glow = 0;
      }
      k.box(X(m) - w - 1, X(m) + w + 1, top - 0.35, top, d, d + 0.35, '#d8d1bf', 'k');
      if (hi)
        for (let i = 0; i < 13; i++)
          k.box(
            X(m) - w + 0.2 + i * ((2 * w - 0.4) / 13),
            X(m) - w + 0.7 + i * ((2 * w - 0.4) / 13),
            top - 0.8,
            top - 0.35,
            d,
            d + 0.3,
            '#cfc6b0',
            'kt',
          );
    });
  k.wash(0.25);
  // underside of the vault, and the walk on top
  for (let i = 0; i < n; i++) {
    const p = arc(i),
      q = arc(i + 1);
    k.slab([p[0], p[1], -d], [q[0], q[1], -d], [q[0], q[1], d], [p[0], p[1], d], T.ashlar, '#cfc4a8', 0.62);
  }
  k.wash(0);
  k.slab([m - w, top, d], [m + w, top, d], [m + w, top, -d], [m - w, top, -d], T.rubble, '#b5aa90');
  for (const z of [d + 0.2, -d - 0.2 + 0.5]) {
    const c = Math.floor((2 * w) / 1.7);
    for (let i = 0; i < c; i++) {
      const x = m - w + (i + 0.5) * ((2 * w) / c);
      k.box(x - 0.85, x + 0.85, top, top + 0.7, z - 0.5, z, col, 'b', T.rubble);
      k.box(x - 0.5, x + 0.5, top + 0.7, top + 1.55, z - 0.5, z, col, 'b', T.rubble);
    }
  }
  // two round towers under pointed roofs
  for (const [x, s] of [
    [-a, -1],
    [b, 1],
  ]) {
    const c = x + s * 3.1,
      q = hi ? 18 : 10;
    k.wash(0.5, 0.2);
    k.lathe(
      c,
      0,
      [
        [3.5, -2],
        [3.25, 1.2],
        [3.05, 5],
        [3.0, 13.4],
      ],
      q,
      col,
      T.rubble,
    );
    k.wash(0.15);
    k.lathe(
      c,
      0,
      [
        [3.0, 13],
        [3.5, 13.7],
        [3.5, 14.6],
      ],
      q,
      '#d8d1bf',
      T.rubble,
    );
    k.wash(0);
    k.rough = 0.8;
    k.lathe(
      c,
      0,
      [
        [3.85, 14.4],
        [2.3, 17.4],
        [0.12, 21.6],
      ],
      q,
      s < 0 ? '#b85a38' : '#a9512f',
      T.pantile,
    );
    k.rough = 0.88;
    k.within(c, 0, 0, 0, () => vane(k, 21.4, 2));
    for (const t of [0, Math.PI])
      for (const [h, u] of [
        [3.6, 0.35 * s],
        [8.8, -0.2 * s],
      ])
        k.within(c + Math.sin(t + u) * 3.02, 0, Math.cos(t + u) * 3.02, t + u, () => {
          k.box(-0.55, 0.55, h - 0.2, h + 1.6, -0.2, 0.12, '#d8d1bf', 'k');
          k.glow = 4 * 13;
          k.pic(WIN[0], -0.32, 0.32, h, h + 1.4, 0.14, '#4a3c2c');
          k.glow = 0;
        });
    // a stub of the old wall leading away
    k.wash(0.15);
    k.box(Math.min(c + s * 2.6, c + s * 11), Math.max(c + s * 2.6, c + s * 11), -2, 6.4, -1.1, 1.1, col, 'b', T.rubble);
    for (let i = 0; i < 4; i++) {
      const v = c + s * (3.6 + i * 2.1);
      k.box(v - 0.65, v + 0.65, 6.4, 7.3, 0.6, 1.1, col, 'b', T.rubble);
    }
    k.wash(0);
    for (const z of [d + 0.35, -d - 0.35]) bulbs.add(k, x + s * 0.35, 4.1, z, 0.42, 0.55, '#ffb86a', 9);
    k.light(x + s * 0.3, 4.2, d + 0.6, '#ffb86a', 13, 0.8);
  }
}
function tollhouse(k, R, o) {
  const { hi } = o,
    W = 11,
    D = 8.5,
    col = '#e8dabb';
  k.wash(0.5, 0.3);
  k.within(0, 0, -D / 2, 0, () => {
    k.box(-W / 2, W / 2, -2.5, 3.6, -D / 2, D / 2, col, 'bt', T.rubble);
    // upper floor leans out on beams, black timber and cream plaster
    const X = W / 2 + 0.55,
      Z = D / 2 + 0.6,
      y0 = 3.6,
      y1 = 7;
    k.wash(0.3, 0.2);
    k.box(-X, X, y0, y1, -Z, Z, '#f0e4c6', 't', T.stucco);
    k.wash(0.15);
    sides(k, X * 2, Z * 2, (l) => {
      const n = Math.round(l / 1.5);
      for (let i = 0; i <= n; i++)
        k.box(-l / 2 + (i * (l - 0.24)) / n, -l / 2 + 0.24 + (i * (l - 0.24)) / n, y0, y1, 0, 0.07, '#43332a', 'kbt');
      for (const y of [y0, y0 + 1.25, y1 - 0.22]) k.box(-l / 2, l / 2, y, y + 0.22, 0, 0.08, '#43332a', 'k');
      if (hi)
        for (let i = 0; i < n; i += 2) {
          const a = -l / 2 + 0.24 + (i * (l - 0.24)) / n;
          k.bar([a, y0 + 0.2, 0.03], [a + l / n - 0.24, y0 + 1.25, 0.03], 0.13, '#43332a');
        }
      for (let i = 1; i < n; i += 2) {
        k.glow = 4 * (R() < 0.7 ? 12 : 0) + 1;
        k.pic(WIN[2], -l / 2 + 0.24 + (i * (l - 0.24)) / n, -l / 2 + ((i + 1) * (l - 0.24)) / n, y0 + 1.47, y1 - 0.22, 0.05, '#e8dcc0');
        k.glow = 0;
      }
    });
    k.wash(0);
    k.rough = 0.8;
    gable(k, X * 2, Z * 2, y1, 5.2, T.pantile, '#b85a38', T.stucco, '#f0e4c6', 0.55);
    k.rough = 0.88;
    chimney(k, 3.4, -1.2, 9, 14.2, 1.1, 1.5, '#efe0c0', T.rubble, 3);
  });
  k.glow = 4 * 14 + 1;
  k.pic(DOOR[2], -0.75, 0.75, 0.05, 2.7, 0.04, '#ffffff');
  for (const x of [-3.4, 3.4]) k.pic(SHOP[1], x - 1.5, x + 1.5, 0.3, 2.6, 0.04, '#7b2f22');
  k.glow = 0;
  k.wash(0.45);
  k.box(-4, 4, 2.75, 3.55, 0, 0.75, '#43332a', 'k');
  k.pic(sign('TOLL HOUSE'), -3, 3, 2.78, 3.5, 0.78);
  k.wash(0);
  // the board of charges and the raised barrier pole
  k.box(5.0, 5.15, 0, 4, 1.8, 1.95, '#43332a', 'b');
  k.bar([5.07, 1.2, 1.9], [8.6, 7.2, 1.9], 0.2, '#e9e4d6');
  for (let i = 0; i < 4; i++) k.bar([5.6 + i * 0.75, 2.1 + i * 1.29, 1.9], [5.95 + i * 0.75, 2.7 + i * 1.29, 1.9], 0.22, '#b9281c');
  lit(k, 0, 1.4, 3, 0.5);
}

// ---- the Ropewalk, its water tower, and the foundry chimney --------------------------------------------
// one bay of the hall, five metres of wall; name: letter group for the sign
function ropeBay(k, R, o) {
  const { hi, w, i, n } = o,
    H = 7.2,
    D = 11,
    end = i === 0 || i === n - 1;
  k.wash(0.3, 0.12);
  k.wall(-w / 2, w / 2, -2, H, 0, T.brick, '#ffffff', 0.85, 1);
  k.box(-w / 2 - 0.35, -w / 2 + 0.35, -2, H - 0.2, 0, 0.28, '#f1dfd3', 'kbt', T.brick);
  k.box(-w / 2, w / 2, H - 0.4, H, 0, 0.3, STONE, 'k');
  k.box(-w / 2, w / 2, 0, 0.5, 0, 0.14, '#a9a294', 'k');
  if (i % 7 === 3) {
    k.pic(GATE[0], -1.6, 1.6, 0, 3.5, 0.03, '#2c5f6b');
    k.box(-1.9, 1.9, 3.5, 3.8, 0, 0.2, STONE, 'k');
    k.pic(sign('ROPES & RIGGING'), -1.9, 1.9, 4.2, 4.68, 0.05);
  } else {
    arched(k, 0, 2.7, 1.1, 5.6, '#ffffff', R() < 0.7 ? 13 : 0, 0.02);
    k.box(-1.45, 1.45, 0.92, 1.1, 0, 0.2, STONE, 'k');
  }
  k.wash(0);
  // roof: slates, a glazed monitor along the ridge
  k.rough = 0.78;
  k.slab([-w / 2, H - 0.05, 0.45], [w / 2, H - 0.05, 0.45], [w / 2, 10.1, -4.2], [-w / 2, 10.1, -4.2], T.slate, '#7b868c');
  k.slab(
    [w / 2, H - 0.05, -D - 0.45],
    [-w / 2, H - 0.05, -D - 0.45],
    [-w / 2, 10.1, -D + 4.2],
    [w / 2, 10.1, -D + 4.2],
    T.slate,
    '#7b868c',
  );
  k.rough = 0.88;
  k.glow = 4 * 12 + 1;
  k.pic(WIN[10], -w / 2, 0, 10.05, 11.4, -4.2, '#dfe5e2');
  k.pic(WIN[10], 0, w / 2, 10.05, 11.4, -4.2, '#dfe5e2');
  k.glow = 0;
  k.slab([-w / 2, 11.3, -3.8], [w / 2, 11.3, -3.8], [w / 2, 12.2, -D / 2], [-w / 2, 12.2, -D / 2], T.tin, '#8a5a48');
  k.slab([w / 2, 11.3, -D + 3.8], [-w / 2, 11.3, -D + 3.8], [-w / 2, 12.2, -D / 2], [w / 2, 12.2, -D / 2], T.tin, '#8a5a48');
  if (end) {
    const s = i ? o.dir : -o.dir;
    k.within((s * w) / 2, 0, -D / 2, (s * Math.PI) / 2, () => {
      profile(
        k,
        [
          [-D / 2, H],
          [-D / 2, H + 0.9],
          [-3.4, 10.6],
          [-2.2, 10.6],
          [-2.2, 12.6],
          [0, 13.6],
          [2.2, 12.6],
          [2.2, 10.6],
          [3.4, 10.6],
          [D / 2, H + 0.9],
          [D / 2, H],
        ],
        H,
        -0.4,
        0.05,
        T.brick,
        '#ffffff',
        STONE,
      );
      k.wash(0.3, 0.15);
      k.wall(-D / 2, D / 2, -2, H, 0.05, T.brick, '#ffffff', 0.85, 1);
      k.pic(sign('MARROW ROPE WORKS'), -4.4, 4.4, 7.4, 8.5, 0.12);
      for (const x of [-3.2, 3.2]) arched(k, x, 2.4, 1.1, 5.2, '#ffffff', 12, 0.08);
      k.pic(GATE[0], -1.3, 1.3, 0, 3.4, 0.09, '#2c5f6b');
      k.pic(EXTRA.clock, -1, 1, 9.6, 11.6, 0.12);
      k.wash(0);
    });
  }
}
function waterTower(k, R, o) {
  const { hi } = o,
    n = hi ? 16 : 8;
  k.wash(0.5, 0.3);
  k.lathe(
    0,
    0,
    [
      [4.4, -2],
      [4.2, 0.6],
      [3.7, 1],
      [3.4, 12],
    ],
    8,
    '#ffffff',
    T.brick,
    Math.PI / 8,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    k.within(Math.sin(a) * 3.35, 0, Math.cos(a) * 3.35, a, () => {
      arched(k, 0, 1.5, 6.6, 10, '#ffffff', i % 2 ? 0 : 12, -0.05);
      if (i % 2 === 0) arched(k, 0, 1.4, 1.6, 4.4, '#ffffff', 11, 0.12);
    });
  }
  k.lathe(
    0,
    0,
    [
      [3.4, 11.6],
      [4.6, 13],
      [4.6, 13.4],
      [3.8, 13.4],
    ],
    8,
    STONE,
    T.ashlar,
    Math.PI / 8,
  );
  // riveted iron tank with the name on it
  k.wash(0.45);
  k.lathe(
    0,
    0,
    [
      [4.35, 13.4],
      [4.35, 18.4],
    ],
    n,
    IRON,
    T.stucco,
  );
  for (const y of [13.5, 15, 16.8, 18.2])
    k.lathe(
      0,
      0,
      [
        [4.36, y],
        [4.46, y + 0.02],
        [4.46, y + 0.2],
        [4.36, y + 0.22],
      ],
      n,
      '#2f6472',
    );
  const S = sign('MARROW ROPE WORKS');
  for (let t = 0; t < 2; t++)
    for (let i = 0; i < 8; i++) {
      const a = t * Math.PI - 0.72 + (i + 0.5) * 0.18,
        u = S[3] - S[1];
      k.within(Math.sin(a) * 4.42, 0, Math.cos(a) * 4.42, a, () =>
        k.pic([S[0], S[1] + (u * i) / 8, S[2], S[1] + (u * (i + 1)) / 8, S[4]], -0.4, 0.4, 15.35, 16.6, 0.03),
      );
    }
  k.wash(0);
  k.rough = 0.6;
  k.lathe(
    0,
    0,
    [
      [4.8, 18.3],
      [4.8, 18.5],
      [2.6, 20.1],
      [0.3, 21.2],
    ],
    n,
    '#6d8a80',
    T.tin,
  );
  k.rough = 0.88;
  vane(k, 21, 2);
  if (hi) for (let i = 0; i < 18; i++) k.bar([-0.3, 13.5 + i * 0.3, 4.75], [0.3, 13.5 + i * 0.3, 4.75], 0.05, '#c9cdca');
}
function stack(k, R, o) {
  k.wash(0.3, 0.1);
  k.box(-2, 2, -2, 5, -2, 2, '#e9d6ca', 'b', T.brick);
  k.box(-2.2, 2.2, 5, 5.4, -2.2, 2.2, STONE, '');
  const n = o.hi ? 12 : 8;
  k.lathe(
    0,
    0,
    [
      [1.6, 5.2],
      [1.35, 16],
      [1.15, 26.4],
    ],
    n,
    '#ffffff',
    T.brick,
  );
  k.lathe(
    0,
    0,
    [
      [1.15, 25.4],
      [1.5, 26],
      [1.5, 26.9],
      [1.25, 27.3],
      [1.0, 27.3],
    ],
    n,
    '#e9d6ca',
    T.brick,
  );
  k.lathe(
    0,
    0,
    [
      [1.38, 15],
      [1.44, 15.05],
      [1.44, 15.4],
      [1.36, 15.45],
    ],
    n,
    '#c33a2a',
  );
  k.wash(0);
}

// ---- sail loft ------------------------------------------------------------------------------------------
function sailLoft(k, R, o) {
  const { hi } = o,
    W = 15,
    D = 20,
    H = 9.2;
  k.within(0, 0, -D / 2, 0, () => {
    k.wash(0.35, 0.2);
    k.box(-W / 2, W / 2, -2.5, 0.9, -D / 2, D / 2, '#cfc8b8', 'b', T.rubble);
    k.box(-W / 2, W / 2, 0.9, H, -D / 2, D / 2, '#e9eceb', 'bt', T.boards);
    k.wash(0);
    k.rough = 0.8;
    const h = 5.6;
    for (const s of [-1, 1]) {
      const q = [
        [s * (W / 2 + 0.4), H - 0.3, s * (D / 2 + 0.7)],
        [s * (W / 2 + 0.4), H - 0.3, -s * (D / 2 + 0.7)],
        [0, H + h, -s * (D / 2 + 0.7)],
        [0, H + h, s * (D / 2 + 0.7)],
      ];
      k.slab(...q, T.tin, '#1c6a73');
      if (hi)
        for (let i = 0; i < 3; i++)
          k.slab(
            ...[0.3, 0.3, 0.75, 0.75].map((f, j) => {
              const z = s * (-6 + i * 6 + (j === 1 || j === 2 ? -1.4 : 1.4));
              return [s * (W / 2 + 0.4) * (1 - f), H - 0.3 + (h + 0.3) * f + 0.06, z];
            }),
            T.stucco,
            '#2c3a42',
          );
    }
    k.rough = 0.88;
    for (const f of [1, -1])
      k.within(0, 0, (f * D) / 2, f > 0 ? 0 : Math.PI, () => {
        const r = 1 / REP[T.boards];
        k.wash(0.25, 0.1);
        k.quad(
          [-W / 2, H, 0],
          [W / 2, H, 0],
          [0, H + h, 0],
          [0, H + h, 0],
          T.boards,
          [(-W / 2) * r, H * r, (W / 2) * r, H * r, 0, (H + h) * r, 0, (H + h) * r],
          '#e9eceb',
        );
        k.wash(0);
        for (const s of [-1, 1]) k.bar([s * (W / 2 + 0.4), H - 0.55, 0.6], [0, H + h - 0.2, 0.6], 0.34, '#1c6a73');
      });
    sides(
      k,
      W,
      D,
      (l) => {
        const n = Math.round(l / 2.5);
        for (let i = 0; i < n; i++) {
          k.glow = 4 * (R() < 0.8 ? 13 : 0) + 1;
          k.pic(WIN[10], -l / 2 + ((i + 0.16) * l) / n, -l / 2 + ((i + 0.84) * l) / n, 5.2, 8.3, 0.04, '#1c6a73');
          k.glow = 0;
        }
      },
      [1, 3],
    );
  });
  // the end that faces you: a huge kite of sailcloth painted on the boards, tall doors, a balcony crane
  k.glow = 4 * 13 + 1;
  for (let i = 0; i < 5; i++) k.pic(WIN[10], -6.4 + i * 2.6, -4.1 + i * 2.6, 5.4, 8.4, 0.04, '#1c6a73');
  k.glow = 0;
  k.wash(0.45);
  k.pic(GATE[0], -2.4, 2.4, 0.2, 4.1, 0.04, '#1c6a73');
  k.box(-6.6, 6.6, 4.25, 5.2, 0, 0.14, '#ece7da', 'k');
  k.pic(sign('KITE AERO SAIL LOFT'), -3.7, 3.7, 4.28, 5.17, 0.16);
  const K = (x, y) => [x, 11.6 + y, 0.1];
  k.flat(K(-1.5, 0.3), K(0, -1.9), K(0, 0.3), K(0, 0.3), '#1c6a73');
  k.flat(K(0, -1.9), K(1.5, 0.3), K(0, 0.3), K(0, 0.3), '#e3b51f');
  k.flat(K(-1.5, 0.3), K(0, 0.3), K(0, 1.9), K(0, 1.9), '#e3b51f');
  k.flat(K(0, 0.3), K(1.5, 0.3), K(0, 1.9), K(0, 1.9), '#1c6a73');
  k.wash(0);
  k.box(-0.14, 0.14, 13.6, 13.9, -1, 2.2, '#33302b', 'k');
  // sails hung out to dry
  for (const [x, c, d] of [
    [-10.2, '#c8553a', '#efe9da'],
    [10.6, '#efe9da', '#1c6a73'],
  ]) {
    k.box(x - 0.12, x + 0.12, -1, 11, -3.1, -2.9, '#7a5a3c', 'b');
    for (const [p, q, e] of [
      [0.3, 1, c],
      [-0.3, -1, d],
    ]) {
      const S = [
        [x + p, 1.6, -3],
        [x + p + q * 2.4, 1.9, -2.6],
        [x + p, 10.4, -3],
      ];
      k.flat(S[0], S[1], S[2], S[2], e, 1, 0.9);
      k.flat(S[1], S[0], S[2], S[2], e, 0.85, 0.8);
    }
  }
  lit(k, 0, 2, 3.4, 0.5);
}

// ---- church -----------------------------------------------------------------------------------------------
function church(k, R, o) {
  const { hi } = o,
    col = '#dcd6c6';
  k.wash(0.4, 0.2);
  // nave, z towards the tower's front
  k.within(0, 0, -17, Math.PI / 2, () => {
    k.box(-13, 13, -4, 8, -5.5, 5.5, col, 'bt', T.rubble);
    gable(k, 26, 11, 8, 6.4, T.slate, '#5f6c74', T.rubble, col);
    sides(
      k,
      26,
      11,
      (l) => {
        for (let i = 0; i < 5; i++) {
          const x = -10 + i * 5;
          k.glow = 4 * 13 + 1;
          k.pic(EXTRA.gothic, x - 1.1, x + 1.1, 2.4, 6.9, 0.04);
          k.glow = 0;
          k.box(x + 2.05, x + 2.75, -4, 5.6, 0, 0.9, col, 'kb', T.rubble);
          k.slab([x + 2.05, 5.6, 0.9], [x + 2.75, 5.6, 0.9], [x + 2.75, 6.8, 0], [x + 2.05, 6.8, 0], T.slate, '#7d878c');
        }
      },
      [0, 2],
    );
  });
  // tower with a broach spire
  const w = 7,
    H = 21;
  k.box(-w / 2, w / 2, -4, H, -w / 2, w / 2, col, 'bt', T.rubble);
  sides(k, w, w, (l, i) => {
    for (const s of [-1, 1]) {
      k.box(s * (l / 2 - 0.3) - 0.5, s * (l / 2 - 0.3) + 0.5, -4, 14, 0, 0.8, col, 'kb', T.rubble);
      k.slab(
        [s * (l / 2 - 0.3) - 0.5, 14, 0.8],
        [s * (l / 2 - 0.3) + 0.5, 14, 0.8],
        [s * (l / 2 - 0.3) + 0.5, 15.2, 0],
        [s * (l / 2 - 0.3) - 0.5, 15.2, 0],
        T.stucco,
        STONE,
      );
    }
    k.glow = 4 * 12 + 2;
    k.pic(EXTRA.gothic, -1.3, 1.3, 14.6, 19.6, 0.05);
    if (!i) k.pic(EXTRA.gothic, -1.7, 1.7, 5.4, 11, 0.05);
    k.glow = 4 * 15 + 1;
    k.pic(EXTRA.clock, -1.15, 1.15, 11.7, 14.0, 0.09);
    k.glow = 0;
    if (!i) k.pic(DOOR[1], -1.2, 1.2, 0, 3.6, 0.06, STONE);
  });
  k.box(-w / 2 - 0.3, w / 2 + 0.3, H, H + 0.5, -w / 2 - 0.3, w / 2 + 0.3, STONE, '');
  k.wash(0.2, 0.05);
  k.rough = 0.8;
  const S = 23,
    n = 8;
  k.lathe(
    0,
    0,
    [
      [3.75, H + 0.4],
      [2.6, H + 6],
      [0.08, H + S],
    ],
    n,
    '#6a7f7c',
    T.slate,
    Math.PI / 8,
  );
  for (let i = 0; i < 4; i++) {
    // corner broaches
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    k.within(0, 0, 0, a, () =>
      k.slab([-1.5, H + 0.4, 3.4], [1.5, H + 0.4, 3.4], [0, H + 6.2, 2.35], [0, H + 6.2, 2.35], T.slate, '#5f726f'),
    );
  }
  k.rough = 0.88;
  k.wash(0);
  if (hi)
    for (let i = 0; i < 4; i++)
      k.within(0, 0, 0, (i * Math.PI) / 2, () => {
        k.box(-0.55, 0.55, H + 3, H + 5, 1.8, 3.1, STONE, 'kb');
        k.pic(EXTRA.gothic, -0.42, 0.42, H + 3.1, H + 4.8, 3.12);
      });
  vane(k, H + S - 0.3, 2.6);
}

const lit = (k, x, z, y = 3.2, p = 0.6) => k.light(x, y, z + 1.6, '#ffc98a', 13, p);

// where they stand: [recipe, x, z of the free spot, direction the front looks (degrees), width, depth, porch, open ground kept before it]
// The spots lie behind the outer barrier, straight ahead of the driver 60 m before each corner.
const SPOTS = [
  ['customs', -283, 69, 180, 32, 14, 6, 10],
  ['chandlery', 23, 50, -92, 30, 16, 5, 16],
  ['waterTower', 22, 283, 186, 9.5, 9.5, 0, 9],
  ['sailLoft', 187, 300, 2, 16, 20, 3, 18],
  ['market', -105, -407, 40, 25, 26, 2.5, 22],
  ['tollhouse', -267, -644, 44, 12.5, 9.5, 3, 20],
  ['church', -70, -90, 25, 13, 13, 0, 0],
  ['stack', 60, 312, 0, 5, 5, 0, 0],
];
const CENTRED = ['waterTower', 'church', 'stack'];
// reserves the ground; run before the streets are laid
export function place(ctx, plan) {
  const { t, at, clear, T: land } = ctx,
    list = [];
  for (const [name, x0, z0, deg, w, d, porch, open] of SPOTS) {
    const yaw = (deg * Math.PI) / 180,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    let x = x0,
      z = z0;
    // step back from the road until the whole footprint, porch included, is clear of the barriers
    for (let i = 0; i < 40; i++) {
      let ok = true;
      for (const a of [-0.5, -0.25, 0, 0.25, 0.5])
        for (const b of [-0.5, 0, 0.5 + porch / d]) {
          const px = x + a * w * c + b * d * s,
            pz = z - a * w * s + b * d * c;
          if (!clear(px, pz, 2.6)) ok = false;
        }
      if (ok) break;
      x -= s;
      z -= c;
    }
    plan.add(x, z, yaw, w + 5, d + 5);
    if (open) plan.add(x + s * (d / 2 + open / 2), z + c * (d / 2 + open / 2), yaw, w * 0.95, open + 3);
    if (name === 'church') plan.add(x - s * 17, z - c * 17, yaw, 16, 34);
    const f = CENTRED.includes(name) ? 0 : d / 2,
      X = x + s * f,
      Z = z + c * f;
    list.push({ name, x: X, z: Z, yaw, y: Math.max(land(X, Z), land(x, z)) + 0.05 });
  }
  // the lighthouse stands alone on its rocks
  list.push({ name: 'lighthouse', x: 173, z: 663, yaw: Math.PI + 0.18, y: 2.6 });
  plan.zones.push({ x: 173, z: 660, r: 42 });
  // the gate spans the road, with a tower and a stub of wall on each side
  {
    const i = at(GATE_S),
      a = t.wallL[i] + 1.8,
      b = t.wallR[i] + 1.8;
    for (const l of [a + 6.5, -b - 6.5]) plan.add(t.x[i] + t.tz[i] * l, t.z[i] - t.tx[i] * l, Math.atan2(t.tx[i], t.tz[i]), 15, 9);
    list.push({ name: 'gate', s: GATE_S, a, b });
    (t.over ||= []).push({ s: GATE_S, len: 5.2 });
  }
  // the rope hall runs along the straight
  for (let i = 0; i < ROPE.n; i++) {
    const s = ROPE.s + i * ROPE.w,
      j = at(s),
      f = t.wallL[j] + 6.8,
      l = f + 5.5;
    plan.add(t.x[j] + t.tz[j] * l, t.z[j] - t.tx[j] * l, Math.atan2(t.tx[j], t.tz[j]) - Math.PI / 2, ROPE.w + 0.6, 12);
    list.push({ name: 'ropeBay', s, f, i, n: ROPE.n, w: ROPE.w });
  }
  return list;
}
const GATE_S = 2512,
  ROPE = { s: 537, n: 20, w: 5.2 };

export function draw(ctx, list, kitFor, own, bulbs, sea) {
  const { wpos, yawAt, q } = ctx,
    R = rng(88),
    hi = q.level > 0,
    beams = [];
  let hall = -1e9;
  for (const e of list) if (e.name === 'ropeBay') hall = Math.max(hall, wpos(e.s, e.f).y);
  for (const e of list) {
    const o = { hi, bulbs };
    let k;
    if (e.s !== undefined) {
      k = kitFor(e.s);
      if (e.name === 'gate') {
        const p = wpos(e.s, 0);
        k.frame(p.x, p.y, p.z, yawAt(e.s) + Math.PI);
      } else {
        // one straight wall, whatever the road does
        const c = ROPE.s + ((ROPE.n - 1) / 2) * ROPE.w,
          p = wpos(c, e.f),
          x = (e.i - (e.n - 1) / 2) * e.w,
          a = yawAt(c) - Math.PI / 2;
        k.frame(p.x + Math.cos(a) * x, hall, p.z - Math.sin(a) * x, a);
        o.dir = 1;
      }
      Object.assign(o, e);
    } else {
      // seen from all over the lap, so they get a mesh of their own
      k = own(e.name, e.x, e.z);
      k.frame(e.x, e.y, e.z, e.yaw);
      o.sea = sea - e.y;
      o.beam = (x, y, z) => beams.push(x, y, z);
    }
    k.rough = 0.88;
    k.glow = 0;
    k.wash(0);
    RECIPE[e.name](k, R, o);
    k.wash(0);
    k.glow = 0;
    k.rough = 0.88;
  }
  return beams;
}
const RECIPE = { customs, chandlery, lighthouse, market, gate, tollhouse, ropeBay, waterTower, stack, sailLoft, church };

// two soft beams that turn at night and in rain; each is a ribbon that always shows you its broad side
export function beamMesh(x, y, z) {
  const P = [],
    A = [],
    I = [],
    n = 10;
  for (let b = 0; b < 2; b++)
    for (let i = 0; i <= n; i++)
      for (const s of [-1, 1]) {
        P.push(x, y, z);
        A.push((i / n) ** 1.5, s, b);
        if (i < n && s < 0) {
          const o = P.length / 3 - 1;
          I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('along', new THREE.Float32BufferAttribute(A, 3));
  g.setIndex(I);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNight: U.uNight, uRain: U.uRain, uCam: U.uCam },
    vertexShader: `attribute vec3 along; uniform float uTime; uniform vec3 uCam; varying vec2 vA; varying float vF;
      void main(){ float a=uTime*.55+along.z*3.14159; vec3 d=vec3(sin(a),-.012,cos(a)), v=normalize(uCam-position);
        vec3 s=cross(d,v); s/=max(.08,length(s)); vA=along.xy; vF=1.+5.*pow(max(0.,dot(d,v)),24.);
        gl_Position=projectionMatrix*viewMatrix*vec4(position+d*along.x*230.+s*along.y*(.7+along.x*9.),1.); }`,
    fragmentShader: `uniform float uNight,uRain; varying vec2 vA; varying float vF;
      void main(){ float e=1.-abs(vA.y), k=e*e*pow(1.-vA.x,1.6)*(uNight*.34+uRain*.1)*vF; gl_FragColor=vec4(vec3(1.,.93,.74)*k,1.); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 3;
  o.userData.live = true;
  return o;
}
