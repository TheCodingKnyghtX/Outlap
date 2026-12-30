// The harbour: quay wall and what lies on it, the slipway, the breakwater, and boats that rock at their moorings.
import { THREE } from '../shared.js';
import { rng, T, WIN, DOOR, GATE, SIGN, SIGNS, EXTRA } from './tiles.js';
import { Kit } from './kit.js';

const COPE = '#cfc8b8',
  FACE = '#b9b2a2',
  WET = '#59604f',
  IRON = '#2b3a40',
  sign = (name) => SIGN[SIGNS.findIndex((s) => s[0] === name)];

// ---- boats ------------------------------------------------------------------------------------------
// hull from cross sections: [z, half width at the rail, rail height, half width at the waterline, depth]
function hull(k, S, c) {
  const ring = ([z, b, h, w, d]) => [
    [0, -d, z],
    [w * 0.7, -d * 0.55, z],
    [w, 0.0, z],
    [w + (b - w) * 0.35, h * 0.2, z],
    [b, h * 0.78, z],
    [b, h, z],
  ];
  const cols = [c.bottom, c.bottom, c.boot || c.hull, c.hull, c.rail];
  for (let i = 0; i < S.length - 1; i++) {
    const a = ring(S[i]),
      b = ring(S[i + 1]);
    for (let j = 0; j < 5; j++) {
      // starboard and port
      k.slab(a[j], b[j], b[j + 1], a[j + 1], T.boards, cols[j], j < 2 ? 0.7 : 0.96);
      const m = ([x, y, z]) => [-x, y, z];
      k.slab(m(b[j]), m(a[j]), m(a[j + 1]), m(b[j + 1]), T.boards, cols[j], j < 2 ? 0.7 : 0.96);
    }
    // deck a little below the rail, the inside of the bulwark
    const dy = c.deckDrop ?? 0.5,
      p = ([z, B, h], s) => [s * (B - 0.08), h - dy, z],
      t = ([z, B, h], s) => [s * B, h, z];
    k.slab(p(S[i], 1), p(S[i], -1), p(S[i + 1], -1), p(S[i + 1], 1), T.boards, c.deck || '#a98a62', 0.86);
    k.flat(p(S[i + 1], 1), p(S[i], 1), t(S[i], 1), t(S[i + 1], 1), c.rail, 0.7);
    k.flat(p(S[i], -1), p(S[i + 1], -1), t(S[i + 1], -1), t(S[i], -1), c.rail, 0.7);
  }
  // flat stern
  const r = ring(S[0]);
  for (let j = 0; j < 5; j++)
    k.flat(
      [-r[j][0], r[j][1], r[j][2]],
      [r[j][0], r[j][1], r[j][2]],
      [r[j + 1][0], r[j + 1][1], r[j + 1][2]],
      [-r[j + 1][0], r[j + 1][1], r[j + 1][2]],
      cols[j],
      0.85,
    );
}
const fairing = (L, B, h0, h1, d, n, blunt = 0.55) => {
  // z runs from the stern to the bow; a full stern, a fine bow that rises
  const S = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      q = f < blunt ? 1 - 0.22 * (1 - f / blunt) ** 2 : Math.sqrt(Math.max(0, 1 - ((f - blunt) / (1 - blunt)) ** 2.3)),
      w = f < blunt ? 1 - 0.3 * (1 - f / blunt) ** 2 : Math.max(0, 1 - ((f - blunt) / (0.96 - blunt)) ** 1.8);
    S.push([
      (f - 0.45) * L,
      Math.max(0.03, (q * B) / 2),
      h0 + (h1 - h0) * f ** 2.4 + 0.12 * (1 - f) ** 2,
      Math.max(0.02, (w * B * 0.92) / 2),
      d * (f > 0.9 ? 0.5 : 1),
    ]);
  }
  return S;
};
function house3(k, w, l, y0, y1, z, col, lit) {
  // wheelhouse with windows all round
  k.box(-w, w, y0, y1, z - l, z + l, col, 'b');
  k.glow = lit;
  const h = (y1 - y0) * 0.42,
    a = y1 - h - 0.14;
  k.pic(EXTRA.bridge, -w + 0.05, w - 0.05, a, a + h, z + l + 0.02);
  for (const s of [-1, 1]) k.within(s * (w + 0.02), 0, z, (s * Math.PI) / 2, () => k.pic(EXTRA.bridge, -l + 0.05, l - 0.05, a, a + h, 0));
  k.within(0, 0, z - l - 0.02, Math.PI, () => k.pic(DOOR[3], -0.35, 0.35, y0, y0 + 1.7, 0));
  k.glow = 0;
  k.box(-w - 0.18, w + 0.18, y1, y1 + 0.12, z - l - 0.18, z + l + 0.3, '#e9e6dc', '');
}
function trawler(k, hi) {
  hull(k, fairing(14, 4.6, 1.25, 2.5, 1.0, hi ? 11 : 6), { bottom: '#7a2f26', boot: '#efece2', hull: '#ffffff', rail: '#efece2' });
  house3(k, 1.35, 1.35, 0.8, 3.5, -1.6, '#efece2', 4 * 11);
  k.box(-0.9, 0.9, 3.6, 4.0, -2.6, -1.2, '#c9502f', 'b');
  k.bar([0, 3.6, -2.6], [0, 7.6, -2.6], 0.14, '#d9a441');
  k.bar([0, 0.8, 2.6], [0, 6.4, 2.6], 0.16, '#d9a441');
  k.bar([0, 5.6, 2.6], [0, 3.2, 5.6], 0.1, '#d9a441');
  if (hi) {
    k.bar([0, 6.3, 2.6], [0, 7.4, -2.6], 0.03, IRON);
    k.bar([0, 6.3, 2.6], [0, 2.5, 7.4], 0.03, IRON);
    // gallows and net drum at the stern, fish boxes amidships
    for (const s of [-1, 1]) k.bar([s * 1.5, 0.8, -5.0], [s * 1.2, 3.4, -5.2], 0.14, '#c9502f');
    k.bar([-1.25, 3.4, -5.2], [1.25, 3.4, -5.2], 0.16, '#c9502f');
    k.box(-1.0, 1.0, 0.95, 1.75, -4.9, -4.1, '#3f6a5c', 'b');
    k.box(-0.9, 0.2, 0.85, 1.3, 0.8, 1.7, '#4f86a0', 'b');
    k.box(0.3, 1.1, 0.85, 1.15, 0.9, 1.6, '#d9c39a', 'b');
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        k.box(s * 2.36 - 0.16, s * 2.36 + 0.16, 0.25, 0.85, -3.4 + i * 2.4, -2.9 + i * 2.4, i % 2 ? '#e07a3a' : '#22262a', '');
  }
}
function dinghy(k, hi) {
  hull(k, fairing(4.6, 1.75, 0.5, 0.82, 0.25, hi ? 7 : 4, 0.45), {
    bottom: '#efece2',
    hull: '#ffffff',
    rail: '#7a5a3c',
    deck: '#b5936a',
    deckDrop: 0.36,
  });
  for (const z of [-0.9, 0.4]) k.box(-0.75, 0.75, 0.34, 0.4, z - 0.14, z + 0.14, '#8a6a46', '');
  if (hi) {
    k.box(-0.18, 0.18, 0.3, 1.0, -2.35, -2.0, '#2a3035', '');
    k.bar([0.5, 0.46, -1.2], [0.3, 0.6, 1.4], 0.06, '#c9a873');
  }
}
function yacht(k, hi) {
  hull(k, fairing(9.5, 2.9, 0.85, 1.3, 0.5, hi ? 10 : 5, 0.4), {
    bottom: '#8f3a30',
    boot: '#ffffff',
    hull: '#ffffff',
    rail: '#a5764a',
    deck: '#d9cdb4',
    deckDrop: 0.12,
  });
  k.box(-0.85, 0.85, 0.75, 1.32, -1.2, 1.9, '#f3f1ea', 'b');
  k.glow = 4 * 9;
  for (const s of [-1, 1]) k.within(s * 0.87, 0, 0.35, (s * Math.PI) / 2, () => k.pic(EXTRA.bridge, -1.3, 1.3, 0.95, 1.22, 0));
  k.glow = 0;
  k.bar([0, 0.8, 1.2], [0, 12, 1.2], 0.13, '#dfe3e2');
  k.bar([0, 2.0, 1.1], [0, 2.05, -3.4], 0.26, '#24516a');
  if (hi) {
    k.bar([0, 11.8, 1.2], [0, 1.3, 5.0], 0.03, '#8b9599');
    k.bar([0, 11.8, 1.2], [0, 1.0, -4.1], 0.03, '#8b9599');
    for (const s of [-1, 1]) k.bar([0, 8.6, 1.2], [s * 1.3, 0.95, 0.9], 0.03, '#8b9599');
  }
}
function ferry(k, hi) {
  hull(k, fairing(25, 7.6, 2.1, 3.0, 1.0, hi ? 10 : 6, 0.66), {
    bottom: '#7a2f26',
    boot: '#e9e6dc',
    hull: '#1d4a57',
    rail: '#f2c11d',
    deck: '#8d979b',
    deckDrop: 0.7,
  });
  const lit = 4 * 13;
  k.box(-3.1, 3.1, 1.5, 4.0, -8.6, 5.2, '#f1efe8', 'b');
  k.glow = lit;
  for (const s of [-1, 1])
    k.within(s * 3.12, 0, -1.7, (s * Math.PI) / 2, () => {
      for (let i = 0; i < 4; i++) k.pic(EXTRA.bridge, -6.7 + i * 3.4, -3.5 + i * 3.4, 2.5, 3.5, 0);
    });
  k.pic(EXTRA.bridge, -2.9, 2.9, 2.6, 3.5, 5.22);
  k.glow = 0;
  k.box(-3.5, 3.5, 4.0, 4.16, -9.2, 5.8, '#f1efe8', '');
  // open top deck with benches, rail, wheelhouse and a striped funnel
  for (const s of [-1, 1]) {
    k.bar([s * 3.4, 5.1, -9.1], [s * 3.4, 5.1, 5.7], 0.07, '#f1efe8');
    if (hi) for (let i = 0; i <= 10; i++) k.bar([s * 3.4, 4.1, -9.1 + i * 1.48], [s * 3.4, 5.1, -9.1 + i * 1.48], 0.05, '#f1efe8');
  }
  if (hi) for (let i = 0; i < 5; i++) k.box(-2.4, 2.4, 4.5, 4.62, -8 + i * 1.5, -7.6 + i * 1.5, '#a5764a', 'b');
  k.within(0, 0, 0, 0, () => house3(k, 1.9, 1.2, 4.16, 6.5, 3.6, '#f1efe8', lit));
  k.lathe(
    0,
    0.2,
    [
      [0.75, 4.1],
      [0.68, 7.0],
    ],
    hi ? 12 : 6,
    '#f2c11d',
  );
  k.lathe(
    0,
    0.2,
    [
      [0.69, 6.5],
      [0.7, 7.1],
      [0.55, 7.1],
    ],
    hi ? 12 : 6,
    '#17242b',
  );
  k.bar([0, 6.5, 3.6], [0, 9.4, 3.4], 0.1, '#e9e6dc');
}
function ship(k, hi) {
  // the museum ship: black hull, pale band with ports, three masts with yards and furled sails
  const S = fairing(40, 8.4, 3.6, 5.4, 1.6, hi ? 14 : 8, 0.62);
  hull(k, S, { bottom: '#8f5a3a', boot: '#23282b', hull: '#23282b', rail: '#c9a23a', deckDrop: 1.0 });
  for (let i = 0; i < S.length - 2; i++)
    for (const s of [-1, 1]) {
      const p = ([z, b, h], f) => [s * (b + 0.05), h * f, z],
        Q = [p(S[i], 0.62), p(S[i + 1], 0.62), p(S[i + 1], 0.8), p(S[i], 0.8)];
      if (s < 0) Q.reverse();
      if (s < 0) k.flat(Q[3], Q[2], Q[1], Q[0], '#e9e2cf', 0.1);
      k.flat(...(s < 0 ? [Q[2], Q[3], Q[0], Q[1]] : Q), '#e9e2cf');
      const m = Q[0].map((v, c) => (v + Q[1][c] + Q[2][c] + Q[3][c]) / 4);
      if (hi) k.box(m[0] - 0.08, m[0] + 0.08, m[1] - 0.26, m[1] + 0.26, m[2] - 0.3, m[2] + 0.3, '#23282b', '');
    }
  k.box(-3.0, 3.0, 2.6, 4.9, -17.6, -11.5, '#e9e2cf', 'b');
  k.glow = 4 * 12;
  k.within(0, 0, -17.62, Math.PI, () => k.pic(EXTRA.bridge, -2.8, 2.8, 3.3, 4.6, 0));
  k.glow = 0;
  k.box(-3.2, 3.2, 4.9, 5.05, -17.9, -11.2, '#a5764a', '');
  k.box(-1.6, 1.6, 2.8, 4.1, -4, 0, '#e9e2cf', 'b');
  const mast = (z, h, w) => {
    k.lathe(
      0,
      z,
      [
        [0.32, 2.4],
        [0.22, h * 0.6],
        [0.09, h],
      ],
      hi ? 8 : 5,
      '#b98a52',
    );
    for (const [f, l] of [[0.36, w], [0.58, w * 0.78], [0.77, w * 0.56], ...(hi ? [[0.9, w * 0.38]] : [])]) {
      const y = h * f;
      k.bar([-l, y, z + 0.35], [l, y, z + 0.35], 0.2, '#8a6236');
      // the sail, rolled up along its yard
      for (let i = 0; i < 4; i++) {
        const a = -l * 0.92 + (i * l * 1.84) / 4;
        k.bar([a, y + 0.2, z + 0.42], [a + (l * 1.84) / 4, y + 0.2 + (i % 2 ? 0.05 : -0.03), z + 0.42], 0.42, '#e9dfc6');
      }
    }
    for (const s of [-1, 1])
      for (const d of hi ? [-1.9, -0.6, 0.8] : [0]) k.bar([s * 3.95, 4.0, z + d], [s * 0.2, h * 0.62, z], 0.045, IRON);
    if (hi)
      for (const s of [-1, 1])
        for (let i = 1; i < 7; i++) {
          const f = i / 8,
            q = (d) => [s * (3.95 + (0.2 - 3.95) * f), 4 + (h * 0.62 - 4) * f, z + d * (1 - f)];
          k.bar(q(-1.9), q(0.8), 0.035, IRON);
        }
  };
  mast(-10.5, 21, 5);
  mast(-0.8, 27, 7);
  mast(8.4, 24.5, 6.2);
  k.bar([0, 5.2, 18.5], [0, 8.6, 28.5], 0.36, '#b98a52');
  for (const [y, z, a, b] of [
    [24, 8.4, 8.4, 28],
    [17, 8.4, 7.4, 25],
    [26.5, -0.8, 19, 8.2],
    [20.6, -10.5, 18, -1],
  ])
    k.bar([0, y, z], [0, a, b], 0.05, IRON);
}

