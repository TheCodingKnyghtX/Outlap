// Clouds with volume. Rays are marched through a noise volume into a picture of the whole sky (a dome map), a few rows a frame, so
// even many steps cost almost nothing. The screen shows two finished domes, one fading into the next, both slid along with the
// wind and with the car, so the clouds move smoothly and pass overhead. The same field, looked at from the sun, gives the shadows
// that drift over the land.
import { THREE, U, clamp, mix } from './shared.js';

const TILE = 13200; // metres after which the cloud field repeats
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
// level: dome width and height, marching steps, noise volume size
const SIZE = [
  [512, 192, 24, 32],
  [2048, 448, 56, 64],
  [3072, 640, 64, 96],
  [4096, 832, 72, 96],
];
const HASH = `vec3 h3(vec3 p){ uvec3 q=uvec3(ivec3(p)+64)*uvec3(1597334673u,3812015801u,2798796415u); q=(q.x^q.y^q.z)*uvec3(1597334673u,3812015801u,2798796415u); return vec3(q)*(1./4294967295.); }`;
const NOISE = `varying vec2 v; uniform float z; ${HASH}
float wor(vec3 p,float n){ p*=n; vec3 i=floor(p),f=fract(p); float d=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int k=-1;k<2;k++){ vec3 g=vec3(x,y,k), e=g+h3(mod(i+g,n))-f; d=min(d,dot(e,e)); } return 1.-min(1.,sqrt(d)); }
float gr(vec3 i,vec3 f,vec3 g,float n){ return dot(h3(mod(i+g,n)+7.)*2.-1.,f-g); }
float per(vec3 p,float n){ p*=n; vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(gr(i,f,vec3(0),n),gr(i,f,vec3(1,0,0),n),u.x),mix(gr(i,f,vec3(0,1,0),n),gr(i,f,vec3(1,1,0),n),u.x),u.y),mix(mix(gr(i,f,vec3(0,0,1),n),gr(i,f,vec3(1,0,1),n),u.x),mix(gr(i,f,vec3(0,1,1),n),gr(i,f,vec3(1),n),u.x),u.y),u.z); }`;
// r billows, g finer billows, b wisps
const VOLUME = `${NOISE} void main(){ vec3 p=vec3(v,z); float a=wor(p,4.), b=wor(p,8.), c=wor(p,16.), e=wor(p,30.);
  gl_FragColor=vec4(a*.6+b*.28+c*.12, b*.55+c*.3+e*.15, .5+.8*(per(p,5.)+.5*per(p,10.)+.25*per(p,20.)), 1.); }`;
// seen from above: r where clouds stand, g how high they grow, b thin high streaks
const PLAN = `${NOISE} void main(){ vec3 p=vec3(v,.5); vec2 w=vec2(per(vec3(v,.2),7.),per(vec3(v,.7),7.))*.035; vec3 q=vec3(fract(v+w),.31);
  float big=per(p,3.)+.5*per(p,6.), a=wor(q,10.), b=wor(vec3(q.xy,.77),23.); float r=.5+(a-.42)*.62+(b-.42)*.26+big*.55;
  vec2 s=vec2(v.x+.06*per(vec3(v,.1),4.),v.y); float ci=per(vec3(s.x*1.,s.y,.4),5.)+.6*per(vec3(s,.8),11.)+.5*per(vec3(s,.15),27.);
  gl_FragColor=vec4(r,.5+per(vec3(v,.9),9.)*.9,.5+ci*.7,1.); }`;
