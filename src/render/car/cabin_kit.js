// Parts bin for interiors: rounded boxes, tubes, hoses, knobs, keys, stitching, printed labels, and the shade baked into corners.
// A Kit collects parts, each with a look [colour, roughness, metalness, kind, glow], and turns them into one mesh for the trim
// material plus one for everything printed. frame() lets a panel be laid out as its driver sees it: x right, y up, z towards them.
import { THREE, clamp, mix, merge } from '../shared.js';
import { grid } from './geo.js';
import { join } from '../skin.js';

// how finely round things are cut: 1 at High, less below. Set by whoever builds a car, before the first part.
export const lod = { k: 1 };
export const cut = (n, min) => Math.max(min, Math.round(n * lod.k));
export const V3 = (a) => new THREE.Vector3(...a);
// box with rounded edges: n segments per corner; smooth shading makes even n = 1 read as a real radius
export function rbox(w, h, d, r = 0.004, n = 1) {
  if (lod.k < 0.5) return new THREE.BoxGeometry(w, h, d);
  r = Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5, d / 2 - 1e-5);
  const H = [w / 2, h / 2, d / 2],
    co = H.map((s) => {
      const o = [];
      for (let i = 0; i <= n; i++) o.push(-s + r - r * Math.tan((1 - i / n) * Math.PI * 0.25));
      return [...o, ...o.map((v) => -v).reverse()];
    }),
    P = [],
    N = [],
    I = [],
    m = 2 * n + 2;
  for (let ax = 0; ax < 3; ax++)
    for (const sg of [-1, 1]) {
      const u = (ax + 1) % 3,
        v = (ax + 2) % 3,
        o = P.length / 3;
      for (let i = 0; i < m; i++)
        for (let j = 0; j < m; j++) {
          const p = [0, 0, 0];
          p[ax] = sg * H[ax];
          p[u] = co[u][i];
          p[v] = co[v][j];
          const c = p.map((q, k) => clamp(q, -H[k] + r, H[k] - r)),
            e = p.map((q, k) => q - c[k]),
            l = Math.hypot(...e);
          P.push(c[0] + (e[0] / l) * r, c[1] + (e[1] / l) * r, c[2] + (e[2] / l) * r);
          N.push(e[0] / l, e[1] / l, e[2] / l);
        }
      for (let i = 0; i < m - 1; i++)
        for (let j = 0; j < m - 1; j++) {
          const a = o + i * m + j;
          if (sg > 0) I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
          else I.push(a, a + 1, a + m, a + 1, a + m + 1, a + m);
        }
    }
  return build(P, N, I);
}
function build(P, N, I) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  if (!N) g.computeVertexNormals();
  return g;
}
// round pipe along points; r may be a function of 0..1 (hoses, tapered horns)
export function pipe(pts, r = 0.01, n = 24, m = 8, closed = false) {
  n = cut(n, 2);
  m = cut(m, 5);
  const c = new THREE.CatmullRomCurve3(pts.map(V3), closed, 'centripetal'),
    f = c.computeFrenetFrames(n, closed),
    P = [],
    N = [],
    I = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = c.getPointAt(t),
      R = typeof r === 'function' ? r(t) : r,
      a = f.normals[i],
      b = f.binormals[i];
    for (let j = 0; j <= m; j++) {
      const q = (j / m) * Math.PI * 2,
        x = Math.cos(q),
        y = Math.sin(q),
        nx = a.x * x + b.x * y,
        ny = a.y * x + b.y * y,
        nz = a.z * x + b.z * y;
      P.push(p.x + nx * R, p.y + ny * R, p.z + nz * R);
      N.push(nx, ny, nz);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const o = i * (m + 1) + j;
      I.push(o, o + 1, o + m + 1, o + 1, o + m + 2, o + m + 1);
    }
  return build(P, N, I);
}
// turned part from a profile [[radius, height]...], axis along +z (towards the driver in a frame). Edges sharper than 35 degrees stay crisp.
export function turned(prof, seg = 20) {
  seg = cut(seg, 7);
  const P = [],
    N = [],
    I = [];
  const nor = prof.slice(1).map(([r, z], i) => {
    const dr = r - prof[i][0],
      dz = z - prof[i][1],
      l = Math.hypot(dr, dz) || 1;
    return [dz / l, -dr / l];
  });
  const rows = [];
  prof.forEach(([r, z], i) => {
    const a = nor[i - 1],
      b = nor[i];
    if (a && b && a[0] * b[0] + a[1] * b[1] < 0.82) rows.push([r, z, a], [r, z, b, true]);
    else {
      const n = a && b ? [a[0] + b[0], a[1] + b[1]] : a || b,
        l = Math.hypot(...n) || 1;
      rows.push([r, z, [n[0] / l, n[1] / l]]);
    }
  });
  for (const [r, z, n] of rows)
    for (let j = 0; j <= seg; j++) {
      const q = (j / seg) * Math.PI * 2,
        c = Math.cos(q),
        s = Math.sin(q);
      P.push(c * r, s * r, z);
      N.push(c * n[0], s * n[0], n[1]);
    }
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i + 1][3]) continue;
    for (let j = 0; j < seg; j++) {
      const o = i * (seg + 1) + j,
        w = seg + 1;
      I.push(o, o + 1, o + w, o + 1, o + w + 1, o + w);
    }
  }
  return build(P, N, I);
}
// flat plate cut from an outline [[x, y]...] with a small bevel; holes: more outlines
export function plate(pts, depth = 0.004, bevel = 0.001, holes = [], curve = 0) {
  if (curve) curve = cut(curve, 10);
  if (lod.k < 0.5) bevel = 0;
  const path = (S, q) => {
      if (curve) {
        const c = new THREE.SplineCurve([...q, q[0]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(curve);
        S.setFromPoints(c.slice(0, -1));
      } else S.setFromPoints(q.map(([x, y]) => new THREE.Vector2(x, y)));
      return S;
    },
    s = path(new THREE.Shape(), pts);
  for (const h of holes) s.holes.push(path(new THREE.Path(), h));
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(1e-4, depth - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
  });
  g.translate(0, 0, bevel - depth / 2);
  const o = build([...g.attributes.position.array], [...g.attributes.normal.array], [...Array(g.attributes.position.count).keys()]);
  g.dispose();
  return o;
}
export const circle = (r, n = 20, x = 0, y = 0) =>
  Array.from({ length: cut(n, 6) }, (_, i, m = cut(n, 6)) => [x + Math.cos((i / m) * 6.2832) * r, y + Math.sin((i / m) * 6.2832) * r]);
export const rrect = (w, h, r, n = 4, x = 0, y = 0) => {
  n = cut(n, 1);
  const o = [];
  for (let c = 0; c < 4; c++)
    for (let i = 0; i <= n; i++) {
      const a = (c + i / n) * Math.PI * 0.5;
      o.push([x + (c === 0 || c === 3 ? 1 : -1) * (w / 2 - r) + Math.cos(a) * r, y + (c < 2 ? 1 : -1) * (h / 2 - r) + Math.sin(a) * r]);
    }
  return o;
};
// stitches along points: short proud threads
export function stitches(pts, { pitch = 0.0062, len = 0.0042, r = 0.00075, up = [0, 1, 0] } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(V3), false, 'centripetal'),
    n = Math.max(2, Math.round(c.getLength() / pitch)),
    P = [],
    N = [],
    I = [],
    u = V3(up),
    a = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      p = c.getPointAt(t),
      d = c.getTangentAt(t),
      s = a.crossVectors(d, u).normalize().clone(),
      w = s.clone().cross(d);
    const o = P.length / 3;
    // a little roof: two ends down, a raised middle
    for (const [l, h] of [
      [-0.5, 0],
      [-0.25, 1],
      [0.25, 1],
      [0.5, 0],
    ])
      for (const [k, q] of [
        [-1, 0],
        [0, 1],
        [1, 0],
      ]) {
        P.push(
          p.x + d.x * l * len + s.x * k * r + w.x * h * q * r,
          p.y + d.y * l * len + s.y * k * r + w.y * h * q * r,
          p.z + d.z * l * len + s.z * k * r + w.z * h * q * r,
        );
        N.push(s.x * k * 0.8 + w.x * 0.6, s.y * k * 0.8 + w.y * 0.6, s.z * k * 0.8 + w.z * 0.6);
      }
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 2; k++) {
        const e = o + j * 3 + k;
        I.push(e, e + 3, e + 1, e + 1, e + 3, e + 4);
      }
  }
  return build(P, N, I);
}
// skin through rows of points. Its front turns towards the point `to` (the middle of the cabin unless told otherwise),
// or away from it when out is true.
export function surface(rows, { to = [0.1, 0.95, -0.25], out = false } = {}) {
  const g = grid(rows, (r, c) => [c, r], null, false).a,
    P = g.attributes.position,
    N = g.attributes.normal;
  let d = 0;
  for (let i = 0; i < P.count; i++)
    d += N.getX(i) * (to[0] - P.getX(i)) + N.getY(i) * (to[1] - P.getY(i)) + N.getZ(i) * (to[2] - P.getZ(i));
  if (d > 0 === out) {
    const I = g.index.array;
    for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
    for (let i = 0; i < N.array.length; i++) N.array[i] *= -1;
  }
  return g;
}

