// A light page for looking at one piece of the game at a time. Everything hangs off window.studio.
import { THREE, U } from '../src/render/shared.js';
import { Sky } from '../src/render/sky.js';
import { Post, makeRenderer } from '../src/render/post.js';
import { buildWorld } from '../src/render/world.js';
import { buildCar, deformCar, LIVERIES } from '../src/render/carmesh.js';
import { PitCrew } from '../src/render/crew.js';
import { SuitKit } from '../src/render/crew/suit.js';
import { Cast } from '../src/render/crew/cast.js';
import { POSE } from '../src/render/crew/poses.js';
import { buildGhost } from '../src/render/ghost.js';
import { Particles } from '../src/render/particles.js';
import { buildTrack, WALL } from '../src/sim/track.js';
import { Car } from '../src/sim/car.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS, COMPOUNDS } from '../src/sim/cars.js';
import { stop } from './crew/sim.mjs';
import { Weather } from '../src/sim/weather.js';
import * as skin from '../src/render/skin.js';
const QL = [
  { level: 0, shadow: 1024, step: 3, terrain: 18, trees: 520, parts: 260 },
  { level: 1, shadow: 2048, step: 2, terrain: 12, trees: 1200, parts: 600 },
  { level: 2, shadow: 2048, step: 2, terrain: 9, trees: 2200, parts: 1100 },
];
const S = (window.studio = { THREE, U, CARS, LIVERIES, TRACKS, buildGhost, skin });
// ?level=0 shows the phone path, which draws straight to the canvas
const LV = +(new URLSearchParams(location.search).get('level') ?? 1);
const r = (S.r = makeRenderer(LV, { preserveDrawingBuffer: true }));
S.post = new Post(r, LV);
S.post.size(innerWidth, innerHeight, 1);
document.body.appendChild(r.domElement);
S.cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 5200);
const begin = (o) => {
  S.q = { ...QL[o.level ?? (LV ? 1 : 0)], msaa: true, night: o.tod === 'night' };
  S.post.set(S.q.level || 1);
  S.scene = new THREE.Scene();
  S.sky = new Sky(S.scene, r, S.q);
  S.weather = new Weather(o.weather || 'clear', o.tod || 'midday', o.seed ?? 5);
  const w = S.weather;
  S.sky.apply(w, true);
  U.uFilm.value = w.B;
  U.uLineWet.value = w.Ln;
  U.uWet.value = w.wetness;
  U.uRain.value = w.rain;
  U.uTime.value = 3;
};
// whole circuit
S.world = (o) => {
  begin(o);
  S.track = buildTrack(TRACKS[o.track]);
  S.w = buildWorld(S.track, S.scene, S.q, r);
  S.fx = new Particles(S.scene, S.q.parts);
  return Object.keys(S.w).join();
};
// flat floor with cars on it. list: [{ car, livery, number, x, z, yaw, steer }]
S.garage = (list, o = {}) => {
  begin(o);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4a4b4c', roughness: 0.9 }));
  f.receiveShadow = true;
  S.scene.add(f);
  S.fx = new Particles(S.scene, S.q.parts);
  S.cars = list.map((c, i) => S.putCar({ x: i * 3.2, ...c }, o));
  return S.cars.length;
};
S.putCar = (c, o = {}) => {
  const sp = CARS[c.car], m = buildCar(sp, { level: o.level ?? 2, livery: c.livery || 'petrol', number: c.number || '27' });
  m.root.position.set(c.x || 0, c.y || 0, c.z || 0);
  m.root.rotation.y = c.yaw || 0;
  m.blob.position.set(c.x || 0, (c.y || 0) + 0.01, c.z || 0);
  m.blob.rotation.y = c.yaw || 0;
  S.scene.add(m.root, m.blob);
  m.wheels.forEach((w, k) => {
    w.position.set(((k % 2 ? -1 : 1) * (k < 2 ? sp.trackF : sp.trackR)) / 2, k < 2 ? sp.wheel.rF : sp.wheel.rR, k < 2 ? sp.a : -sp.b);
    if (k < 2) w.rotation.y = c.steer || 0;
  });
  return m;
};
// crash a car into a concrete wall in the physics and put the damage on its model; returns what came off
S.dent = (m, speed = 28, angle = 1.57, seconds = 1.5) => {
  const t = (S.ct ||= buildTrack(TRACKS.kestrel)), off = [];
  t.wtL.fill(WALL.CONCRETE);
  const c = new Car(m.spec, t, null, {});
  c.place(100, 5, speed, angle);
  for (let i = 0; i < seconds * 1000; i++) c.step(0.001);
  for (const e of c.events) if (e.type === 'detach') {
    off.push(e.part);
    if (e.part === 'wheel') m.showWheel(e.wheel, false);
    else m.parts[e.part].visible = false;
  }
  deformCar(c, m);
  return off;
};
// see a car the way its driver does
S.driverView = (m, on = true) => {
  m.driver.visible = !on;
  m.ext.forEach((e) => (e.visible = !on));
};
// the crew at the box on a circuit already built with studio.world; P is a pit state like the game's
S.crew = (livery = 'petrol') => (S.pc = new PitCrew(S.w, S.track, LIVERIES.find((l) => l.id === livery) || LIVERIES[0], { spec: CARS.gt, level: S.q.level }));
// a whole pit stop on the circuit built with studio.world, without the game. S.stop.to('in' | 'svc' | 'out', n) moves it on
S.pitStop = (o = {}) => {
  if (S.stop) {
    S.stop.crew.dispose();
    S.scene.remove(S.stop.model.root, S.stop.model.blob);
  }
  S.stop = stop({ THREE, CARS, COMPOUNDS, LIVERIES, PitCrew, buildCar }, { world: S.w, track: S.track, level: S.q.level, ...o });
  S.scene.add(S.stop.model.root, S.stop.model.blob);
  return S.stop;
};
// seen from a point in the plan of the box: x to the car's left, z towards its nose. on = 'car' moves with the car
S.pitLook = (e, a, fov = 45, on = 'box') => {
  const g = S.stop.crew.g, w = (p) => new THREE.Vector3(p[0] + (on === 'car' ? S.stop.x : 0), p[1], p[2] + (on === 'car' ? S.stop.z : 0)).applyQuaternion(g.quaternion).add(g.position).toArray();
  return S.look(w(e), w(a), fov);
};
// people on the flat floor of studio.garage: [{ pose, x, z, yaw, scale, girth, head, ... }]
S.people = (list, o = {}) => {
  const kit = new SuitKit(o.level ?? 2), c = new Cast(kit, o.level ?? 2, list);
  kit.dress(LIVERIES.find((l) => l.id === (o.livery || 'petrol')), '27');
  c.people.forEach((p, i) => {
    p.goal = POSE[list[i].pose || 'stand'];
    p.place(list[i].x || 0, list[i].z || 0, list[i].yaw || 0);
    p.update(0.001);
  });
  c.write();
  S.scene.add(c.mesh);
  return (S.cast = c);
};
S.render = () => {
  U.uCam.value.copy(S.cam.position);
  S.post.render(S.scene, S.cam, S.fx);
  return { calls: r.info.render.calls, tris: r.info.render.triangles };
};
S.look = (p, t, fov = 45) => {
  S.cam.position.set(...p);
  S.cam.up.set(0, 1, 0);
  S.cam.fov = fov;
  S.cam.updateProjectionMatrix();
  S.cam.lookAt(...t);
  S.sky.update(0.016, new THREE.Vector3(t[0], 0, t[2]));
  return S.render();
};
// by track position: from (s, lat, height) towards `ahead` metres further on
S.view = (s, lat, h, ahead = 40, llat = 0, lh = 0.8, fov = 60) => {
  const p = S.w.wpos(s, lat, h), t = S.w.wpos(s + ahead, llat, lh);
  return S.look([p.x, p.y, p.z], [t.x, t.y, t.z], fov);
};
window.studioReady = true;
