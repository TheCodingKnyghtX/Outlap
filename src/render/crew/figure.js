// People for the pit lane: one person's geometry in the bind pose, ready to be skinned.
// Bodies are lofted rings around a 25-bone skeleton. All cloth detail is painted in crew/suit.js; here are the shapes.
// Bind pose: standing, arms 40 degrees out. Limb bones hang along their own -Y, so "no rotation" is a hanging arm or a standing leg.
import { THREE, clamp, mix, smooth } from '../shared.js';
import { CH, swatch } from './suit.js';

export const B = {
  hip: 0, spine: 1, chest: 2, neck: 3, head: 4, cl: 5, ua: 6, fa: 7, ha: 8, f1: 9, f2: 10, th: 17, sh: 18, ft: 19, to: 20,
}; // prettier-ignore
export const NB = 25;
export const ARM = 6, // bones per arm, the right arm follows the left
  LEG = 4;
// lengths in metres for a person of 1.80 m; the driver scales the whole body
export const D = {
  hipY: 0.97, spine: 0.13, chest: 0.18, neckY: 0.23, neckZ: -0.012, headY: 0.075, headZ: 0.02,
  clX: 0.045, clY: 0.185, shX: 0.142, shY: -0.02, ua: 0.29, fa: 0.26, f1: 0.092, f2: 0.045, gripX: 0.034, gripY: 0.108,
  hipX: 0.095, hipDrop: 0.04, th: 0.43, sh: 0.41, ankle: 0.09, ball: 0.115,
}; // prettier-ignore
const C40 = Math.cos((40 * Math.PI) / 180),
  S40 = Math.sin((40 * Math.PI) / 180);

// 12 numbers per bone: axes X, Y, Z and position
export function bindPose() {
  const M = new Float64Array(NB * 12),
    I = [1, 0, 0, 0, 1, 0, 0, 0, 1],
    put = (b, R, x, y, z) => M.set([...R, x, y, z], b * 12);
  put(B.hip, I, 0, D.hipY, 0);
  put(B.spine, I, 0, D.hipY + D.spine, 0);
  const cy = D.hipY + D.spine + D.chest;
  put(B.chest, I, 0, cy, 0);
  put(B.neck, I, 0, cy + D.neckY, D.neckZ);
  put(B.head, I, 0, cy + D.neckY + D.headY, D.neckZ + D.headZ);
  for (const [k, s] of [
    [0, 1],
    [1, -1],
  ]) {
    const a = k * ARM,
      l = k * LEG,
      R = [C40, s * S40, 0, -s * S40, C40, 0, 0, 0, 1],
      sx = s * (D.clX + D.shX),
      sy = cy + D.clY + D.shY,
      along = (d) => [sx + s * S40 * d, sy - C40 * d, 0];
    put(B.cl + a, I, s * D.clX, cy + D.clY, 0);
    put(B.ua + a, R, ...along(0));
    put(B.fa + a, R, ...along(D.ua));
    put(B.ha + a, R, ...along(D.ua + D.fa));
    put(B.f1 + a, R, ...along(D.ua + D.fa + D.f1));
    put(B.f2 + a, R, ...along(D.ua + D.fa + D.f1 + D.f2));
    put(B.th + l, I, s * D.hipX, D.hipY - D.hipDrop, 0);
    put(B.sh + l, I, s * D.hipX, D.hipY - D.hipDrop - D.th, 0);
    put(B.ft + l, I, s * D.hipX, D.ankle, 0);
    put(B.to + l, I, s * D.hipX, 0, D.ball);
  }
  return M;
}

