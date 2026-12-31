// Idea test only: can designs be drawn in car metres on today's bodywork, and how long do they take?
import { REFS } from '../../src/refs.js';
import { unpackGhost } from '../../src/sim/timing.js';
const g = unpackGhost(REFS['kestrel.gt']),
  speed = [];
for (let k = 0; k < g.n - 1; k++) speed.push(Math.hypot(g.a[k * 9 + 9] - g.a[k * 9], g.a[k * 9 + 11] - g.a[k * 9 + 2]) / 20 * g.hz);
export default { page: 'studio', size: [1100, 620], run: async (p, shot) => {
  const r = await p.evaluate((speed) => {
    const t00 = performance.now();
    studio.garage([{ car: 'gt', x: 0, z: 0 }, { car: 'gt', x: 3.1, z: -1.2 }, { car: 'gt', x: 0, z: -6.2 }, { car: 'gt', x: 3.1, z: -7.4 }], { tod: 'midday' });
    const tBuild = performance.now() - t00, W = 2048, H = 1024, Z0 = -2.28, Z1 = 2.42, out = { tBuild };
    // rebuild the skin map from the mesh: per row of constant z, the section points and their v
    const skin = (m) => {
      let mesh; m.root.traverse((o) => { if (o.material === m.M.paint) mesh = mesh || o; });
      const P = mesh.geometry.attributes.position, T = mesh.geometry.attributes.uv, NC = 27, NR = P.count / 2 / NC, R = [];
      for (let i = 0; i < NR; i++) { const q = []; for (let c = 0; c < NC; c++) { const k = i * NC + c; q.push([P.getX(k), P.getY(k), 1 - T.getY(k)]); } R.push({ z: P.getZ(i * NC), q }); }
      const row = (z) => { let i = 0; while (i < NR - 2 && R[i + 1].z < z) i++; return [R[i], R[i + 1], Math.min(1, Math.max(0, (z - R[i].z) / (R[i + 1].z - R[i].z || 1)))]; };
      const sideV = (r, y) => { const q = r.q; for (let c = 1; c < NC; c++) if (q[c][1] <= y) return q[c - 1][2] + (q[c][2] - q[c - 1][2]) * Math.min(1, Math.max(0, (q[c - 1][1] - y) / (q[c - 1][1] - q[c][1] || 1))); return q[NC - 1][2]; };
      return { side: (z, y) => { const [a, b, f] = row(z); return [(z - Z0) / (Z1 - Z0) * W, (sideV(a, y) * (1 - f) + sideV(b, y) * f) * H]; } };
    };
    const paint = (m, base, fn) => {
      const t0 = performance.now(), map = m.M.paint.map, c = map.ctx, S = skin(m), t1 = performance.now();
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = base; c.fillRect(0, 0, W, H);
      for (const s of [0, 1]) { c.save(); if (s) { c.translate(0, H); c.scale(1, -1); } fn(c, S, s); c.restore(); }
      c.getImageData(0, 0, 1, 1); map.needsUpdate = true; return [+(t1 - t0).toFixed(1), +(performance.now() - t1).toFixed(1)];
    };
    const poly = (c, S, pts, close) => { c.beginPath(); pts.forEach(([z, y], i) => { const q = S.side(z, y); i ? c.lineTo(...q) : c.moveTo(...q); }); if (close) close(c); };
    const line = (y) => Array.from({ length: 95 }, (_, i) => [Z0 + i * 0.05, typeof y === 'function' ? y(Z0 + i * 0.05) : y]);
    const text = (c, S, s, t, z, y, h, fill, sx = 1) => { const q = S.side(z, y); c.save(); c.translate(...q); c.scale((s ? 1 : -1) * sx * (W / 4.7) / 298, 1); c.fillStyle = fill; c.font = `800 ${h * 298 * 1.38}px Archivo, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 0); c.restore(); };
    const cs = studio.cars, solid = (m, a, b) => { m.M.solid.color.set(a); m.M.acc.color.set(b); };
    // 1 contour lines in strip metres
    out.contour = paint(cs[0], '#e4e0d0', (c, S, s) => {
      const nx = 200, ny = 74, f = new Float32Array((nx + 1) * (ny + 1)), hill = (z, a, z0, a0, r, h) => h * Math.exp(-((z - z0) ** 2 + (a - a0) ** 2 * 1.5) / r);
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const z = Z0 + i / nx * 4.7, a = j / ny * 1.72; f[j * (nx + 1) + i] = hill(z, a, -1.5, 0.95, 0.5, 1.25) + hill(z, a, 0.55, 0.2, 0.55, 0.62) + hill(z, a, 1.9, 1.15, 0.35, 0.55) + 0.1 * Math.sin(z * 3.1 + a * 2) * Math.cos(a * 3.7 - z) + 0.12 * z; }
      for (let k = -6; k < 26; k++) { const L = k * 0.055 + 0.01; c.beginPath(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = j * (nx + 1) + i, v = [f[o], f[o + 1], f[o + nx + 2], f[o + nx + 1]], P = []; for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if (a < L === b < L) continue; const u = (L - a) / (b - a), A = [[0, 0], [1, 0], [1, 1], [0, 1]], x = A[e][0] + (A[(e + 1) % 4][0] - A[e][0]) * u, y = A[e][1] + (A[(e + 1) % 4][1] - A[e][1]) * u; P.push([(i + x) / nx * W, (j + y) / ny * 512]); } for (let q = 0; q + 1 < P.length; q += 2) { c.moveTo(...P[q]); c.lineTo(...P[q + 1]); } } c.strokeStyle = k % 5 ? '#4f6a4a' : '#b4502a'; c.lineWidth = k % 5 ? 3.2 : 7; c.stroke(); }
      const q = S.side(0.02, 0.5); c.fillStyle = '#e4e0d0'; c.beginPath(); c.ellipse(...q, 100, 68, 0, 0, 7); c.fill(); text(c, S, s, '27', 0.02, 0.5, 0.26, '#23382c');
    }); solid(cs[0], '#e4e0d0', '#b4502a');
    // 2 a true level waterline with draught marks
    out.waterline = paint(cs[1], '#dfe3da', (c, S, s) => {
      poly(c, S, line(0.5), (c) => { c.lineTo(W, 512); c.lineTo(0, 512); }); c.fillStyle = '#8d3b2b'; c.fill();
      poly(c, S, line(0.5)); c.strokeStyle = '#16262c'; c.lineWidth = 15; c.stroke();
      for (const z of [2.0, -0.62]) for (let k = 0; k < 5; k++) { const y = 0.3 + k * 0.08; if (Math.abs(y - 0.5) < 0.05) continue; const a = S.side(z, y), b = S.side(z - (k % 2 ? 0.05 : 0.1), y); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.strokeStyle = y < 0.5 ? '#dfe3da' : '#16262c'; c.lineWidth = 6; c.stroke(); }
      text(c, S, s, '27', 0.05, 0.655, 0.2, '#16262c');
    }); solid(cs[1], '#dfe3da', '#16262c');
    // 3 your lap: speed along the flank
    out.trace = paint(cs[2], '#1b2329', (c, S, s) => {
      const n = speed.length, vm = Math.max(...speed), at = (z) => { const u = (1 - (z - Z0) / 4.7) * (n - 1), i = Math.min(n - 2, Math.floor(u)); return speed[i] + (speed[i + 1] - speed[i]) * (u - i); };
      const pts = Array.from({ length: 300 }, (_, i) => Z0 + i / 299 * 4.7).map((z) => [z, 0.2 + 0.58 * at(z) / vm]);
      poly(c, S, pts, (c) => { c.lineTo(W, 512); c.lineTo(0, 512); }); const gr = c.createLinearGradient(0, 230, 0, 512); gr.addColorStop(0, '#f0603a'); gr.addColorStop(1, '#5b2a4a'); c.fillStyle = gr; c.fill(); poly(c, S, pts); c.strokeStyle = '#ffe9c9'; c.lineWidth = 8; c.stroke();
      for (let k = 1; k < 12; k++) { c.fillStyle = 'rgba(255,255,255,.09)'; c.fillRect(k / 12 * W, 0, 3, 512); }
      text(c, S, s, '27', 0.05, 0.5, 0.26, '#ffffff');
    }); solid(cs[2], '#1b2329', '#f0603a');
    // 4 the number as the whole design
    out.figure = paint(cs[3], '#3f7f86', (c, S, s) => { c.save(); c.translate(1010, 250); c.scale((s ? 1 : -1) * 1.9, 1); c.fillStyle = '#f3ecd9'; c.font = '800 760px Archivo, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('27', 0, 30); c.restore(); }); solid(cs[3], '#3f7f86', '#1a2a30');
    return out;
  }, speed);
  console.log(JSON.stringify(r));
  await p.evaluate(() => studio.look([8.6, 3.4, 4.6], [2.0, 0.35, -3.1], 40)); await shot('four');
} };
