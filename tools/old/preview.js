import { THREE, U } from '../src/render/shared.js';
import { Sky } from '../src/render/sky.js';
import { buildWorld } from '../src/render/world.js';
import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { Weather } from '../src/sim/weather.js';
window.go = (o) => {
  const t0 = performance.now();
  const q = { level: 2, shadow: 2048, step: 2, terrain: 10, trees: 1800, msaa: true, night: o.tod === 'night' };
  const r = window.R || (window.R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
  r.setSize(innerWidth, innerHeight);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1;
  document.body.appendChild(r.domElement);
  const track = window.T && window.TI === o.track ? window.T : buildTrack(TRACKS[o.track]);
  window.T = track;
  window.TI = o.track;
  const scene = new THREE.Scene(),
    sky = new Sky(scene, r, q),
    w = new Weather(o.weather || 'clear', o.tod || 'midday', 5);
  const world = buildWorld(track, scene, q, r);
  sky.apply(w, true);
  U.uFilm.value = w.B;
  U.uLineWet.value = w.Ln;
  U.uWet.value = w.wetness;
  U.uRain.value = w.rain;
  U.uTime.value = 3;
  const cam = new THREE.PerspectiveCamera(o.fov || 62, innerWidth / innerHeight, 0.1, 5000);
  window.shot = (s, lat, h, back = 0, look = 30, llat = 0, lh = 0.6) => {
    const p = world.wpos(s, lat, h),
      l = world.wpos(s + look, llat, lh);
    cam.position.copy(p);
    cam.lookAt(l);
    U.uCam.value.copy(cam.position);
    sky.update(0.016, l);
    r.render(scene, cam);
    return r.info.render;
  };
  window.aer = (h) => {
    cam.position.set(0, h, 1);
    cam.lookAt(0, 0, 0);
    U.uCam.value.copy(cam.position);
    sky.update(0.016, cam.position);
    scene.fog.density = 0;
    r.render(scene, cam);
  };
  return performance.now() - t0;
};
import { buildCar, deformCar, LIVERIES } from '../src/render/carmesh.js';
import { CARS } from '../src/sim/cars.js';
import { Car } from '../src/sim/car.js';
window.garage = (list, o = {}) => {
  const r = window.R || (window.R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
  r.setSize(innerWidth, innerHeight);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(r.domElement);
  const s = (window.GS = new THREE.Scene()),
    sky = (window.GK = new Sky(s, r, { shadow: 2048 }));
  sky.apply(new Weather('clear', o.tod || 'midday', 2), true);
  const g = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#4a4b4c', roughness: 0.9 }),
  );
  g.receiveShadow = true;
  s.add(g);
  window.GM = list.map((id, i) => {
    const m = buildCar(CARS[id], { level: 2, livery: LIVERIES[(o.liv ?? i) % 5].id }),
      x = i * 3.2;
    m.root.position.x = x;
    s.add(m.root);
    m.blob.position.set(x, 0.01, 0);
    s.add(m.blob);
    m.wheels.forEach((w, k) => {
      const sp = CARS[id];
      w.position.set(((k % 2 ? -1 : 1) * (k < 2 ? sp.trackF : sp.trackR)) / 2, k < 2 ? sp.wheel.rF : sp.wheel.rR, k < 2 ? sp.a : -sp.b);
      if (k < 2) w.rotation.y = o.steer || 0;
    });
    return m;
  });
  return 1;
};
window.hideD = (v) => {
  for (const m of window.GM) {
    m.driver.visible = !v;
    m.ext.forEach((e) => (e.visible = !v));
  }
  return 0;
};
window.look = (px, py, pz, tx, ty, tz, fov = 40) => {
  const c = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 0.03, 900);
  c.position.set(px, py, pz);
  c.lookAt(tx, ty, tz);
  U.uCam.value.copy(c.position);
  window.GK.update(0.016, new THREE.Vector3(tx, 0, tz));
  window.R.render(window.GS, c);
  return window.R.info.render;
};
