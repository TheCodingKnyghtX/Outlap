// Smoke, dust, spray, sparks: what is thrown into the air, when and how much. The parts that move and draw it are in
// fx/puffs.js (soft puffs, own scene) and fx/sharp.js (streaks and small solids, in the main scene).
import { U, clamp } from './shared.js';
import { Puffs } from './fx/puffs.js';
import { Streaks, Bits } from './fx/sharp.js';

// How each kind of puff looks and moves. Colours are linear, before light. Sizes are radii in metres.
//   row: atlas row, 0 billowing, 1 torn, 2 grainy; mix: share taken from row 2 instead. a: opacity when fresh. ero: break-up at birth and at the end.
//   quick: shorter life at speed, so a dense trail thins out after some 15 m whatever the speed.
//   soft: edge softness. thick: how much opacity is left however wide it spreads. lift: up or down, m/s2. wake: how much the air behind the car carries it. turb: slow roll, m. long: how far speed draws it out along the road.
const base = {
  long: 0,
  row: 0,
  mix: 0,
  jit: 0.1,
  spin: 1.4,
  fade: 0.05,
  stretch: 0.02,
  wake: 1,
  turb: 0.2,
  lift: 0,
  drag: 1.6,
  grow: 1.6,
  soft: 0.6,
  thick: 0.25,
};
export const KINDS = {
  // tyre smoke: dense blue-white billows close to the tyre, then a wide thin veil that ties them together
  smoke: {
    ...base,
    mix: 0.35,
    col: [0.93, 0.94, 0.96],
    s0: [0.3, 0.52],
    s1: [0.8, 2.1],
    life: [0.9, 2.5],
    a: 1,
    thick: 0.4,
    quick: 1,
    soft: 0.5,
    ero: [-0.35, 0.95],
    lift: 0.3,
    turb: 0.25,
    long: 1,
  },
  veil: {
    ...base,
    row: 1,
    col: [0.93, 0.94, 0.96],
    s0: [0.35, 0.6],
    s1: [1.7, 3],
    life: [1.6, 3.2],
    a: 0.27,
    ero: [0, 0.8],
    lift: 0.22,
    soft: 1,
    fade: 0.25,
    turb: 0.4,
    long: 1.2,
  },
  // dry earth out of the grass: thin, brown-green, low, soon gone
  grass: {
    ...base,
    row: 2,
    col: [0.4, 0.32, 0.21],
    s0: [0.2, 0.36],
    s1: [0.7, 1.6],
    life: [0.7, 1.8],
    a: 0.62,
    soft: 0.85,
    ero: [0.05, 0.95],
    drag: 2.2,
    lift: 0.1,
    long: 1,
  },
  // gravel trap: thick pale tan clouds that roll and hang
  gravel: {
    ...base,
    row: 2,
    col: [0.52, 0.43, 0.3],
    s0: [0.24, 0.5],
    s1: [1.2, 2.9],
    life: [1.5, 3.6],
    a: 0.95,
    thick: 0.35,
    ero: [-0.2, 0.85],
    drag: 1.9,
    lift: 0.18,
    grow: 1.9,
    turb: 0.3,
    long: 0.8,
  },
  // kerbs: a quick, pale, flat puff of paint and rubber dust
  kerb: {
    ...base,
    row: 2,
    col: [0.55, 0.53, 0.5],
    s0: [0.08, 0.16],
    s1: [0.35, 0.8],
    life: [0.3, 0.75],
    a: 0.3,
    ero: [0.1, 0.95],
    drag: 3,
    wake: 1.3,
    long: 1.2,
  },
  // paved run-off: what the wind left there
  runoff: {
    ...base,
    row: 1,
    col: [0.45, 0.41, 0.35],
    s0: [0.15, 0.3],
    s1: [0.7, 1.5],
    life: [0.6, 1.4],
    a: 0.14,
    ero: [0.1, 0.9],
    drag: 2.4,
    long: 1,
  },
  // wet road: a dense plume off each tyre, and the mist the car leaves hanging
  // colours above 1: thin water scatters light forward, it is brighter than any paint
  spray: {
    ...base,
    row: 1,
    mix: 0.35,
    col: [1.3, 1.33, 1.37],
    s0: [0.36, 0.62],
    s1: [1, 2.4],
    life: [0.9, 2.1],
    a: 0.72,
    thick: 0.35,
    ero: [-0.1, 0.8],
    drag: 2.1,
    lift: -0.3,
    grow: 2.4,
    stretch: 0.03,
    wake: 1.3,
    soft: 1.1,
    long: 1.1,
  },
  mist: {
    ...base,
    row: 0,
    mix: 0.4,
    col: [1.3, 1.33, 1.37],
    s0: [0.6, 1],
    s1: [2.4, 4.4],
    life: [2.6, 5],
    a: 0.42,
    thick: 0.45,
    ero: [0, 0.75],
    drag: 1.7,
    lift: 0.05,
    grow: 1.2,
    soft: 1.2,
    fade: 0.3,
    wake: 1.4,
    turb: 0.5,
    long: 1.2,
  },
  // hits: masonry dust, or rubber and grime from a tyre wall
  wall: {
    ...base,
    row: 2,
    mix: 0.3,
    col: [0.62, 0.58, 0.52],
    s0: [0.2, 0.45],
    s1: [0.8, 2.2],
    life: [0.9, 3],
    a: 0.95,
    thick: 0.45,
    soft: 0.6,
    ero: [-0.2, 0.9],
    drag: 2.6,
    lift: 0.12,
    grow: 2.4,
    wake: 0.3,
  },
  // engine: steam from a hot one, oil smoke from a broken one
  steam: {
    ...base,
    mix: 0.5,
    col: [0.93, 0.95, 0.97],
    s0: [0.16, 0.3],
    s1: [0.8, 1.7],
    life: [0.8, 1.7],
    a: 0.5,
    ero: [0, 0.9],
    soft: 1.1,
    lift: 0.9,
    long: 1,
  },
  oil: {
    ...base,
    mix: 0.5,
    col: [0.06, 0.056, 0.053],
    s0: [0.2, 0.36],
    s1: [0.9, 2.2],
    life: [1.2, 2.8],
    a: 0.95,
    thick: 0.4,
    soft: 0.8,
    ero: [-0.2, 0.9],
    lift: 0.7,
    long: 1,
  },
  exhaust: {
    ...base,
    row: 1,
    col: [0.3, 0.3, 0.31],
    s0: [0.05, 0.09],
    s1: [0.25, 0.5],
    life: [0.25, 0.5],
    a: 0.3,
    ero: [0.1, 0.95],
    drag: 3,
    grow: 4,
    wake: 1.5,
  },
};
// the same off a stack of tyres: darker, rubber and grime
KINDS.grime = { ...KINDS.wall, col: [0.3, 0.285, 0.27], a: 0.75 };
const { smoke, veil, grass, gravel, kerb, runoff, spray, mist, wall, grime, steam, oil, exhaust } = KINDS;
// by quality level: spacing of the puffs, and their size to make up for it
const GAP = [2.1, 1.35, 1, 0.8],
  SIZE = [1.3, 1.12, 1, 1];