// car space frame seen from the driver's seat: x right, y up, z towards the driver, turned by yaw (to the right) and leaned back by tilt
export const frame = (pos, yaw = 0, tilt = 0, roll = 0) =>
  new THREE.Matrix4()
    .makeRotationY(Math.PI + yaw)
    .multiply(new THREE.Matrix4().makeRotationX(-tilt))
    .multiply(new THREE.Matrix4().makeRotationZ(roll))
    .setPosition(...pos);

export class Kit {
  constructor(atlas) {
    this.trim = [];
    this.print = [];
    this.stack = [new THREE.Matrix4()];
    this.atlas = atlas;
  }
  // everything added inside fn is placed in frame m
  in(m, fn) {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn();
    this.stack.pop();
    return this;
  }
  get m() {
    return this.stack[this.stack.length - 1];
  }
  add(g, look, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (lod.k < 0.5 && !(look[4] < -0.5)) {
      // too small to see on a phone
      g.computeBoundingSphere();
      if (g.boundingSphere.radius < 0.0125) return g;
    }
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    if (x || y || z) g.translate(x, y, z);
    g.applyMatrix4(this.m);
    if (g.attributes.uv) g.deleteAttribute('uv');
    g.look = look;
    this.trim.push(g);
    return g;
  }
  // printed or lit label, w by h metres, on the frame's z = 0 plane. draw(ctx, w, h) paints it; glow: how bright at night
  label(draw, w, h, x = 0, y = 0, z = 0.0003, { glow = 0, rz = 0, res = 3200, key, rx = 0, ry = 0 } = {}) {
    if (lod.k < 0.5) {
      if (w * h < 0.0006) return null;
      res *= 0.5;
    }
    const a = this.atlas.put(draw, w * res, h * res, key),
      g = new THREE.PlaneGeometry(w, h),
      U = g.attributes.uv;
    for (let i = 0; i < 4; i++) U.setXY(i, mix(a[0], a[2], U.getX(i)), mix(a[1], a[3], U.getY(i)));
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z).applyMatrix4(this.m);
    g.look = ['#ffffff', 0.6, 0, 0, glow];
    this.print.push(g);
    return g;
  }
  static finish(list, bake) {
    const o = list.map((g) => {
      const n = g.attributes.position.count,
        l = g.look,
        k = new THREE.Color(l[0][0] === '@' ? '#ffffff' : l[0]),
        C = new Float32Array(n * 3),
        S = new Float32Array(n * 4),
        ao = bake && !l.free ? bake(g) : null;
      for (let i = 0; i < n; i++) {
        C[i * 3] = k.r;
        C[i * 3 + 1] = k.g;
        C[i * 3 + 2] = k.b;
        S[i * 4] = l[1] ?? 0.8;
        S[i * 4 + 1] = l[2] ?? 0;
        S[i * 4 + 2] = (l[3] ?? 0) + (ao ? ao[i] : 1) * 0.97 + 0.01;
        S[i * 4 + 3] = l[4] ?? 0;
      }
      g.setAttribute('color', new THREE.BufferAttribute(C, 3));
      g.setAttribute('surf', new THREE.BufferAttribute(S, 4));
      return g;
    });
    const g = join(o),
      tones = [];
    let v = 0;
    for (const k of o) {
      const n = k.attributes.position.count;
      if (k.look[0][0] === '@') tones.push([v, v + n, k.look[0].slice(1)]);
      v += n;
      k.dispose();
    }
    g.userData.tones = tones;
    return g;
  }
}

