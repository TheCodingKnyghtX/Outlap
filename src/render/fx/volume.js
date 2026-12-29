// Puff shapes solved as small 3D clouds, once per page. Each texel keeps how much light reaches that part of the
// puff from six sides, so one flat card can be lit from any direction and still look like a volume.
import { THREE } from '../shared.js';

const G = 64, // grid across a puff
  D = 32, // slices in depth, each twice as thick
  NN = 48, // tileable noise volume
  SIG = 0.17; // how quickly smoke swallows light, per grid step
export const COLS = 4,
  ROWS = 3;

function noiseVolume(rnd) {
  const vol = new Float32Array(NN ** 3),
    I0 = new Int32Array(NN),
    I1 = new Int32Array(NN),
    F = new Float32Array(NN);
  let amp = 0.5;
  for (const n of [4, 8, 16, 24]) {
    const g = new Float32Array(n ** 3);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    for (let i = 0; i < NN; i++) {
      const x = (i / NN) * n,
        a = Math.floor(x),
        f = x - a;
      I0[i] = a % n;
      I1[i] = (a + 1) % n;
      F[i] = f * f * (3 - 2 * f);
    }
    let o = 0;
    for (let z = 0; z < NN; z++)
      for (let y = 0; y < NN; y++) {
        const a = (I0[z] * n + I0[y]) * n,
          b = (I0[z] * n + I1[y]) * n,
          c = (I1[z] * n + I0[y]) * n,
          d = (I1[z] * n + I1[y]) * n,
          fy = F[y],
          fz = F[z];
        for (let x = 0; x < NN; x++) {
          const i = I0[x],
            j = I1[x],
            f = F[x],
            p = g[a + i] + (g[a + j] - g[a + i]) * f,
            q = g[b + i] + (g[b + j] - g[b + i]) * f,
            r = g[c + i] + (g[c + j] - g[c + i]) * f,
            s = g[d + i] + (g[d + j] - g[d + i]) * f,
            u = p + (q - p) * fy;
          vol[o++] += amp * (u + (r + (s - r) * fy - u) * fz);
        }
      }
    amp *= 0.62;
  }
  // spread to 0..1 with a little clipping: summed octaves bunch up round the middle
  let m = 0,
    q = 0;
  for (const v of vol) m += v;
  m /= vol.length;
  for (const v of vol) q += (v - m) ** 2;
  q = Math.sqrt(q / vol.length) * 4.2;
  for (let i = 0; i < vol.length; i++) vol[i] = Math.max(0, Math.min(1, 0.5 + (vol[i] - m) / q));
  return vol;
}

// rows of the atlas: billows (tyre smoke), torn and stringy (spray, thin smoke), grainy (dust)
//   cut: how much the noise has to beat, gain: how solid, fine: share of the fine noise, edge: how early the rim thins out
const LOOK = [
  { lumps: 15, core: 0.5, spread: 0.56, size: 0.2, vary: 0.2, noise: 1.15, cut: 0.2, gain: 0.55, fine: 0.45, edge: 1.5 },
  { lumps: 11, core: 0.45, spread: 0.6, size: 0.24, vary: 0.24, noise: 1.5, cut: 0.3, gain: 0.32, fine: 0.35, edge: 1.2 },
  { lumps: 13, core: 0.5, spread: 0.58, size: 0.22, vary: 0.2, noise: 1.5, cut: 0.24, gain: 0.5, fine: 0.65, edge: 1.4 },
];