// metres from the eye where puffs begin to show and where they are fully there
const NEAR = { cockpit: [1.5, 4.5], bonnet: [1.5, 5], nose: [1.5, 5], tcam: [1.5, 5], chase: [0.8, 4.2], far: [2, 8], tv: [0.8, 4] };
const r = Math.random,
  rs = () => r() * 2 - 1;

export class Particles {
  constructor(scene, max, level = 2) {
    this.level = level;
    this.puffs = new Puffs(max, level);
    this.streaks = new Streaks(scene, [60, 160, 320, 480][level]);
    this.bits = new Bits(scene, [30, 70, 130, 200][level]);
    this.scene = this.puffs.scene; // soft puffs only; post.js draws it over the finished scene
    this.spray = 0; // 0 to 1, water in the air at the car, for the windscreen
    // one running trail per wheel and purpose, so that puffs are laid by distance, not by frame
    this.tr = Array.from({ length: 24 }, () => ({ on: false, x: 0, y: 0, z: 0, acc: 0, s: 0 }));
    this.q = new Float32Array(16 * 5); // x y z, seconds since it left the tyre, distance along the trail
    this.guns = []; // wheel guns at work, see emitCue
    this.gap = GAP[level];
    this.big = SIZE[level];
  }
  get any() {
    return this.puffs.geo.instanceCount > 0;
  }
  puff(K, x, y, z, vx, vy, vz, gy, amount, size, pre, nx, ny, nz) {
    this.puffs.puff(K, x, y, z, vx, vy, vz, gy, amount, (size || 1) * this.big, pre, nx, ny, nz);
  }
  // how many puffs trail `i` gets this frame, one every `gap` metres plus `rate` a second; where they go is in this.q
  lay(i, C, dt, gap, rate) {
    const T = this.tr[i],
      dx = C[0] - T.x,
      dy = C[1] - T.y,
      dz = C[2] - T.z,
      d = Math.hypot(dx, dy, dz),
      thin = this.puffs.thin / this.gap;
    let n = 0;
    if (T.on && d < 9) {
      const add = (d / gap + rate * dt) * thin,
        a0 = T.acc;
      n = Math.min(16, Math.floor(a0 + add));
      T.acc = a0 + add - Math.floor(a0 + add);
      for (let k = 0; k < n; k++) {
        // When capped, cover the entire segment even after a slow frame.
        const u = n === 16 && add + a0 >= 17 ? (k + 0.5) / n : clamp((k + 1 - a0) / add, 0, 1),
          o = k * 5;
        this.q[o] = T.x + dx * u;
        this.q[o + 1] = T.y + dy * u;
        this.q[o + 2] = T.z + dz * u;
        this.q[o + 3] = (1 - u) * dt;
        this.q[o + 4] = T.s + d * u;
      }
      T.s += d + dt * rate * 0.1;
    } else {
      T.acc = r();
      T.s = r() * 50;
    }
    T.on = true;
    T.x = C[0];
    T.y = C[1];
    T.z = C[2];
    return n;
  }
  stop(i) {
    this.tr[i].on = false;
  }
  // post.js calls this before the scene is drawn
  shade(r) {
    this.puffs.sun?.draw(r);
  }
  // view: the camera's name. Close to the eye puffs thin out, further in the views he drives in, so his own smoke
  // never hides the car or the road
  update(dt, wx, wz, cam, view) {
    cam.updateMatrixWorld();
    const n = NEAR[view] || NEAR.tv;
    this.puffs.mat.uniforms.uNear.value.set(n[0], n[1], view && view !== 'tv' ? 0.6 : 0);
    this.puffs.update(dt, wx, wz, cam, n[0]);
    this.streaks.update(dt);
    this.bits.update(dt);
    this.spray *= Math.exp(-dt * 3);
  }
  // until sky.js fills these in itself
  light(sky) {
    if (sky.share || !sky.dir) return;
    U.uSunDir.value.copy(sky.dir);
    U.uSunCol.value.copy(sky.sun.color).multiplyScalar(sky.sun.intensity);
    U.uSkyCol.value.copy(sky.hemi.color).multiplyScalar(sky.hemi.intensity + (U.uNight.value ? 0.4 : 1.9));
    U.uGndCol.value.copy(sky.hemi.groundColor).multiplyScalar(sky.hemi.intensity * 0.8 + 0.5);
    U.uFogCol.value.copy(sky.fog.color);
    U.uFogDen.value = sky.fog.density;
  }
  clear() {
    this.puffs.clear();
    this.streaks.clear();
    this.bits.clear();
    for (const t of this.tr) t.on = false;
    this.guns.length = 0;
    this.spray = 0;
  }
  dispose() {
    this.puffs.dispose();
    this.streaks.dispose();
    this.bits.dispose();
  }
}