// the field itself. uShape: cover, base, thickness, edge hardness. uShape2: extinction per metre, raggedness, evenness of a closed deck
const FIELD = `precision highp sampler3D; uniform sampler3D uVol; uniform sampler2D uPlan; uniform vec4 uShape; uniform vec3 uShape2; const float TILE=${TILE.toFixed(1)};
float field(vec3 p,bool fine){ float h=(p.y-uShape.y)/uShape.z; if(h<-.2||h>1.) return 0.; vec3 w=textureLod(uPlan,p.xz/TILE,0.).rgb; float c=w.r-(1.-uShape.x);
  c=mix(clamp(c*2.6,-1.,1.),clamp(c*1.2,-1.,1.),uShape2.z); if(c<-.3) return 0.;
  vec3 a=textureLod(uVol,p/(TILE/4.),0.).rgb; float top=mix(mix(.35,.62,w.g),1.,smoothstep(.1,.9,c));
  // undersides sag and lift, most of all under a closed sky
  h+=(a.r-.6)*mix(.09,.42,uShape2.z)+(w.g-.5)*.2*uShape2.z; if(h<0.) return 0.; float k=h/top;
  float f=c-k*k*.95+(a.r-.52)*mix(.5,1.5,min(1.,h*3.))-.06; if(f<-.14) return 0.;
  // detail bites into a cloud and curls its rim, but never leaves crumbs floating beside it
  if(fine){ float body=smoothstep(-.07,.16,f); vec3 b=textureLod(uVol,p/(TILE/18.)+.37,0.).rgb; f+=((b.g-.55)*mix(.23,.48,min(1.,h*4.))+(b.b-.5)*(.12+.3*uShape2.y))*(.18+.82*body);
    f-=.1*(1.-textureLod(uVol,p/(TILE/60.),0.).g)*(1.-smoothstep(0.,.7,f)); h+=(b.g-.55)*.09; }
  return clamp(f*uShape.w,0.,1.)*smoothstep(0.,.05,h); }`;
const MARCH = `varying vec2 v; ${FIELD} uniform vec2 uOff; uniform vec3 uSun,uSunC,uTop,uLow,uHaze; uniform float uSteps,uJit,uStreak,uScud;
float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(k*sqrt(k)); }
void main(){ float az=(v.x-.5)*6.2831853, y=max(v.y*v.y,.002), r=sqrt(1.-y*y); vec3 d=vec3(sin(az)*r,y,cos(az)*r); float c=dot(d,uSun);
  float t0=(uShape.y-.18*uShape.z*uShape2.z)/y, t1=min((uShape.y+uShape.z)/y,t0+uShape.z*7.); float T=1.; vec3 L=vec3(0.); float far=0.,sum=0.;
  if(t0<42000.){
    float dt=(t1-t0)/uSteps, fine=dt*.25, t=t0+fine*uJit*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); bool on=false; int miss=0;
    float p1=mix(hg(c,.78),hg(c,-.2),.35), p2=mix(hg(c,.4),hg(c,-.1),.4), p3=1.;
    for(int i=0;i<180;i++){ if(t>t1||T<.012) break; vec3 p=d*t; p.xz+=uOff; float q=field(p,true);
      if(q>0.&&!on){ on=true; miss=0; t-=dt-fine; continue; }
      if(q>0.){ miss=0; float o=0., s=14.; vec3 e=p; for(int k=0;k<6;k++){ e+=uSun*s; o+=field(e,k<3)*s; s*=1.9; } o*=uShape2.x;
        float h=clamp((p.y-uShape.y)/uShape.z,0.,1.); vec3 S=uSunC*(exp(-o)*p1+.55*exp(-o*.3)*p2+.28*exp(-o*.08)*p3)*.62*mix(1.,1.-exp(-q*3.-h*6.),.5);
        S+=mix(uLow,uTop,smoothstep(0.,.75,h))*(1.12-mix(.72,.3,uShape2.z)*field(p+vec3(uSun.x*-40.,mix(-75.,60.,smoothstep(.1,.5,h)),uSun.z*-40.),true)); float a=exp(-q*uShape2.x*fine); vec3 g=S*T*(1.-a); L+=g; float w=T*(1.-a); far+=w*t; sum+=w; T*=a; }
      else if(on&&++miss>5) on=false;
      t+=on?fine:dt; }
    if(sum>0.){ far/=sum; float f=1.-exp(-pow(far/17000.,1.7)); L=mix(L,uHaze*(1.-T),f); T=mix(T,1.,f*f*.6); L*=mix(1.,.4+.6*(1.-f*f),f*f); } }
  // under a closed sky the light comes through in bands: bright where the deck is thin, dark where it hangs deep
  if(uShape2.z>0.){ vec2 q=(d.xz*(uShape.y/max(y,.03))+uOff); q=mat2(.8,.6,-.6,.8)*q; vec3 w=textureLod(uPlan,q*vec2(.55,1.5)/TILE,0.).rgb, m=textureLod(uVol,vec3(q*vec2(1.,2.1)/5200.,.4).xzy,0.).rgb;
    float k=smoothstep(.3,.74,w.g*.42+w.r*.3+m.r*.38); L*=mix(1.,mix(1.72,.44,k),uShape2.z*(.32+.68*uScud)*smoothstep(.02,.12,y)); }
  // torn dark shreds that drift below the rain clouds
  if(uScud>0.) for(int i=0;i<2;i++){ float H=uShape.y*(i==0?.72:.5); vec3 p=vec3(d.xz*(H/max(y,.03))+uOff*(i==0?1.:1.3),H).xzy; vec2 e=mat2(.8,.6,-.6,.8)*p.xz;
    vec3 a=textureLod(uVol,vec3(e.x/3050.,.21+float(i)*.4,e.y/1800.),0.).rgb, b=textureLod(uVol,vec3(e.x/1300.,.6,e.y/760.),0.).rgb; float g=a.r*.58+a.b*.42+(b.b-.5)*.43+(b.g-.5)*.22;
    float t=smoothstep(.5,.71,g)*uScud*smoothstep(.03,.14,y)*(i==0?.75:.6); L=mix(L,uLow*mix(.98,.37,smoothstep(.5,.85,g)),t); T*=1.-t; }
  // thin ice streaks, far above everything
  if(uStreak>0.){ vec2 q=(d.xz*(7000./max(y,.05))+uOff*.4); q=mat2(.8,.6,-.6,.8)*q; float m=textureLod(uPlan,q*vec2(1.,.28)/TILE,0.).b, n=textureLod(uPlan,q*vec2(3.7,.9)/TILE+.3,0.).b;
    float a=smoothstep(.62,1.15,m*.85+n*.34)*uStreak*smoothstep(.05,.3,y); L+=T*a*(uSunC*(.34+.1*hg(c,.7))+uTop*.5); T*=1.-a*.75; }
  gl_FragColor=vec4(L,T); }`;
