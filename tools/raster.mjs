// A tiny software renderer for shape work: draws three.js meshes to a PNG in Node, without waiting for the shared browser.
// import { shot } from './raster.mjs'; shot('out/x.png', [{ g, m, c }], { eye, at, fov, w, h })   m = Matrix4, c = colour if no vertex colours
import * as THREE from 'three';
import { deflateSync } from 'zlib';
import { writeFileSync } from 'fs';
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; };
export function shot(file, list, { eye = [0, 0, -1], at = [0, 0, 0], up = [0, 1, 0], fov = 40, w = 900, h = 500, near = 0.03, sun = [0.35, 0.8, -0.5], ss = 2, bg = [0.62, 0.7, 0.78] } = {}) {
  const W = w * ss, H = h * ss, Z = new Float32Array(W * H).fill(1e9), C = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = y / H; C.set([bg[0] * (1 - t * 0.35), bg[1] * (1 - t * 0.35), bg[2] * (1 - t * 0.35)], (y * W + x) * 3); }
  const cam = new THREE.PerspectiveCamera(fov, w / h, near, 100); cam.position.set(...eye); cam.up.set(...up); cam.lookAt(...at); cam.updateMatrixWorld();
  const VM = cam.matrixWorldInverse, f = 1 / Math.tan((fov * Math.PI) / 360), as = w / h, S = new THREE.Vector3(...sun).normalize(), E = new THREE.Vector3(...eye), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let tris = 0;
  for (const o of list) {
    const g = o.g, P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color, SF = g.attributes.surf, M = o.m || new THREE.Matrix4(), base = new THREE.Color(o.c || '#999'), n = P.count, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), wp = new Float32Array(n * 3), wn = new Float32Array(n * 3);
    nm.getNormalMatrix(M); const flip = M.determinant() < 0;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); wp.set([v.x, v.y, v.z], i * 3); v.applyMatrix4(VM); sz[i] = -v.z; sx[i] = ((v.x * f) / as / -v.z + 1) * 0.5 * W; sy[i] = (1 - (v.y * f) / -v.z) * 0.5 * H; v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); wn.set([v.x, v.y, v.z], i * 3); }
    const I = g.index ? g.index.array : null, m = I ? I.length : n;
    for (let t = 0; t < m; t += 3) {
      const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2; if (sz[a] < near || sz[b] < near || sz[c] < near) continue;
      let ar = (sx[b] - sx[a]) * (sy[c] - sy[a]) - (sx[c] - sx[a]) * (sy[b] - sy[a]); const back = flip ? ar < 0 : ar > 0; if (back && !o.two) continue; if (Math.abs(ar) < 1e-6) continue; tris++;
      const x0 = Math.max(0, Math.floor(Math.min(sx[a], sx[b], sx[c]))), x1 = Math.min(W - 1, Math.ceil(Math.max(sx[a], sx[b], sx[c]))), y0 = Math.max(0, Math.floor(Math.min(sy[a], sy[b], sy[c]))), y1 = Math.min(H - 1, Math.ceil(Math.max(sy[a], sy[b], sy[c])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, u = ((sx[b] - px) * (sy[c] - py) - (sx[c] - px) * (sy[b] - py)) / ar, q = ((sx[c] - px) * (sy[a] - py) - (sx[a] - px) * (sy[c] - py)) / ar, r = 1 - u - q; if (u < 0 || q < 0 || r < 0) continue;
        const iz = u / sz[a] + q / sz[b] + r / sz[c], z = 1 / iz, k = y * W + x; if (z >= Z[k]) continue; Z[k] = z;
        const ua = (u / sz[a]) * z, ub = (q / sz[b]) * z, uc = (r / sz[c]) * z, sg = back ? -1 : 1;
        let nx = (wn[a * 3] * ua + wn[b * 3] * ub + wn[c * 3] * uc) * sg, ny = (wn[a * 3 + 1] * ua + wn[b * 3 + 1] * ub + wn[c * 3 + 1] * uc) * sg, nz = (wn[a * 3 + 2] * ua + wn[b * 3 + 2] * ub + wn[c * 3 + 2] * uc) * sg; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const X = E.x - (wp[a * 3] * ua + wp[b * 3] * ub + wp[c * 3] * uc), Y = E.y - (wp[a * 3 + 1] * ua + wp[b * 3 + 1] * ub + wp[c * 3 + 1] * uc), ZZ = E.z - (wp[a * 3 + 2] * ua + wp[b * 3 + 2] * ub + wp[c * 3 + 2] * uc), vl = Math.hypot(X, Y, ZZ) || 1;
        const hx = X / vl + S.x, hy = Y / vl + S.y, hz = ZZ / vl + S.z, hl = Math.hypot(hx, hy, hz) || 1, d = Math.max(0, nx * S.x + ny * S.y + nz * S.z), ro = SF ? SF.getX(a) : 0.6, sp = d > 0 ? Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hl), 4 + 120 * (1 - ro) ** 2) * (1 - ro) * 0.9 : 0, am = 0.42 + 0.26 * ny, fr = 0.12 * (1 - ro) * (0.6 + 0.4 * ny), gl = SF ? Math.max(0, SF.getW(a)) * 0.0 : 0, ao = SF ? Math.min(1, ((SF.getZ(a) % 1) * ua + (SF.getZ(b) % 1) * ub + (SF.getZ(c) % 1) * uc) * 1.02) : 1;
        const cr = K ? K.getX(a) * ua + K.getX(b) * ub + K.getX(c) * uc : base.r, cg = K ? K.getY(a) * ua + K.getY(b) * ub + K.getY(c) * uc : base.g, cb = K ? K.getZ(a) * ua + K.getZ(b) * ub + K.getZ(c) * uc : base.b, li = am * (0.14 + 0.86 * ao) * 1.25 + (SF ? 0.55 : 1.5) * d * Math.min(1, ao * 3) + gl * 1.5;
        C[k * 3] = cr * li + sp + fr; C[k * 3 + 1] = cg * li + sp + fr; C[k * 3 + 2] = cb * li * 1.02 + sp + fr * 1.1;
      }
    }
  }
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { let q = C[((y * ss + j) * W + x * ss + i) * 3 + c]; s += Math.min(1, q); } s /= ss * ss; raw[y * (w * 3 + 1) + 1 + x * 3 + c] = 255 * (s <= 0.0031308 ? 12.92 * s : 1.055 * Math.pow(s, 1 / 2.4) - 0.055); }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0))]));
  return tris;
}
