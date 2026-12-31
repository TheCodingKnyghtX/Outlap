// Crash damage: bends the bodywork with the crushed hull points of the physics car.
const BREAK = 0.09; // metres an anchor may move before a frail part is gone

// normals of one run of triangles, written back only for vertices that moved, so the undamaged part never changes shade
function renormal(P, N, I, s, moved, acc) {
  acc.fill(0, s.v0 * 3, s.v1 * 3);
  for (let i = s.i0; i < s.i1; i += 3) {
    const a = I[i] * 3,
      b = I[i + 1] * 3,
      c = I[i + 2] * 3,
      ux = P[b] - P[a],
      uy = P[b + 1] - P[a + 1],
      uz = P[b + 2] - P[a + 2],
      vx = P[c] - P[a],
      vy = P[c + 1] - P[a + 1],
      vz = P[c + 2] - P[a + 2],
      nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) {
      acc[k] += nx;
      acc[k + 1] += ny;
      acc[k + 2] += nz;
    }
  }
  for (let v = s.v0; v < s.v1; v++) {
    if (!moved[v]) continue;
    const k = v * 3,
      l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]) || 1;
    N[k] = acc[k] / l;
    N[k + 1] = acc[k + 1] / l;
    N[k + 2] = acc[k + 2] / l;
  }
}

let acc = new Float32Array(0),
  moved = new Uint8Array(0);
const D = [0, 0, 0, 0];
// The push is smooth over some 25 cm, so it is worked out on a 9 cm lattice, only where a vertex asks, and read off in between.
const CELL = 0.09,
  NX = 32,
  NY = 22,
  NZ = 66,
  X0 = -1.44,
  Y0 = -0.36,
  Z0 = -2.97,
  F = new Float32Array(NX * NY * NZ * 3),
  stamp = new Int32Array(NX * NY * NZ);
let now = 0;
function node(H, n, x, y, z) {
  stamp[n] = now;
  let w = 0,
    dx = 0,
    dy = 0,
    dz = 0;
  for (let i = 0; i < H.length; i += 6) {
    const c = z - H[i + 2];
    if (c > 0.84 || c < -0.84) continue;
    const a = x - H[i],
      b = (y - H[i + 1]) * 0.8,
      d2 = a * a + b * b + c * c;
    if (d2 > 0.7) continue;
    const g = Math.exp(-d2 / 0.115);
    w += g;
    dx += g * H[i + 3];
    dy += g * H[i + 4];
    dz += g * H[i + 5];
  }
  const k = w <= 0.01 ? 0 : 1 / Math.max(1, w);
  F[n * 3] = dx * k;
  F[n * 3 + 1] = dy * k;
  F[n * 3 + 2] = dz * k;
}
const lim = (v, n) => (v < 0 ? 0 : v > n ? n : v);
const node1 = (H, i, j, k) => {
  const n = (k * NY + j) * NX + i;
  if (stamp[n] !== now) node(H, n, X0 + i * CELL, Y0 + j * CELL, Z0 + k * CELL);
  return n * 3;
};
// crumple: two irregular, position-dependent folds, so neighbours crease together
const ripple = (x, y, z) => Math.sin(x * (14.1 + x * 5.3) + z * 9.3 + y * 4.3) * Math.sin(y * 18.7 + z * (10.9 - z * 1.6) - x * 6.1),
  ripple2 = (x, y, z) => Math.sin(x * (18.7 - z * 2.4) - y * (17.1 + x * 8.3) + z * 9.1) * (0.72 + 0.28 * Math.sin(7 * x + z * 4));