// ---- water's edge ------------------------------------------------------------------------------------
export function buildQuay(ctx, kitFor, rockMat, sea) {
  const { t, q, at, root, bulbs, people, flags, seaR } = ctx,
    N = t.N,
    ds = t.ds,
    R = rng(4711),
    hi = q.level > 0,
    lerp = (a, b, f) => a + (b - a) * f;
  // how far out the edge runs: a steady line, wider at the corner where the barrier steps back
  const i0 = at(seaR[0] + 96),
    i1 = at(seaR[1] - 62),
    edge = [];
  for (let i = i0; i <= i1; i += 6) {
    let m = 0;
    for (let k = -30; k <= 30; k += 3) m = Math.max(m, t.wallR[(i + k) % N]);
    edge.push([i, m]);
  }
  const E = edge.map((e, j) => {
    let s = 0,
      c = 0;
    for (let k = -5; k <= 5; k++)
      if (edge[j + k]) {
        s += edge[j + k][1];
        c++;
      }
    return [e[0], s / c + (t.k[e[0]] > 0.008 ? 7.5 : 11.5)];
  });
  for (let r = 0; r < 4; r++) for (let j = 1; j < E.length - 1; j++) E[j][1] = (E[j - 1][1] + 2 * E[j][1] + E[j + 1][1]) / 4;
  const P = (i, lat, h) => [t.x[i] - t.tz[i] * lat, t.y[i] + h, t.z[i] + t.tx[i] * lat],
    edgeAt = (s) => {
      const j = Math.max(0, Math.min(E.length - 1, Math.round((at(s) - i0) / 6)));
      return E[j][1];
    };
  for (let j = 0; j < E.length - 1; j++) {
    const [a, ea] = E[j],
      [b, eb] = E[j + 1],
      k = kitFor(a * ds);
    k.frame(0, 0, 0, 0);
    k.rough = 0.92;
    k.wash(0);
    const wa = t.wallR[a] + 0.36,
      wb = t.wallR[b] + 0.36,
      m = hi ? 2 : 1,
      low = (p) => [p[0], sea - 1.2, p[2]],
      mid = (p) => [p[0], sea + 0.55, p[2]];
    for (let c = 0; c < m; c++)
      k.slab(
        P(a, lerp(wa, ea - 0.7, c / m), 0.03),
        P(a, lerp(wa, ea - 0.7, (c + 1) / m), 0.03),
        P(b, lerp(wb, eb - 0.7, (c + 1) / m), 0.03),
        P(b, lerp(wb, eb - 0.7, c / m), 0.03),
        T.rubble,
        '#a9a498',
        c ? 1 : 0.86,
        c ? 1 : 0.95,
      );
    // coping, and the wall down into the water with a dark tide line
    k.flat(P(a, ea - 0.7, 0.03), P(a, ea - 0.7, 0.2), P(b, eb - 0.7, 0.2), P(b, eb - 0.7, 0.03), COPE, 0.85);
    k.slab(P(a, ea - 0.7, 0.2), P(a, ea, 0.2), P(b, eb, 0.2), P(b, eb - 0.7, 0.2), T.ashlar, COPE);
    k.slab(mid(P(a, ea, 0)), mid(P(b, eb, 0)), P(b, eb, 0.2), P(a, ea, 0.2), T.ashlar, FACE, 0.8, 1);
    k.slab(low(P(a, ea, 0)), low(P(b, eb, 0)), mid(P(b, eb, 0)), mid(P(a, ea, 0)), T.ashlar, WET, 0.7);
    if (!hi) continue;
    // crane rails
    if (a * ds > 1770 && a * ds < 2010)
      for (const o of [1.5, 5.5])
        k.flat(P(a, ea - o - 0.1, 0.05), P(a, ea - o + 0.1, 0.05), P(b, eb - o + 0.1, 0.05), P(b, eb - o - 0.1, 0.05), '#6d767b');
  }
  // z points at the water, x backwards along the road
  const stand = (s, back, fn, dy = 0.03) => {
    const i = at(s),
      p = P(i, edgeAt(s) - back, dy),
      k = kitFor(s);
    k.frame(p[0], p[1], p[2], Math.atan2(-t.tz[i], t.tx[i]));
    fn(k);
  };
  const seaS = (s) => s > seaR[0] + 102 && s < seaR[1] - 66,
    free = (s) => seaS(s) && !(s > 1640 && s < 1745); // the slipway takes that stretch
  for (let s = seaR[0] + 110, n = 0; s < seaR[1] - 70; s += 6, n++) {
    if (!free(s)) continue;
    stand(s, 0, (k) => {
      if (n % 2 === 0)
        k.lathe(
          0,
          -0.42,
          [
            [0.2, 0.15],
            [0.17, 0.5],
            [0.27, 0.56],
            [0.27, 0.72],
            [0.1, 0.78],
          ],
          hi ? 8 : 4,
          IRON,
        );
      if (!hi) return;
      if (n % 2) for (const y of [-0.5, -1.3]) k.box(-0.36, 0.36, y - 0.36, y + 0.36, 0, 0.24, '#1d2022', 'k');
      if (n % 7 === 3) {
        for (const x of [-0.24, 0.24]) k.box(x - 0.04, x + 0.04, sea - k.oy, 0.9, 0.05, 0.12, '#8b9599', 'k');
        for (let y = 0; y < 10; y++) k.box(-0.24, 0.24, -y * 0.42, -y * 0.42 + 0.05, 0.06, 0.1, '#8b9599', 'k');
      }
    });
  }
  // what lies about: boxes, drums, nets on their racks, coils of rope, carts of ice
  const heap = {
    crates(k) {
      const n = 2 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) {
        const h = 0.55 * (1 + Math.floor(R() * 3)),
          x = (i - n / 2) * 1.35,
          a = [T.misc, 0.52, 1 - (h / 0.55) * 0.125, 0.68, 1];
        k.within(x, 0, R() * 0.4, (R() - 0.5) * 0.5, () => {
          for (let f = 0; f < 4; f++)
            k.within(Math.sin((f * Math.PI) / 2) * 0.6, 0, Math.cos((f * Math.PI) / 2) * 0.6, (f * Math.PI) / 2, () =>
              k.pic(a, -0.6, 0.6, 0, h, 0),
            );
          k.flat([-0.6, h, 0.6], [0.6, h, 0.6], [0.6, h, -0.6], [-0.6, h, -0.6], R() < 0.4 ? '#cfdcdc' : '#8a6f4a');
        });
      }
    },
    drums(k) {
      for (let i = 0; i < 5; i++)
        k.lathe(
          (i % 3) * 0.68 - 0.6,
          Math.floor(i / 3) * 0.66,
          [
            [0.29, 0],
            [0.31, 0.3],
            [0.29, 0.32],
            [0.31, 0.62],
            [0.29, 0.88],
            [0.02, 0.88],
          ],
          9,
          ['#0e3b6b', '#0e3b6b', '#b9281c'][i % 3],
        );
    },
    nets(k) {
      // nets hung up to dry: three poles, the net in deep swags between them, corks along the upper edge
      const col = ['#ffffff', '#ffd2a0', '#cfe2ff'][Math.floor(R() * 3)],
        n = 6,
        H = 2.05;
      for (const x of [-2.4, 0, 2.4]) k.box(x - 0.05, x + 0.05, 0, H + 0.16, -0.05, 0.05, '#8a6a46', 'b');
      for (const c of [-1.2, 1.2])
        for (let j = 0; j < n; j++) {
          const at = (u, low) => {
              const w = 1 - Math.abs(2 * u - 1) ** 2.2;
              return [
                c - 1.2 + 2.4 * u,
                low ? 0.5 + 0.75 * (1 - w) - 0.12 * Math.sin(u * 19) : H - 0.42 * w,
                0.14 * Math.sin(u * 15 + (low ? 1 : 0)),
              ];
            },
            [a, b] = [j / n, (j + 1) / n],
            [p, q, r, s] = [at(a, 1), at(b, 1), at(b, 0), at(a, 0)],
            sh = j % 2 ? 0.8 : 1.06;
          k.pleat(EXTRA.net, a, b, p, q, r, s, col, sh * 0.72, sh);
          k.pleat(EXTRA.net, b, a, q, p, s, r, col, sh * 0.72, sh);
          k.box(s[0] - 0.07, s[0] + 0.07, s[1] - 0.07, s[1] + 0.07, s[2] - 0.08, s[2] + 0.08, '#d9843a', '');
        }
    },
    rope(k) {
      for (const [x, r] of [
        [0, 0.55],
        [1.2, 0.42],
      ])
        k.lathe(
          x,
          0,
          [
            [r, 0],
            [r + 0.06, 0.12],
            [r, 0.24],
            [r + 0.04, 0.34],
            [r - 0.16, 0.42],
            [r - 0.2, 0.05],
          ],
          10,
          '#c4a877',
        );
    },
    pots(k) {
      // lobster pots
      for (let i = 0; i < 6; i++) {
        const x = (i % 3) * 0.95 - 0.9 + (i > 2 ? 0.4 : 0),
          y = i > 2 ? 0.45 : 0;
        k.box(x - 0.42, x + 0.42, y, y + 0.42, -0.28, 0.28, ['#5a7a6a', '#7a6a4a', '#4f6f7a'][i % 3], 'b');
      }
    },
    hut(k) {
      k.box(-1.5, 1.5, 0, 2.4, -1.3, 1.3, ['#1c6a73', '#a5341f', '#e9e2cf'][Math.floor(R() * 3)], 'bt', T.boards);
      k.slab([-1.7, 2.3, 1.55], [1.7, 2.3, 1.55], [1.7, 3.3, 0], [-1.7, 3.3, 0], T.slate, '#77838b');
      k.slab([1.7, 2.3, -1.55], [-1.7, 2.3, -1.55], [-1.7, 3.3, 0], [1.7, 3.3, 0], T.slate, '#77838b');
      for (const s of [-1, 1])
        k.within(s * 1.5, 0, 0, (s * Math.PI) / 2, () => k.flat([-1.3, 2.4, 0], [1.3, 2.4, 0], [0, 3.25, 0], [0, 3.25, 0], '#e9e2cf'));
      k.pic(DOOR[1], -0.45, 0.45, 0, 2, -1.32 + 2.64);
      k.within(0, 0, -1.32, Math.PI, () => k.pic(WIN[1], -0.5, 0.5, 0.9, 1.9, 0));
    },
  };
  const kinds = ['crates', 'pots', 'crates', 'nets', 'drums', 'rope', 'crates', 'hut', 'pots', 'nets'];
  let n = 0;
  for (let s = seaR[0] + 118; s < seaR[1] - 74; s += hi ? 7 + R() * 7 : 26) {
    if (!free(s) || (s > 1868 && s < 1896) || (s > 1935 && s < 1962) || Math.abs(s - 2012) < 9) continue;
    const back = 1.6 + R() * 1.6;
    // nothing tall near a trackside camera
    if (t.tvSpots.some((c) => c.sg < 0 && Math.abs(c.s - s) < 7)) continue;
    stand(s, back + 0.8, (k) => heap[kinds[n++ % kinds.length]](k));
  }
  // people watching over the barrier
  if (hi)
    for (let s = seaR[0] + 112; s < seaR[1] - 70; s += 0.8 + R() * 2.4) {
      if (!free(s) || Math.sin(s * 0.045) + Math.sin(s * 0.013) < 0.1 || t.tvSpots.some((c) => c.sg < 0 && Math.abs(c.s - s) < 6)) continue;
      const i = at(s),
        p = P(i, t.wallR[i] + 1.5 + R() * 1.6, 0.02);
      people.at(p[0], p[1], p[2], R() < 0.4, 'quay' + Math.floor(s / 300));
    }
  // rail crane
  stand(1882, 3.5, (k) => {
    const c = '#d9a514';
    for (const x of [-2.3, 2.3]) for (const z of [-2, 2]) k.bar([x, 0, z], [x * 0.75, 6, z * 0.8], 0.36, c);
    for (const z of [-2, 2]) k.box(-2.7, 2.7, 0.1, 0.55, z - 0.3, z + 0.3, IRON, '');
    if (hi) for (const z of [-1.8, 1.8]) k.bar([-2.1, 1, z], [1.7, 5.8, z * 0.8], 0.16, c);
    k.box(-2.0, 2.0, 5.9, 6.3, -1.9, 1.9, IRON, '');
    k.within(0, 6.3, 0, 0.5, () => {
      k.box(-1.3, 1.3, 0, 2.6, -2.6, 1.0, c, 'b', T.tin);
      k.glow = 4 * 10;
      k.pic(EXTRA.bridge, -1.1, 1.1, 1.1, 2.2, 1.02);
      k.glow = 0;
      k.box(-1.5, 1.5, 2.6, 2.75, -2.8, 1.2, IRON, '');
      const tip = [0, 11.5, 11.5];
      for (const x of [-0.8, 0.8]) {
        k.bar([x, 0.4, 1], [x * 0.2, 11.5, 11.5], 0.2, c);
        k.bar([x, 2.7, -2], [x * 0.2, 11.5, 11.5], 0.06, IRON);
      }
      if (hi)
        for (let j = 1; j < 9; j++) {
          const f = j / 9,
            g = (j + 1) / 9,
            a = (u, s) => [0.8 * s * (1 - u * 0.8), 0.4 + 11.1 * u, 1 + 10.5 * u];
          k.bar(a(f, -1), a(g, 1), 0.09, c);
          k.bar(a(f, 1), a(f, -1), 0.09, c);
        }
      k.bar(tip, [0, 1.4, 11.5], 0.05, IRON);
      k.box(-0.5, 0.5, 0.5, 1.4, 11.1, 11.9, '#8a6f4a', '');
    });
  });
  // Halden fuel berth
  stand(1948, 5, (k) => {
    k.box(-4.2, 4.2, 0, 0.22, -1.6, 1.9, '#b9b7ae', 'b');
    k.lathe(
      -2.6,
      -0.2,
      [
        [1.05, 0.2],
        [1.05, 3.5],
        [0.6, 3.95],
        [0.02, 4.05],
      ],
      hi ? 14 : 8,
      '#e9e7de',
    );
    k.lathe(
      -2.6,
      -0.2,
      [
        [1.07, 2.2],
        [1.07, 2.9],
      ],
      hi ? 14 : 8,
      '#0e3b6b',
    );
    for (const x of [0.4, 1.7]) {
      k.box(x - 0.38, x + 0.38, 0.22, 1.9, 0.6, 1.1, '#0e3b6b', 'b');
      k.box(x - 0.3, x + 0.3, 1.2, 1.65, 1.1, 1.13, '#f4f1e6', 'k');
    }
    for (const x of [-0.6, 2.7]) k.bar([x, 0.2, 0.1], [x, 3.3, 0.1], 0.14, '#e9e7de');
    k.box(-1.1, 3.4, 3.2, 3.75, -1, 1.8, '#0e3b6b', '');
    for (const f of [0, 1]) k.within(1.15, 0, 0.4, f * Math.PI, () => k.pic(sign('HALDEN FUEL BERTH'), -2.1, 2.1, 3.22, 3.73, 1.42));
    k.light(1.1, 3, 1, '#eaf2ff', 9, 0.5);
  });
  // two pontoons with a ramp
  const water = [];
  for (const s of [1838, 2168]) {
    const i = at(s),
      e = edgeAt(s),
      k = kitFor(s),
      l = 46;
    const p = P(i, e, 0);
    k.frame(p[0], sea, p[2], Math.atan2(-t.tz[i], t.tx[i]));
    const c = [
      [0.7, p[1] - sea + 0.1, -0.3],
      [-0.7, p[1] - sea + 0.1, -0.3],
      [-0.7, 0.5, 9],
      [0.7, 0.5, 9],
    ];
    k.slab(c[1], c[0], c[3], c[2], T.boards, '#b5936a');
    k.slab(c[2], c[3], c[0], c[1], T.boards, '#b5936a');
    k.box(-1.3, 1.3, 0.1, 0.5, 8.5, 8.5 + l, '#b5936a', 'b', T.boards);
    for (let z = 10; z < l + 8; z += 9)
      for (const x of [-1.5, 1.5])
        k.lathe(
          x,
          z,
          [
            [0.16, -1],
            [0.16, 2.6],
            [0.02, 2.75],
          ],
          hi ? 7 : 4,
          '#6b5a48',
        );
    for (let z = 13, j = 0; z < l + 5; z += 5.4, j++)
      for (const x of [-1, 1])
        if (R() < 0.85)
          water.push([
            k.ox + x * 5.2 * k.c + z * k.s,
            k.oz - x * 5.2 * k.s + z * k.c,
            k.yaw + (x * Math.PI) / 2,
            j % 3 === 1 ? 'dinghy' : 'yacht',
          ]);
    if (hi) bulbs.add(k, 0, 2.4, l + 8, 0.3, 0.35, '#ffd9a0', 6);
    k.bar([0, 0.4, l + 8], [0, 2.4, l + 8], 0.09, IRON);
  }
  slipway(ctx, kitFor(1700), sea, hi);
  mole(ctx, kitFor(1745), sea, hi);

  // ---- the fleet ----
  const line = (s, out, type, turn = 0) => {
    const i = at(s),
      p = P(i, edgeAt(s) + out, 0);
    water.push([p[0], p[2], Math.atan2(t.tx[i], t.tz[i]) + turn, type]);
  };
  for (const [s, k] of [
    [1762, 0],
    [1779, 1],
    [1803, 0],
    [1866, 1],
    [1905, 0],
    [1922, 1],
    [1968, 0],
    [2030, 1],
    [2142, 0],
    [2196, 1],
    [2214, 0],
    [2300, 1],
  ])
    line(s, 2.95, 'trawler', k ? Math.PI : 0);
  line(2090, 5.0, 'ship');
  line(2258, 4.5, 'ferry', Math.PI);
  line(1330, 2.9, 'trawler');
  line(1400, 2.9, 'trawler', Math.PI);
  for (let j = 0; j < 9; j++) line(1230 + j * 44 + R() * 20, 2.0 + (j % 3 ? 0 : 5), 'dinghy', R() * 0.3);
  for (let j = 0; j < (hi ? 16 : 7); j++) line(1790 + R() * 520, 55 + R() * 75, R() < 0.7 ? 'yacht' : 'trawler', 0.7 + R() * 0.5);
  for (let j = 0; j < 5; j++) line(1240 + j * 70 + R() * 30, 50 + R() * 120, 'yacht', R() * 6);
  const make = { trawler, dinghy, yacht, ferry, ship },
    paint = {
      trawler: ['#2f6a86', '#b5452f', '#2f6a4d', '#d9a441', '#24404f', '#8f3a30'],
      dinghy: ['#efece2', '#3d7f92', '#c9553a', '#e0b25a', '#5a8a6a'],
      yacht: ['#ffffff', '#ffffff', '#21455c', '#ffffff', '#e9e2cf'],
      ferry: ['#ffffff'],
      ship: ['#ffffff'],
    };
  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    V = new THREE.Vector3(),
    S1 = new THREE.Vector3(1, 1, 1),
    Y = new THREE.Vector3(0, 1, 0);
  for (const type of Object.keys(make)) {
    const list = water.filter((w) => w[3] === type),
      k = new Kit(600);
    k.rough = 0.6;
    make[type](k, hi);
    const m = k.mesh(rockMat),
      o = new THREE.InstancedMesh(m.geometry, rockMat, list.length);
    list.forEach(([x, z, yaw], j) => {
      M.compose(V.set(x, sea, z), Q.setFromAxisAngle(Y, yaw), S1);
      o.setMatrixAt(j, M);
      o.setColorAt(j, new THREE.Color(paint[type][j % paint[type].length]).convertLinearToSRGB());
    });
    o.computeBoundingSphere();
    o.receiveShadow = true;
    o.userData.live = true;
    root.add(o);
  }
  if (flags && hi) {
    const i = at(2090);
    const p = P(i, edgeAt(2090) + 5, 0),
      a = Math.atan2(t.tx[i], t.tz[i]);
    flags.cloth(p[0] - Math.sin(a) * 0.8, sea + 27, p[2] - Math.cos(a) * 0.8, 3.4, '#1d5fa8', '#f1efe8');
  }
}