const SHADE = `varying vec2 v; ${FIELD} uniform vec3 uSun; void main(){ float o=0.; vec3 s=uSun/max(uSun.y,.12), p=vec3(v.x,0.,v.y)*TILE+s*uShape.y; for(int i=0;i<20;i++){ o+=field(p+s*uShape.z*(float(i)+.5)/20.,false); } gl_FragColor=vec4(exp(-o*uShape2.x*uShape.z*.05*.5)); }`;

// For the sky shader: light of the clouds in rgb and what passes through them in a
export const DOME_GLSL = `
uniform sampler2D uDomeA,uDomeB,uDomeNoise; uniform vec3 uSlideA,uSlideB; uniform float uDomeMix,uDomeOn;
vec4 domeAt(sampler2D m,vec3 d,vec3 s){ vec3 e=normalize(vec3(d.xz+s.xy*d.y,d.y).xzy); return textureLod(m,vec2(atan(e.x,e.z)*.15915494+.5,sqrt(max(e.y,0.))),0.); }
vec4 clouds(vec3 d){ if(uDomeOn<=0.||d.y<=0.) return vec4(0.,0.,0.,1.);
  #ifdef SIMPLE_SKY
    if(uDomeMix>=1.) return domeAt(uDomeB,d,uSlideB);
  #else
  // the map is coarser than the screen: small billows of its own break up the edges
  vec2 q=(d.xz+uSlideB.xy*d.y)/(d.y+.12); vec3 n=vec3(texture2D(uDomeNoise,q*1.9).rg+texture2D(uDomeNoise,q*4.7).rg*.5-.75,0.)*.0016; d=normalize(d+n.xzy);
  #endif
  vec4 a=domeAt(uDomeA,d,uSlideA), b=domeAt(uDomeB,d,uSlideB); return mix(a,b,uDomeMix); }`;

