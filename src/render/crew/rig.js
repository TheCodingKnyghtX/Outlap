// Moves the people. No clips: every limb is solved from where the hands and feet have to be.
//   feet    stay planted on their spot in the world until a step takes them somewhere else, so nobody slides
//   hands   follow the pose, or lock on to a thing and stay on it
//   body    a pose is a list of numbers, each one a spring, so changes start fast, overshoot a little and settle
// Everything works in the space of the box (x to the left of the car, z towards its nose, y up). Nothing allocates per frame.
import { clamp, mix, smooth } from '../shared.js';
import { B, NB, ARM, LEG, D, bindPose } from './figure.js';

// ---- poses --------------------------------------------------------------------------------
// py pelvis height, px pz shift, pp pr pw pitch roll yaw; sp sr st spine pitch, side bend, twist; hp hy hr head pitch yaw roll
// per side: f ball of the foot [out, ahead, toe-out, heel up], h palm in the chest frame [out, up, ahead], a where the knuckles point,
// g where the thumb end of a held handle points, p which way the elbow points, c how far the fingers close
const BODY = 'py px pz pp pr pw sp sr st hp hy hr'.split(' '),
  SIDE = 'fx fz fy fh hx hy hz ax ay az gx gy gz px py pz c'.split(' '),
  NP = BODY.length + 2 * SIDE.length;
const I = {};
BODY.forEach((n, i) => (I[n] = i));
const FX = 0,
  FZ = 1,
  FY = 2,
  FH = 3,
  HX = 4,
  AX = 7,
  GX = 10,
  PX = 13,
  CU = 16,
  LS = BODY.length, // left side starts here, the right side follows
  RS = LS + SIDE.length;
const REST = { f: [0.115, 0.06, 0.16, 0], h: [0.3, -0.45, 0.07], a: [-0.05, -1, 0.12], g: [-0.35, 0.1, 1], p: [0.35, -0.1, -1], c: 0.45 };
export function makePose(o, from) {
  const q = new Float32Array(NP);
  if (from) q.set(from);
  else q[I.py] = 0.96;
  for (const n of BODY) if (o[n] !== undefined) q[I[n]] = o[n];
  [
    [LS, 1, o.L || o.LR],
    [RS, -1, o.R || o.LR],
  ].forEach(([s, sg, d]) => {
    const e = from ? d : { ...REST, ...d };
    if (!e) return;
    if (e.f) q.set([e.f[0] * sg, e.f[1], e.f[2] * sg, e.f[3] || 0], s + FX);
    if (e.h) q.set([e.h[0] * sg, e.h[1], e.h[2]], s + HX);
    if (e.a) q.set([e.a[0] * sg, e.a[1], e.a[2]], s + AX);
    if (e.g) q.set([e.g[0] * sg, e.g[1], e.g[2]], s + GX);
    if (e.p) q.set([e.p[0] * sg, e.p[1], e.p[2]], s + PX);
    if (e.c !== undefined) q[s + CU] = e.c;
  });
  return q;
}

// ---- small maths on flat arrays ---------------------------------------------------------------
const BIND = bindPose(),
  T = new Float64Array(16);
// M[o..o+8] = A[a..] * Ry(y) Rx(x) Rz(z)
function turn(M, o, A, a, x, y, z) {
  const cx = Math.cos(x),
    sx = Math.sin(x),
    cy = Math.cos(y),
    sy = Math.sin(y),
    cz = Math.cos(z),
    sz = Math.sin(z);
  T[0] = cy * cz + sy * sx * sz;
  T[1] = cx * sz;
  T[2] = -sy * cz + cy * sx * sz;
  T[3] = -cy * sz + sy * sx * cz;
  T[4] = cx * cz;
  T[5] = sy * sz + cy * sx * cz;
  T[6] = sy * cx;
  T[7] = -sx;
  T[8] = cy * cx;
  for (let c = 0; c < 3; c++) {
    const p = T[c * 3],
      q = T[c * 3 + 1],
      r = T[c * 3 + 2];
    for (let k = 0; k < 3; k++) M[o + c * 3 + k] = A[a + k] * p + A[a + 3 + k] * q + A[a + 6 + k] * r;
  }
}
// M position at o = parent frame at p applied to (x, y, z)
function put(M, o, p, x, y, z) {
  for (let k = 0; k < 3; k++) M[o + 9 + k] = M[p + 9 + k] + M[p + k] * x + M[p + 3 + k] * y + M[p + 6 + k] * z;
}
// frame at o from its down direction and the hinge axis
function hang(M, o, dx, dy, dz, x, y, z) {
  let l = 1 / (Math.hypot(dx, dy, dz) || 1);
  const yx = -dx * l,
    yy = -dy * l,
    yz = -dz * l,
    k = x * yx + y * yy + z * yz;
  x -= yx * k;
  y -= yy * k;
  z -= yz * k;
  l = 1 / (Math.hypot(x, y, z) || 1);
  x *= l;
  y *= l;
  z *= l;
  M[o] = x;
  M[o + 1] = y;
  M[o + 2] = z;
  M[o + 3] = yx;
  M[o + 4] = yy;
  M[o + 5] = yz;
  M[o + 6] = y * yz - z * yy;
  M[o + 7] = z * yx - x * yz;
  M[o + 8] = x * yy - y * yx;
}
const WR = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const E = new Float64Array(3); // where the last limb really ended