// uneven along the trail, so it swells and thins like a real cloud instead of repeating
const lumps = (s) => 0.5 + 0.28 * Math.sin(s * 0.83 + 2.1 * Math.sin(s * 0.31)) + 0.22 * Math.sin(s * 2.17 + 1.3);

// one puff of a trail: placed off the middle line and moving away from it, and told which side it is on
function trailPuff(fx, K, k, lf, spread, up, vx, vy, vz, open, gy, amount, size) {
  const q = fx.q,
    o = k * 5,
    a = r() * 3.6 - 0.2,
    e = 0.35 + 0.65 * Math.sqrt(r()),
    c = Math.cos(a) * e,
    s = Math.max(0, Math.sin(a)) * e;
  fx.puff(
    K,
    q[o] + lf[0] * c * spread,
    q[o + 1] + 0.08 + s * up,
    q[o + 2] + lf[2] * c * spread,
    vx + lf[0] * c * open + rs() * 0.3,
    vy + s * open * 0.8,
    vz + lf[2] * c * open + rs() * 0.3,
    gy,
    amount,
    size,
    q[o + 3],
    lf[0] * c,
    s * 1.3 - 0.35,
    lf[2] * c,
  );
}

// gy: the ground they bounce on, if that is not where they start
export function emitSparks(G, x, y, z, n, up, vel, gy = y) {
  const v = vel || (G.car ? G.car.vel : [0, 0, 0]),
    fx = G.fx,
    m = Math.ceil(n * [0.4, 0.8, 1.2, 1.6][fx.level]);
  for (let k = 0; k < m; k++) {
    const e = 0.4 + 0.6 * r(),
      hot = 7 + r() * 9;
    fx.streaks.add(
      0,
      x + rs() * 0.15,
      y + 0.02,
      z + rs() * 0.15,
      v[0] * (0.35 + 0.5 * r()) + rs() * 4.5 * e,
      (0.5 + r() * r() * 6) * up,
      v[2] * (0.35 + 0.5 * r()) + rs() * 4.5 * e,
      0.006 + r() * 0.008,
      0.2 + r() * r() * 0.9,
      hot,
      hot * 0.62,
      hot * 0.26,
      gy,
    );
  }
}

