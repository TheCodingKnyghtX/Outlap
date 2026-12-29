// The light every material shares: three sun shadow maps, cloud and smoke shade, street lamps, how much sky is overhead, and the
// air between you and a far hill. It is written into three's own shader pieces, so ordinary materials get all of it for free.
//
// Rules for the other files:
//   own onBeforeCompile          start it with Object.assign(s.uniforms, U). Whatever is missing reads as 0 and switches itself off.
//   own ShaderMaterial           uniforms: { ...U, yours }, put LIGHT_GLSL on top, then use sunVisible, lampLight and airFog
//   material.userData.sky = .35  this part sees only 35 % of the sky (cabins, inside a garage)
//   per pixel, before the lights cabinVis scales sun and lamps, skyVis scales sky light and reflections
import { THREE, U } from './shared.js';

const V = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }),
  C4 = () => ({ value: new THREE.Vector4(0, 0, 0, 0) }),
  C = () => ({ value: new THREE.Color(0) });
Object.assign(U, {
  uExposure: { value: 1.02 },
  // half-size scene depth in metres, only while the soft smoke is drawn
  uDepth: { value: null },
  uDepthOn: { value: 0 },
  uFxRes: { value: new THREE.Vector2(1, 1) },
  // 1 when the frame is blended in linear light (levels 1 to 3), 0 when it goes straight to the canvas
  uHdr: { value: 0 },
  // sun or moon, and the sky and ground light around it, colour times strength
  uSunDir: V(0, 1, 0),
  uSunCol: C(),
  uSkyCol: C(),
  uGndCol: C(),
  // air: fog colour and density, glow towards the sun, low mist (density, height it starts at, fade per metre)
  uFogCol: C(),
  uFogDen: { value: 0 },
  uFogGlow: C(),
  uMist: V(),
  // whole circuit seen from the sun
  uFar: { value: null },
  uFarMat: { value: new THREE.Matrix4() },
  uFarOn: { value: 0 },
  // from above, over x and z: layer 0 lamp colour, 1 where the lamp is, 2 open sky at the ground, ground height, open sky 10 m up
  uMap: { value: null },
  uMapXf: C4(),
  uMapOn: { value: 0 },
  uLampOn: { value: 0 },
  // cloud shadow, repeating: scale, offset x and z, strength
  uCloudMap: { value: null },
  uCloudXf: C4(),
  // smoke seen from the sun, filled by particles.js
  uSmokeMap: { value: null },
  uSmokeMat: { value: new THREE.Matrix4() },
  uSmokeOn: { value: 0 },
});

const SHADE = `
uniform vec3 uSunDir; uniform sampler2D uCloudMap; uniform vec4 uCloudXf;
float cloudShade(vec3 wp){ if(uCloudXf.w<=0.) return 1.; vec2 p=wp.xz-uSunDir.xz*(wp.y/max(uSunDir.y,.1)); return 1.-uCloudXf.w*(1.-textureLod(uCloudMap,p*uCloudXf.x+uCloudXf.yz,0.).r); }
uniform sampler2DArray uMap; uniform vec4 uMapXf; uniform float uMapOn,uLampOn;
// the lamp that matters most here: direction to it (not unit length) and its light. Two lamps near each other share one direction.
vec3 lampAt(vec3 wp,out vec3 to){ to=vec3(0.,1.,0.); if(uLampOn<=0.) return vec3(0.); vec2 q=(wp.xz-uMapXf.xy)*uMapXf.z; if(any(greaterThan(abs(q-.5),vec2(.5)))) return vec3(0.);
  vec3 c=textureLod(uMap,vec3(q,0.),0.).rgb; float w=max(c.r,max(c.g,c.b)); if(w<.002) return vec3(0.);
  vec4 l=textureLod(uMap,vec3(q,1.),0.)/w; to=vec3(l.x,l.z-wp.y,l.y); float g=dot(l.xy,l.xy)+l.w*l.w, d=dot(to,to);
  float up=l.w<2.5?1.:smoothstep(1.5,-1.,-to.y); return c*uLampOn*min(4.,(g+.6)/(d+.6))*up; }
`;
const AIR = `
uniform vec3 uFogGlow,uMist;
// c seen through the air along off (world metres from the eye); f and den are the plain fog
vec3 airThrough(vec3 c,vec3 off,vec3 f,float den){ float d=length(off), a=d*den; a*=a;
  if(uMist.x>0.){ float k=off.y*uMist.z; a+=uMist.x*d*exp(-max(cameraPosition.y-uMist.y,0.)*uMist.z)*(abs(k)>.001?(1.-exp(-k))/k:1.); }
  float s=max(dot(off,uSunDir)/max(d,.01),0.); float s4=s*s*s*s; return mix(c,f+uFogGlow*s4*s*s*s,1.-exp(-a)); }
`;
// for ShaderMaterials: also fine in a vertex shader
export const LIGHT_GLSL = `
#ifndef OUTLAP_LIGHT
#define OUTLAP_LIGHT
precision highp sampler2DShadow; precision highp sampler2DArray;
${SHADE}
${AIR}
uniform vec3 uFogCol; uniform float uFogDen; uniform highp sampler2DShadow uFar; uniform mat4 uFarMat; uniform float uFarOn;
float sunVisible(vec3 wp){ float s=1.; if(uFarOn>0.){ vec3 p=(uFarMat*vec4(wp,1.)).xyz; if(all(lessThan(abs(p-.5),vec3(.49)))) s=textureLod(uFar,vec3(p.xy,p.z-.0009),0.); } return s*cloudShade(wp); }
vec3 lampLight(vec3 wp){ vec3 to; return lampAt(wp,to); }
vec3 airFog(vec3 rgb,vec3 wp){ return airThrough(rgb,wp-cameraPosition,uFogCol,uFogDen); }
#endif
`;