export function bakePuffs(S) {
  let sd = 11;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    vol = noiseVolume(rnd),
    W = S * COLS,
    H = S * ROWS,
    A = new Uint8Array(W * H * 4),
    B = new Uint8Array(W * H * 4),
    den = new Float32Array(G * G * D),
    [px, nx, py, ny] = [0, 1, 2, 3].map(() => new Float32Array(G * G * D)),
    M = new Float32Array(G * G * 8),
    reach = new Float32Array(512);
  // light left after an optical depth; the slow second term stands in for light scattered many times
  for (let i = 0; i < 512; i++) reach[i] = 0.66 * Math.exp((-SIG * i) / 8) + 0.34 * Math.exp((-SIG * 0.25 * i) / 8);
  const ph = (od) => reach[Math.min(511, (od * 8) | 0)];
  for (let s = 0; s < COLS * ROWS; s++) {
    const K = LOOK[(s / COLS) | 0],
      ox = (rnd() * NN) | 0,
      oy = (rnd() * NN) | 0,
      oz = (rnd() * NN) | 0,
      L = [];
    for (let k = 0; k < K.lumps; k++) {
      const a = rnd() * 6.283,
        r = k ? 0.12 + Math.sqrt(rnd()) * K.spread : 0,
        R = k ? K.size + rnd() * K.vary : K.core;
      L.push(Math.cos(a) * r, Math.sin(a) * r, k ? (rnd() - 0.5) * 0.7 : 0, 1 / (R * R));
    }
    let o = 0;
    for (let z = 0; z < D; z++)
      for (let y = 0; y < G; y++)
        for (let x = 0; x < G; x++) {
          const X = ((x + 0.5) / G) * 2 - 1,
            Y = ((y + 0.5) / G) * 2 - 1,
            Z = ((z + 0.5) / D) * 2 - 1,
            e = 1 - (X * X + Y * Y + Z * Z);
          let f = 0;
          if (e > 0)
            for (let l = 0; l < L.length; l += 4) {
              const a = X - L[l],
                b = Y - L[l + 1],
                c = Z - L[l + 2],
                q = 1 - (a * a + b * b + c * c) * L[l + 3];
              if (q > 0) f += q;
            }
          if (f <= 0) {
            den[o++] = 0;
            continue;
          }
          const n = vol[(((z * 2 + oz) % NN) * NN + ((y + oy) % NN)) * NN + ((x + ox) % NN)],
            n2 = vol[(((z * 5 + oy) % NN) * NN + ((y * 2 + ox) % NN)) * NN + ((x * 2 + oz) % NN)],
            v = (Math.min(1, f) * 0.8 + (n + (n2 - n) * K.fine - 0.5) * K.noise - K.cut) * K.gain;
          den[o++] = v <= 0 ? 0 : Math.min(1, v) * Math.min(1, f * 1.8) * Math.min(1, e * K.edge);
        }
    // optical depth towards the four sides; front and back are found on the march below
    for (let z = 0; z < D; z++) {
      const zb = z * G * G;
      for (let y = 0; y < G; y++) {
        const b = zb + y * G;
        for (let x = G - 1, t = 0; x >= 0; x--) {
          px[b + x] = t;
          t += den[b + x];
        }
        for (let x = 0, t = 0; x < G; x++) {
          nx[b + x] = t;
          t += den[b + x];
        }
      }
      for (let x = 0; x < G; x++) {
        const b = zb + x;
        for (let y = G - 1, t = 0; y >= 0; y--) {
          py[b + y * G] = t;
          t += den[b + y * G];
        }
        for (let y = 0, t = 0; y < G; y++) {
          ny[b + y * G] = t;
          t += den[b + y * G];
        }
      }
    }
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++) {
        const c = y * G + x,
          m = c * 8;
        let tot = 0;
        for (let z = 0; z < D; z++) tot += den[z * G * G + c] * 2;
        let od = 0,
          T = 1,
          a0 = 0,
          a1 = 0,
          a2 = 0,
          a3 = 0,
          a4 = 0,
          a5 = 0,
          zz = 0,
          al = 0;
        for (let z = D - 1; z >= 0; z--) {
          const i = z * G * G + c,
            d = den[i] * 2;
          if (d <= 0) continue;
          const t1 = T * Math.exp(-SIG * d),
            w = T - t1;
          a0 += w * ph(px[i]);
          a1 += w * ph(nx[i]);
          a2 += w * ph(py[i]);
          a3 += w * ph(ny[i]);
          a4 += w * ph(od);
          od += d;
          a5 += w * ph(tot - od);
          zz += (w * z) / D;
          al += w;
          T = t1;
        }
        // thin edges drift towards an even light, so filtering never pulls in black from outside
        const e = 0.03,
          k = 1 / (al + e),
          b = e * 0.85;
        M[m] = (a0 + b) * k;
        M[m + 1] = (a2 + b) * k;
        M[m + 2] = (a4 + b) * k;
        M[m + 3] = al;
        M[m + 4] = (a1 + b) * k;
        M[m + 5] = (a3 + b) * k;
        M[m + 6] = (a5 + b) * k;
        M[m + 7] = (zz + e * 0.5) * k;
      }
    const tx = (s % COLS) * S,
      ty = ((s / COLS) | 0) * S;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = Math.min(G - 1.001, Math.max(0, ((x + 0.5) / S) * G - 0.5)),
          v = Math.min(G - 1.001, Math.max(0, ((y + 0.5) / S) * G - 0.5)),
          i = u | 0,
          j = v | 0,
          fx = u - i,
          fy = v - j,
          b = (j * G + i) * 8,
          w = ((ty + y) * W + tx + x) * 4;
        for (let c = 0; c < 8; c++) {
          const h = M[b + c] + (M[b + 8 + c] - M[b + c]) * fx,
            q = M[b + G * 8 + c] + (M[b + G * 8 + 8 + c] - M[b + G * 8 + c]) * fx;
          (c < 4 ? A : B)[w + (c & 3)] = Math.min(255, (h + (q - h) * fy) * 255);
        }
      }
  }
  const N = new Uint8Array(vol.length); // the shader reads the same noise in world space
  for (let i = 0; i < N.length; i++) N[i] = vol[i] * 255;
  return { A, B, N, NN, W, H };
}

// Textures are shared by every circuit and kept for the life of the page: 0.1 to 0.3 s to make, 2 MB to keep.
const made = {};
export function puffTextures(small) {
  const S = small ? 64 : 128;
  if (made[S]) return made[S];
  const b = bakePuffs(S),
    tex = (d) => {
      const t = new THREE.DataTexture(d, b.W, b.H, THREE.RGBAFormat);
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      return t;
    },
    n = new THREE.Data3DTexture(b.N, b.NN, b.NN, b.NN);
  n.format = THREE.RedFormat;
  n.wrapS = n.wrapT = n.wrapR = THREE.RepeatWrapping;
  n.minFilter = n.magFilter = THREE.LinearFilter;
  n.unpackAlignment = 1;
  n.needsUpdate = true;
  return (made[S] = { a: tex(b.A), b: tex(b.B), noise: n });
}