// two bones from the joint at M[o1 + 9] to a point; the middle joint moves towards p. arm: hinge as an elbow, else as a knee
function limb(M, o1, o2, tx, ty, tz, l1, l2, px, py, pz, arm) {
  const ax = M[o1 + 9],
    ay = M[o1 + 10],
    az = M[o1 + 11];
  let dx = tx - ax,
    dy = ty - ay,
    dz = tz - az,
    L = Math.hypot(dx, dy, dz) || 1e-6;
  dx /= L;
  dy /= L;
  dz /= L;
  L = clamp(L, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.9985);
  const k = px * dx + py * dy + pz * dz;
  px -= dx * k;
  py -= dy * k;
  pz -= dz * k;
  const n = 1 / (Math.hypot(px, py, pz) || 1e-6);
  px *= n;
  py *= n;
  pz *= n;
  const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1),
    s = Math.sqrt(1 - c * c),
    mx = ax + (dx * c + px * s) * l1,
    my = ay + (dy * c + py * s) * l1,
    mz = az + (dz * c + pz * s) * l1,
    g = arm ? 1 : -1,
    hx = (dy * pz - dz * py) * g,
    hy = (dz * px - dx * pz) * g,
    hz = (dx * py - dy * px) * g;
  E[0] = ax + dx * L;
  E[1] = ay + dy * L;
  E[2] = az + dz * L;
  hang(M, o1, mx - ax, my - ay, mz - az, hx, hy, hz);
  hang(M, o2, E[0] - mx, E[1] - my, E[2] - mz, hx, hy, hz);
  M[o2 + 9] = mx;
  M[o2 + 10] = my;
  M[o2 + 11] = mz;
}

export const STAND = makePose({});
const foot = () => ({ x: 0, y: 0, z: 0, yaw: 0, h: 0, sw: false, s: 0, dur: 0.3, gait: false, fx: 0, fz: 0, fyaw: 0, fh: 0, up: 0, over: 0, r: 0 });

