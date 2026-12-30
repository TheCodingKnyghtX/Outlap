// The one material inside the car, also worn by the driver. Colour comes from the vertices; `surf` carries
//   x roughness   y metalness   z surface kind + how much sky the spot sees (0 to 0.98)   w light it gives off:
//   0 to 1 lit at night only, below 0 a lamp: -1 is lamp 0, -2 lamp 1 and so on (see CabinU.uLamp)
// so a whole interior is a few merged meshes. Fine texture is worked out in the shader and fades before it can shimmer.
import { THREE, U } from '../shared.js';

export const KIND = { smooth: 0, grain: 1, suede: 2, carbon: 3, cloth: 4, brushed: 5, rubber: 6 };
export const LAMPS = 40;
// what one car's interior shares between its materials
export const cabinUniforms = () => ({
  uCarInv: { value: new THREE.Matrix4() }, // world to car
  uSunW: { value: new THREE.Vector3(0.3, 0.8, 0.4) },
  uWin: { value: Array.from({ length: 20 }, () => new THREE.Vector4()) }, // windows, see setWindows
  uLamp: { value: new Float32Array(LAMPS) },
  uBack: { value: 0 }, // instrument lighting, 0 by day
  uSpill: { value: new THREE.Vector4(0, 0, 0, 0) }, // where the screen is (car space) and how strongly it lights what is near
  uSpillC: { value: new THREE.Color('#bcd4e6') },
});
// windows: up to four openings, each four corners in car space, in order round the edge. Sun only gets in through them.
export function setWindows(u, list) {
  const V = u.uWin.value,
    c = new THREE.Vector3(),
    n = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    e = new THREE.Vector3();
  list.forEach((q, i) => {
    const p = q.map((k) => new THREE.Vector3(...k));
    c.set(0, 0, 0);
    p.forEach((k) => c.addScaledVector(k, 0.25));
    n.crossVectors(a.copy(p[2]).sub(p[0]), b.copy(p[3]).sub(p[1])).normalize();
    if (n.dot(a.copy(c).sub(b.set(0, 0.8, -0.3))) < 0) n.negate();
    V[i * 5].set(n.x, n.y, n.z, n.dot(c));
    for (let k = 0; k < 4; k++) {
      e.crossVectors(n, a.copy(p[(k + 1) % 4]).sub(p[k])).normalize();
      if (e.dot(b.copy(c).sub(p[k])) < 0) e.negate();
      V[i * 5 + 1 + k].set(e.x, e.y, e.z, -e.dot(p[k]));
    }
  });
}

