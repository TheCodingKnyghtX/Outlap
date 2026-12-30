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
// how far the point x, y, z is pushed; D[3] is the length of the move
function push(H, x, y, z) {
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
  if (w <= 0.01) return false;
  const k = 1 / Math.max(1, w);
  dx *= k;
  dy *= k;
  dz *= k;
  const amt = Math.hypot(dx, dy, dz),
    n1 = Math.sin(x * 23.1 + z * 17.3) * Math.sin(y * 29.7 + z * 11.9),
    n2 = Math.sin(x * 41.7 - y * 37.1 + z * 9.1);
  D[0] = dx + n1 * amt * 0.22;
  D[1] = dy + n2 * amt * 0.24;
  D[2] = dz + n1 * amt * 0.16;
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
  for (const h of car.hull) {
    if (h.zone === 'floor') continue;
    const x = h.p[0] - h.o[0],
      y = h.p[1] - h.o[1],
      z = h.p[2] - h.o[2];
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 0.004) H.push(h.o[0], h.o[1] + car.spec.h, h.o[2], x, y, z);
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
    A.set(p0);
    N.set(n0);
    let any = false;
    if (H.length)
      for (const s of g.userData.segs) {
        if (s.a) {
          const [x, y, z] = s.a;
          if (!push(H, x, y, z)) continue;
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
            if (!push(H, p0[i], p0[i + 1], p0[i + 2])) continue;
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