// Called once per drawn frame, live and in replays. G.fx, G.skids, G.model, G.spec, G.weather, G.lights are used;
// c is the car, or the replay's stand-in with input, engHealth, engHeat and pitLimiter.
export function emitEffects(G, dt, W, vel, c) {
  const w0 = G.weather,
    fx = G.fx,
    sp = Math.hypot(vel[0], vel[2]),
    R = G.model.root,
    form = G.spec.id === 'formula',
    k0 = fx.puffs.wake;
  // pose() has just moved the car; its matrix would otherwise be a frame old, a metre at speed
  R.updateMatrix();
  R.matrixWorld.copy(R.matrix);
  // the air the car drags along
  const e = R.matrixWorld.elements,
    rear = -G.spec.dims.rear;
  k0.on = sp > 3;
  k0.fx = e[8];
  k0.fz = e[10];
  k0.x = e[12] + e[8] * rear;
  k0.y = W[2].C[1] || e[13] - G.spec.h;
  k0.z = e[14] + e[10] * rear;
  k0.vx = vel[0];
  k0.vz = vel[2];
  k0.swirl = sp * (form ? 0.11 : 0.065);
  k0.half = form ? 0.45 : 0.75;

  // its lamps colour the smoke and spray round it
  const brake = c.input.brake > 0.04,
    rainOn = w0.wetness > 0.15 || c.pitLimiter,
    blink = rainOn && (U.uTime.value * 4) % 1 < 0.5,
    u = fx.puffs.mat.uniforms,
    L = G.model.lamps,
    red = (brake ? 1.1 : G.lights ? 0.4 : 0) + (blink ? 0.4 : 0);
  u.uAhead.value.set(e[8], e[9], e[10]);
  u.uTailP.value.set(0, L?.tail?.[0]?.[1] ?? (form ? 0.35 : 0.72), rear - 0.15).applyMatrix4(R.matrixWorld);
  // full sun drowns the lamps; under cloud and at night they carry
  const lit = U.uSunCol.value.g * 0.55 + U.uSkyCol.value.g * 0.5,
    glow = red / (1 + 3 * lit * lit);
  u.uTailC.value.setRGB(glow, glow * 0.07, glow * 0.04);
  u.uHeadP.value.set(0, L?.head?.[0]?.[1] ?? 0.64, G.spec.dims.front).applyMatrix4(R.matrixWorld);
  u.uHeadC.value.setRGB(1, 0.98, 0.93).multiplyScalar(G.lights && L?.head?.length !== 0 ? (U.uNight.value > 0.5 ? 9 : 4) : 0);

  const long = clamp((sp - 6) * 0.024, 0, 1.1) / Math.max(sp, 0.1);
  fx.puffs.ex = vel[0] * long;
  fx.puffs.ez = vel[2] * long;
  fx.puffs.span = clamp(20 / (sp + 1), 0.6, 1);

  let wetAir = 0;
  for (let i = 0; i < 4; i++) {
    const w = W[i],
      t = i * 5,
      C = w.C;
    if (w.off) {
      if (w.contact && sp > 4 && r() < dt * 50) emitSparks(G, C[0], C[1] + 0.02, C[2], 3, 0.7, vel);
      G.skids.last[i] = null;
      continue;
    }
    if (!w.contact) {
      G.skids.last[i] = null;
      for (let j = 0; j < 5; j++) fx.stop(t + j);
      continue;
    }
    const hard = w.surf <= 2 || w.surf === 5,
      sl = clamp((w.rho - 0.95) / 1.6, 0, 1) * clamp(w.slideV / 4, 0, 1.4),
      wet = clamp(w.film * 4, 0, 1),
      gy = C[1],
      rr = i < 2 ? G.spec.wheel.rF : G.spec.wheel.rR,
      over = (w.om || 0) * rr - sp; // tyre surface against the road: above 0 spinning, below 0 locking
    if (hard) {
      G.skids.mark(
        i,
        C[0],
        C[1],
        C[2],
        w.lf[0],
        w.lf[2],
        w.wid * 0.82,
        clamp(sl * 0.75 * (1 - wet) * clamp(w.Fz / 3500, 0, 1), 0, 0.72),
        false,
      );
      if (wet < 0.4 && sl > 0.12) {
        // a spinning tyre shoots its smoke back, a locked one drags it along
        const back = over > 1.5 ? Math.min(7, over * 0.3) : 0,
          keep = over < -2 ? 0.3 : 0.2,
          vx = vel[0] * keep - w.fw[0] * back,
          vz = vel[2] * keep - w.fw[2] * back,
          n = fx.lay(t, C, dt, 0.3 + sp * 0.006, 20 * sl),
          open = 0.9 + sl * 0.8;
        for (let k = 0; k < n; k++) {
          const l = lumps(fx.q[k * 5 + 4] + i * 7);
          trailPuff(
            fx,
            smoke,
            k,
            w.lf,
            w.wid * 0.6,
            0.3,
            vx,
            0.25,
            vz,
            open,
            gy,
            (0.35 + 0.85 * sl) * (0.7 + l * 0.55),
            0.65 + 0.35 * sl + l * 0.4,
          );
        }
        const h = fx.lay(t + 1, C, dt, 1 + sp * 0.012, 7 * sl);
        for (let k = 0; k < h; k++) trailPuff(fx, veil, k, w.lf, w.wid, 0.5, vx, 0.3, vz, open, gy, 0.4 + sl, 1);
      } else {
        fx.stop(t);
        fx.stop(t + 1);
      }
      if (wet > 0.04 && sp > 7) {
        // water: the tread lifts it, the wake takes it up and leaves it hanging
        const k1 = wet * clamp((sp - 5) / 32, 0.08, 1.15),
          heavy = w.front ? 0.6 : 1,
          n = fx.lay(t + 2, C, dt, w.front ? 0.9 + sp * 0.005 : 0.3 + sp * 0.003, 0),
          lift = 0.8 + sp * 0.065;
        wetAir = Math.max(wetAir, k1);
        for (let k = 0; k < n; k++) {
          const l = lumps(fx.q[k * 5 + 4] * 1.4 + i * 9),
            carry = (w.front ? 0.25 : 0.48) + 0.35 * r(); // some of it is dragged along close behind the car

          // behind the car the two rear plumes are joined by what the floor and the diffuser throw up
          if (!w.front && k & 1) {
            const m = (i % 2 ? 1 : -1) * r() * G.spec.trackR * 0.5;
            fx.q[k * 5] += w.lf[0] * m;
            fx.q[k * 5 + 2] += w.lf[2] * m;
          }
          trailPuff(
            fx,
            spray,
            k,
            w.lf,
            w.wid * 0.6,
            0.35,
            vel[0] * carry,
            lift * (0.4 + r() * 0.9),
            vel[2] * carry,
            1.4,
            gy,
            heavy * (0.4 + k1 * 1.1) * (0.6 + l * 0.8),
            0.6 + k1 * 0.45,
          );
        }
        if (!w.front) {
          const m = fx.level ? fx.lay(t + 3, C, dt, 2 + sp * 0.02, 0) : 0;
          for (let k = 0; k < m; k++)
            trailPuff(fx, mist, k, w.lf, 0.7, 0.8, vel[0] * 0.3, lift * 0.45, vel[2] * 0.3, 0.8, gy, 0.35 + k1 * 0.85, 0.7 + k1 * 0.4);
        }
        // heavy drops, thrown wide where water stands
        const pool = clamp((w.film - 0.5) * 1.2, 0, 1),
          s = fx.level ? fx.lay(t + 4, C, dt, 0.55 / (0.35 + pool), 0) : 0;
        for (let k = 0; k < s; k++) {
          const o = k * 5,
            side = (i % 2 ? -1 : 1) * (pool > 0.3 && r() < 0.7 ? 1 : rs()) * (1 + pool * 5) * r(),
            up = (0.6 + r() * 2.6) * (0.5 + sp * 0.02);
          fx.streaks.add(
            1,
            fx.q[o] + w.lf[0] * side * 0.05,
            gy + 0.05 + r() * 0.2,
            fx.q[o + 2] + w.lf[2] * side * 0.05,
            vel[0] * (0.25 + 0.4 * r()) + w.lf[0] * side,
            up,
            vel[2] * (0.25 + 0.4 * r()) + w.lf[2] * side,
            0.003 + r() * r() * 0.007,
            0.25 + r() * 0.5,
            0.42,
            0.45,
            0.48,
            gy,
          );
        }
      } else {
        fx.stop(t + 3);
        fx.stop(t + 4);
        if (wet > 0.04 || (w.surf !== 1 && w.surf !== 2)) fx.stop(t + 2);
      }
      if (wet < 0.2 && w.surf === 1 && sp > 14) {
        const n = fx.lay(t + 2, C, dt, 1.1, 0),
          a = clamp((sp - 10) / 35, 0, 1) * clamp(w.Fz / 4000, 0.2, 1.3) * (1 + sl);
        for (let k = 0; k < n; k++) {
          trailPuff(
            fx,
            kerb,
            k,
            w.lf,
            w.wid * 0.7,
            0.05,
            vel[0] * 0.3,
            0.5 + r() * 0.6,
            vel[2] * 0.3,
            1.3,
            gy,
            a * (0.4 + r() * 0.9),
            0.8 + a * 0.4,
          );
          if (r() < 0.12)
            fx.bits.add(
              C[0],
              gy + 0.05,
              C[2],
              vel[0] * 0.4 + rs() * 2,
              1 + r() * 2.5,
              vel[2] * 0.4 + rs() * 2,
              0.008 + r() * 0.012,
              1.6,
              0.02,
              0.02,
              0.02,
              gy,
            );
        }
      } else if (wet < 0.2 && w.surf === 2 && sp > 12) {
        const n = fx.lay(t + 2, C, dt, 1.4, 0);
        for (let k = 0; k < n; k++)
          trailPuff(fx, runoff, k, w.lf, w.wid, 0.1, vel[0] * 0.3, 0.4, vel[2] * 0.3, 1, gy, (0.4 + r()) * clamp(sp / 30, 0.3, 1.2), 1);
      }
    } else {
      G.skids.mark(i, C[0], C[1], C[2], w.lf[0], w.lf[2], w.wid * 0.9, sp > 1.5 ? 0.42 : 0, true);
      fx.stop(t);
      fx.stop(t + 1);
      const g = w.surf === 4,
        damp = clamp(Math.max(wet, w0.wetness * 1.6), 0, 1),
        // digging in: speed, sideways slide or wheelspin
        dig = clamp(sp / 20, 0, 1.2) * 0.6 + clamp((w.slideV || 0) / 7, 0, 1) * 0.6 + clamp(over / 10, 0, 0.8);
      if (dig > 0.12 && (sp > 3 || over > 3)) {
        const back = over > 1.5 ? Math.min(6, over * 0.35) : 0,
          vx = vel[0] * 0.3 - w.fw[0] * back,
          vz = vel[2] * 0.3 - w.fw[2] * back;
        if (damp < 0.75) {
          const n = fx.lay(t + 2, C, dt, g ? 0.55 : 0.6, g ? 14 * clamp(over / 8, 0, 1) : 0);
          for (let k = 0; k < n; k++) {
            const l = lumps(fx.q[k * 5 + 4] * 1.2 + i * 5),
              a = Math.min(1.2, dig) * (0.45 + l) * (1 - damp);
            if (g) trailPuff(fx, gravel, k, w.lf, w.wid * 0.8, 0.3, vx, 0.7 + dig * 0.7, vz, 1.4, gy, a, 0.6 + dig * 0.35 + l * 0.35);
            else trailPuff(fx, grass, k, w.lf, w.wid * 0.7, 0.12, vx, 0.4 + dig * 0.5, vz, 0.9, gy, a, 0.7 + l * 0.5);
          }
        }
        // stones in an arc behind the tyre, or turf and mud
        const m = fx.lay(t + 3, C, dt, g ? 0.22 : 0.7, g ? 40 * clamp(over / 8, 0, 1) : 12 * clamp(over / 8, 0, 1));
        for (let k = 0; k < m; k++) {
          if (r() > dig) continue;
          const o = k * 5,
            b = 2 + back + sp * 0.14,
            up = 1 + r() * (2 + dig * 2.6);
          if (g) {
            const c1 = 0.5 + r() * 0.5;
            fx.bits.add(
              fx.q[o],
              gy + 0.05,
              fx.q[o + 2],
              vel[0] * 0.45 - w.fw[0] * b * r() + rs() * 2.4,
              up,
              vel[2] * 0.45 - w.fw[2] * b * r() + rs() * 2.4,
              0.012 + r() * r() * 0.034,
              1.2 + r() * 2,
              0.5 * c1,
              0.43 * c1,
              0.33 * c1,
              gy,
            );
          } else if (r() < 0.6) {
            const turf = r() < 0.55;
            fx.bits.add(
              fx.q[o],
              gy + 0.05,
              fx.q[o + 2],
              vel[0] * 0.4 - w.fw[0] * b * r() + rs() * 1.8,
              up * 0.9,
              vel[2] * 0.4 - w.fw[2] * b * r() + rs() * 1.8,
              0.02 + r() * r() * 0.05,
              1.5 + r() * 2,
              turf ? 0.07 : 0.075,
              turf ? 0.12 : 0.052,
              turf ? 0.025 : 0.028,
              gy,
            );
          }
        }
      } else {
        fx.stop(t + 2);
        fx.stop(t + 3);
      }
      fx.stop(t + 4);
    }
    G.model.wheels[i].userData.disc.emissiveIntensity = clamp((w.Tb - 420) / 380, 0, 1.6);
  }
  fx.spray = Math.max(fx.spray, Math.min(1, wetAir));
  G.model.M.tail.emissiveIntensity = brake ? 3.4 : G.lights ? 1.0 : 0.3;
  G.model.M.rainL.emissiveIntensity = rainOn ? (blink ? 4 : 0.2) : 0;
  // engine: steam when it boils, black oil smoke once it is really hurt
  if (c.engHealth < 0.75 || c.engHeat > 122) {
    const p = G.v[3].set(0, 0.8, form ? -1.2 : 1.7).applyMatrix4(R.matrixWorld),
      bad = clamp((0.6 - c.engHealth) * 2.5, 0, 1),
      C = (fx.eng ||= [0, 0, 0]);
    C[0] = p.x;
    C[1] = p.y;
    C[2] = p.z;
    const n = fx.lay(20, C, dt, 0.5, 14 + bad * 10);
    for (let k = 0; k < n; k++) {
      const o = k * 5,
        a = 0.4 + 0.8 * Math.max(bad, clamp((c.engHeat - 118) / 15, 0, 1));
      fx.puff(
        r() < bad ? oil : steam,
        fx.q[o] + rs() * 0.25,
        fx.q[o + 1],
        fx.q[o + 2] + rs() * 0.25,
        vel[0] * 0.4,
        1.1 + r(),
        vel[2] * 0.4,
        W[0].C[1],
        a,
        0.8 + bad * 0.4,
        fx.q[o + 3],
        rs() * 0.4,
        0.3,
        rs() * 0.4,
      );
    }
  } else fx.stop(20);
  scrape(G, dt, vel, sp, c.scr);
  if (fx.guns.length) runGuns(G, dt);
}

