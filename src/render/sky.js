import { THREE, U, clamp, mix, col } from './shared.js';
import './light.js';
import { TIMES } from '../sim/weather.js';
const D2R = Math.PI / 180;
const PAL = {
  midday: { zen: '#2f6fb8', hor: '#b9d3e4', sun: '#fff3df', gnd: '#7a786c', int: 3.7, amb: 1.0 },
  morning: { zen: '#4a7fb5', hor: '#e9d6bf', sun: '#ffdcae', gnd: '#75715f', int: 3.0, amb: 0.85 },
  evening: { zen: '#4f789f', hor: '#edc29a', sun: '#ffcb94', gnd: '#7a6f5a', int: 4.4, amb: 1.15 },
  night: { zen: '#050913', hor: '#18212f', sun: '#e4ecff', gnd: '#2b2f33', int: 3.4, amb: 2.6 },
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
    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = q.shadow > 0;
    const S = this.sun.shadow;
    if (q.shadow) {
      S.mapSize.set(q.shadow, q.shadow);
      S.camera.near = 1;
      S.camera.far = 260;
      S.bias = -0.0004;
      S.normalBias = 0.05;
      S.radius = 2.2;
    }
    const e = q.shadow > 1500 ? 46 : 34;
    Object.assign(S.camera, { left: -e, right: e, top: e, bottom: -e });
    this.ext = e;
    scene.add(this.sun, this.sun.target);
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
  apply(w, force) {
    const T = TIMES[w.tod],
      P = PAL[w.tod],
      c = w.cloud,
      night = w.tod === 'night' ? 1 : 0;
    U.uNight.value = night;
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
    this.sun.intensity = P.int * (night ? 1 : mix(1, 0.24, g));
    this.hemi.color.copy(this.u.uZen.value).lerp(this.u.uHor.value, 0.55);
    this.hemi.groundColor.set(P.gnd);
    this.hemi.intensity = P.amb * (night ? 1 : 1 + g * 0.25);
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
  }
  update(dt, focus) {
    // snap the shadow frustum to texels so that edges do not crawl
    const d = this.dir,
      s = this.sun,
      tx = (this.ext * 2) / (this.q.shadow || 1024);
    if (!d) return;
    const r = this._r || (this._r = new THREE.Vector3()),
      u = this._u || (this._u = new THREE.Vector3()),
      p = this._p || (this._p = new THREE.Vector3());
    r.set(0, 1, 0).cross(d).normalize();
    u.copy(d).cross(r);
    const a = Math.round(focus.dot(r) / tx) * tx,
      b = Math.round(focus.dot(u) / tx) * tx,
      e = focus.dot(d);
    p.copy(r).multiplyScalar(a).addScaledVector(u, b).addScaledVector(d, e);
    s.target.position.copy(p);
    s.position.copy(p).addScaledVector(d, 120);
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
    if (this.flash > 0) this.hemi.intensity = PAL[this.w.tod].amb * (1.25 + this.flash * 2);
  }  // after a lost graphics context: draw again what only lived on the card
  restore() {
    if (this.w) this.apply(this.w, true);
  }
  dispose() {
    this.rt?.dispose();
    this.pm.dispose();
    this.sun.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.scene.environment = null;
  }
}