// ---- three's shader pieces ---------------------------------------------------------------------
const S = THREE.ShaderChunk,
  must = (chunk, a, b) => {
    const t = S[chunk].replace(a, () => b);
    if (t === S[chunk]) throw new Error('three changed: ' + chunk);
    S[chunk] = t;
  };

// fog on the light itself, before the tone curve (three adds it after, so far hills never matched the sky). Straight to the canvas
// the fog colour arrives sRGB coded, hence the decoding.
must('fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vAir;');
must('fog_vertex', 'vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vAir = ( vec4( mvPosition.xyz, 0. ) * viewMatrix ).xyz;');
must('fog_pars_fragment', 'varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vAir;\nuniform vec3 uSunDir;\n' + AIR);
S.opaque_fragment += `
#ifdef USE_FOG
{ vec3 airC=fogColor;
  #ifdef TONE_MAPPING
    airC=sRGBTransferEOTF(vec4(airC,1.)).rgb;
  #endif
  gl_FragColor.rgb=airThrough(gl_FragColor.rgb,vAir,airC,fogDensity); }
#endif
`;
S.fog_fragment = '';

// declared before the fog piece is read, so uSunDir is not declared twice
S.lights_pars_begin =
  `
#define SKY_VIS
float cabinVis=1., skyVis=1.; uniform float uSkyLess;
${SHADE.replace('uniform vec3 uSunDir;', '#ifndef USE_FOG\nuniform vec3 uSunDir;\n#endif\n')}
uniform sampler2D uSmokeMap; uniform mat4 uSmokeMat; uniform float uSmokeOn;
float smokeShade(vec3 wp){ if(uSmokeOn<=0.) return 1.; vec2 q=(uSmokeMat*vec4(wp,1.)).xy; return any(greaterThan(abs(q-.5),vec2(.5)))?1.:exp(-2.*texture2D(uSmokeMap,q).r); }
// open sky above this point, from the map
float skyOpen(vec3 wp){ if(uMapOn<=0.) return 1.; vec2 q=(wp.xz-uMapXf.xy)*uMapXf.z; if(any(greaterThan(abs(q-.5),vec2(.5)))) return 1.;
  vec3 o=textureLod(uMap,vec3(q,2.),0.).rgb; return mix(o.r,o.b,clamp((wp.y-o.g)*.1,0.,1.)); }
` + S.lights_pars_begin;

