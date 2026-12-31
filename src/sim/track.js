// Circuit geometry. Everything that the physics, the renderer and the driver
// aids need to know about the ground is expressed in track space:
//   s   = distance along the centreline (m)
//   lat = signed distance from the centreline, positive to the left (m)
export const SURF = { ASPHALT: 0, KERB: 1, RUNOFF: 2, GRASS: 3, GRAVEL: 4, PIT: 5 };
// grip multiplier (dry), grip multiplier (soaked), rolling drag, roughness amplitude (m), dust colour id
export const SURF_PROPS = [
  { name: 'asphalt', mu: 1.0, muWet: 1.0, drag: 0, rough: 1.0, dirt: 0 },
  { name: 'kerb', mu: 0.94, muWet: 0.72, drag: 0, rough: 1.0, dirt: 0 },
  { name: 'runoff', mu: 0.95, muWet: 0.93, drag: 0, rough: 1.5, dirt: 0 },
  { name: 'grass', mu: 0.42, muWet: 0.5, drag: 0.045, rough: 9, dirt: 1 },
  { name: 'gravel', mu: 0.5, muWet: 0.75, drag: 0.3, rough: 13, dirt: 2 },
  { name: 'pit lane', mu: 0.96, muWet: 0.95, drag: 0, rough: 0.8, dirt: 0 },
];
export const WALL = { ARMCO: 0, TYRE: 1, CONCRETE: 2 };

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const mod = (a, n) => ((a % n) + n) % n;

function gaussPeriodic(arr, sigma) {
  const n = arr.length,
    r = Math.ceil(sigma * 3),
    out = new Float64Array(n),
    w = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) {
    const g = Math.exp(-0.5 * (i / sigma) ** 2);
    w.push(g);
    sum += g;
  }
  for (let i = 0; i < n; i++) {
    let a = 0;
    if (i >= r && i + r < n) for (let j = -r; j <= r; j++) a += arr[i + j] * w[j + r];
    else for (let j = -r; j <= r; j++) a += arr[mod(i + j, n)] * w[j + r];
    out[i] = a / sum;
  }
  return out;
}
function lowerEnvelope(arr, slope) {
  const n = arr.length;
  for (let p = 0; p < 2; p++) {
    for (let i = 0; i < 2 * n; i++) {
      const a = i % n,
        b = (i + 1) % n;
      if (arr[b] > arr[a] + slope) arr[b] = arr[a] + slope;
    }
    for (let i = 2 * n; i > 0; i--) {
      const a = i % n,
        b = (i - 1 + n) % n;
      if (arr[b] > arr[a] + slope) arr[b] = arr[a] + slope;
    }
  }
}

// One shared copy of each circuit for the menu, the game and the scenery: treat it as read-only.
const built = new Map();
export function circuit(def) {
  let t = built.get(def);
  if (!t) built.set(def, (t = buildTrack(def)));
  return t;
}

