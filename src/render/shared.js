import * as THREE from 'three';
export { THREE };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
let seed = 7;
export const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
export const reseed = (n) => {
  seed = n;
};
export const col = (h) => new THREE.Color(h);

// uniforms every wet-aware material reads
export const U = {
  uWet: { value: 0 },
  uLineWet: { value: 0 },
  uFilm: { value: 0 },
  uTime: { value: 0 },
  uRain: { value: 0 },
  uNoise: { value: null },
  uCam: { value: new THREE.Vector3() },
  uNight: { value: 0 },
};

// tileable value noise in four channels: grain, mid fbm, broad fbm, speckle
export function makeNoise(size = 256) {
  const g = (n) => {
    const a = new Float32Array(n * n);
    for (let i = 0; i < a.length; i++) a[i] = rnd();
    return a;
  };
  const layer = (n) => {
    const a = g(n);
    return (u, v) => {
      const x = u * n,
        y = v * n,
        x0 = Math.floor(x),
        y0 = Math.floor(y),
        fx = x - x0,
        fy = y - y0,
        sx = fx * fx * (3 - 2 * fx),
        sy = fy * fy * (3 - 2 * fy),
        q = (i, j) => a[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
      return mix(mix(q(x0, y0), q(x0 + 1, y0), sx), mix(q(x0, y0 + 1), q(x0 + 1, y0 + 1), sx), sy);
    };
  };
  const A = [8, 16, 32, 64, 128].map(layer),
    B = [4, 8, 16, 32].map(layer),
    d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        o = (y * size + x) * 4;
      const m = A[1](u, v) * 0.35 + A[2](u, v) * 0.3 + A[3](u, v) * 0.2 + A[4](u, v) * 0.15,
        b = B[0](u, v) * 0.5 + B[1](u, v) * 0.27 + B[2](u, v) * 0.15 + B[3](u, v) * 0.08;
      d[o] = rnd() * 255;
      d[o + 1] = m * 255;
      d[o + 2] = b * 255;
      const s = rnd();
      d[o + 3] = s > 0.93 ? 255 : s > 0.8 ? 140 : 40 + rnd() * 50;
    }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h, c);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = o.aniso ?? 8;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.canvas = c;
  t.ctx = g;
  return t;
}
// merge simple geometries (position, normal, uv, optional color)
export function merge(list) {
  let nv = 0,
    ni = 0;
  const hasC = list.some((g) => g.attributes.color),
    hasU = list.some((g) => g.attributes.uv);
  for (const g of list) {
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
  }
  const P = new Float32Array(nv * 3),
    N = new Float32Array(nv * 3),
    T = hasU ? new Float32Array(nv * 2) : null,
    C = hasC ? new Float32Array(nv * 3).fill(1) : null,
    I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0,
    k = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    P.set(g.attributes.position.array.subarray(0, g.attributes.position.count * 3), v * 3);
    N.set(g.attributes.normal.array.subarray(0, g.attributes.position.count * 3), v * 3);
    if (T && g.attributes.uv) T.set(g.attributes.uv.array, v * 2);
    if (C && g.attributes.color) C.set(g.attributes.color.array, v * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v;
    else for (let i = 0; i < g.attributes.position.count; i++) I[k++] = i + v;
    v += g.attributes.position.count;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(P, 3));
  o.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (T) o.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  if (C) o.setAttribute('color', new THREE.BufferAttribute(C, 3));
  o.setIndex(new THREE.BufferAttribute(I, 1));
  return o;
}
export function tint(g, c) {
  const k = new THREE.Color(c),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = k.r;
    a[i * 3 + 1] = k.g;
    a[i * 3 + 2] = k.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export const box = (w, h, d, x = 0, y = 0, z = 0, c) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return c !== undefined ? tint(g, c) : g;
};
export const cyl = (r0, r1, h, n = 10, x = 0, y = 0, z = 0, c) => {
  const g = new THREE.CylinderGeometry(r0, r1, h, n);
  g.translate(x, y, z);
  return c !== undefined ? tint(g, c) : g;
};
