// What stands in the streets: lamp posts and trees.
import { rng, T } from './tiles.js';

const IRON = '#27333a';
// swan-neck lamps reach over the barrier, now on one side of the road and now on the other
export function lampPosts(ctx, kitFor, bulbs) {
  const { t, L, q, at, wpos, yawAt } = ctx,
    hi = q.level > 0;
  let n = 0;
  for (let s = 9; s < L - 6; s += 24) {
    let sg = n++ % 2 ? 1 : -1;
    // the quay side of the harbour straight has nothing to hide a post behind, but the light is needed there too
    const i = at(s);
    if (sg === t.pit.side && t.pit.center[i] !== 0) sg = -sg;
    if ((ctx.taken || []).some((p) => p.sg === sg && Math.abs(((((s - p.s) % L) + L * 1.5) % L) - L / 2) < p.half)) sg = -sg;
    const W = sg > 0 ? t.wallL[i] : t.wallR[i],
      p = wpos(s, sg * (W + 1.35));
    if (t.tvSpots.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 5)) continue;
    const k = kitFor(s);
    // z points at the road
    k.frame(p.x, p.y, p.z, yawAt(s) - (sg * Math.PI) / 2);
    k.rough = 0.5;
    const H = 6.4;
    k.box(-0.17, 0.17, -0.3, 0.75, -0.17, 0.17, IRON, 'b');
    k.lathe(
      0,
      0,
      hi
        ? [
            [0.12, 0.75],
            [0.075, 1.3],
            [0.06, H - 0.4],
            [0.1, H - 0.34],
            [0.05, H - 0.2],
            [0.045, H],
          ]
        : [
            [0.09, 0.75],
            [0.05, H],
          ],
      hi ? 7 : 4,
      IRON,
    );
    // the neck: a half circle out towards the road
    const m = hi ? 7 : 2,
      r = 0.75;
    let a = [0, H - 0.05];
    for (let j = 1; j <= m; j++) {
      const f = Math.PI * (1 - (j / m) * 0.92),
        b = [r + Math.cos(f) * r, H - 0.05 + Math.sin(f) * r * 0.8];
      for (const [x, e] of [
        [-0.035, -1],
        [0.035, 1],
      ])
        if (e > 0) k.flat([x, a[1], a[0]], [x, b[1], b[0]], [x, b[1] + 0.07, b[0]], [x, a[1] + 0.07, a[0]], IRON);
        else k.flat([x, b[1], b[0]], [x, a[1], a[0]], [x, a[1] + 0.07, a[0]], [x, b[1] + 0.07, b[0]], IRON);
      k.flat([-0.035, b[1], b[0]], [0.035, b[1], b[0]], [0.035, a[1], a[0]], [-0.035, a[1], a[0]], IRON);
      a = b;
    }
    const y = a[1] - 0.72;
    k.lathe(
      0,
      a[0],
      [
        [0.3, y + 0.5],
        [0.24, y + 0.6],
        [0.05, y + 0.78],
      ],
      hi ? 8 : 4,
      IRON,
      -1,
      Math.PI / 4,
    );
    bulbs.add(k, 0, y, a[0], 0.42, 0.5, '#ffc98a', 10);
    k.light(0, y, a[0], '#ffc98a', 18, 1);
    k.rough = 0.88;
  }
}

// round-crowned and column-shaped trees, in gaps between houses and up the hill
export function trees(ctx, plan, kitFor, farKit) {
  const { t, N, q, T: land, clear, keepOut, isSea, near, blocks } = ctx,
    R = rng(515),
    hi = q.level > 0,
    want = hi ? 620 : 110,
    greens = ['#5f7f3c', '#4f7038', '#6d8a45', '#7b9050', '#46643a'];
  const inStand = (s, sg, e) =>
    (ctx.taken || []).some(
      (p) =>
        p.sg === sg &&
        e < (sg > 0 ? t.wallL : t.wallR)[ctx.at(p.s)] + p.depth + 6 &&
        Math.abs(((((s - p.s) % t.length) + t.length * 1.5) % t.length) - t.length / 2) < p.half + 5,
    );
  let made = 0;
  for (let g = 0; g < want * 9 && made < want; g++) {
    const i = Math.floor(R() * N),
      sg = R() < 0.5 ? 1 : -1,
      e = (sg > 0 ? t.wallL[i] : t.wallR[i]) + 8 + R() * R() * 300,
      x = t.x[i] + t.tz[i] * e * sg,
      z = t.z[i] - t.tx[i] * e * sg,
      [d, k0] = near(x, z);
    if (
      isSea(x, z, d, k0) ||
      plan.hit(x, z, null, 2.3) ||
      inStand(i * t.ds, sg, e) ||
      !clear(x, z, 6) ||
      keepOut(x, z) ||
      (d < 40 && blocks(x, z))
    )
      continue;
    const far = d > 95,
      k = far ? farKit(x, z) : kitFor(k0 * t.ds),
      tall = R() < 0.18,
      h = tall ? 7 + R() * 4 : 4.6 + R() * 3.4,
      r = tall ? 0.95 + R() * 0.4 : h * (0.32 + R() * 0.1),
      c = greens[Math.floor(R() * greens.length)];
    k.frame(x, land(x, z), z, R() * 6);
    k.rough = 0.95;
    if (!far)
      k.lathe(
        0,
        0,
        [
          [0.2, -0.6],
          [0.13, h * 0.4],
        ],
        5,
        '#6b5a48',
      );
    const n0 = k.n,
      y0 = tall ? 0.5 : h * 0.3,
      m = !hi ? 5 : far ? 6 : 9,
      P = !hi
        ? [
            [0.45, 0],
            [1, 0.4],
            [0.02, 1],
          ]
        : tall
          ? [
              [0.3, 0],
              [0.9, 0.18],
              [1, 0.4],
              [0.72, 0.72],
              [0.02, 1],
            ]
          : [
              [0.35, 0],
              [0.92, 0.2],
              [1, 0.45],
              [0.78, 0.74],
              [0.4, 0.94],
              [0.02, 1],
            ];
    // a slightly dented crown, dark underneath and light on top
    for (let j = 0; j < P.length - 1; j++) {
      const s0 = 0.55 + 0.5 * P[j][1],
        s1 = 0.55 + 0.5 * P[j + 1][1];
      for (let a = 0; a < m; a++) {
        const w = (u) => 1 + 0.16 * Math.sin(u * 2.3 + h * 7) + 0.1 * Math.sin(u * 5 + h * 3),
          p = (u, [q, y]) => [
            Math.sin((u / m) * 6.2832) * q * r * w((u % m) + y * 3),
            y0 + y * (h - y0),
            Math.cos((u / m) * 6.2832) * q * r * w((u % m) + y * 3),
          ];
        k.slab(p(a, P[j]), p(a + 1, P[j]), p(a + 1, P[j + 1]), p(a, P[j + 1]), T.rubble, c, s0, s1);
      }
    }
    const cx = k.ox,
      cy = k.oy + y0 + (h - y0) * 0.4,
      cz = k.oz;
    k.round(n0, (X, Y, Z) => [(X - cx) / r, ((Y - cy) / (h - y0)) * 2, (Z - cz) / r]);
    k.rough = 0.88;
    plan.add(x, z, 0, 3, 3);
    made++;
  }
}
