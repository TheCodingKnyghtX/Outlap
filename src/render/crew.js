// Pit crew: who is there, what each of them does and when. Figures, suits, movement and tools live in crew/.
// Space: the group sits at the middle of the painted box, x to the car's left, z towards its nose, so numbers here read like a plan of the box.
// The routine is a function of the stop's own clock and is laid out backwards from the times session.js works with.
// Nothing here changes how long a stop takes.
import { THREE, clamp, mix, smooth } from './shared.js';
import { COMPOUNDS } from '../sim/cars.js';
import { SuitKit } from './crew/suit.js';
import { Cast } from './crew/cast.js';
import { POSE } from './crew/poses.js';
import * as K from './crew/kit.js';

const HALF = Math.PI / 2,
  ease = (t, a, b) => smooth(a, b, t);

// ---- the three teams ------------------------------------------------------------------------
// i: corner 0 front left, 1 front right, 2 rear left, 3 rear right. Corners of a gunner are worked in order.
const gunner = (c, o) => ({ job: 'gun', c, pads: true, ...o }),
  taker = (c, o) => ({ job: 'off', c: [c], pads: true, ...o }),
  giver = (c, o) => ({ job: 'on', c: [c], ...o }),
  A = { scale: 1.02 },
  Bb = { scale: 0.96, girth: 1.07, belly: 0.1 },
  Cc = { scale: 0.99 };
const chief = { job: 'chief', head: 'open', tabard: true, radio: true, scale: 1.04 },
  fueller = { job: 'fuel', head: 'open', apron: true, scale: 1.01, girth: 1.05 };
// times in seconds of a stop with the car's nominal tyre time; the numbers after `at` are shares of the time one corner takes
const TEAM = {
  formula: {
    tyres: 2.6,
    roles: [0, 1, 2, 3].flatMap((i) => [gunner([i], i % 2 ? Cc : A), taker(i, i % 3 ? Bb : Cc), giver(i, i % 2 ? A : Cc)]).concat([{ job: 'jackF', ...Cc }, { job: 'jackR', ...A }, fueller, chief]),
    corner: [0, 0, 0, 0].map(() => ({ t0: 0, dur: 1.95 })),
    at: { lo0: 0.06, lo1: 0.2, off0: 0.21, off1: 0.35, as1: 0.52, in0: 0.4, in1: 0.63, on1: 0.76, ga: 0.8, ti0: 0.84, ti1: 0.99 },
    lift: [0.05, 0.075],
    raise: 0.06,
    drop: 2.06,
  },
  gt: {
    tyres: 9,
    roles: [gunner([0, 1], A), gunner([2, 3], Cc), ...[0, 1, 2, 3].map((i) => ({ job: 'wheel', c: [i], pads: true, ...[Bb, A, Cc, Bb][i] })), fueller, { job: 'ext', head: 'open', scale: 0.98 }, chief],
    corner: [{ t0: 0.35, dur: 2.55 }, { t0: 4.65, dur: 2.5 }, { t0: 0.42, dur: 2.55 }, { t0: 4.7, dur: 2.5 }],
    at: { lo0: 0.06, lo1: 0.18, off0: 0.2, off1: 0.29, as1: 0.48, in0: 0.58, in1: 0.7, on1: 0.79, ga: 0.83, ti0: 0.87, ti1: 0.99 },
    lift: [0.085, 0.085],
    raise: 0.3,
    drop: 7.5,
  },
  club: {
    tyres: 14,
    roles: [{ job: 'both', c: [0, 1], pads: true, ...Bb }, { job: 'both', c: [2, 3], pads: true, ...A }, { job: 'jackS', ...Cc }, fueller, chief],
    corner: [{ t0: 0.3, dur: 4.1 }, { t0: 6.75, dur: 4.1 }, { t0: 0.4, dur: 4.1 }, { t0: 6.75, dur: 4.1 }],
    at: { lo0: 0.05, lo1: 0.17, off0: 0.27, off1: 0.35, as1: 0.48, in0: 0.57, in1: 0.67, on1: 0.75, ga: 0.86, ti0: 0.89, ti1: 0.99 },
    lift: [0.095, 0.095],
    pump: [0.45, 6.55], // first stroke on either side
    down: 4.5,
    raise: 0.4,
    drop: 11.2,
  },
}; // prettier-ignore

// where an old wheel is laid down: outwards from the hub face and along the car, clear of the way out
const FLAT = { a: 0.62, b: 1.12 };

export class PitCrew {
  // o: { spec, number, level }
  constructor(world, track, livery, o = {}) {
    const p = track.pit,
      g = (this.g = new THREE.Group()),
      lat = p.side * p.boxD;
    this.level = o.level ?? 2;
    this.sd = p.side; // the garage is on this side of the box (+1 the car's left)
    // stand on the lane as it lies, slope and all
    const at = (s, l) => world.wpos(p.boxS + s, l, 0),
      a = at(-3, lat),
      b = at(3, lat),
      c = at(0, lat - 2.5),
      d = at(0, lat + 2.5),
      z = b.clone().sub(a).normalize(),
      x = d.clone().sub(c).normalize(),
      y = z.clone().cross(x).normalize();
    x.crossVectors(y, z);
    g.position.copy(at(0, lat));
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    this.qi = g.quaternion.clone().invert();
    this.v = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.q2 = new THREE.Quaternion();
    this.kit = new SuitKit(this.level);
    this.cues = [];
    this.car = { x: 0, y: 0, z: 0, yaw: 0, c: 1, s: 0, v: 0, px: 0, pz: 0, ok: false };
    this.mark = { x: 0, z: 0, yaw: 0, c: 1, s: 0 }; // where the car is worked on: the box at first, then the car itself
    this.gone = null;
    g.userData.live = true; // drawn into the shadow map every frame, never baked
    world.root.add(g);
    this.dress(livery, o.spec, o.number);
  }
  // new paint or a different car: repaint the suits, and change the team if the car needs another one
  dress(livery, spec, number) {
    this.kit.dress(livery, number || '27', spec || this.spec);
    if (!spec || (this.cast && spec.id === this.spec.id)) return;
    this.model = null;
    this.spec = spec;
    const T = (this.team = TEAM[spec.id] || TEAM.gt),
      things = {},
      hoses = {},
      hi = this.level > 0;
    this.hub = [0, 1, 2, 3].map((i) => {
      const f = i < 2;
      return { out: i % 2 ? -1 : 1, dz: f ? 1 : -1, x: (f ? spec.trackF : spec.trackR) / 2, z: f ? spec.a : -spec.b, r: f ? spec.wheel.rF : spec.wheel.rR, hw: (f ? spec.wheel.wF : spec.wheel.wR) / 2, y: 0, lift: 0 };
    }); // prettier-ignore
    T.roles.forEach((r, k) => {
      if (r.job === 'gun' || r.job === 'both') {
        things['gun' + k] = K.gun;
        if (r.job === 'gun') hoses['air' + k] = [hi ? 12 : 7, 0.013];
      }
    });
    for (let i = 0; i < 4; i++) {
      things['old' + i] = (c, b) => K.wheel(c, b, spec, i < 2, this.level, false);
      things['new' + i] = (c, b) => K.wheel(c, b, spec, i < 2, this.level, true);
    }
    things.board = (c, b) => K.board(c, b, this.level, this.sd);
    things.nozzle = K.nozzle;
    hoses.fuel = [hi ? 14 : 8, 0.034];
    if (spec.id === 'formula') Object.assign(things, { jfB: K.quickBase, jfL: K.quickLever, jrB: K.quickBase, jrL: K.quickLever });
    if (spec.id === 'club') for (const n of ['ja', 'jb']) Object.assign(things, { [n + 'B']: K.trolleyBase, [n + 'A']: K.trolleyArm, [n + 'L']: K.trolleyLever });
    if (spec.id === 'gt') Object.assign(things, { lance: K.lance, ext: K.extinguisher });
    if (this.cast) {
      this.g.remove(this.cast.mesh);
      this.cast.dispose();
    }
    this.cast = new Cast(this.kit, this.level, T.roles, things, hoses);
    this.g.add(this.cast.mesh);
    this.M = this.cast.M;
    this.reset();
  }
  // everybody back to the garage at once: a restart, or a replay that begins or ends
  reset() {
    if (this.model) this.restore(this.model);
    this.stage = 'idle';
    this.since = 0;
    this.worked = false;
    this.t = 0;
    this.fired = {};
    this.cues.length = 0;
    this.gunning = false;
    this.lf ||= { y: 0, v: 0 }; // front, rear and one-sided lift
    this.lr ||= { y: 0, v: 0 };
    this.ls ||= { y: 0, v: 0, side: 1 };
    this.car.ok = false;
    this.brd = this.trn = 0;
    this.gone = [false, false, false, false]; // car wheel hidden by me
    this.cast.people.forEach((p, k) => {
      const r = this.team.roles[k],
        h = (p.home = this.home(r, k));
      p.goal = POSE[h.pose];
      p.free(-1);
      p.lookAt(0, 1.2, 0, 0);
      p.place(h.x, h.z, h.yaw);
      p.next = 3 + k * 1.3;
      p.lug = 0; // 1 while a wheel is up against the body
      p.hs = p.up = p.down = 0; // clearing an old wheel away: see haul()
      p.stowed = false;
    });
    for (const h of this.hub) {
      h.lift = 0;
      h.y = h.r;
    }
    for (let k = 0; k < 40; k++) this.play(1 / 40, null, null);
    this.cues.length = 0;
  }
  // places along the garage wall
  home(r, k) {
    const n = this.team.roles.length,
      sd = this.sd,
      u = n > 1 ? k / (n - 1) : 0.5,
      w = Math.min(5.3, n * 0.46),
      z = mix(w, -w, u),
      x = sd * (2.7 + (k % 2) * 0.5 + (k % 3) * 0.07);
    if (r.job === 'chief') return { x: sd * 1.9, z: w + 0.9, yaw: Math.PI - sd * 0.5, pose: 'stand' };
    return { x, z, yaw: -sd * HALF + ((k * 37) % 7) * 0.09 - 0.27, pose: ['wait', 'folded', 'hips', 'stand'][k % 4] };
  }

