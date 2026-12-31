// The finish: the scene is drawn into a linear HDR picture, soft smoke is laid over it at half size, and one last pass
// does exposure, tone curve and grade. At quality level 0 there is no extra pass: the same curve sits in the materials.
import { THREE, U } from './shared.js';
import './light.js';

// One tone curve for the whole game. A filmic curve per channel, leaning towards one that keeps the hue, so brake lights stay
// red and paint looks like its colour chip. Shared by the last pass and, at level 0, by every material.
export const TONE_GLSL = `
uniform vec4 uGrade;
vec3 filmCurve(vec3 v){ return clamp((v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081),0.,1.); }
vec3 outlapTone(vec3 c){
  c=max(c,0.);
  float lum=dot(c,vec3(.2126,.7152,.0722)), bright=smoothstep(.06,.72,lum);
  c=mix(c,vec3(lum),uGrade.z);
  c*=1.+mix(vec3(-.52,.16,1.)*uGrade.x,vec3(.55,.08,-1.)*uGrade.y,bright);
  c*=1.7;
  float m=max(max(c.r,c.g),max(c.b,1e-4)), t=filmCurve(vec3(m)).r;
  vec3 a=filmCurve(c), b=mix(c/m*t,vec3(t),smoothstep(3.,30.,m)*.55);
  return mix(a,b,.62);
}`;
const C = THREE.ShaderChunk;
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  TONE_GLSL + '\nvec3 CustomToneMapping( vec3 color ) { return outlapTone( color * toneMappingExposure ); }',
);
// quality: MSAA samples, colour format, and the most pixels the scene target may have
const LEVEL = [
  { samples: 4, small: true, cap: 2.4e6 },
  { samples: 4, small: true, cap: 3.8e6 },
  { samples: 4, small: false, cap: 5.4e6 },
  { samples: 4, small: false, cap: 9e6 },
];
const canHdr = () => {
  try {
    const g = document.createElement('canvas').getContext('webgl2'),
      ok = !!g?.getExtension('EXT_color_buffer_float');
    g?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch (e) {
    return false;
  }
};
// The renderer every page uses. The canvas only gets its own anti-aliasing when it is drawn into directly.
export function makeRenderer(level, o = {}) {
  const hdr = level > 0 && canHdr(),
    r = new THREE.WebGLRenderer({ antialias: !hdr, powerPreference: 'high-performance', ...o });
  r.toneMapping = THREE.CustomToneMapping;
  r.toneMappingExposure = 1.02;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.userData = { hdr };
  return r;
}

const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });

export class Post {
  constructor(r, level) {
    this.r = r;
    this.hdr = !!r.userData?.hdr;
    this.level = level;
    this.w = this.h = this.fw = this.fh = 0;
    this.time = new GpuTime(r);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    this.tri = new THREE.Mesh(g);
    this.tri.frustumCulled = false;
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.clear = new THREE.Color();
    this.mats = {
      // depth in metres at half size, the nearest of the four pixels, so smoke never spills over a car's edge
      depth: pass(
        { tD: { value: null }, uNF: { value: new THREE.Vector2() } },
        `uniform sampler2D tD; uniform vec2 uNF; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*2, e=textureSize(tD,0)-1;
        float d=min(min(texelFetch(tD,min(p,e),0).r,texelFetch(tD,min(p+ivec2(1,0),e),0).r),min(texelFetch(tD,min(p+ivec2(0,1),e),0).r,texelFetch(tD,min(p+1,e),0).r));
        gl_FragColor=vec4(d>=1.?1e5:uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x))); }`,
      ),
      // Isolate bright colours before blurring. Judge red lights by their red channel, not by luminance.
      bright: pass(
        { tC: { value: null } },
        `varying vec2 v; uniform sampler2D tC; void main(){
          vec3 c=texture2D(tC,v).rgb;
          float m=max(c.r,max(c.g,c.b));
          gl_FragColor=vec4(c*smoothstep(1.6,3.2,m)*min(1.,10./max(m,.001)),1.);
        }`,
      ),
      // A centre-weighted tent at each scale spreads small lamps smoothly without a full-size blur.
      blur: pass(
        { tC: { value: null } },
        `varying vec2 v; uniform sampler2D tC; void main(){
          vec2 a=1.45/vec2(textureSize(tC,0)), b=vec2(a.x,-a.y);
          vec3 c=texture2D(tC,v).rgb*2.;
          c+=texture2D(tC,v+a).rgb+texture2D(tC,v-a).rgb+texture2D(tC,v+b).rgb+texture2D(tC,v-b).rgb;
          gl_FragColor=vec4(c/6.,1.);
        }`,
      ),
      final: pass(
        {
          tC: { value: null },
          tD: { value: null },
          tZ: { value: null },
          tFx: { value: null },
          uNF: { value: new THREE.Vector2() },
          uPx: { value: new THREE.Vector2() },
          uSharp: { value: 0 },
          uFx: { value: 0 },
          uExposure: U.uExposure,
          uGrade: U.uGrade,
          tNear: { value: null },
          tMid: { value: null },
          tWide: { value: null },
          uBloom: { value: 0 },
        },
        `varying vec2 v; uniform sampler2D tC,tD,tZ,tFx; uniform vec2 uNF,uPx; uniform float uSharp,uFx,uExposure;
        uniform sampler2D tNear,tMid,tWide; uniform float uBloom;
        ${TONE_GLSL}
        vec3 coded(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
        void main(){
          vec3 c=texture2D(tC,v).rgb;
          if(uSharp>0.){ // the scene was drawn smaller than the canvas
            vec3 a=texture2D(tC,v+vec2(uPx.x,0.)).rgb,b=texture2D(tC,v-vec2(uPx.x,0.)).rgb,d=texture2D(tC,v+vec2(0.,uPx.y)).rgb,e=texture2D(tC,v-vec2(0.,uPx.y)).rgb;
            c=clamp(c+(c-(a+b+d+e)*.25)*uSharp,min(c,min(min(a,b),min(d,e))),max(c,max(max(a,b),max(d,e)))); }
          if(uFx>0.){ // four half-size neighbours, weighted by how well their depth fits this pixel
            float z=texture2D(tD,v).r; z=z>=1.?1e5:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));
            ivec2 s=textureSize(tFx,0); vec2 q=v*vec2(s)-.5,f=fract(q); ivec2 o=ivec2(floor(q)); vec4 sum=vec4(0.); float w=0.;
            for(int k=0;k<4;k++){ ivec2 n=ivec2(k&1,k>>1), p=clamp(o+n,ivec2(0),s-1); vec2 g=mix(1.-f,f,vec2(n));
              float dz=abs(texelFetch(tZ,p,0).r-z)/z, u=(g.x*g.y+.01)/(.03+dz); sum+=texelFetch(tFx,p,0)*u; w+=u; }
            sum/=w; c=c*(1.-sum.a)+sum.rgb; }
          if(uBloom>0.){
            float spread=smoothstep(.075,.17,uBloom);
            vec3 glow=texture2D(tNear,v).rgb*mix(.65,.35,spread)+texture2D(tMid,v).rgb*.28+texture2D(tWide,v).rgb*mix(.07,.37,spread);
            c+=glow*uBloom;
          }
          vec2 edge=v-.5;
          c=coded(outlapTone(c*uExposure*(1.-.32*pow(dot(edge,edge),2.))));
          float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          gl_FragColor=vec4(c+(n-.5)/255.,1.); }`,
      ),
    };
    U.uHdr.value = this.hdr ? 1 : 0;
  }
  set(level) {
    if (level === this.level) return;
    this.level = level;
    if (this.sz) this.size(...this.sz);
  }
  // w and h in CSS pixels. scale is the game's way of holding 60 fps: here only the scene shrinks, the canvas stays sharp.
  size(w, h, pr, scale = 1) {
    this.sz = [w, h, pr, scale];
    const r = this.r;
    if (!this.hdr) {
      r.setPixelRatio(pr * scale);
      r.setSize(w, h, false);
      return;
    }
    r.setPixelRatio(pr);
    r.setSize(w, h, false);
    const L = LEVEL[this.level],
      W = r.domElement.width,
      H = r.domElement.height,
      s = Math.min(1, Math.sqrt(L.cap / (W * H))) * (scale > 0.96 ? 1 : scale > 0.8 ? 0.85 : scale > 0.65 ? 0.7 : 0.55),
      a = Math.max(2, Math.round(W * s)),
      b = Math.max(2, Math.round(H * s)),
      k = [a, b, L.samples, L.small, this.level > 0].join();
    this.sharp = s < 0.97 ? 0.35 : 0;
    if (k === this.key) return;
    this.key = k;
    this.free();
    this.w = a;
    this.h = b;
    this.fw = (a + 1) >> 1;
    this.fh = (b + 1) >> 1;
    // level 1 uses the packed 4 byte format, the others half floats
    const f = L.small ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType };
    this.scene = new THREE.WebGLRenderTarget(a, b, {
      ...f,
      samples: L.samples,
      depthTexture: new THREE.DepthTexture(a, b),
      storeMultisampledColorBuffer: false,
      storeMultisampledDepthBuffer: false,
    });
    const half = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.z = new THREE.WebGLRenderTarget(this.fw, this.fh, { ...half, format: THREE.RedFormat, type: THREE.FloatType });
    this.soft = new THREE.WebGLRenderTarget(this.fw, this.fh, { ...half, type: THREE.HalfFloatType });
    const n = a * b,
      c = L.small ? 4 : 8;
    this.mb = (n * (L.samples * (c + 4) + c + 4) + this.fw * this.fh * 12) / 1048576;
    if (this.level > 0) {
      this.bloom = [2, 4, 8, 16].map((d) => {
        const w = Math.ceil(a / d),
          h = Math.ceil(b / d);
        this.mb += (w * h * c) / 1048576;
        return new THREE.WebGLRenderTarget(w, h, { ...f, depthBuffer: false });
      });
    }
    U.uDepth.value = this.z.texture;
    U.uFxRes.value.set(this.fw, this.fh);
  }
  full(m, to) {
    this.tri.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.tri, this.flat);
  }
  // fx is the particle system: fx.scene its soft puffs, fx.any whether there are any, fx.shade() its own shadow map
  render(scene, cam, fx) {
    const r = this.r,
      T = this.time,
      soft = fx?.scene && fx.any !== false;
    T.frame();
    if (soft) fx.shade?.(r);
    if (!this.hdr) {
      T.in('scene');
      r.render(scene, cam);
      T.out('scene');
      if (soft) {
        r.autoClear = r.info.autoReset = false;
        T.in('smoke');
        r.render(fx.scene, cam);
        T.out('smoke');
        r.autoClear = r.info.autoReset = true;
      }
      // tree edges leave holes in the canvas' alpha and the page would shine through as pale specks: close them
      const g = r.getContext();
      g.colorMask(false, false, false, true);
      g.clearColor(0, 0, 0, 1);
      g.clear(g.COLOR_BUFFER_BIT);
      g.colorMask(true, true, true, true);
      r.state.buffers.color.reset();
      T.done(this);
      return;
    }
    const M = this.mats;
    T.in('scene');
    r.setRenderTarget(this.scene);
    r.render(scene, cam);
    T.out('scene');
    r.info.autoReset = false; // the numbers people read are the whole frame's
    r.autoClear = false;
    if (soft) {
      T.in('smoke');
      M.depth.uniforms.tD.value = this.scene.depthTexture;
      M.depth.uniforms.uNF.value.set(cam.near, cam.far);
      this.full(M.depth, this.z);
      r.getClearColor(this.clear);
      const al = r.getClearAlpha();
      r.setClearColor(0, 0);
      r.setRenderTarget(this.soft);
      r.clear(true, false, false);
      U.uDepthOn.value = 1;
      r.render(fx.scene, cam);
      U.uDepthOn.value = 0;
      r.setClearColor(this.clear, al);
      T.out('smoke');
    }
    const u = M.final.uniforms;
    u.uBloom.value = this.bloom ? U.uGrade.value.w : 0;
    if (u.uBloom.value > 0) {
      T.in('bloom');
      let source = this.scene.texture;
      for (let i = 0; i < this.bloom.length; i++) {
        const m = i ? M.blur : M.bright;
        m.uniforms.tC.value = source;
        this.full(m, this.bloom[i]);
        source = this.bloom[i].texture;
      }
      T.out('bloom');
    }
    u.tNear.value = this.bloom?.[1].texture ?? null;
    u.tMid.value = this.bloom?.[2].texture ?? null;
    u.tWide.value = this.bloom?.[3].texture ?? null;
    u.tC.value = this.scene.texture;
    u.tD.value = this.scene.depthTexture;
    u.tZ.value = this.z.texture;
    u.tFx.value = this.soft.texture;
    u.uNF.value.set(cam.near, cam.far);
    u.uPx.value.set(1 / this.w, 1 / this.h);
    u.uFx.value = soft ? 1 : 0;
    u.uSharp.value = this.sharp;
    T.in('finish');
    this.full(M.final, null);
    T.out('finish');
    r.autoClear = true;
    r.info.autoReset = true;
    T.done(this);
  }
  free() {
    this.scene?.depthTexture?.dispose();
    this.scene?.dispose();
    this.z?.dispose();
    this.soft?.dispose();
    this.bloom?.forEach((t) => t.dispose());
    this.bloom = null;
    this.scene = this.z = this.soft = null;
  }
  // after a lost graphics context everything is uploaded again by three; only the timers must start over
  restore() {
    this.scene = this.z = this.soft = this.bloom = this.key = null;
    if (this.sz) this.size(...this.sz);
    this.time.reset();
  }
  dispose() {
    this.free();
    this.key = null;
    this.time.dispose();
    for (const k in this.mats) this.mats[k].dispose();
    this.tri.geometry.dispose();
  }
}

