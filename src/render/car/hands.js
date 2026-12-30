// The driver's hands and forearms: gloves from skin.js on the rim, sleeves that reach back to an elbow that stays with the body.
import { THREE, clamp, mix, smooth } from '../shared.js';
import { grid, mirrorX } from './geo.js';
import { gloveGeo, dress, GLOVE } from '../skin.js';
import { KIND } from './trim.js';

// gloves are the same for every car and livery, so their shape is worked out once
const GLOVES = {};
export const glove = (pose, r, level) =>
  (GLOVES[pose + r + level] ||= gloveGeo({ pose, r, cell: level > 1 ? 0.0044 : level > 0 ? 0.0056 : 0.013, seams: level > 0 }));
export const gloveLook = (L) => {
  const o = [];
  o[GLOVE.fabric] = [L.glove || '#2b3842', 0.92, 0, KIND.cloth];
  o[GLOVE.palm] = ['#3a4044', 0.72, 0, KIND.rubber];
  o[GLOVE.pad] = ['#4a545b', 0.6, 0, KIND.rubber];
  o[GLOVE.cuff] = ['#1a2025', 0.88, 0, KIND.cloth];
  o[GLOVE.seam] = [L.trim || '#d9d6cc', 0.8];
  return o;
};
const FORE = 0.25,
  UPPER = 0.3;
// a race suit sleeve along +z, from inside the cuff at 0 to the elbow at FORE, with the folds that cloth makes
export function sleeveGeo(r0 = 0.0265, r1 = 0.05, n = 28, m = 18) {
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      w = f * (1 - f) * 4,
      row = [];
    for (let j = 0; j <= m; j++) {
      const q = (j / m) * Math.PI * 2,
        fold =
          Math.sin(f * 21 + 1.6 * Math.sin(q) + 0.8 * Math.sin(q * 2 + f * 5)) * 0.0023 * w +
          Math.sin(f * 47 + 2 * Math.cos(q + 1)) * 0.001 * w,
        r = r0 + (r1 - r0) * Math.pow(f, 0.8) + fold + 0.004 * w;
      row.push([Math.cos(q) * r, Math.sin(q) * r * 0.94, f * (FORE + 0.03)]);
    }
    rows.push(row);
  }
  const g = grid(rows, (i, j) => [j / m, i / n], null, true).a,
    N = g.attributes.normal;
  for (let i = 0; i <= n; i++) {
    const p = i * (m + 1),
      q = p + m,
      x = N.getX(p) + N.getX(q),
      y = N.getY(p) + N.getY(q),
      z = N.getZ(p) + N.getZ(q),
      l = Math.hypot(x, y, z) || 1;
    N.setXYZ(p, x / l, y / l, z / l);
    N.setXYZ(q, x / l, y / l, z / l);
  }
  return g;
}

