// Where buildings stand. Lines run along both barriers and are walked plot by plot, so houses touch like a real
// street; further lines follow behind them up the hill.
import { rng } from './tiles.js';
import { DISTRICTS, house, bareWall, resetNames, plainHouse, HILL } from './plots.js';

export const districtAt = (s) =>
  s < 165 || s > 2728
    ? 'exchange'
    : s < 522
      ? 'customs'
      : s < 846
        ? 'ropewalk'
        : s < 1175
          ? 'point'
          : s < 1725
            ? 'boatyard'
            : s < 2332
              ? 'quay'
              : s < 2466
                ? 'market'
                : 'tollgate';

// remembers what ground is taken: oriented rectangles in a coarse grid, and round no-build zones
export class Plan {
  constructor() {
    this.grid = new Map();
    this.zones = [];
  }
  key(x, z) {
    return Math.floor(x / 24) * 4096 + Math.floor(z / 24);
  }
  add(x, z, yaw, w, d) {
    const r = { x, z, c: Math.cos(yaw), s: Math.sin(yaw), w: w / 2, d: d / 2 },
      R = Math.hypot(w, d) / 2;
    for (let a = Math.floor((x - R) / 24); a <= Math.floor((x + R) / 24); a++)
      for (let b = Math.floor((z - R) / 24); b <= Math.floor((z + R) / 24); b++) {
        const k = a * 4096 + b;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(r);
      }
    return r;
  }
  hit(x, z, skip, pad = 0) {
    for (const q of this.zones) if (Math.hypot(q.x - x, q.z - z) < q.r) return true;
    const l = this.grid.get(this.key(x, z));
    if (l)
      for (const r of l) {
        if (r === skip) continue;
        const dx = x - r.x,
          dz = z - r.z;
        if (Math.abs(dx * r.c - dz * r.s) < r.w + pad && Math.abs(dx * r.s + dz * r.c) < r.d + pad) return true;
      }
    return false;
  }
}

// points of a line `off(i)` metres to one side of the road, with loops on the inside of corners taken out
function line(t, sg, off, smooth) {
  const N = t.N,
    P = [];
  for (let i = 0; i < N; i += 2) {
    const l = sg * off(i);
    P.push([t.x[i] + t.tz[i] * l, t.z[i] - t.tx[i] * l, i]);
  }
  const n = P.length,
    Q = [];
  for (let i = 0; i < n; i++) {
    let x = 0,
      z = 0,
      m = 0;
    for (let k = -smooth; k <= smooth; k++) {
      const p = P[(i + k + n) % n];
      x += p[0];
      z += p[1];
      m++;
    }
    Q.push([x / m, z / m, P[i][2]]);
  }
  return Q.filter((p, i) => {
    const q = Q[(i + 1) % n],
      j = p[2];
    return (q[0] - p[0]) * t.tx[j] + (q[1] - p[1]) * t.tz[j] > 0.25;
  });
}