  // ---- every frame ----------------------------------------------------------------------------
  // P is the pit state of session.js (or the one recorded for a replay), model the car as it was posed this frame
  update(dt, P, car, model) {
    this.cues.length = 0; // game.js hands them to sound and smoke after every update
    if (!this.cast) return;
    if (model) {
      this.model = model;
      this.at = model.pit;
    }
    this.find(dt, model);
    const c = this.car,
      far = Math.hypot(c.x, c.z);
    // out of sight, out of mind
    this.cast.mesh.visible = !c.ok || far < 320;
    if (c.ok && far > 180 && this.stage === 'idle' && this.since > 20) {
      this.since += dt;
      return;
    }
    const st = P?.state,
      near = P?.inLane && st === 'none' && P.dist < 130 && P.dist > -7;
    let s = this.stage;
    if (st === 'service') s = 'work';
    else if (near) s = 'call';
    else if (s === 'work') s = st === 'left' || st === 'done' ? 'go' : 'idle';
    else if (s === 'call') s = 'idle';
    else if (s === 'go' && this.since > 13) s = 'idle';
    if (s !== this.stage) {
      if (s === 'call' || (s === 'work' && this.stage !== 'call')) this.fresh();
      if (s === 'idle') for (const p of this.cast.people) p.down = 0;
      if (this.stage === 'work') this.restore(model, s === 'idle');
      this.stage = s;
      this.since = 0;
      if (s === 'work') this.worked = true;
    }
    this.since += dt;
    this.play(dt, P, model);
  }
  fresh() {
    this.fired = {};
    for (const p of this.cast.people) {
      p.lug = p.hs = p.up = p.down = 0;
      p.stowed = false;
    }
    for (let i = 0; i < 4; i++) {
      this.cast.hide('old' + i);
      this.parked(i, 'new' + i);
    }
    this.gone.fill(false);
  }
  // a stop that was cut short must not leave the car without wheels
  restore(model, drop = true) {
    if (!this.gone) return;
    for (let i = 0; i < 4; i++) if (this.gone[i]) this.show(model, i, true);
    if (drop) this.lf.y = this.lr.y = this.ls.y = this.lf.v = this.lr.v = this.ls.v = 0;
  }
  show(model, i, on) {
    this.gone[i] = !on;
    if (!model) return;
    if (model.showWheel) model.showWheel(i, on);
    else model.wheels[i].visible = on;
  }
  // where the car is, seen from the box
  find(dt, model) {
    const c = this.car;
    if (!model) return void (c.ok = false);
    const r = model.root,
      v = this.v.copy(r.position).sub(this.g.position).applyQuaternion(this.qi);
    c.v = c.ok && dt > 0 ? mix(c.v, Math.min(90, Math.hypot(v.x - c.x, v.z - c.z) / dt), 0.35) : 0;
    c.x = v.x;
    c.y = v.y;
    c.z = v.z;
    v.set(0, 0, 1).applyQuaternion(r.quaternion).applyQuaternion(this.qi);
    c.yaw = Math.atan2(v.x, v.z);
    c.s = Math.sin(c.yaw);
    c.c = Math.cos(c.yaw);
    c.ok = true;
  }
  // from the car's own metres to the box
  X(x, z) {
    const m = this.mark;
    return m.x + x * m.c + z * m.s;
  }
  Z(x, z) {
    const m = this.mark;
    return m.z - x * m.s + z * m.c;
  }
  cue(key, name, i, x, y, z, d = 0) {
    if (this.fired[key]) return;
    this.fired[key] = true;
    const v = this.v.set(x, y, z).applyQuaternion(this.g.quaternion).add(this.g.position);
    if (this.cues.length < 40) this.cues.push({ name, i, x: v.x, y: v.y, z: v.z, d });
  }
  spring(l, want, dt) {
    const drop = want < l.y,
      w = drop ? 25 : 15,
      z = drop ? 0.42 : 0.8;
    for (let k = 0; k < 2; k++) {
      l.v += (w * w * (want - l.y) - 2 * z * w * l.v) * dt * 0.5;
      l.y += l.v * dt * 0.5;
    }
    if (want === 0 && Math.abs(l.y) < 2e-4 && Math.abs(l.v) < 1e-3) l.y = l.v = 0;
  }

