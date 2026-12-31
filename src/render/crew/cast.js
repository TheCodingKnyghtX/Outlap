// The whole crew as one skinned mesh: people first, then every loose thing they handle, each on a bone of its own.
import { THREE } from '../shared.js';
import { Clay, NB, person } from './figure.js';
import { Person, writeThing } from './rig.js';
import { swatch } from './suit.js';

export class Cast {
  // roles: [{ girth, head, scale ... }], see person() in figure.js
  // things: { name: (clay, bone) => adds its shape, modelled around the place it is held }, hoses: { name: [bones, radius] }
  constructor(kit, level, roles, things = {}, hoses = {}) {
    const clay = new Clay();
    const made = {};
    this.people = roles.map((r, i) => {
      // people of the same build are modelled once and copied
      const key = [r.girth, r.belly, r.head, r.pads, r.tabard, r.apron, r.radio].join(),
        m = made[key],
        v = clay.count,
        t = clay.I.length;
      if (m) clay.again(m.v0, m.v1, m.i0, m.i1, (i - m.i) * NB);
      else {
        person(clay, i * NB, r, level);
        made[key] = { v0: v, v1: clay.count, i0: t, i1: clay.I.length, i };
      }
      return new Person(i * NB, { scale: r.scale || 1, seed: i + 1 });
    });
    const n = roles.length * NB;
    let c = 0;
    this.bone = {};
    this.hoses = {};
    clay.base = 0;
    for (const k in things) {
      this.bone[k] = c;
      things[k](clay, n + c++);
      clay.tag = 255;
    }
    for (const k in hoses) {
      const [bones, r] = hoses[k];
      this.hoses[k] = { at: c, n: bones };
      clay.hose(n + c, bones, r, swatch('hose'), [0.55, 0, 0, 0], level > 1 ? 7 : 5);
      c += bones;
    }
    this.M = new Float64Array(Math.max(1, c) * 12);
    for (let i = 0; i < c; i++) this.M.set([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -50, 0], i * 12);
    this.first = n;
    this.count = c;
    const N = n + c,
      one = new THREE.Bone(),
      id = new THREE.Matrix4();
    // the bone matrices are written straight into the skeleton's texture, so its own update has nothing left to do
    const sk = (this.skeleton = new THREE.Skeleton(Array(N).fill(one), Array(N).fill(id)));
    sk.computeBoneTexture();
    sk.update = () => {};
    const m = (this.mesh = new THREE.SkinnedMesh(clay.geometry(), kit.mat));
    m.bindMode = THREE.DetachedBindMode; // bones are in the space of the box
    m.bind(sk, id);
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 11);
    m.castShadow = m.receiveShadow = true;
    m.userData.live = true;
  }
  // frame of a thing: 12 numbers, axes X, Y, Z and position
  at(name) {
    return this.bone[name] * 12;
  }
  hide(name) {
    this.M[this.at(name) + 10] = -50;
  }
  // hang a hose from a to b by way of c (a quadratic curve); each bone turns with the hose
  drape(name, ax, ay, az, bx, by, bz, cx, cy, cz) {
    const h = this.hoses[name],
      M = this.M;
    for (let j = 0; j < h.n; j++) {
      const t = j / (h.n - 1),
        u = 1 - t,
        o = (h.at + j) * 12;
      let x = 2 * (u * (cx - ax) + t * (bx - cx)),
        y = 2 * (u * (cy - ay) + t * (by - cy)),
        z = 2 * (u * (cz - az) + t * (bz - cz));
      let l = 1 / (Math.hypot(x, y, z) || 1);
      x *= l;
      y *= l;
      z *= l;
      // side axis: away from the hose, never parallel to it
      let sx = -y * x + 0.02,
        sy = 1 - y * y,
        sz = -y * z + 0.01;
      const d = sx * x + sy * y + sz * z;
      sx -= d * x;
      sy -= d * y;
      sz -= d * z;
      l = 1 / (Math.hypot(sx, sy, sz) || 1);
      sx *= l;
      sy *= l;
      sz *= l;
      M[o] = sx;
      M[o + 1] = sy;
      M[o + 2] = sz;
      M[o + 3] = x;
      M[o + 4] = y;
      M[o + 5] = z;
      M[o + 6] = sy * z - sz * y;
      M[o + 7] = sz * x - sx * z;
      M[o + 8] = sx * y - sy * x;
      M[o + 9] = u * u * ax + 2 * u * t * cx + t * t * bx;
      M[o + 10] = Math.max(0.02, u * u * ay + 2 * u * t * cy + t * t * by);
      M[o + 11] = u * u * az + 2 * u * t * cz + t * t * bz;
    }
  }
  update(dt) {
    for (const p of this.people) p.update(dt);
  }
  write() {
    const out = this.skeleton.boneMatrices;
    for (const p of this.people) p.write(out);
    for (let i = 0; i < this.count; i++) writeThing(out, this.first + i, this.M, i * 12);
    this.skeleton.boneTexture.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.skeleton.dispose();
  }
}
