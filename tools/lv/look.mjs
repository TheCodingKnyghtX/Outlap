// Look at designs on the car in Node, without the browser: node tools/lv/look.mjs ids=lap,contour car=gt view=chase,front out=/tmp/x.png [num=27] [flat=1]
// Good for shape and layout. Light and lettering are close, not exact: check the final look with tools/sc/liveries_sheet.mjs.
import * as THREE from 'three';
import { writeFileSync, readFileSync, mkdirSync } from 'fs';
import { execFileSync } from 'child_process';
import { svgCanvas } from './svgcanvas.mjs';
const dud = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => dud), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => dud }) };
const { buildCar } = await import('../../src/render/carmesh.js'), { paintMap, inkPanels } = await import('../../src/render/car/sheet.js'), { LIVERIES, paintCar, liveryOf } = await import('../../src/render/car/liveries.js'), { CARS } = await import('../../src/sim/cars.js');
const o = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), tmp = '/tmp/lv/look'; mkdirSync(tmp, { recursive: true });
const V = {
  gt: { chase: [[0.5, 2.1, -6.3], [0, 0.85, 0], 32], front: [[4.4, 1.7, 4.6], [0, 0.5, 0.1], 36], side: [[7.6, 0.9, 0], [0, 0.6, 0], 36], rear: [[3.9, 1.7, -4.7], [0, 0.55, -0.2], 38], top: [[0.01, 7, 0], [0, 0, 0], 40] },
  formula: { chase: [[0.5, 1.95, -5.9], [0, 0.55, 0], 32], front: [[3.6, 1.9, 5], [0, 0.35, 0.4], 38], side: [[7, 1.1, 0.2], [0, 0.45, 0.2], 38], rear: [[3.6, 1.7, -4.4], [0, 0.4, 0], 40], top: [[0.01, 7, 0.2], [0, 0, 0.2], 42] },
};
const w = +(o.w || 560), h = +(o.h || 330), ss = 2, imgs = [];
function pixels(svg, W, H) { writeFileSync(tmp + '/a.svg', svg); execFileSync('rsvg-convert', ['--unlimited', '-w', W, '-h', H, '-o', tmp + '/a.png', tmp + '/a.svg']); execFileSync('convert', [tmp + '/a.png', '-depth', '8', 'rgba:' + tmp + '/a.raw']); return readFileSync(tmp + '/a.raw'); }
const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
for (const car of (o.car || 'gt').split(',')) {
  const map = paintMap(car), m = buildCar(CARS[car], { level: 2 }), sp = CARS[car];
  m.wheels.forEach((q, k) => { q.position.set(((k % 2 ? -1 : 1) * (k < 2 ? sp.trackF : sp.trackR)) / 2, k < 2 ? sp.wheel.rF : sp.wheel.rR, k < 2 ? sp.a : -sp.b); });
  m.root.updateMatrixWorld(true); m.driver.visible = true;
  for (const id of o.ids ? o.ids.split(',') : LIVERIES.map((l) => l.id)) {
    const L = liveryOf(id, car), g = svgCanvas(map.w, map.h); paintCar(g, L, car, o.num || '27', map); inkPanels(g, car);
    const T = { d: pixels(g.svg(), map.w, map.h), w: map.w, h: map.h }; if (o.flat) { const f = `${tmp}/flat_${car}_${id}.png`; execFileSync('convert', [tmp + '/a.png', '-resize', '1120x', f]); imgs.push(f); continue; }
    m.M.solid.color.set(L.sill || L.base); m.M.acc.color.set(L.a); m.M.helmet?.color.set(L.b);
    for (const v of (o.view || 'chase').split(',')) { const f = `${tmp}/${car}_${id}_${v}.png`; draw(m, T, f, ...(V[car] || V.gt)[v]); imgs.push(f); }
  }
}
function draw(m, T, file, eye, at, fov) {
  const W = w * ss, H = h * ss, Z = new Float32Array(W * H).fill(1e9), C = new Float32Array(W * H * 3), cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 100); cam.position.set(...eye); cam.lookAt(...at); cam.updateMatrixWorld();
  const f = 1 / Math.tan((fov * Math.PI) / 360), as = w / h, S = new THREE.Vector3(0.45, 0.8, -0.35).normalize(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = y / H < 0.24; C.set(s ? [0.5, 0.62, 0.72] : [0.09, 0.095, 0.1], (y * W + x) * 3); }
  m.root.traverse((o) => {
    if (!o.isMesh || !o.visible) return; const mt = o.material; if (mt.transparent && mt.opacity < 0.2) return; if (mt.side === THREE.BackSide) return;
    const G = o.geometry, P = G.attributes.position, N = G.attributes.normal, UV = G.attributes.uv, K = mt.vertexColors && G.attributes.color, paint = mt === m.M.paint, base = mt.color || new THREE.Color('#888'), n = P.count, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), wn = new Float32Array(n * 3);
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse); sz[i] = -v.z; sx[i] = ((v.x * f) / as / -v.z + 1) * 0.5 * W; sy[i] = (1 - (v.y * f) / -v.z) * 0.5 * H; v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); wn.set([v.x, v.y, v.z], i * 3); }
    const I = G.index?.array, cnt = I ? I.length : n;
    for (let t = 0; t < cnt; t += 3) {
      const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2; if (sz[a] < 0.05 || sz[b] < 0.05 || sz[c] < 0.05) continue;
      const ar = (sx[b] - sx[a]) * (sy[c] - sy[a]) - (sx[c] - sx[a]) * (sy[b] - sy[a]); if ((ar > 0 && mt.side !== THREE.DoubleSide) || Math.abs(ar) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(sx[a], sx[b], sx[c]))), x1 = Math.min(W - 1, Math.ceil(Math.max(sx[a], sx[b], sx[c]))), y0 = Math.max(0, Math.floor(Math.min(sy[a], sy[b], sy[c]))), y1 = Math.min(H - 1, Math.ceil(Math.max(sy[a], sy[b], sy[c])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, u = ((sx[b] - px) * (sy[c] - py) - (sx[c] - px) * (sy[b] - py)) / ar, q = ((sx[c] - px) * (sy[a] - py) - (sx[a] - px) * (sy[c] - py)) / ar, r = 1 - u - q; if (u < 0 || q < 0 || r < 0) continue;
        const z = 1 / (u / sz[a] + q / sz[b] + r / sz[c]), k = y * W + x; if (z >= Z[k]) continue; Z[k] = z;
        const ua = (u / sz[a]) * z, ub = (q / sz[b]) * z, uc = (r / sz[c]) * z; let nx = wn[a * 3] * ua + wn[b * 3] * ub + wn[c * 3] * uc, ny = wn[a * 3 + 1] * ua + wn[b * 3 + 1] * ub + wn[c * 3 + 1] * uc, nz = wn[a * 3 + 2] * ua + wn[b * 3 + 2] * ub + wn[c * 3 + 2] * uc; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        let R = base.r, Gc = base.g, B = base.b; if (!paint && mt.map) R = Gc = B = 0.012;
        if (paint) { const tx = Math.min(T.w - 1, Math.max(0, Math.floor((UV.getX(a) * ua + UV.getX(b) * ub + UV.getX(c) * uc) * T.w))), ty = Math.min(T.h - 1, Math.max(0, Math.floor((1 - (UV.getY(a) * ua + UV.getY(b) * ub + UV.getY(c) * uc)) * T.h))), i = (ty * T.w + tx) * 4; R = lin[T.d[i]]; Gc = lin[T.d[i + 1]]; B = lin[T.d[i + 2]]; }
        else if (K) { R *= K.getX(a) * ua + K.getX(b) * ub + K.getX(c) * uc; Gc *= K.getY(a) * ua + K.getY(b) * ub + K.getY(c) * uc; B *= K.getZ(a) * ua + K.getZ(b) * ub + K.getZ(c) * uc; }
        const dl = Math.max(0, nx * S.x + ny * S.y + nz * S.z), li = 0.42 + 0.2 * ny + 0.85 * dl, sh = paint ? 0.05 * (0.5 + 0.5 * ny) : 0.01;
        C[k * 3] = R * li + sh; C[k * 3 + 1] = Gc * li + sh * 1.05; C[k * 3 + 2] = B * li + sh * 1.15;
      }
    }
  });
  const raw = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) s += Math.min(1, C[((y * ss + j) * W + x * ss + i) * 3 + c]); s /= ss * ss; raw[(y * w + x) * 3 + c] = 255 * (s <= 0.0031308 ? 12.92 * s : 1.055 * Math.pow(s, 1 / 2.4) - 0.055); }
  writeFileSync(tmp + '/v.rgb', raw); execFileSync('convert', ['-size', `${w}x${h}`, '-depth', '8', 'rgb:' + tmp + '/v.rgb', file]);
}
const out = o.out || '/tmp/lv/look.png', cols = +(o.cols || Math.ceil(Math.sqrt(imgs.length))); execFileSync('montage', [...imgs, '-tile', `${cols}x`, '-geometry', '+2+2', out]); console.log(`${imgs.length} pictures -> ${out}`);