  play(dt, P, model) {
    const T = this.team,
      st = this.stage,
      c = this.car,
      m = this.mark,
      work = st === 'work',
      times = P?.times,
      hasT = work && times.tyres > 0;
    this.t += dt;
    // the clock of the tyre change, stretched when lost wheels make it longer
    const clock = work ? P.t - P.penalty : -9,
      t = (this.clock = hasT && clock > 0 ? (clock * T.tyres) / times.tyres : clock);
    this.penalty = work && clock < 0;
    this.left = work ? P.total - P.t : 0;
    this.P = P;
    // people line up on the car as it comes in, and stay with it once it stands
    let ax = 0,
      az = 0,
      ay = 0;
    if (work || st === 'go') {
      ax = work ? c.x : m.x;
      az = work ? c.z : m.z;
      ay = work ? c.yaw : m.yaw;
    } else if (st === 'call' && P.dist < 28) ax = clamp(this.sd * (P.latErr || 0), -0.9, 0.9);
    const k = 1 - Math.exp(-dt * (work ? 12 : 4));
    m.x += (ax - m.x) * k;
    m.z += (az - m.z) * k;
    m.yaw += (ay - m.yaw) * k;
    m.c = Math.cos(m.yaw);
    m.s = Math.sin(m.yaw);
    // ---- the car goes up and down
    const drop = hasT ? T.drop : 0,
      air = hasT && t > T.raise && t < drop;
    if (this.spec.id === 'club') {
      // the garage side first, then the other; three strokes of the jack each
      const L = this.ls,
        k = t < T.pump[1] - 0.2 ? 0 : 1,
        n = hasT && t < (k ? drop : T.down) ? clamp(Math.floor((t - T.pump[k]) / 0.24) + 1, 0, 3) : 0;
      if (L.y < 0.003) L.side = k ? -this.sd : this.sd;
      this.spring(L, (T.lift[0] * n) / 3, dt);
      for (let q = 1; q <= n; q++) this.cue('up' + k + q, 'jackUp', q - 1, this.X(L.side, 0), 0.15, this.Z(L.side, 0));
      if (hasT && !k && t > T.down) this.cue('down0', 'jackDrop', 0, this.X(L.side, 0), 0.05, this.Z(L.side, 0));
    } else {
      this.spring(this.lf, air ? T.lift[0] : 0, dt);
      this.spring(this.lr, air && t > T.raise + 0.04 ? T.lift[1] : 0, dt);
    }
    this.hub.forEach((h) => {
      h.lift = (h.dz > 0 ? this.lf.y : this.lr.y) + (h.out === this.ls.side ? this.ls.y : 0);
      h.y = h.r + h.lift - clamp(h.lift, 0, this.spec.id === 'formula' ? 0.012 : 0.03);
      h.gx = this.X(h.out * h.x, h.z);
      h.gz = this.Z(h.out * h.x, h.z);
      h.ox = h.out * m.c; // outwards from the car
      h.oz = -h.out * m.s;
      h.fx = h.dz * m.s; // along the car, away from its middle
      h.fz = h.dz * m.c;
      h.yaw = m.yaw - h.out * HALF; // looking at the car
    });
    if (hasT) {
      if (!T.pump && air) this.cue('up', 'jackUp', 0, this.X(0, 0), 0.2, this.Z(0, 0));
      if (t > drop) this.cue('down', 'jackDrop', 0, this.X(0, 0), 0.05, this.Z(0, 0));
      this.kit.band[1].set(COMPOUNDS[P.order.compound]?.color || '#eef0ea');
    }
    if (st === 'call' && model?.M?.band) this.kit.band[0].copy(model.M.band.color);
    this.gunning = false;
    // from here on the car has its new set (session.js); a recorded stop says so only by its clock
    this.fitted = hasT && (P.done?.tyres || clock > times.tyres * 0.75);
    if (this.fitted) for (let i = 0; i < 4; i++) if (this.gone[i]) this.show(model, i, true);

    // ---- everybody
    const people = this.cast.people;
    people.forEach((p, i) => {
      const r = T.roles[i];
      p.w = this.spec.id === 'formula' && work ? 21 : 13 + (p.seed % 3);
      if (st === 'idle') this.idle(p, r, i, dt);
      else if (st === 'go') this.after(p, r, i, dt);
      else this[r.job](p, r, i, t, hasT, model, dt);
    });
    this.loose(dt);
    if (st !== 'work') this.dodge();
    this.cast.update(dt);
    this.tools();
    this.cast.write();
    if (model && (work || st === 'go' || this.lf.y || this.lr.y || this.ls.y)) this.heave(model);
  }
  // raise the picture of the car; the physics never hears about it
  heave(model) {
    const { lf, lr, ls } = this,
      F = model.pit?.jackF ?? this.spec.dims.front - 0.35,
      R = model.pit?.jackR ?? -this.spec.dims.rear + 0.3,
      r = model.root,
      pitch = Math.atan2(lf.y - lr.y, F - R),
      roll = Math.atan2(ls.y, this.spec.dims.wid * 0.9) * ls.side;
    if (!lf.y && !lr.y && !ls.y) return;
    r.position.y += lr.y + ((lf.y - lr.y) * -R) / (F - R) + ls.y * 0.5;
    r.quaternion.multiply(this.q.setFromAxisAngle(this.v.set(1, 0, 0), -pitch)).multiply(this.q2.setFromAxisAngle(this.v.set(0, 0, 1), roll));
    this.hub.forEach((h, i) => (model.wheels[i].position.y += h.lift > 0 ? h.y - h.r - h.lift : -h.lift));
  }