// Collects vertices for one skinned mesh.
// surf: [roughness, metalness, glow, cloth] 0 to 1, cloth is how strongly the fold texture bends the light
export class Clay {
  constructor() {
    this.P = [];
    this.N = [];
    this.T = [];
    this.T1 = [];
    this.K = [];
    this.A = [];
    this.SI = [];
    this.SW = [];
    this.I = [];
    this.base = 0; // first bone of the person or thing being added
    this.tag = 255; // see TAG in suit.js: parts whose colour or glow changes while the game runs
    this.G = [];
    this.thin = false; // phones: half the rings, fewer sides
  }
  get count() {
    return this.P.length / 3;
  }
  vert(p, u, v, u1, v1, k, ao, b0, b1, w) {
    this.P.push(p[0], p[1], p[2]);
    this.N.push(0, 0, 0);
    this.T.push(u, v);
    this.T1.push(u1, v1);
    this.K.push(k[0], k[1], k[2], k[3]);
    this.A.push(ao, ao, ao);
    this.SI.push(this.base + b0, this.base + b1, 0, 0);
    this.SW.push(1 - w, w, 0, 0);
    this.G.push(this.tag);
  }
  // smooth normals over the triangles added since index i0; pairs lists vertices that are one point
  normals(i0, pairs = []) {
    const { P, N, I } = this;
    for (let i = i0; i < I.length; i += 3) {
      const a = I[i] * 3,
        b = I[i + 1] * 3,
        c = I[i + 2] * 3,
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[c] - P[a],
        vy = P[c + 1] - P[a + 1],
        vz = P[c + 2] - P[a + 2],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      for (const q of [a, b, c]) {
        N[q] += x;
        N[q + 1] += y;
        N[q + 2] += z;
      }
    }
    for (const [a, b] of pairs)
      for (let k = 0; k < 3; k++) {
        const s = N[a * 3 + k] + N[b * 3 + k];
        N[a * 3 + k] = N[b * 3 + k] = s;
      }
  }
  // A loft. rings: { c, X, Z, rx, rf, rb, e, b: [bone, bone, weight], v, ao, hard, k, uv }
  //   section point at angle t: c + X cos(t) rx + Z sin(t) (rf in front, rb behind); e below 1 squares the section
  // o: n segments, mid the angle shown at the middle of the chart, ch a paint chart from suit.js or uv a flat colour,
  //   from and to limit the angle for shells that are open, fold(ringIndex, t) swells the radius, w1 the fold texture scale
  tube(rings, o) {
    if (this.thin) {
      const last = rings.length - 1;
      rings = rings.filter((r, i) => i === 0 || i === last || r.hard || r.uv || rings[i - 1].hard || (last > 2 && i % 2 === 0));
    }
    const n = this.thin ? Math.max(4, Math.round(o.n * 0.72)) : o.n,
      open = o.from !== undefined,
      t0 = open ? o.from : o.mid - Math.PI,
      t1 = open ? o.to : o.mid + Math.PI,
      i0 = this.I.length,
      pairs = [];
    let prev = -1,
      way = 0,
      len = 0,
      last = null;
    // which way the rings run, weighed by size: a shell may start with a short lip that turns the other way
    for (let i = 1; i < rings.length; i++) {
      const { X, Z, c, rx } = rings[i - 1],
        d = rings[i].c;
      way += ((d[0] - c[0]) * (Z[1] * X[2] - Z[2] * X[1]) + (d[1] - c[1]) * (Z[2] * X[0] - Z[0] * X[2]) + (d[2] - c[2]) * (Z[0] * X[1] - Z[1] * X[0])) * (rx + rings[i].rx);
    }
    rings.forEach((r, ri) => {
      if (last) len += Math.hypot(r.c[0] - last[0], r.c[1] - last[1], r.c[2] - last[2]);
      last = r.c;
      const row = () => {
        const v0 = this.count,
          e = r.e ?? o.e ?? 0.9;
        for (let j = 0; j <= n; j++) {
          const t = mix(t0, t1, j / n),
            c = Math.cos(t),
            s = Math.sin(t),
            f = o.fold ? 1 + o.fold(ri, t) : 1,
            x = Math.sign(c) * Math.abs(c) ** e * r.rx * f,
            z = Math.sign(s) * Math.abs(s) ** e * (s > 0 ? r.rf : (r.rb ?? r.rf)) * f,
            p = [0, 1, 2].map((q) => r.c[q] + r.X[q] * x + r.Z[q] * z);
          let u, v;
          if (o.ch && !r.uv) {
            u = o.ch.u(t, o.mid);
            v = o.ch.v(r.v);
          } else [u, v] = r.uv || o.uv;
          const w1 = o.w1 ?? 1;
          this.vert(p, u, v, (j / n) * (o.u1 ?? 2) + (o.du ?? 0), len * 2.6 * w1 + (o.dv ?? 0), r.k || o.k, r.ao ?? 1, r.b[0], r.b[1], r.b[2]);
        }
        if (!open) pairs.push([v0, v0 + n]);
        return v0;
      };
      const v0 = row();
      if (prev >= 0) {
        for (let j = 0; j < n; j++) {
          const a = prev + j,
            b = v0 + j;
          if (way > 0) this.I.push(a, b, a + 1, a + 1, b, b + 1);
          else this.I.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
      prev = r.hard ? row() : v0;
    });
    this.normals(i0, pairs);
  }
  // any simple three.js geometry, stuck to one bone
  solid(g, bone, uv, k, m, ao = 1) {
    if (m) g.applyMatrix4(m);
    const v0 = this.count,
      p = g.attributes.position,
      q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      this.vert([p.getX(i), p.getY(i), p.getZ(i)], uv[0], uv[1], 0, 0, k, ao, bone, bone, 0);
      const a = this.N.length - 3;
      this.N[a] = q.getX(i);
      this.N[a + 1] = q.getY(i);
      this.N[a + 2] = q.getZ(i);
    }
    const ix = g.index;
    for (let i = 0; i < (ix ? ix.count : p.count); i++) this.I.push(v0 + (ix ? ix.array[i] : i));
    g.dispose();
  }
  // the same body again on other bones
  again(from, to, i0, i1, bones) {
    const d = this.count - from;
    for (const [k, n] of [['P', 3], ['N', 3], ['T', 2], ['T1', 2], ['K', 4], ['A', 3], ['SW', 4], ['G', 1]]) for (let i = from * n; i < to * n; i++) this[k].push(this[k][i]); // prettier-ignore
    for (let i = from * 4; i < to * 4; i++) this.SI.push(i % 4 < 2 ? this.SI[i] + bones : 0);
    for (let i = i0; i < i1; i++) this.I.push(this.I[i] + d);
  }
  // a hose: one ring per bone, bones follow each other along local Y
  hose(first, n, r, uv, k, seg) {
    const v0 = this.count;
    for (let j = 0; j < n; j++)
      for (let q = 0; q <= seg; q++) {
        const t = (q / seg) * Math.PI * 2,
          c = Math.cos(t),
          s = Math.sin(t);
        this.vert([c * r, 0, s * r], uv[0], uv[1], 0, 0, k, 1, first + j, first + j, 0);
        this.N.splice(-3, 3, c, 0, s);
        if (j < n - 1 && q < seg) {
          const a = v0 + j * (seg + 1) + q,
            b = a + seg + 1;
          this.I.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
  }
  geometry() {
    const g = new THREE.BufferGeometry(),
      n = this.count,
      N = new Int8Array(n * 4),
      W = new Uint8Array(n * 4),
      K = new Uint8Array(n * 4),
      A = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = this.N[i * 3],
        y = this.N[i * 3 + 1],
        z = this.N[i * 3 + 2],
        l = 127 / (Math.hypot(x, y, z) || 1);
      N[i * 4] = x * l;
      N[i * 4 + 1] = y * l;
      N[i * 4 + 2] = z * l;
      W[i * 4 + 1] = Math.round(this.SW[i * 4 + 1] * 255);
      W[i * 4] = 255 - W[i * 4 + 1];
      for (let k = 0; k < 4; k++) K[i * 4 + k] = clamp(this.K[i * 4 + k], 0, 1) * 255;
      for (let k = 0; k < 3; k++) A[i * 4 + k] = clamp(this.A[i * 3 + k], 0, 1) * 255;
      A[i * 4 + 3] = this.G[i];
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
    g.setAttribute('uv1', new THREE.Float32BufferAttribute(this.T1, 2));
    g.setAttribute('color', new THREE.BufferAttribute(A, 4, true));
    g.setAttribute('surf', new THREE.BufferAttribute(K, 4, true));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1));
    return g;
  }
}

export const SURF = {
  cloth: [0.88, 0, 0, 1],
  glove: [0.72, 0, 0, 0.35],
  boot: [0.6, 0, 0, 0.15],
  rubber: [0.82, 0, 0, 0],
  gloss: [0.22, 0, 0, 0],
  visor: [0.08, 0.1, 0, 0],
  plastic: [0.45, 0, 0, 0],
  steel: [0.32, 0.9, 0, 0],
};

const XA = [1, 0, 0],
  ZA = [0, 0, 1],
  F = Math.PI / 2;

// who: { girth, belly, head: 'full' | 'open', pads, tabard, apron, radio }
export function person(clay, base, who, level) {
  clay.base = base;
  clay.thin = level < 1;
  const g = who.girth || 1,
    hi = level > 1,
    lo = level < 1,
    seg = lo ? 8 : hi ? 14 : 10,
    sw = swatch;
  const bend = (a, r) => (lo ? 0 : a * r);
  // ---- body
  {
    const wt = (y) => (y < 1.0 ? [B.hip, B.spine, 0] : y < 1.17 ? [B.hip, B.spine, smooth(1.0, 1.16, y)] : [B.spine, B.chest, smooth(1.16, 1.32, y)]),
      R = (y, rx, rf, rb, o = {}) => {
        const w = y > 1.02 && y < 1.2 ? 1 + (who.belly || 0) * 0.5 : 1,
          ff = y > 0.98 && y < 1.3 ? 1 + (who.belly || 0) : 1;
        return { c: [0, y, o.z || 0], X: XA, Z: ZA, rx: rx * g * w, rf: rf * g * ff, rb: rb * g, b: wt(y), v: y, ...o };
      };
    clay.tube(
      [
        R(0.835, 0.03, 0.03, 0.04, { ao: 0.5 }),
        R(0.85, 0.055, 0.05, 0.07, { ao: 0.6 }),
        R(0.895, 0.1, 0.07, 0.1, { ao: 0.8 }),
        R(0.95, 0.156, 0.099, 0.13, { ao: 0.95 }),
        R(1.0, 0.165, 0.11, 0.126),
        R(1.035, 0.154, 0.107, 0.11, { ao: 0.7 }),
        R(1.06, 0.146, 0.101, 0.1, { ao: 0.5 }),
        R(1.085, 0.153, 0.107, 0.103, { ao: 0.72 }),
        R(1.115, 0.161, 0.117, 0.109),
        R(1.16, 0.16, 0.119, 0.109),
        R(1.23, 0.169, 0.123, 0.116),
        R(1.31, 0.182, 0.129, 0.127),
        R(1.375, 0.19, 0.125, 0.133),
        R(1.42, 0.186, 0.115, 0.131),
        R(1.452, 0.174, 0.104, 0.123),
        R(1.48, 0.146, 0.092, 0.111),
        R(1.503, 0.114, 0.08, 0.097),
        R(1.522, 0.074, 0.06, 0.07, { ao: 0.9 }),
        R(1.534, 0.05, 0.045, 0.05, { ao: 0.6 }),
      ],
      {
        n: lo ? 10 : hi ? 22 : 16,
        mid: Math.PI,
        ch: CH.body,
        k: SURF.cloth,
        u1: 4,
        // cloth gathers over the belt
        fold: (i, t) => bend(i > 7 && i < 11 ? 0.03 : i > 3 && i < 6 ? 0.015 : 0.004, Math.sin(t * 7 + i * 2.1) + Math.sin(t * 4 - i)),
      },
    );
    // collar: a stand-up band with an open throat
    const co = (y, r, o = {}) => ({ c: [0, y, -0.003 + (y - 1.5) * 0.12], X: XA, Z: ZA, rx: r * g, rf: r * 0.98 * g, rb: r * 1.05 * g, b: [B.chest, B.neck, 0.35], ...o });
    clay.tube([co(1.508, 0.09, { ao: 0.6 }), co(1.528, 0.076, { ao: 0.9 }), co(1.546, 0.071, { hard: 1 }), co(1.546, 0.0712, { uv: sw('b') }), co(1.553, 0.0705, { uv: sw('b'), hard: 1 }), co(1.554, 0.063, { hard: 1, ao: 0.6 }), co(1.53, 0.058, { ao: 0.2 })], {
      n: lo ? 8 : 14, mid: Math.PI, uv: sw('base'), k: SURF.cloth, e: 1,
    }); // prettier-ignore
    // neck in a fireproof balaclava
    clay.tube(
      [1.5, 1.56, 1.62].map((y, i) => ({ c: [0, y, -0.002 + i * 0.006], X: XA, Z: ZA, rx: 0.052, rf: 0.053, rb: 0.056, b: [B.neck, B.head, i * 0.5], ao: 0.6 })),
      { n: lo ? 7 : 10, mid: 0, uv: sw(who.head === 'open' ? 'pale' : 'black'), k: SURF.cloth },
    );
    // belt and buckle
    const be = (y, d0, o = {}, d = d0 + (lo ? 0.012 : 0)) => ({ ...R(y, 0.15, 0.103, 0.102), ...o, rx: (0.15 * (1 + (who.belly || 0) * 0.5) + d) * g, rf: (0.103 * (1 + (who.belly || 0)) + d) * g, rb: (0.102 + d) * g });
    clay.tube([be(1.041, 0, { ao: 0.6 }), be(1.043, 0.007, { hard: 1 }), be(1.082, 0.007, { hard: 1 }), be(1.084, 0, { ao: 0.6 })], {
      n: lo ? 10 : hi ? 22 : 16, mid: 0, uv: sw('black'), k: SURF.boot,
    }); // prettier-ignore
    if (!lo) {
      const m = new THREE.Matrix4(),
        q = new THREE.Quaternion(),
        at = (x, y, z, ry = 0, rx = 0, rz = 0) => m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
      const bz = 0.11 * g * (1 + (who.belly || 0));
      clay.solid(new THREE.BoxGeometry(0.052, 0.036, 0.012), B.hip, sw('steel'), SURF.steel, at(0, 1.062, bz));
      // shoulder straps, the ones used to pull somebody out by
      for (const s of [1, -1]) {
        const st = (d, h, w) => ({ c: [s * (0.1 + d) * g, h, -0.004], X: [0, 0, 1], Z: [s * 0.25, 1, 0], rx: 0.017, rf: 0.006, rb: 0.006, b: [B.chest, B.cl + (s > 0 ? 0 : ARM), w] });
        clay.tube([st(-0.012, 1.526, 0.1), st(0.022, 1.515, 0.3), st(0.056, 1.505, 0.5), st(0.086, 1.493, 0.7)], { n: 6, mid: F, uv: sw('b'), k: SURF.cloth });
      }
      if (who.radio) {
        clay.solid(new THREE.BoxGeometry(0.058, 0.1, 0.034), B.hip, sw('black'), SURF.plastic, at(-0.11 * g, 1.035, -0.118 * g, 0.5));
        clay.solid(new THREE.CylinderGeometry(0.005, 0.005, 0.1, 6), B.hip, sw('black'), SURF.plastic, at(-0.13 * g, 1.13, -0.115 * g));
      }
    }
    if (who.tabard) {
      // a bib over the suit, open at the sides
      for (const f of [1, -1]) {
        const T = (y, rx, r) => ({ ...R(y, rx, r + 0.012, r + 0.012), z: 0, ao: y < 1.15 ? 0.95 : 1 });
        clay.tube([T(1.02, 0.176, 0.12), T(1.1, 0.176, 0.124), T(1.2, 0.18, 0.126), T(1.31, 0.192, 0.131), T(1.375, 0.199, 0.13), T(1.42, 0.195, 0.123), T(1.452, 0.183, 0.112), T(1.482, 0.155, 0.1), T(1.505, 0.124, 0.088)], {
          n: 10, from: f * F - 0.95, to: f * F + 0.95, mid: Math.PI, ch: CH.bib, k: SURF.cloth, u1: 2,
        }); // prettier-ignore
      }
    }
    if (who.apron) {
      const T = (y, rx, r, b) => ({ c: [0, y, 0], X: XA, Z: ZA, rx: rx * g, rf: r * g, b: b || wt(y) });
      clay.tube([T(0.62, 0.2, 0.165, [B.hip, B.hip, 0]), T(0.8, 0.196, 0.15, [B.hip, B.hip, 0]), T(0.95, 0.186, 0.13), T(1.06, 0.172, 0.12), T(1.2, 0.182, 0.136), T(1.36, 0.19, 0.137)], {
        n: 10, from: F - 0.85, to: F + 0.85, mid: 0, uv: sw('dark'), k: SURF.glove, u1: 2,
      }); // prettier-ignore
    }
  }
  for (const [s, ko, kl] of [
    [1, 0, 0],
    [-1, ARM, LEG],
  ]) {
    arm(clay, s, ko, who, level, g, seg);
    leg(clay, s, kl, who, level, g, seg);
  }
  head(clay, who, level);
  clay.thin = false;
}

function arm(clay, s, ko, who, level, g, seg) {
  const lo = level < 1,
    hi = level > 1,
    X = [C40, s * S40, 0],
    dir = [s * S40, -C40, 0],
    o = [s * (D.clX + D.shX), D.hipY + D.spine + D.chest + D.clY + D.shY, 0],
    at = (d, x = 0, z = 0) => [o[0] + dir[0] * d + X[0] * x, o[1] + dir[1] * d + X[1] * x, z],
    bone = (d) =>
      d < 0.1
        ? [B.cl + ko, B.ua + ko, smooth(-0.1, 0.075, d)]
        : d < 0.44
          ? [B.ua + ko, B.fa + ko, smooth(D.ua - 0.05, D.ua + 0.05, d)]
          : [B.fa + ko, B.ha + ko, smooth(D.ua + D.fa - 0.05, D.ua + D.fa + 0.015, d) * 0.9],
    out = s > 0 ? 0 : Math.PI, // the side of the arm that faces away from the body
    R = (d, x, z, q = {}) => {
      const r = { c: at(d, 0, q.dz || 0), X, Z: ZA, rx: x * g, rf: z * g, rb: (q.rb || z) * g, b: bone(d), v: d, ...q };
      if (d < 0) {
        // the sleeve head bends inwards along the shoulder instead of running on up the line of the arm
        const a = mix((40 * Math.PI) / 180, 1.45, smooth(0.01, -0.07, d));
        r.c = [o[0] + s * d * 0.92, o[1] + 0.0565 - x - d * 0.36, 0];
        r.X = [Math.cos(a), s * Math.sin(a), 0];
      }
      return r;
    };
  const L = [
    R(-0.12, 0.045, 0.045, { ao: 0.9 }),
    R(-0.075, 0.056, 0.064),
    R(-0.03, 0.062, 0.076),
    R(0.022, 0.063, 0.077),
    R(0.08, 0.0635, 0.074),
    R(0.145, 0.062, 0.07),
    R(0.205, 0.06, 0.065),
    R(0.25, 0.061, 0.066),
    R(0.285, 0.06, 0.065),
    R(0.32, 0.061, 0.065),
    R(0.37, 0.056, 0.062),
    R(0.43, 0.05, 0.056),
    R(0.485, 0.047, 0.052),
    R(0.512, 0.05, 0.054, { hard: 1 }),
    R(0.514, 0.034, 0.04, { ao: 0.4 }),
  ];
  clay.tube(L, {
    n: seg, mid: out, ch: CH.arm, k: SURF.cloth, u1: 2, dv: s * 0.3,
    fold: (i, t) => (lo ? 0 : (i > 5 && i < 11 ? 0.05 : i > 10 ? 0.045 : 0.014) * Math.sin(t * 3 + i * 1.9 + s)),
  }); // prettier-ignore
  // ---- glove
  const hb = (y, w = 0) => (y < 0.03 ? [B.fa + ko, B.ha + ko, 0.5 + w] : [B.ha + ko, B.ha + ko, 0]),
    H = (y, x, z, q = {}) => ({ c: at(D.ua + D.fa + y, (q.px || 0) * -s, q.pz || 0), X, Z: ZA, rx: x, rf: z, rb: q.rb || z, b: hb(y), ...q }),
    G = { k: SURF.glove, uv: swatch('glove') };
  clay.tube(
    [
      H(-0.066, 0.052, 0.056, { ao: 0.7, b: [B.fa + ko, B.fa + ko, 0], hard: 1 }),
      H(-0.063, 0.06, 0.064, { b: [B.fa + ko, B.fa + ko, 0], uv: swatch('a') }),
      H(-0.035, 0.055, 0.059, { b: [B.fa + ko, B.ha + ko, 0.2], uv: swatch('a'), hard: 1 }),
      H(-0.034, 0.053, 0.057, { b: [B.fa + ko, B.ha + ko, 0.2] }),
      H(-0.008, 0.036, 0.042, { ao: 0.8 }),
      H(0.022, 0.03, 0.045, {}),
      H(0.05, 0.03, 0.052, { px: 0.001 }),
      H(0.078, 0.0265, 0.053, { px: 0.002 }),
      H(0.096, 0.02, 0.05, { px: 0.003 }),
      H(0.102, 0.004, 0.02, { px: 0.003 }),
    ],
    { n: lo ? 7 : 10, mid: out, e: 0.75, ...G },
  );
  // fingers: two joints each, thumb already set against them
  const fing = lo ? [[0, 0.045, 0.014, 1]] : [[0.036, 0.0125, 0.0135, 0.95], [0.012, 0.0125, 0.0138, 1.08], [-0.0125, 0.0125, 0.0135, 1.0], [-0.036, 0.0118, 0.0125, 0.82]]; // prettier-ignore
  for (const [z, w, th, ln] of fing) {
    const f = (y, k, b) => ({ c: at(D.ua + D.fa + y, -s * 0.004, z), X, Z: ZA, rx: th * k, rf: w * k, b });
    const f1 = B.f1 + ko,
      f2 = B.f2 + ko,
      y1 = D.f1 + D.f2;
    clay.tube(
      [
        f(0.075, 0.9, [B.ha + ko, f1, 0.2]),
        f(D.f1 + 0.006, 1.02, [B.ha + ko, f1, 0.7]),
        f(D.f1 + 0.024, 0.98, [f1, f1, 0]),
        f(y1, 1, [f1, f2, 0.5]),
        f(y1 + 0.028 * ln, 0.94, [f2, f2, 0]),
        f(y1 + 0.042 * ln, 0.66, [f2, f2, 0]),
        f(y1 + 0.047 * ln, 0.1, [f2, f2, 0]),
      ],
      { n: hi ? 6 : 5, mid: out, e: 0.85, ...G },
    );
  }
  {
    const P = [at(D.ua + D.fa + 0.018, -s * 0.004, 0.03), at(D.ua + D.fa + 0.046, -s * 0.024, 0.06), at(D.ua + D.fa + 0.078, -s * 0.048, 0.057), at(D.ua + D.fa + 0.1, -s * 0.062, 0.044)], // prettier-ignore
      r = [0.019, 0.0165, 0.0145, 0.006],
      b = [B.ha + ko, B.ha + ko, 0];
    clay.tube(
      P.map((c, i) => {
        const a = P[Math.max(0, i - 1)],
          e = P[Math.min(3, i + 1)],
          d = new THREE.Vector3(e[0] - a[0], e[1] - a[1], e[2] - a[2]).normalize(),
          x = new THREE.Vector3(0, 0, 1).cross(d).normalize(),
          z = x.clone().cross(d);
        return { c, X: x.toArray(), Z: z.toArray(), rx: r[i], rf: r[i], b };
      }),
      { n: hi ? 7 : 5, mid: 0, e: 1, ...G },
    );
  }
  if (!lo) {
    // knuckle guard
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...X), new THREE.Vector3(-dir[0], -dir[1], 0), new THREE.Vector3(0, 0, 1)));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at(D.ua + D.fa + 0.079, s * 0.024, 0)), q, new THREE.Vector3(1, 1, 1));
    clay.solid(new THREE.BoxGeometry(0.008, 0.02, 0.074), B.ha + ko, swatch('grey'), SURF.plastic, m);
  }
}

