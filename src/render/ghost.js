// The ghost car: one see-through shape in five meshes (body and four wheels) instead of about ninety.
import { THREE, merge } from './shared.js';
import { buildCar } from './carmesh.js';

export function buildGhost(spec) {
  const car = buildCar(spec, { level: 0, livery: 'chalk', ghost: true }),
    root = new THREE.Group(),
    inv = new THREE.Matrix4(),
    skin = new THREE.MeshLambertMaterial({
      color: '#cfe6f5',
      emissive: '#5f87a0',
      emissiveIntensity: 0.5,
      transparent: true,
      depthWrite: false,
    }),
    // drawn first: fills in the depth only, so that the ghost shows its outside and not every layer behind it
    solid = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
  const shape = (from, skip) => {
    const list = [],
      to = new THREE.Group();
    inv.copy(from.matrixWorld).invert();
    const walk = (o) => {
      if (!o.visible || skip.includes(o)) return;
      if (o.isMesh && o.material !== car.M.liner) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', o.geometry.attributes.position.clone());
        g.setAttribute('normal', o.geometry.attributes.normal.clone());
        g.setIndex(o.geometry.index?.clone() || null);
        list.push(g.applyMatrix4(o.matrixWorld).applyMatrix4(inv));
      }
      o.children.forEach(walk);
    };
    walk(from);
    const g = merge(list);
    [solid, skin].forEach((m, i) => {
      const k = new THREE.Mesh(g, m);
      k.renderOrder = 4 + i * 0.1;
      to.add(k);
    });
    return to;
  };
  car.root.updateMatrixWorld(true);
  root.add(shape(car.root, car.wheels));
  const wheels = car.wheels.map((w) => {
    const g = shape(w, []);
    root.add(g);
    return g;
  });
  car.dispose();
  return {
    root,
    wheels,
    fade(a) {
      skin.opacity = a;
      root.visible = a > 0.004;
    },
    dispose() {
      root.traverse((o) => o.geometry?.dispose());
      skin.dispose();
      solid.dispose();
    },
  };
}