const VERT = `attribute vec4 surf; varying vec4 vSurf; varying vec3 vCar, vObj, vObjN, vCarN; uniform mat4 uCarInv;
`,
  FRAG = `#ifdef CABIN
#define CABIN_FILL 1.9 // light that goes round and round inside; a driver's eyes also open up in there
#else
#define CABIN_FILL 1.
#endif
varying vec4 vSurf; varying vec3 vCar, vObj, vObjN, vCarN;
uniform mat4 uCarInv; uniform vec3 uSunW; uniform vec4 uWin[20]; uniform float uLamp[${LAMPS}]; uniform float uBack; uniform vec4 uSpill; uniform vec3 uSpillC;
#ifdef CABIN
float cabinSun(){ vec3 s=mat3(uCarInv)*uSunW; float v=0.;
  for(int i=0;i<4;i++){ vec4 P=uWin[i*5]; float d=dot(P.xyz,s); if(d<.02) continue; float t=(P.w-dot(P.xyz,vCar))/d; if(t<0.) continue;
    vec4 h=vec4(vCar+s*t,1.); float m=min(min(dot(uWin[i*5+1],h),dot(uWin[i*5+2],h)),min(dot(uWin[i*5+3],h),dot(uWin[i*5+4],h))), w=.003+.008*t; v=max(v,smoothstep(-w,w,m)); }
  return v*.86; }
#endif
float kh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float kn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(kh(i),kh(i+vec2(1,0)),f.x),mix(kh(i+vec2(0,1)),kh(i+vec2(1,1)),f.x),f.y); }
`,
  // height of the fine surface in x, colour factor in y; q is in metres
  DETAIL = `
#ifdef TRIM_DETAIL
{ float kind=floor(vSurf.z+.001); if(kind>.5){
  vec3 an=abs(vObjN); vec2 q=an.x>an.y&&an.x>an.z?vObj.zy:an.y>an.z?vObj.xz:vObj.xy; float px=max(length(dFdx(q)),length(dFdy(q)));
  float h=0., amp=0.; vec3 T=vec3(0.);
  if(kind<1.5){ float f=smoothstep(.0011,.0004,px); vec2 u=q*620.; h=(kn(u)*.6+kn(u*2.1)*.4)*.00022*f; diffuseColor.rgb*=1.+f*.10*(kn(u)-.5); }
  else if(kind<2.5){ float f=smoothstep(.0014,.0005,px); vec2 u=q*vec2(900.,1100.); float n=kn(u)*.5+kn(q*140.)*.5; diffuseColor.rgb*=mix(1.,.84+.32*n,f*.8+.2); h=kn(u)*.00012*f; }
  else if(kind<3.5){ float s=.0034, f=smoothstep(s*.5,s*.16,px); vec2 u=q/s; vec2 c=floor(u), g=fract(u)-.5; float w=mod(c.x+c.y*1.,4.)<2.?1.:0.; float a=w>.5?g.x:g.y; h=-a*a*s*.55*f; diffuseColor.rgb*=mix(1.,w>.5?1.32:.72,f*.85); roughnessFactor=mix(roughnessFactor,roughnessFactor*(w>.5?.8:1.15),f); }
  else if(kind<4.5){ float s=.0017, f=smoothstep(s*.55,s*.2,px); vec2 u=q/s; h=sin(u.x*6.283)*sin(u.y*6.283)*.00016*f; diffuseColor.rgb*=1.+f*.12*sin(u.x*6.283)*sin(u.y*6.283); }
  else if(kind<5.5){ float f=smoothstep(.0018,.0005,px); float n=kn(q*vec2(60.,2600.)); roughnessFactor*=1.+f*(n-.5)*.5; diffuseColor.rgb*=1.+f*.09*(n-.5); }
  else { float s=.0034, f=smoothstep(s*.5,s*.16,px); vec2 u=vec2(q.x+q.y,q.x-q.y)/s; vec2 g=abs(fract(u)-.5); h=smoothstep(.42,.25,max(g.x,g.y))*.0004*f; }
  if(h!=0.){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(det)*normal-g); }
}}
#endif
`,
  GLOW = `
if(vSurf.w<-.5){ totalEmissiveRadiance+=diffuseColor.rgb*max(0.,uLamp[int(-vSurf.w-.5)]-.08); diffuseColor.rgb=vec3(.002)+diffuseColor.rgb*.014; roughnessFactor=.68; } // a lamp that is off is dark glass
else totalEmissiveRadiance+=diffuseColor.rgb*(vSurf.w*uBack);
if(uSpill.w>0.){ vec3 l=uSpill.xyz-vCar; float d=dot(l,l); totalEmissiveRadiance+=diffuseColor.rgb*uSpillC*(uSpill.w*max(0.,dot(normalize(vCarN),l*inversesqrt(d))*.8+.2)/(d*60.+1.)); }
`;

// o.cabin: this car's cabinUniforms(). o.closed: sun comes only through the windows. o.gloss: lacquered, for the helmet. o.level: quality
export function trimMat(o = {}) {
  const { gloss, cabin = cabinUniforms(), closed, level = 2, ...rest } = o,
    m = gloss
      ? new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.06, ...rest })
      : new THREE.MeshStandardMaterial({ vertexColors: true, ...rest });
  m.defines = { ...m.defines };
  if (closed && level > 0) m.defines.CABIN = '';
  if (level > 1) m.defines.TRIM_DETAIL = '';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, cabin);
    s.vertexShader =
      VERT +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vSurf=surf; vObj=position; vObjN=normal; mat4 toCar=uCarInv*modelMatrix; vCar=(toCar*vec4(position,1.)).xyz; vCarN=mat3(toCar)*normal;`,
      );
    // sky's shared light code (light.js) declares cabinVis and skyVis; without it the same two factors are applied here
    const shared = THREE.ShaderChunk.normal_fragment_maps.includes('cabinVis') || THREE.ShaderChunk.lights_pars_begin.includes('cabinVis');
    let f = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
${DETAIL}
${shared ? '' : 'float cabinVis=1., skyVis=1.;'}
{ float ao=clamp(fract(vSurf.z+.001)*1.02,0.,1.); skyVis=CABIN_FILL*(.2+.8*ao); cabinVis=smoothstep(.0,.12,ao);
#ifdef CABIN
cabinVis*=cabinSun();
#endif
}`,
      )
      .replace('#include <emissivemap_fragment>', GLOW);
    if (!shared)
      f = f
        .replace(
          '#include <lights_fragment_begin>',
          THREE.ShaderChunk.lights_fragment_begin.replace(
            'getDirectionalLightInfo( directionalLight, directLight );',
            'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=cabinVis;',
          ),
        )
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=skyVis; reflectedLight.indirectSpecular*=skyVis*skyVis;');
    s.fragmentShader = FRAG + f;
  };
  m.customProgramCacheKey = () => ['trim', gloss ? 1 : 0, closed ? 1 : 0, level].join();
  return m;
}