function leg(clay, s, kl, who, level, g, seg) {
  const lo = level < 1,
    x0 = s * D.hipX,
    th = B.th + kl,
    sh = B.sh + kl,
    ft = B.ft + kl,
    to = B.to + kl,
    ky = D.hipY - D.hipDrop - D.th,
    out = s > 0 ? 0 : Math.PI,
    bone = (y) => (y > 0.72 ? [B.hip, th, smooth(0.985, 0.8, y)] : y > 0.3 ? [th, sh, smooth(ky + 0.07, ky - 0.07, y)] : [sh, ft, smooth(0.15, 0.085, y) * 0.8]),
    R = (y, x, f, b, q = {}) => ({ c: [x0 + s * (q.dx || 0), y, q.dz || 0], X: XA, Z: ZA, rx: x * g, rf: f * g, rb: b * g, b: bone(y), v: y, ...q });
  const L = [
    R(0.99, 0.07, 0.092, 0.108, { ao: 0.85, dx: -0.004 }),
    R(0.93, 0.088, 0.106, 0.128, { ao: 0.95, dx: 0.004 }),
    R(0.86, 0.094, 0.102, 0.118, { dx: 0.004 }),
    R(0.78, 0.09, 0.098, 0.104, { dx: 0.002 }),
    R(0.69, 0.083, 0.092, 0.092),
    R(0.61, 0.077, 0.087, 0.083),
    R(0.55, 0.073, 0.085, 0.077),
    R(0.5, 0.071, 0.084, 0.074),
    R(0.45, 0.069, 0.078, 0.077),
    R(0.38, 0.069, 0.073, 0.085),
    R(0.3, 0.067, 0.069, 0.084),
    R(0.225, 0.064, 0.067, 0.074),
    R(0.17, 0.066, 0.071, 0.072),
    R(0.125, 0.069, 0.077, 0.073, { hard: 1 }),
    R(0.124, 0.045, 0.05, 0.05, { ao: 0.35 }),
  ];
  clay.tube(L, {
    n: seg, mid: out, ch: CH.leg, k: SURF.cloth, u1: 2, dv: s * 0.4,
    // creases behind the knee and a trouser that stacks on the boot
    fold: (i, t) => (lo ? 0 : (i > 5 && i < 9 ? 0.035 : i > 10 ? 0.05 : 0.014) * Math.sin(t * 3 + i * 2.3 + s * 0.7)),
  }); // prettier-ignore
  if (who.pads) {
    const P = (y, d, z) => ({ ...R(y, 0.071, 0.084, 0.07), rx: (0.071 + d) * g, rf: (0.084 + d + z) * g, k: SURF.rubber, b: [th, sh, smooth(ky + 0.09, ky - 0.09, y)] });
    clay.tube([P(0.592, -0.004, 0), P(0.585, 0.008, 0.002), P(0.54, 0.012, 0.008), P(0.49, 0.012, 0.012), P(0.44, 0.012, 0.006), P(0.405, 0.008, 0), P(0.398, -0.004, 0)], {
      n: lo ? 5 : 8, from: F - 1.02, to: F + 1.02, mid: 0, uv: swatch('dark'), k: SURF.rubber, e: 0.8,
    }); // prettier-ignore
  }
  // ---- boot
  const bk = { k: SURF.boot, uv: swatch('boot') };
  clay.tube(
    [
      { y: 0.17, r: 0.048, b: [sh, ft, 0.3] },
      { y: 0.11, r: 0.048, b: [sh, ft, 0.75] },
      { y: 0.075, r: 0.051, b: [ft, ft, 0] },
      { y: 0.04, r: 0.048, b: [ft, ft, 0] },
    ].map((q) => ({ c: [x0, q.y, 0], X: XA, Z: ZA, rx: q.r, rf: q.r * 1.15, rb: q.r * 1.2, b: q.b })),
    { n: lo ? 7 : 10, mid: 0, ...bk },
  );
  const O = [
      [-0.086, 0.012, 0.02],
      [-0.081, 0.033, 0.055],
      [-0.06, 0.044, 0.08],
      [-0.01, 0.047, 0.094],
      [0.035, 0.047, 0.09],
      [0.075, 0.05, 0.072],
      [0.115, 0.055, 0.06],
      [0.155, 0.055, 0.052],
      [0.19, 0.047, 0.043],
      [0.212, 0.031, 0.033],
      [0.221, 0.009, 0.022],
    ],
    fb = (z) => (z < 0.09 ? [ft, ft, 0] : [ft, to, smooth(0.09, 0.14, z)]),
    toe = (z, b) => ({ X: XA, Z: [0, 1, 0], b, c: [x0 + s * 0.006 * smooth(0.02, 0.18, z), 0, z] });
  clay.tube(
    O.map(([z, w, h]) => ({ ...toe(z, fb(z)), rx: w, rf: h, rb: 0.001 })),
    { n: lo ? 7 : 12, mid: F, e: 0.72, ...bk },
  );
  clay.tube(
    O.map(([z, w]) => ({ ...toe(z * 1.02, fb(z)), rx: w + 0.003, rf: 0.016, rb: 0.001 })),
    { n: lo ? 6 : 8, mid: F, e: 0.35, uv: swatch('sole'), k: SURF.rubber },
  );
}

