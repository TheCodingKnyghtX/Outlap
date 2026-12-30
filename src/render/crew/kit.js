// Tools and wheels. Each is modelled around the place it is held:
// origin in the palm, Z along the handle towards the thumb, -Y where the knuckles point.
import { THREE } from '../shared.js';
import { SURF } from './figure.js';
import { CH, TAG, swatch } from './suit.js';
import * as Wheels from '../car/wheels.js';

const H = Math.PI / 2,
  m4 = new THREE.Matrix4(),
  STEEL = SURF.steel,
  PLAS = SURF.plastic,
  RUB = SURF.rubber,
  PAINT = [0.35, 0, 0, 0];
const at = (x, y, z) => new THREE.Matrix4().setPosition(x, y, z);
// a bar from a to b
function rod(clay, bone, a, b, r0, r1, n, col, k, ends = true) {
  const A = new THREE.Vector3(...a),
    d = new THREE.Vector3(...b).sub(A),
    l = d.length(),
    g = new THREE.CylinderGeometry(r1, r0, l, n, 1, !ends);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  clay.solid(g, bone, swatch(col), k, at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
}
const block = (clay, bone, w, h, d, x, y, z, col, k) => clay.solid(new THREE.BoxGeometry(w, h, d), bone, swatch(col), k, m4.identity().setPosition(x, y, z));

// how far the socket sits in front of the palm, and above it
export const GUN = { ahead: 0.335, up: 0.092, hose: -0.115 };
export function gun(clay, b) {
  const n = 12;
  rod(clay, b, [0, 0.004, -0.085], [0, -0.006, 0.06], 0.021, 0.019, 8, 'black', RUB);
  rod(clay, b, [0, 0.006, -0.12], [0, 0.004, -0.085], 0.012, 0.012, 8, 'steel', STEEL);
  rod(clay, b, [0, 0.125, 0.092], [0, 0.09, 0.092], 0.034, 0.044, n, 'black', PLAS);
  rod(clay, b, [0, 0.09, 0.092], [0, -0.07, 0.092], 0.044, 0.042, n, 'a', PAINT);
  rod(clay, b, [0, -0.07, 0.092], [0, -0.16, 0.092], 0.05, 0.036, n, 'steel', STEEL);
  rod(clay, b, [0, -0.16, 0.092], [0, -0.25, 0.092], 0.02, 0.02, 8, 'steel', STEEL);
  rod(clay, b, [0, -0.25, 0.092], [0, -0.335, 0.092], 0.036, 0.04, n, 'black', [0.4, 0.6, 0, 0]);
  block(clay, b, 0.012, 0.018, 0.035, 0, -0.028, 0.035, 'red', PLAS);
}
// pole with a round board: +X face says STOP, -X face GO
export const BOARD = { disc: 1.3, r: 0.27, low: -0.42 };
export function board(clay, b, level, sd = -1) {
  rod(clay, b, [0, 0, -0.62], [0, 0, BOARD.disc - BOARD.r + 0.02], 0.014, 0.013, 8, 'white', PLAS);
  rod(clay, b, [0, 0, -0.62], [0, 0, 0.12], 0.018, 0.018, 8, 'black', RUB);
  const n = level > 0 ? 36 : 20;
  clay.solid(new THREE.CylinderGeometry(BOARD.r, BOARD.r, 0.018, n, 1, true).rotateZ(H), b, swatch('white'), PLAS, at(0, 0, BOARD.disc));
  for (const s of [1, -1]) {
    const c = s > 0 ? CH.stop : CH.go,
      g = new THREE.CircleGeometry(BOARD.r, n),
      p = g.attributes.position,
      v0 = clay.count;
    g.rotateY(s * H);
    clay.solid(g, b, [0, 0], PLAS, at(s * 0.0095, 0, BOARD.disc));
    for (let i = 0; i < p.count; i++) {
      // letters stand upright when the pole lies across the car, whichever side it comes from
      const y = (-sd * p.getY(i)) / BOARD.r,
        z = (-sd * (p.getZ(i) - BOARD.disc)) / BOARD.r;
      clay.T[(v0 + i) * 2] = (c.x + c.w * (0.5 - 0.5 * s * z)) / 1024;
      clay.T[(v0 + i) * 2 + 1] = 1 - (c.y + c.h * (0.5 - 0.5 * y)) / 1024;
    }
  }
}
export const NOZZLE = { ahead: 0.36, back: 0.16 };
export function nozzle(clay, b) {
  rod(clay, b, [0, 0, -0.09], [0, 0, 0.075], 0.02, 0.02, 8, 'black', RUB);
  rod(clay, b, [0, 0.16, 0.1], [0, 0.06, 0.1], 0.04, 0.052, 12, 'black', RUB);
  rod(clay, b, [0, 0.06, 0.1], [0, -0.2, 0.1], 0.058, 0.058, 14, 'red', PAINT);
  rod(clay, b, [0, -0.2, 0.1], [0, -0.24, 0.1], 0.078, 0.078, 14, 'black', PLAS);
  rod(clay, b, [0, -0.24, 0.1], [0, -0.36, 0.1], 0.062, 0.05, 14, 'steel', STEEL);
  rod(clay, b, [0, -0.1, 0.15], [0, -0.1, 0.25], 0.016, 0.016, 8, 'black', RUB);
  rod(clay, b, [0, -0.1, 0.25], [0, 0.04, 0.25], 0.016, 0.016, 8, 'black', RUB);
}
export function lance(clay, b) {
  rod(clay, b, [0, 0, -0.07], [0, 0, 0.08], 0.018, 0.018, 8, 'black', RUB);
  rod(clay, b, [0, 0.12, 0.06], [0, -0.22, 0.06], 0.024, 0.022, 10, 'yellow', PAINT);
  rod(clay, b, [0, -0.22, 0.06], [0, -0.36, 0.06], 0.014, 0.012, 8, 'steel', STEEL);
}
// hangs below the fist
export function extinguisher(clay, b) {
  block(clay, b, 0.03, 0.022, 0.15, 0, 0, 0, 'black', PLAS);
  rod(clay, b, [0, -0.015, 0], [0, -0.075, 0], 0.018, 0.024, 8, 'steel', STEEL);
  rod(clay, b, [0, -0.075, 0], [0, -0.13, 0], 0.03, 0.085, 14, 'red', PAINT);
  rod(clay, b, [0, -0.13, 0], [0, -0.52, 0], 0.085, 0.085, 14, 'red', PAINT);
  rod(clay, b, [0, -0.24, 0], [0, -0.35, 0], 0.0865, 0.0865, 14, 'white', PLAS, false);
  rod(clay, b, [0.03, -0.03, 0.05], [0.1, -0.16, 0.08], 0.011, 0.011, 6, 'black', RUB);
  rod(clay, b, [0.1, -0.16, 0.08], [0.1, -0.4, 0.08], 0.011, 0.022, 6, 'black', RUB);
}
// quick-lift jack of the formula crew: frame on the ground (z forward, under the car) and the lever that works it
export function quickBase(clay, b) {
  for (const s of [1, -1]) {
    rod(clay, b, [s * 0.16, 0.07, -0.5], [s * 0.12, 0.075, 0.16], 0.02, 0.02, 8, 'a', PAINT);
    const g = new THREE.CylinderGeometry(0.07, 0.07, 0.035, 16).rotateZ(H);
    clay.solid(g, b, swatch('black'), RUB, at(s * 0.2, 0.07, -0.16));
  }
  rod(clay, b, [-0.2, 0.07, -0.16], [0.2, 0.07, -0.16], 0.012, 0.012, 6, 'steel', STEEL);
  rod(clay, b, [-0.16, 0.07, -0.5], [0.16, 0.07, -0.5], 0.018, 0.018, 8, 'a', PAINT);
}
export const LEVER = 1.22;
export function quickLever(clay, b) {
  // pivot at the axle, the short arm carries the car, the long one the hands
  for (const s of [1, -1]) rod(clay, b, [s * 0.09, 0, 0], [s * 0.05, 0, -LEVER], 0.017, 0.016, 8, 'grey', PAINT);
  rod(clay, b, [-0.24, 0, -LEVER], [0.24, 0, -LEVER], 0.017, 0.017, 8, 'black', RUB);
  block(clay, b, 0.26, 0.03, 0.09, 0, 0.012, 0.28, 'black', RUB);
  for (const s of [1, -1]) rod(clay, b, [s * 0.09, 0, 0], [s * 0.1, 0, 0.3], 0.02, 0.018, 8, 'grey', PAINT);
}
export function trolleyBase(clay, b) {
  block(clay, b, 0.26, 0.07, 0.62, 0, 0.075, -0.06, 'red', PAINT);
  block(clay, b, 0.2, 0.05, 0.3, 0, 0.12, -0.2, 'red', PAINT);
  for (const [x, z] of [[0.15, 0.2], [-0.15, 0.2], [0.13, -0.33], [-0.13, -0.33]]) clay.solid(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 12).rotateZ(H), b, swatch('steel'), STEEL, at(x, 0.045, z)); // prettier-ignore
}
export function trolleyArm(clay, b) {
  for (const s of [1, -1]) rod(clay, b, [s * 0.06, 0, -0.3], [s * 0.05, 0, 0], 0.02, 0.018, 8, 'dark', PLAS);
  rod(clay, b, [0, -0.01, 0], [0, 0.03, 0], 0.03, 0.055, 14, 'black', RUB);
}
export function trolleyLever(clay, b) {
  rod(clay, b, [0, 0, 0], [0, 0, -1.02], 0.017, 0.016, 8, 'steel', STEEL);
  rod(clay, b, [0, 0, -0.86], [0, 0, -1.06], 0.022, 0.022, 8, 'black', RUB);
}