export function buildTrack(def) {
  const segs = def.segments.map((s) => ({ ...s }));
  const dirSign = def.clockwise ? -1 : 1;
  // the last corner closes the total heading to exactly one turn
  let sumA = 0,
    last = null;
  for (const s of segs)
    if (s.t === 'C') {
      if (s.auto) last = s;
      else sumA += s.a;
    }
  if (last) last.a = dirSign * 360 - sumA;
  // integrate the plan view; the two "free" straights absorb the closure error
  const trace = (record) => {
    const step = 0.25;
    let psi = 0,
      x = 0,
      z = 0,
      s = 0;
    const out = [],
      frees = [],
      info = [];
    for (const g of segs) {
      const s0 = s;
      if (g.t === 'S') {
        if (g.free) frees.push({ g, dx: Math.sin(psi), dz: Math.cos(psi) });
        const n = Math.max(1, Math.round(g.len / step)),
          h = g.len / n;
        for (let i = 0; i < n; i++) {
          if (record) out.push([x, z, psi, 0]);
          x += Math.sin(psi) * h;
          z += Math.cos(psi) * h;
          s += h;
          if (record) out[out.length - 1].push(h);
        }
      } else {
        const a = (Math.abs(g.a) * Math.PI) / 180,
          sg = Math.sign(g.a),
          k = 1 / g.r;
        let e = g.ease ?? Math.min(45, g.r * 0.6);
        if (a / k < e) e = (a / k) * 0.98;
        const arc = a / k - e,
          len = arc + 2 * e,
          n = Math.round(len / step),
          h = len / n;
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) * h;
          const kk = u < e ? smooth(u / e) : u > len - e ? smooth((len - u) / e) : 1;
          const kv = kk * k * sg;
          if (record) out.push([x, z, psi, kv, h]);
          psi += kv * h * 0.5;
          x += Math.sin(psi) * h;
          z += Math.cos(psi) * h;
          psi += kv * h * 0.5;
          s += h;
        }
      }
      info.push({ g, s0, s1: s });
    }
    return { x, z, psi, s, out, frees, info };
  };
  for (let it = 0; it < 6; it++) {
    const r = trace(false),
      [a, b] = r.frees,
      det = a.dx * b.dz - b.dx * a.dz;
    a.g.len += (-r.x * b.dz + b.dx * r.z) / det;
    b.g.len += (-a.dx * r.z + a.dz * r.x) / det;
  }
  const T = trace(true),
    L = T.s;
  const N = Math.round(L),
    ds = L / N;
  const t = {
    name: def.name,
    def,
    N,
    ds,
    length: L,
    x: new Float64Array(N),
    y: new Float64Array(N),
    z: new Float64Array(N),
    tx: new Float64Array(N),
    tz: new Float64Array(N),
    k: new Float64Array(N),
    hwL: new Float64Array(N),
    hwR: new Float64Array(N),
    bank: new Float64Array(N),
    kerbL: new Float64Array(N),
    kerbR: new Float64Array(N),
    wallL: new Float64Array(N),
    wallR: new Float64Array(N),
    wtL: new Uint8Array(N),
    wtR: new Uint8Array(N),
    grL: new Float64Array(N),
    grR: new Float64Array(N), // gravel start offset from edge, 0 = none
    roL: new Float64Array(N),
    roR: new Float64Array(N), // asphalt runoff width past the kerb
    slopeY: new Float64Array(N),
    corners: [],
    islands: [],
  };
  const off = T.info[0].s1 - def.line; // start/finish line sits def.line metres before turn 1
  {
    // resample
    let j = 0,
      acc = 0;
    const o = T.out;
    const raw = new Float64Array(N * 4),
      start = mod(off, L);
    for (let i = 0; i < N; i++) {
      const target = i * ds;
      while (acc + o[j][4] < target && j < o.length - 1) {
        acc += o[j][4];
        j++;
      }
      const f = target - acc,
        q = o[j];
      raw[i * 4] = q[0] + Math.sin(q[2]) * f;
      raw[i * 4 + 1] = q[1] + Math.cos(q[2]) * f;
      raw[i * 4 + 2] = q[2] + q[3] * f;
      raw[i * 4 + 3] = q[3];
    }
    const sh = Math.round(start / ds);
    t.shift = sh * ds;
    for (let i = 0; i < N; i++) {
      const m = mod(i + sh, N);
      t.x[i] = raw[m * 4];
      t.z[i] = raw[m * 4 + 1];
      t.tx[i] = Math.sin(raw[m * 4 + 2]);
      t.tz[i] = Math.cos(raw[m * 4 + 2]);
      t.k[i] = raw[m * 4 + 3];
    }
    let cx = 0,
      cz = 0;
    for (let i = 0; i < N; i++) {
      cx += t.x[i];
      cz += t.z[i];
    }
    cx /= N;
    cz /= N;
    for (let i = 0; i < N; i++) {
      t.x[i] -= cx;
      t.z[i] -= cz;
    }
  }
  const toS = (raw) => mod(raw - t.shift, L);
  t.k = gaussPeriodic(t.k, 3);
  // elevation: points given as [segment index, fraction, height]
  {
    const pts = def.elev
      .map(([seg, f, h]) => {
        const q = T.info[seg];
        return [toS(q.s0 + (q.s1 - q.s0) * f), h];
      })
      .sort((a, b) => a[0] - b[0]);
    const n = pts.length,
      y = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const s = i * ds;
      let j = n - 1;
      for (let q = 0; q < n; q++) if (pts[q][0] <= s) j = q;
      if (s < pts[0][0]) j = n - 1;
      const a = pts[j],
        b = pts[(j + 1) % n],
        span = mod(b[0] - a[0], L) || L,
        u = mod(s - a[0], L) / span;
      y[i] = a[1] + (b[1] - a[1]) * smooth(u);
    }
    t.y = gaussPeriodic(gaussPeriodic(y, def.elevSmooth ?? 28), 14);
    for (let i = 0; i < N; i++) t.slopeY[i] = (t.y[(i + 1) % N] - t.y[(i - 1 + N) % N]) / (2 * ds);
  }
  // widths, corners, kerbs, runoff
  const W = def.width / 2,
    street = !!def.street;
  t.hwL.fill(W);
  t.hwR.fill(W);
  const baseWall = street ? 1.6 : 9.5;
  for (let i = 0; i < N; i++) {
    t.wallL[i] = W + baseWall;
    t.wallR[i] = W + baseWall;
  }
  t.wtL.fill(street ? WALL.CONCRETE : WALL.ARMCO);
  t.wtR.fill(street ? WALL.CONCRETE : WALL.ARMCO);
  let num = 0;
  const each = (s0, s1, fn) => {
    const a = Math.round(s0 / ds),
      b = Math.round(s1 / ds),
      n = b - a;
    for (let q = 0; q <= n; q++) fn(mod(a + q, N), q * ds, n ? q / n : 0);
  };
  const bankT = new Float64Array(N);
  for (const { g, s0, s1 } of T.info) {
    if (g.w)
      each(s0 - t.shift, s1 - t.shift, (i) => {
        t.hwL[i] = t.hwR[i] = g.w / 2;
      });
    if (g.t !== 'C') continue;
    num++;
    const a0 = s0 - t.shift,
      a1 = s1 - t.shift,
      len = a1 - a0,
      left = g.a > 0;
    t.corners.push({
      n: num,
      name: g.name || `Turn ${num}`,
      s0: mod(a0, L),
      s1: mod(a1, L),
      mid: mod((a0 + a1) / 2, L),
      left,
      r: g.r,
      a: Math.abs(g.a),
    });
    each(a0, a1, (i) => {
      bankT[i] = (((g.bank ?? (street ? 1 : 2.5)) * Math.PI) / 180) * (left ? -1 : 1);
    });
    // inside kerb around the apex, outside kerb at entry and exit
    const inK = left ? t.kerbL : t.kerbR,
      outK = left ? t.kerbR : t.kerbL,
      kw = street ? 0.9 : 1.5;
    each(a0 + len * 0.12, a1 - len * 0.05, (i) => {
      inK[i] = Math.max(inK[i], kw);
    });
    if (g.r < 260)
      each(a1 - len * 0.18, a1 + clamp(g.r * 0.7, 22, 70), (i) => {
        outK[i] = Math.max(outK[i], kw * (street ? 1 : 1.15));
      });
    if (g.r < 130)
      each(a0 - 24, a0 + len * 0.12, (i) => {
        outK[i] = Math.max(outK[i], kw * 0.8);
      });
    if (!street) {
      const outW = left ? t.wallR : t.wallL,
        inW = left ? t.wallL : t.wallR,
        wt = left ? t.wtR : t.wtL,
        gr = left ? t.grR : t.grL,
        ro = left ? t.roR : t.roL;
      const run = g.run ?? clamp(46 - g.r * 0.14, 14, 34);
      each(a0 - 95, a1 + 70, (i) => {
        outW[i] = Math.max(outW[i], W + run);
      });
      each(a0 - 30, a0 + len * 0.8, (i) => {
        wt[i] = WALL.TYRE;
      });
      if (g.asphalt)
        each(a0 - 70, a1 + 45, (i) => {
          ro[i] = Math.max(ro[i], run - 6);
        });
      else if (run > 16)
        each(a0 - 12, a0 + len * 0.86, (i) => {
          gr[i] = 6.5;
        });
      each(a0, a1, (i) => {
        inW[i] = Math.max(inW[i], W + 8.5);
      });
    } else {
      const wt = left ? t.wtR : t.wtL,
        outW = left ? t.wallR : t.wallL,
        ro = left ? t.roR : t.roL;
      if (g.run) {
        each(a0 - 60, a1 + 20, (i) => {
          outW[i] = Math.max(outW[i], W + g.run);
          ro[i] = g.run;
        });
      }
      each(a0 - 6, a0 + len * 0.7, (i) => {
        wt[i] = WALL.TYRE;
      });
    }
  }
  t.hwL = gaussPeriodic(t.hwL, 14);
  t.hwR = gaussPeriodic(t.hwR, 14);
  t.bank = gaussPeriodic(bankT, 16);
  // kerb ends taper in width
  for (const kk of ['kerbL', 'kerbR']) {
    const g = gaussPeriodic(t[kk], 2.2);
    for (let i = 0; i < N; i++) t[kk][i] = g[i] < 0.12 ? 0 : g[i];
  }
  // neighbours: never let two parts of the circuit share a barrier zone
  {
    const st = 3;
    for (let i = 0; i < N; i += st)
      for (let j = 0; j < N; j += st) {
        const ij = i > j ? i - j : j - i;
        if (Math.min(ij, N - ij) * ds < 130) continue;
        const dx = t.x[j] - t.x[i],
          dz = t.z[j] - t.z[i];
        if (dx * dx + dz * dz > 120 * 120) continue;
        const al = dx * t.tx[i] + dz * t.tz[i];
        if (Math.abs(al) > 7) continue;
        const lt = dx * t.tz[i] - dz * t.tx[i],
          lim = Math.abs(lt) / 2 - 2.0,
          A = lt > 0 ? t.wallL : t.wallR;
        for (let q = 0; q < st; q++) A[(i + q) % N] = Math.min(A[(i + q) % N], lim);
      }
    for (let i = 0; i < N; i++) {
      const k = t.k[i];
      if (Math.abs(k) < 1e-4) continue;
      const A = k > 0 ? t.wallL : t.wallR;
      A[i] = Math.min(A[i], 0.78 / Math.abs(k));
    }
  }
  lowerEnvelope(t.wallL, 0.24 * ds);
  lowerEnvelope(t.wallR, 0.24 * ds);
  t.wallL = gaussPeriodic(t.wallL, street ? 3 : 7);
  t.wallR = gaussPeriodic(t.wallR, street ? 3 : 7);
  // ---- pit lane -------------------------------------------------------------
  // always on the inside of the circuit, alongside the start/finish straight
  {
    const p = def.pit,
      side = def.clockwise ? -1 : 1; // sign of lat on the pit side
    const pc = new Float64Array(N),
      ph = new Float64Array(N);
    const s0 = -p.entry,
      s1 = -p.entry + p.taper,
      s2 = p.exit - p.taper,
      s3 = p.exit;
    const D = W + 6.9;
    each(s0, s3, (i, u) => {
      const s = s0 + u;
      const f = s < s1 ? smooth((s - s0) / p.taper) : s > s2 ? smooth((s3 - s) / p.taper) : 1;
      pc[i] = side * (W - 2.2 + (D - W + 2.2) * f);
      ph[i] = 2.1 + 0.5 * f;
    });
    t.pit = {
      side,
      s0,
      s1,
      s2,
      s3,
      center: pc,
      half: ph,
      laneD: D,
      boxD: D + 4.7,
      wallD: W + 3.0,
      garageD: D + 8.6,
      boxS: p.box,
      limitS0: s1 + 18,
      limitS1: s2 + 4,
      speed: (p.speed || 80) / 3.6,
    };
    const A = side < 0 ? t.wallR : t.wallL,
      WT = side < 0 ? t.wtR : t.wtL,
      G = side < 0 ? t.grR : t.grL,
      K = side < 0 ? t.kerbR : t.kerbL,
      R = side < 0 ? t.roR : t.roL;
    each(s0, s3, (i, u) => {
      const s = s0 + u,
        f = s < s1 ? smooth((s - s0) / p.taper) : s > s2 ? smooth((s3 - s) / p.taper) : 1;
      const full = s >= s1 && s <= s2;
      A[i] = full ? t.pit.garageD : Math.max(Math.min(A[i], Math.abs(pc[i]) + 5.5), Math.abs(pc[i]) + ph[i] + 1.4);
      WT[i] = full ? WALL.CONCRETE : WALL.ARMCO;
      G[i] = 0;
      R[i] = 0;
      if (Math.abs(pc[i]) + ph[i] > W - 0.2) K[i] = 0;
      t.bank[i] *= 1 - Math.min(1, f * 2);
    });
    lowerEnvelope(A, 0.3 * ds);
    each(s1 - 2, s2 + 2, (i) => {
      A[i] = t.pit.garageD;
    });
    // pit wall: starts once the lane has fully cleared the circuit
    let w0 = s1,
      w1 = s2;
    each(s0, s1, (i, u) => {
      if (Math.abs(pc[i]) - ph[i] < W + 3.9) w0 = s0 + u + 1;
    });
    each(s2, s3, (i, u) => {
      if (Math.abs(pc[i]) - ph[i] >= W + 3.9) w1 = s2 + u - 1;
    });
    t.islands.push({ s0: w0, s1: w1, d0: side * (W + 2.7), d1: side * (W + 3.3) });
  }
  t.mod = (s) => mod(s, L);
  buildGrid(t);
  t.line = solveLine(t);
  t.lineLat = new Float32Array(N);
  for (let i = 0; i < N; i++) t.lineLat[i] = lineOffsetAt(t, i * ds);
  t.sectors = def.sectors ? def.sectors.map((f) => f * L) : [L / 3, (2 * L) / 3];
  t.cornerAt = (s) => {
    for (const c of t.corners) {
      const a = mod(s - c.s0, L),
        b = mod(c.s1 - c.s0, L);
      if (a <= b) return c;
    }
    return null;
  };
  return t;
}