// ---- slipway: a stone pier with the boat shed, a tall crane and a hull on her cradle ----------------------
function slipway(ctx, k, sea, hi) {
  const { t, at, bulbs, flags } = ctx,
    i = at(1690);
  // straight ahead of the driver coming down from the Breakwater
  const yaw = ((136 + 180) * Math.PI) / 180;
  k.frame(374, t.y[i] + 0.05, 122, yaw);
  const top = 0.05,
    d = sea - k.oy;
  k.rough = 0.92;
  k.box(-22, 20, d - 1, top, -20, 10, FACE, 'bt', T.ashlar);
  k.slab([-22, top, 10], [20, top, 10], [20, top, -20], [-22, top, -20], T.rubble, '#a9a498');
  for (const [a, b, c, e] of [
    [-22.1, 20.1, 9.4, 10.1],
    [-22.1, 20.1, -20.1, -19.4],
    [-22.1, -21.4, -20, 10],
    [19.4, 20.1, -20, 10],
  ])
    k.box(a, b, top, top + 0.18, c, e, COPE, 'b', T.ashlar);
  // boat shed: tarred boards, open front, a new boat in frame inside
  k.within(-12, 0, -4, 0.12, () => {
    const w = 6.2,
      l = 13,
      h = 6;
    k.wash(0.25);
    for (const s of [-1, 1]) {
      k.within(s * w, 0, -l / 2, (s * Math.PI) / 2, () => {
        k.wall(-l / 2, l / 2, 0, h, 0, T.tarred, '#55504a');
        for (let j = 0; j < 4; j++) {
          k.glow = 4 * 13 + 1;
          k.pic(WIN[10], -5.4 + j * 3, -3.6 + j * 3, 2.6, 4.8, 0.04, '#d7e0dc');
          k.glow = 0;
        }
      });
      const Qs = [
        [s * (w + 0.5), h - 0.3, s > 0 ? 0.6 : -l - 0.6],
        [s * (w + 0.5), h - 0.3, s > 0 ? -l - 0.6 : 0.6],
        [0, h + 3.9, s > 0 ? -l - 0.6 : 0.6],
        [0, h + 3.9, s > 0 ? 0.6 : -l - 0.6],
      ];
      k.slab(...Qs, T.tin, '#8a5a48');
      // inside
      k.self(0.3);
      k.within(s * (w - 0.05), 0, -l / 2, (-s * Math.PI) / 2, () => k.wall(-l / 2, l / 2, 0, h, 0, T.boards, '#a98a62'));
      k.self(0);
    }
    k.self(0.35);
    k.within(0, 0, -l, 0, () => k.wall(-w, w, 0, h + 0.2, 0.05, T.boards, '#a98a62'));
    k.self(0);
    k.within(0, 0, -l, Math.PI, () => k.wall(-w, w, 0, h, 0, T.tarred, '#55504a'));
    const face = (x0, x1, ya, yb0, yb1) => k.flat([x0, ya, 0], [x1, ya, 0], [x1, yb1, 0], [x0, yb0, 0], '#5b554e', 0.9);
    face(-w, -4.4, 0, h, h);
    face(4.4, w, 0, h, h);
    face(-4.4, 4.4, 4.9, h, h);
    k.quad([-w, h, 0], [w, h, 0], [0, h + 3.8, 0], [0, h + 3.8, 0], T.tarred, [0, 0, 5, 0, 2.5, 1.6, 2.5, 1.6], '#55504a');
    k.wash(0.5);
    k.pic(sign('BOATBUILDERS'), -3.6, 3.6, 5.05, 5.95, 0.06);
    k.wash(0);
    for (const s of [-1, 1]) k.bar([s * (w + 0.5), h - 0.5, 0.62], [0, h + 3.7, 0.62], 0.3, '#d7e0dc');
    k.self(0.3);
    for (let j = 0; j < 7; j++) {
      const z = -2 - j * 1.4,
        b = 1.9 * Math.sqrt(Math.max(0.1, 1 - (j / 7) ** 2));
      for (const s of [-1, 1]) {
        k.bar([0, 0.9, z], [s * b * 0.8, 1.4, z], 0.14, '#c9a873');
        k.bar([s * b * 0.8, 1.4, z], [s * b, 3.1, z], 0.14, '#c9a873');
      }
    }
    k.bar([0, 0.85, -1.2], [0, 0.85, -11], 0.26, '#b98a52');
    k.self(0);
    bulbs.add(k, 0, 4.2, -4, 0.45, 0.45, '#ffd9a0', 7);
    k.light(0, 3.6, 1.5, '#ffd9a0', 13, 0.7);
  });
  // the hull waiting for paint, propped on her cradle with her bow towards the road
  k.within(4.5, 2.0, -3.5, -0.35, () => {
    hull(k, fairing(17, 5.2, 1.7, 3.1, 1.6, hi ? 11 : 6), { bottom: '#b5452f', boot: '#b5452f', hull: '#e4dccb', rail: '#24505c' });
    k.box(-1.3, 1.3, 1.2, 3.6, -5, -2, '#e4dccb', 'b');
    k.box(-0.35, 0.35, -2.0, -1.4, -7.4, 6.6, '#7a5a3c', 'b');
    for (const z of [-5.5, -2, 1.5, 4.6])
      for (const s of [-1, 1]) {
        k.bar([s * 3.5, -2, z], [s * 2.35 * (z > 4 ? 0.75 : 1), 0.35, z], 0.2, '#7a5a3c');
        k.box(Math.min(0, s * 3.6), Math.max(0, s * 3.6), -2, -1.72, z - 0.16, z + 0.16, '#7a5a3c', 'b');
      }
  });
  // hammerhead crane, the tallest thing on the water
  k.within(13.5, 0, -9, 0.75, () => {
    const c = '#2f6472',
      h = 24;
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        k.bar([x * 2.6, 0, z * 2.6], [x * 1.3, h, z * 1.3], 0.4, c);
        k.box(x * 2.6 - 0.6, x * 2.6 + 0.6, 0, 0.9, z * 2.6 - 0.6, z * 2.6 + 0.6, '#b9b7ae', 'b');
      }
    const m = hi ? 7 : 3;
    for (let j = 0; j < m; j++) {
      const f = j / m,
        g = (j + 1) / m,
        w = (u) => 2.6 - 1.3 * u;
      for (let e = 0; e < 4; e++)
        k.within(0, 0, 0, (e * Math.PI) / 2, () => {
          k.bar([-w(f), f * h, w(f)], [w(g), g * h, w(g)], 0.16, c);
          if (hi) k.bar([w(f), f * h, w(f)], [-w(g), g * h, w(g)], 0.16, c);
          k.bar([-w(g), g * h, w(g)], [w(g), g * h, w(g)], 0.18, c);
        });
    }
    k.box(-2, 2, h, h + 0.6, -2, 2, '#d9a514', '');
    // the long arm, deeper over the tower
    const A = -11,
      B = 21,
      yt = (z) => h + 3.4 - 1.9 * Math.min(1, Math.abs(z) / 21),
      n = hi ? 16 : 7;
    for (const x of [-1.1, 1.1]) {
      k.bar([x, h + 0.8, A], [x, h + 0.8, B], 0.32, '#d9a514');
      for (let j = 0; j < n; j++) {
        const a = A + ((B - A) * j) / n,
          b = A + ((B - A) * (j + 1)) / n;
        k.bar([x, yt(a), a], [x, yt(b), b], 0.24, '#d9a514');
        k.bar([x, j % 2 ? yt(a) : h + 0.8, a], [x, j % 2 ? h + 0.8 : yt(b), b], 0.15, '#d9a514');
      }
    }
    k.box(-1.7, 1.7, h - 0.2, h + 2.6, A - 0.6, A + 2.8, '#8f8a80', '');
    k.glow = 4 * 12;
    k.box(-1.2, 1.2, h - 1.8, h + 0.4, 2.2, 4.4, '#efece2', '');
    k.pic(EXTRA.bridge, -1.1, 1.1, h - 1.3, h - 0.2, 4.43);
    k.glow = 0;
    k.bar([0, h + 0.7, 15], [0, 9, 15], 0.09, IRON);
    k.box(-0.35, 0.35, 8.1, 9, 14.65, 15.35, '#d9a514', '');
    bulbs.add(k, 0, h + 3.5, 0, 0.45, 0.45, '#ff4a30', 9, '#c93a2a');
    k.light(0, 9, 6, '#eaf2ff', 16, 0.5);
    flags?.pole(k, 0, h + 3.4, -3, 4.5, '#24505c', '#efece2');
  });
  k.frame(0, 0, 0, 0);
}