  // ---- jobs ------------------------------------------------------------------------------------
  // share of a corner's time that has passed, below 0 before it starts
  share(i, t, hasT) {
    const c = this.team.corner[i];
    return hasT ? (t - c.t0) / c.dur : -1;
  }
  // stand somewhere on the car's plan. a: outwards from the wheel face, b: along the car away from its middle
  stand(p, h, a, b, turn, pace) {
    const x = h.gx + h.ox * (h.hw + a) + h.fx * b,
      z = h.gz + h.oz * (h.hw + a) + h.fz * b;
    this.walk(p, x, z, h.yaw + turn, pace);
  }
  // go there, round the car if it is in the way
  walk(p, x, z, yaw, pace = 1.6) {
    const m = this.mark,
      D = this.spec.dims,
      dx = p.x - m.x,
      dz = p.z - m.z,
      ex = x - m.x,
      ez = z - m.z,
      a = dx * m.c - dz * m.s, // across the car, now and then
      b = dx * m.s + dz * m.c,
      e = ex * m.c - ez * m.s,
      f = ex * m.s + ez * m.c,
      end = (f + b * 0.4 > 0 ? D.front : -D.rear) + (f + b * 0.4 > 0 ? 0.55 : -0.6),
      w = D.wid / 2 + 0.55;
    p.flow = false;
    if (a * e < 0 && Math.abs(a) > 0.35 && Math.abs(e) > 0.35 && (this.stage === 'work' || this.stage === 'go')) {
      // still beside the car: to its corner first, then across in front of or behind it
      const past = Math.abs(b) > Math.abs(end) - 0.3;
      x = this.X(past ? Math.sign(e) * w : Math.sign(a) * w, end);
      z = this.Z(past ? Math.sign(e) * w : Math.sign(a) * w, end);
      p.flow = true;
    }
    p.goTo(x, z, yaw, pace);
  }
  // hands on a wheel. M holds its frame (X the axle, out of the car). side: 0 square in front of the body, +1 wheel to the right, -1 to the left
  onTyre(p, name, r, side, w, open = 0.4) {
    const M = this.M,
      o = this.cast.at(name),
      ly = Math.cos(p.yaw), // the person's left, level
      lz = -Math.sin(p.yaw),
      fx = Math.sin(p.yaw),
      fz = Math.cos(p.yaw),
      s = Math.abs(side),
      L = side < 0 ? mix(-14, 72, s) : mix(-14, -4, s),
      R = side > 0 ? mix(194, 108, s) : mix(194, 184, s);
    for (let k = 0; k < 2; k++) {
      const a = ((k ? R : L) * Math.PI) / 180,
        c = Math.cos(a),
        q = Math.sin(a),
        rx = ly * c,
        ry = q,
        rz = lz * c,
        sg = k ? -1 : 1,
        g = p.grab[k];
      // knuckles point over the tread towards the car, thumbs along it
      p.hold(k, M[o + 9] + rx * (r + 0.012) - fx * 0.03, M[o + 10] + ry * (r + 0.012), M[o + 11] + rz * (r + 0.012) - fz * 0.03, sg * (0 * rz - fz * ry), sg * (fz * rx - fx * rz), sg * (fx * ry - 0 * rx), fx, 0, fz, w);
      g.c = open;
    }
  }
  // frame of a wheel: centre, and the direction of its outside face; tip lays it down (1 flat on the ground)
  setWheel(name, x, y, z, ox, oz, tip = 0, spin = 0) {
    const M = this.M,
      o = this.cast.at(name),
      a = tip * HALF,
      c = Math.cos(a),
      s = Math.sin(a),
      cs = Math.cos(spin),
      ss = Math.sin(spin),
      // axle X, then two axes in the plane of the wheel
      X0 = ox * c,
      X1 = s,
      X2 = oz * c,
      U0 = -ox * s,
      U1 = c,
      U2 = -oz * s,
      V0 = X1 * U2 - X2 * U1,
      V1 = X2 * U0 - X0 * U2,
      V2 = X0 * U1 - X1 * U0;
    M[o] = X0;
    M[o + 1] = X1;
    M[o + 2] = X2;
    M[o + 3] = U0 * cs + V0 * ss;
    M[o + 4] = U1 * cs + V1 * ss;
    M[o + 5] = U2 * cs + V2 * ss;
    M[o + 6] = V0 * cs - U0 * ss;
    M[o + 7] = V1 * cs - U1 * ss;
    M[o + 8] = V2 * cs - U2 * ss;
    M[o + 9] = x;
    M[o + 10] = y;
    M[o + 11] = z;
  }
  // gun in both hands with its socket a (0 on the nut, 1 drawn back) from hub h
  aim(p, k, h, a, shake) {
    const nx = -h.ox,
      nz = -h.oz,
      back = 0.03 + a * 0.42,
      j = shake ? Math.sin(this.t * 97 + k) * 0.004 : 0,
      jy = shake ? Math.sin(this.t * 131 + k) * 0.003 : 0,
      face = h.hw * 0.9,
      x = h.gx + h.ox * (face + K.GUN.ahead + back + j) + h.fx * a * 0.08,
      y = h.y - K.GUN.up * p.s + jy - a * 0.05,
      z = h.gz + h.oz * (face + K.GUN.ahead + back + j) + h.fz * a * 0.08;
    p.hold(1, x, y, z, 0, 1, 0, nx, 0, nz);
    p.hold(0, x + nx * 0.15, y + 0.047, z + nz * 0.15, nx, 0.1, nz, -nz, 0.35, nx);
    p.grab[0].c = 0.8;
    p.grab[1].c = 1;
  }
  gun(p, r, k, t, hasT) {
    const q = this.team.at,
      two = r.c.length > 1;
    let i = r.c[0],
      u = this.share(i, t, hasT);
    if (two && u > 1.0) {
      i = r.c[1];
      u = this.share(i, t, hasT);
    }
    // the first corner is the one on the garage side
    if (two && this.sd < 0) i ^= 1;
    const h = this.hub[i],
      call = this.stage === 'call',
      close = call && this.P.dist < 45,
      done = hasT && u > 1.03,
      idle = !hasT && !call;
    this.gaze(p);
    p.pace = 4;
    if (this.penalty || idle || done || (call && !close)) {
      // on the mark, up and out of the way
      p.goal = done && u < 1.03 + 0.75 / this.team.corner[i].dur ? POSE.done : this.rest(k, done ? u - 1.35 : 0);
      this.stand(p, h, done ? 1.55 : 1.35, -0.1 * h.dz, 0, call ? 3.6 : 3.4);
      p.free(-1);
      return;
    }
    const back = call ? 1 : u < q.lo0 ? 1 - ease(u, -0.03, q.lo0) : u < q.lo1 ? 0 : u < q.ga ? ease(u, q.lo1, q.lo1 + 0.06) * (1 - ease(u, q.ga - 0.07, q.ga)) : 1 - ease(u, q.ga - 0.07, q.ga),
      after = u > q.ti1 ? ease(u, q.ti1, q.ti1 + 0.03) : 0,
      hit = (u > q.lo0 && u < q.lo1) || (u > q.ti0 && u < q.ti1);
    this.stand(p, h, K.GUN.ahead + 0.36 + (call ? 0.25 : 0.03), -0.12 * h.dz, 0, 5.8);
    p.goal = p.far < 0.7 ? POSE.kneel : POSE.ready;
    p.on = hit ? i : -1; // the nut being worked on, for the test
    if (p.far < 0.9) this.aim(p, k, h, Math.max(back, after), hit);
    else p.free(-1);
    if (hasT) {
      const dur = this.team.corner[i].dur * (this.P.times.tyres / this.team.tyres);
      if (hit) this.gunning = true;
      if (u > q.lo0) this.cue('lo' + i, 'gun', i, h.gx, h.y, h.gz, (q.lo1 - q.lo0) * dur);
      if (u > q.ti0) this.cue('ti' + i, 'gun', i, h.gx, h.y, h.gz, (q.ti1 - q.ti0) * dur);
      if (u > q.ti1) this.cue('nut' + i, 'nut', i, h.gx, h.y, h.gz);
      p.lookAt(h.gx, h.y, h.gz, 0.8);
    }
  }
  // how somebody waits: crouched while it matters, at ease when it does not
  rest(k, done = 0) {
    if (this.penalty || (this.stage === 'work' && !(this.P.times.tyres > 0))) return [POSE.folded, POSE.hips, POSE.wait, POSE.stand][k % 4];
    return this.spec.id !== 'formula' && done > 0.25 + (k % 3) * 0.1 ? [POSE.hips, POSE.stand, POSE.wait][k % 3] : POSE.ready;
  }
  gaze(p) {
    const c = this.car;
    p.lookAt(c.x, 0.9, c.z, c.ok ? 1 : 0);
  }
  // takes the old wheel off
  off(p, r, k, t, hasT, model) {
    const i = r.c[0],
      h = this.hub[i],
      u = this.share(i, t, hasT);
    this.gaze(p);
    if (!hasT || u < -0.02) {
      const close = this.stage === 'call' && this.P.dist < 45;
      p.goal = this.penalty || (this.stage === 'work' && !hasT) ? this.rest(k) : close || this.stage === 'work' ? POSE.squat : POSE.ready;
      p.free(-1);
      this.stand(p, h, this.stage === 'work' && hasT ? 0.5 : 1.0, 0.62, 0, 3.6);
      return;
    }
    this.pull(p, i, h, u, this.team.at, model, false);
  }
  // old wheel from the hub to its resting place; shared by the formula takers and the wheel men of the other cars
  pull(p, i, h, u, q, model, flat) {
    const lost = !this.gone[i] && model && !this.had(model, i),
      a = ease(u, q.off0, q.off1),
      b = ease(u, q.off1 - 0.02, q.as1),
      side = h.out * h.dz, // the wheel is on this hand's side: +1 right
      oa = a * 0.34 + b * (flat ? FLAT.a - 0.34 : 0.42),
      fb = b * (flat ? FLAT.b : 0.86),
      tip = flat ? ease(u, q.as1 - 0.07, q.as1) : 0,
      y = mix(h.y, tip ? mix(h.r, h.hw + 0.005, tip) : h.r, ease(u, q.off1, q.as1 - 0.06)) + Math.sin(Math.PI * b) * 0.03,
      n = 'old' + i;
    if (lost) this.cast.hide(n);
    else if (u >= q.off0) {
      if (!this.gone[i] && !this.fitted) this.show(model, i, false);
      this.setWheel(n, h.gx + h.ox * oa + h.fx * fb, y, h.gz + h.oz * oa + h.fz * fb, h.ox, h.oz, tip);
    } else this.setWheel(n, h.gx, h.y, h.gz, h.ox, h.oz);
    const lat = mix(0.56, flat ? 0.5 : 0.06, b),
      grab = ease(u, q.lo0, q.lo1) * (flat ? 1 - ease(u, q.as1 - 0.02, q.as1) : 1);
    this.stand(p, h, oa + 0.53, fb + lat, side * 0.3 * (1 - b), 4.4);
    p.goal = b > 0.05 && b < 0.95 ? POSE.squat : u > q.off0 - 0.02 && b <= 0.05 ? POSE.pull : POSE.squat;
    if (!lost) this.onTyre(p, n, h.r, side * (1 - b * (flat ? 0.2 : 1)), grab, 0.35);
    else p.free(-1);
    p.lookAt(h.gx + h.ox * oa, h.y, h.gz + h.oz * oa, 0.8);
    if (u < q.off0) this.cast.hide(n); // still the car's own wheel
  }
  had(model, i) {
    const w = model.wheels[i];
    return w.visible && (w.userData.spin?.visible ?? true);
  }
  // brings the new one
  on_(p, i, h, u, q, model, from) {
    const a = ease(u, q.in0, q.in1),
      b = ease(u, q.in1, q.on1),
      n = 'new' + i,
      s = -from, // comes from the middle of the car (formula) or from outside it
      oa = mix(from < 0 ? 0.42 : 0.4, 0.34, a) * (1 - b),
      fb = from * (1 - a),
      side = h.out * h.dz * -Math.sign(s || 1) * a * -1,
      y = mix(h.r, h.y, ease(u, q.in0, q.in0 + 0.1));
    if (this.fitted && u > q.on1) this.cast.hide(n);
    else this.setWheel(n, h.gx + h.ox * oa + h.fx * fb, y, h.gz + h.oz * oa + h.fz * fb, h.ox, h.oz);
    if (p) this.stand(p, h, oa + 0.53, fb + Math.sign(from) * 0.5 * a, side * 0.3, 4.4);
    return side;
  }
  on(p, r, k, t, hasT, model, dt) {
    const i = r.c[0],
      h = this.hub[i],
      q = this.team.at,
      u = this.share(i, t, hasT),
      from = -0.74,
      call = this.stage === 'call';
    this.gaze(p);
    if (hasT && u > q.on1 + 0.03) {
      // hands off, up and back
      p.free(-1);
      p.goal = POSE.ready;
      this.stand(p, h, 1.25, from * 0.9, 0, 3);
      if (this.fitted) this.cast.hide('new' + i);
      else this.setWheel('new' + i, h.gx, h.y, h.gz, h.ox, h.oz);
      return;
    }
    const side = this.on_(p, i, h, hasT ? u : -1, q, model, from);
    if (this.carrying(p, i, h, call, 'new' + i, dt)) return;
    if (this.penalty || (!hasT && !call)) {
      p.goal = this.rest(k);
      p.free(-1);
      return;
    }
    p.goal = POSE.squat;
    this.onTyre(p, 'new' + i, h.r, side, 1, 0.35);
  }
  // on the way with a wheel held against the body. The wheel has just been given its place on the ground; p.lug blends between the two
  carrying(p, i, h, go, name, dt) {
    const far = go && p.far > 0.45;
    p.lug = clamp(p.lug + (far ? dt * 2.6 : -dt * 3.2), 0, 1);
    if (p.lug <= 0) return false;
    const M = this.M,
      o = this.cast.at(name),
      e = smooth(0, 1, p.lug),
      fx = Math.sin(p.yaw),
      fz = Math.cos(p.yaw),
      d = 0.31 + h.hw;
    // the outside face looks at whoever carries it, as it will at the car
    let ax = M[o],
      az = M[o + 2];
    const l = Math.hypot(ax, az) || 1;
    ax = mix(ax / l, -fx, e);
    az = mix(az / l, -fz, e);
    const n = 1 / (Math.hypot(ax, az) || 1);
    this.setWheel(name, mix(M[o + 9], p.x + fx * d, e), mix(M[o + 10], 0.86 * p.s, e), mix(M[o + 11], p.z + fz * d, e), ax * n, az * n, -0.1 * e);
    p.goal = far || p.lug > 0.6 ? POSE.carry : POSE.squat;
    this.onTyre(p, name, h.r, 0, smooth(0.0, 0.35, far ? p.lug : 1), 0.4);
    return true;
  }
  // an old wheel on the ground is picked up and taken out of the car's way: to the garage wall, or on the far side a step out,
  // where it is held until the car has gone. p.hs: 0 walking there and lifting it on edge, 1 on the way, 2 there
  haul(p, i, h, dt) {
    const n = 'old' + i,
      near = h.out === this.sd,
      M = this.M,
      o = this.cast.at(n);
    this.gaze(p);
    if (M[o + 10] < -20) p.hs = 3; // the car came without this wheel
    if (p.hs === 3) return false;
    const wx = h.gx + h.ox * FLAT.a + h.fx * FLAT.b,
      wz = h.gz + h.oz * FLAT.a + h.fz * FLAT.b,
      e = smooth(0, 1, p.up);
    if (p.hs === 0) {
      this.walk(p, wx + h.ox * (h.r + 0.24), wz + h.oz * (h.r + 0.24), h.yaw, 4);
      if (p.far < 0.3) p.up = Math.min(1, p.up + dt * 2.4);
      this.setWheel(n, wx, mix(h.hw + 0.005, h.r, e), wz, h.ox, h.oz, 1 - e);
      p.goal = p.far < 0.6 ? POSE.squat : POSE.stand;
      if (p.far < 0.6) this.onTyre(p, n, h.r, 0, 1, 0.4);
      else p.free(-1);
      if (p.up >= 1) p.hs = 1;
      return true;
    }
    const yaw = near ? this.sd * HALF : h.yaw,
      x = near ? this.sd * 2.95 : wx + h.ox * 0.9,
      z = near ? this.spotZ(i) : wz + h.oz * 0.9;
    if (p.hs === 1) {
      this.walk(p, x, z, yaw, 2.6);
      if (p.far > 0.45) this.setWheel(n, wx, h.r, wz, h.ox, h.oz);
      else this.setWheel(n, x + Math.sin(yaw) * (0.31 + h.hw), h.r, z + Math.cos(yaw) * (0.31 + h.hw), -Math.sin(yaw), -Math.cos(yaw));
      if (this.carrying(p, i, h, true, n, dt)) return true;
      p.hs = 2;
      p.stowed = near;
    }
    p.goTo(x, z, near ? yaw + Math.PI : yaw, 2);
    if (near) p.free(-1);
    else this.onTyre(p, n, h.r, 0, 1, 0.4);
    p.goal = near ? [POSE.hips, POSE.wait, POSE.folded, POSE.stand][i] : POSE.squat;
    return true;
  }
  // a wheel waiting by the garage
  parked(i, name) {
    const h = this.hub[i],
      sd = this.sd;
    this.setWheel(name, sd * 3.42, h.r, this.spotZ(i), -sd * 0.96, 0.28);
  }
  spotZ(i) {
    const T = this.team.roles,
      k = T.findIndex((r) => r.c?.[0] === i && r.job !== 'gun' && r.job !== 'off');
    return this.cast.people[k < 0 ? i : k].home.z + 0.42;
  }
  // GT: one person a corner takes the old wheel off and puts the new one on
  wheel(p, r, k, t, hasT, model, dt) {
    const i = r.c[0],
      h = this.hub[i],
      q = this.team.at,
      first = this.sd > 0 ? i : i ^ 1, // corners are numbered from the garage side
      u = this.share(first, t, hasT),
      from = 0.84;
    this.gaze(p);
    if (hasT && u > -0.05 && u < q.as1 + 0.02) {
      this.on_(p, i, h, -1, q, model, from);
      this.pull(p, i, h, u, q, model, true);
      return;
    }
    if (hasT && u > q.on1 + 0.03) {
      if (!this.haul(p, i, h, dt)) {
        p.free(-1);
        p.goal = this.rest(k, u - 0.9);
        this.stand(p, h, 1.3, 0.75, 0, 2.6);
      }
      if (this.fitted) this.cast.hide('new' + i);
      else this.setWheel('new' + i, h.gx, h.y, h.gz, h.ox, h.oz);
      return;
    }
    const side = this.on_(p, i, h, hasT ? u : -1, q, model, from);
    if (this.carrying(p, i, h, this.stage === 'call', 'new' + i, dt)) return;
    if (this.penalty || (this.stage === 'work' && !hasT)) {
      p.goal = this.rest(k);
      p.free(-1);
      this.stand(p, h, 1.3, 0.9, 0, 2);
      return;
    }
    p.goal = POSE.squat;
    this.onTyre(p, 'new' + i, h.r, side, hasT ? ease(u, q.as1 + 0.02, q.in0) : 1, 0.35);
  }
  // coupe: one person does the nut and the wheel, and puts the gun down in between
  both(p, r, k, t, hasT, model, dt) {
    const q = this.team.at,
      swap = this.sd < 0 ? 1 : 0,
      a = r.c[0],
      two = this.share(a, t, hasT) > 1.02,
      n = two ? r.c[1] : a,
      i = n ^ swap,
      u = this.share(n, t, hasT),
      h = this.hub[i],
      from = 0.84;
    // the other wheels wait where they are
    for (const c of r.c) {
      const j = c ^ swap,
        w = this.share(c, t, hasT);
      if (j !== i) {
        if (w < 0) this.on_(null, j, this.hub[j], -1, q, model, from);
        else if (this.fitted) this.cast.hide('new' + j);
        else this.setWheel('new' + j, this.hub[j].gx, this.hub[j].y, this.hub[j].gz, this.hub[j].ox, this.hub[j].oz);
      }
    }
    p.down = 0;
    if (two && u > 1.2) {
      this.setWheel('new' + i, h.gx, h.y, h.gz, h.ox, h.oz);
      if (this.fitted) this.cast.hide('new' + i);
      p.down = 1; // the gun stays where it was put down
      if (this.haul(p, i, h, dt)) return;
    }
    const wheel = hasT && u > q.lo1 + 0.05 && u < q.on1 + 0.04;
    if (!wheel) {
      if (u < q.lo1 + 0.06) this.on_(null, i, h, -1, q, model, from);
      else if (this.fitted) this.cast.hide('new' + i);
      else this.setWheel('new' + i, h.gx, h.y, h.gz, h.ox, h.oz);
      this.gun(p, r, k, t, hasT);
      // down to the ground and up again
      p.down = u > q.lo1 && u < q.ga ? (u < 0.5 ? ease(u, q.lo1 + 0.01, q.lo1 + 0.05) : 1 - ease(u, q.on1 + 0.04, q.on1 + 0.09)) : 0;
    } else {
      this.gaze(p);
      p.down = 1;
      if (u < q.as1 + 0.02) {
        this.on_(null, i, h, -1, q, model, from);
        this.pull(p, i, h, u, q, model, true);
      } else {
        const side = this.on_(p, i, h, u, q, model, from);
        p.goal = POSE.squat;
        this.onTyre(p, 'new' + i, h.r, side, ease(u, q.as1 + 0.02, q.in0), 0.35);
      }
    }
    p.dx = h.gx + h.ox * (h.hw + 0.62) - h.fx * 0.62;
    p.dz = h.gz + h.oz * (h.hw + 0.62) - h.fz * 0.62;
    p.dox = h.ox;
    p.doz = h.oz;
  }
  jackF(p, r, k, t, hasT) {
    this.jack(p, 'jf', 1, t, hasT);
  }
  jackR(p, r, k, t, hasT) {
    this.jack(p, 'jr', -1, t, hasT);
  }
  // quick-lift jack. It comes in at an angle: nobody stands straight ahead at release, nobody blocks the view from behind
  jack(p, n, e, t, hasT) {
    const T = this.team,
      D = this.spec.dims,
      pit = this.at || {},
      side = e > 0 ? -this.sd : this.sd,
      turn = e > 0 ? 0.62 : 0.95,
      z0 = e > 0 ? (pit.jackF ?? D.front - 0.5) : (pit.jackR ?? -D.rear + 0.05),
      a = this.mark.yaw + (e > 0 ? Math.PI : 0) + side * -e * turn * -1,
      fx = Math.sin(a),
      fz = Math.cos(a),
      up0 = T.raise + (e > 0 ? 0 : 0.04),
      inn = hasT ? ease(t, -0.02, up0) * (1 - ease(t, T.drop + 0.06, T.drop + 0.3)) : 0,
      down = hasT ? ease(t, up0 - 0.02, up0 + 0.2) * (1 - ease(t, T.drop, T.drop + 0.1)) : 0,
      gone = hasT ? ease(t, T.drop + 0.1, T.drop + 0.5) : 0,
      out = (1 - inn) * (this.stage === 'call' || !hasT ? 0.75 : 0.45) + gone * 0.7,
      cx = this.X(side * gone * 0.9, z0) - fx * (0.28 + out),
      cz = this.Z(side * gone * 0.9, z0) - fz * (0.28 + out),
      th = mix(1.0, 0.2, down);
    this.gaze(p);
    this.jackAt(n, cx, cz, fx, fz, th);
    const L = K.LEVER * Math.cos(th) - 0.16,
      hy = 0.07 + K.LEVER * Math.sin(th),
      reach = mix(0.5, 0.42, down);
    p.goal = mix(0, 1, down) > 0.35 ? POSE.jack : POSE.ready;
    p.goTo(cx - fx * (0.16 + L + 0.16 + reach), cz - fz * (0.16 + L + 0.16 + reach), a, 3.8);
    if (p.far < 1.1) {
      const bx = cx - fx * (0.16 + L + 0.16),
        bz = cz - fz * (0.16 + L + 0.16);
      for (let s = 1, q = 0; q < 2; s = -1, q++) {
        // bar runs across, thumbs inwards
        p.hold(q, bx + fz * s * 0.17, hy, bz - fx * s * 0.17, -s * fz, 0, s * fx, fx * 0.75, -0.55, fz * 0.75);
        p.grab[q].c = 1;
      }
    } else p.free(-1);
  }
  jackAt(n, x, z, fx, fz, th) {
    const M = this.M,
      b = this.cast.at(n + 'B'),
      l = this.cast.at(n + 'L'),
      c = Math.cos(th),
      s = Math.sin(th);
    M.set([fz, 0, -fx, 0, 1, 0, fx, 0, fz, x, 0, z], b);
    M.set([fz, 0, -fx, fx * s, c, fz * s, fx * c, -s, fz * c, x - fx * 0.16, 0.07, z - fz * 0.16], l);
  }
  // coupe: a trolley jack on either side, pumped by the same person
  jackS(p, r, k, t, hasT) {
    const T = this.team,
      sd = this.sd,
      second = hasT && t > T.down + 0.25;
    this.gaze(p);
    for (let n = 0; n < 2; n++) {
      const side = n ? -sd : sd,
        t0 = T.pump[n],
        t1 = n ? T.drop : T.down,
        inn = hasT ? ease(t, t0 - 0.5, t0 - 0.15) * (1 - ease(t, t1 + 0.12, t1 + 0.5)) : 0,
        lift = hasT && this.ls.side === side ? this.ls.y : 0,
        stroke = hasT && t > t0 - 0.12 && t < t0 + 0.72 ? 0.5 - 0.5 * Math.cos(((t - t0 + 0.12) / 0.24) * Math.PI * 2) : 0,
        x = side * (this.spec.dims.wid / 2 - 0.1 + (1 - inn) * 0.62),
        cx = this.X(x, -0.05),
        cz = this.Z(x, -0.05),
        a = this.mark.yaw - side * HALF,
        th = mix(0.95, 0.35, stroke);
      this.trolley(n ? 'jb' : 'ja', cx, cz, Math.sin(a), Math.cos(a), 0.14 + inn * 0.035 + lift * 0.95, th);
      if (n !== (second ? 1 : 0)) continue;
      const fx = Math.sin(a),
        fz = Math.cos(a),
        len = 0.62 + Math.cos(th) * 0.96,
        hy = 0.13 + Math.sin(th) * 0.96,
        bx = cx - fx * len,
        bz = cz - fz * len;
      p.goal = stroke > 0.05 || inn < 0.95 ? POSE.jack : POSE.ready;
      this.walk(p, bx - fx * 0.44, bz - fz * 0.44, a, 4.4);
      if (p.far < 0.8 && (inn > 0.02 || this.stage === 'call' || !second)) {
        for (let s = 1, q = 0; q < 2; s = -1, q++) {
          const g = q ? 0.06 : -0.05;
          p.hold(q, bx + fx * Math.cos(th) * g + fz * s * 0.012, hy - Math.sin(th) * g, bz + fz * Math.cos(th) * g - fx * s * 0.012, -s * fz, 0, s * fx, fx * 0.8, -0.5, fz * 0.8);
          p.grab[q].c = 1;
        }
      } else p.free(-1);
    }
  }
  trolley(n, x, z, fx, fz, h, th) {
    const M = this.M,
      a = Math.asin(clamp((h - 0.1) / 0.3, -0.4, 0.9)),
      c = Math.cos(a),
      s = Math.sin(a),
      ct = Math.cos(th),
      st = Math.sin(th),
      bx = x - fx * 0.3 * c, // base follows the saddle, which stays under the sill
      bz = z - fz * 0.3 * c;
    M.set([fz, 0, -fx, 0, 1, 0, fx, 0, fz, bx + fx * 0.05, 0, bz + fz * 0.05], this.cast.at(n + 'B'));
    M.set([fz, 0, -fx, -fx * s, c, -fz * s, fx * c, s, fz * c, x, h, z], this.cast.at(n + 'A'));
    M.set([fz, 0, -fx, fx * st, ct, fz * st, fx * ct, -st, fz * ct, bx - fx * 0.32, 0.13, bz - fz * 0.32], this.cast.at(n + 'L'));
  }
  // nozzle: right hand on the grip, left on the bar in front of it, pushed home along (nx, ny, nz)
  coupling(p, x, y, z, nx, ny, nz) {
    const l = Math.hypot(nx, nz) || 1,
      ux = (-nx * ny) / l,
      uy = l,
      uz = (-nz * ny) / l, // up, square to the nozzle
      rx = nz / -l,
      rz = nx / l; // to the right of whoever holds it
    p.hold(1, x, y, z, ux, uy, uz, nx, ny, nz);
    p.hold(0, x + ux * 0.25 + nx * 0.03, y + uy * 0.25 + ny * 0.03, z + uz * 0.25 + nz * 0.03, -nx, -ny, -nz, rx, 0, rz);
    p.grab[0].c = p.grab[1].c = 1;
  }
  fuel(p, r, k, t, hasT, model) {
    const P = this.P,
      list = model?.pit?.fuel || [[(this.sd * this.spec.dims.wid) / 2.4, 0.8, -1.55]],
      f = list.find((q) => q[0] * this.sd > 0) || list[0],
      out = Math.sign(f[0]),
      open = this.spec.id === 'formula',
      T = this.stage === 'work' ? P.times : null,
      want = T ? T.fuel > 0 : P?.order?.fuel > 0,
      clock = T ? P.t - P.penalty : -9,
      t0 = T ? (open ? 0.3 : T.tyres + 0.6) : 0,
      t1 = T ? (open ? T.fuel - 0.75 : T.tyres + T.fuel - 0.45) : 0,
      c = T && want ? ease(clock, t0 - 0.55, t0 - 0.05) * (1 - ease(clock, t1, t1 + 0.4)) : 0,
      near = T && want && clock > t0 - (open ? 2 : 1.6) && clock < t1 + 0.5;
    this.gaze(p);
    this.flow = c > 0.98 && clock > t0 && clock < t1;
    if (!want) {
      // not needed this time: watches from the garage door
      p.goal = POSE.hips;
      this.walk(p, p.home.x, p.home.z, p.home.yaw, 1.5);
      return p.free(-1);
    }
    // into the open car from ahead and above, into the closed ones square to the flank
    const nx = out * (open ? -0.62 : -0.95),
      ny = open ? -0.6 : -0.22,
      nz = open ? -0.5 : 0.18,
      l = 1 / Math.hypot(nx, ny, nz),
      m = this.mark,
      gx = (nx * m.c + nz * m.s) * l,
      gy = ny * l,
      gz = (-nx * m.s + nz * m.c) * l,
      hl = Math.hypot(gx, gz),
      back = 0.05 + (1 - c) * 0.34,
      lift = (this.lf.y + this.lr.y) / 2 + (this.ls.side === out ? this.ls.y : 0),
      // palm: behind the tip and below the barrel
      x = this.X(f[0], f[2]) - gx * (0.36 + back) + ((gx * gy) / hl) * 0.1,
      y = f[1] + lift - gy * (0.36 + back) - hl * 0.1,
      z = this.Z(f[0], f[2]) - gz * (0.36 + back) + ((gz * gy) / hl) * 0.1,
      hx = gx / hl,
      hz = gz / hl,
      off = near ? 0.4 : 1.35;
    this.walk(p, x - hx * off + hz * 0.13, z - hz * off - hx * 0.13, Math.atan2(hx, hz), near ? 2.8 : 2.4);
    if (near && p.far < 0.6) {
      p.goal = POSE.fuel;
      this.coupling(p, x, y, z, gx, gy, gz);
    } else {
      p.goal = this.stage === 'work' && clock < t0 - 3 ? POSE.stand : POSE.ready;
      const fx = Math.sin(p.yaw),
        fz = Math.cos(p.yaw);
      this.coupling(p, p.x + fx * 0.36 - fz * 0.12, 0.86 * p.s, p.z + fz * 0.36 + fx * 0.12, fx * 0.9, -0.43, fz * 0.9);
    }
    if (T) {
      const px = this.X(f[0], f[2]),
        pz = this.Z(f[0], f[2]);
      if (clock > t0 - 0.05) this.cue('fon', 'fuelOn', 0, px, f[1], pz, t1 - t0);
      if (clock > t1) this.cue('foff', 'fuelOff', 0, px, f[1], pz);
    }
  }
  // GT: works the air line that raises the car, then stands by with the extinguisher while fuel goes in
  ext(p, r, k, t, hasT, model) {
    const D = this.spec.dims,
      air = model?.pit?.air || [0.3, 0.47, -D.rear],
      s = Math.sign(air[0]) || 1,
      T = this.team,
      busy = hasT && t < T.drop + 0.35;
    this.gaze(p);
    if (busy || (this.stage === 'call' && this.P.order?.tyres !== false)) {
      const c = hasT ? ease(t, -0.1, T.raise - 0.1) * (1 - ease(t, T.drop, T.drop + 0.3)) : 0,
        m = this.mark,
        nx = -s * 0.8,
        nz = 0.6,
        gx = nx * m.c + nz * m.s,
        gz = -nx * m.s + nz * m.c,
        b = 0.36 + (1 - c) * 0.3,
        x = this.X(air[0], air[2]) - gx * b,
        z = this.Z(air[0], air[2]) - gz * b;
      this.walk(p, x - gx * 0.47 - gz * -0.16, z - gz * 0.47 - gx * 0.16, Math.atan2(gx, gz), 3.4);
      p.goal = p.far < 0.8 && this.stage === 'work' ? POSE.fuel : POSE.ready;
      if (p.far < 0.6 && this.stage === 'work') p.hold(1, x, air[1] + this.lr.y - 0.06, z, 0, 1, 0, gx, 0, gz);
      else p.hold(1, p.x + gx * 0.35 - gz * 0.2, 0.85, p.z + gz * 0.35 + gx * 0.2, 0, 1, 0, gx, 0, gz);
      this.bottle(p);
      return;
    }
    p.goal = this.flow ? POSE.stand : POSE.wait;
    const x = this.sd * 2.35;
    this.walk(p, this.X(x, -2.75), this.Z(x, -2.75), this.mark.yaw - this.sd * HALF * 0.8, 2.6);
    p.free(1);
    this.bottle(p);
  }
  // extinguisher hanging from the left hand
  bottle(p) {
    const fx = Math.sin(p.yaw),
      fz = Math.cos(p.yaw);
    p.hold(0, p.x + fz * 0.33 + fx * 0.05, 0.74 * p.s * (p.q[0] / 0.96), p.z - fx * 0.33 + fz * 0.05, fx, 0, fz, fz * 0.12, -1, -fx * 0.12);
    p.grab[0].c = 1;
  }
  // board across the nose, held from the garage side; it lifts and turns to GO the moment the car may leave
  chief(p, r, k, t, hasT, model, dt) {
    const D = this.spec.dims,
      sd = this.sd,
      call = this.stage === 'call',
      dist = call ? this.P.dist : 0,
      out = call ? (dist < 60 && dist > -2.5 ? 1 : 0) : 1,
      x = sd * 1.5,
      z = D.front + (this.spec.id === 'formula' ? 0.5 : 1.3) + (call ? 0.2 : 0);
    this.gaze(p);
    p.goal = POSE.board;
    this.walk(p, this.X(x, z), this.Z(x, z), this.mark.yaw + Math.PI + sd * 0.35, 3);
    this.pole(p, p.far < 1.5 ? out : 0, 0, dt);
    if (call && dist < 60 && dist > 9) {
      // come on, come on
      const s = Math.sin(this.t * 7.5),
        q = sd > 0 ? 1 : 0;
      p.free(q);
      p.goal = POSE.board;
      p.hold(q, p.x + Math.sin(p.yaw) * (0.38 + s * 0.1) - Math.cos(p.yaw) * sd * 0.3, 1.52 + s * 0.13, p.z + Math.cos(p.yaw) * (0.38 + s * 0.1) + Math.sin(p.yaw) * sd * 0.3, Math.cos(p.yaw) * sd, 0, -Math.sin(p.yaw) * sd, -Math.sin(p.yaw) * (0.2 + s * 0.6), 1, -Math.cos(p.yaw) * (0.2 + s * 0.6), 1);
      p.grab[q].c = 0.15;
    }
  }
  // out: 0 upright beside the chief, 1 across the car. turn: 0 STOP, 1 GO faces the driver
  pole(p, out, turn, dt) {
    const sd = this.sd,
      M = this.M,
      o = this.cast.at('board'),
      m = this.mark;
    this.brd += clamp(out - this.brd, -dt * 3.4, dt * 2.6);
    this.trn = this.trn + clamp(turn - this.trn, -dt * 5, dt * 5);
    const e = smooth(0, 1, this.brd),
      a = mix(0.1, HALF - 0.1, e), // from upright
      fx = Math.sin(p.yaw),
      fz = Math.cos(p.yaw),
      lx = fz * sd, // from the chief towards the middle of the car
      lz = -fx * sd,
      dx = mix(lx, -sd * m.c, e) * Math.sin(a),
      dz = mix(lz, sd * m.s, e) * Math.sin(a),
      dy = Math.cos(a),
      l = 1 / Math.hypot(dx, dy, dz),
      Z0 = dx * l,
      Z1 = dy * l,
      Z2 = dz * l;
    // the printed face looks back at the car
    let X0 = -m.s,
      X1 = 0,
      X2 = -m.c;
    const d = X0 * Z0 + X2 * Z2;
    X0 -= d * Z0;
    X1 -= d * Z1;
    X2 -= d * Z2;
    const n = 1 / Math.hypot(X0, X1, X2);
    X0 *= n;
    X1 *= n;
    X2 *= n;
    const Y0 = Z1 * X2 - Z2 * X1,
      Y1 = Z2 * X0 - Z0 * X2,
      Y2 = Z0 * X1 - Z1 * X0,
      c = Math.cos(this.trn * Math.PI),
      s = Math.sin(this.trn * Math.PI),
      gx = p.x + fx * mix(0.3, 0.4, e) + lx * 0.16,
      gy = mix(1.02, 1.3, e) * p.s,
      gz = p.z + fz * mix(0.3, 0.4, e) + lz * 0.16;
    M[o] = X0 * c + Y0 * s;
    M[o + 1] = X1 * c + Y1 * s;
    M[o + 2] = X2 * c + Y2 * s;
    M[o + 3] = Y0 * c - X0 * s;
    M[o + 4] = Y1 * c - X1 * s;
    M[o + 5] = Y2 * c - X2 * s;
    M[o + 6] = Z0;
    M[o + 7] = Z1;
    M[o + 8] = Z2;
    M[o + 9] = gx;
    M[o + 10] = gy;
    M[o + 11] = gz;
    const lead = sd > 0 ? 0 : 1;
    p.hold(lead, gx, gy, gz, Z0, Z1, Z2, fx, 0, fz);
    p.hold(1 - lead, gx - Z0 * 0.34, gy - Z1 * 0.34, gz - Z2 * 0.34, Z0, Z1, Z2, fx, 0, fz);
    p.grab[0].c = p.grab[1].c = 1;
  }