export class Person {
  constructor(first, { scale = 1, seed = 0 } = {}) {
    this.first = first; // first bone in the shared skeleton
    this.s = scale;
    this.seed = seed;
    this.M = new Float64Array(NB * 12);
    this.q = Float32Array.from(STAND); // pose now
    this.v = new Float32Array(NP);
    this.goal = STAND;
    this.w = 13 + (seed % 3); // how quickly they move, radians a second
    this.x = this.z = this.yaw = this.vx = this.vz = this.tx = this.tz = this.tyaw = 0;
    this.pace = 1.4;
    this.turnTo = true; // face the way they run
    this.flow = false; // passing through, do not slow down
    this.ph = seed * 0.37;
    this.t = seed * 1.7;
    this.feet = [foot(), foot()];
    this.lean = 0;
    this.look = { x: 0, y: 1.4, z: 9, w: 0, now: 0 };
    // a hand on a thing: palm position, handle direction, knuckle direction, and how much of it counts (now follows w)
    this.grab = [0, 1].map(() => ({ x: 0, y: 0, z: 0, gx: 0, gy: 1, gz: 0, ax: 0, ay: 0, az: 1, w: 0, now: 0, rate: 7, c: 1 }));
    this.speed = 0;
  }
  place(x, z, yaw) {
    this.x = this.tx = x;
    this.z = this.tz = z;
    this.yaw = this.tyaw = yaw;
    this.vx = this.vz = 0;
    this.q.set(this.goal);
    this.v.fill(0);
    this.feet.forEach((f, k) => {
      this.spot(k, x, z, yaw);
      Object.assign(f, { x: SP[0], z: SP[1], yaw: SP[2], y: 0, sw: false, h: this.goal[(k ? RS : LS) + FH] });
    });
    for (const g of this.grab) g.now = g.w;
  }
  goTo(x, z, yaw, pace = 1.5, turnTo = true) {
    this.tx = x;
    this.tz = z;
    this.tyaw = yaw;
    this.pace = pace;
    this.turnTo = turnTo;
  }
  get far() {
    return Math.hypot(this.tx - this.x, this.tz - this.z);
  }
  lookAt(x, y, z, w = 1) {
    const l = this.look;
    l.x = x;
    l.y = y;
    l.z = z;
    l.w = w;
  }
  hold(k, x, y, z, gx, gy, gz, ax, ay, az, w = 1) {
    const g = this.grab[k];
    g.x = x;
    g.y = y;
    g.z = z;
    g.gx = gx;
    g.gy = gy;
    g.gz = gz;
    g.ax = ax;
    g.ay = ay;
    g.az = az;
    g.w = w;
  }
  free(k) {
    this.grab[k < 0 ? 0 : k].w = 0;
    if (k < 0) this.grab[1].w = 0;
  }
  // where a foot belongs in the present pose if the body stood at x, z
  spot(k, x, z, yaw) {
    const q = this.goal,
      o = k ? RS : LS,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      fx = q[o + FX] * this.s,
      fz = q[o + FZ] * this.s;
    SP[0] = x + c * fx + s * fz;
    SP[1] = z - s * fx + c * fz;
    SP[2] = yaw + q[o + FY];
  }
  update(dt) {
    if (dt <= 0) return this.solve(0);
    this.t += dt;
    // ---- the body as a whole
    const dx = this.tx - this.x,
      dz = this.tz - this.z,
      far = Math.hypot(dx, dz),
      want = far < 0.015 ? 0 : this.flow ? this.pace : Math.min(this.pace, Math.sqrt(14 * far)),
      wx = far > 0 ? (dx / far) * want : 0,
      wz = far > 0 ? (dz / far) * want : 0,
      ex = wx - this.vx,
      ez = wz - this.vz,
      el = Math.hypot(ex, ez),
      k = el > 0 ? Math.min(1, (dt * 13) / el) : 0,
      ox = this.vx,
      oz = this.vz;
    this.vx += ex * k;
    this.vz += ez * k;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const sp = (this.speed = Math.hypot(this.vx, this.vz)),
      run = this.turnTo && far > 0.55 && sp > 0.5,
      dy = WR((run ? Math.atan2(this.vx, this.vz) : this.tyaw) - this.yaw);
    this.yaw += clamp(dy * (1 - Math.exp(-dt * 9)), -dt * 8, dt * 8);
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw),
      acc = ((this.vx - ox) * s + (this.vz - oz) * c) / dt;
    this.lean += (clamp(acc * 0.045, -0.22, 0.3) - this.lean) * (1 - Math.exp(-dt * 9));
    this.steps(dt, sp, far);
    // ---- the pose
    const q = this.q,
      v = this.v,
      G = this.goal,
      l = this.look;
    l.now += (l.w - l.now) * (1 - Math.exp(-dt * 6));
    let hy = 0,
      hp = 0;
    if (l.now > 0.01) {
      const H = B.head * 12,
        C = B.chest * 12,
        M = this.M,
        ax = l.x - M[H + 9],
        ay = l.y - M[H + 10] - 0.1 * this.s,
        az = l.z - M[H + 11],
        X = ax * M[C] + ay * M[C + 1] + az * M[C + 2],
        Y = ax * M[C + 3] + ay * M[C + 4] + az * M[C + 5],
        Z = ax * M[C + 6] + ay * M[C + 7] + az * M[C + 8];
      hy = Math.atan2(X, Z);
      // somebody behind you: look over the nearer shoulder, not round and round
      hy = clamp(hy, -1.35, 1.35) * l.now;
      hp = clamp(-Math.atan2(Y, Math.hypot(X, Z)), -0.75, 0.75) * l.now;
    }
    for (let i = 0; i < NP; i++) {
      const w = i >= I.hp && i <= I.hr ? 9 : this.w;
      let g = G[i];
      if (i === I.hy) g = G[i] * (1 - l.now) + hy;
      else if (i === I.hp) g = G[i] * (1 - l.now) + hp;
      else if (i === I.st) g += clamp(hy, -0.9, 0.9) * 0.3;
      v[i] += (w * w * (g - q[i]) - 1.62 * w * v[i]) * dt;
      q[i] += v[i] * dt;
    }
    for (const g of this.grab) {
      const d = g.w - g.now;
      g.now += clamp(d, -dt * g.rate, dt * g.rate);
    }
    this.solve(sp);
  }
  steps(dt, sp, far) {
    const F = this.feet,
      gait = sp > 0.42,
      L = 0.42 + 0.2 * sp,
      cyc = (2 * L) / Math.max(0.4, sp),
      duty = mix(0.6, 0.3, smooth(1.6, 4, sp)),
      run = smooth(1.6, 3.6, sp);
    if (gait) this.ph += dt / cyc;
    // standing: only one foot moves at a time, the worse placed one first
    let pick = -1,
      worst = 0;
    if (!gait && !F[0].sw && !F[1].sw)
      for (let k = 0; k < 2; k++) {
        this.spot(k, this.tx, this.tz, this.tyaw);
        const f = F[k],
          e = Math.hypot(SP[0] - f.x, SP[1] - f.z) + Math.abs(WR(SP[2] - f.yaw)) * 0.16;
        if (e > 0.07 && e > worst) {
          worst = e;
          pick = k;
        }
      }
    for (let k = 0; k < 2; k++) {
      const f = F[k],
        sd = k ? -1 : 1,
        o = k ? RS : LS;
      let start = pick === k,
        air = (1 - duty) * cyc;
      if (gait && !f.sw) {
        // lift off when the cycle says so, or a little sooner when the leg has run out of length
        const p = (((this.ph + k * 0.5) % 1) + 1) % 1;
        start = p >= duty ? p - duty < 0.5 * (1 - duty) : p > duty * 0.5 && f.over > 0.015;
        air = (1 - p) * cyc;
      }
      if (start) {
        f.sw = true;
        f.s = 0;
        f.gait = gait;
        f.fx = f.x;
        f.fz = f.z;
        f.fyaw = f.yaw;
        f.fh = f.h;
        f.dur = gait ? air : 0.2 + 0.14 * Math.min(1, worst);
        f.up = gait ? 0 : 0.035 + 0.07 * Math.min(1, worst);
      }
      if (f.sw) {
        f.s = Math.min(1, f.s + dt / f.dur);
        const u = f.s,
          left = (1 - u) * f.dur,
          reach = f.gait ? sp * (left + duty * cyc * 0.45) : 0;
        let gx, gz, gy;
        if (f.gait && far > reach) {
          // land ahead of where the body will be by then
          const m = 1 / (sp || 1),
            ux = this.vx * m,
            uz = this.vz * m,
            c = Math.cos(this.yaw),
            s = Math.sin(this.yaw),
            wd = mix(0.09, 0.055, run) * sd * this.s;
          gx = this.x + ux * reach + c * wd + s * 0.05;
          gz = this.z + uz * reach - s * wd + c * 0.05;
          gy = this.yaw + sd * 0.08;
        } else {
          this.spot(k, this.tx, this.tz, far > 0.55 ? this.yaw : this.tyaw);
          gx = SP[0];
          gz = SP[1];
          gy = SP[2];
        }
        const e = u * u * (3 - 2 * u);
        f.x = mix(f.fx, gx, e);
        f.z = mix(f.fz, gz, e);
        f.yaw = f.fyaw + WR(gy - f.fyaw) * e;
        const arc = Math.sin(Math.PI * u);
        if (f.gait) {
          f.y = arc * mix(0.045, 0.17, run) * (1.25 - 0.5 * u);
          // trail the toe, kick the heel up when running, then land heel first
          const kick = mix(0.75, 1.25, run),
            strike = mix(-0.28, -0.12, run);
          f.h = u < 0.35 ? mix(f.fh, kick, smooth(0, 0.35, u)) : mix(kick, strike, smooth(0.35, 0.92, u));
        } else {
          f.y = arc * f.up;
          f.h = mix(f.fh, this.goal[o + FH], e) + arc * 0.25;
        }
        if (u >= 1) {
          f.sw = false;
          f.y = 0;
        }
      } else {
        // planted: roll flat after landing, let the heel come up as the body goes over it
        let g = this.goal[o + FH];
        if (gait) {
          const m = 1 / (sp || 1),
            behind = ((this.x - f.x) * this.vx + (this.z - f.z) * this.vz) * m;
          g = smooth(0.0, 0.42, behind) * mix(0.55, 0.8, run);
        }
        f.h += (g - f.h) * (1 - Math.exp(-dt * (f.h < 0 ? 26 : 16)));
      }
    }
  }
  solve(sp) {
    const M = this.M,
      q = this.q,
      s = this.s,
      run = smooth(1.5, 3.4, sp),
      walk = smooth(0.25, 1.1, sp),
      a = this.ph * Math.PI * 2,
      ca = Math.cos(a) * walk,
      br = Math.sin(this.t * 1.7 + this.seed),
      sway = Math.sin(this.t * 0.55 + this.seed * 2) * (1 - walk);
    ROOT[0] = Math.cos(this.yaw);
    ROOT[2] = -Math.sin(this.yaw);
    ROOT[6] = Math.sin(this.yaw);
    ROOT[8] = Math.cos(this.yaw);
    // weight goes over the foot that is on the ground
    const F = this.feet,
      sh = (F[0].sw ? -1 : 0) + (F[1].sw ? 1 : 0),
      px = q[I.px] + sway * 0.012 + sh * mix(0.03, 0.012, run),
      pz = q[I.pz],
      bob = walk * mix(0.012, 0.03, run) * Math.cos(2 * a + mix(3.6, 0.9, run));
    let py = q[I.py] - 0.02 * walk - 0.035 * run + bob + br * 0.0015;
    M[9] = this.x + (ROOT[0] * px + ROOT[6] * pz) * s;
    M[11] = this.z + (ROOT[2] * px + ROOT[8] * pz) * s;
    M[10] = py * s;
    this.trunk(run, ca, br, sway, sh * walk, 0);
    this.reach(run, ca, br, sway, sh * walk);
    // feet decide how high the hips can be
    let drop = 0;
    for (let k = 0; k < 2; k++) {
      const f = F[k],
        sd = k ? -1 : 1,
        x = M[9] + (M[0] * sd * D.hipX - M[3] * D.hipDrop) * s,
        y = M[10] + (M[1] * sd * D.hipX - M[4] * D.hipDrop) * s,
        z = M[11] + (M[2] * sd * D.hipX - M[5] * D.hipDrop) * s,
        max = (D.th + D.sh) * s * 0.995;
      f.r = f.h;
      f.over = 0;
      for (let i = 0; i < 5; i++) {
        this.ankle(f, s);
        const h2 = (AN[0] - x) ** 2 + (AN[2] - z) ** 2,
          d = Math.sqrt(h2 + (AN[1] - y) ** 2);
        if (d <= max) break;
        if (!f.sw && f.r < 0.95 && i < 4) f.r += 0.17;
        else {
          f.over = y - AN[1] - Math.sqrt(Math.max(0, max * max - h2));
          drop = Math.max(drop, f.over);
        }
      }
    }
    M[10] -= Math.min(drop, 0.3);
    this.stack();
    // ---- legs
    for (let k = 0; k < 2; k++) {
      const f = F[k],
        sd = k ? -1 : 1,
        o1 = (B.th + k * LEG) * 12,
        o2 = (B.sh + k * LEG) * 12,
        o3 = (B.ft + k * LEG) * 12,
        o4 = (B.to + k * LEG) * 12,
        fy = this.yaw + WR(f.yaw - this.yaw) * 0.7 + sd * 0.06;
      put(M, o1, 0, sd * D.hipX * s, -D.hipDrop * s, 0);
      this.ankle(f, s);
      limb(M, o1, o2, AN[0], AN[1], AN[2], D.th * s, D.sh * s, Math.sin(fy), 0, Math.cos(fy), false);
      ROOT2[0] = Math.cos(f.yaw);
      ROOT2[2] = -Math.sin(f.yaw);
      ROOT2[6] = Math.sin(f.yaw);
      ROOT2[8] = Math.cos(f.yaw);
      turn(M, o3, ROOT2, 0, f.r, 0, 0);
      M[o3 + 9] = E[0];
      M[o3 + 10] = E[1];
      M[o3 + 11] = E[2];
      turn(M, o4, ROOT2, 0, f.r < 0 ? f.r : f.sw ? f.r * 0.6 : 0, 0, 0);
      put(M, o4, o3, 0, -D.ankle * s, D.ball * s);
    }
    // ---- arms
    for (let k = 0; k < 2; k++) this.arm(k, k ? RS : LS, run, walk, ca);
  }
  // hips, spine, chest and head turn as the pose says; lean bends the whole back further forward
  trunk(run, ca, br, sway, sh, lean) {
    const M = this.M,
      q = this.q,
      S1 = B.spine * 12,
      C = B.chest * 12,
      N = B.neck * 12,
      H = B.head * 12,
      sp1 = q[I.sp] + 0.1 * run + this.lean * 0.5 + br * 0.006 + lean * 0.6,
      tw = q[I.st] + ca * mix(0.14, 0.3, run),
      sr = q[I.sr] - sway * 0.02;
    turn(M, 0, ROOT, 0, q[I.pp] + 0.07 * run + this.lean * 0.45 + lean * 0.5, q[I.pw] - ca * mix(0.1, 0.16, run), q[I.pr] - sh * 0.035 + sway * 0.015);
    turn(M, S1, M, 0, sp1 * 0.5, tw * 0.45, sr * 0.5);
    turn(M, C, M, S1, sp1 * 0.5, tw * 0.55, sr * 0.5);
    const hp = q[I.hp] - (q[I.sp] + q[I.pp] + 0.17 * run + this.lean + lean) * 0.55 * (1 - this.look.now) - lean * 0.4 * this.look.now,
      hy = q[I.hy];
    turn(M, N, M, C, hp * 0.4, hy * 0.4, q[I.hr] * 0.4);
    turn(M, H, M, N, hp * 0.6, hy * 0.6, q[I.hr] * 0.6);
    this.stack();
  }
  stack() {
    const M = this.M,
      s = this.s,
      S1 = B.spine * 12,
      C = B.chest * 12,
      N = B.neck * 12;
    put(M, S1, 0, 0, D.spine * s, 0);
    put(M, C, S1, 0, D.chest * s, 0);
    put(M, N, C, 0, D.neckY * s, D.neckZ * s);
    put(M, B.head * 12, N, 0, D.headY * s, D.headZ * s);
  }
  // a hand that has to be somewhere takes the body along: first bend the back, then move the hips
  reach(run, ca, br, sway, sh) {
    const g = this.grab;
    if (g[0].now <= 0 && g[1].now <= 0) return;
    this.short();
    const f = RE[0] * ROOT[6] + RE[2] * ROOT[8],
      lean = clamp(Math.max(0, f) * 1.5 + Math.max(0, -RE[1]) * 1.1, 0, 0.62);
    if (lean > 0.001) {
      this.trunk(run, ca, br, sway, sh, lean);
      this.short();
    }
    const l = Math.hypot(RE[0], RE[1], RE[2]),
      k = l > 0.36 ? 0.36 / l : 1,
      M = this.M;
    if (l < 1e-5) return;
    M[9] += RE[0] * k;
    M[10] = Math.max(0.2 * this.s, M[10] + RE[1] * k);
    M[11] += RE[2] * k;
    this.stack();
  }
  // how far the shoulders would have to come for both hands to get there
  short() {
    const M = this.M,
      s = this.s,
      C = B.chest * 12,
      max = (D.ua + D.fa) * s * 0.965;
    RE[0] = RE[1] = RE[2] = 0;
    for (let n = 0; n < 5; n++) {
      let ok = true;
      for (let k = 0; k < 2; k++) {
        const g = this.grab[k],
          w = g.now * g.now * (3 - 2 * g.now);
        if (w <= 0) continue;
        const al = (D.gripY * s) / (Math.hypot(g.ax, g.ay, g.az) || 1),
          sx = (k ? -1 : 1) * (D.clX + D.shX) * s,
          sy = (D.clY + D.shY) * s,
          x = g.x - g.ax * al - M[C + 9] - M[C] * sx - M[C + 3] * sy - RE[0],
          y = g.y - g.ay * al - M[C + 10] - M[C + 1] * sx - M[C + 4] * sy - RE[1],
          z = g.z - g.az * al - M[C + 11] - M[C + 2] * sx - M[C + 5] * sy - RE[2],
          d = Math.hypot(x, y, z),
          e = ((d - max) / d) * w;
        if (e <= 0.002) continue;
        ok = false;
        RE[0] += x * e;
        RE[1] += y * e;
        RE[2] += z * e;
      }
      if (ok) break;
    }
  }
  // ankle of a foot that pivots on its ball, or on its heel when the toes are up
  ankle(f, s) {
    const h = f.r,
      y = (D.ankle * Math.cos(h) + D.ball * Math.sin(h)) * s + f.y + (h < 0 ? Math.sin(-h) * 0.19 * s : 0),
      z = (D.ankle * Math.sin(h) - D.ball * Math.cos(h)) * s;
    AN[0] = f.x + Math.sin(f.yaw) * z;
    AN[1] = y;
    AN[2] = f.z + Math.cos(f.yaw) * z;
  }
  arm(k, o, run, walk, ca) {
    const M = this.M,
      q = this.q,
      s = this.s,
      sd = k ? -1 : 1,
      C = B.chest * 12,
      cl = (B.cl + k * ARM) * 12,
      ua = (B.ua + k * ARM) * 12,
      fa = (B.fa + k * ARM) * 12,
      ha = (B.ha + k * ARM) * 12,
      g = this.grab[k],
      w = g.now * g.now * (3 - 2 * g.now);
    // the free hand in the chest frame, swinging when they walk or run
    let hx = q[o + HX],
      hy = q[o + HX + 1],
      hz = q[o + HX + 2],
      ax = q[o + AX],
      ay = q[o + AX + 1],
      az = q[o + AX + 2],
      gx = q[o + GX],
      gy = q[o + GX + 1],
      gz = q[o + GX + 2];
    if (walk > 0) {
      const sw = -sd * ca;
      hz += sw * 0.17 * (1 - run);
      hx = mix(hx, sd * (0.235 - sw * 0.05), run);
      hy = mix(hy, -0.2 + Math.max(0, sw) * 0.14, run);
      hz = mix(hz, 0.14 + sw * 0.24, run);
      ax = mix(ax, -sd * 0.25, run);
      ay = mix(ay, 0.15 + sw * 0.35, run);
      az = mix(az, 1, run);
      gx = mix(gx, -sd * 0.1, run);
      gy = mix(gy, 1, run);
      gz = mix(gz, 0, run);
    }
    // chest frame to world
    let X = M[C + 9] + (M[C] * hx + M[C + 3] * hy + M[C + 6] * hz) * s,
      Y = M[C + 10] + (M[C + 1] * hx + M[C + 4] * hy + M[C + 7] * hz) * s,
      Z = M[C + 11] + (M[C + 2] * hx + M[C + 5] * hy + M[C + 8] * hz) * s;
    let Ax = M[C] * ax + M[C + 3] * ay + M[C + 6] * az,
      Ay = M[C + 1] * ax + M[C + 4] * ay + M[C + 7] * az,
      Az = M[C + 2] * ax + M[C + 5] * ay + M[C + 8] * az,
      Gx = M[C] * gx + M[C + 3] * gy + M[C + 6] * gz,
      Gy = M[C + 1] * gx + M[C + 4] * gy + M[C + 7] * gz,
      Gz = M[C + 2] * gx + M[C + 5] * gy + M[C + 8] * gz;
    if (w > 0) {
      X = mix(X, g.x, w);
      Y = mix(Y, g.y, w);
      Z = mix(Z, g.z, w);
      const la = 1 / (Math.hypot(Ax, Ay, Az) || 1),
        lg = 1 / (Math.hypot(Gx, Gy, Gz) || 1);
      Ax = mix(Ax * la, g.ax, w);
      Ay = mix(Ay * la, g.ay, w);
      Az = mix(Az * la, g.az, w);
      Gx = mix(Gx * lg, g.gx, w);
      Gy = mix(Gy * lg, g.gy, w);
      Gz = mix(Gz * lg, g.gz, w);
    }
    // hand frame: Y away from the knuckles, Z towards the thumb end of the handle
    let l = 1 / (Math.hypot(Gx, Gy, Gz) || 1);
    Gx *= l;
    Gy *= l;
    Gz *= l;
    const d = Ax * Gx + Ay * Gy + Az * Gz;
    Ax -= Gx * d;
    Ay -= Gy * d;
    Az -= Gz * d;
    l = -1 / (Math.hypot(Ax, Ay, Az) || 1);
    Ax *= l;
    Ay *= l;
    Az *= l;
    M[ha + 3] = Ax;
    M[ha + 4] = Ay;
    M[ha + 5] = Az;
    M[ha + 6] = Gx;
    M[ha + 7] = Gy;
    M[ha + 8] = Gz;
    M[ha] = Ay * Gz - Az * Gy;
    M[ha + 1] = Az * Gx - Ax * Gz;
    M[ha + 2] = Ax * Gy - Ay * Gx;
    // the wrist that puts the palm there
    const ox = sd * D.gripX * s,
      oy = D.gripY * s,
      wx = X + M[ha] * ox + M[ha + 3] * oy,
      wy = Y + M[ha + 1] * ox + M[ha + 4] * oy,
      wz = Z + M[ha + 2] * ox + M[ha + 5] * oy;
    // the shoulder follows a high or a long reach
    const rx = wx - M[C + 9],
      ry = wy - M[C + 10],
      rz = wz - M[C + 11],
      up = (rx * M[C + 3] + ry * M[C + 4] + rz * M[C + 5]) / s,
      ah = (rx * M[C + 6] + ry * M[C + 7] + rz * M[C + 8]) / s,
      far = Math.hypot(rx, ry, rz) / s;
    turn(M, cl, M, C, 0, -sd * clamp((ah - 0.18) * 0.9, -0.2, 0.45), sd * (smooth(0.05, 0.65, up) * 0.55 + smooth(0.5, 0.75, far) * 0.06));
    put(M, cl, C, sd * D.clX * s, D.clY * s, 0);
    put(M, ua, cl, sd * D.shX * s, D.shY * s, 0);
    // elbow direction, in the chest frame; a raised hand swings it outwards
    const e = o + PX,
      pu = smooth(0.1, 0.5, up),
      px = q[e] + sd * pu * 0.9,
      py = q[e + 1] - pu * 0.2,
      pz = q[e + 2] * (1 - pu * 0.5);
    limb(M, ua, fa, wx, wy, wz, D.ua * s, D.fa * s, M[C] * px + M[C + 3] * py + M[C + 6] * pz, M[C + 1] * px + M[C + 4] * py + M[C + 7] * pz, M[C + 2] * px + M[C + 5] * py + M[C + 8] * pz, true);
    M[ha + 9] = E[0];
    M[ha + 10] = E[1];
    M[ha + 11] = E[2];
    // half of the wrist's twist happens along the forearm
    const kx = M[fa] * M[ha] + M[fa + 1] * M[ha + 1] + M[fa + 2] * M[ha + 2],
      m = kx < -0.6 ? 0.25 : 0.55;
    hang(M, fa, -M[fa + 3], -M[fa + 4], -M[fa + 5], M[fa] + M[ha] * m, M[fa + 1] + M[ha + 1] * m, M[fa + 2] + M[ha + 2] * m);
    const cu = mix(q[o + CU], g.c, w),
      f1 = (B.f1 + k * ARM) * 12,
      f2 = (B.f2 + k * ARM) * 12;
    turn(M, f1, M, ha, 0, 0, -sd * (0.12 + cu * 1.2));
    put(M, f1, ha, 0, -D.f1 * s, 0);
    turn(M, f2, M, f1, 0, 0, -sd * (0.12 + cu * 1.45));
    put(M, f2, f1, 0, -D.f2 * s, 0);
  }
  // a thing in the hand: origin in the palm, Z along the handle to the thumb end, -Y where the knuckles point
  handFrame(k, out, o) {
    const M = this.M,
      ha = (B.ha + k * ARM) * 12;
    for (let i = 0; i < 9; i++) out[o + i] = M[ha + i];
    const x = -(k ? -1 : 1) * D.gripX * this.s,
      y = -D.gripY * this.s;
    for (let i = 0; i < 3; i++) out[o + 9 + i] = M[ha + 9 + i] + M[ha + i] * x + M[ha + 3 + i] * y;
  }
  write(out) {
    for (let b = 0; b < NB; b++) skinMatrix(out, (this.first + b) * 16, this.M, b * 12, BIND, b * 12, this.s);
  }
}
const SP = new Float64Array(3),
  RE = new Float64Array(3),
  AN = new Float64Array(3),
  ROOT = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
  ROOT2 = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