// ---- the breakwater --------------------------------------------------------------------------------------
function mole(ctx, k, sea, hi) {
  const { bulbs } = ctx,
    A = [404, 92],
    B = [486, -52],
    C = [340, -232],
    n = hi ? 26 : 12,
    p = (f) => {
      const u = 1 - f;
      return [u * u * A[0] + 2 * u * f * B[0] + f * f * C[0], u * u * A[1] + 2 * u * f * B[1] + f * f * C[1]];
    },
    at = (f, o, y) => {
      const [x, z] = p(f),
        [a, b] = p(Math.min(1, f + 0.01)),
        [c, d] = p(Math.max(0, f - 0.01)),
        l = Math.hypot(a - c, b - d);
      return [x + ((b - d) / l) * o, sea + y, z - ((a - c) / l) * o];
    };
  k.frame(0, 0, 0, 0);
  k.rough = 0.92;
  // harbour side is negative o; a high parapet keeps the sea off on the other
  const prof = [
    [-5.4, -1.5, FACE],
    [-4.4, 1.0, WET],
    [-4.2, 3.1, FACE],
    [-3.5, 3.1, COPE],
    [2.0, 3.1, '#a9a498'],
    [2.0, 4.6, FACE],
    [2.9, 4.6, COPE],
    [3.4, 2.4, FACE],
    [7.5, -1.5, '#8a857b'],
  ];
  for (let j = 0; j < n; j++)
    for (let q = 0; q < prof.length - 1; q++) {
      const [o0, y0] = prof[q],
        [o1, y1, c] = prof[q + 1],
        f = j / n,
        g = (j + 1) / n;
      k.slab(at(g, o0, y0), at(f, o0, y0), at(f, o1, y1), at(g, o1, y1), T.ashlar, q === 0 ? WET : c, q === 0 ? 0.8 : 1);
    }
  // round head with a green beacon, lamp standards along the walk
  const [x, , z] = at(1, 0, 0);
  k.frame(x, sea, z, 0);
  k.lathe(
    0,
    0,
    [
      [9, -1.5],
      [7.2, 1.2],
      [7, 3.1],
      [6.2, 3.1],
    ],
    hi ? 16 : 8,
    FACE,
    T.ashlar,
  );
  k.lathe(
    0,
    0,
    [
      [6.2, 3.1],
      [0.1, 3.12],
    ],
    hi ? 16 : 8,
    '#a9a498',
    T.rubble,
  );
  k.wash(0.5, 0.35);
  k.lathe(
    0,
    0,
    [
      [2.0, 3.1],
      [1.7, 4.0],
      [1.25, 4.1],
      [0.95, 9.2],
    ],
    hi ? 14 : 8,
    '#efece2',
  );
  k.lathe(
    0,
    0,
    [
      [1.13, 6],
      [1.0, 8],
    ],
    hi ? 14 : 8,
    '#2f7a55',
  );
  k.wash(0);
  k.lathe(
    0,
    0,
    [
      [1.0, 9.1],
      [1.6, 9.4],
      [1.6, 9.6],
      [0.4, 9.6],
    ],
    hi ? 14 : 8,
    '#efece2',
  );
  k.lathe(
    0,
    0,
    [
      [0.95, 11.0],
      [0.8, 11.3],
      [0.05, 12.2],
    ],
    hi ? 12 : 6,
    '#2f7a55',
  );
  bulbs.add(k, 0, 9.65, 0, 1.3, 1.35, '#4dffa0', 9, '#bfe6cf');
  for (let j = 1; j < 7; j++) {
    const q = at(j / 7, 1.4, 3.1);
    k.frame(q[0], q[1], q[2], 0);
    k.bar([0, 0, 0], [0, 3.6, 0], 0.12, IRON);
    bulbs.add(k, 0, 3.5, 0, 0.36, 0.42, '#ffc98a', 7);
  }
  k.frame(0, 0, 0, 0);
}
