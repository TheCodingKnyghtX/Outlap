// Track surface meshes and the wet-aware ground material.
import { THREE, U, clamp, mix, smooth, rnd, col } from './shared.js';
import { groundHeight } from '../sim/track.js';

const GLSL_COMMON = `
varying vec4 vTrk; varying vec3 vWp; varying float vBrk;
uniform float uWet,uLineWet,uFilm,uTime,uRain; uniform sampler2D uNoise; uniform vec3 uCam;
float gPool, gWet; vec3 gN;
float pud(float s,float l){ float v=sin(s*.061+1.7)*sin(s*.0173+l*.21)+.55*sin(s*.19+l*.83+.6)*sin(l*.47-s*.043); return clamp((v-.55)*2.2,0.,1.); }
float filmAt(){ float d=vTrk.z/1.7, w=exp(-d*d); return mix(uFilm,uLineWet,w)*(1.+1.9*pud(vTrk.x,vTrk.y)*clamp((uFilm-.12)*3.,0.,1.)); }
`;
const KIND = {
  asphalt: {
    rough: 0.93,
    code: `
    vec4 n1=texture2D(uNoise,vWp.xz*.42), n2=texture2D(uNoise,vWp.xz*.031), n3=texture2D(uNoise,vWp.zx*.0071+.3);
    float far=smoothstep(30.,140.,distance(uCam,vWp));
    vec3 c=vec3(.106,.105,.099)*(.80+.34*n2.g+.18*n3.b); c*=mix(.72+.42*n1.a+.16*n1.r,1.02,far*.8);
    float seam=smoothstep(.035,.0,abs(vTrk.y+.15+.05*sin(vTrk.x*.05))-.01); c*=1.-.16*seam*(1.-far);
    float patchy=step(.62,texture2D(uNoise,vec2(floor(vTrk.x/23.)*.137,floor(vTrk.y/3.6)*.31)).r); c*=1.-.10*patchy;
    float ld=vTrk.z; float grv=exp(-pow(abs(abs(ld)-.78)/.31,2.)), wide=exp(-pow(ld/2.3,2.));
    c*=1.-(.16+.26*vBrk)*grv*(.75+.5*n2.g)-(.10+.12*vBrk)*wide;
    float e=vTrk.w, aa=fwidth(e)+.004; float ln=smoothstep(.05-aa,.05+aa,e)*(1.-smoothstep(.20-aa,.20+aa,e)); c=mix(c,vec3(.72,.73,.70)*(.82+.2*n1.g),ln*(.93-.25*n1.a*(1.-far)));
    float R=mix(.93,.62,ln); R-=.12*grv; float bump=.5*(1.-far);`,
  },
  pit: {
    rough: 0.9,
    code: `
    vec4 n1=texture2D(uNoise,vWp.xz*.42), n2=texture2D(uNoise,vWp.xz*.031); float far=smoothstep(30.,140.,distance(uCam,vWp));
    vec3 c=vec3(.150,.146,.138)*(.82+.32*n2.g); c*=mix(.76+.36*n1.a+.14*n1.r,1.02,far*.8);
    float e=vTrk.w, aa=fwidth(e)+.004; float ln=smoothstep(.0-aa,.0+aa,e)*(1.-smoothstep(.14-aa,.14+aa,e)); c=mix(c,vec3(.74,.75,.72),ln*.9);
    float R=.9; float bump=.4*(1.-far);`,
  },
  runoff: {
    rough: 0.9,
    code: `
    vec4 n1=texture2D(uNoise,vWp.xz*.42), n2=texture2D(uNoise,vWp.xz*.031); float far=smoothstep(30.,140.,distance(uCam,vWp));
    vec3 c=vec3(.168,.162,.152)*(.80+.34*n2.g); c*=mix(.76+.36*n1.a+.14*n1.r,1.02,far*.8); float R=.9; float bump=.4*(1.-far);`,
  },
  kerb: {
    rough: 0.62,
    code: `
    vec4 n1=texture2D(uNoise,vWp.xz*.6); float far=smoothstep(30.,140.,distance(uCam,vWp));
    float ph=fract(vTrk.x/3.); float aa=fwidth(vTrk.x)/3.+.004; float st=smoothstep(.5-aa,.5+aa,ph)*(1.-smoothstep(1.-aa,1.,ph));
    vec3 c=mix(uKA,uKB,st); c*=.80+.26*n1.g; float dirt=smoothstep(.55,1.,n1.b)*.3+smoothstep(.7,.0,vTrk.w)*.34; c=mix(c,vec3(.05),clamp(dirt,0.,.6));
    float R=.62; float bump=.2;`,
  },
  grass: {
    rough: 1.0,
    code: `
    vec4 n1=texture2D(uNoise,vWp.xz*.33), n2=texture2D(uNoise,vWp.xz*.043+.2), n3=texture2D(uNoise,vWp.xz*.0062); float dist=distance(uCam,vWp), far=smoothstep(25.,170.,dist);
    vec3 A=uGA, B=uGB; vec3 c=mix(A,B,smoothstep(.25,.78,n3.b*.7+n2.g*.42)); c*=mix(.60+.62*n1.g+.22*(n1.r-.5),1.,far*.75); c*=.86+.3*n2.b;
    float mow=vTrk.w; if(mow>0.){ float stp=step(.5,fract(vTrk.y/5.2)); c*=mix(1.,mix(.90,1.12,stp),smoothstep(0.,2.,mow)*(1.-far*.4)); }
    float dry=smoothstep(.55,.82,n2.b*.6+n3.g*.5); c=mix(c,uGC,dry*.6);
    vec4 n4=texture2D(uNoise,vWp.xz*.0011+.37); float wd=smoothstep(.50,.56,n4.g*.62+n3.g*.4)*smoothstep(260.,520.,dist); c=mix(c,vec3(.028,.052,.022)*(.7+.7*n2.g),wd*.85); c=mix(c,uGC*.9,smoothstep(.55,.62,n4.b)*smoothstep(200.,500.,dist)*(1.-wd)*.55);
    float R=1.; float bump=1.2*(1.-far);`,
  },
  gravel: {
    rough: 1.0,
    code: `
    vec4 n1=texture2D(uNoise,vWp.xz*.8), n2=texture2D(uNoise,vWp.xz*.05); float far=smoothstep(18.,90.,distance(uCam,vWp));
    vec3 c=vec3(.42,.36,.275)*(.72+.4*n2.g); c*=mix(.62+.5*n1.a+.42*(n1.r-.3),1.02,far*.85); float rk=.5+.5*sin(vTrk.y*6.+n2.g*3.); c*=mix(.90+.16*rk,1.,far);
    float R=1.; float bump=1.6*(1.-far);`,
  },
  paved: {
    rough: 0.92,
    code: `
    vec4 n1=texture2D(uNoise,vWp.xz*.42), n2=texture2D(uNoise,vWp.xz*.031); float far=smoothstep(20.,100.,distance(uCam,vWp));
    vec3 c=vec3(.235,.228,.215)*(.78+.36*n2.g); vec2 g=abs(fract(vWp.xz*.62)-.5); float j=smoothstep(.478,.497,max(g.x,g.y)); c*=1.-.35*j*(1.-far); c*=.86+.22*n1.a*(1.-far);
    float R=.92; float bump=.3*(1.-far);`,
  },
};
export function groundMaterial(kind, opt = {}) {
  const K = KIND[kind],
    m = new THREE.MeshStandardMaterial({
      color: '#fff',
      roughness: K.rough,
      metalness: 0,
      polygonOffset: !!opt.offset,
      polygonOffsetFactor: opt.offset || 0,
      polygonOffsetUnits: opt.offset || 0,
    });
  const soft = kind === 'grass' || kind === 'gravel';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, {
      uKA: { value: col(opt.kerbA || '#c22a1d') },
      uKB: { value: col(opt.kerbB || '#e9e8e2') },
      uGA: { value: col(opt.gA || '#4f6b2c') },
      uGB: { value: col(opt.gB || '#6d8238') },
      uGC: { value: col(opt.gC || '#8d8450') },
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aTrk; attribute float aBrk; varying vec4 vTrk; varying vec3 vWp; varying float vBrk;',
      )
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTrk=aTrk; vBrk=aBrk; vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_COMMON + 'uniform vec3 uKA,uKB,uGA,uGB,uGC; float gR; float gB;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n{ ${K.code}
        float f=${soft ? 'uFilm*.7' : 'filmAt()'}; gWet=smoothstep(0.,.22,f); gPool=${soft ? '0.' : 'smoothstep(.42,1.5,f)'};
        c*=mix(1.,${soft ? '.66' : '.50'},gWet); gR=mix(R,${soft ? '.72' : '.20'},gWet); gR=mix(gR,.035,gPool); gB=bump*(1.-.93*gWet)*(1.-.8*gPool); diffuseColor.rgb=c; }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace(
        '#include <normal_fragment_maps>',
        `{ vec2 p=vWp.xz*${soft ? '.33' : '.42'}; float e=.0045; float h0=texture2D(uNoise,p).g+.35*texture2D(uNoise,p*2.1).r; float hx=texture2D(uNoise,p+vec2(e,0.)).g+.35*texture2D(uNoise,(p+vec2(e,0.))*2.1).r; float hz=texture2D(uNoise,p+vec2(0.,e)).g+.35*texture2D(uNoise,(p+vec2(0.,e))*2.1).r;
        vec3 q=vec3(h0-hx,0.,h0-hz)*gB*.75;
        if(gWet>.05){ vec2 r=vWp.xz*4.7; float t=uTime*1.6; q.xz+=(texture2D(uNoise,r+vec2(t*.13,t*.09)).ga-texture2D(uNoise,r-vec2(t*.11,-t*.07)).ga)*(.02+.075*uRain)*gWet*smoothstep(46.,4.,distance(uCam,vWp)); }
        normal=normalize(normal+(viewMatrix*vec4(q,0.)).xyz); }`,
      );
  };
  m.customProgramCacheKey = () => 'ground-' + kind;
  return m;
}

