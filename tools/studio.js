// A light page for looking at one piece of the game at a time. Everything hangs off window.studio.
import { THREE, U } from '../src/render/shared.js';
import { Sky } from '../src/render/sky.js';
import { Post, makeRenderer } from '../src/render/post.js';
import { buildWorld } from '../src/render/world.js';
import { buildCar, deformCar, LIVERIES } from '../src/render/carmesh.js';
import { PitCrew } from '../src/render/crew.js';
import { buildGhost } from '../src/render/ghost.js';
import { Particles } from '../src/render/particles.js';
import { buildTrack, WALL } from '../src/sim/track.js';
import { Car } from '../src/sim/car.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Weather } from '../src/sim/weather.js';
import * as skin from '../src/render/skin.js';
import { drawDash } from '../src/render/car/cockpit.js';
const QL = [
  { level: 0, shadow: 1024, step: 3, terrain: 18, trees: 520, parts: 260 },
  { level: 1, shadow: 2048, step: 2, terrain: 12, trees: 1200, parts: 600 },
  { level: 2, shadow: 2048, step: 2, terrain: 9, trees: 2200, parts: 1100 },
];
const S = (window.studio = { THREE, U, CARS, LIVERIES, TRACKS, buildGhost, skin, drawDash });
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
S.crew = (livery = 'petrol') => (S.pc = new PitCrew(S.w, S.track, LIVERIES.find((l) => l.id === livery)));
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
// sit in a car with everything alive. o: { car, tod, steer (degrees), hide, gear, rpm (0 to 1), look, fov, warn, yaw, weather }
S.seat = (o) => {
  S.post.size(innerWidth, innerHeight, 1);
  S.cam.aspect = innerWidth / innerHeight;
  const pre = S.cars?.[0];
  if (pre) pre.dispose?.();
  S.garage([{ car: o.car, livery: o.livery, yaw: o.yaw || 0, steer: 0 }], { tod: o.tod === 'overcast' ? 'midday' : o.tod, weather: o.weather || (o.tod === 'overcast' ? 'cloudy' : 'clear'), level: o.level });
  const m = S.cars[0], sp = m.spec, e = m.eye, night = o.tod === 'night', w = (T, f) => ({ Ts: T, Tc: T + 3, absF: f, punct: false, off: false });
  const c = { delta: ((o.steer || 0) * Math.PI) / 180 / sp.steer.ratio, gear: o.gear ?? 4, gearTarget: o.gear ?? 4, fuel: o.warn ? 3 : 41.6, wheels: [w(88, o.warn ? 0.7 : 1), w(91, 1), w(97, 1), w(110, 1)], input: { brake: o.warn ? 1 : 0 },
    tcOn: !!o.warn, pitLimiter: !!o.pit, engHeat: o.warn ? 126 : 91, engHealth: 1, engineOn: true, lever: o.lever || null, shiftT: 0, dmg: {}, v: 40 };
  const G = { model: m, spec: sp, cfg: { hideWheel: !!o.hide, mph: false, mirrors: 1 }, car: c, state: 'drive', track: { length: 4100 }, lights: night || o.tod === 'evening', sky: S.sky, dt: 0.016, q: S.q, scene: S.scene, r };
  S.G = G;
  if (!o.out) S.driverView(m);
  m.root.updateMatrixWorld(true);
  const T = { running: true, t: 71.36, delta: o.warn ? 0.42 : -0.18, best: 98.1 };
  for (let i = 0; i < (o.frames || 2); i++) {
    m.cabin?.pose(G, c, !o.out, { mode: 'wheel' });
    if (m.dash) m.dash.next = 0;
    S.drawDash(G, c.gear, 47.3, sp.engine.red * (o.rpm ?? 0.86), T);
  }
  let n = 0, t = 0;
  m.interior.traverse((k) => k.isMesh && k.visible && (n++, (t += (k.geometry.index?.count || k.geometry.attributes.position.count) / 3)));
  const A = (o.yaw || 0) + (o.look || 0), y = o.pitch ?? 0.045, q = m.root.localToWorld(new THREE.Vector3(...(o.from || e)));
  const res = o.out ? S.look([1.5, 1.5, 2.6], [0.1, 0.75, 0], 28) : S.look([q.x, q.y, q.z], [q.x + Math.sin(A) * 3, q.y - 3 * y, q.z + Math.cos(A) * 3], o.fov || 50);
  const say = `${o.car} ${o.tod} calls ${res.calls} tris ${res.tris}, interior ${n} meshes ${t | 0} tris`;
  console.log(say);
  return say;
};
window.studioReady = true;