// the floor on the road or the body along a wall: a steady stream of sparks, and dust off anything but steel.
// s: { x, y, z, nx, nz, wall }, wall 9 is the road
function scrape(G, dt, vel, sp, s) {
  const fx = G.fx;
  if (!s || sp < 7) return fx.stop(21);
  const road = s.wall === 9,
    rubber = s.wall === 1,
    k = clamp(sp / 35, 0.2, 1.4),
    n = (road ? (sp > 18 ? 110 : 0) : s.wall === 0 ? 170 : rubber ? 0 : 70) * k * dt + r();
  const gy = road ? s.y : G.model.root.position.y - G.spec.h;
  if (n >= 1) emitSparks(G, s.x, s.y + 0.02, s.z, Math.floor(n), road ? 0.4 : 0.75, vel, gy);
  if (road || s.wall === 0) return fx.stop(21);
  const C = (fx.scr ||= [0, 0, 0]);
  C[0] = s.x;
  C[1] = s.y;
  C[2] = s.z;
  const m = fx.lay(21, C, dt, 0.7 + sp * 0.012, 0);
  for (let i = 0; i < m; i++) {
    const o = i * 5,
      out = 0.6 + r() * 1.6;
    fx.puff(
      rubber ? grime : wall,
      fx.q[o] + s.nx * 0.1,
      fx.q[o + 1] + rs() * 0.2,
      fx.q[o + 2] + s.nz * 0.1,
      vel[0] * 0.3 + s.nx * out,
      0.3 + r() * 0.7,
      vel[2] * 0.3 + s.nz * out,
      gy,
      (rubber ? 0.4 : 0.6) * (0.4 + r() * 0.6) * k,
      0.75,
      fx.q[o + 3],
      s.nx * 0.5,
      r() - 0.35,
      s.nz * 0.5,
    );
  }
}