// grip: where the left hand holds the wheel, [x, y] from its centre in the wheel's plane (x left). round: the rim slides through
// the hands beyond about 100 degrees instead of crossing the arms. path: a grip that is only part of a rim; the hands slide along
// it, so they lag behind the wheel and stay off the display for as long as they can.
export class Hands {
  constructor({ mat, livery, level, centre, tilt, eye, grip = [0.15, 0], r = 0.0165, round = false, path = null }) {
    const G = (this.g = new THREE.Group());
    this.look = (L) => {
      for (const s of this.side) {
        dress(s.hand.geometry, gloveLook(L));
        dress(s.sleeve.geometry, [[(L.suit || L).base, 0.92, 0, KIND.cloth]]);
      }
    };
    this.round = round;
    if (path) {
      // where the bar is and which way it runs, by angle from the wheel's centre
      const c = new THREE.CatmullRomCurve3(
        path.map(([x, y]) => new THREE.Vector3(x, y, 0)),
        false,
        'centripetal',
      );
      this.bar = Array.from({ length: 41 }, (_, i) => {
        const p = c.getPointAt(i / 40),
          t = c.getTangentAt(i / 40);
        return [Math.atan2(p.y, p.x), p.x, p.y, Math.atan2(-t.x, t.y)];
      });
      this.a0 = Math.atan2(grip[1], grip[0]);
    }
    this.wheel = new THREE.Matrix4().makeRotationX(tilt).setPosition(...centre);
    this.base = glove('rim', r, level);
    const sl = sleeveGeo(undefined, undefined, level > 0 ? 28 : 5, level > 0 ? 18 : 6);
    this.side = [1, -1].map((s) => {
      const hand = new THREE.Mesh(s > 0 ? this.base.clone() : mirrorX(this.base), mat),
        sleeve = new THREE.Mesh(sl.clone(), mat);
      G.add(hand, sleeve);
      hand.matrixAutoUpdate = false;
      hand.castShadow = sleeve.castShadow = false;
      return {
        s,
        hand,
        sleeve,
        grip: new THREE.Vector3(s * grip[0], grip[1], 0),
        wrist: new THREE.Vector3(s * this.base.wrist[0], this.base.wrist[1], this.base.wrist[2]),
        arm: new THREE.Vector3(s * this.base.arm[0], this.base.arm[1], this.base.arm[2]),
        shoulder: new THREE.Vector3(eye[0] + s * 0.19, eye[1] - 0.2, eye[2] + 0.02),
      };
    });
    sl.dispose();
    this.m = new THREE.Matrix4();
    this.v = Array.from({ length: 6 }, () => new THREE.Vector3());
    this.look(livery);
    this.pose(0);
  }
  // rot: wheel angle as on the steering group; away: 0 to 1, right hand on its way to the gear lever at `to` (car space)
  pose(rot, away = 0, to = null) {
    const [w, d, e, a, b] = this.v,
      lim = 1.9,
      h = this.round ? lim * Math.tanh(rot / lim) : rot;
    for (const k of this.side) {
      const M = k.hand.matrix,
        m = this.m;
      // the hand turns a little round the bar so the wrist lines up with the forearm
      M.copy(this.wheel).multiply(m.makeRotationZ(h));
      if (this.bar) {
        const lag = 0.62 * Math.sign(rot) * smooth(0.25, 1.9, Math.abs(rot)),
          q = this.onBar(this.a0 - k.s * lag);
        M.multiply(m.makeTranslation(k.s * q[1], q[2], 0)).multiply(m.makeRotationZ(k.s * q[3]));
      } else M.multiply(m.makeTranslation(k.grip.x, k.grip.y, 0));
      if (k.s < 0 && away > 0 && to) {
        // slide off the rim in an arc
        const q = away * away * (3 - 2 * away);
        M.elements[12] += (to.x - M.elements[12]) * q;
        M.elements[13] += (to.y - M.elements[13]) * q + 0.03 * Math.sin(Math.PI * q);
        M.elements[14] += (to.z - M.elements[14]) * q - 0.03 * Math.sin(Math.PI * q);
      }
      w.copy(k.wrist).applyMatrix4(M);
      this.elbow(w, k, e);
      a.copy(e).sub(w).normalize();
      d.copy(k.arm).transformDirection(M);
      // angle between them round the bar
      b.set(0, 1, 0).transformDirection(M);
      const x = d.dot(a) - d.dot(b) * a.dot(b),
        y = b.dot(d.cross(a)),
        t = clamp(Math.atan2(y, x), -0.5, 0.5);
      M.multiply(m.makeRotationY(t));
      w.copy(k.wrist).applyMatrix4(M);
      this.elbow(w, k, e);
      d.copy(k.arm).transformDirection(M);
      const S = k.sleeve;
      S.position.copy(w).addScaledVector(d, 0.05);
      S.up.set(0, 1, 0);
      S.lookAt(e.x, e.y, e.z);
      // lookAt works in world space; the group sits in the car, so do it in car space instead
      S.quaternion.setFromUnitVectors(b.set(0, 0, 1), a.copy(e).sub(S.position).normalize());
      k.hand.matrixWorldNeedsUpdate = true;
    }
  }
  onBar(a) {
    const B = this.bar,
      o = (this.barAt ||= [0, 0, 0, 0]);
    let i = 0;
    while (i < B.length - 2 && B[i + 1][0] < a) i++;
    const t = clamp((a - B[i][0]) / (B[i + 1][0] - B[i][0]), 0, 1);
    for (let j = 1; j < 4; j++) o[j] = mix(B[i][j], B[i + 1][j], t);
    return o;
  }
  elbow(w, k, out) {
    const a = this.v[5].copy(w).sub(k.shoulder),
      L = Math.min(a.length(), FORE + 0.06 + UPPER - 0.005),
      f = FORE + 0.06,
      c = (UPPER * UPPER + L * L - f * f) / (2 * L),
      h = Math.sqrt(Math.max(0, UPPER * UPPER - c * c));
    a.normalize();
    // elbows hang down and out
    const px = k.s * 0.45,
      py = -0.9,
      dt = a.x * px + a.y * py,
      x = px - a.x * dt,
      y = py - a.y * dt,
      z = -a.z * dt,
      l = 1 / (Math.hypot(x, y, z) || 1);
    out.set(k.shoulder.x + a.x * c + x * l * h, k.shoulder.y + a.y * c + y * l * h, k.shoulder.z + a.z * c + z * l * h);
  }
}