// Looks whose colour is '@a', '@b', '@base' or '@trim' follow the livery
export function repaintLooks(g, L) {
  const C = g.attributes.color,
    k = new THREE.Color();
  for (const [a, b, name] of g.userData.tones || []) {
    k.set(name === 'trim' ? L.trim || L.a : L[name] || L.a);
    for (let i = a; i < b; i++) C.setXYZ(i, k.r, k.g, k.b);
    C.needsUpdate = true;
  }
}

// shared sheet for labels, packed in rows
export class Atlas {
  constructor(size = 1024) {
    const c = (this.c = document.createElement('canvas'));
    c.width = c.height = this.n = size;
    this.g = c.getContext('2d');
    this.x = this.y = 2;
    this.h = 0;
    this.keys = {};
    this.tx = new THREE.CanvasTexture(c);
    this.tx.colorSpace = THREE.SRGBColorSpace;
    this.tx.anisotropy = 8;
  }
  put(draw, w, h, key) {
    if (key && this.keys[key]) return this.keys[key];
    w = Math.ceil(w);
    h = Math.ceil(h);
    if (this.x + w + 2 > this.n) {
      this.x = 2;
      this.y += this.h + 3;
      this.h = 0;
    }
    if (this.y + h > this.n) {
      console.warn('label sheet is full');
      return [0, 0, 0.01, 0.01];
    }
    const g = this.g;
    g.save();
    g.translate(this.x, this.y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    draw(g, w, h);
    g.restore();
    const n = this.n,
      r = [(this.x + 0.5) / n, 1 - (this.y + h - 0.5) / n, (this.x + w - 0.5) / n, 1 - (this.y + 0.5) / n];
    this.x += w + 3;
    this.h = Math.max(this.h, h);
    if (key) this.keys[key] = r;
    return r;
  }
}
export const text =
  (s, { c = '#e9e7de', size = 0.62, w = 700, bg, stretch = 1 } = {}) =>
  (g, W, H) => {
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
    }
    g.fillStyle = c;
    const L = String(s).split('\n');
    let f = (H * size) / L.length;
    g.font = `${w} ${f}px Archivo, Arial`;
    const m = Math.max(...L.map((l) => g.measureText(l).width));
    if (m > W * 0.94) {
      f *= (W * 0.94) / m;
      g.font = `${w} ${f}px Archivo, Arial`;
    }
    L.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (L.length - 1) / 2) * f * 1.12 + f * 0.04));
  };