// the car hits something: dust off the wall, crumbs of it and of the car. e: the impact event, vel: the car's velocity.
// e.g is the peak of the hit: 3 is a brush, 25 a proper crash, 80 the worst there is
export function emitImpact(G, e, vel) {
  const fx = G.fx,
    p = clamp(Math.sqrt(Math.max(0, e.g - 1.5) / 45), 0, 1.25),
    metal = e.wall === 0,
    rubber = e.wall === 1,
    gy = G.model.root.position.y - G.spec.h;
  fx.puffs.ex = fx.puffs.ez = 0;
  if (!rubber) emitSparks(G, e.x, e.y, e.z, 3 + p * (metal ? 60 : 34), 0.7 + p * 0.6, vel, gy);
  if (e.g < 2) return;
  const n = Math.ceil((metal ? 14 : rubber ? 22 : 34) * p * (fx.level ? 1 : 0.4)),
    tx = -e.nz,
    tz = e.nx,
    // speed left along the wall carries the dust with it
    al = (vel[0] * tx + vel[2] * tz) * 0.45;
  for (let k = 0; k < n; k++) {
    // a fast low burst along the wall first, a rolling cloud over it that stays
    const jet = k % 3 === 0,
      a = rs(),
      up = r(),
      out = (0.5 + r() * (1.5 + p * 4)) * (jet ? 1.6 : 1);
    fx.puff(
      rubber ? grime : wall,
      e.x + tx * a * (0.4 + p * 0.5) + e.nx * 0.15,
      Math.max(gy + 0.1, e.y + (up - 0.5) * 0.6),
      e.z + tz * a * (0.4 + p * 0.5) + e.nz * 0.15,
      e.nx * out + tx * (al * r() + a * (1.2 + p * (jet ? 7 : 3))),
      jet ? 0.3 + up : 0.4 + up * (0.8 + p * 3.2),
      e.nz * out + tz * (al * r() + a * (1.2 + p * (jet ? 7 : 3))),
      gy,
      (metal ? 0.5 : rubber ? 0.6 : 1) * (0.6 + 0.4 * r()) * (0.45 + 0.6 * p),
      0.55 + p * 0.75,
      0,
      e.nx * 0.5 + tx * a * 0.6,
      up - 0.35,
      e.nz * 0.5 + tz * a * 0.6,
    );
  }
  const m = Math.ceil((2 + p * 44) * (fx.level ? 1 : 0.4));
  for (let k = 0; k < m; k++) {
    const glass = r() < 0.4,
      c = glass ? 0.6 : rubber ? 0.03 : 0.35 * (0.6 + r() * 0.6);
    fx.bits.add(
      e.x,
      e.y + r() * 0.3,
      e.z,
      vel[0] * 0.4 * r() + e.nx * r() * (2 + p * 5) + rs() * (1.5 + p * 4),
      1 + r() * 4,
      vel[2] * 0.4 * r() + e.nz * r() * (2 + p * 5) + rs() * (1.5 + p * 4),
      glass ? 0.007 + r() * 0.012 : 0.01 + r() * r() * 0.04,
      2 + r() * 3,
      c,
      c * 0.98,
      c * 0.94,
      gy,
    );
  }
}

