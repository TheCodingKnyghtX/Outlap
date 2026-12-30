// Race weekend in the streets: people behind the barriers, on balconies and at cafe tables, parasols, parked vans,
// strings of pennants across the road and strings of bulbs along the water. Nothing here is taller than a van,
// except what hangs well above the trackside cameras.
import { rng, SIGN } from './tiles.js';

const STRIPE = [
  ['#a5341f', '#efe9da'],
  ['#1d5a6b', '#efe9da'],
  ['#efe9da', '#efe9da'],
  ['#2f6a4d', '#efe9da'],
];

export function parasol(k, x, z, c, hi) {
  const n = hi ? 8 : 4,
    r = 1.35;
  k.box(x - 0.03, x + 0.03, 0, 2.5, z - 0.03, z + 0.03, '#e9e4d6', 'bt');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = ((i + 1) / n) * 6.2832,
      p = (t, q, y) => [x + Math.sin(t) * q, y, z + Math.cos(t) * q],
      m = c[i % 2];
    k.flat(p(a, r, 2.15), p(b, r, 2.15), p(b, 0, 2.62), p(a, 0, 2.62), m);
    if (!hi) continue;
    k.flat(p(b, r, 2.15), p(a, r, 2.15), p(a, 0, 2.62), p(b, 0, 2.62), m, 0.5);
    k.flat(p(a, r, 1.98), p(b, r, 1.98), p(b, r, 2.15), p(a, r, 2.15), m, 0.95);
  }
  // table and two chairs
  k.lathe(
    x,
    z,
    [
      [0.06, 0],
      [0.05, 0.7],
      [0.42, 0.72],
      [0.02, 0.75],
    ],
    hi ? 8 : 4,
    '#dcd8cc',
  );
  if (hi)
    for (const s of [-1, 1]) {
      k.box(x + s * 0.75 - 0.2, x + s * 0.75 + 0.2, 0.42, 0.47, z - 0.2, z + 0.2, '#8a6a46', '');
      k.box(x + s * 0.93 - 0.02, x + s * 0.93 + 0.02, 0, 0.9, z - 0.2, z + 0.2, '#8a6a46', 'b');
    }
}
export function van(k, name, col) {
  // along x, nose at +x
  const L = 2.35,
    w = 0.95;
  k.rough = 0.4;
  k.box(-L, 1.0, 0.42, 2.2, -w, w, col, 'b');
  // sloped bonnet and windscreen
  for (const s of [-1, 1]) {
    const Q = [
      [1.0, 0.42, s * w],
      [L, 0.42, s * w],
      [L, 1.12, s * w],
      [1.0, 1.15, s * w],
    ];
    const W = [
      [1.0, 1.15, s * w],
      [1.95, 1.13, s * w],
      [1.25, 2.12, s * w],
      [1.0, 2.2, s * w],
    ];
    if (s < 0) {
      Q.reverse();
      W.reverse();
    }
    k.flat(...Q, col);
    k.flat(...W, '#22303a');
  }
  k.flat([L, 0.42, w], [L, 0.42, -w], [L, 1.12, -w], [L, 1.12, w], col, 0.95);
  k.flat([L, 1.12, w], [L, 1.12, -w], [1.95, 1.13, -w], [1.95, 1.13, w], col);
  k.flat([1.95, 1.13, w], [1.95, 1.13, -w], [1.25, 2.12, -w], [1.25, 2.12, w], '#22303a');
  k.flat([1.25, 2.12, w], [1.25, 2.12, -w], [1.0, 2.2, -w], [1.0, 2.2, w], col);
  for (const s of [-1, 1]) {
    k.within(0, 0, s * (w + 0.02), s > 0 ? 0 : Math.PI, () => {
      k.pic(SIGN[name], s > 0 ? -2.1 : -0.9, s > 0 ? 0.9 : 2.1, 1.35, 1.75, 0);
      k.box(s > 0 ? -2.2 : -0.95, s > 0 ? 0.95 : 2.2, 1.22, 1.27, 0, 0.02, '#17242b', 'k');
    });
    for (const x of [-1.5, 1.55]) k.within(x, 0.36, s * w, s > 0 ? 0 : Math.PI, () => k.within(0, 0, 0.02, 0, () => wheel(k)));
  }
  k.rough = 0.88;
}
function wheel(k) {
  const n = 10,
    p = (i, r) => [Math.sin((i / n) * 6.2832) * r, Math.cos((i / n) * 6.2832) * r, 0];
  for (let i = 0; i < n; i++) {
    k.flat(p(i + 1, 0.35), p(i, 0.35), p(i, 0.2), p(i + 1, 0.2), '#1b1c1e');
    k.flat(p(i + 1, 0.2), p(i, 0.2), p(i, 0), p(i + 1, 0), '#a9b0b2');
  }
}