export class Strips {
  // collects quads per surface and per chunk
  constructor(n) {
    this.n = n;
    this.m = {};
  }
  get(type, ch) {
    const k = type + '|' + ch;
    return this.m[k] || (this.m[k] = { type, ch, p: [], n: [], t: [], b: [], i: [] });
  }
}
export function buildGround(track, group, mats, q, T, prof) {
  const t = track,
    N = t.N,
    step = q.step,
    chunks = Math.max(6, Math.round(t.length / 260)),
    S = new Strips(chunks),
    street = !!t.def.street;
  // braking intensity along the lap darkens the groove
  const v = prof.v,
    l = t.line,
    brk = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = Math.floor((i * t.ds) / l.step) % l.n,
      a = v[u],
      b = v[(u + 3) % l.n];
    brk[i] = clamp((a - b) * 0.32, 0, 1);
  }
  for (let p = 0; p < 2; p++) for (let i = 0; i < N; i++) brk[i] = Math.max(brk[i], brk[(i + N - 1) % N] * 0.965);
  const P = (i, lat, h = 0) => [t.x[i] + t.tz[i] * lat, groundHeight(t, i, 0, lat) + h, t.z[i] - t.tx[i] * lat];
  const nrm = (i, lat) => {
    const a = groundHeight(t, i, 0, lat + 0.15),
      b = groundHeight(t, i, 0, lat - 0.15),
      hl = (a - b) / 0.3,
      hs = t.slopeY[i],
      x = -(hs * t.tx[i] + hl * t.tz[i]),
      z = -(hs * t.tz[i] - hl * t.tx[i]),
      n = 1 / Math.hypot(x, 1, z);
    return [x * n, n, z * n];
  };
  const quad = (type, i, j, a0, a1, b0, b1, w4) => {
    // a at i, b at j; 0→1 across
    if (Math.abs(a1 - a0) < 0.004 && Math.abs(b1 - b0) < 0.004) return;
    const o = S.get(type, Math.min(chunks - 1, Math.floor((i / N) * chunks))),
      k = o.p.length / 3,
      s0 = i * t.ds,
      s1 = j < i ? t.length + j * t.ds : j * t.ds;
    for (const [ii, lat, s] of [
      [i, a0, s0],
      [i, a1, s0],
      [j, b0, s1],
      [j, b1, s1],
    ]) {
      o.p.push(...P(ii, lat));
      o.n.push(...nrm(ii, lat));
      o.t.push(s, lat, lat - t.lineLat[ii], w4(ii, lat));
      o.b.push(brk[ii]);
    }
    if (a1 > a0) o.i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    else o.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  };
  const strip = (type, i, j, a0, a1, b0, b1, n, w4) => {
    for (let q = 0; q < n; q++)
      quad(type, i, j, mix(a0, a1, q / n), mix(a0, a1, (q + 1) / n), mix(b0, b1, q / n), mix(b0, b1, (q + 1) / n), w4);
  };
  const edge = (i, lat) => (lat > 0 ? t.hwL[i] - lat : t.hwR[i] + lat);
  for (let i = 0; i < N; i += step) {
    const j = i + step >= N ? 0 : i + step;
    strip('asphalt', i, j, -t.hwR[i], 0, -t.hwR[j], 0, 4, edge);
    strip('asphalt', i, j, 0, t.hwL[i], 0, t.hwL[j], 4, edge);
    for (const sg of [1, -1]) {
      const HW = sg > 0 ? t.hwL : t.hwR,
        KW = sg > 0 ? t.kerbL : t.kerbR,
        WL = sg > 0 ? t.wallL : t.wallR,
        RO = sg > 0 ? t.roL : t.roR,
        GR = sg > 0 ? t.grL : t.grR,
        pc = t.pit.center,
        pit = pc[i] * sg > 0 || pc[j] * sg > 0;
      const put = (ty, a, b, c, d, n, w = () => 0) => strip(ty, i, j, sg * a, sg * b, sg * c, sg * d, n, w);
      const hi = HW[i],
        hj = HW[j],
        wi = WL[i],
        wj = WL[j],
        ki = KW[i],
        kj = KW[j];
      if (pit) {
        const lw = (ii, lat) => {
          const a = Math.abs(lat),
            c = Math.abs(pc[ii]) || HW[ii],
            h = t.pit.half[ii];
          return a < c ? a - (c - h) : c + h - a;
        };
        const ci = Math.abs(pc[i]) || hi,
          cj = Math.abs(pc[j]) || hj,
          e = (ii, c, h) => Math.max(h, c - t.pit.half[ii]);
        put('pit', hi, e(i, ci, hi), hj, e(j, cj, hj), 1, () => -1);
        put('pit', e(i, ci, hi), Math.max(hi, ci), e(j, cj, hj), Math.max(hj, cj), 2, lw);
        put('pit', Math.max(hi, ci), Math.min(wi, ci + t.pit.half[i]), Math.max(hj, cj), Math.min(wj, cj + t.pit.half[j]), 2, lw);
        put('pit', Math.min(wi, ci + t.pit.half[i]), wi, Math.min(wj, cj + t.pit.half[j]), wj, 2, () => -1);
      } else {
        if (ki > 0.1 || kj > 0.1) put('kerb', hi, hi + ki, hj, hj + kj, 4, (ii, lat) => Math.abs(lat) - HW[ii]);
        const a = hi + ki,
          b = hj + kj;
        if (street) {
          put('runoff', a, wi, b, wj, 1);
        } else {
          const ro = RO[i],
            g = GR[i];
          let a2 = a,
            b2 = b;
          if (ro > 0) {
            const e0 = Math.min(wi, a + ro),
              e1 = Math.min(wj, b + (RO[j] || ro));
            put('runoff', a, e0, b, e1, 2);
            a2 = e0;
            b2 = e1;
          }
          const f0 = Math.min(wi, a2 + 0.55),
            f1 = Math.min(wj, b2 + 0.55);
          if (ro <= 0) {
            put('grass', a2, f0, b2, f1, 2, () => 1);
            a2 = f0;
            b2 = f1;
          }
          if (g > 0) {
            const g0 = Math.min(wi, hi + g),
              g1 = Math.min(wj, hj + (GR[j] || g));
            if (g0 > a2) put('grass', a2, g0, b2, Math.max(b2, g1), 2, () => 1);
            put('gravel', Math.max(a2, g0), wi, Math.max(b2, g1), wj, 3);
          } else put('grass', a2, wi, b2, wj, 3, () => 1);
        }
      }
      // verge blends into the landscape
      const vw = 14,
        ty = pit ? 'pit' : street ? 'paved' : 'grass',
        o = S.get(ty, Math.min(chunks - 1, Math.floor((i / N) * chunks)));
      for (let q0 = 0; q0 < 3; q0++) {
        const k = o.p.length / 3,
          us = [q0 / 3, (q0 + 1) / 3];
        for (const [ii, w] of [
          [i, wi],
          [j, wj],
        ])
          for (const u of us) {
            const lim = t.vergeLim ? t.vergeLim(ii, sg) : vw,
              la = w + Math.min(vw, lim) * u,
              x = t.x[ii] + t.tz[ii] * sg * la,
              z = t.z[ii] - t.tx[ii] * sg * la,
              h0 = groundHeight(t, ii, 0, sg * w),
              y = mix(h0, T(x, z), smooth(0, 1, u)) - (u === 1 ? 0.02 : 0);
            o.p.push(x, y, z);
            o.n.push(0, 1, 0);
            o.t.push(ii * t.ds, sg * la, 9, pit ? -1 : 0);
            o.b.push(0);
          }
        if (sg > 0) o.i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
        else o.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  }
  for (const k in S.m) {
    const o = S.m[k],
      g = new THREE.BufferGeometry();
    if (!o.i.length) continue;
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3));
    g.setAttribute('aTrk', new THREE.Float32BufferAttribute(o.t, 4));
    g.setAttribute('aBrk', new THREE.Float32BufferAttribute(o.b, 1));
    g.setIndex(o.i);
    const m = new THREE.Mesh(g, mats[o.type]);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
}
