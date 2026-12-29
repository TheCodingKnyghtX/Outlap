// The whole crew as one skinned mesh: people first, then every loose thing they handle, each on a bone of its own.
import { THREE } from '../shared.js';
import { Clay, NB, person } from './figure.js';
import { Person, writeThing } from './rig.js';

export class Cast {
  // roles: [{ who, scale }], things: { name: (clay, bone) => adds its shape, modelled around the place it is held }
  constructor(kit, level, roles, things = {}) {
    const clay = new Clay();
    this.people = roles.map((r, i) => {
      person(clay, i * NB, r, level);
      return new Person(i * NB, { scale: r.scale || 1, seed: i + 1 });
    });
    const names = Object.keys(things),
      n = roles.length * NB;
    this.M = new Float64Array(Math.max(1, names.length) * 12);
    this.bone = {};
    names.forEach((k, i) => {
      this.bone[k] = i;
      clay.base = 0;
      things[k](clay, n + i);
      this.M.set([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -50, 0], i * 12);
    });
    this.first = n;
    const N = n + names.length,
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
  update(dt) {
    for (const p of this.people) p.update(dt);
  }
  write() {
    const out = this.skeleton.boneMatrices;
    for (const p of this.people) p.write(out);
    for (const k in this.bone) writeThing(out, this.first + this.bone[k], this.M, this.bone[k] * 12);
    this.skeleton.boneTexture.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.skeleton.dispose();
  }
}
