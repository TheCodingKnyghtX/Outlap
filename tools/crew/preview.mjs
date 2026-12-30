// Quick look at the crew without a browser: skins the real geometry in node and draws it with a small software rasteriser.
// node tools/crew/preview.mjs <scene.mjs> <out.png>   scene exports { size, views: [{ eye, at, fov, setup(api) }] }
import { buildSync } from 'esbuild';
import { deflateSync } from 'zlib';
import { writeFileSync } from 'fs';
import { pathToFileURL } from 'url';
import path from 'path';
const root = path.resolve(import.meta.dirname, '../..');
const BUNDLE = `/tmp/crew_preview_${process.pid}.mjs`;
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) }), style: {} }) };
buildSync({ stdin: { contents: `export * from './src/render/crew/figure.js'; export * from './src/render/crew/rig.js'; export * from './src/render/crew/cast.js'; export * from './src/render/crew/poses.js'; export * from './src/render/crew/suit.js'; export { PitCrew } from './src/render/crew.js'; export { buildCar, LIVERIES } from './src/render/carmesh.js'; export { CARS, COMPOUNDS } from './src/sim/cars.js'; export { THREE } from './src/render/shared.js';`, resolveDir: root }, bundle: true, format: 'esm', outfile: BUNDLE, logLevel: 'error', external: [] });
const C = await import(BUNDLE);
const scene = (await import(pathToFileURL(path.resolve(process.argv[2])))).default, out = process.argv[3] || '/tmp/preview.png';
const [W, H] = scene.size || [1100, 620], SS = 2, w = W * SS, h = H * SS;
// flat colours for the paint charts, close enough to judge shape
const SWN = 'base a b black dark pale glove boot sole visor steel red yellow orange green grey hose white skin hair lampR lampA lampG tape'.split(' ');
const FL = { base: '#123c4e', a: '#f2c11d', b: '#eef0ea', black: '#101417', dark: '#232b31', pale: '#dcd9cf', glove: '#1b2126', boot: '#15191c', sole: '#b9b6ab', visor: '#10151b', steel: '#b4babd', red: '#c12a1d', yellow: '#f2c11d', orange: '#e0691c', green: '#1f8a4c', grey: '#6d777d', hose: '#1d2226', white: '#eef0ea', skin: '#b98262', hair: '#2c211b', lampR: '#ff2a1a', lampA: '#ffa21a', lampG: '#33ff7a', tape: '#c4c9cc' };
const rgb = (s) => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);
const pick = (u, v) => {
  const x = u * 1024, y = (1 - v) * 1024;
  if (x >= 748 && y >= 836 && y < 884) return FL[SWN[Math.floor((x - 748) / 23) + 12 * Math.floor((y - 836) / 24)]] || '#ff00ff';
  if (y < 484) { const yy = 1.53 - (y / 480) * 0.7; return yy > 1.37 ? FL.a : (x % 512 < 30 || x % 512 > 482) && yy < 1.04 ? FL.a : FL.base; }
  if (x < 324) return y < 484 + 155 ? FL.a : y > 950 ? '#0c2a38' : FL.base;
  if (x < 748) return Math.abs(x - 534) < 24 ? FL.a : FL.base;
  if (y < 676) return y > 620 ? FL.base : FL.a;
  return FL.yellow;
};
const img = new Float32Array(w * h * 3), Z = new Float32Array(w * h);
const views = scene.views, cols = scene.cols || views.length, rows = Math.ceil(views.length / cols), vw = Math.floor(w / cols), vh = Math.floor(h / rows);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
function solids(o, proj, X0, Y0, eye) {
  const g = o.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, mt = Array.isArray(o.material) ? o.material[0] : o.material, col = mt.map && !mt.isMeshBasicMaterial ? rgb('#1b5870') : [mt.color?.r ?? 0.5, mt.color?.g ?? 0.5, mt.color?.b ?? 0.5];
  if (mt.transparent && mt.opacity < 0.9 || mt.isMeshBasicMaterial) return;
  const e = o.matrixWorld.elements, q = [], w3 = [];
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), p = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; w3.push(p); q.push(proj(p)); }
  for (let t = 0; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (I ? I.array[t + k] : t + k)), A = q[a], B = q[b], C2 = q[c], ar = (B[0] - A[0]) * (C2[1] - A[1]) - (B[1] - A[1]) * (C2[0] - A[0]);
    if (Math.abs(ar) < 1e-6 || A[2] < 0.05 || B[2] < 0.05 || C2[2] < 0.05 || (ar > 0 && mt.side !== 2)) continue;
    const nn = norm(cross(sub(w3[b], w3[a]), sub(w3[c], w3[a]))), sg = dot(nn, sub(eye, w3[a])) < 0 ? -1 : 1, df = Math.max(0, sg * dot(nn, SUN)) * 1.5 + 0.35 + 0.2 * sg * nn[1];
    for (let y = Math.max(Y0, Math.floor(Math.min(A[1], B[1], C2[1]))); y <= Math.min(Y0 + vh - 1, Math.ceil(Math.max(A[1], B[1], C2[1]))); y++) for (let x = Math.max(X0, Math.floor(Math.min(A[0], B[0], C2[0]))); x <= Math.min(X0 + vw - 1, Math.ceil(Math.max(A[0], B[0], C2[0]))); x++) {
      const w0 = ((B[0] - x) * (C2[1] - y) - (B[1] - y) * (C2[0] - x)) / ar, w1 = ((C2[0] - x) * (A[1] - y) - (C2[1] - y) * (A[0] - x)) / ar, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * A[2] + w1 * B[2] + w2 * C2[2], k = y * w + x; if (z > Z[k]) continue; Z[k] = z; for (let i = 0; i < 3; i++) img[k * 3 + i] = col[i] * df;
    }
  }
}
const SUN = norm([0.45, 0.75, 0.5]);
Z.fill(1e9);
views.forEach((V, vi) => {
  const X0 = (vi % cols) * vw, Y0 = Math.floor(vi / cols) * vh, meshes = V.setup(C), f = norm(sub(V.at, V.eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), k = vh / 2 / Math.tan(((V.fov || 40) * Math.PI) / 360);
  const proj = (p) => { const d = sub(p, V.eye), z = dot(d, f); return [X0 + vw / 2 + (dot(d, r) / z) * k, Y0 + vh / 2 - (dot(d, u) / z) * k, z]; };
  for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) { // floor with a half metre grid
    const d = [0, 1, 2].map((i) => f[i] + (r[i] * (x - vw / 2)) / k - (u[i] * (y - vh / 2)) / k), o = ((Y0 + y) * w + X0 + x) * 3; let c = [0.42, 0.52, 0.62];
    if (d[1] < -1e-4) { const t = -V.eye[1] / d[1], px = V.eye[0] + d[0] * t, pz = V.eye[2] + d[2] * t, g = (((px % 0.5) + 0.5) % 0.5 < 0.012 || ((pz % 0.5) + 0.5) % 0.5 < 0.012) && t < 14 ? 0.72 : 1; c = [0.16 * g, 0.165 * g, 0.17 * g]; Z[(Y0 + y) * w + X0 + x] = t; }
    img.set(c, o);
  }
  for (const m0 of meshes) {
    let m = m0;
    if (m0.object) { m0.object.updateMatrixWorld(true); m0.object.traverse((o) => { let v = o; while (v && v.visible) v = v.parent; if (o.isMesh && !v && !o.isSkinnedMesh) solids(o, proj, X0, Y0, V.eye); }); continue; }
    if (m.visible === false) continue;
    const g = m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, T = g.attributes.uv.array, A = g.attributes.color.array, K = g.attributes.surf.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, B = m.skeleton.boneMatrices, n = P.length / 3, S = new Float32Array(n * 3), Q = new Float32Array(n * 3), NN = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const p = [0, 0, 0], q = [0, 0, 0];
      for (let j = 0; j < 2; j++) { const wt = SW[i * 4 + j] / 255; if (!wt) continue; const o = SI[i * 4 + j] * 16; for (let a = 0; a < 3; a++) { p[a] += wt * (B[o + a] * P[i * 3] + B[o + 4 + a] * P[i * 3 + 1] + B[o + 8 + a] * P[i * 3 + 2] + B[o + 12 + a]); q[a] += wt * (B[o + a] * N[i * 4] + B[o + 4 + a] * N[i * 4 + 1] + B[o + 8 + a] * N[i * 4 + 2]); } }
      Q.set(p, i * 3); NN.set(norm(q), i * 3); S.set(proj(p), i * 3);
    }
    const I = g.index.array;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2], ax = S[a * 3], ay = S[a * 3 + 1], bx = S[b * 3], by = S[b * 3 + 1], cx = S[c * 3], cy = S[c * 3 + 1], ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (ar >= 0 || S[a * 3 + 2] < 0.05 || S[b * 3 + 2] < 0.05 || S[c * 3 + 2] < 0.05) continue; // back faces
      const col = rgb(pick((T[a * 2] + T[b * 2] + T[c * 2]) / 3, (T[a * 2 + 1] + T[b * 2 + 1] + T[c * 2 + 1]) / 3));
      for (let y = Math.max(Y0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(Y0 + vh - 1, Math.ceil(Math.max(ay, by, cy))); y++)
        for (let x = Math.max(X0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(X0 + vw - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
          const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / ar, w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / ar, w2 = 1 - w0 - w1;
          if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
          const z = w0 * S[a * 3 + 2] + w1 * S[b * 3 + 2] + w2 * S[c * 3 + 2], o = y * w + x;
          if (z > Z[o]) continue; Z[o] = z;
          const nn = norm([0, 1, 2].map((i) => w0 * NN[a * 3 + i] + w1 * NN[b * 3 + i] + w2 * NN[c * 3 + i])), pp = [0, 1, 2].map((i) => w0 * Q[a * 3 + i] + w1 * Q[b * 3 + i] + w2 * Q[c * 3 + i]), ao = (w0 * A[a * 4] + w1 * A[b * 4] + w2 * A[c * 4]) / 255, e = norm(sub(V.eye, pp)), hh = norm([SUN[0] + e[0], SUN[1] + e[1], SUN[2] + e[2]]), ro = K[a * 4] / 255;
          const df = Math.max(0, dot(nn, SUN)) * 1.7 * ao + (0.35 + 0.25 * nn[1]) * ao, spc = Math.pow(Math.max(0, dot(nn, hh)), 2 / (ro * ro * ro + 0.002)) * (1 - ro) * 0.9;
          for (let i = 0; i < 3; i++) img[o * 3 + i] = col[i] * df + spc;
        }
    }
  }
});
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let i = 0; i < 3; i++) { let s = 0; for (let j = 0; j < SS; j++) for (let k = 0; k < SS; k++) s += img[((y * SS + j) * w + x * SS + k) * 3 + i]; s /= SS * SS; raw[y * (W * 3 + 1) + 1 + x * 3 + i] = Math.min(255, 255 * Math.pow(s / (1 + s * 0.25), 1 / 2.2)); }
const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
const ch = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, hd = Buffer.alloc(13);
hd.writeUInt32BE(W); hd.writeUInt32BE(H, 4); hd.set([8, 2, 0, 0, 0], 8);
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', deflateSync(raw)), ch('IEND', Buffer.alloc(0))]));
console.log(out);
