// The driver's hands: small, simple gloves with their fingers closed round the rim and a short cuff. They are fixed to the
// wheel, so they never come loose from it, and there are no long arms to run into the sides of a narrow cockpit.
import { THREE, clamp, mix } from '../shared.js';
import { mirrorX } from './geo.js';
import { dress, GLOVE } from '../skin.js';
import { KIND } from './trim.js';

const gloveLook = (L) => {
  const o = [];
  o[GLOVE.fabric] = [L.glove || '#2b3842', 0.9, 0, KIND.cloth];
  o[GLOVE.palm] = ['#3a4044', 0.72, 0, KIND.rubber];
  o[GLOVE.pad] = ['#59646c', 0.6, 0, KIND.rubber];
  o[GLOVE.cuff] = ['#1a2025', 0.88, 0, KIND.cloth];
  o[GLOVE.seam] = [L.trim || '#d9d6cc', 0.8];
  return o;
};

// The left glove, around a rim of radius r that runs along y through the origin. x points out from the wheel's centre,
// z away from the driver.
function beanGlove(r, level) {
  const hi = level > 0,
    around = hi ? 10 : 6,
    R = r + 0.006,
    parts = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const put = (g, part) => {
    parts.push([g.index ? g.toNonIndexed() : g, part]);
    if (g.index) g.dispose();
  };
  const ball = (at, rx, ry, rz, part) =>
    put(new THREE.SphereGeometry(1, around + 4, around).scale(rx, ry, rz).translate(at.x, at.y, at.z), part);
  // a round-ended sausage through a few points
  const sausage = (pts, rad, part) => {
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), hi ? 14 : 7, rad, around, false), part);
    for (const p of [pts[0], pts[pts.length - 1]]) ball(p, rad, rad, rad, part);
  };
  // four fingers, from the driver's side round the outside of the rim to the far side
  [0.0235, 0.0078, -0.0078, -0.0225].forEach((y, i) => {
    const round = (deg, out = 0) => {
      const a = (deg * Math.PI) / 180;
      return V(Math.cos(a) * (R + out), y, Math.sin(a) * (R + out));
    };
    sausage(
      [-95, -45, 5, 55, i === 3 ? 90 : 110].map((d) => round(d)),
      i === 3 ? 0.0074 : 0.0084,
      GLOVE.fabric,
    );
    if (hi) ball(round(-38, 0.0072), 0.0048, 0.0056, 0.0048, GLOVE.pad);
  });
  ball(V(0.003, -0.002, -(r + 0.008)), 0.019, 0.034, 0.015, GLOVE.fabric);
  ball(V(0.009, -0.017, -(r + 0.006)), 0.014, 0.021, 0.013, GLOVE.palm);
  // thumb, hooked over the inside of the rim
  sausage(
    [V(-0.004, -0.004, -(r + 0.012)), V(-(r + 0.002), 0.024, -(r * 0.6)), V(-(r + 0.004), 0.037, 0.004)],
    0.0092,
    GLOVE.fabric,
  );
  // short cuff toward where the arm would be, with a band in the livery's trim colour
  const from = V(0.009, -0.022, -(r + 0.012)),
    dir = V(0.22, -0.72, -0.66).normalize(),
    turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
  const ring = (g, along, part) => {
    g.applyQuaternion(turn).translate(from.x + dir.x * along, from.y + dir.y * along, from.z + dir.z * along);
    put(g, part);
  };
  ring(new THREE.CylinderGeometry(0.0195, 0.0165, 0.036, around + 6, 1, true), 0.018, GLOVE.cuff);
  ring(new THREE.TorusGeometry(0.0185, 0.0024, 6, around + 8).rotateX(Math.PI / 2), 0.027, GLOVE.seam);
  ring(new THREE.SphereGeometry(0.0195, around + 4, around).scale(1, 0.45, 1), 0.036, GLOVE.cuff);
  // one mesh, with a part number on every vertex for the colours
  const g = new THREE.BufferGeometry(),
    n = parts.reduce((a, [p]) => a + p.attributes.position.count, 0),
    all = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2) },
    part = new Float32Array(n);
  let at = 0;
  for (const [p, id] of parts) {
    const c = p.attributes.position.count;
    for (const k in all) all[k].set(p.attributes[k].array, at * p.attributes[k].itemSize);
    part.fill(id, at, at + c);
    at += c;
    p.dispose();
  }
  for (const k in all) g.setAttribute(k, new THREE.BufferAttribute(all[k], k === 'uv' ? 2 : 3));
  g.setAttribute('part', new THREE.BufferAttribute(part, 1));
  g.setIndex([...Array(n).keys()]); // mirrorX turns the triangles round through the index
  return g;
}