// Smooth shadow edges: a tent over 5x5 or 3x3 texels from 9 or 4 bilinear reads, no noise.
must(
  'shadowmap_pars_fragment',
  /#if NUM_SUN_LIGHT_SHADOWS > 0\s+float getSunShadow\(/,
  `#if NUM_DIR_LIGHT_SHADOWS == 3 && defined( SHADOWMAP_TYPE_PCF )
  float tent5(sampler2DShadow m,vec3 c,float n){ vec2 p=c.xy*n, b=floor(p+.5), s=p+.5-b; b=(b-.5)/n; float i=1./n;
    vec3 wx=vec3(4.-3.*s.x,7.,1.+3.*s.x), wy=vec3(4.-3.*s.y,7.,1.+3.*s.y), x=vec3((3.-2.*s.x)/wx.x-2.,(3.+s.x)/7.,s.x/wx.z+2.)*i+b.x, y=vec3((3.-2.*s.y)/wy.x-2.,(3.+s.y)/7.,s.y/wy.z+2.)*i+b.y;
    #define TP(a,d) texture(m,vec3(x[a],y[d],c.z))
    return (wx.x*(wy.x*TP(0,0)+wy.y*TP(0,1)+wy.z*TP(0,2))+wx.y*(wy.x*TP(1,0)+wy.y*TP(1,1)+wy.z*TP(1,2))+wx.z*(wy.x*TP(2,0)+wy.y*TP(2,1)+wy.z*TP(2,2)))/144.; }
  float tent3(sampler2DShadow m,vec3 c,float n){ vec2 p=c.xy*n, b=floor(p+.5), s=p+.5-b; b=(b-.5)/n; float i=1./n;
    vec2 wx=vec2(3.-2.*s.x,1.+2.*s.x), wy=vec2(3.-2.*s.y,1.+2.*s.y), x=vec2((2.-s.x)/wx.x-1.,s.x/wx.y+1.)*i+b.x, y=vec2((2.-s.y)/wy.x-1.,s.y/wy.y+1.)*i+b.y;
    return (wx.x*(wy.x*TP(0,0)+wy.y*TP(0,1))+wx.y*(wy.x*TP(1,0)+wy.y*TP(1,1)))/16.; }
  // 0 moving things near the car, 1 sharp window of the static world, 2 the whole circuit
  float sunShade(){ vec3 a=vDirectionalShadowCoord[1].xyz, e=abs(a-.5), f=vDirectionalShadowCoord[2].xyz, d=vDirectionalShadowCoord[0].xyz; float k=smoothstep(.45,.495,max(e.x,max(e.y,e.z))), s=1.;
    if(k<1.) s=tent5(directionalShadowMap[1],a+vec3(0.,0.,directionalLightShadows[1].shadowBias),directionalLightShadows[1].shadowMapSize.x);
    if(k>0.){ vec3 g=abs(f-.5); float o=smoothstep(.47,.495,max(g.x,max(g.y,g.z))); s=mix(s,o<1.?mix(tent3(directionalShadowMap[2],f+vec3(0.,0.,directionalLightShadows[2].shadowBias),directionalLightShadows[2].shadowMapSize.x),1.,o):1.,k); }
    if(s>0.&&all(lessThan(abs(d-.5),vec3(.49)))) s=min(s,tent5(directionalShadowMap[0],d+vec3(0.,0.,directionalLightShadows[0].shadowBias),directionalLightShadows[0].shadowMapSize.x));
    return s; }
  #endif
  #if NUM_SUN_LIGHT_SHADOWS > 0

		float getSunShadow(`,
);
{
  const L = S.lights_fragment_begin,
    a = L.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),
    b = L.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (a < 0 || b < 0) throw new Error('three changed: lights_fragment_begin');
  S.lights_fragment_begin =
    L.slice(0, a) +
    `
vec3 airWp=(vec4(geometryPosition,0.)*viewMatrix).xyz+cameraPosition;
#if NUM_DIR_LIGHTS > 0 && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[0], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
    if(receiveShadow) directLight.color*=sunShade();
  #elif defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if(receiveShadow) directLight.color*=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
  #endif
  directLight.color*=cabinVis*cloudShade(airWp)*smokeShade(airWp);
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#ifdef RE_Direct
  if(uLampOn>0.){ vec3 to; directLight.color=lampAt(airWp,to)*cabinVis; directLight.visible=true;
    if(directLight.color.r+directLight.color.g>.002){ directLight.direction=normalize((viewMatrix*vec4(to,0.)).xyz); RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } }
#endif
skyVis*=(1.-uSkyLess)*skyOpen(airWp);
` +
    L.slice(b);
}
// sky light: what is under a stand or deep in a street gets less of it
S.aomap_fragment += `
#ifdef SKY_VIS
reflectedLight.indirectDiffuse*=skyVis;
#ifdef STANDARD
  reflectedLight.indirectSpecular*=mix(skyVis,1.,.35*(1.-material.roughness));
#endif
#endif
`;

// materials without a hook of their own
THREE.Material.prototype.onBeforeCompile = function (s) {
  Object.assign(s.uniforms, U);
  if (this.userData?.sky !== undefined) s.uniforms.uSkyLess = { value: 1 - this.userData.sky };
};