// coarse spatial index, only used when the caller has no hint
function buildGrid(t) {
  t.locate = (x, z, hint, out) => {
    let i = hint;
    if (i < 0) {
      let best = 1e18;
      i = 0;
      for (let j = 0; j < t.N; j += 4) {
        const d = (t.x[j] - x) ** 2 + (t.z[j] - z) ** 2;
        if (d < best) {
          best = d;
          i = j;
        }
      }
    }
    const N = t.N,
      h = t.ds;
    let d = 0,
      lat = 0;
    for (let n = 0; n < 60; n++) {
      const dx = x - t.x[i],
        dz = z - t.z[i];
      d = dx * t.tx[i] + dz * t.tz[i];
      lat = dx * t.tz[i] - dz * t.tx[i];
      if (d > h * 0.5001) i = i + 1 === N ? 0 : i + 1;
      else if (d < -h * 0.5001) i = i === 0 ? N - 1 : i - 1;
      else break;
    }
    const w = 1 - t.k[i] * lat;
    d = d / (w > 0.2 ? w : 0.2);
    out.i = i;
    out.d = d;
    out.lat = lat;
    out.s = i * h + d;
    if (out.s < 0) out.s += t.length;
    else if (out.s >= t.length) out.s -= t.length;
    return out;
  };
}

