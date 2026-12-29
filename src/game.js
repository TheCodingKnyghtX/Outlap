// Ties the simulation to the picture: scene, cameras, effects, ghosts, replay.
import { THREE, U, clamp, mix, smooth, col } from './render/shared.js';
import { Sky } from './render/sky.js';
import { buildWorld } from './render/world.js';
import { buildCar, deformCar, LIVERIES } from './render/carmesh.js';
import { Particles, Skids, Rain, Debris, LineRibbon, PitCrew } from './render/effects.js';
import { buildTrack, groundHeight, SURF } from './sim/track.js';
import { TRACKS } from './sim/trackdata.js';
import { CARS, COMPOUNDS } from './sim/cars.js';
import { Session } from './sim/session.js';
import { Weather, WEATHER } from './sim/weather.js';
import { LineDriver } from './sim/driver.js';
import { Car } from './sim/car.js';
import { packGhost, unpackGhost, sampleGhost, ghostTrace } from './sim/timing.js';
import { REFS } from './refs.js';

export const CAMS = [
  ['chase', 'Chase'],
  ['far', 'Far chase'],
  ['cockpit', 'Cockpit'],
  ['bonnet', 'Bonnet'],
  ['nose', 'Nose'],
  ['tcam', 'Onboard'],
  ['tv', 'Trackside'],
];
const QUAL = [
  { level: 0, shadow: 1024, step: 3, terrain: 18, trees: 520, pr: 1.25, parts: 260, rain: 1400, skids: 700 },
  { level: 1, shadow: 2048, step: 2, terrain: 12, trees: 1200, pr: 1.5, parts: 600, rain: 3500, skids: 1600 },
  { level: 2, shadow: 2048, step: 2, terrain: 9, trees: 2200, pr: 2, parts: 1100, rain: 6500, skids: 3000 },
  { level: 3, shadow: 4096, step: 1, terrain: 8, trees: 3200, pr: 2.5, parts: 1600, rain: 9000, skids: 4000 },
];
const FR = 34; // floats per replay frame
export class Game {
  constructor(canvas, cfg, sound, ffb) {
    this.cfg = cfg;
    this.sound = sound;
    this.ffb = ffb;
    this.mobile = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.05, 5200);
    this.state = 'menu';
    this.acc = 0;
    this.scale = 1;
    this.fps = 60;
    this.camI = 0;
    this.events = [];
    this.v = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3());
    this.q1 = new THREE.Quaternion();
    this.menuT = 0;
    this.shake = 0;
    this.h = 0.001;
    this.rec = { a: new Float32Array(FR * 5400), n: 0, max: 5400, t: 0, next: 0, ev: [] };
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  get q() {
    const a = this.cfg.quality;
    return QUAL[a === 'auto' ? (this.mobile ? 0 : 2) : a];
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.pr) * this.scale);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  // ---- building ---------------------------------------------------------------
  load(sel) {
    const night = sel.tod === 'night',
      wk = [sel.track, night, this.q.level].join(),
      carK = [sel.car, sel.livery, sel.number, this.q.level].join();
    if (wk !== this.wk) {
      this.wk = wk;
      this.dropScene();
      const q = { ...this.q, night, msaa: true };
      this.track = this.tk === sel.track ? this.track : buildTrack(TRACKS[sel.track]);
      this.tk = sel.track;
      const s = (this.scene = new THREE.Scene());
      this.sky = new Sky(s, this.r, q);
      this.sky.onThunder = (d) => this.sound.thunder?.(d);
      this.world = buildWorld(this.track, s, q, this.r);
      this.fx = new Particles(s, q.parts);
      this.skids = new Skids(s, q.skids);
      this.rain = new Rain(s, q.rain);
      this.debris = new Debris(s, this.track, this.world);
      this.carK = null;
      this.tv = this.makeTv();
      this.ghostK = null;
      this.lineK = null;
      this.crew = new PitCrew(this.world, this.track, LIVERIES.find((l) => l.id === sel.livery) || LIVERIES[0]);
    }
    if (carK !== this.carK) {
      this.carK = carK;
      if (this.model) {
        this.scene.remove(this.model.root, this.model.blob);
        this.model.dispose();
      }
      this.spec = CARS[sel.car];
      this.model = buildCar(this.spec, { level: this.q.level, livery: sel.livery, number: sel.number });
      this.scene.add(this.model.root, this.model.blob);
      this.lights = null;
    }
    this.sel = { ...sel };
    this.setLights(sel);
    this.weather = new Weather(sel.weather, sel.tod, 7);
    this.applyWeather(true);
  }
  dropScene() {
    if (!this.scene) return;
    if (this.model) {
      this.model.dispose();
      this.model = null;
    }
    if (this.ghostM) {
      this.ghostM.dispose();
      this.ghostM = null;
    }
    this.world.dispose();
    this.sky.rt?.dispose();
    this.scene = null;
    this.lights = null;
  }
  setLights(sel) {
    const want = this.spec.id !== 'formula' && (sel.tod === 'night' || sel.weather === 'heavy' || sel.weather === 'light');
    const M = this.model.M;
    M.head.emissiveIntensity = want ? 5 : 0.25;
    if (want && !this.lights) {
      this.lights = [];
      for (const s of [1, -1]) {
        const l = new THREE.SpotLight('#eef3ff', sel.tod === 'night' ? 420 : 120, 150, 0.42, 0.65, 1.55);
        l.position.set(s * 0.62, 0.64, this.spec.dims.front - 0.2);
        l.target.position.set(s * 1.4, -0.4, 34);
        this.model.root.add(l, l.target);
        this.lights.push(l);
      }
    }
    if (!want && this.lights) {
      for (const l of this.lights) this.model.root.remove(l, l.target);
      this.lights = null;
    } else if (this.lights) for (const l of this.lights) l.intensity = sel.tod === 'night' ? 420 : 120;
  }
  applyWeather(force) {
    const w = this.weather;
    U.uFilm.value = w.B;
    U.uLineWet.value = w.Ln;
    U.uWet.value = w.wetness;
    U.uRain.value = w.rain;
    this.sky.apply(w, force);
    this.fx.mat.uniforms.uLight.value =
      clamp(0.35 + this.sky.hemi.intensity * 0.35 + this.sky.sun.intensity * 0.12, 0.2, 1.1) * (w.tod === 'night' ? 0.4 : 1);
  }
  makeTv() {
    const t = this.track,
      st = t.def.street;
    return t.tvSpots.map((c) => ({
      s: c.s,
      p: new THREE.Vector3(
        c.x,
        Math.max(groundHeight(t, c.i, 0, c.sg * (c.sg > 0 ? t.wallL[c.i] : t.wallR[c.i])), st ? -99 : this.world.T(c.x, c.z)) +
          (st ? 5.6 : 4),
        c.z,
      ),
    }));
  }

  // ---- running ----------------------------------------------------------------
  start(sel, aids, setup) {
    this.load(sel);
    const gear = this.cfg.gearbox;
    const A = {
      ...aids,
      autoGear: gear === 'auto',
      hpattern: gear === 'h',
      manualClutch: gear === 'h' && !!this.cfg.wheel?.binds?.clutch,
      autoReverse: gear === 'auto',
      wheelRange: this.cfg.wheelRange,
      steerHelp: aids.steerHelp,
      padCurve: this.cfg.padCurve,
    };
    if (!this.spec.abs && aids.abs) A.abs = aids.forceAbs ? 1 : 0;
    this.aids = A;
    this.setup = setup;
    this.ses = new Session({
      track: this.track,
      spec: this.spec,
      aids: A,
      weather: sel.weather,
      tod: sel.tod,
      compound: sel.compound,
      fuel: sel.fuel,
      setup,
      start: sel.start,
    });
    this.car = this.ses.car;
    this.weather = this.ses.weather;
    this.applyWeather(true);
    this.state = 'drive';
    this.cam.clearViewOffset();
    this.acc = 0;
    this.skids.clear();
    this.fx.clear();
    this.debris.clear();
    this.resetModel();
    this.camReset = true;
    this.rec.n = 0;
    this.rec.t = 0;
    this.rec.next = 0;
    this.rec.ev = [];
    this.wreckT = 0;
    this.ses.pit.order = { compound: sel.compound, fuel: 0, repair: true, tyres: true };
    this.setGhost();
    this.setLine();
    this.sound.init();
    this.sound.loadEngine(this.spec);
    this.ses.events.length = 0;
  }
  restart() {
    const w = this.ses.weather;
    this.start(this.sel, this.baseAids || this.aids, this.setup);
  }
  setLine() {
    const on = this.cfg.line;
    if (this.ribbon) {
      this.scene.remove(this.ribbon.mesh);
      this.ribbon = null;
    }
    if (!on) return;
    const c = new Car(this.spec, this.track, this.weather, { compound: this.sel.compound, setup: this.setup });
    const wet = this.weather.B > 0.05 ? 0.66 : 1;
    const d = new LineDriver(c, 0.88 * wet);
    this.ribbon = new LineRibbon(this.scene, this.track, d.v);
  }
  recKey(wet) {
    return [this.sel.track, this.sel.car, wet ? 'wet' : 'dry'].join('.');
  }
  setGhost() {
    const wet = this.weather.B > 0.05 || (this.sel.weather !== 'clear' && this.sel.weather !== 'cloudy'),
      T = this.ses.timer,
      key = this.recKey(wet),
      mine = this.cfg.store.ghost(key),
      ref = !wet && REFS[this.sel.track + '.' + this.sel.car];
    const mode = this.cfg.ghost;
    let g = null,
      who = '';
    const sessionBest = T.best && packGhost(T.best);
    const m = sessionBest && (!mine || sessionBest.time < mine.time) ? sessionBest : mine;
    if (mode !== 'ref' && m) {
      g = m;
      who = 'Your best';
    } else if (ref) {
      g = ref;
      who = 'Reference';
    } else if (m) {
      g = m;
      who = 'Your best';
    }
    this.ghost = null;
    T.ref = null;
    this.ghostWho = who;
    if (!g) {
      if (this.ghostM) this.ghostM.root.visible = false;
      return;
    }
    const u = unpackGhost(g);
    T.ref = ghostTrace(u, this.track);
    T.refSect = u.sect;
    this.refTime = g.time;
    if (mode === 'off') {
      if (this.ghostM) this.ghostM.root.visible = false;
      return;
    }
    this.ghost = u;
    if (this.ghostK !== this.spec.id || !this.ghostM) {
      if (this.ghostM) {
        this.scene.remove(this.ghostM.root);
        this.ghostM.dispose();
      }
      const M = (this.ghostM = buildCar(this.spec, { level: 0, livery: 'chalk' }));
      this.ghostK = this.spec.id;
      const gm = (this.ghostMat = new THREE.MeshLambertMaterial({
        color: '#cfe6f5',
        emissive: '#5f87a0',
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }));
      M.interior.visible = false;
      M.root.traverse((o) => {
        if (o.isMesh) {
          o.material = gm;
          o.castShadow = false;
          o.receiveShadow = false;
          o.renderOrder = 4;
        }
      });
      this.scene.add(M.root);
    }
    this.ghostM.root.visible = false;
  }
  resetModel() {
    const m = this.model;
    for (const k in m.parts) m.parts[k].visible = true;
    for (const w of m.wheels) w.visible = true;
    deformCar(this.car, m);
    this.defAt = 0;
    m.M.band.color.set(COMPOUNDS[this.car.compound].color);
    if (this.spec.id === 'club')
      m.wheels.forEach((w) => {
        w.userData.band.visible = false;
      });
  }

  pose(model, x, y, z, qx, qy, qz, qw, delta, wheels, spec) {
    // CG pose in the world
    const r = model.root;
    r.quaternion.set(qx, qy, qz, qw);
    r.position.set(x, y, z).addScaledVector(this.v[5].set(0, 1, 0).applyQuaternion(r.quaternion), -spec.h);
    const Lw = spec.a + spec.b,
      t = Math.tan(delta || 0),
      k = spec.steer.ackermann;
    for (let i = 0; i < 4; i++) {
      const w = model.wheels[i],
        f = i < 2,
        l = i % 2 === 0,
        s = wheels ? wheels[i] : null,
        sg = l ? 1 : -1;
      w.position.set(
        (sg * (f ? spec.trackF : spec.trackR)) / 2,
        (f ? spec.wheel.rF : spec.wheel.rR) - 0.006 + clamp(s ? s.d : 0, -0.1, 0.1),
        f ? spec.a : -spec.b,
      );
      const st = f ? Math.atan(t / (1 - (sg * k * t * spec.trackF) / 2 / Lw)) : 0;
      w.rotation.set(0, st + (s ? s.bend || 0 : 0), -sg * ((f ? spec.align.camF : spec.align.camR) + (s ? s.camD || 0 : 0)), 'YZX');
      if (s) w.userData.spin.rotation.x = s.ang;
    }
  }
  record(c) {
    const R = this.rec,
      o = (R.n % R.max) * FR,
      a = R.a;
    a[o] = R.t;
    a.set(c.pos, o + 1);
    a.set(c.q, o + 4);
    a[o + 8] = c.delta;
    a[o + 9] = c.thrEff;
    a[o + 10] = c.input.brake;
    a[o + 11] = c.gear;
    a[o + 12] = c.rpm;
    a[o + 13] = c.fwdSpeed;
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i];
      a[o + 14 + i] = w.d;
      a[o + 18 + i] = w.om;
      a[o + 22 + i] = w.contact ? w.rho * Math.min(1, w.slideV / 3) : 0;
      a[o + 26 + i] = w.surf + (w.off ? 100 : 0);
      a[o + 30 + i] = w.film;
    }
    R.n++;
  }
  // ---- frame --------------------------------------------------------------------
  frame(dtR, input) {
    const dt = Math.min(dtR, 0.05);
    this.fps += (1 / Math.max(dtR, 1e-3) - this.fps) * 0.05;
    U.uTime.value += this.state === 'paused' ? 0 : dt;
    this.dt = dt;
    if (!this.scene) return;
    if (this.cfg.adapt && this.state === 'drive') {
      this.adT = (this.adT || 0) + dt;
      if (this.adT > 2.5) {
        this.adT = 0;
        if (this.fps < 46 && this.scale > 0.55) {
          this.scale = Math.max(0.55, this.scale - 0.12);
          this.resize();
        } else if (this.fps > 58 && this.scale < 1 && this.fps > 58.5) {
          this.scale = Math.min(1, this.scale + 0.05);
          this.resize();
        }
      }
    }
    if (this.state === 'drive') this.drive(dt, input);
    else if (this.state === 'replay') this.playReplay(dt);
    else if (this.state === 'menu') this.menu(dt);
    if (this.state === 'paused') {
      this.sky.update(0, this.v[0].copy(this.model.root.position));
    }
    this.r.render(this.scene, this.cam);
  }
  menu(dt) {
    this.menuT += dt;
    const t = this.track,
      p = t.pit,
      m = this.model,
      i = this.world.at(p.boxS),
      lat = p.side * p.boxD,
      x = t.x[i] + t.tz[i] * lat,
      z = t.z[i] - t.tx[i] * lat,
      y = groundHeight(t, i, 0, lat),
      yaw = this.world.yawAt(p.boxS);
    this.weather.update(dt);
    this.q1.setFromAxisAngle(this.v[0].set(0, 1, 0), yaw);
    this.pose(m, x, y + this.spec.h, z, this.q1.x, this.q1.y, this.q1.z, this.q1.w, 0.12, null, this.spec);
    m.driver.visible = true;
    m.ext.forEach((e) => (e.visible = true));
    m.blob.position.set(x, y + 0.012, z);
    m.blob.rotation.set(0, yaw, 0);
    m.blob.visible = true;
    if (this.ghostM) this.ghostM.root.visible = false;
    if (this.ribbon) this.ribbon.mesh.visible = false;
    for (const w of m.wheels) w.visible = true;
    for (const k in m.parts) m.parts[k].visible = true;
    const a = yaw - p.side * (Math.PI * 0.5 - Math.sin(this.menuT * 0.12 + 0.6) * 0.8),
      W = innerWidth,
      H = innerHeight,
      tall = W < 760 && H > W,
      sw = tall ? 0 : Math.min(W > 760 && H > 520 ? 480 : 430, W),
      c = this.cam,
      free = tall ? W / H : (W - sw) / H,
      R = 7.4;
    c.fov = clamp(2 * Math.atan(0.4 / free) * 57.3, 27, 78);
    c.position.set(x + Math.sin(a) * R, y + 1.45 + Math.sin(this.menuT * 0.09) * 0.4, z + Math.cos(a) * R);
    c.up.set(0, 1, 0);
    c.lookAt(this.v[1].set(x, y + 0.55, z));
    c.near = 0.12;
    if (tall) c.setViewOffset(W, H, 0, H * 0.32, W, H);
    else c.setViewOffset(W, H, -sw / 2, 0, W, H);
    c.updateProjectionMatrix();
    this.after(dt, this.v[2].set(0, 0, 0), m.root.position);
    this.crew.update(dt, null);
    this.crew.g.visible = false;
    this.fx.update(dt, 0, 0);
  }
  drive(dt, input) {
    const S = this.ses,
      c = this.car;
    this.gears(input);
    this.acc += dt * (this.slow || 1);
    let n = Math.floor(this.acc / this.h);
    if (n > 120) n = 120;
    this.acc -= n * this.h;
    const t0 = performance.now();
    let ff = 0,
      spark = null;
    for (let i = 0; i < n; i++) {
      S.update(this.h, input);
      ff += c.ffb;
      if (c.spark) {
        spark = c.spark;
        c.spark = null;
      }
      this.rec.t += this.h;
      if (this.rec.t >= this.rec.next) {
        this.rec.next = this.rec.t + 1 / 30;
        this.record(c);
      }
    }
    const el = performance.now() - t0;
    this.simMs = (this.simMs || 0) * 0.95 + el * 0.05;
    if (this.simMs > 7 && this.h < 0.002) this.h = 0.002;
    if (this.acc > 0.05) this.acc = 0;
    if (this.ffb?.ok && n) {
      const k = this.cfg.ffb;
      let v = ff / n / (this.spec.ffbRef || 400);
      v = Math.sign(v) * Math.pow(Math.abs(v), k.gamma || 1);
      const w = (input.steer - (this.pSt ?? input.steer)) / Math.max(dt, 0.004);
      this.pSt = input.steer;
      v -= w * 0.05 * (k.damp ?? 0.4);
      this.ffRamp = Math.min(1, (this.ffRamp || 0) + dt);
      const lk = Math.abs((input.steer * this.cfg.wheelRange) / 2) - (this.spec.steer.lock * this.spec.steer.ratio * 180) / Math.PI;
      if (lk > 0) v -= Math.sign(input.steer) * clamp(lk / 14, 0, 0.8);
      this.ffb.send(clamp(v * (k.strength ?? 0.45) * (k.invert ? -1 : 1), -1, 1) * this.ffRamp, dt);
    }
    this.weatherT = (this.weatherT || 0) + dt;
    if (this.weatherT > 0.25) {
      this.weatherT = 0;
      this.applyWeather(false);
    }
    for (const e of S.events.splice(0)) this.onEvent(e);
    if (spark && c.speed > 18) this.sparks(spark.x, spark.y + 0.02, spark.z, 3, 0.35);
    // draw the car
    const m = this.model,
      q = c.q;
    this.pose(m, c.pos[0], c.pos[1], c.pos[2], q[0], q[1], q[2], q[3], c.delta, c.wheels, this.spec);
    this.effects(dt, c.wheels, c.vel, c);
    if ((c.deformed || 0) > (this.defAt || 0) + 0.006 && (this.defT = (this.defT || 0) + dt) > 0.05) {
      this.defT = 0;
      this.defAt = c.deformed;
      deformCar(c, m);
      this.rec.ev.push({ t: this.rec.t, type: 'dent', hull: c.hull.map((h) => ({ o: h.o, p: h.p.slice(), zone: h.zone })) });
    }
    this.dash(c.gear, c.fwdSpeed, c.rpm, S.timer);
    // ghost
    const T = S.timer,
      G = this.ghostM;
    if (G) {
      const on = this.ghost && T.running && T.t < this.ghost.time && this.cfg.ghost !== 'off';
      if (on) {
        const o = sampleGhost(this.ghost, T.t, this.go || (this.go = {}));
        this.pose(G, o.x, o.y, o.z, o.qx, o.qy, o.qz, o.qw, o.steer, null, this.spec);
        const d = Math.hypot(o.x - c.pos[0], o.z - c.pos[2]);
        this.ghostMat.opacity = 0.34 * smooth(2.5, 9, d);
        G.root.visible = d > 2.6;
        this.ghostP = o;
      } else {
        G.root.visible = false;
        this.ghostP = null;
      }
    }
    if (this.ribbon) this.ribbon.mesh.visible = this.cfg.line;
    this.crew.g.visible = true;
    this.crew.update(dt, S.pit);
    this.view(dt, input, c.pos, q, c.vel, c.loc, c);
    this.after(dt, this.v[4].set(...c.vel), m.root.position);
    this.debris.update(dt);
    this.fx.update(dt, this.weather.windX * 0.5, this.weather.windZ * 0.5);
    const cam = CAMS[this.camI][0];
    const pt = S.pit;
    this.sound.update(c, {
      active: true,
      inside: cam === 'cockpit',
      w: this.weather,
      gun: pt.state === 'service' && pt.t - pt.penalty < pt.times.tyres && (pt.t * 2.2) % 1 < 0.42,
      crowd: Math.abs(c.loc.s > this.track.length / 2 ? c.loc.s - this.track.length : c.loc.s) < 260 ? 0.05 : 0,
    });
    // stuck or upside down: offer a way back
    if (c.R[4] < 0.35 || (c.wheels.filter((w) => w.off).length && c.speed < 1)) this.wreckT += dt;
    else this.wreckT = Math.max(0, this.wreckT - dt * 2);
    this.hap(input);
  }
  gears(input) {
    const I = this.input,
      c = this.car,
      a = this.aids;
    if (this.cfg.gearbox === 'auto' && !I) return;
    const manual = this.cfg.gearbox !== 'auto';
    if (this.cfg.gearbox === 'h') {
      const h = I.hGear();
      if (h) {
        const g = h.tap ?? h.hold;
        if (h.hold !== undefined) {
          if (
            g !== c.gearTarget &&
            (g === 0 ||
              !a.manualClutch ||
              input.clutch > 0.45 ||
              Math.abs(
                c.rpm -
                  (Math.abs(c.fwdSpeed) / c.wheels[2].r0) *
                    (g > 0 ? this.spec.gears[Math.min(g, this.spec.gears.length) - 1] : 3) *
                    c.finalD *
                    9.55,
              ) < 450)
          ) {
            if (g <= this.spec.gears.length) c.requestGear(g);
          } else if (g !== c.gearTarget && g !== 0 && !this.grindT) {
            this.grindT = 0.3;
            this.sound.burst(0.18, 2100, 0.18, 'bandpass', 5);
          }
        } else if (g <= this.spec.gears.length) c.requestGear(g);
      }
      this.grindT = Math.max(0, (this.grindT || 0) - this.dt);
    }
    if (manual) {
      if (I.hit('shiftUp')) c.requestGear(Math.min(c.gearTarget + 1, this.spec.gears.length));
      if (I.hit('shiftDown')) c.requestGear(c.gearTarget - 1);
    }
  }
  hap(input) {
    const c = this.car,
      W = c.wheels;
    let st = 0,
      wk = 0,
      lt = 0,
      rt = 0;
    for (const w of W) {
      if (w.surf === SURF.KERB && w.contact) wk += 0.22 * clamp(c.speed / 25, 0, 1);
      if (w.surf >= 3 && w.surf < 5 && w.contact) st += 0.16 * clamp(c.speed / 15, 0, 1);
      const e = clamp((w.rho - 0.9) * 0.6, 0, 1) * clamp(w.slideV / 3, 0, 1) * (w.contact ? 1 : 0);
      wk += e * 0.12;
      if (w.om * w.r0 < c.speed * 0.75 && c.speed > 5) lt += e * 0.3;
      else if (!w.front) rt += e * 0.3;
    }
    st += clamp(c.wallF / c.m / 9.81 / 12, 0, 1) + clamp(c.scrape / 30, 0, 0.4) + clamp(c.shiftT > 0 ? 0.25 : 0, 0, 1);
    this.input?.rumble(st, wk, lt, rt);
  }
  onEvent(e) {
    const c = this.car;
    switch (e.type) {
      case 'shift':
        this.sound.shift(this.spec.gearbox === 'manual');
        break;
      case 'impact': {
        this.sound.impact(e.g);
        this.shake = Math.min(1.4, this.shake + e.g * 0.05);
        const hard = e.g > 3;
        if (e.wall !== 1) this.sparks(e.x, e.y, e.z, Math.min(40, 4 + e.g * 1.5), 1);
        if (hard) {
          const cols = [this.model.M.solid, this.model.M.carbon, this.model.M.acc];
          for (let k = 0; k < Math.min(14, e.g * 0.5); k++)
            this.debris.chip(
              e.x,
              e.y + 0.1,
              e.z,
              c.vel[0] * 0.5 + e.nx * 4 * Math.random() + (Math.random() - 0.5) * 6,
              1 + Math.random() * 5,
              c.vel[2] * 0.5 + e.nz * 4 * Math.random() + (Math.random() - 0.5) * 6,
              cols[k % 3],
            );
          for (let k = 0; k < 6; k++)
            this.fx.add(
              e.x,
              e.y,
              e.z,
              e.nx * 2 + Math.random() - 0.5,
              1,
              e.nz * 2 + Math.random() - 0.5,
              0.5,
              2.4,
              1.4,
              0.55,
              0.53,
              0.5,
              0.3,
              1.5,
              -0.2,
            );
        }
        this.lastImpact = { g: e.g, t: this.rec.t };
        break;
      }
      case 'detach':
        this.detach(e, c.vel);
        this.rec.ev.push({ ...e, t: this.rec.t, v: c.vel.slice() });
        break;
      case 'newTyres':
        this.model.M.band.color.set(COMPOUNDS[c.compound].color);
        for (const w of this.model.wheels) w.visible = true;
        break;
      case 'repaired':
        for (const k in this.model.parts) this.model.parts[k].visible = true;
        deformCar(c, this.model);
        c.deformed = 0;
        this.defAt = 0;
        break;
      case 'recover':
        for (let i = 0; i < 4; i++) this.model.wheels[i].visible = !c.wheels[i].off;
        this.camReset = true;
        this.wreckT = 0;
        this.skids.last = [null, null, null, null];
        break;
      case 'puncture':
        this.sound.burst(0.12, 700, 0.6, 'lowpass');
        break;
      case 'lap':
        if (e.lap.valid) this.finishLap(e.lap);
        break;
      case 'sector':
        if (this.cfg.beeps) this.sound.tone(e.color === 'purple' ? 1320 : e.color === 'green' ? 990 : 620, 0.14, 0.07);
        break;
    }
    this.events.push(e);
  }
  finishLap(lap) {
    const key = this.recKey(lap.wet),
      g = packGhost(lap),
      old = this.cfg.store.ghost(key);
    if (!old || lap.time < old.time) {
      lap.record = true;
      this.cfg.store.saveGhost(key, { ...g, date: Date.now(), wet: lap.wet });
      this.setGhost();
    }
  }
  detach(e, vel) {
    const m = this.model,
      v = [vel[0] * 0.75 + (Math.random() - 0.5) * 4, 2.5 + Math.random() * 3, vel[2] * 0.75 + (Math.random() - 0.5) * 4];
    if (e.part === 'wheel') {
      const w = m.wheels[e.wheel];
      if (!w.visible) return;
      w.updateMatrixWorld(true);
      const o = w.userData.spin.clone();
      o.applyMatrix4(w.matrixWorld);
      this.scene.add(o);
      this.debris.add(o, v, [6 + Math.random() * 14, Math.random() * 6 - 3, Math.random() * 8 - 4], 0.32);
      this.debris.list[this.debris.list.length - 1].wheel = true;
      w.visible = false;
    } else {
      const p = m.parts[e.part];
      if (!p || !p.visible) return;
      const o = new THREE.Group();
      p.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(p),
        ctr = b.getCenter(new THREE.Vector3());
      o.position.copy(ctr);
      for (const k of p.children) {
        const n = new THREE.Mesh(k.geometry.clone(), k.material);
        n.matrixAutoUpdate = true;
        n.applyMatrix4(p.matrixWorld);
        n.position.sub(ctr);
        n.castShadow = true;
        o.add(n);
      }
      this.scene.add(o);
      this.debris.add(o, v, [Math.random() * 12 - 6, Math.random() * 8 - 4, Math.random() * 12 - 6], 0.08);
      p.visible = false;
    }
  }
  sparks(x, y, z, n, up) {
    const c = this.car,
      v = c ? c.vel : [0, 0, 0];
    for (let k = 0; k < n; k++)
      this.fx.add(
        x + (Math.random() - 0.5) * 0.3,
        y,
        z + (Math.random() - 0.5) * 0.3,
        v[0] * 0.6 + (Math.random() - 0.5) * 7,
        Math.random() * 5 * up + 0.8,
        v[2] * 0.6 + (Math.random() - 0.5) * 7,
        0.035 + Math.random() * 0.04,
        -0.03,
        0.25 + Math.random() * 0.6,
        1.5,
        0.72 + Math.random() * 0.3,
        0.25,
        1.95,
        0.6,
        9,
      );
  }
  effects(dt, W, vel, c) {
    const w0 = this.weather,
      sp = Math.hypot(vel[0], vel[2]),
      R = this.model.root,
      r = Math.random;
    for (let i = 0; i < 4; i++) {
      const w = W[i];
      if (w.off) {
        if (w.contact && sp > 4 && r() < dt * 50) this.sparks(w.C[0], w.C[1] + 0.02, w.C[2], 3, 0.7);
        this.skids.last[i] = null;
        continue;
      }
      if (!w.contact) {
        this.skids.last[i] = null;
        continue;
      }
      const C = w.C,
        hard = w.surf <= 2 || w.surf === 5,
        sl = clamp((w.rho - 0.95) / 1.6, 0, 1) * clamp(w.slideV / 4, 0, 1.4);
      const wet = clamp(w.film * 4, 0, 1);
      if (hard) {
        this.skids.mark(
          i,
          C[0],
          C[1],
          C[2],
          w.lf[0],
          w.lf[2],
          w.wid * 0.82,
          clamp(sl * 0.75 * (1 - wet) * clamp(w.Fz / 3500, 0, 1), 0, 0.72),
          false,
        );
        if (wet < 0.4 && sl > 0.16 && r() < dt * 60 * sl) {
          const g = 0.8;
          this.fx.add(
            C[0],
            C[1] + 0.15,
            C[2],
            vel[0] * 0.22 + (r() - 0.5) * 2,
            0.7 + r(),
            vel[2] * 0.22 + (r() - 0.5) * 2,
            0.45,
            2.6 + r() * 2,
            1.1 + r() * 1.3,
            g,
            g,
            g * 1.02,
            0.2 + 0.3 * sl,
            1.7,
            -0.25,
          );
        }
        if (wet > 0.05 && sp > 9 && r() < dt * (w.front ? 26 : 60) * wet * clamp(sp / 35, 0.2, 1.3))
          this.fx.add(
            C[0] - w.fw[0] * 0.3,
            C[1] + 0.12,
            C[2] - w.fw[2] * 0.3,
            vel[0] * 0.48 + (r() - 0.5) * 3,
            1.2 + sp * 0.045 * r(),
            vel[2] * 0.48 + (r() - 0.5) * 3,
            0.6,
            4.2 + r() * 3,
            0.8 + r() * 0.9,
            0.56,
            0.6,
            0.64,
            0.055 + 0.07 * wet,
            1.6,
            0.6,
          );
      } else {
        this.skids.mark(i, C[0], C[1], C[2], w.lf[0], w.lf[2], w.wid * 0.9, sp > 1.5 ? 0.42 : 0, true);
        if (sp > 5 && r() < dt * 48 * clamp(sp / 18, 0, 1.4)) {
          const g = w.surf === 4,
            k = wet || w0.wetness > 0.3 ? 0.45 : 1;
          this.fx.add(
            C[0],
            C[1] + 0.1,
            C[2],
            vel[0] * 0.35 + (r() - 0.5) * 3,
            1.4 + r() * 2,
            vel[2] * 0.35 + (r() - 0.5) * 3,
            0.4,
            2.8 * k + r() * 2,
            1 + r() * 1.3,
            g ? 0.62 : 0.46,
            g ? 0.54 : 0.4,
            g ? 0.42 : 0.27,
            (g ? 0.42 : 0.22) * k + 0.05,
            1.5,
            0.3,
          );
          if (g)
            for (let q = 0; q < 2; q++)
              this.fx.add(
                C[0],
                C[1] + 0.05,
                C[2],
                vel[0] * 0.5 + (r() - 0.5) * 6,
                2 + r() * 4,
                vel[2] * 0.5 + (r() - 0.5) * 6,
                0.05 + r() * 0.05,
                0,
                0.7,
                0.45,
                0.39,
                0.3,
                0.95,
                0.2,
                10,
              );
        }
      }
      this.model.wheels[i].userData.disc.emissiveIntensity = clamp((w.Tb - 420) / 380, 0, 1.6);
    }
    this.model.M.tail.emissiveIntensity = c.input.brake > 0.04 ? 3.4 : this.lights ? 1.0 : 0.3;
    this.model.M.rainL.emissiveIntensity = w0.wetness > 0.15 || c.pitLimiter ? ((U.uTime.value * 4) % 1 < 0.5 ? 4 : 0.2) : 0;
    if (c.engHealth < 0.75 || c.engHeat > 122) {
      if (r() < dt * 26 * (1.1 - c.engHealth)) {
        const p = this.v[3].set(0, 0.8, this.spec.id === 'formula' ? -1.2 : 1.7).applyMatrix4(R.matrixWorld);
        const g = c.engHealth < 0.45 ? 0.12 : 0.55;
        this.fx.add(p.x, p.y, p.z, vel[0] * 0.3, 1.6, vel[2] * 0.3, 0.4, 2.4, 2, g, g, g, 0.35, 1.2, -0.5);
      }
    }
  }
  pop() {
    const m = this.model,
      e = m.exhaust;
    if (!e || this.state !== 'drive') return;
    const s = e[Math.random() < 0.5 ? 0 : 1],
      p = this.v[3].set(...s).applyMatrix4(m.root.matrixWorld),
      c = this.car;
    this.fx.add(p.x, p.y, p.z, c.vel[0] * 0.92, 0.2, c.vel[2] * 0.92, 0.16, 1.4, 0.07, 1.4, 0.62, 0.22, 1.85, 0.5, 0);
  }
  dash(gear, v, rpm, T) {
    const D = this.model.dash;
    this.dT = (this.dT || 0) + 1;
    if (this.dT % 3 || !D) return;
    const g = D.g,
      s = this.spec,
      f = rpm / s.engine.red;
    g.fillStyle = '#05080a';
    g.fillRect(0, 0, 384, 192);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const on = f > 0.62 + (i / n) * 0.37,
        fl = f > 0.985 && (U.uTime.value * 16) % 1 < 0.5;
      g.fillStyle = fl ? '#3a7bff' : on ? (i < 6 ? '#25c764' : i < 11 ? '#ff4030' : '#3a7bff') : '#1a2024';
      g.fillRect(10 + i * 26.3, 8, 20, 16);
    }
    g.fillStyle = '#f4f6f2';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 118px Archivo, Arial';
    g.fillText(gear === 0 ? 'N' : gear < 0 ? 'R' : gear, 192, 108);
    g.font = '700 46px Archivo, Arial';
    g.fillText(Math.max(0, Math.round(v * (this.cfg.mph ? 2.237 : 3.6))), 64, 70);
    g.fillStyle = '#93a1a6';
    g.font = '600 20px Archivo, Arial';
    g.fillText(this.cfg.mph ? 'mph' : 'km/h', 64, 102);
    if (T?.running) {
      g.fillStyle = '#f4f6f2';
      g.font = '700 30px Archivo, Arial';
      const t = T.t,
        m = Math.floor(t / 60);
      g.fillText(`${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`, 320, 64);
      if (T.delta != null) {
        g.fillStyle = T.delta < 0 ? '#25c764' : '#ff5a48';
        g.font = '700 34px Archivo, Arial';
        g.fillText((T.delta < 0 ? '−' : '+') + Math.abs(T.delta).toFixed(2), 320, 104);
      }
    }
    if (this.car) {
      g.fillStyle = '#93a1a6';
      g.font = '600 20px Archivo, Arial';
      g.fillText(`${this.car.fuel.toFixed(1)} L`, 64, 160);
      g.fillText(this.car.pitLimiter ? 'LIMITER' : `${Math.round(rpm / 10) * 10}`, 320, 160);
    }
    D.tx.needsUpdate = true;
  }
  after(dt, vel, focus) {
    const c = this.cam;
    U.uCam.value.copy(c.position);
    this.sky.update(dt, focus);
    this.rain.update(U.uTime.value, c.position, vel, this.weather.rain, this.weather);
    const b = this.model.blob,
      r = this.model.root,
      up = this.v[5].set(0, 1, 0).applyQuaternion(r.quaternion);
    if (this.state !== 'menu') {
      const L = this.car && this.state === 'drive' ? this.car.loc : this.rl;
      if (L) {
        const g = groundHeight(this.track, L.i, L.d, L.lat),
          h = r.position.y - g;
        b.visible = up.y > 0.4 && h < 1;
        b.position.set(r.position.x, r.position.y + 0.012, r.position.z);
        b.quaternion.copy(r.quaternion);
        b.material.opacity = 0.62 * clamp(1 - h * 2, 0, 1);
      }
    }
  }

  // ---- cameras -----------------------------------------------------------------------
  view(dt, input, pos, q, vel, loc, c) {
    const cam = this.cam,
      name = CAMS[this.camI][0],
      s = this.spec,
      m = this.model,
      [a, b, d, e] = this.v,
      cfg = this.cfg;
    this.q1.set(q[0], q[1], q[2], q[3]);
    const f = a.set(0, 0, 1).applyQuaternion(this.q1),
      up = b.set(0, 1, 0).applyQuaternion(this.q1),
      inside = name === 'cockpit';
    m.driver.visible = !inside;
    m.ext.forEach((x) => (x.visible = !inside));
    m.interior.visible = true;
    m.steer.visible = !(inside && cfg.hideWheel);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const v = Math.hypot(vel[0], vel[1], vel[2]),
      look = input.look,
      sh = this.shake * 0.05 + (c ? clamp(v / 90, 0, 1) * 0.0022 : 0) * cfg.camShake,
      jx = Math.sin(U.uTime.value * 71) * sh,
      jy = Math.sin(U.uTime.value * 93 + 1) * sh;
    cam.near = inside ? 0.04 : 0.12;
    if (name === 'chase' || name === 'far') {
      const dist = (name === 'far' ? 7.4 : 5.3) * (s.dims.open ? 0.95 : 1),
        h = name === 'far' ? 2.25 : 1.55,
        vy = Math.atan2(vel[0], vel[2]),
        hy = Math.atan2(f.x, f.z),
        spd = clamp((v - 4) / 10, 0, 1) * (vel[0] * f.x + vel[2] * f.z > 0 ? 1 : 0);
      let dy = vy - hy;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const want = hy + clamp(dy, -0.9, 0.9) * 0.62 * spd;
      if (this.camReset || this.cy === undefined) {
        this.cy = want;
        this.ch = pos[1];
        this.cp = 0;
      }
      let e1 = want - this.cy;
      e1 = Math.atan2(Math.sin(e1), Math.cos(e1));
      this.cy += e1 * (1 - Math.exp(-dt * 7.5));
      this.ch += (pos[1] - this.ch) * (1 - Math.exp(-dt * 16));
      const pit = Math.asin(clamp(f.y, -0.5, 0.5)) * (up.y > 0.4 ? 1 : 0);
      this.cp += (pit - this.cp) * (1 - Math.exp(-dt * 5));
      const gz = c ? clamp(c.gLong, -3, 3) * 0.1 : 0;
      this.cz = (this.cz || 0) + (gz - (this.cz || 0)) * (1 - Math.exp(-dt * 4));
      const yaw = this.cy + (look ? Math.PI : 0) - (input.lx && Math.abs(input.lx) > 0.15 ? input.lx * 2.4 : 0),
        D = dist + this.cz + v * 0.006,
        sx = Math.sin(yaw),
        cz = Math.cos(yaw);
      d.set(pos[0] - sx * D, this.ch - s.h + h - Math.sin(this.cp) * D * 0.75, pos[2] - cz * D);
      const L = this.vl || (this.vl = { i: 0, d: 0, lat: 0, s: 0 });
      this.track.locate(d.x, d.z, loc.i, L);
      const W = L.lat > 0 ? this.track.wallL[L.i] : this.track.wallR[L.i];
      if (Math.abs(L.lat) > W - 0.4) {
        const k = Math.abs(L.lat) - W + 0.4,
          sg = Math.sign(L.lat);
        d.x -= this.track.tz[L.i] * k * sg;
        d.z += this.track.tx[L.i] * k * sg;
      }
      const g = groundHeight(this.track, L.i, L.d, clamp(L.lat, -W, W)) + 0.55;
      if (d.y < g) d.y = g;
      cam.position.copy(d);
      cam.position.x += jx;
      cam.position.y += jy;
      cam.up.set(0, 1, 0);
      cam.lookAt(e.set(pos[0] + sx * 2.2, this.ch - s.h + 0.95, pos[2] + cz * 2.2));
      cam.fov = (this.cam.aspect < 1.2 ? 66 : 52) + v * 0.12 + (cfg.fovAdd || 0);
    } else if (name === 'tv') {
      const L = this.track.length;
      let best = null,
        bd = 1e9;
      for (const k of this.tv) {
        const w = (((k.s - loc.s) % L) + L) % L,
          dd = w < 45 ? w + 20 : w > L - 60 ? (L - w) * 1.4 : w;
        if (dd < bd) {
          bd = dd;
          best = k;
        }
      }
      if (this.track.def.street && best && Math.abs(((((best.s - loc.s + L / 2) % L) + L) % L) - L / 2) > 90) best = this.tvc || best;
      if (best !== this.tvc) {
        const now = this.tvc && this.tvc.p.distanceTo(d.set(...pos));
        if (!this.tvc || now > (this.track.def.street ? 34 : 72) || this.camReset) {
          this.tvc = best;
          this.tvF = null;
        }
      }
      cam.position.copy(this.tvc.p);
      const ds = cam.position.distanceTo(d.set(...pos));
      this.tvA = this.tvF === null ? d.clone() : this.tvA.lerp(d, 1 - Math.exp(-dt * 11));
      cam.up.set(0, 1, 0);
      cam.lookAt(this.tvA);
      const F = clamp(2 * Math.atan(5.2 / ds) * 57.3, 5.5, 58);
      this.tvF = this.tvF === null ? F : this.tvF + (F - this.tvF) * (1 - Math.exp(-dt * 3));
      cam.fov = this.tvF;
    } else {
      // fixed to the car; the head moves a little with load
      const E = m.eye,
        g = c || { gLat: 0, gLong: 0, gVert: 1 },
        hd = this.hd || (this.hd = [0, 0, 0]),
        hk = (inside ? 1 : 0.15) * cfg.camShake,
        w = 1 - Math.exp(-dt * 9);
      hd[0] += (clamp(-g.gLat, -4, 4) * 0.01 * hk - hd[0]) * w;
      hd[1] += (clamp(1 - g.gVert, -2, 2) * 0.007 * hk - hd[1]) * w;
      hd[2] += (clamp(-g.gLong, -5, 5) * 0.012 * hk - hd[2]) * w;
      const P = inside
        ? [E[0] + hd[0], E[1] + hd[1] + (cfg.seatY || 0) * 0.01, E[2] + hd[2] + (cfg.seatZ || 0) * 0.01]
        : name === 'bonnet'
          ? s.dims.open
            ? [0, 0.98, -0.62]
            : [0, s.id === 'gt' ? 1.1 : 1.16, 0.46]
          : name === 'nose'
            ? [0, s.dims.open ? 0.42 : 0.52, s.dims.front + 0.08]
            : s.dims.open
              ? [0.0, 1.16, -0.72]
              : [0, s.dims.high + 0.34, -0.55];
      d.set(...P)
        .applyQuaternion(m.root.quaternion)
        .add(m.root.position);
      cam.position.copy(d);
      cam.position.x += jx * 0.4;
      cam.position.y += jy * 0.4;
      const yaw =
          (look ? Math.PI : 0) +
          (input.lx ? -input.lx * 1.4 * (Math.abs(input.lx) > 0.15 ? 1 : 0) : 0) +
          (inside && cfg.lookApex ? clamp(c ? c.delta * 0.55 : 0, -0.16, 0.16) : 0),
        hz = cfg.horizon ?? 0.35,
        dir = e.set(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(this.q1);
      const uy = up
        .clone()
        .lerp(this.v[5].set(0, 1, 0), hz * (up.y > 0.7 ? 1 : 0))
        .normalize();
      dir.y = dir.y * (1 - hz * 0.4) - (inside ? 0.045 : name === 'tcam' ? 0.085 : 0.03);
      cam.up.copy(uy);
      cam.lookAt(dir.add(cam.position));
      cam.fov = inside ? cfg.fov : name === 'tcam' ? 58 : 60;
    }
    if (inside && c) {
      m.steer.rotation.z = -clamp(c.delta * s.steer.ratio * (input.mode === 'wheel' ? 1 : 0.62), -8, 8) * -1;
      if (m.lever) {
        const g = c.gearTarget;
        const gx = g <= 0 ? 0 : (Math.floor((g - 1) / 2) - 1) * -0.1,
          gy = g === 0 ? 0 : g % 2 ? 0.16 : -0.16;
        m.lever.rotation.z += (-gx * 2.2 - m.lever.rotation.z) * 0.2;
        m.lever.rotation.x += (gy * 1.6 - m.lever.rotation.x) * 0.2;
      }
    } else m.steer.rotation.z = 0;
    cam.updateProjectionMatrix();
    this.camReset = false;
  }
  nextCam() {
    this.camI = (this.camI + 1) % CAMS.length;
    this.camReset = true;
    this.tvc = null;
    this.cfg.cam = CAMS[this.camI][0];
    this.cfg.save?.();
    return CAMS[this.camI][1];
  }
  setCam(id) {
    const i = CAMS.findIndex((c) => c[0] === id);
    if (i >= 0) this.camI = i;
  }

  // ---- replay ------------------------------------------------------------------------
  startReplay(sec = 45) {
    const R = this.rec,
      n = Math.min(R.n, R.max);
    if (n < 30) return false;
    const first = R.n - n,
      t1 = R.t,
      t0 = Math.max(R.a[(first % R.max) * FR], t1 - sec);
    let k = first;
    while (R.a[(k % R.max) * FR] < t0) k++;
    this.rp = { k, k0: k, t: t0, t0, t1, ev: R.ev.filter((e) => e.t >= t0), e: 0, speed: 1, ang: [0, 0, 0, 0] };
    this.state = 'replay';
    this.camSave = this.camI;
    this.camI = CAMS.findIndex((c) => c[0] === 'tv');
    this.camReset = true;
    this.tvc = null;
    this.resetReplay();
    return true;
  }
  resetReplay() {
    const m = this.model,
      prior = this.rec.ev.filter((e) => e.t < this.rp.t0);
    for (const k in m.parts) m.parts[k].visible = !prior.some((e) => e.type === 'detach' && e.part === k);
    m.wheels.forEach((w, i) => (w.visible = !prior.some((e) => e.type === 'detach' && e.wheel === i)));
    const dent = prior.filter((e) => e.type === 'dent').pop();
    deformCar({ spec: this.spec, hull: dent ? dent.hull : this.car.hull.map((h) => ({ o: h.o, p: h.o, zone: h.zone })) }, m);
    this.debris.clear();
    this.fx.clear();
  }
  stopReplay() {
    this.camI = this.camSave ?? 0;
    this.camReset = true;
    this.state = 'paused';
    this.debris.clear();
    const m = this.model,
      c = this.car;
    m.parts.frontWing.visible = !c.dmg.wingF;
    m.parts.rearWing.visible = !c.dmg.wingR;
    m.wheels.forEach((w, i) => (w.visible = !c.wheels[i].off));
    deformCar(c, m);
    const q = c.q;
    this.pose(m, c.pos[0], c.pos[1], c.pos[2], q[0], q[1], q[2], q[3], c.delta, c.wheels, this.spec);
    this.view(0.016, { look: 0 }, c.pos, q, c.vel, c.loc, c);
    this.after(0, this.v[4].set(0, 0, 0), m.root.position);
  }
  playReplay(dt) {
    const R = this.rec,
      P = this.rp,
      a = R.a;
    P.t += dt * P.speed;
    if (P.t > P.t1 - 0.05) {
      P.t = P.t0;
      P.k = P.k0;
      P.e = 0;
      this.resetReplay();
      this.camReset = true;
      this.tvc = null;
    }
    while (P.k < R.n - 2 && a[((P.k + 1) % R.max) * FR] < P.t) P.k++;
    const o = (P.k % R.max) * FR,
      p = ((P.k + 1) % R.max) * FR,
      u = clamp((P.t - a[o]) / Math.max(1e-4, a[p] - a[o]), 0, 1),
      L = (i) => a[o + i] + (a[p + i] - a[o + i]) * u;
    const pos = (this.rpos = [L(1), L(2), L(3)]),
      h = a[p] - a[o] || 1;
    let q = [L(4), L(5), L(6), L(7)];
    const n = Math.hypot(...q) || 1;
    q = q.map((x) => x / n);
    const vel = [(a[p + 1] - a[o + 1]) / h, (a[p + 2] - a[o + 2]) / h, (a[p + 3] - a[o + 3]) / h];
    this.rl ||= { i: -1, d: 0, lat: 0, s: 0 };
    this.track.locate(pos[0], pos[2], this.rl.i, this.rl);
    const D = this.rl.d;
    const W =
      P.W ||
      (P.W = [0, 1, 2, 3].map((i) => ({
        C: [0, 0, 0],
        lf: [1, 0, 0],
        fw: [0, 0, 1],
        wid: i < 2 ? this.spec.wheel.wF : this.spec.wheel.wR,
        front: i < 2,
      })));
    const m = this.model;
    for (let i = 0; i < 4; i++) {
      const w = W[i];
      w.d = L(14 + i);
      w.om = L(18 + i);
      P.ang[i] = (P.ang[i] + w.om * dt * P.speed) % 6.283;
      w.ang = P.ang[i];
      const sf = a[o + 26 + i];
      w.off = sf >= 100;
      w.surf = sf % 100;
      w.film = L(30 + i);
      const s0 = L(22 + i);
      w.rho = s0 > 0.4 ? 1 + s0 : s0;
      w.slideV = s0 * 3;
      w.Fz = 3500;
      w.Tb = 300;
      w.contact = true;
    }
    this.pose(m, pos[0], pos[1], pos[2], q[0], q[1], q[2], q[3], L(8), W, this.spec);
    m.root.updateMatrixWorld(true);
    for (let i = 0; i < 4; i++) {
      const w = W[i],
        x = m.wheels[i];
      x.getWorldPosition(this.v[0]);
      w.C[0] = this.v[0].x;
      w.C[1] = this.v[0].y - (i < 2 ? this.spec.wheel.rF : this.spec.wheel.rR) + 0.01;
      w.C[2] = this.v[0].z;
      this.v[1].set(1, 0, 0).applyQuaternion(m.root.quaternion);
      w.lf = [this.v[1].x, 0, this.v[1].z];
      this.v[1].set(0, 0, 1).applyQuaternion(m.root.quaternion);
      w.fw = [this.v[1].x, 0, this.v[1].z];
    }
    const fake = { input: { brake: L(10) }, pitLimiter: false, engHealth: 1, engHeat: 90 };
    this.effects(dt, W, vel, fake);
    while (P.e < P.ev.length && P.ev[P.e].t <= P.t) {
      const e = P.ev[P.e++];
      if (e.type === 'dent') deformCar({ spec: this.spec, hull: e.hull }, m);
      else if (e.type === 'detach') this.detach(e, e.v);
    }
    const S = { spec: this.spec, rpm: L(12), thrEff: L(9), limiterT: 0, engineOn: true, speed: Math.abs(L(13)), scrape: 0, wheels: W };
    this.sound.update(S, { active: true, inside: CAMS[this.camI][0] === 'cockpit', w: this.weather });
    this.dash(a[o + 11], L(13), L(12), null);
    this.view(dt, { look: 0, mode: 'pad' }, pos, q, vel, this.rl, null);
    this.after(dt, this.v[4].set(...vel), m.root.position);
    this.debris.update(dt);
    this.fx.update(dt, this.weather.windX * 0.5, this.weather.windZ * 0.5);
    if (this.ghostM) this.ghostM.root.visible = false;
  }
}