export class Clouds {
  constructor(r, level, hdr) {
    this.r = r;
    this.level = level;
    // drawing in software (no graphics card): keep it small, it is only for tests and emergencies
    const x = r.getContext().getExtension('WEBGL_debug_renderer_info'),
      n = x ? String(r.getContext().getParameter(x.UNMASKED_RENDERER_WEBGL)) : '';
    this.soft = /swiftshader|llvmpipe|software/i.test(n) && !globalThis.fullSky;
    [this.w, this.h, this.steps, this.n] = this.soft && level ? [768, 176, 36, 32] : SIZE[level];
    this.type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.drift = new THREE.Vector2();
    this.eye = new THREE.Vector2();
    this.done = 0; // domes finished so far
    this.mix = 1;
    this.u = {
      uVol: { value: null },
      uPlan: { value: null },
      uShape: { value: new THREE.Vector4(0.3, 1200, 1200, 6) },
      uShape2: { value: new THREE.Vector3(0.05, 0, 0) },
      uOff: { value: new THREE.Vector2() },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uSunC: { value: new THREE.Color() },
      uTop: { value: new THREE.Color() },
      uLow: { value: new THREE.Color() },
      uHaze: { value: new THREE.Color() },
      uSteps: { value: this.steps },
      uJit: { value: 1 },
      uStreak: { value: 0 },
      uScud: { value: 0 },
    };
    // what the sky shader reads
    this.out = {
      uDomeA: { value: null },
      uDomeB: { value: null },
      uSlideA: { value: new THREE.Vector3() },
      uSlideB: { value: new THREE.Vector3() },
      uDomeMix: { value: 1 },
      uDomeOn: { value: 0 },
      uDomeNoise: { value: null },
    };
    const mat = (fragmentShader, uniforms = this.u) =>
      new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
    this.march = mat(MARCH);
    this.shade = mat(SHADE);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    this.tri = new THREE.Mesh(g, this.march);
    this.tri.frustumCulled = false;
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.make();
  }
  make() {
    const n = this.n,
      rep = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter },
      vol = (this.vol = new THREE.WebGL3DRenderTarget(n, n, n, { ...rep, depthBuffer: false })),
      z = { value: 0 },
      mk = (fragmentShader) =>
        new THREE.ShaderMaterial({ uniforms: { z }, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false }),
      a = mk(VOLUME),
      b = mk(PLAN);
    vol.texture.wrapR = THREE.RepeatWrapping;
    this.plan = new THREE.WebGLRenderTarget(256, 256, { ...rep, type: this.type, depthBuffer: false });
    this.shadow = this.level ? new THREE.WebGLRenderTarget(256, 256, { ...rep, format: THREE.RedFormat, depthBuffer: false }) : null;
    this.dome = [0, 1, 2].map(() => {
      const t = new THREE.WebGLRenderTarget(this.w, this.h, {
        ...rep,
        wrapT: THREE.ClampToEdgeWrapping,
        type: this.type,
        depthBuffer: false,
      });
      t.scissorTest = true;
      t.at = { drift: new THREE.Vector2(), eye: new THREE.Vector2(), base: 1000 };
      return t;
    });
    for (let k = 0; k < n; k++) {
      z.value = (k + 0.5) / n;
      this.draw(a, vol, k);
    }
    this.draw(b, this.plan);
    a.dispose();
    b.dispose();
    this.u.uVol.value = vol.texture;
    this.u.uPlan.value = this.plan.texture;
    this.out.uDomeNoise.value = U.uNoise.value || this.plan.texture;
    this.row = -1;
    this.first = true;
  }
  draw(m, to, layer) {
    const r = this.r,
      old = r.getRenderTarget(),
      c = r.autoClear,
      i = r.info.autoReset;
    r.autoClear = r.info.autoReset = false;
    this.tri.material = m;
    r.setRenderTarget(to, layer);
    r.render(this.tri, this.flat);
    r.setRenderTarget(old);
    r.autoClear = c;
    r.info.autoReset = i;
  }
  // o: cover 0..1, rain 0..1, sun direction and colours. now: finish a whole dome before returning.
  set(o, now) {
    this.out.uDomeNoise.value = U.uNoise.value || this.plan.texture;
    const u = this.u,
      k = o.cover,
      deck = clamp((k - 0.6) / 0.3, 0, 1),
      R = o.rain;
    u.uShape.value.set(
      mix(mix(0.28, 0.52, clamp(k / 0.6, 0, 1)), 1.05, deck) + R * 0.2,
      mix(1250, 900, deck) - 260 * R,
      mix(1150, 1000, deck) + 350 * R,
      mix(5.5, 3, deck),
    );
    u.uShape2.value.set(mix(0.05, 0.022, deck) + 0.01 * R, 0.25 * deck + 0.15 * R, deck);
    u.uSun.value.copy(o.sun);
    u.uSunC.value.copy(o.sunC);
    u.uTop.value.copy(o.top);
    u.uLow.value.copy(o.low);
    u.uHaze.value.copy(o.haze);
    u.uStreak.value = o.streak * (1 - deck);
    u.uScud.value = deck * clamp(R * 1.6, 0, 1);
    this.stale = true;
    if (now) this.whole();
  }
  shadowMap() {
    if (!this.shadow) return;
    this.draw(this.shade, this.shadow);
    U.uCloudMap.value = this.shadow.texture;
  }
  begin() {
    const t = this.dome[2];
    t.at.drift.copy(this.drift);
    t.at.eye.copy(this.eye);
    t.at.base = this.u.uShape.value.y + this.u.uShape.value.z * 0.2;
    this.u.uOff.value.copy(this.eye).sub(this.drift);
    this.row = 0;
    this.stale = false;
  }
  rows(n) {
    const t = this.dome[2],
      k = Math.min(n, this.h - this.row);
    t.scissor.set(0, this.row, this.w, k);
    this.draw(this.march, t);
    this.row += k;
    if (this.row < this.h) return false;
    this.row = -1;
    // the finished dome moves up; what was second is now shown first, so nothing jumps
    this.dome.push(this.dome.shift());
    this.mix = 0;
    this.done++;
    return true;
  }
  whole() {
    this.shadowMap();
    this.begin();
    while (!this.rows(32));
    this.mix = 1;
    this.slide();
  }
  slide() {
    const o = this.out;
    for (let i = 0; i < 2; i++) {
      const t = this.dome[i],
        k = 1 / t.at.base;
      (i ? o.uDomeB : o.uDomeA).value = t.texture;
      (i ? o.uSlideB : o.uSlideA).value.set(
        (this.eye.x - t.at.eye.x - this.drift.x + t.at.drift.x) * k,
        (this.eye.y - t.at.eye.y - this.drift.y + t.at.drift.y) * k,
        0,
      );
    }
    o.uDomeMix.value = this.mix;
    o.uDomeOn.value = 1;
    U.uCloudXf.value.set(1 / TILE, -this.drift.x / TILE, -this.drift.y / TILE, U.uCloudXf.value.w);
  }
  update(dt, wx, wz, eye) {
    this.drift.x += wx * dt;
    this.drift.y += wz * dt;
    if (eye) this.eye.set(eye.x, eye.z);
    const b = this.dome[1].at;
    const gone = Math.hypot(this.eye.x - b.eye.x - this.drift.x + b.drift.x, this.eye.y - b.eye.y - this.drift.y + b.drift.y);
    if (this.mix < 1) this.mix = Math.min(1, this.mix + dt / (this.level ? 0.7 : 1.5));
    if (this.row >= 0 && dt > 0) {
      if (this.mix >= 1 || this.row + 12 < this.h)
        this.rows(this.soft ? 6 : clamp(Math.ceil((this.h * dt) / (this.level ? 1.6 : 4)), 1, 12));
    } else if (this.row < 0 && this.mix >= 1 && (this.stale || gone > (this.level ? 45 : 160))) {
      if (this.stale) this.shadowMap();
      this.begin();
    }
    this.slide();
  }
  free() {
    this.vol?.dispose();
    this.plan?.dispose();
    this.shadow?.dispose();
    this.dome?.forEach((t) => t.dispose());
  }
  // after a lost graphics context
  restore() {
    this.make();
  }
  dispose() {
    this.free();
    this.march.dispose();
    this.shade.dispose();
    this.tri.geometry.dispose();
    U.uCloudMap.value = null;
    U.uCloudXf.value.w = 0;
  }
}
