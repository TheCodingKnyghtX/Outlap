import { THREE, U, clamp, mix, col } from './shared.js';
import { bakeMap, lampGrid } from './light.js';
import { Clouds, DOME_GLSL } from './clouds.js';
import { TIMES } from '../sim/weather.js';
const D2R = Math.PI / 180;
const PAL = {
  midday: { zen: '#2f6fb8', hor: '#b9d3e4', sun: '#fff3df', gnd: '#7a786c', int: 3.7, amb: 1.35, glow: 1.45 },
  morning: { zen: '#4a7fb5', hor: '#e9d6bf', sun: '#ffdcae', gnd: '#75715f', int: 3.0, amb: 1.6, glow: 1.5 },
  evening: { zen: '#4f789f', hor: '#edc29a', sun: '#ffcb94', gnd: '#7a6f5a', int: 4.4, amb: 2.7, glow: 1.6 },
  night: { zen: '#050913', hor: '#18212f', sun: '#b9cdf5', gnd: '#2b2f33', int: 3.4, amb: 2.6 },
};
export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene;
    this.renderer = renderer;
    this.q = q;
    this.clouds = new Clouds(renderer, q.level, renderer.userData?.hdr ?? true);
    this.u = {
      uZen: { value: col('#2f6fb8') },
      uHor: { value: col('#b9d3e4') },
      uSunC: { value: col('#fff') },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uCloud: { value: 0.2 },
      uNight: U.uNight,
      uGray: { value: 0 },
      uFlash: { value: 0 },
      uGnd: { value: col('#445') },
      uEnv: { value: 0 },
      uTime: U.uTime,
      uRain: U.uRain,
      ...this.clouds.out,
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      defines: q.level ? {} : { SIMPLE_SKY: 1 },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: true,
      vertexShader:
        'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uZen,uHor,uSunC,uSun,uGnd; uniform float uCloud,uNight,uGray,uFlash,uEnv,uTime,uRain;
      ${DOME_GLSL}
      float h(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.), sd=max(dot(d,uSun),0.), day=1.-uNight, open=1.-uCloud*.85;
        vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,y),.62));
        c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.94,.98,1.04),uGray*.62);
        c+=uSunC*(pow(sd,7.)*.13+pow(sd,60.)*.3+pow(sd,900.)*.6)*open*mix(.12,1.,day);
        if(uEnv<.5){
          if(uNight>.5){ // stars in cells of a cube, bright ones rare; the moon with a hint of its seas
            vec3 a=abs(d); vec2 q=a.y>max(a.x,a.z)?d.xz/a.y:a.x>a.z?d.zy/a.x+3.:d.xy/a.z+7.; q*=46.; vec2 i=floor(q), f=fract(q)-.5; float k=h(i); vec2 o=vec2(h(i+3.7),h(i+9.1))-.5; float r=length(f-o*.7);
            c+=mix(vec3(1.,.86,.72),vec3(.78,.88,1.),h(i+5.3))*step(.72,k)*(1.-smoothstep(.02,.085,r))*pow((k-.72)*3.5,4.)*1.6*smoothstep(.02,.3,d.y);
            float e=acos(min(sd,1.))/.0125; if(e<1.2){ vec2 g=(d-uSun*dot(d,uSun)).xz*60.; c=mix(c,vec3(1.9,2.,2.1)*(.72+.45*texture2D(uDomeNoise,g*.35+.2).b),(1.-smoothstep(.96,1.04,e))); }
          }
        }
        vec4 k=clouds(d); c=c*k.a+k.rgb;
        if(uEnv<.5) c+=uSunC*smoothstep(.99988,.99993,sd)*24.*k.a*k.a*k.a*day*(1.-uGray);
        if(uRain>.02 && d.y>0. && y<.3){ // showers in the distance: slanting curtains hung from the cloud base, a paler sky between them
          vec2 a=normalize(d.xz), q=a+vec2(a.y,-a.x)*(y*.38)+uTime*vec2(.0013,-.0009);
          float w=textureLod(uDomeNoise,q*.8+.11,0.).b*.58+textureLod(uDomeNoise,q*1.8,0.).b*.42, s=textureLod(uDomeNoise,q*3.7,0.).g;
          float veil=sqrt(uRain)*(1.-smoothstep(.075,.22,y+(w-.5)*.14))*smoothstep(0.,.035,y);
          float wall=smoothstep(.4,.61,w);
          c*=1.+veil*(mix(.25,-.36,wall)+(s-.5)*(.08+.31*wall)); }
        c+=uFlash*vec3(.7,.8,1.)*(.25+.75*(1.-k.a));
        // what shiny things mirror near the horizon: a dark line of land, not the bright haze
        if(uEnv>.5) c=mix(c,uGnd*.8,(1.-smoothstep(.0,.1,d.y))*.75);
        if(d.y<0.) c=mix(c,uGnd,1.-smoothstep(-.05,0.,d.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    scene.add(this.mesh);
    // One sun, three shadow maps. Low: one map round the car, as light as it gets. Above that: moving things near the car every
    // frame, a sharp window of the still world redrawn as you drive, and the whole circuit drawn once.
    this.three = q.level > 0;
    const size = this.three ? [null, [1024, 2048, 2048], [2048, 2048, 4096], [2048, 4096, 4096]][q.level] : [q.shadow];
    this.lights = size.map((n, i) => {
      const l = new THREE.DirectionalLight('#fff', i ? 0 : 3),
        S = l.shadow;
      l.castShadow = true;
      S.mapSize.set(n, n);
      Object.assign(S.camera, { near: 1, far: this.three ? [80, 500, 2600][i] : 260 });
      S.bias = this.three ? [-0.0003, -0.0002, -0.0002][i] : -0.0004;
      S.normalBias = this.three ? [0.015, 0.04, 0.15][i] : 0.05;
      S.radius = 2.2;
      if (i) {
        S.autoUpdate = false;
        S.camera.layers.set(2); // still things carry layer 2
      }
      scene.add(l, l.target);
      return l;
    });
    this.sun = this.lights[0];
    this.ext = this.three ? 14 : 34;
    this.frame(this.sun, this.ext, this.ext);
    if (this.three) this.frame(this.lights[1], 60, 60);
    this.still = [];
    // the still world only casts while its own maps are drawn
    scene.onBeforeRender = () => {
      if (this.redraw) for (const o of this.still) o.castShadow = true;
    };
    scene.onAfterRender = () => {
      if (!this.redraw) return;
      this.redraw = false;
      for (const o of this.still) o.castShadow = false;
      const f = this.lights[2]?.shadow;
      if (f?.map) {
        U.uFar.value = f.map.depthTexture;
        U.uFarMat.value.copy(f.matrix);
        U.uFarOn.value = 1;
      }
    };
    this.hemi = new THREE.HemisphereLight('#bcd4ea', '#59604c', 1);
    scene.add(this.hemi);
    this.fog = new THREE.FogExp2('#b9d3e4', 0.0009);
    scene.fog = this.fog;
    this.pm = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envSky = new THREE.Mesh(this.mesh.geometry, m);
    this.envSky.frustumCulled = false;
    this.envScene.add(this.envSky);
    this._t = new THREE.Color();
    this.flash = 0;
    this.flashN = 12;
  }
  frame(l, x, y) {
    Object.assign(l.shadow.camera, { left: -x, right: x, top: y, bottom: -y });
    l.shadow.camera.updateProjectionMatrix();
  }
  // light axes: right and up as the shadow cameras see them
  axes() {
    this._r ||= new THREE.Vector3();
    this._u ||= new THREE.Vector3();
    this._r.set(0, 1, 0).cross(this.dir).normalize();
    this._u.copy(this.dir).cross(this._r);
  }
  // Call once the circuit stands: draws what never changes. Everything under world.root counts as still unless it, or a parent,
  // has userData.live. Lamps come from world.lamps.
  bake(world, track) {
    this.world = world;
    this.track = track;
    if (!this.three) return;
    const hide = [],
      look = (o) => {
        if (o.userData.live) return;
        if (o.isMesh && (o.castShadow || this.still.includes(o))) {
          o.layers.enable(2);
          if (!this.still.includes(o)) this.still.push(o);
          o.castShadow = false;
          hide.push(o);
        }
        for (const c of o.children) look(c);
      };
    world.root.updateMatrixWorld(true);
    look(world.root);
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9,
      lo = 1e9;
    for (let i = 0; i < track.N; i += 4) {
      x0 = Math.min(x0, track.x[i]);
      x1 = Math.max(x1, track.x[i]);
      z0 = Math.min(z0, track.z[i]);
      z1 = Math.max(z1, track.z[i]);
      lo = Math.min(lo, track.y[i]);
    }
    this.box = [x0, x1, z0, z1, lo];
    const s = Math.max(x1 - x0, z1 - z0) + 120,
      n = this.q.level > 2 ? 1536 : 1024,
      clear = [];
    // see-through things (fences) are neither roof nor ground
    world.root.traverse((o) => {
      if (o.isMesh && o.visible && o.material.transparent) clear.push(o);
    });
    clear.forEach((o) => (o.visible = false));
    this.map?.dispose();
    const sq = [(x0 + x1 - s) / 2, (z0 + z1 - s) / 2, s];
    this.map = bakeMap(this.renderer, world.root, hide, sq, n);
    this.freeLamps?.();
    this.freeLamps = lampGrid(world.lamps || [], world.T, sq);
    clear.forEach((o) => (o.visible = true));
    this.farDone = false;
    this.at = null;
    if (this.night && track.def.street) this.skyKey = null; // now the town's glow is known
    if (this.w) this.apply(this.w, true);
  }
  apply(w, force) {
    const T = TIMES[w.tod],
      P = PAL[w.tod],
      c = w.cloud,
      night = w.tod === 'night' ? 1 : 0;
    U.uNight.value = night;
    U.uRain.value = w.rain;
    // another time of day: the sun stands elsewhere, so the still shadow maps are out of date
    if (this.w && this.night !== undefined && this.lastTod !== w.tod) {
      this.farDone = false;
      this.at = null;
    }
    this.lastTod = w.tod;
    const el = (night ? 58 : T.elev) * D2R,
      az = T.azim * D2R;
    this.dir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    this.u.uSun.value.copy(this.dir);
    const g = clamp((c - 0.45) / 0.5, 0, 1);
    // Expose the circuit, not the brightest light in view. A passing headlamp must never dim the road.
    const dawn = w.tod === 'morning',
      dusk = w.tod === 'evening';
    this.renderer.toneMappingExposure = U.uExposure.value = night ? 1.14 : (dusk ? 0.98 : 1.02) + 0.08 * g;
    U.uGrade.value.set(
      night ? 0.072 : (dusk ? 0.11 : dawn ? 0.075 : 0.02) + g * 0.025,
      (dusk ? 0.075 : dawn ? 0.044 : 0) * (1 - g),
      0.03 * g + 0.055 * w.rain,
      0.075 + 0.095 * night + 0.045 * w.rain,
    );
    this.u.uCloud.value = c;
    this.u.uGray.value = g * (1 - night * 0.5);
    const dark = 1 - 0.34 * g - 0.16 * w.rain;
    this.u.uZen.value
      .set(P.zen)
      .lerp(col(night ? '#0a0d13' : '#8593a0'), g * 0.8)
      .multiplyScalar(dark);
    this.u.uHor.value
      .set(P.hor)
      .lerp(col(night ? '#1a202b' : '#b4bcc2'), g * 0.85)
      .multiplyScalar(dark);
    this.u.uSunC.value.set(P.sun);
    this.sun.color.set(P.sun).lerp(col('#dfe6ec'), g * 0.8);
    // with lamps in the light map the moon only fills in
    const lit = night && this.map ? 0.4 : 1;
    // a closed sky has no sun to speak of: the light comes from all over, shadows and glints fade out
    this.sun.intensity = P.int * lit * mix(1, night ? 0.35 : 0.02, g);
    // by night the eye reads blue-grey shade, not black
    if (night) this.hemi.color.set('#46608f');
    // shade is lit by the blue overhead, so it stays cool against a warm sun
    else this.hemi.color.copy(this.u.uZen.value).lerp(this.u.uHor.value, mix(0.38, 0.55, g));
    this.hemi.groundColor.set(night ? '#1c2433' : P.gnd);
    this.hemi.intensity = night ? 1.05 : P.amb * (1 + g * 0.7) * (1 + 0.45 * w.rain);
    this.amb = this.hemi.intensity;
    this.u.uGnd.value.set(P.gnd).multiplyScalar(0.6);
    this.fog.color.copy(this.u.uHor.value);
    this.fog.density = 0.00042 + 0.0006 * g * g + 0.0046 * Math.pow(w.rain, 1.2) + (w.tod === 'morning' ? 0.0007 : 0);
    this.scene.environmentIntensity = night ? 0.9 : 0.62;
    this.night = night;
    this.w = w;
    this.paintClouds(P, g, force);
    this.share(P, g);
  }
  // clouds follow the weather in small steps, each one fading into the last
  paintClouds(P, g, force) {
    const w = this.w,
      n = this.night,
      z = this.u.uZen.value,
      h = this.u.uHor.value,
      key = [w.tod, Math.round(w.cloud * 25), Math.round(w.rain * 12)].join();
    if (key === this.skyKey) {
      if (force && !this.rt) this.mirror();
      return;
    }
    this.skyKey = key;
    const c = (this._c ||= { sunC: new THREE.Color(), top: new THREE.Color(), low: new THREE.Color(), haze: new THREE.Color() });
    c.cover = w.cloud;
    c.rain = w.rain;
    c.sun = this.dir;
    c.streak = 1;
    c.sunC.set(P.sun).multiplyScalar((n ? 0.13 : P.glow) * mix(1, 0.62, g) * (1 - 0.35 * w.rain));
    c.top
      .copy(z)
      .multiplyScalar(0.75)
      .lerp(h, 0.4)
      .multiplyScalar(n ? 1.2 : 1);
    c.low.copy(h).multiplyScalar(0.42).lerp(z, 0.25);
    // the harbour town lights its clouds from below
    if (n && this.track?.def.street) c.low.add(this._t.set('#ff9d4a').multiplyScalar(0.035));
    c.haze.copy(h);
    this.clouds.set(c, force);
    U.uCloudXf.value.w = this.three ? 0.82 * (1 - g) * (n ? 0.6 : 1) : 0;
    if (force) this.mirror();
    else this.mirrorDue = 0;
  }
  // the sky as shiny things see it
  mirror() {
    this.mirrorDue = 25;
    this.rt?.dispose();
    this.u.uEnv.value = 1;
    this.rt = this.pm.fromScene(this.envScene, 0, 0.1, 10);
    this.u.uEnv.value = 0;
    this.scene.environment = this.rt.texture;
  }
  // the same light for everybody else's shaders
  share(P, g) {
    const w = this.w,
      n = this.night,
      env = this.scene.environmentIntensity * Math.PI,
      z = this.u.uZen.value,
      h = this.u.uHor.value;
    U.uSunDir.value.copy(this.dir);
    U.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity);
    U.uSkyCol.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity);
    for (const k of ['r', 'g', 'b']) U.uSkyCol.value[k] += (z[k] * 0.6 + h[k] * 0.4) * env;
    U.uGndCol.value.copy(this.hemi.groundColor).multiplyScalar(this.hemi.intensity * 0.8 + env * 0.25);
    // sunlight thrown back by the ground: what lights a stand or a garage from the front
    U.uBounce.value
      .set(P.gnd)
      .multiply(this.sun.color)
      .multiplyScalar(this.sun.intensity * this.dir.y * (n ? 0.5 : 1) * 0.55 + env * 0.1);
    U.uFogCol.value.copy(this.fog.color);
    U.uFogDen.value = this.fog.density;
    U.uFogGlow.value.copy(this.u.uSunC.value).multiplyScalar(n ? 0 : 0.16 * (1 - w.cloud * 0.85));
    const low = this.box ? this.box[4] : 0;
    U.uMist.value.set(this.three ? { morning: 0.0016, evening: 0.0004 }[w.tod] || 0 : 0, low + 1.5, 0.14);
    U.uLampOn.value = n && this.map ? 1 : 0;
  }
  update(dt, focus, cam) {
    // snap the shadow frustum to texels so that edges do not crawl
    const d = this.dir,
      s = this.sun,
      tx = (this.ext * 2) / (this.q.shadow || 1024);
    if (!d) return;
    this.axes();
    const r = this._r,
      u = this._u,
      p = this._p || (this._p = new THREE.Vector3());
    const a = Math.round(focus.dot(r) / tx) * tx,
      b = Math.round(focus.dot(u) / tx) * tx,
      e = focus.dot(d);
    p.copy(r).multiplyScalar(a).addScaledVector(u, b).addScaledVector(d, e);
    s.target.position.copy(p);
    s.position.copy(p).addScaledVector(d, this.three ? 40 : 120);
    if (this.three) this.stillMaps(focus, cam);
    const w = this.w,
      done = this.clouds.done;
    this.clouds.update(dt, (w.windX || 0) * 2.2, (w.windZ || 0) * 2.2, cam ? cam.position : focus);
    this.mirrorDue -= dt;
    if (this.mirrorDue < 0 && this.clouds.done !== done) this.mirror();
    if (this.w.rain > 0.72) {
      this.flashN -= dt;
      if (this.flashN < 0) {
        this.flashN = 9 + Math.random() * 22;
        this.flash = 1;
        this.onThunder?.(0.6 + Math.random() * 3);
      }
    }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * (Math.random() > 0.8 ? 0.5 : 5));
    this.u.uFlash.value = this.flash * this.flash * 0.7;
    this.hemi.intensity = this.amb * (1 + this.flash * 2);
  }
  // the window sits ahead of the view and is redrawn after 20 m; the circuit only when the sun has moved
  stillMaps(focus, cam) {
    const d = this.dir,
      [, win, far] = this.lights,
      p = this._p,
      r = this._r,
      u = this._u;
    if (!this.still.length) return;
    p.copy(focus);
    if (cam) {
      const e = cam.matrixWorld.elements,
        l = 28 / (Math.hypot(e[8], e[10]) || 1);
      p.x -= e[8] * l;
      p.z -= e[10] * l;
    }
    if (!this.at || this.at.distanceToSquared(p) > 400) {
      this.at = (this.at || new THREE.Vector3()).copy(p);
      win.target.position.copy(p);
      win.position.copy(p).addScaledVector(d, 250);
      win.shadow.needsUpdate = this.redraw = true;
    }
    if (!this.farDone) {
      this.farDone = true;
      const [x0, x1, z0, z1, lo] = this.box,
        m = 130;
      let a0 = 1e9,
        a1 = -1e9,
        b0 = 1e9,
        b1 = -1e9;
      for (const x of [x0 - m, x1 + m])
        for (const z of [z0 - m, z1 + m])
          for (const y of [lo - 5, lo + 50]) {
            p.set(x, y, z);
            a0 = Math.min(a0, p.dot(r));
            a1 = Math.max(a1, p.dot(r));
            b0 = Math.min(b0, p.dot(u));
            b1 = Math.max(b1, p.dot(u));
          }
      p.set((x0 + x1) / 2, lo, (z0 + z1) / 2);
      const e = p.dot(d);
      far.target.position
        .copy(r)
        .multiplyScalar((a0 + a1) / 2)
        .addScaledVector(u, (b0 + b1) / 2)
        .addScaledVector(d, e);
      far.position.copy(far.target.position).addScaledVector(d, 1300);
      this.frame(far, (a1 - a0) / 2, (b1 - b0) / 2);
      far.shadow.needsUpdate = this.redraw = true;
    }
  }
  // after a lost graphics context: draw again what only lived on the card
  restore() {
    // these belonged to the old context: let go of them, freeing them now would be an error
    this.rt = this.map = this.skyKey = null;
    this.clouds.restore();
    if (this.world && this.three) this.bake(this.world, this.track);
    else if (this.w) this.apply(this.w, true);
  }
  dispose() {
    this.rt?.dispose();
    this.pm.dispose();
    this.clouds.dispose();
    this.map?.dispose();
    for (const l of this.lights) l.dispose();
    this.freeLamps?.();
    U.uMapOn.value = U.uLampOn.value = U.uFarOn.value = 0;
    U.uMap.value = U.uFar.value = null;
    this.scene.onBeforeRender = this.scene.onAfterRender = () => {};
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.scene.environment = null;
  }
}