export function streetLife(ctx, houses, marks, kitFor) {
  const { t, q, at, wpos, yawAt, people, flags, bulbs, clear, seaR } = ctx,
    R = rng(2024),
    hi = q.level > 0,
    L = t.length,
    eye = (x, z, m) => t.tvSpots.some((c) => Math.hypot(c.x - x, c.z - z) < m),
    stand = (s, sg) => (ctx.taken || []).some((p) => p.sg === sg && Math.abs(((((s - p.s) % L) + L * 1.5) % L) - L / 2) < p.half + 2);
  let vans = 0;
  houses.forEach((h, i) => {
    const k = kitFor(h.s),
      spot = (x, z) => [h.x + x * Math.cos(h.yaw) + z * Math.sin(h.yaw), h.z - x * Math.sin(h.yaw) + z * Math.cos(h.yaw)];
    k.frame(h.x, h.y, h.z, h.yaw);
    // cafe tables under parasols
    if (h.ground === 'cafe') {
      const c = STRIPE[i % 4],
        n = Math.max(1, Math.floor(h.W / 3));
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5) / n - 0.5) * h.W,
          [a, b] = spot(x, 3.1);
        if (eye(a, b, 5) || !clear(a, b, 1.7)) continue;
        parasol(k, x, 3.1, c, hi);
        if (hi && R() < 0.8) people.add(k, x + 0.9, -0.42, 3.2, true, h.g);
        if (hi && R() < 0.6) people.add(k, x - 0.8, -0.42, 2.9, true, h.g);
      }
    } else if ((h.ground === 'gate' || h.ground === 'garage') && R() < 0.5) {
      // a van in front of a workshop, alongside the wall
      const [a, b] = spot(0, 2.2);
      if (!eye(a, b, 7) && clear(a, b, 2.6)) {
        k.within(0, 0.03, 2.2, R() < 0.5 ? 0 : Math.PI, () =>
          van(k, [5, 2, 4, 3, 10, 12, 0][vans % 7], ['#e9e7de', '#2f6577', '#d9a514', '#e9e7de', '#a5341f', '#5a8a6a'][vans % 6]),
        );
        vans++;
      }
    }
    if (!hi) return;
    // on balconies and at open windows
    if (h.upper === 'balcony' && h.floors > 1)
      for (let j = 0; j < 3; j++) if (R() < 0.6) people.add(k, (R() - 0.5) * (h.W - 2.4), h.gh + 0.1, 0.45, R() < 0.5, h.g);
    // on the pavement, close to the barrier; thicker by the landmarks and the shops
    const busy = 0.8 + 1.1 * Math.sin(h.s * 0.021 + h.sg) + (h.ground === 'shop' || h.ground === 'cafe' ? 0.9 : 0);
    for (let j = 0; j < busy * 2.2; j++) {
      const x = (R() - 0.5) * h.W,
        z = 2.4 + R() * 2.6,
        [a, b] = spot(x, z);
      if (!eye(a, b, 5) && clear(a, b, 0.9)) people.add(k, x, 0, z, R() < 0.35, h.g);
    }
  });
  // crowds on the open ground before the landmarks
  if (hi)
    for (const m of marks) {
      const open = { customs: 13, chandlery: 9, market: 10, tollhouse: 9, sailLoft: 9 }[m.name];
      if (!open) continue;
      for (let j = 0; j < 46; j++) {
        const x = (R() - 0.5) * 24,
          z = (m.name === 'customs' ? 5.5 : 2.5) + R() * open,
          a = m.x + x * Math.cos(m.yaw) + z * Math.sin(m.yaw),
          b = m.z - x * Math.sin(m.yaw) + z * Math.cos(m.yaw);
        if (clear(a, b, 0.9) && !eye(a, b, 5)) people.at(a, m.y - 0.05, b, R() < 0.4, m.name);
      }
    }
  // pennants across the road, from house to house, only where both are tall enough
  if (hi) {
    const cols = ['#d9b032', '#efece2', '#b5392c', '#2f5f9e'],
      left = houses.filter((h) => h.sg > 0 && h.H > 7.6),
      right = houses.filter((h) => h.sg < 0 && h.H > 7.6);
    let last = -99;
    for (const a of left) {
      if (a.s - last < 26 || t.k[at(a.s)] > 0.012 || t.k[at(a.s)] < -0.012) continue;
      const b = right.find((r) => Math.abs(r.s - a.s) < 9);
      if (!b) continue;
      flags.bunting([a.x, a.y + 7.5, a.z], [b.x, b.y + 7.5, b.z], cols, 1.0);
      last = a.s;
    }
  }
  // bulbs strung between slim poles along the harbour side
  let was = null;
  for (let s = 1752; s < seaR[1] - 78; s += hi ? 14 : 28) {
    const i = at(s),
      sg = -1,
      W = t.wallR[i];
    if (stand(s, sg)) {
      was = null;
      continue;
    }
    const p = wpos(s, sg * (W + 2.1)),
      k = kitFor(s);
    if (eye(p.x, p.z, 4)) {
      was = null;
      continue;
    }
    k.frame(p.x, p.y, p.z, yawAt(s));
    k.bar([0, 0, 0], [0, 4.6, 0], 0.08, '#27333a');
    if (was && hi) {
      const n = 9,
        P = (f) => [
          was[0] + (p.x - was[0]) * f,
          was[1] + (p.y + 4.5 - was[1]) * f - Math.sin(f * Math.PI) * 0.55,
          was[2] + (p.z - was[2]) * f,
        ];
      for (let j = 0; j < n; j++) {
        const A = P(j / n),
          B = P((j + 1) / n);
        k.frame(0, 0, 0, 0);
        k.bar(A, B, 0.025, '#27333a');
        k.frame(B[0], B[1] - 0.2, B[2], 0);
        if (j < n - 1) bulbs.add(k, 0, 0, 0, 0.13, 0.15, '#ffc070', 6, '#efe6cc');
      }
    }
    was = [p.x, p.y + 4.5, p.z];
  }
}