  // ---- before and after ------------------------------------------------------------------------------
  idle(p, r, k, dt) {
    const h = p.home,
      c = this.car;
    p.pace = 1.4;
    this.walk(p, h.x, h.z, h.yaw, 1.35);
    p.next -= dt;
    if (p.next < 0) {
      p.next = 5 + ((k * 7 + this.t * 3) % 7);
      h.pose = ['wait', 'folded', 'hips', 'stand', 'wait'][Math.floor(this.t * 0.7 + k * 1.7) % 5];
      p.idleLook = ((k * 31 + Math.floor(this.t)) % 9) - 4;
    }
    p.goal = p.far < 0.4 ? POSE[h.pose] : POSE.stand;
    if (r.job === 'chief') this.pole(p, 0, 0, dt);
    else p.free(-1);
    if (r.job === 'ext') this.bottle(p);
    // Check the socket with the free hand between stops. Follow the
    // mechanic's heading so it also works on the opposite pit wall.
    if ((r.job === 'gun' || r.job === 'both') && p.far < 0.3 && p.down === 0 && p.next < 3) {
      const f = Math.sin(p.yaw), z = Math.cos(p.yaw), y = 1.08 * p.s + 0.04 * Math.sin(p.next * 4);
      p.goal = POSE.wait;
      p.hold(1, p.x + f * 0.28 - z * 0.16, y, p.z + z * 0.28 + f * 0.16, 0, 1, 0, z, 0, -f);
      p.hold(0, p.x + f * 0.28 + z * 0.07, y + 0.05, p.z + z * 0.28 - f * 0.07, z, 0, -f, -f, 0.3, -z);
      p.lookAt(p.x + f * 0.42, y, p.z + z * 0.42, 0.8);
      return;
    }
    if (c.ok && Math.hypot(c.x, c.z) < 90) p.lookAt(c.x, 0.9, c.z, 0.9);
    else p.lookAt(p.x - this.sd * 6, 1.4, p.z + (p.idleLook || 0) * 1.5, 0.7);
  }
  after(p, r, k, dt) {
    const s = this.since,
      late = 4.6 + (k % 5) * 0.4;
    this.gaze(p);
    if (r.job === 'chief') {
      this.pole(p, 0, s < 1.6 ? 1 : 0, dt);
      if (s > 5) this.idle(p, r, k, dt);
      return;
    }
    if (p.hs === 2 && !p.stowed && s < 5) {
      // still has an old wheel to hold on to
      p.goal = POSE.squat;
      return this.onTyre(p, 'old' + (r.job === 'both' ? r.c[1] ^ (this.sd < 0 ? 1 : 0) : r.c[0]), this.hub[r.c[0]].r, 0, 1, 0.4);
    }
    p.free(-1);
    if (r.job === 'ext') this.bottle(p);
    if (s < 1.1 + (k % 4) * 0.25) {
      p.goal = POSE.ready; // clear of the car at once, wherever they were
      p.goTo(p.x + this.sd * 0.02, p.z, p.yaw, 1);
    } else if (s < late) p.goal = [POSE.cheer, POSE.stand, POSE.knees, POSE.hips, POSE.stand][(k + (this.fired.nut0 ? 0 : 1)) % 5];
    else this.idle(p, r, k, dt);
  }
  // loose wheels and jacks when nobody is working
  loose(dt) {
    const st = this.stage;
    if (st === 'idle') {
      for (let i = 0; i < 4; i++) {
        this.cast.hide(this.worked ? 'new' + i : 'old' + i);
        this.parked(i, (this.worked ? 'old' : 'new') + i);
      }
      if (this.spec.id === 'formula') {
        this.jackAt('jf', this.sd * 3.3, 4.9, -this.sd * 0.3, -0.95, 1.05);
        this.jackAt('jr', this.sd * 3.3, -5.4, -this.sd * 0.3, 0.95, 1.05);
      }
      if (this.spec.id === 'club') {
        this.trolley('ja', this.sd * 2.6, 0.3, -this.sd, 0, 0.13, 1.1);
        this.trolley('jb', this.sd * 2.6, -0.3, -this.sd, 0, 0.13, 1.1);
      }
    } else if (st === 'go' && this.since > 5) {
      // old tyres go back to the wall
      this.team.roles.forEach((r, k) => {
        if (r.job !== 'off' && r.job !== 'wheel' && r.job !== 'both') return;
        const p = this.cast.people[k],
          i = r.job === 'both' ? r.c[1] ^ (this.sd < 0 ? 1 : 0) : r.c[0],
          n = 'old' + i;
        if (this.M[this.cast.at(n) + 10] < -20) return;
        if (p.stowed) return this.parked(i, n);
        p.goTo(this.sd * 2.95, this.spotZ(i), this.sd * HALF, 1.6);
        this.carrying(p, i, this.hub[i], true, n, dt);
        if (p.far < 0.5) p.stowed = true;
      });
    }
  }
  // nobody stands where the car is going
  dodge() {
    const c = this.car,
      D = this.spec.dims;
    if (!c.ok || c.v < 0.4) return;
    for (const p of this.cast.people) {
      const dx = p.x - c.x,
        dz = p.z - c.z,
        a = dx * c.c - dz * c.s,
        b = dx * c.s + dz * c.c,
        w = D.wid / 2 + 0.5;
      if (Math.abs(a) < w && b > -D.rear - 0.3 && b < D.front + 0.5 + c.v * 0.55) {
        const s = Math.abs(a) < 0.15 ? this.sd : Math.sign(a);
        p.goTo(c.x + s * (w + 0.35) * c.c + b * c.s, c.z - s * (w + 0.35) * c.s + b * c.c, p.yaw, 4.6, false);
      }
    }
  }
  // things that hang in a hand take their place from it once the bodies are solved
  tools() {
    const T = this.team,
      M = this.M,
      cast = this.cast;
    T.roles.forEach((r, k) => {
      const p = cast.people[k];
      if (r.job === 'gun' || r.job === 'both') {
        p.handFrame(1, M, cast.at('gun' + k));
        if (p.down > 0) this.lay('gun' + k, p);
        const o = cast.at('gun' + k),
          y = K.GUN.hose,
          x0 = M[o + 9] + M[o + 6] * y,
          y0 = M[o + 10] + M[o + 7] * y,
          z0 = M[o + 11] + M[o + 8] * y;
        if (cast.hoses['air' + k]) {
          const h = this.hub[r.c[0]];
          cast.drape('air' + k, x0, y0, z0, this.sd * 3.6, 0.03, h.z * 1.3, (x0 + this.sd * 3.6) / 2 + (x0 - this.sd * 3.6) * 0.3, -0.35, (z0 + h.z * 1.3) / 2);
        }
      }
      if (r.job === 'fuel') {
        const o = cast.at('nozzle');
        p.handFrame(1, M, o);
        const x = M[o + 9] + M[o + 3] * 0.17 + M[o + 6] * 0.1,
          y = M[o + 10] + M[o + 4] * 0.17 + M[o + 7] * 0.1,
          z = M[o + 11] + M[o + 5] * 0.17 + M[o + 8] * 0.1,
          ex = this.sd * 3.7,
          ez = -3.4;
        // leaves the nozzle straight, then falls to the ground
        // and lies there; from the far side it goes round behind the car
        const w = Math.abs(ex - x),
          round = x * this.sd < 0 ? 1 : 0;
        cast.drape('fuel', x, y, z, ex, 0.75, ez, round ? x - this.sd * 2.4 : x + M[o + 3] * 0.7 + (ex - x) * 0.3, -0.1 - w * 0.17 - round * 0.8, mix(z + M[o + 5] * 0.7 + (ez - z) * 0.3, -5.4, round));
      }
      if (r.job === 'ext') {
        p.handFrame(0, M, cast.at('ext'));
        p.handFrame(1, M, cast.at('lance'));
      }
    });
  }
  // the gun on its way to or from the ground beside the wheel
  lay(name, p) {
    const M = this.M,
      o = this.cast.at(name),
      e = p.down,
      // on its side, socket towards the car
      G = [0, 1, 0, p.dox, 0, p.doz, -p.doz, 0, p.dox, p.dx, 0.05, p.dz];
    if (e >= 1) return void M.set(G, o);
    for (let i = 9; i < 12; i++) M[o + i] = mix(M[o + i], G[i], e);
  }
  dispose() {
    this.cast?.dispose();
    this.kit.dispose();
    this.g.removeFromParent();
  }
}
