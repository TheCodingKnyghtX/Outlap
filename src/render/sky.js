import { THREE, U, clamp, mix, col } from './shared.js';
import { bakeMap, lampGrid } from './light.js';
import { TIMES } from '../sim/weather.js';
const D2R = Math.PI / 180;
const PAL = {
  midday: { zen: '#2f6fb8', hor: '#b9d3e4', sun: '#fff3df', gnd: '#7a786c', int: 3.7, amb: 1.35 },
  morning: { zen: '#4a7fb5', hor: '#e9d6bf', sun: '#ffdcae', gnd: '#75715f', int: 3.0, amb: 1.6 },
  evening: { zen: '#4f789f', hor: '#edc29a', sun: '#ffcb94', gnd: '#7a6f5a', int: 4.4, amb: 2.7 },
  night: { zen: '#050913', hor: '#18212f', sun: '#b9cdf5', gnd: '#2b2f33', int: 3.4, amb: 2.6 },
};
export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene;
    this.renderer = renderer;
    this.q = q;
    this.u = {
      uZen: { value: col('#2f6fb8') },
      uHor: { value: col('#b9d3e4') },
      uSunC: { value: col('#fff') },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uCloud: { value: 0.2 },
      uTime: U.uTime,
      uNight: U.uNight,
      uGray: { value: 0 },
      uFlash: { value: 0 },
      uGnd: { value: col('#445') },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: true,
      vertexShader:
        'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uZen,uHor,uSunC,uSun,uGnd; uniform float uCloud,uTime,uNight,uGray,uFlash;
      float h(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ s+=a*n(p); p=m*p; a*=.5; } return s; }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float sd=max(dot(d,uSun),0.);
        vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,y),.62));
        c+=uSunC*(pow(sd,7.)*.16+pow(sd,60.)*.35)*(1.-uCloud*.85)*(1.-uNight);
        c+=uHor*pow(1.-y,9.)*.12;
        c+=uSunC*smoothstep(.99955,.9998,sd)*22.*(1.-uCloud)*(1.-uNight);
        if(uNight>.5){ vec2 q=d.xz/(d.y+.35)*70.; float s=h(floor(q)); vec2 f=fract(q)-.5; c+=vec3(.8,.87,1.)*step(.985,s)*smoothstep(.16,.0,length(f))*(1.-uCloud)*smoothstep(.02,.25,d.y)*.8; }
        if(d.y>.012){ vec2 p=d.xz/(d.y+.09)*1.25+vec2(uTime*.0045,uTime*.002);
          float f=fbm(p),f2=fbm(p*2.3+7.); float cov=mix(.62,.18,uCloud); float a=smoothstep(cov,cov+.30,f*.82+f2*.24);
          float lit=clamp(fbm(p+uSun.xz*.16)*-1.4+1.35,0.,1.); vec3 hi=mix(uHor*1.05,uSunC*1.05,.55), lo=mix(uZen,uHor,.42)*.72;
          vec3 cl=mix(lo,hi,lit*(1.-uGray*.72)); cl=mix(cl,vec3(dot(cl,vec3(.33)))*(1.-uGray*.35),uGray*.8); cl+=uSunC*pow(sd,18.)*.5*(1.-a)*(1.-uNight);
          cl*=mix(1.,.16,uNight); c=mix(c,cl,a*smoothstep(.012,.16,d.y)*.96); }
        c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.94,.98,1.04),uGray*.62);
        c+=uFlash*vec3(.7,.8,1.);
        if(d.y<0.) c=mix(c,uGnd,smoothstep(0.,-.12,d.y));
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
    this.last = null;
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
    if (this.w) this.apply(this.w, true);
  }
  apply(w, force) {
    const T = TIMES[w.tod],
      P = PAL[w.tod],
      c = w.cloud,
      night = w.tod === 'night' ? 1 : 0;
    U.uNight.value = night;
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
    this.sun.intensity = P.int * lit * mix(1, night ? 0.35 : 0.07, g);
    // by night the eye reads blue-grey shade, not black
    if (night) this.hemi.color.set('#46608f');
    // shade is lit by the blue overhead, so it stays cool against a warm sun
    else this.hemi.color.copy(this.u.uZen.value).lerp(this.u.uHor.value, mix(0.38, 0.55, g));
    this.hemi.groundColor.set(night ? '#1c2433' : P.gnd);
    this.hemi.intensity = night ? 1.05 : P.amb * (1 + g * 0.7) * (1 + 0.45 * w.rain);
    this.amb = this.hemi.intensity;
    this.u.uGnd.value.set(P.gnd).multiplyScalar(0.6);
    this.fog.color.copy(this.u.uHor.value).multiplyScalar(night ? 1 : mix(0.97, 0.62, g));
    this.fog.density = 0.00042 + 0.0006 * g * g + 0.0046 * Math.pow(w.rain, 1.2) + (w.tod === 'morning' ? 0.0007 : 0);
    const key = [w.tod, Math.round(c * 9), Math.round(w.rain * 4)].join();
    if (key !== this.last || force) {
      this.last = key;
      if (this.rt) this.rt.dispose();
      this.rt = this.pm.fromScene(this.envScene, 0, 0.1, 10);
      this.scene.environment = this.rt.texture;
      this.scene.environmentIntensity = night ? 0.9 : 0.62;
    }
    this.night = night;
    this.w = w;
    this.share(P, g);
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
    if (this.w.rain > 0.72) {
      this.flashN -= dt;
      if (this.flashN < 0) {
        this.flashN = 9 + Math.random() * 22;
        this.flash = 1;
        this.onThunder?.(0.6 + Math.random() * 3);
      }
    }
    this.flash = Math.max(0, this.flash - dt * (Math.random() > 0.8 ? 0.5 : 5));
    this.u.uFlash.value = this.flash * this.flash * 0.7;
    if (this.flash > 0) this.hemi.intensity = this.amb * (1 + this.flash * 2);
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
    this.rt = this.map = null;
    if (this.world) this.bake(this.world, this.track);
    else if (this.w) this.apply(this.w, true);
  }
  dispose() {
    this.rt?.dispose();
    this.pm.dispose();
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
