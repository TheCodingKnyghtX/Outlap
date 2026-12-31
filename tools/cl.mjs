// node tools/cl.mjs car=gt v=nose,lamp level=2 out=/tmp/cars/x : a car from outside in Node (see raster.mjs), shapes only. Views as in sc/cars_look.mjs, or eye=x,y,z at=x,y,z fov=
import './dom_stub.mjs';
import * as THREE from 'three';
import { shot } from './raster.mjs';
import { V } from './sc/cars_look.mjs';
const o = { car: 'gt', v: 'nose', w: 900, h: 500, level: 2, out: '/tmp/cars/cl', paint: '#2a5d73', solid: 0, ...Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))) };
const { buildCar } = await import('../src/render/carmesh.js'), { CARS } = await import('../src/sim/cars.js');
let t = performance.now();
const sp = CARS[o.car], m = buildCar(sp, { level: +o.level, livery: 'petrol', number: '27' });
console.log(o.car, 'built in', (performance.now() - t).toFixed(0), 'ms');
m.wheels.forEach((w, k) => w.position.set(((k % 2 ? -1 : 1) * (k < 2 ? sp.trackF : sp.trackR)) / 2, k < 2 ? sp.wheel.rF : sp.wheel.rR, k < 2 ? sp.a : -sp.b));
if (o.steer) m.wheels.slice(0, 2).forEach((w) => (w.rotation.y = +o.steer));
if (o.nowheels) m.wheels.forEach((w) => (w.visible = false));
if (o.dent) {
  // dent=speed,angle: into a concrete wall in the physics, as in studio.dent
  const { Car } = await import('../src/sim/car.js'), { buildTrack, WALL } = await import('../src/sim/track.js'), { TRACKS } = await import('../src/sim/trackdata.js'), { deformCar } = await import('../src/render/carmesh.js');
  const [sv, an] = o.dent.split(',').map(Number), tr = buildTrack(TRACKS.kestrel), c = new Car(sp, tr, null, {});
  tr.wtL.fill(WALL.CONCRETE); c.place(100, 5, sv, an); for (let i = 0; i < 1500; i++) c.step(0.001); deformCar(c, m);
  for (const e of c.events) if (e.type === 'detach') e.part === 'wheel' ? m.showWheel(e.wheel, false) : (m.parts[e.part].visible = false);
}
m.root.updateMatrixWorld(true);
const L = [], vis = (k) => { for (; k; k = k.parent) if (!k.visible) return false; return true; };
m.root.traverse((k) => {
  if (!k.isMesh || !vis(k)) return;
  const M = k.material;
  if (M.transparent && !o.glass) return;
  let g = k.geometry;
  if (M.side === THREE.BackSide) { g = g.clone(); const I = Array.from(g.index.array); for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); const N = g.attributes.normal.array; for (let i = 0; i < N.length; i++) N[i] *= -1; }
  if (!M.vertexColors) { g = g.clone(); g.deleteAttribute('color'); g.deleteAttribute('surf'); }
  const c = M === m.M.paint ? o.paint : M === m.M.carbon ? '#2b3035' : M.map ? '#333' : '#' + (M.color?.getHexString() || '888');
  L.push({ g, m: k.matrixWorld, c, two: M.side === THREE.DoubleSide });
});
const views = o.eye ? { x: [o.eye.split(',').map(Number), o.at.split(',').map(Number), +(o.fov || 30)] } : V;
for (const v of o.eye ? ['x'] : String(o.v).split(',')) {
  t = performance.now();
  const f = `${o.out}_${v}.png`, n = shot(f, L, { eye: views[v][0], at: views[v][1], fov: views[v][2], w: +o.w, h: +o.h, sun: [0.45, 0.8, v === 'chase' || v === 'tail' || v === 'low' ? -0.5 : 0.5] });
  console.log(f, n, 'triangles drawn,', (performance.now() - t).toFixed(0), 'ms');
}