// out[o..] = frame M[m..] * scale * inverse of the bind frame, as a column-major 4x4
function skinMatrix(out, o, M, m, A, a, s) {
  let tx = M[m + 9],
    ty = M[m + 10],
    tz = M[m + 11];
  const px = A[a + 9],
    py = A[a + 10],
    pz = A[a + 11];
  for (let c = 0; c < 3; c++) {
    const i = A[a + c] * s,
      j = A[a + 3 + c] * s,
      k = A[a + 6 + c] * s,
      x = M[m] * i + M[m + 3] * j + M[m + 6] * k,
      y = M[m + 1] * i + M[m + 4] * j + M[m + 7] * k,
      z = M[m + 2] * i + M[m + 5] * j + M[m + 8] * k,
      p = c === 0 ? px : c === 1 ? py : pz;
    out[o + c * 4] = x;
    out[o + c * 4 + 1] = y;
    out[o + c * 4 + 2] = z;
    out[o + c * 4 + 3] = 0;
    tx -= x * p;
    ty -= y * p;
    tz -= z * p;
  }
  out[o + 12] = tx;
  out[o + 13] = ty;
  out[o + 14] = tz;
  out[o + 15] = 1;
}
const ONE = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]);
// a loose thing modelled around its own origin
export const writeThing = (out, bone, M, m) => skinMatrix(out, bone * 16, M, m, ONE, 0, 1);