// ---- seen from above --------------------------------------------------------------------------
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Draws the lamps and the open-sky map of a circuit. box: [x, z, size] in metres.
export function bakeMap(r, root, hide, lamps, groundAt, box, n) {
  const map = new THREE.WebGLArrayRenderTarget(n, n, 3, { type: THREE.HalfFloatType, depthBuffer: false }),
    top = [0, 1].map(() => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })),
    [bx, bz, size] = box,
    // left and right swapped: seen from above, x would run the other way
    cam = new THREE.OrthographicCamera(size / 2, -size / 2, size / 2, -size / 2, 1, 1000),
    sc = new THREE.Scene(),
    flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
    old = [r.autoClear, r.getClearAlpha(), r.shadowMap.enabled, r.getRenderTarget()],
    oc = r.getClearColor(new THREE.Color());
  q.frustumCulled = false;
  cam.position.set(bx + size / 2, 500, bz + size / 2);
  cam.up.set(0, 0, 1);
  cam.lookAt(bx + size / 2, 0, bz + size / 2);
  cam.updateMatrixWorld();
  r.shadowMap.enabled = false;
  r.autoClear = true;
  r.setClearColor(new THREE.Color(-60, 0, 0), 1);
  sc.overrideMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader:
      'varying float y; void main(){ vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p; y=p.y; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(y,0.,0.,1.); }',
  });
  sc.children = [root]; // borrowed for two pictures: everything, then only the ground
  const seen = hide.map((o) => o.visible);
  for (let k = 0; k < 2; k++) {
    if (k) hide.forEach((o) => (o.visible = false));
    r.setRenderTarget(top[k]);
    r.render(sc, cam);
  }
  hide.forEach((o, i) => (o.visible = seen[i]));
  sc.children = [];
  sc.overrideMaterial.dispose();
  r.setClearColor(0, 0);
  const put = (m, layer) => {
    q.material = m;
    r.setRenderTarget(map, layer);
    r.render(q, flat);
    m.dispose();
  };
  put(
    new THREE.ShaderMaterial({
      uniforms: { a: { value: top[0].texture }, g: { value: top[1].texture }, m: { value: size / n } },
      vertexShader: VS,
      depthTest: false,
      fragmentShader: `uniform sampler2D a,g; uniform float m; void main(){ ivec2 p=ivec2(gl_FragCoord.xy), e=textureSize(a,0)-1; float y=texelFetch(g,p,0).r, o=0., u=0.;
        for(int i=0;i<12;i++){ float t=(float(i)+.5)*.5236; vec2 d=vec2(cos(t),sin(t)); float h=0., k=0.; for(int j=0;j<4;j++){ float r=j==0?3.:j==1?7.:j==2?15.:32.; float z=texelFetch(a,clamp(p+ivec2(round(d*r/m)),ivec2(0),e),0).r-y; h=max(h,(z-.5)/r); k=max(k,(z-10.)/r); } o+=1./(1.+h*h); u+=1./(1.+k*k); }
        o/=12.; u/=12.; float roof=texelFetch(a,p,0).r-y; if(roof>2.2) o*=.45; if(roof>12.) u*=.6; gl_FragColor=vec4(pow(o,1.3),y,pow(u,1.3),1.); }`,
    }),
    2,
  );
  // each lamp is a square of its reach, added up
  const P = [],
    A = [],
    K = [],
    c = new THREE.Color();
  for (const l of lamps) {
    const R = l.reach || 18,
      H = l.y - groundAt(l.x, l.z),
      p = l.power ?? 1;
    c.set(l.color || '#ffc98a');
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { // prettier-ignore
      P.push(((l.x + i * R - bx) / size) * 2 - 1, ((l.z + j * R - bz) / size) * 2 - 1, 0);
      A.push(i * R, j * R, H, l.y);
      K.push(c.r * p, c.g * p, c.b * p, R);
    }
  }
  if (P.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4));
    q.geometry.dispose();
    q.geometry = g;
    for (const k of [0, 1])
      put(
        new THREE.ShaderMaterial({
          depthTest: false,
          depthWrite: false,
          transparent: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          vertexShader: 'attribute vec4 aA,aK; varying vec4 a,k; void main(){ a=aA; k=aK; gl_Position=vec4(position.xy,0.,1.); }',
          // strength 3 right under a lamp, falling with distance, gone at its reach
          fragmentShader: `varying vec4 a,k; void main(){ float r=length(a.xy), h=max(a.z,.2), f=max(h,k.a*.4), d=r*r+h*h, w=smoothstep(1.,.35,r/k.a); vec3 c=k.rgb*3.*min(1.6,f*f/d)*w; float m=max(c.r,max(c.g,c.b));
            gl_FragColor=${k ? 'vec4(-a.x*m,-a.y*m,a.w*m,h*m)' : 'vec4(c,1.)'}; }`,
        }),
        k,
      );
  } else for (const k of [0, 1]) (r.setRenderTarget(map, k), r.clear());
  q.geometry.dispose();
  top.forEach((t) => t.dispose());
  r.setClearColor(oc, old[1]);
  r.autoClear = old[0];
  r.shadowMap.enabled = old[2];
  r.setRenderTarget(old[3]);
  U.uMap.value = map.texture;
  U.uMapXf.value.set(bx, bz, 1 / size, 0);
  U.uMapOn.value = 1;
  return map;
}