// grip: where the left hand holds the wheel, [x, y] from its centre in the wheel's plane (x left). path: the shape of a grip
// that is only part of a rim, so the hand can lie along it.
export class Hands {
  constructor({ mat, livery, level, centre, tilt, scale = 1, grip = [0.15, 0], r = 0.0165, path = null }) {
    const G = (this.g = new THREE.Group());
    let [x, y] = grip,
      lean = Math.atan2(y, x);
    if (path) {
      // the point on the grip level with `grip`, and the way the grip runs there
      const c = new THREE.CatmullRomCurve3(
          path.map(([px, py]) => new THREE.Vector3(px, py, 0)),
          false,
          'centripetal',
        ),
        want = Math.atan2(y, x),
        B = Array.from({ length: 41 }, (_, i) => {
          const p = c.getPointAt(i / 40),
            t = c.getTangentAt(i / 40);
          return [Math.atan2(p.y, p.x), p.x, p.y, Math.atan2(-t.x, t.y)];
        });
      let i = 0;
      while (i < B.length - 2 && B[i + 1][0] < want) i++;
      const u = clamp((want - B[i][0]) / (B[i + 1][0] - B[i][0]), 0, 1);
      x = mix(B[i][1], B[i + 1][1], u);
      y = mix(B[i][2], B[i + 1][2], u);
      lean = mix(B[i][3], B[i + 1][3], u);
    }
    this.size = new THREE.Vector3(scale, scale, scale);
    this.wheel = new THREE.Matrix4().makeRotationX(tilt).setPosition(...centre);
    const left = beanGlove(r, level);
    this.side = [1, -1].map((s) => {
      const hand = new THREE.Mesh(s > 0 ? left.clone() : mirrorX(left), mat);
      G.add(hand);
      hand.matrixAutoUpdate = false;
      hand.castShadow = false;
      const at = new THREE.Matrix4().makeRotationZ(s * lean).setPosition(s * x, y, 0);
      return { s, hand, at };
    });
    left.dispose();
    this.m = new THREE.Matrix4();
    this.look = (L) => {
      for (const k of this.side) dress(k.hand.geometry, gloveLook(L));
    };
    this.look(livery);
    this.pose(0);
  }
  // rot: wheel angle as on the steering group; away: 0 to 1, right hand on its way to the gear lever at `to` (car space)
  pose(rot, away = 0, to = null) {
    for (const k of this.side) {
      const M = k.hand.matrix;
      M.copy(this.wheel).multiply(this.m.makeRotationZ(rot)).scale(this.size).multiply(k.at);
      if (k.s < 0 && away > 0 && to) {
        // slide off the rim in an arc
        const q = away * away * (3 - 2 * away);
        M.elements[12] += (to.x - M.elements[12]) * q;
        M.elements[13] += (to.y - M.elements[13]) * q + 0.03 * Math.sin(Math.PI * q);
        M.elements[14] += (to.z - M.elements[14]) * q - 0.03 * Math.sin(Math.PI * q);
      }
      k.hand.matrixWorldNeedsUpdate = true;
    }
  }
}