export function surfaceAt(t, i, lat) {
  const left = lat >= 0,
    a = left ? lat : -lat,
    hw = left ? t.hwL[i] : t.hwR[i];
  if (a <= hw) return SURF.ASPHALT;
  const pc = t.pit.center[i];
  if (pc !== 0 && pc * lat > 0) {
    // the whole pit complex is paved
    if (a > Math.abs(pc) - t.pit.half[i] && a < t.pit.garageD + 1) return SURF.PIT;
    if (a < Math.abs(pc)) return SURF.RUNOFF;
  }
  const kw = left ? t.kerbL[i] : t.kerbR[i];
  if (a <= hw + kw) return SURF.KERB;
  const ro = left ? t.roL[i] : t.roR[i];
  if (ro > 0 && a < hw + kw + ro) return SURF.RUNOFF;
  const gr = left ? t.grL[i] : t.grR[i];
  if (gr > 0 && a > hw + gr) return SURF.GRAVEL;
  return SURF.GRASS;
}

// ground height and macro normal in track space. Renderer and physics share this.
export function groundHeight(t, i, d, lat) {
  const N = t.N,
    j = d >= 0 ? (i + 1 === N ? 0 : i + 1) : i === 0 ? N - 1 : i - 1,
    f = Math.abs(d) / t.ds;
  const left = lat >= 0,
    a = left ? lat : -lat;
  const y = t.y[i] + (t.y[j] - t.y[i]) * f,
    b = t.bank[i] + (t.bank[j] - t.bank[i]) * f;
  const hw = left ? t.hwL[i] : t.hwR[i],
    kw = left ? t.kerbL[i] + (t.kerbL[j] - t.kerbL[i]) * f : t.kerbR[i] + (t.kerbR[j] - t.kerbR[i]) * f;
  if (a <= hw) return y + b * lat;
  const e = a - hw,
    inPit = t.pit.center[i] * lat > 0;
  const lim = hw + 1.7,
    bl = a < lim ? lat : left ? lim : -lim;
  let h = y + b * bl;
  if (kw > 0.12 && e < kw + 0.5) {
    const u = e / kw,
      top = 0.055 * Math.min(1, kw / 1.2);
    h += u < 1 ? top * (1 - (1 - u) * (1 - u)) : top * Math.max(0, 1 - (e - kw) / 0.5);
  }
  if (!inPit && a > lim) h -= (a - lim) * 0.022;
  return h;
}