// How much sky each vertex sees. solids: geometries that block light (roof, doors, dash...), boxed into a coarse grid.
export function shadeBaker(solids, { cell = 0.028, rays = 12, reach = 1.4 } = {}) {
  const lo = [-0.95, 0.1, -1.5],
    hi = [0.95, 1.35, 1.0],
    n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell)),
    F = new Uint8Array(n[0] * n[1] * n[2]),
    at = (x, y, z) => {
      const i = ((x - lo[0]) / cell) | 0,
        j = ((y - lo[1]) / cell) | 0,
        k = ((z - lo[2]) / cell) | 0;
      return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : i + n[0] * (j + n[1] * k);
    };
  for (const g of solids) {
    const P = g.attributes.position.array,
      I = g.index ? g.index.array : null,
      m = I ? I.length : P.length / 3;
    for (let t = 0; t < m; t += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => (I ? I[t + q] : t + q) * 3),
        l = Math.max(
          Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]),
          Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]),
          Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2]),
        ),
        s = Math.min(80, Math.max(1, Math.ceil(l / (cell * 0.7))));
      for (let i = 0; i <= s; i++)
        for (let j = 0; j <= s - i; j++) {
          const u = i / s,
            v = j / s,
            w = 1 - u - v,
            k = at(P[a] * w + P[b] * u + P[c] * v, P[a + 1] * w + P[b + 1] * u + P[c + 1] * v, P[a + 2] * w + P[b + 2] * u + P[c + 2] * v);
          if (k >= 0) F[k] = 1;
        }
    }
  }
  const D = [];
  for (let i = 0; i < rays; i++) {
    const u = (i + 0.5) / rays,
      a = i * 2.39996,
      r = Math.sqrt(u);
    D.push([Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]);
  }
  const memo = new Map();
  return (g, M) => {
    // M: where the part sits in the car, when it is not laid out in car space
    // a small part (a screw, a key) gets one place and only a few directions, which saves most of the work
    const q0 = M ? g.clone().applyMatrix4(M) : g,
      B = (q0.computeBoundingSphere(), q0.boundingSphere),
      small = B.radius < 0.02,
      nq = small ? 1 : 2,
      P = q0.attributes.position.array,
      N = q0.attributes.normal.array,
      m = P.length / 3,
      o = new Float32Array(m);
    for (let i = 0; i < m; i++) {
      const x = small ? B.center.x : P[i * 3],
        y = small ? B.center.y : P[i * 3 + 1],
        z = small ? B.center.z : P[i * 3 + 2],
        nx = N[i * 3],
        ny = N[i * 3 + 1],
        nz = N[i * 3 + 2],
        // spots within about 18 mm that face the same way share one answer
        key =
          ((((Math.round(x * 55) + 100) * 256 + Math.round(y * 55) + 40) * 512 + Math.round(z * 55) + 200) * 8 + Math.round(nx * nq) + 3) *
            64 +
          (Math.round(ny * nq) + 3) * 8 +
          Math.round(nz * nq) +
          3;
      let v = memo.get(key);
      if (v === undefined) {
        // axes across the normal
        const ax = Math.abs(nx) < 0.7 ? [1, 0, 0] : [0, 1, 0],
          tx = ny * ax[2] - nz * ax[1],
          ty = nz * ax[0] - nx * ax[2],
          tz = nx * ax[1] - ny * ax[0],
          l = 1 / (Math.hypot(tx, ty, tz) || 1),
          ux = tx * l,
          uy = ty * l,
          uz = tz * l,
          wx = ny * uz - nz * uy,
          wy = nz * ux - nx * uz,
          wz = nx * uy - ny * ux;
        let s = 0,
          tot = 0;
        for (const d of D) {
          const dx = ux * d[0] + wx * d[1] + nx * d[2],
            dy = uy * d[0] + wy * d[1] + ny * d[2],
            dz = uz * d[0] + wz * d[1] + nz * d[2],
            w = 0.55 + 0.45 * dy; // more light comes from above
          tot += w;
          let q = cell * 1.75,
            hit = 0;
          for (; q < reach; q += cell * (q < 0.25 ? 0.8 : 1.5)) {
            const k = at(x + dx * q, y + dy * q, z + dz * q);
            if (k < 0) break;
            if (F[k]) {
              hit = 1;
              break;
            }
          }
          // something far away darkens less: it is lit itself
          s += w * (hit ? 0.34 * smoothstep(0.1, 1.1, q) : 1);
        }
        v = s / tot;
        memo.set(key, v);
      }
      o[i] = v;
    }
    return o;
  };
}
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export { merge };
