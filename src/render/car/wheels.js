// Tyres, rims, brakes.
import { THREE, merge, box } from '../shared.js';
import { at } from './geo.js';

export function wheelMesh(r, w, spec, i, M, comp) {
  const front = i < 2,
    out = i % 2 === 0 ? 1 : -1,
    g = new THREE.Group(),
    spin = new THREE.Group(),
    open = spec.dims.open,
    rim = open ? r * 0.55 : r * 0.735,
    hw = w / 2;
  const pr = [
    [rim, -hw * 0.94],
    [rim + 0.012, -hw * 0.99],
    [r - 0.045, -hw],
    [r - 0.016, -hw * 0.95],
    [r - 0.004, -hw * 0.84],
    [r, -hw * 0.6],
    [r, hw * 0.6],
    [r - 0.004, hw * 0.84],
    [r - 0.016, hw * 0.95],
    [r - 0.045, hw],
    [rim + 0.012, hw * 0.99],
    [rim, hw * 0.94],
  ].map((p) => new THREE.Vector2(p[0], p[1]));
  const ty = new THREE.LatheGeometry(pr, 40);
  ty.rotateZ((-Math.PI / 2) * out);
  const tm = new THREE.Mesh(ty, M.tyre);
  tm.castShadow = true;
  spin.add(tm);
  // compound band on the outer sidewall
  const band = new THREE.RingGeometry(rim + (r - rim) * 0.42, rim + (r - rim) * 0.62, 40, 1);
  band.rotateY((Math.PI / 2) * out);
  band.translate(out * (hw + 0.0025), 0, 0);
  const bm = new THREE.Mesh(band, M.band);
  spin.add(bm);
  const parts = [],
    barrel = new THREE.CylinderGeometry(rim * 0.985, rim * 0.985, w * 0.92, 32, 1, true);
  barrel.rotateZ(Math.PI / 2);
  const bar = new THREE.Mesh(barrel, M.rimIn);
  spin.add(bar);
  const lip = new THREE.TorusGeometry(rim * 0.965, 0.011, 6, 40);
  lip.rotateY(Math.PI / 2);
  lip.translate(out * hw * 0.9, 0, 0);
  parts.push(lip);
  const n = open ? 7 : spec.id === 'club' ? 5 : 10;
  for (let k = 0; k < n; k++)
    for (const s of open ? [0] : spec.id === 'club' ? [-0.17, 0.17] : [-0.085, 0.085]) {
      const L = rim * 0.9,
        sp = box(0.022, L, open ? 0.042 : 0.026, 0, L / 2 + 0.03, 0);
      const P = sp.attributes.position;
      for (let a = 0; a < P.count; a++) {
        const y = P.getY(a) / L;
        P.setX(a, P.getX(a) + out * (hw * (0.62 + 0.24 * y)));
        P.setZ(a, P.getZ(a) * (1.25 - 0.35 * y) + s * y * rim * 0.95);
      }
      sp.rotateX((k / n) * Math.PI * 2);
      parts.push(sp);
    }
  const hub = new THREE.CylinderGeometry(0.05, 0.062, 0.05, 14);
  hub.rotateZ(Math.PI / 2);
  hub.translate(out * hw * 0.66, 0, 0);
  parts.push(hub);
  const nut = new THREE.CylinderGeometry(0.03, 0.034, 0.05, 6);
  nut.rotateZ(Math.PI / 2);
  nut.translate(out * hw * 0.8, 0, 0);
  const rm = new THREE.Mesh(merge(parts), M.rim);
  rm.castShadow = !open;
  spin.add(rm);
  spin.add(new THREE.Mesh(nut, M.nut));
  const disc = new THREE.CylinderGeometry(rim * 0.74, rim * 0.74, 0.03, 32);
  disc.rotateZ(Math.PI / 2);
  disc.translate(out * hw * 0.1, 0, 0);
  const dm = new THREE.MeshStandardMaterial({
    color: '#4d4f51',
    metalness: 0.6,
    roughness: 0.45,
    emissive: '#ff4a10',
    emissiveIntensity: 0,
  });
  const rotor = new THREE.Mesh(disc, dm);
  const cal = new THREE.Mesh(at(box(0.075, rim * 0.62, 0.08), out * hw * 0.1, 0.0, (front ? -1 : 1) * rim * 0.7), M.cal);
  // disc and caliper stay on the car when the wheel comes off
  g.add(spin, rotor, cal);
  g.userData = {
    spin,
    disc: dm,
    r,
    tyre: tm,
    band: bm,
    show(on) {
      spin.visible = on;
    },
  };
  return g;
}