// small-scale bumps, height only
export function microHeight(s, lat, surf, i, t) {
  const r = SURF_PROPS[surf].rough;
  let h =
    0.0011 * Math.sin(s * 0.71 + lat * 0.9) +
    0.0009 * Math.sin(s * 1.63 - lat * 1.7 + 1.3) +
    0.0006 * Math.sin(s * 3.9 + lat * 2.3 + 0.4) +
    0.0022 * Math.sin(s * 0.137 + lat * 0.31);
  if (surf === SURF.KERB) {
    h += 0.008 * Math.abs(Math.sin(s * 4.2));
    return h;
  }
  if (r > 2) return h * r * 0.62 + 0.012 * Math.sin(s * 0.9 + Math.sin(lat * 0.7) * 2) * (r > 10 ? 1.5 : 1);
  return h * r;
}

// ---- racing line --------------------------------------------------------
// minimum-curvature path, solved coarse to fine
function solveLine(t) {
  const L = t.length;
  let e = null,
    n = 0,
    step = 0;
  for (const target of [24, 12, 6, 4]) {
    const n2 = Math.round(L / target),
      st = L / n2,
      e2 = new Float64Array(n2);
    if (e)
      for (let i = 0; i < n2; i++) {
        const u = (i * st) / step,
          a = Math.floor(u),
          f = u - a;
        e2[i] = e[a % n] * (1 - f) + e[(a + 1) % n] * f;
      }
    e = e2;
    n = n2;
    step = st;
    const cx = new Float64Array(n),
      cz = new Float64Array(n),
      nx = new Float64Array(n),
      nz = new Float64Array(n),
      lo = new Float64Array(n),
      hi = new Float64Array(n),
      px = new Float64Array(n),
      pz = new Float64Array(n);
    const m = t.def.street ? 1.35 : 1.0;
    for (let i = 0; i < n; i++) {
      const q = Math.round((i * st) / t.ds) % t.N;
      cx[i] = t.x[q];
      cz[i] = t.z[q];
      nx[i] = t.tz[q];
      nz[i] = -t.tx[q];
      const kl = t.kerbL[q] > 0.5 ? 0.55 : 0,
        kr = t.kerbR[q] > 0.5 ? 0.55 : 0;
      lo[i] = -(t.hwR[q] - m - (t.def.street ? 0 : 0) + kr * 0.6);
      hi[i] = t.hwL[q] - m + kl * 0.6;
      // stay clear of the pit exit blend and entry
      px[i] = cx[i] + nx[i] * e[i];
      pz[i] = cz[i] + nz[i] * e[i];
    }
    const iters = target > 10 ? 4000 : 2500;
    for (let it = 0; it < iters; it++)
      for (let q = 0; q < n; q++) {
        const i = it & 1 ? n - 1 - q : q;
        // the hottest lines of loading: a compare is much cheaper than a modulo
        const a = i ? i - 1 : n - 1,
          b = i + 1 < n ? i + 1 : 0,
          a2 = i > 1 ? i - 2 : i + n - 2,
          b2 = i + 2 < n ? i + 2 : i + 2 - n;
        const mx = (4 * (px[a] + px[b]) - px[a2] - px[b2]) / 6,
          mz = (4 * (pz[a] + pz[b]) - pz[a2] - pz[b2]) / 6;
        // a touch of shortest-path keeps it from wandering on straights
        const sx = (px[a] + px[b]) / 2,
          sz = (pz[a] + pz[b]) / 2,
          w = 0.02;
        let v = (mx * (1 - w) + sx * w - cx[i]) * nx[i] + (mz * (1 - w) + sz * w - cz[i]) * nz[i];
        v = e[i] + (v - e[i]) * 1.25;
        v = v < lo[i] ? lo[i] : v > hi[i] ? hi[i] : v;
        e[i] = v;
        px[i] = cx[i] + nx[i] * v;
        pz[i] = cz[i] + nz[i] * v;
      }
    if (target === 4) {
      const k = new Float64Array(n),
        len = new Float64Array(n),
        tx = new Float64Array(n),
        tz = new Float64Array(n),
        y = new Float64Array(n),
        bank = new Float64Array(n),
        slope = new Float64Array(n),
        kv = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const a = (i + n - 1) % n,
          b = (i + 1) % n;
        const ax = px[i] - px[a],
          az = pz[i] - pz[a],
          bx = px[b] - px[i],
          bz = pz[b] - pz[i];
        const la = Math.hypot(ax, az),
          lb = Math.hypot(bx, bz),
          cr = az * bx - ax * bz; // + = left
        k[i] = (2 * cr) / (la * lb * Math.hypot(ax + bx, az + bz));
        len[i] = lb;
        const l = Math.hypot(ax + bx, az + bz);
        tx[i] = (ax + bx) / l;
        tz[i] = (az + bz) / l;
        const q = Math.round((i * st) / t.ds) % t.N;
        y[i] = t.y[q] + t.bank[q] * e[i];
        bank[i] = t.bank[q];
        slope[i] = t.slopeY[q];
      }
      const ks = gaussPeriodic(k, 1.5);
      for (let i = 0; i < n; i++) kv[i] = (slope[(i + 1) % n] - slope[(i + n - 1) % n]) / (2 * st);
      return { n, step: st, e, x: px, z: pz, y, k: ks, len, tx, tz, bank, slope, kv };
    }
  }
}

