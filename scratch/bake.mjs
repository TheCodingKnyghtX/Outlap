// prototype only: six-way lit puff atlas baked on the CPU. usage: node bake.mjs -> times + sheet.ppm
export function bakePuffs(S = 128, shapes = 8, cols = 4) {
  // S: atlas tile px. density is solved on a G^3/2 grid, then the light maps are resampled to S.
  const G = 64, D = 32, NN = 48;
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  // tileable noise volume: 4 octaves of value noise
  const vol = new Float32Array(NN ** 3);
  let amp = 0.5;
  for (const n of [4, 8, 16, 24]) {
    const g = new Float32Array(n ** 3); for (let i = 0; i < g.length; i++) g[i] = rnd();
    // separable lookup tables
    const I0 = new Int32Array(NN), I1 = new Int32Array(NN), F = new Float32Array(NN);
    for (let i = 0; i < NN; i++) { const x = (i / NN) * n, a = Math.floor(x), f = x - a; I0[i] = a % n; I1[i] = (a + 1) % n; F[i] = f * f * (3 - 2 * f); }
    let o = 0;
    for (let z = 0; z < NN; z++) for (let y = 0; y < NN; y++) {
      const a = (I0[z] * n + I0[y]) * n, b = (I0[z] * n + I1[y]) * n, c = (I1[z] * n + I0[y]) * n, d = (I1[z] * n + I1[y]) * n, fy = F[y], fz = F[z];
      for (let x = 0; x < NN; x++) { const i = I0[x], j = I1[x], f = F[x];
        const p = g[a + i] + (g[a + j] - g[a + i]) * f, q = g[b + i] + (g[b + j] - g[b + i]) * f, r = g[c + i] + (g[c + j] - g[c + i]) * f, s = g[d + i] + (g[d + j] - g[d + i]) * f;
        const u = p + (q - p) * fy, v = r + (s - r) * fy; vol[o++] += amp * (u + (v - u) * fz); } }
    amp *= 0.55;
  }
  const rows = Math.ceil(shapes / cols), W = S * cols, H = S * rows, A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4);
  const den = new Float32Array(G * G * D), Tl = [0, 1, 2, 3].map(() => new Float32Array(G * G * D)), M = new Float32Array(G * G * 8);
  const sig = 0.17, ds2 = 2; // z voxels are twice as deep
  for (let s = 0; s < shapes; s++) {
    const ox = (rnd() * NN) | 0, oy = (rnd() * NN) | 0, oz = (rnd() * NN) | 0;
    // lumps: a few overlapping spheres give cauliflower outlines
    const L = []; for (let k = 0; k < 7; k++) { const a = rnd() * 6.283, r = k ? 0.2 + rnd() * 0.26 : 0, h = (rnd() - 0.5) * 0.6; L.push([Math.cos(a) * r, Math.sin(a) * r, h * (k ? 1 : 0), k ? 0.26 + rnd() * 0.2 : 0.5]); }
    let o = 0;
    for (let z = 0; z < D; z++) for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const X = ((x + 0.5) / G) * 2 - 1, Y = ((y + 0.5) / G) * 2 - 1, Z = ((z + 0.5) / D) * 2 - 1;
      let f = 0; for (const l of L) { const a = X - l[0], b = Y - l[1], c = Z - l[2], q = 1 - (a * a + b * b + c * c) / (l[3] * l[3]); if (q > 0) f += q; }
      const e = 1 - (X * X + Y * Y + Z * Z);
      if (f <= 0) { den[o++] = 0; continue; }
      const n = vol[(((z * 2 + oz) % NN) * NN + ((y + oy) % NN)) * NN + ((x + ox) % NN)];
      { const g = Math.min(1, f * 1.3); den[o++] = Math.max(0, Math.min(1, (g * 0.75 + (n - 0.5) * 1.9 - 0.3) * 1.5)) * Math.min(1, f * 2.5) * Math.min(1, Math.max(0, e * 2.2)); }
    }
    // optical depth towards +x -x +y -y; +z and -z are done during the view march
    const [px, nx, py, ny] = Tl;
    for (let z = 0; z < D; z++) for (let y = 0; y < G; y++) { let t = 0; const b = (z * G + y) * G; for (let x = G - 1; x >= 0; x--) { px[b + x] = t; t += den[b + x]; } t = 0; for (let x = 0; x < G; x++) { nx[b + x] = t; t += den[b + x]; } }
    for (let z = 0; z < D; z++) for (let x = 0; x < G; x++) { let t = 0; const b = z * G * G + x; for (let y = G - 1; y >= 0; y--) { py[b + y * G] = t; t += den[b + y * G]; } t = 0; for (let y = 0; y < G; y++) { ny[b + y * G] = t; t += den[b + y * G]; } }
    const ph = (od) => 0.62 * Math.exp(-sig * od) + 0.38 * Math.exp(-sig * 0.28 * od); // second lobe stands in for multiple scattering
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      let tot = 0; for (let z = 0; z < D; z++) tot += den[(z * G + y) * G + x] * ds2;
      let od = 0, T = 1, a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0, zz = 0, al = 0;
      for (let z = D - 1; z >= 0; z--) { const i = (z * G + y) * G + x, d = den[i] * ds2; if (d <= 0) continue; const w = T * (1 - Math.exp(-sig * d)); a0 += w * ph(px[i]); a1 += w * ph(nx[i]); a2 += w * ph(py[i]); a3 += w * ph(ny[i]); a4 += w * ph(od); od += d; a5 += w * ph(tot - od); zz += w * (z / D); al += w; T *= Math.exp(-sig * d); }
      const k = al > 1e-4 ? 1 / al : 0, m = (y * G + x) * 8; M[m] = a0 * k; M[m + 1] = a2 * k; M[m + 2] = a4 * k; M[m + 3] = al; M[m + 4] = a1 * k; M[m + 5] = a3 * k; M[m + 6] = a5 * k; M[m + 7] = zz * k;
    }
    const tx = (s % cols) * S, ty = ((s / cols) | 0) * S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = Math.min(G - 1.001, Math.max(0, ((x + 0.5) / S) * G - 0.5)), v = Math.min(G - 1.001, Math.max(0, ((y + 0.5) / S) * G - 0.5)), i = u | 0, j = v | 0, fx = u - i, fy = v - j, b = (j * G + i) * 8, w = ((ty + y) * W + tx + x) * 4;
      for (let c = 0; c < 8; c++) { const p = M[b + c], q = M[b + 8 + c], r = M[b + G * 8 + c], t = M[b + G * 8 + 8 + c], h = p + (q - p) * fx, e = h + (r + (t - r) * fx - h) * fy; (c < 4 ? A : B)[w + (c & 3)] = e * 255; }
    }
  }
  return { A, B, W, H, S, cols, rows };
}
if (process.argv[1] && process.argv[1].endsWith('bake.mjs')) {
  const { writeFileSync } = await import('fs');
  for (let i = 0; i < 4; i++) { const t = performance.now(); bakePuffs(); console.log('bake ms', (performance.now() - t).toFixed(0)); }
  const a = bakePuffs(), suns = [[0.7, 0.6, 0.35], [-0.8, 0.35, -0.45], [0.1, 0.95, 0.2]];
  const W = a.W, H = a.H * suns.length, o = Buffer.alloc(W * H * 3);
  suns.forEach((L, k) => { const n = Math.hypot(...L); L = L.map((v) => v / n);
    for (let y = 0; y < a.H; y++) for (let x = 0; x < W; x++) { const i = (((a.H - 1 - y) * W) + x) * 4, al = a.A[i + 3] / 255; let s = 0, am = (a.A[i + 1] * 0.7 + a.B[i + 1] * 0.3) / 255; for (let c = 0; c < 3; c++) s += L[c] * L[c] * (L[c] > 0 ? a.A : a.B)[i + c] / 255;
      const bg = [0.09, 0.1, 0.11], sun = [1, 0.93, 0.8], sky = [0.32, 0.4, 0.5]; for (let c = 0; c < 3; c++) { const v = (sun[c] * s * 1.05 + sky[c] * am * 0.6) * 0.85 * al + bg[c] * (1 - al); o[((k * a.H + y) * W + x) * 3 + c] = 255 * Math.pow(Math.min(1, v), 1 / 2.2); } } });
  writeFileSync('sheet.ppm', Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), o]));
}