// A loose wheel, baked from the car's own so the two always match. Axle along X, outside face at +X.
const LOOK = {
    tyre: ['tyre', [0.88, 0, 0, 0]],
    rim: ['rim', [0.32, 0.85, 0, 0]],
    rimIn: ['black', [0.6, 0.5, 0, 0]],
    nut: ['red', [0.35, 0.6, 0, 0]],
    band: ['white', [0.7, 0, 0, 0]],
  },
  names = new Proxy({}, { get: (t, k) => (t[k] ||= Object.assign(new THREE.MeshBasicMaterial(), { name: String(k) })) });
export function wheel(clay, b, spec, front, level, fresh) {
  const r = front ? spec.wheel.rF : spec.wheel.rR,
    w = front ? spec.wheel.wF : spec.wheel.wR,
    put = (k, g) => {
      clay.tag = k === 'band' ? (fresh ? TAG.bandNew : TAG.bandOld) : 255;
      const [c, s] = LOOK[k] || LOOK.rim;
      clay.solid(g, b, swatch(c), s);
    };
  if (level > 0) {
    const m = Wheels.wheelMesh(r, w, spec, front ? 0 : 2, names),
      spin = m.userData.spin;
    m.updateMatrixWorld(true);
    m.traverse((o) => {
      if (!o.isMesh) return;
      let q = o;
      while (q && q !== spin) q = q.parent;
      if (!q) return o.geometry.dispose();
      const g = o.geometry.applyMatrix4(o.matrixWorld),
        k = o.material.name;
      // of the barrel one sees the inside
      if (k === 'rimIn') {
        const n = g.attributes.normal.array,
          ix = g.index?.array;
        for (let i = 0; i < n.length; i++) n[i] = -n[i];
        if (ix) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
      }
      put(k, g);
    });
  } else {
    const parts = plain(r, w, spec, level);
    for (const k in parts) put(k, parts[k]);
  }
  clay.tag = 255;
}
function plain(r, w, spec, level) {
  const rim = spec.dims.open ? r * 0.55 : r * 0.735,
    hw = w / 2,
    n = level > 0 ? 32 : 18,
    P = [[rim, -hw * 0.95], [r - 0.045, -hw], [r - 0.012, -hw * 0.94], [r, -hw * 0.6], [r, hw * 0.6], [r - 0.012, hw * 0.94], [r - 0.045, hw], [rim, hw * 0.95], [rim, -hw * 0.95]]; // prettier-ignore
  return {
    tyre: new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(p[0], p[1])), n).rotateZ(-H),
    band: new THREE.RingGeometry(rim + (r - rim) * 0.42, rim + (r - rim) * 0.62, n, 1).rotateY(H).translate(hw + 0.0025, 0, 0),
    rim: new THREE.CylinderGeometry(rim * 0.97, rim * 0.9, 0.03, n).rotateZ(-H).translate(hw * 0.7, 0, 0),
    nut: new THREE.CylinderGeometry(0.03, 0.034, 0.05, 6).rotateZ(H).translate(hw * 0.85, 0, 0),
  }; // prettier-ignore
}