// flame out of the exhaust: s how strong, 0 to 1; pipe which one (either, if not given)
export function emitPop(G, s = 0.6, pipe = r() < 0.5 ? 0 : 1, vel) {
  const e = G.model.exhaust,
    v = vel || G.car?.vel;
  if (!e || !v || (!vel && G.state !== 'drive')) return;
  const m = G.model.root.matrixWorld,
    p = G.v[3].set(...(e[pipe] || e[0])).applyMatrix4(m),
    k = m.elements,
    fx = G.fx;
  // two or three tongues on top of each other: one long and dull, one short and hot
  for (let i = 0; i < (fx.level ? 3 : 1); i++) {
    const l = (0.3 + 0.95 * s) * (1 - i * 0.28) * (0.8 + r() * 0.4);
    fx.streaks.flame(
      p.x,
      p.y,
      p.z,
      v[0],
      v[1] || 0,
      v[2],
      -k[8] * l + rs() * 0.06,
      -k[9] * l + 0.03 + r() * 0.1 * l,
      -k[10] * l + rs() * 0.06,
      (0.07 + 0.09 * s) * (1 - i * 0.22),
      0.045 + 0.05 * s + r() * 0.03,
      5 + 6 * i * s,
    );
  }
  for (let i = 0; i < 1 + s * 2; i++)
    fx.puff(exhaust, p.x, p.y, p.z, v[0] * 0.8 - k[8] * 2, 0.2, v[2] * 0.8 - k[10] * 2, p.y - 0.5, 0.5 + s, 0.8 + s * 0.5, 0, 0, 0, 0);
}

