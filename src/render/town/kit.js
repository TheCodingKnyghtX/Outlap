// A writer for building geometry. Shapes go straight into typed arrays, so a street of thousands of parts costs
// no objects and ends up as one mesh. Local axes while drawing: x right, y up, z out of the wall towards you.
import { THREE } from '../shared.js';
import { T, REP } from './tiles.js';

const cache = new Map();
// colours are stored as square roots of linear light, which keeps dark tones smooth in 8 bits
export const rgb = (hex) => {
  let c = cache.get(hex);
  if (!c) {
    const k = new THREE.Color(hex);
    cache.set(hex, (c = [Math.sqrt(k.r) * 255, Math.sqrt(k.g) * 255, Math.sqrt(k.b) * 255]));
  }
  return c;
};
export const WHITE = '#ffffff';
const FLAT = [0.35, 0.35, 0.4, 0.4]; // a quiet patch of stucco for plain painted parts

// Everything that is a light source itself: lanterns, bulbs, beacons. One mesh, colours above 1 so that they bloom.
export class Bulbs {
  constructor(night) {
    this.night = night;
    this.p = [];
    this.c = [];
  }
  // a small lantern glass, w wide and h high, four-sided and narrower at the foot
  add(k, x, y, z, w, h, hex, power, day = '#cfd4cc') {
    const c = new THREE.Color(this.night ? hex : day).multiplyScalar(this.night ? power : 1),
      at = (a, b, d) => [k.ox + a * k.c + d * k.s, k.oy + b, k.oz - a * k.s + d * k.c],
      f = w * 0.34,
      e = w * 0.5,
      A = [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ];
    const put = (...v) => {
      for (const q of v) {
        this.p.push(...q);
        this.c.push(c.r, c.g, c.b);
      }
    };
    for (let i = 0; i < 4; i++) {
      const [a, b] = A[i],
        [d, g] = A[(i + 1) % 4],
        p = at(x + a * f, y, z + b * f),
        q = at(x + d * f, y, z + g * f),
        r = at(x + d * e, y + h, z + g * e),
        s = at(x + a * e, y + h, z + b * e);
      put(p, q, r, p, r, s);
    }
  }
  // a flat lamp: corners anticlockwise as seen from the lit side
  quad(k, pts, hex, night, day) {
    const c = new THREE.Color(hex).multiplyScalar(this.night ? night : day),
      P = pts.map(([x, y, z]) => [k.ox + x * k.c + z * k.s, k.oy + y, k.oz - x * k.s + z * k.c]);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.p.push(...P[i]);
      this.c.push(c.r, c.g, c.b);
    }
  }
  mesh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
  }
}