// head pivot is at the base of the skull; the shell is a few percent over life size so it reads from the chase camera
function head(clay, who, level) {
  const lo = level < 1,
    y0 = D.hipY + D.spine + D.chest + D.neckY + D.headY + 0.096,
    z0 = D.neckZ + D.headZ + 0.004,
    n = lo ? 12 : level > 1 ? 26 : 18,
    b = [B.head, B.head, 0],
    S = 0.98,
    H = (y, rx, rf, rb, q = {}) => ({ c: [0, y0 + y * S, z0], X: XA, Z: ZA, rx: rx * S, rf: rf * S, rb: rb * S, b, v: y, ...q });
  if (who.head !== 'open') {
    clay.tube(
      [
        H(-0.1, 0.07, 0.085, 0.07, { ao: 0.15, uv: swatch('black') }),
        H(-0.124, 0.09, 0.118, 0.094, { ao: 0.4, uv: swatch('black'), hard: 1 }),
        H(-0.13, 0.104, 0.14, 0.106, { uv: swatch('black') }),
        H(-0.116, 0.114, 0.158, 0.119, { uv: swatch('black'), hard: 1 }),
        H(-0.115, 0.114, 0.158, 0.119),
        H(-0.085, 0.12, 0.166, 0.132),
        H(-0.05, 0.125, 0.162, 0.143),
        H(0, 0.1285, 0.151, 0.15),
        H(0.045, 0.1265, 0.143, 0.149),
        H(0.08, 0.117, 0.127, 0.14),
        H(0.107, 0.101, 0.105, 0.122),
        H(0.128, 0.077, 0.078, 0.094),
        H(0.142, 0.047, 0.047, 0.058),
        H(0.148, 0.002, 0.002, 0.002),
      ],
      { n, mid: Math.PI, e: 0.95, ch: CH.helmet, k: SURF.gloss },
    );
    // visor with a rubber lip, standing a little proud of the shell
    const V = (y, d, k) => {
        const f = clamp((y + 0.05) / 0.1, 0, 1);
        if (lo) d += 0.005;
        return H(y, mix(0.125, 0.126, f) + d, mix(0.162, 0.142, f) + d, 0.15, { k });
      },
      a = 1.22;
    clay.tube([V(-0.052, -0.002, SURF.rubber), V(-0.05, 0.004, SURF.rubber), V(-0.041, 0.0045, SURF.rubber)], { n: lo ? 8 : 16, from: F - a, to: F + a, mid: 0, e: 0.95, uv: swatch('black'), k: SURF.rubber });
    clay.tube([V(-0.042, 0.003), V(-0.015, 0.0055), V(0.02, 0.0055), V(0.05, 0.003), V(0.052, -0.002)], {
      n: lo ? 8 : 16, from: F - a, to: F + a, mid: 0, e: 0.95, uv: swatch('visor'), k: SURF.visor,
    }); // prettier-ignore
    if (!lo)
      for (const s of [1, -1]) {
        const m = new THREE.Matrix4().makeRotationZ(F).setPosition(s * 0.131 * S, y0 + 0.004, z0 + 0.03);
        clay.solid(new THREE.CylinderGeometry(0.019, 0.021, 0.012, 12), B.head, swatch('black'), SURF.plastic, m);
      }
  } else {
    // half helmet, goggles and a balaclava: chief and fuel crew
    const Y = [[-0.125, 0.062, 0.078, 0.07], [-0.1, 0.074, 0.1, 0.086], [-0.06, 0.088, 0.112, 0.104], [-0.02, 0.095, 0.116, 0.115], [0.03, 0.1, 0.118, 0.12], [0.07, 0.096, 0.11, 0.115]]; // prettier-ignore
    clay.tube(
      Y.map(([y, x, f, r]) => H(y, x, f, r)),
      { n: lo ? 10 : 16, mid: 0, uv: swatch('pale'), k: SURF.cloth, u1: 2 },
    );
    if (!lo) clay.solid(new THREE.SphereGeometry(0.019, 8, 6).scale(0.8, 1.25, 0.8), B.head, swatch('pale'), SURF.cloth, new THREE.Matrix4().setPosition(0, y0 - 0.032, z0 + 0.12));
    const ed = -0.03;
    clay.tube(
      [H(0.028, 0.118, 0.13, 0.15, { ao: 0.4 }), H(0.026, 0.127, 0.142, 0.15, { hard: 1 }), H(0.05, 0.126, 0.14, 0.149), H(0.08, 0.117, 0.126, 0.14), H(0.107, 0.101, 0.105, 0.122), H(0.128, 0.077, 0.078, 0.094), H(0.142, 0.047, 0.047, 0.058), H(0.148, 0.002, 0.002, 0.002)],
      { n, mid: Math.PI, e: 0.95, ch: CH.helmet, k: SURF.gloss },
    ); // prettier-ignore
    // the sides and back come down over the ears
    clay.tube(
      [H(-0.112, 0.108, 0.1, 0.118, { ao: 0.5, hard: 1 }), H(-0.112, 0.118, 0.1, 0.128, {}), H(-0.06, 0.1255, 0.1, 0.142), H(0, 0.1285, 0.1, 0.15), H(0.03, 0.1275, 0.1, 0.15)],
      { n: lo ? 10 : 18, from: Math.PI - 0.42, to: 2 * Math.PI + 0.42, mid: Math.PI, e: 0.95, ch: CH.helmet, k: SURF.gloss },
    ); // prettier-ignore
    const Gg = (y, d, q) => H(y, 0.107 + d, 0.124 + d, 0.1, q);
    clay.tube([Gg(ed - 0.028, 0, { ao: 0.7 }), Gg(ed - 0.026, 0.012, { hard: 1 }), Gg(ed + 0.044, 0.014, { hard: 1 }), Gg(ed + 0.048, 0)], { n: 12, from: F - 1.0, to: F + 1.0, mid: 0, e: 0.95, uv: swatch('black'), k: SURF.rubber });
    clay.tube([Gg(ed - 0.019, 0.013), Gg(ed + 0.01, 0.018), Gg(ed + 0.037, 0.0145)], { n: 12, from: F - 0.86, to: F + 0.86, mid: 0, e: 0.95, uv: swatch('visor'), k: SURF.visor });
    if (!lo) {
      for (const s of [1, -1]) {
        const m = new THREE.Matrix4().makeRotationZ(F).setPosition(s * 0.13 * S, y0 - 0.03, z0 + 0.005);
        clay.solid(new THREE.CylinderGeometry(0.036, 0.041, 0.034, 14), B.head, swatch('black'), SURF.plastic, m);
      }
      // microphone on its boom
      const P = [[0.135, -0.045, 0.02], [0.13, -0.085, 0.085], [0.085, -0.1, 0.135], [0.035, -0.1, 0.15]].map((p) => new THREE.Vector3(p[0] * S, y0 + p[1], z0 + p[2] * S)); // prettier-ignore
      clay.solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 8, 0.0045, 5), B.head, swatch('black'), SURF.plastic);
      clay.solid(new THREE.SphereGeometry(0.014, 8, 6).scale(1.5, 1, 1), B.head, swatch('black'), SURF.rubber, new THREE.Matrix4().setPosition(P[3].x, P[3].y, P[3].z));
    }
  }
}