// how far the point x, y, z is pushed; D[3] is the length of the move
function push(H, x, y, z, n1, n2) {
  const u = lim((x - X0) / CELL, NX - 1.001),
    v = lim((y - Y0) / CELL, NY - 1.001),
    w = lim((z - Z0) / CELL, NZ - 1.001),
    i = u | 0,
    j = v | 0,
    k = w | 0,
    a = u - i,
    b = v - j,
    c = w - k,
    p0 = node1(H, i, j, k),
    p1 = node1(H, i, j + 1, k),
    p2 = node1(H, i, j, k + 1),
    p3 = node1(H, i, j + 1, k + 1);
  node1(H, i + 1, j, k);
  node1(H, i + 1, j + 1, k);
  node1(H, i + 1, j, k + 1);
  node1(H, i + 1, j + 1, k + 1);
  const at = (o) => {
      const l0 = F[p0 + o] + (F[p0 + 3 + o] - F[p0 + o]) * a,
        l1 = F[p1 + o] + (F[p1 + 3 + o] - F[p1 + o]) * a,
        l2 = F[p2 + o] + (F[p2 + 3 + o] - F[p2 + o]) * a,
        l3 = F[p3 + o] + (F[p3 + 3 + o] - F[p3 + o]) * a,
        m0 = l0 + (l1 - l0) * b;
      return m0 + (l2 + (l3 - l2) * b - m0) * c;
    },
    dx = at(0),
    dy = at(1),
    dz = at(2),
    amt = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (amt < 0.0004) return false;
  const f = Math.min(amt, 0.3); // folds stop growing in the worst crashes, so metal creases instead of shattering
  D[0] = dx + n1 * f * 0.18;
  D[1] = dy + n2 * f * 0.19;
  D[2] = dz + n1 * f * 0.15;
  D[3] = amt;
  return true;
}

// keep the pristine shape for repairs
export function remember(m) {
  m.userData.p0 = m.geometry.attributes.position.array.slice();
  m.userData.n0 = m.geometry.attributes.normal.array.slice();
}

export function deformCar(car, model) {
  const H = [];
  now++;
  let near = 1e9,
    far = -1e9; // the stretch of the car that can move at all
  for (const h of car.hull) {
    if (h.zone === 'floor') continue;
    const x = h.p[0] - h.o[0],
      y = h.p[1] - h.o[1],
      z = h.p[2] - h.o[2];
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 0.004) {
      H.push(h.o[0], h.o[1] + car.spec.h, h.o[2], x, y, z);
      near = Math.min(near, h.o[2] - 0.85);
      far = Math.max(far, h.o[2] + 0.85);
    }
  }
  for (const m of model.soft) {
    const g = m.geometry,
      P = g.attributes.position,
      Nm = g.attributes.normal,
      { p0, n0 } = m.userData,
      A = P.array,
      N = Nm.array,
      I = g.index.array;
    if (!H.length && !m.userData.bent) continue;
    if (acc.length < A.length) {
      acc = new Float32Array(A.length);
      moved = new Uint8Array(A.length / 3);
    }
    let W = m.userData.ripple;
    if (!W && H.length) {
      W = m.userData.ripple = new Float32Array((p0.length / 3) * 2);
      for (let v = 0; v < p0.length / 3; v++) {
        W[v * 2] = ripple(p0[v * 3], p0[v * 3 + 1], p0[v * 3 + 2]);
        W[v * 2 + 1] = ripple2(p0[v * 3], p0[v * 3 + 1], p0[v * 3 + 2]);
      }
    }
    A.set(p0);
    N.set(n0);
    let any = false;
    if (H.length)
      for (const s of g.userData.segs) {
        if (s.a) {
          const [x, y, z] = s.a;
          if (z < near || z > far || !push(H, x, y, z, ripple(x, y, z), ripple2(x, y, z))) continue;
          any = true;
          const gone = s.frail && D[3] > BREAK;
          for (let i = s.v0 * 3; i < s.v1 * 3; i += 3) {
            A[i] = (gone ? x : p0[i]) + D[0];
            A[i + 1] = (gone ? y : p0[i + 1]) + D[1];
            A[i + 2] = (gone ? z : p0[i + 2]) + D[2];
          }
        } else {
          let hit = false;
          for (let v = s.v0, i = v * 3; v < s.v1; v++, i += 3) {
            moved[v] = 0;
            if (p0[i + 2] < near || p0[i + 2] > far || !push(H, p0[i], p0[i + 1], p0[i + 2], W[v * 2], W[v * 2 + 1])) continue;
            A[i] += D[0];
            A[i + 1] += D[1];
            A[i + 2] += D[2];
            moved[v] = 1;
            hit = true;
          }
          if (hit) renormal(A, N, I, s, moved, acc);
          any ||= hit;
        }
      }
    P.needsUpdate = Nm.needsUpdate = true;
    m.userData.bent = any;
  }
}