// GPU time per part of the frame, shown in a small box (F8 or the display settings). Only one timer may run at a time, so the parts
// take turns, a frame each. Chrome and Edge can time the card; elsewhere the box shows frame rate only.
class GpuTime {
  constructor(r) {
    this.r = r;
    this.reset();
  }
  reset() {
    this.gl = this.r.getContext();
    this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.ms = {};
    this.wait = [];
    this.names = [];
    this.turn = 0;
    this.now = null;
  }
  show(on) {
    this.on = on;
    if (on && !this.el) {
      this.el = document.createElement('div');
      this.el.style.cssText =
        'position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:60;background:#1a2428ee;color:#e9e7de;font:600 11px/1.5 Archivo,Arial;padding:8px 14px;border-radius:4px;white-space:pre;text-align:center;pointer-events:none;font-variant-numeric:tabular-nums';
      document.body.append(this.el);
    }
    if (this.el) this.el.hidden = !on;
  }
  toggle() {
    this.show(!this.on);
    return this.on;
  }
  frame() {
    if (!this.on) return;
    const t = performance.now();
    this.dt = (this.dt || 16) * 0.95 + Math.min(200, t - (this.t || t)) * 0.05;
    this.t = t;
    const { gl, ext, wait } = this;
    if (!ext) return;
    while (wait.length && gl.getQueryParameter(wait[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q, n } = wait.shift();
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        const v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        this.ms[n] = this.ms[n] === undefined ? v : this.ms[n] * 0.9 + v * 0.1;
      }
      gl.deleteQuery(q);
    }
    this.want = this.names.length ? this.names[this.turn++ % this.names.length] : null;
  }
  in(n) {
    if (!this.on || !this.ext) return;
    if (!this.names.includes(n)) this.names.push(n);
    if (this.want !== n || this.now || this.wait.length > 8) return;
    this.now = this.gl.createQuery();
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.now);
  }
  out(n) {
    if (!this.now || this.want !== n) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.wait.push({ q: this.now, n });
    this.now = null;
  }
  done(post) {
    if (!this.on || this.t - (this.last || 0) < 400) return;
    this.last = this.t;
    const i = this.r.info.render,
      c = this.r.domElement,
      parts = this.names.filter((n) => this.ms[n] !== undefined),
      sum = parts.reduce((a, n) => a + this.ms[n], 0);
    this.el.textContent =
      `${(1000 / this.dt).toFixed(0)} fps    ` +
      (parts.length
        ? `graphics card ${sum.toFixed(1)} ms (${parts.map((n) => n + ' ' + this.ms[n].toFixed(1)).join(', ')})`
        : 'graphics card time not available in this browser') +
      `\n${c.width} x ${c.height}${post.hdr ? `, drawn at ${post.w} x ${post.h}` : ''}, quality ${post.level}, ${i.calls} draws, ${(i.triangles / 1e6).toFixed(2)}M triangles${post.mb ? `, ${post.mb.toFixed(0)} MB of targets` : ''}`;
  }
  dispose() {
    this.el?.remove();
  }
}