// small things around the pit box: name from the crew's cues, x y z where it happens, d how many seconds it lasts
export function emitCue(G, name, x, y, z, d = 0.3) {
  const fx = G.fx,
    gy = G.model.root.position.y - G.spec.h;
  if (name === 'gun') fx.guns.push({ x, y, z, gy, t: Math.max(0.12, d) });
  else if (name === 'nut') emitSparks(G, x, y, z, 5, 0.5, STILL, gy);
  else if (name === 'jackDrop') {
    // A wet pit box kicks up a low, short splash in place of dry dust.
    const water = clamp((G.weather?.wetness || 0) * 3, 0, 1);
    const wet = water > 0.2;
    fx.puffs.ex = fx.puffs.ez = 0;
    for (const w of G.model.wheels) {
      const p = w.getWorldPosition(G.v[3]);
      if ((p.x - x) ** 2 + (p.z - z) ** 2 > 16) continue;
      for (let i = 0; i < 7; i++) {
        const a = r() * 6.283,
          c = Math.cos(a),
          s = Math.sin(a),
          v = 0.8 + r() * 1.2;
        fx.puff(wet ? spray : runoff, p.x + c * 0.2, gy + 0.05, p.z + s * 0.2, c * v, wet ? 0.28 : 0.12, s * v, gy, wet ? 1.2 * water : 2.4, wet ? 0.36 : 0.6, 0, c, 0, s);
      }
    }
  }
}
const STILL = [0, 0, 0];
// a wheel gun spits a few sparks for as long as it hammers
function runGuns(G, dt) {
  const L = G.fx.guns;
  for (let i = L.length - 1; i >= 0; i--) {
    const g = L[i];
    g.t -= dt;
    if (r() < dt * 22) emitSparks(G, g.x, g.y, g.z, 2, 0.35, STILL, g.gy);
    if (g.t <= 0) L.splice(i, 1);
  }
}