export function lineOffsetAt(t, s) {
  const l = t.line,
    u = mod(s, t.length) / l.step,
    a = Math.floor(u) % l.n,
    f = u - Math.floor(u);
  return l.e[a] + (l.e[(a + 1) % l.n] - l.e[a]) * f;
}

// speed that a car can carry along the racing line: friction circle with aero, power and gradient
export function speedProfile(t, c) {
  const l = t.line,
    n = l.n,
    v = new Float64Array(n),
    G = 9.81;
  const rho = 1.2,
    kD = (0.5 * rho * c.CLA) / c.mass,
    kR = (0.5 * rho * c.CDA) / c.mass;
  for (let i = 0; i < n; i++) {
    const k = Math.abs(l.k[i]) + 1e-5,
      bankHelp = -Math.sign(l.k[i]) * l.bank[i];
    const mu = c.muLat;
    let den = k - mu * (kD + l.kv[i]) - bankHelp * k * 0.0;
    const num = (mu + bankHelp) * G;
    v[i] = den <= num / (c.vmax * c.vmax) ? c.vmax : Math.min(c.vmax, Math.sqrt(num / den));
  }
  const grip = (i, vv) => Math.max(0.2, G + (kD + l.kv[i]) * vv * vv);
  for (let p = 0; p < 2; p++)
    for (let q = n; q >= 0; q--) {
      const i = q % n,
        j = (q + 1) % n,
        vj = v[j],
        ay = Math.abs(l.k[j]) * vj * vj,
        g = grip(j, vj);
      const f = Math.sqrt(Math.max(0, 1 - Math.min(1, (ay / (c.muLat * g)) ** 2)));
      const a = Math.min(c.muLong * g, c.brakeMax) * Math.max(0.12, f) + kR * vj * vj + G * l.slope[j];
      v[i] = Math.min(v[i], Math.sqrt(vj * vj + 2 * Math.max(1, a) * l.len[i]));
    }
  for (let p = 0; p < 2; p++)
    for (let q = 0; q <= n; q++) {
      const i = q % n,
        j = (q + 1) % n,
        vi = v[i],
        ay = Math.abs(l.k[i]) * vi * vi,
        g = grip(i, vi);
      const f = Math.sqrt(Math.max(0, 1 - Math.min(1, (ay / (c.muLat * g)) ** 2)));
      const a =
        Math.min(c.power / Math.max(vi, 8) / c.mass, c.muLong * g * c.driveShare * Math.max(0.1, f)) - kR * vi * vi - G * l.slope[i];
      v[j] = Math.min(v[j], Math.sqrt(Math.max(9, vi * vi + 2 * a * l.len[i])));
    }
  let time = 0;
  for (let i = 0; i < n; i++) time += l.len[i] / ((v[i] + v[(i + 1) % n]) / 2);
  return { v, time };
}