export class Kit {
  constructor(quads = 4096) {
    this.n = 0;
    this.k = 0;
    this.grow(quads * 4, quads * 6);
    this.stack = [];
    this.frame(0, 0, 0, 0);
    this.rough = 0.88;
    this.glow = 0;
    this.self0 = this.self1 = 0; // light of its own, 0 to 1, at the start and end edge of a quad: lit rooms, floodlit walls
  }
  self(a, b = a) {
    this.self0 = a && 128 + a * 127;
    this.self1 = b && 128 + b * 127;
  }
  // floodlight on a wall, only at night
  wash(a, b = a) {
    this.self0 = a * 127;
    this.self1 = b * 127;
  }
  grow(v, i) {
    const up = (a, A, len) => {
      const b = new A(len);
      if (a) b.set(a);
      return b;
    };
    this.P = up(this.P, Float32Array, v * 3);
    this.N = up(this.N, Int8Array, v * 4);
    this.UV = up(this.UV, Float32Array, v * 2);
    this.C = up(this.C, Uint8Array, v * 4);
    this.X = up(this.X, Uint8Array, v * 4);
    this.I = up(this.I, Uint32Array, i);
  }
  frame(x, y, z, yaw) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.yaw = yaw;
    this.c = Math.cos(yaw);
    this.s = Math.sin(yaw);
  }
  // a lamp for the night light map, given in the current frame
  light(x, y, z, color, reach, power) {
    this.lamps?.push({
      x: this.ox + x * this.c + z * this.s,
      y: this.oy + y,
      z: this.oz - x * this.s + z * this.c,
      color,
      reach,
      power,
    });
  }
  // draw inside a frame placed relative to the current one, then come back
  within(x, y, z, yaw, fn) {
    const o = [this.ox, this.oy, this.oz, this.yaw];
    this.frame(this.ox + x * this.c + z * this.s, this.oy + y, this.oz - x * this.s + z * this.c, this.yaw + yaw);
    fn();
    this.frame(...o);
  }
  vert(x, y, z, nx, ny, nz, u, v, c, sh, layer, self) {
    const n = this.n++,
      a = n * 3,
      b = n * 4;
    this.P[a] = this.ox + x * this.c + z * this.s;
    this.P[a + 1] = this.oy + y;
    this.P[a + 2] = this.oz - x * this.s + z * this.c;
    this.N[b] = (nx * this.c + nz * this.s) * 127;
    this.N[b + 1] = ny * 127;
    this.N[b + 2] = (-nx * this.s + nz * this.c) * 127;
    this.UV[n * 2] = u;
    this.UV[n * 2 + 1] = v;
    this.C[b] = Math.min(255, c[0] * sh);
    this.C[b + 1] = Math.min(255, c[1] * sh);
    this.C[b + 2] = Math.min(255, c[2] * sh);
    this.C[b + 3] = 255;
    this.X[b] = layer;
    this.X[b + 1] = this.glow;
    this.X[b + 2] = this.rough * 255;
    this.X[b + 3] = self;
  }
  // corners a b c d anticlockwise as seen from the front, uv as [ua,va, ub,vb, uc,vc, ud,vd]; s0 shades a and b, s1 shades c and d
  quad(a, b, c, d, layer, uv, col, s0 = 1, s1 = s0) {
    if ((this.n + 4) * 3 > this.P.length || this.k + 6 > this.I.length) this.grow((this.P.length / 3) * 2, this.I.length * 2);
    const ux = c[0] - a[0],
      uy = c[1] - a[1],
      uz = c[2] - a[2],
      vx = d[0] - b[0],
      vy = d[1] - b[1],
      vz = d[2] - b[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const n = this.n,
      q = typeof col === 'string' ? rgb(col) : col;
    this.vert(a[0], a[1], a[2], nx, ny, nz, uv[0], uv[1], q, s0, layer, this.self0);
    this.vert(b[0], b[1], b[2], nx, ny, nz, uv[2], uv[3], q, s0, layer, this.self0);
    this.vert(c[0], c[1], c[2], nx, ny, nz, uv[4], uv[5], q, s1, layer, this.self1);
    this.vert(d[0], d[1], d[2], nx, ny, nz, uv[6], uv[7], q, s1, layer, this.self1);
    const I = this.I;
    let k = this.k;
    I[k++] = n;
    I[k++] = n + 1;
    I[k++] = n + 2;
    I[k++] = n;
    I[k++] = n + 2;
    I[k++] = n + 3;
    this.k = k;
  }
  // upright wall facing +z from x0 to x1 and y0 to y1, tiled in metres
  wall(x0, x1, y0, y1, z, layer, col, s0 = 1, s1 = s0) {
    if (x1 - x0 < 0.004 || y1 - y0 < 0.004) return;
    const r = 1 / REP[layer];
    this.quad(
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
      layer,
      [x0 * r, y0 * r, x1 * r, y0 * r, x1 * r, y1 * r, x0 * r, y1 * r],
      col,
      s0,
      s1,
    );
  }
  // a picture (window, door, sign) facing +z
  pic(p, x0, x1, y0, y1, z, col = WHITE, s = 1) {
    this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], p[0], [p[1], p[2], p[3], p[2], p[3], p[4], p[1], p[4]], col, s);
  }
  // an upright strip of a picture, from u0 to u1 of its width, on any four corners: hung cloth and nets
  pleat(p, u0, u1, a, b, c, d, col, s0 = 1, s1 = s0) {
    const x = p[1] + (p[3] - p[1]) * u0,
      y = p[1] + (p[3] - p[1]) * u1;
    this.quad(a, b, c, d, p[0], [x, p[2], y, p[2], y, p[4], x, p[4]], col, s0, s1);
  }
  // sloped or odd surface, tiled in metres along a-b and a-d
  slab(a, b, c, d, layer, col, s0 = 1, s1 = s0) {
    const r = 1 / REP[layer],
      w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * r,
      h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) * r,
      dx = Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) * r,
      o = (w - dx) / 2;
    this.quad(a, b, c, d, layer, [0, 0, w, 0, w - o, h, o, h], col, s0, s1);
  }
  // plain painted quad
  flat(a, b, c, d, col, s0 = 1, s1 = s0) {
    this.quad(a, b, c, d, T.stucco, [FLAT[0], FLAT[1], FLAT[2], FLAT[1], FLAT[2], FLAT[3], FLAT[0], FLAT[3]], col, s0, s1);
  }
  // box; faces left out: any of 'k' back, 'b' bottom, 't' top, 'l' left, 'r' right, 'f' front
  box(x0, x1, y0, y1, z0, z1, col, omit = 'k', layer = -1) {
    const f = (a, b, c, d, s, s1) => (layer < 0 ? this.flat(a, b, c, d, col, s, s1) : this.slab(a, b, c, d, layer, col, s, s1));
    if (!omit.includes('f')) f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 1);
    if (!omit.includes('t')) f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 1);
    if (!omit.includes('b')) f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0.62);
    if (!omit.includes('l')) f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.94);
    if (!omit.includes('r')) f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.94);
    if (!omit.includes('k')) f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0.94);
  }
  // a square bar between two points, t thick
  bar(A, B, t, col) {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      l = Math.hypot(...d) || 1,
      up = Math.abs(d[1]) > l * 0.9 ? [0, 0, 1] : [0, 1, 0];
    let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    const m = Math.hypot(...u);
    u = u.map((v) => (v / m) * t * 0.5);
    const w = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l],
      p = (P, i, j) => [P[0] + u[0] * i + w[0] * j, P[1] + u[1] * i + w[1] * j, P[2] + u[2] * i + w[2] * j];
    for (const [a, b, c, e] of [
      [-1, -1, 1, -1],
      [1, -1, 1, 1],
      [1, 1, -1, 1],
      [-1, 1, -1, -1],
    ])
      this.flat(p(A, c, e), p(A, a, b), p(B, a, b), p(B, c, e), col);
  }
  // turned shape: profile [[radius, height], ...] from bottom to top, n sides, optionally smooth
  lathe(x, z, prof, n, col, layer = -1, a0 = 0) {
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0, c0] = prof[j],
        [r1, y1] = prof[j + 1],
        k = c0 || col;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2,
          b = a0 + ((i + 1) / n) * Math.PI * 2,
          p = (r, y, t) => [x + Math.sin(t) * r, y, z + Math.cos(t) * r];
        if (layer < 0) this.flat(p(r0, y0, a), p(r0, y0, b), p(r1, y1, b), p(r1, y1, a), k);
        else this.slab(p(r0, y0, a), p(r0, y0, b), p(r1, y1, b), p(r1, y1, a), layer, k);
      }
    }
  }
  // smooth the normals of everything written since vertex n0, for round things
  round(n0, fn) {
    for (let i = n0; i < this.n; i++) {
      const v = fn(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]),
        l = Math.hypot(v[0], v[1], v[2]) || 1;
      this.N[i * 4] = (v[0] / l) * 127;
      this.N[i * 4 + 1] = (v[1] / l) * 127;
      this.N[i * 4 + 2] = (v[2] / l) * 127;
    }
  }
  get tris() {
    return this.k / 3;
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(),
      n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.UV.slice(0, n * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true));
    g.setAttribute('tile', new THREE.BufferAttribute(this.X.slice(0, n * 4), 4));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.I.slice(0, this.k) : new Uint16Array(this.I.subarray(0, this.k)), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return new THREE.Mesh(g, mat);
  }
}