export function layStreets(ctx, plan, kitFor, farKit) {
  const { t, N, q, T, near, clear, keepOut, isSea } = ctx,
    R = rng(1871),
    hi = q.level > 0;
  // how far back the street front stands: barrier, pavement, and room for a grandstand where there is one
  const front = [1, -1].map((sg) => {
    const W = sg > 0 ? t.wallL : t.wallR,
      a = new Float32Array(N),
      b = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let m = 0;
      for (let k = -9; k <= 9; k += 3) m = Math.max(m, W[(i + k + N) % N]);
      a[i] = m + 6.6;
      for (const p of ctx.taken || [])
        if (p.sg === sg) {
          const d = Math.abs(((((i * t.ds - p.s) % t.length) + t.length * 1.5) % t.length) - t.length / 2);
          if (d < p.half + 5) a[i] = Math.max(a[i], W[i] + p.depth);
        }
    }
    for (let i = 0; i < N; i++) {
      let m = 0;
      for (let k = -8; k <= 8; k++) m += a[(i + k + N) % N];
      b[i] = m / 17;
    }
    return b;
  });
  const dry = Math.min(...t.y) - 0.6; // nobody builds below the high-water mark
  const ok = (x, z, m) => {
    if (keepOut(x, z) || !clear(x, z, m)) return false;
    const [d, k] = near(x, z);
    return !isSea(x, z, d, k) && (d < 40 || T(x, z) > dry);
  };
  const stats = { near: 0, mid: 0, far: 0, houses: [] };
  const walk = (sg, off, smooth, each) => {
    const P = line(t, sg, off, smooth),
      n = P.length;
    let i = 0,
      f = 0,
      last = null;
    const at = (i, f) => {
      const a = P[i % n],
        b = P[(i + 1) % n];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2]];
    };
    // the point a straight distance w further along the line
    const step = (A, i, f, w) => {
      for (let g = 0; g < 60 && i < n; g++) {
        const b = P[(i + 1) % n],
          d = Math.hypot(b[0] - A[0], b[1] - A[1]);
        if (d >= w) {
          const a = at(i, f),
            d0 = Math.hypot(a[0] - A[0], a[1] - A[1]),
            u = f + ((1 - f) * (w - d0)) / Math.max(0.01, d - d0);
          return [i, Math.min(0.999, Math.max(0, u))];
        }
        i++;
        f = 0;
      }
      return [i, 0];
    };
    while (i < n) {
      const A = at(i, f),
        r = each(
          A,
          (w) => {
            const [j, g] = step(A, i, f, w);
            return j < n ? [at(j, g), j, g] : null;
          },
          last,
        );
      last = r && r.rect;
      if (r) {
        [i, f] = r.to;
        if (r.gap) {
          [i, f] = step(at(i, f), i, f, r.gap);
          last = null;
        }
      } else [i, f] = step(A, i, f, 1.6);
    }
  };
  // a plot between two points on a line, facing the road
  const plot = (sg, A, B, D) => {
    const mx = (A[0] + B[0]) / 2,
      mz = (A[1] + B[1]) / 2,
      W = Math.hypot(B[0] - A[0], B[1] - A[1]);
    // forward along the road is A to B; the road lies to its right on the left-hand side and to its left on the other
    const fx = (B[0] - A[0]) / W,
      fz = (B[1] - A[1]) / W,
      nx = -fz * sg,
      nz = fx * sg,
      yaw = Math.atan2(nx, nz);
    return {
      mx,
      mz,
      W,
      nx,
      nz,
      yaw,
      cx: mx - (nx * D) / 2,
      cz: mz - (nz * D) / 2,
      D,
    };
  };
  const fits = (p, m, last, pad = 0) => {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    for (const [a, b] of [
      [0, 0],
      [0.46, 0.5],
      [-0.46, 0.5],
      [0.42, -0.45],
      [-0.42, -0.45],
      [0, -0.45],
      [0.44, 0],
      [-0.44, 0],
    ]) {
      const x = p.cx + a * p.W * c + b * p.D * s,
        z = p.cz - a * p.W * s + b * p.D * c;
      if (plan.hit(x, z, last, pad) || !ok(x, z, m)) return false;
    }
    return true;
  };
  // first row, both sides
  let advert = 0;
  const pending = [];
  for (const sg of [1, -1]) {
    let lastCol = null,
      run = 0;
    walk(
      sg,
      (i) => front[sg > 0 ? 0 : 1][i],
      2,
      (A, reach, last) => {
        const st = DISTRICTS[districtAt(A[2] * t.ds)],
          w = st.width[0] + R() * (st.width[1] - st.width[0]),
          E = reach(w);
        if (!E) return null;
        for (const D of [11 + R() * 3, 8, 6]) {
          const p = plot(sg, A, E[0], D);
          if (p.W < w * 0.8) return null;
          if (!fits(p, 4.4, last)) continue;
          const rect = plan.add(p.cx, p.cz, p.yaw, p.W, p.D),
            gap = R() < st.gap ? 2.2 + R() * 3.2 : 0;
          run++;
          const o = {
            seed: 1 + ((pending.length * 1103515 + 7919) % 2147483000),
            level: q.level,
            first: !last,
            sg,
            p,
            st,
            s: A[2] * t.ds,
            last: lastCol,
            endAfter: !!gap,
          };
          if (pending.length) pending[pending.length - 1].followed = !!last;
          pending.push(o);
          lastCol = null;
          return { rect, to: [E[1], E[2]], gap };
        }
        if (pending.length) pending[pending.length - 1].followed = false;
        return null;
      },
    );
    if (pending.length) pending[pending.length - 1].followed = false;
  }
  let last = {},
    was = null, // the house before this one, to dress the wall that rises above its neighbour
    bare = 0;
  resetNames(false);
  for (const o of pending) {
    // every house has its own dice, so all quality levels show the same street
    const R = rng(o.seed);
    if (was && was.sg !== o.sg) resetNames(true);
    const { p, st, s, sg } = o,
      k = kitFor(s);
    let y = T(p.mx, p.mz);
    y = Math.min(y, T(p.mx + p.nx, p.mz + p.nz)) + 0.02;
    k.frame(p.mx, y, p.mz, p.yaw);
    // walking forward goes from the plot's left to its right on one side of the road, right to left on the other
    const start = o.first,
      end = !o.followed;
    const openL = sg > 0 ? end : start,
      openR = sg > 0 ? start : end;
    last = house(k, R, p.W, p.D, st, {
      level: q.level,
      openL,
      openR,
      last: last.col,
      lastFloors: last.floors,
      advert: (openL || openR) && R() < 0.4 ? advert++ : undefined,
    });
    stats.near++;
    stats.houses.push({
      s,
      sg,
      x: p.mx,
      y,
      z: p.mz,
      yaw: p.yaw,
      W: p.W,
      H: last.H,
      floors: last.floors,
      ground: last.ground,
      upper: last.upper,
      gh: last.gh,
      g: 'street' + Math.floor(s / 260),
    });
    const me = { ...last, sg, y, k, f: [p.mx, y, p.mz, p.yaw], W: p.W };
    if (hi && was && was.sg === sg && !o.first) {
      const d = me.y - was.y;
      k.frame(...me.f);
      if (bareWall(k, R, me, sg, me.W, was.shoulder - d, bare)) bare++;
      was.k.frame(...was.f);
      if (bareWall(was.k, R, was, -sg, was.W, me.shoulder + d, bare)) bare++;
    }
    was = me;
  }
  // rows behind, up the hill
  const rows = hi ? [19, 36, 54, 73, 93, 115, 140, 168, 200, 236, 276, 322] : [19, 42, 74, 118, 176, 250];
  rows.forEach((b, ri) => {
    const far = b > 70;
    for (const sg of [1, -1])
      walk(
        sg,
        (i) => front[sg > 0 ? 0 : 1][i] + b,
        Math.min(26, 3 + Math.round(b / 7)),
        (A, reach, last) => {
          const w = 7.5 + R() * 5,
            E = reach(w);
          if (!E) return null;
          const p = plot(sg, A, E[0], 7.5 + R() * 3.5);
          if (p.W < w * 0.75) return null;
          const keep = R() < (far ? (hi ? 0.62 : 0.34) - ri * 0.02 : 0.93);
          if (!keep) return { rect: null, to: [E[1], E[2]], gap: 1 };
          if (!fits(p, 9, last, 1)) return null;
          const y = Math.min(T(p.mx, p.mz), T(p.cx, p.cz) + 1.2),
            k = far ? farKit(p.cx, p.cz) : kitFor(A[2] * t.ds);
          const rect = plan.add(p.cx, p.cz, p.yaw, p.W, p.D);
          k.frame(p.mx, y, p.mz, p.yaw + (far ? (R() - 0.5) * 0.25 : 0));
          plainHouse(k, R, p.W, p.D, far ? 1 + Math.floor(R() * 2.6) : 2 + Math.floor(R() * 2), { far: far || !hi, low: !hi });
          stats[far ? 'far' : 'mid']++;
          return {
            rect,
            to: [E[1], E[2]],
            gap: R() < (far ? 0.75 : 0.22) ? 1.5 + R() * (far ? 9 : 4) : 0,
          };
        },
      );
  });
  return stats;
}
export { HILL };
