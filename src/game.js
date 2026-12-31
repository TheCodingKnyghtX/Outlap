// Ties the simulation to the picture: scene, cameras, effects, ghosts, replay.
import { THREE, U, clamp, smooth } from './render/shared.js';
import { Sky } from './render/sky.js';
import { Post, makeRenderer } from './render/post.js';
import { buildWorld } from './render/world.js';
import { buildCar, deformCar, LIVERIES } from './render/carmesh.js';
import { buildGhost } from './render/ghost.js';
import { Skids, Rain, Debris, LineRibbon } from './render/effects.js';
import { Particles, emitEffects, emitSparks, emitPop } from './render/particles.js';
import { PitCrew } from './render/crew.js';
import { drawDash } from './render/car/cockpit.js';
import { circuit, groundHeight, SURF } from './sim/track.js';
import { TRACKS } from './sim/trackdata.js';
import { CARS, COMPOUNDS } from './sim/cars.js';
import { Session } from './sim/session.js';
import { Weather } from './sim/weather.js';
import { LineDriver } from './sim/driver.js';
import { Car } from './sim/car.js';
import { packGhost, unpackGhost, sampleGhost, ghostTrace } from './sim/timing.js';
import { Recorder } from './replay.js';
import { REFS } from './refs.js';
import { liveryOf } from './render/car/liveries.js';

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
export class Game {
  constructor(canvas, cfg, sound, ffb) {
    this.cfg = cfg;
    this.sound = sound;
    this.ffb = ffb;
    this.mobile = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
    this.r = makeRenderer(this.q.level, { canvas });
    this.post = new Post(this.r, this.q.level);
    canvas.addEventListener('webglcontextrestored', () => {
      this.post.restore();
      this.sky?.restore();
    });
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.05, 5200);
    this.state = 'menu';
    this.acc = 0;
    this.drawPos = [0, 0, 0];
    this.scale = 1;
    this.fps = 60;
    this.camI = 0;
    this.events = [];
    this.v = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3());
    this.q1 = new THREE.Quaternion();
    this.menuT = 0;
    this.garage = { wide: 0, on: false, turn: null, hold: 0 }; // where the camera stands round the car
    this.shake = 0;
    this.h = 0.001;
    this.rec = new Recorder();
    this.shown = null; // the car on screen: the live one, or the replay's stand-in with the same fields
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
    this.post.set(this.q.level);
    this.post.size(w, h, Math.min(devicePixelRatio || 1, this.q.pr), this.scale);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  // ---- building ---------------------------------------------------------------
  load(sel) {
    const night = sel.tod === 'night',
      wk = [sel.track, night, this.q.level].join(),
      carK = [sel.car, this.q.level].join(),
      paintK = [sel.livery, sel.number, liveryOf(sel.livery).stamp?.(sel.car)].join();
    if (wk !== this.wk) {
      this.wk = wk;
      this.dropScene();
      const q = { ...this.q, night, msaa: true };
      this.track = circuit(TRACKS[sel.track]);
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
      this.crew = new PitCrew(this.world, this.track, LIVERIES.find((l) => l.id === sel.livery) || LIVERIES[0], {
        spec: CARS[sel.car],
        number: sel.number,
        level: this.q.level,
      });
    }
    if (carK !== this.carK) {
      this.carK = carK;
      this.world.dress?.(LIVERIES.find((l) => l.id === sel.livery) || LIVERIES[0], sel.number); // the board over your garage
      if (this.model) {
        this.scene.remove(this.model.root, this.model.blob);
        this.model.dispose();
      }
      this.spec = CARS[sel.car];
      this.model = buildCar(this.spec, { level: this.q.level, livery: sel.livery, number: sel.number });
      this.scene.add(this.model.root, this.model.blob);
      this.lights = null;
      this.crew.dress(liveryOf(sel.livery), this.spec, sel.number);
      this.paintK = paintK;
    }
    this.model.glow?.end();
    if (paintK !== this.paintK) this.dress(sel.livery, sel.number, paintK);
    this.sel = { ...sel };
    this.setLights(sel);
    this.weather = new Weather(sel.weather, sel.tod, 7);
    this.applyWeather(true);
  }
  // other paint or number on the same car
  dress(id, number, k = '') {
    this.paintK = k;
    const L = liveryOf(id);
    this.model.repaint(L, number);
    this.crew.dress?.(L, this.spec, number);
    this.world.dress?.(L, number); // keep the board over your garage in sync with paint/number changes
  }
  // show a design in the garage without choosing it; the next load puts the chosen one back
  tryPaint(id, reveal) {
    if (!this.model || this.state !== 'menu') return;
    const put = () => this.dress(id, this.cfg.number);
    if (reveal && this.model.glow && !matchMedia('(prefers-reduced-motion:reduce)').matches) this.model.glow.reveal(put);
    else put();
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
    this.crew.dispose();
    this.debris.dispose();
    this.dropLine();
    for (const effect of [this.rain, this.skids, this.fx]) {
      if (effect.dispose) effect.dispose();
      else {
        effect.mesh.geometry.dispose();
        effect.mesh.material.dispose();
      }
    }
    this.world.dispose();
    this.sky.dispose();
    this.scene = null;
    this.lights = null;
  }
  setLights(sel) {
    const want = this.spec.id !== 'formula' && (sel.tod === 'night' || sel.weather === 'heavy' || sel.weather === 'light');
    const M = this.model.M;
    M.head.emissiveIntensity = want ? 5 : 0.25;
    this.model.glow?.dark(sel.tod === 'night' ? 1 : sel.tod === 'evening' ? 0.45 : 0);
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
    const A = { ...aids, ...this.controls() };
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
    this.rec.reset(sel.compound);
    this.bestFrames = null;
    this.scaleProbe = null;
    this.scaleHold = 0;
    this.shown = this.car;
    this.wreckT = 0;
    this.ses.pit.order = { compound: sel.compound, fuel: 0, repair: true, tyres: true };
    this.setGhost();
    this.setLine();
    this.sound.init();
    this.sound.loadEngine(this.spec);
    this.ses.events.length = 0;
  }
  // the settings that act at once when they are changed in the pause menu
  controls() {
    const c = this.cfg,
      gear = c.gearbox;
    return {
      autoGear: gear === 'auto',
      autoReverse: gear === 'auto',
      hpattern: gear === 'h',
      manualClutch: gear === 'h' && !!c.wheel?.binds?.clutch,
      wheelRange: c.wheelRange,
      padCurve: c.padCurve,
    };
  }
  applyControls() {
    const A = this.aids,
      c = this.car;
    if (!A || !c) return;
    const was = A.autoGear;
    Object.assign(A, this.controls()); // the session and its controls share this object
    c.opt.hpattern = A.hpattern;
    c.opt.manualClutch = A.manualClutch;
    if (A.autoGear && !was && c.gearTarget === 0 && c.fwdSpeed > 3) {
      // handed over in neutral: take the gear that fits the speed, not first
      const s = this.spec,
        rpm = (g) => ((c.fwdSpeed / c.wheels[2].r0) * s.gears[g - 1] * c.finalD * 30) / Math.PI;
      let g = 1;
      while (g < s.gears.length && rpm(g) > s.engine.red * 0.9) g++;
      c.requestGear(g);
    }
  }
  dropLine() {
    if (this.ribbon) {
      this.scene.remove(this.ribbon.mesh);
      this.ribbon.mesh.geometry.dispose();
      this.ribbon.mesh.material.dispose();
      this.ribbon = null;
    }
  }
  setLine() {
    this.dropLine();
    if (!this.cfg.line) return;
    const c = new Car(this.spec, this.track, this.weather, { compound: this.sel.compound, setup: this.setup });
    const wet = this.weather.B > 0.05 ? 0.66 : 1;
    const d = new LineDriver(c, 0.88 * wet);
    this.ribbon = new LineRibbon(this.scene, this.track, d.v);
  }
  recKey(wet) {
    return [this.sel.track, this.sel.car, wet ? 'wet' : 'dry'].join('.');
  }
  setGhost() {
    const wet = (this.ghostWet = this.weather.B > 0.05),
      T = this.ses.timer,
      key = this.recKey(wet),
      mine = this.cfg.store.ghost(key),
      ref = !wet && REFS[this.sel.track + '.' + this.sel.car];
    const mode = this.cfg.ghost;
    let g = null,
      who = '';
    const sessionBest = T.best?.wet === wet && packGhost(T.best);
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
    T.ref = T.refSect = T.delta = null;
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
      this.ghostM = buildGhost(this.spec);
      this.ghostK = this.spec.id;
      this.scene.add(this.ghostM.root);
    }
    this.ghostM.root.visible = false;
  }
  resetModel() {
    const m = this.model;
    for (const k in m.parts) m.parts[k].visible = true;
    for (let i = 0; i < 4; i++) m.showWheel(i, true);
    deformCar(this.car, m);
    this.defAt = 0;
    m.setCompound(COMPOUNDS[this.car.compound]);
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
      w.userData.speed?.(s?.om ?? 0);
    }
  }
  // ---- frame --------------------------------------------------------------------
  frame(dtR, input) {
    const dt = Math.min(dtR, 0.05);
    this.fps += (1 / Math.max(dtR, 1e-3) - this.fps) * 0.05;
    U.uTime.value += this.state === 'paused' ? 0 : this.state === 'replay' ? dt * this.rp.speed : dt;
    this.dt = dt;
    if (!this.scene) return;
    if (this.cfg.adapt && this.state === 'drive') {
      this.adT = (this.adT || 0) + dt;
      if (this.adT > 2.5) {
        this.adT = 0;
        // A capped display stays at the same frame rate however few pixels we draw.
        const probe = this.scaleProbe;
        this.scaleProbe = null;
        if (probe && this.fps < probe.fps * 1.08) {
          this.scale = probe.scale;
          this.scaleHold = 12; // wait half a minute before testing again
          this.resize();
        } else if (this.fps < 46 && this.scale > 0.55 && !this.scaleHold) {
          this.scaleProbe = { fps: this.fps, scale: this.scale };
          this.scale = Math.max(0.55, this.scale - 0.12);
          this.resize();
        } else {
          if (this.scaleHold) this.scaleHold--;
          if (this.fps > 48 && this.scale < 1) {
            this.scale = Math.min(1, this.scale + 0.05);
            this.resize();
          }
        }
      }
    }
    if (this.state === 'drive') this.drive(dt, input);
    else if (this.state === 'replay') this.playReplay(dt);
    else if (this.state === 'menu') this.menu(dt);
    if (this.state === 'paused') {
      this.sky.update(0, this.v[0].copy(this.model.root.position));
    }
    this.post.render(this.scene, this.cam, this.fx);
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
    for (let i = 0; i < 4; i++) m.showWheel(i, true);
    for (const k in m.parts) m.parts[k].visible = true;
    // while paint is chosen the camera goes further round, so that nose and tail are both seen; a drag turns it by hand
    m.glow?.tick(dt);
    const g = this.garage;
    g.wide += ((g.on ? 1 : 0) - g.wide) * Math.min(1, dt * 1.5);
    g.hold -= dt;
    const swing = Math.sin(this.menuT * 0.12 + 0.6) * (0.8 + 0.4 * g.wide);
    if (g.turn === null || g.hold < 0) g.turn = g.turn === null ? swing : g.turn + (swing - g.turn) * Math.min(1, dt * 0.8);
    const a = yaw - p.side * (Math.PI * 0.5 - g.turn),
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
      c.scr = c.wCont && c.hitPt ? c.hitPt : spark ? floorMark(spark) : null;
      this.rec.tick(this.h, c, S, c.scr);
    }
    const el = performance.now() - t0;
    this.shown = c;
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
      if (input.mode !== 'wheel') v = 0; // someone drives by keys: a wheel that moves by itself would take over
      this.ffb.send(clamp(v * (k.strength ?? 0.45) * (k.invert ? -1 : 1), -1, 1) * this.ffRamp, dt);
    }
    this.weatherT = (this.weatherT || 0) + dt;
    if (this.weatherT > 0.25) {
      this.weatherT = 0;
      this.applyWeather(false);
    }
    for (const e of S.events.splice(0)) this.onEvent(e);
    if (spark && c.speed > 18) emitSparks(this, spark.x, spark.y + 0.02, spark.z, 3, 0.35);
    // draw the car
    const m = this.model,
      q = c.q;
    // Display the fractional step on high-refresh screens without moving the physics car.
    const pos = this.drawPos;
    for (let i = 0; i < 3; i++) pos[i] = c.pos[i] + c.vel[i] * Math.min(this.acc, this.h);
    this.pose(m, pos[0], pos[1], pos[2], q[0], q[1], q[2], q[3], c.delta, c.wheels, this.spec);
    emitEffects(this, dt, c.wheels, c.vel, c);
    if ((c.deformed || 0) > (this.defAt || 0) + 0.006 && (this.defT = (this.defT || 0) + dt) > 0.05) {
      this.defT = 0;
      this.defAt = c.deformed;
      deformCar(c, m);
      this.rec.event({ type: 'dent', hull: c.hull.map((h) => ({ o: h.o, p: h.p.slice(), zone: h.zone })) }, c.vel);
    }
    drawDash(this, c.gear, c.fwdSpeed, c.rpm, S.timer);
    // ghost
    const T = S.timer,
      G = this.ghostM;
    if (G) {
      const on = this.ghost && T.running && T.t < this.ghost.time && this.cfg.ghost !== 'off';
      if (on) {
        const o = sampleGhost(this.ghost, T.t, this.go || (this.go = {}));
        this.pose(G, o.x, o.y, o.z, o.qx, o.qy, o.qz, o.qw, o.steer, null, this.spec);
        const d = Math.hypot(o.x - c.pos[0], o.z - c.pos[2]);
        G.fade(0.42 * smooth(2.5, 9, d));
        this.ghostP = o;
      } else {
        G.root.visible = false;
        this.ghostP = null;
      }
    }
    if (this.ribbon) this.ribbon.mesh.visible = this.cfg.line;
    this.crew.g.visible = true;
    this.crew.update(dt, S.pit, c, m);
    this.view(dt, input, pos, q, c.vel, c.loc, c);
    this.after(dt, this.v[4].set(...c.vel), m.root.position);
    this.debris.update(dt);
    this.fx.update(dt, this.weather.windX * 0.5, this.weather.windZ * 0.5);
    const cam = CAMS[this.camI][0];
    const pt = S.pit;
    this.sound.update(c, {
      active: true,
      inside: cam === 'cockpit',
      w: this.weather,
      gun: this.pitGun(pt),
      rate: 1,
      crowd: Math.abs(c.loc.s > this.track.length / 2 ? c.loc.s - this.track.length : c.loc.s) < 260 ? 0.05 : 0,
    });
    // stuck or upside down: offer a way back
    if (c.R[4] < 0.35 || (c.wheels.filter((w) => w.off).length && c.speed < 1)) this.wreckT += dt;
    else this.wreckT = Math.max(0, this.wreckT - dt * 2);
    this.hap(input);
  }
  gears(input) {
    const I = this.input,
      c = this.car;
    if (!I) return;
    if (this.cfg.gearbox === 'h') {
      // the clutch is only his job with a real shifter and pedal in use, never on a pad or keys
      const b = this.cfg.wheel?.binds,
        wheel = input.mode === 'wheel';
      c.opt.manualClutch = !!(b?.clutch && b.gear1 && wheel);
      // a real shifter is read all the time, number keys only when pressed
      const h = I.hGear();
      if (h?.tap !== undefined) c.requestGear(h.tap);
      else if (h && wheel) c.shifter(h.hold);
    }
    if (this.cfg.gearbox !== 'auto') {
      if (I.hit('shiftUp')) c.paddle(1);
      if (I.hit('shiftDown')) c.paddle(-1);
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
  // what an event looks and sounds like, live and in replays. v is the car's velocity at that moment
  onEvent(e, v = this.car.vel, live = true) {
    const c = this.shown;
    if (live) this.rec.event(e, v);
    switch (e.type) {
      case 'shift':
        this.sound.shift(e);
        break;
      case 'grind':
        this.sound.grind?.(e);
        break;
      case 'impact': {
        this.sound.impact(e.g);
        this.shake = Math.min(1.4, this.shake + e.g * 0.05);
        const hard = e.g > 3;
        if (e.wall !== 1) emitSparks(this, e.x, e.y, e.z, Math.min(40, 4 + e.g * 1.5), 1);
        if (hard) {
          const cols = [this.model.M.solid, this.model.M.carbon, this.model.M.acc];
          for (let k = 0; k < Math.min(14, e.g * 0.5); k++)
            this.debris.chip(
              e.x,
              e.y + 0.1,
              e.z,
              v[0] * 0.5 + e.nx * 4 * Math.random() + (Math.random() - 0.5) * 6,
              1 + Math.random() * 5,
              v[2] * 0.5 + e.nz * 4 * Math.random() + (Math.random() - 0.5) * 6,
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
        break;
      }
      case 'detach':
        this.detach(e, v);
        break;
      case 'newTyres':
        this.refit(e);
        break;
      case 'repaired':
        this.refit(e);
        if (live) c.deformed = this.defAt = 0;
        break;
      case 'recover':
        this.refit(e);
        this.camReset = true;
        this.wreckT = 0;
        this.skids.last = [null, null, null, null];
        break;
      case 'puncture':
        this.sound.burst(0.12, 700, 0.6, 'lowpass');
        break;
      case 'lap':
        e.lap.vs = this.ses.timer.ref ? this.refTime : null; // what the driver raced, before a record replaces it
        if (e.lap.valid) this.finishLap(e.lap);
        if (this.ghostWet !== (this.weather.B > 0.05)) this.setGhost();
        // The record is packed now. Only the best lap may be needed as a session ghost.
        if (this.bestFrames && this.bestFrames !== this.ses.timer.best) this.bestFrames.frames = null;
        this.bestFrames = this.ses.timer.best;
        if (e.lap !== this.bestFrames) e.lap.frames = null;
        break;
      case 'sector':
        if (this.cfg.beeps) this.sound.tone(e.color === 'purple' ? 1320 : e.color === 'green' ? 990 : 620, 0.14, 0.07);
        break;
    }
    if (live) this.events.push(e);
  }
  finishLap(lap) {
    const key = this.recKey(lap.wet),
      old = this.cfg.store.ghost(key);
    if (!old || lap.time < old.time) {
      lap.record = true;
      this.cfg.store.saveGhost(key, { ...packGhost(lap), date: Date.now(), wet: lap.wet });
      this.setGhost();
    }
  }
  // parts that go back on
  refit(e) {
    const m = this.model;
    for (let i = 0; i < 4; i++) m.showWheel(i, true);
    if (e.compound) m.setCompound(COMPOUNDS[e.compound]);
    if (e.type === 'repaired') {
      for (const k in m.parts) m.parts[k].visible = true;
      deformCar({ spec: this.spec, hull: this.car.hull.map((h) => ({ o: h.o, p: h.o, zone: h.zone })) }, m);
    }
  }
  detach(e, vel) {
    const m = this.model,
      v = [vel[0] * 0.75 + (Math.random() - 0.5) * 4, 2.5 + Math.random() * 3, vel[2] * 0.75 + (Math.random() - 0.5) * 4];
    if (e.part === 'wheel') {
      const w = m.wheels[e.wheel],
        spin = w.userData.spin;
      if (!spin.visible) return;
      w.userData.speed?.(0);
      w.updateMatrixWorld(true);
      const o = spin.clone();
      o.applyMatrix4(w.matrixWorld);
      this.scene.add(o);
      this.debris.add(o, v, [6 + Math.random() * 14, Math.random() * 6 - 3, Math.random() * 8 - 4], 0.32);
      this.debris.list[this.debris.list.length - 1].wheel = true;
      m.showWheel(e.wheel, false); // hub, disc and caliper stay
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
      this.debris.add(o, v, [Math.random() * 12 - 6, Math.random() * 8 - 4, Math.random() * 12 - 6], 0.08, true);
      p.visible = false;
    }
  }
  // a bang from the exhaust: strength 0 to 1, pipe 0 or 1. Sound decides when it happens, the replay remembers it
  pop(s = 1, pipe = 0) {
    if (this.state !== 'drive') return;
    this.rec.event({ type: 'pop', s, pipe }, this.car.vel);
    emitPop(this, s, pipe);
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
    // Pose includes jack pitch and roll, which are absent from the simulation quaternion.
    this.q1.copy(m.root.quaternion);
    const f = a.set(0, 0, 1).applyQuaternion(this.q1),
      up = b.set(0, 1, 0).applyQuaternion(this.q1),
      inside = name === 'cockpit';
    m.driver.visible = !inside;
    m.ext.forEach((x) => (x.visible = !inside));
    m.interior.visible = true;
    m.steer.visible = !(inside && cfg.hideWheel);
    this.inside = inside;
    // a dash that can be read makes the big gear and speed panel unnecessary; the open car's sits on the wheel, which may be hidden
    this.dashSeen = inside && (m.steer.visible || !s.dims.open || !!m.dash?.fixed);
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
    const P = this.rec.play(sec, this.spec);
    if (!P) return false;
    this.rp = P;
    this.state = 'replay';
    this.camSave = this.camI;
    this.camI = CAMS.findIndex((c) => c[0] === 'tv');
    this.shown = P.car;
    this.resetReplay();
    return true;
  }
  resetReplay() {
    // the car as it was when the replay begins
    const m = this.model,
      s = this.rp.start;
    this.refit({ type: 'repaired', compound: s.compound });
    for (const k of s.lost) {
      if (typeof k === 'number') m.showWheel(k, false);
      else if (m.parts[k]) m.parts[k].visible = false; // not every car has every part
    }
    if (s.hull) deformCar({ spec: this.spec, hull: s.hull }, m);
    this.debris.clear();
    this.fx.clear();
    this.skids.last = [null, null, null, null];
    this.crew.reset?.();
    this.shake = 0;
    this.camReset = true;
    this.tvc = null;
  }
  stopReplay() {
    const m = this.model,
      c = (this.shown = this.car);
    this.camI = this.camSave ?? 0;
    this.camReset = true;
    this.state = 'paused';
    this.debris.clear();
    this.fx.clear();
    this.skids.last = [null, null, null, null];
    this.rl = c.loc; // the shadow under the car asks for the ground here again
    m.parts.frontWing.visible = !c.dmg.wingF;
    m.parts.rearWing.visible = !c.dmg.wingR;
    c.wheels.forEach((w, i) => m.showWheel(i, !w.off));
    m.setCompound(COMPOUNDS[c.compound]);
    deformCar(c, m);
    const q = c.q;
    this.pose(m, c.pos[0], c.pos[1], c.pos[2], q[0], q[1], q[2], q[3], c.delta, c.wheels, this.spec);
    this.crew.reset?.();
    this.crew.update(0, this.ses.pit, c, m);
    this.view(0.016, { look: 0 }, c.pos, q, c.vel, c.loc, c);
    this.after(0, this.v[4].set(0, 0, 0), m.root.position);
  }
  playReplay(dt) {
    const P = this.rp,
      c = P.car,
      q = c.q,
      m = this.model,
      ds = dt * P.speed; // everything in the world runs at the speed of the replay, only the camera does not
    if (!P.step(dt)) {
      P.rewind();
      this.resetReplay();
    }
    this.track.locate(c.pos[0], c.pos[2], c.loc.i, c.loc);
    this.rl = c.loc;
    this.pose(m, c.pos[0], c.pos[1], c.pos[2], q[0], q[1], q[2], q[3], c.delta, c.wheels, this.spec);
    m.root.updateMatrixWorld(true);
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i],
        v = m.wheels[i].getWorldPosition(this.v[0]);
      w.P[0] = w.C[0] = v.x;
      w.P[1] = v.y;
      w.C[1] = v.y - w.r0 + 0.01;
      w.P[2] = w.C[2] = v.z;
      w.lf[0] = c.R[0];
      w.lf[2] = c.R[6];
      w.fw[0] = c.R[2];
      w.fw[2] = c.R[8];
    }
    for (let e; (e = P.due());) {
      if (e.type === 'dent') deformCar({ spec: this.spec, hull: e.hull }, m);
      else if (e.type === 'pop') {
        this.sound.pop?.(e.s, e.pipe);
        emitPop(this, e.s, e.pipe, c.vel);
      } else this.onEvent(e, e.v, false);
    }
    emitEffects(this, ds, c.wheels, c.vel, c);
    if (c.scr?.wall === 9 && c.speed > 18) emitSparks(this, c.scr.x, c.scr.y + 0.02, c.scr.z, 3, 0.35);
    drawDash(this, c.gear, c.fwdSpeed, c.rpm, P.timer);
    this.crew.g.visible = true;
    this.crew.update(ds, P.pit, c, m);
    this.sound.update(c, {
      active: true,
      replay: true,
      rate: P.speed,
      inside: CAMS[this.camI][0] === 'cockpit',
      w: this.weather,
      gun: this.pitGun(P.pit),
    });
    this.view(dt, { look: 0, mode: this.input?.mode }, c.pos, q, c.vel, c.loc, c);
    this.after(ds, this.v[4].set(...c.vel), m.root.position);
    this.debris.update(ds);
    this.fx.update(ds, this.weather.windX * 0.5, this.weather.windZ * 0.5);
    if (this.ghostM) this.ghostM.root.visible = false;
  }
  pitGun(p) {
    const t = p.t - p.penalty;
    return p.state === 'service' && t > 0 && t < p.times.tyres && (p.t * 2.2) % 1 < 0.42;
  }
}
// where the floor touches the road, in the shape of a wall contact (9 is the ground, as in sim/car.js)
const mark = { x: 0, y: 0, z: 0, nx: 0, nz: 0, wall: 9 };
const floorMark = (p) => {
  mark.x = p.x;
  mark.y = p.y;
  mark.z = p.z;
  return mark;
};
