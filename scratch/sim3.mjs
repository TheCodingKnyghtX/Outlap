// split arrays, locals, wake for young puffs only, 256-bucket counting sort, pack 12 floats
class Sim { constructor(N) { this.N = N; const a = (k) => new Float32Array(N * k); this.P = a(4); this.V = a(4); this.L = a(4); this.K = a(8); this.out = a(12); this.key = new Uint8Array(N); this.cnt = new Uint32Array(257); this.ord = new Uint16Array(N);
    for (let i = 0; i < N; i++) { for (let c = 0; c < 4; c++) { this.P[i * 4 + c] = Math.random() * 40; this.V[i * 4 + c] = Math.random() * 3; } this.L[i * 4] = 1e6 + Math.random(); this.L[i * 4 + 1] = i % 10 ? 9 : 0; this.L[i * 4 + 2] = 1.5; this.L[i * 4 + 3] = 0.1; } }
  step(dt, wx, wz, cx, cy, cz, fx, fy, fz) { const { N, P, V, L, K, out, key, cnt, ord } = this; let m = 0; cnt.fill(0);
    for (let i = 0; i < N; i++) { const p = i * 4; if (L[p] <= 0) continue; L[p] -= dt; const k = 1 / (1 + L[p + 2] * dt); let ax = 0, ay = 0;
      if (L[p + 1] < 1) { const dy = P[p + 1] - 0.8, a = P[p] - 1, b = P[p] + 1, u = 1 / (a * a + dy * dy + 0.2), v = 1 / (b * b + dy * dy + 0.2); ax = dy * (v - u); ay = a * u - b * v; }
      V[p] = wx + (V[p] - wx) * k + ax * dt; V[p + 1] = V[p + 1] * k + (ay - L[p + 3]) * dt; V[p + 2] = wz + (V[p + 2] - wz) * k;
      const x = (P[p] += V[p] * dt), y = (P[p + 1] += V[p + 1] * dt), z = (P[p + 2] += V[p + 2] * dt); P[p + 3] += 0.1 * dt;
      const d = (x - cx) * fx + (y - cy) * fy + (z - cz) * fz; if (d < -2) continue; const b = 255 - ((255 * (d + 2)) / (d + 26)) | 0; key[i] = b; cnt[b + 1]++; ord[m++] = i; }
    for (let i = 0; i < 256; i++) cnt[i + 1] += cnt[i];
    for (let j = 0; j < m; j++) { const i = ord[j], p = i * 4, q = i * 8, o = cnt[key[i]]++ * 12; out[o] = P[p]; out[o + 1] = P[p + 1]; out[o + 2] = P[p + 2]; out[o + 3] = P[p + 3]; for (let c = 0; c < 8; c++) out[o + 4 + c] = K[q + c]; }
    return m; } }
for (const N of [260, 600, 1100, 1600]) { const s = new Sim(N); let m; for (let i = 0; i < 3000; i++) s.step(1e-5, 1, 1, 0, 0, 0, 0.6, 0, 0.8); const t = performance.now(); for (let i = 0; i < 3000; i++) m = s.step(1e-5, 1, 1, 0, 0, 0, 0.6, 0, 0.8); console.log(N, m, ((performance.now() - t) / 3000).toFixed(3), 'ms/frame'); }
