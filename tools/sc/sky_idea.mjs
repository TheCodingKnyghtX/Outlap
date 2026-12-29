// Throwaway: does an HDR + MSAA + depth target work in r188, and do clouds marched into a dome texture look like clouds?
export default { page: 'studio', size: [900, 500], timeout: 160, run: async (p, shot) => {
  console.log = console.log;
  const res = await p.evaluate(() => {
    const { THREE: T, r } = studio, gl = r.getContext(), log = [];
    const tri = new T.Mesh(new T.PlaneGeometry(2, 2)), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene(); tri.frustumCulled = false; sc.add(tri);
    const vs = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
    const pass = (m, rt, layer) => { tri.material = m; r.setRenderTarget(rt, layer); r.render(sc, cam); r.setRenderTarget(null); };
    // 1. HDR target
    studio.garage([{ car: 'gt' }], { tod: 'evening', level: 1 });
    const rt = new T.WebGLRenderTarget(900, 500, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(900, 500), storeMultisampledDepthBuffer: true });
    studio.look([5, 1.5, 5], [1.2, 0.5, 0], 38);
    r.setRenderTarget(rt); r.render(studio.scene, studio.cam); r.setRenderTarget(null);
    log.push('gl error after HDR MSAA + depth: ' + gl.getError() + ', max samples 16F: ' + gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] + ', 11F: ' + gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)[0] + ', calls ' + r.info.render.calls);
    studio.hdr = rt;
    // 2. noise volume on the GPU
    const N = 64, vol = new T.WebGL3DRenderTarget(N, N, N, { type: T.UnsignedByteType, format: T.RGBAFormat, depthBuffer: false });
    Object.assign(vol.texture, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, wrapR: T.RepeatWrapping, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    const nm = new T.ShaderMaterial({ uniforms: { z: { value: 0 } }, vertexShader: vs, depthTest: false, fragmentShader: `varying vec2 v; uniform float z;
      vec3 h3(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
      float wor(vec3 p,float n){ p*=n; vec3 i=floor(p),f=fract(p); float d=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int k=-1;k<2;k++){ vec3 g=vec3(x,y,k); vec3 o=h3(mod(i+g,n)); vec3 e=g+o-f; d=min(d,dot(e,e)); } return 1.-min(1.,sqrt(d)); }
      float gr(vec3 i,vec3 f,vec3 g,float n){ return dot(h3(mod(i+g,n)+.5)*2.-1.,f-g); }
      float per(vec3 p,float n){ p*=n; vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(gr(i,f,vec3(0),n),gr(i,f,vec3(1,0,0),n),u.x),mix(gr(i,f,vec3(0,1,0),n),gr(i,f,vec3(1,1,0),n),u.x),u.y),mix(mix(gr(i,f,vec3(0,0,1),n),gr(i,f,vec3(1,0,1),n),u.x),mix(gr(i,f,vec3(0,1,1),n),gr(i,f,vec3(1),n),u.x),u.y),u.z); }
      void main(){ vec3 p=vec3(v,z); float pf=(per(p,4.)+per(p,8.)*.5+per(p,16.)*.25)*.75+.5; float w1=wor(p,4.)*.625+wor(p,8.)*.25+wor(p,16.)*.125; float w2=wor(p,8.)*.625+wor(p,16.)*.25+wor(p,28.)*.125;
      float s=clamp((pf-(1.-w1)*.62)/(1.-(1.-w1)*.62),0.,1.); s=mix(pf,w1,.55)*.6+s*.5; gl_FragColor=vec4(s,w1,w2,clamp(pf,0.,1.)); }` });
    let t0 = performance.now(); for (let k = 0; k < N; k++) { nm.uniforms.z.value = (k + 0.5) / N; pass(nm, vol, k); } gl.finish(); log.push('noise volume ' + (performance.now() - t0).toFixed(0) + ' ms in software, err ' + gl.getError());
    // 3. march into the dome
    const W = 1024, H = 384, dome = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, depthBuffer: false }); dome.texture.wrapS = T.RepeatWrapping;
    const SK = `uniform vec3 sun,sunC,zen,hor; const float PI=3.14159265; vec3 sky(vec3 d){ float y=max(d.y,0.); vec3 c=mix(hor,zen,pow(smoothstep(0.,.62,y),.62)); float s=max(dot(d,sun),0.); return c+sunC*(pow(s,7.)*.05+pow(s,60.)*.12); }`;
    const u = { vol: { value: vol.texture }, dome: { value: dome.texture }, sun: { value: new T.Vector3() }, sunC: { value: new T.Vector3() }, zen: { value: new T.Color() }, hor: { value: new T.Color() }, cov: { value: 0.3 }, base: { value: 1100 }, thick: { value: 1300 }, dens: { value: 0.03 }, gray: { value: 0 }, amb: { value: 1 } };
    const cm = new T.ShaderMaterial({ uniforms: u, vertexShader: vs, depthTest: false, fragmentShader: `precision highp sampler3D; varying vec2 v; uniform sampler3D vol; uniform float cov,base,thick,dens,gray,amb; ${SK}
      float D(vec3 p,bool fine){ float h=(p.y-base)/thick; if(h<0.||h>1.) return 0.; vec4 w=texture(vol,vec3(p.xz/21000.,.37)); float c=clamp(cov+(w.a-.5)*1.1*(1.-abs(cov-.5))+(w.r-.45)*.35,0.,1.);
        float top=mix(.35,1.,smoothstep(.2,.8,c)); float g=smoothstep(0.,.07,h)*smoothstep(top,top*.45,h); vec4 s=texture(vol,p/vec3(5200.,4200.,5200.)); float d=s.r*g; d=clamp((d-(1.-c))/max(c,.05),0.,1.);
        if(fine&&d>0.){ vec4 e=texture(vol,p/1150.+.31); float q=mix(e.b,1.-e.b,clamp(h*4.,0.,1.)); d=clamp((d-q*.32*(1.-d))/(1.-q*.32),0.,1.); } return d; }
      float hg(float c,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5)); }
      void main(){ float az=v.x*2.*PI, y=v.y*v.y; y=max(y,.004); float r=sqrt(1.-y*y); vec3 d=vec3(sin(az)*r,y,cos(az)*r); float t0=base/y, t1=min((base+thick)/y,t0+thick*4.5); float n=56., dt=(t1-t0)/n; float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); float t=t0+dt*j; float T=1.; vec3 L=vec3(0); float c=dot(d,sun); float ph=mix(hg(c,.72),hg(c,-.18),.45)*4.*PI*.5+.35; float dist=0.,wsum=0.;
        for(int i=0;i<56;i++){ vec3 p=d*t; float q=D(p,true); if(q>0.){ float o=0.; float s=60.; vec3 lp=p; for(int k=0;k<5;k++){ lp+=sun*s; o+=D(lp,k<2)*s; s*=1.75; } float b=exp(-o*dens)*.72+exp(-o*dens*.22)*.28; float pw=1.-exp(-q*dens*160.)*.75; float h=(p.y-base)/thick; vec3 S=sunC*b*pw*ph+ (mix(hor*.55,mix(zen,hor,.35),smoothstep(0.,.9,h))*(.35+.75*h))*amb; float a=exp(-q*dens*dt); L+=T*(1.-a)*S; wsum+=T*(1.-a); dist+=T*(1.-a)*t; T*=a; if(T<.01) break; } t+=dt; }
        dist/=max(wsum,.001); float f=1.-exp(-pow(dist/26000.,1.6)); L=mix(L,sky(d)*(1.-T),f); gl_FragColor=vec4(L,T); }` });
    const dm = new T.ShaderMaterial({ uniforms: { ...u, inv: { value: new T.Matrix4() }, noise: { value: studio.U.uNoise.value } }, vertexShader: vs, depthTest: false, fragmentShader: `varying vec2 v; uniform sampler2D dome; uniform mat4 inv; ${SK}
      void main(){ vec4 a=inv*vec4(v*2.-1.,1.,1.); vec3 d=normalize(a.xyz/a.w); vec3 c=sky(d); if(d.y>0.){ vec2 q=vec2(atan(d.x,d.z)/(2.*PI),sqrt(d.y)); vec4 k=texture2D(dome,vec2(fract(q.x+1.),q.y)); c=c*k.a+k.rgb; } else c=hor*.35; float s=dot(d,sun); if(d.y>0.) c+=sunC*smoothstep(.99995,.99998,s)*8.*texture2D(dome,vec2(fract(atan(d.x,d.z)/(2.*PI)+1.),sqrt(d.y))).a; gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    studio.sky2 = (o) => { const e = o.el / 57.3, z = o.az / 57.3; u.sun.value.set(Math.cos(e) * Math.sin(z), Math.sin(e), Math.cos(e) * Math.cos(z)); u.sunC.value.set(...o.sunC); u.zen.value.set(o.zen); u.hor.value.set(o.hor); for (const k of ['cov', 'base', 'thick', 'dens', 'amb']) if (o[k] !== undefined) u[k].value = o[k]; const t = performance.now(); pass(cm, dome); gl.finish(); const ms = performance.now() - t; const c = studio.cam; c.position.set(0, 0, 0); c.fov = o.fov || 62; c.updateProjectionMatrix(); c.lookAt(Math.sin(o.look / 57.3), 0.28, Math.cos(o.look / 57.3)); c.updateMatrixWorld(); dm.uniforms.inv.value.copy(c.projectionMatrixInverse).premultiply(new T.Matrix4().extractRotation(c.matrixWorld)); pass(dm, null); return o.n + ' ' + ms.toFixed(0) + ' ms software, err ' + gl.getError(); };
    return log.join('\n');
  }); await p.evaluate((x) => console.log(x), res);
  for (const o of [
    { n: 'clear', el: 52, az: 150, look: 100, sunC: [3.4, 3.2, 2.9], zen: '#2f6fb8', hor: '#b9d3e4', cov: 0.42, base: 1100, thick: 1500, dens: 0.03, amb: 1 },
    { n: 'golden', el: 9, az: 255, look: 235, sunC: [4.2, 2.6, 1.4], zen: '#4f789f', hor: '#edc29a', cov: 0.5, base: 1100, thick: 1500, dens: 0.03, amb: 0.8 },
    { n: 'overcast', el: 52, az: 150, look: 100, sunC: [2.2, 2.2, 2.2], zen: '#7f8d9a', hor: '#b4bcc2', cov: 0.72, base: 900, thick: 900, dens: 0.022, amb: 0.9 },
    { n: 'heavy', el: 40, az: 150, look: 100, sunC: [1.0, 1.05, 1.1], zen: '#5b6670', hor: '#7e878e', cov: 0.86, base: 600, thick: 1300, dens: 0.03, amb: 0.8 },
  ]) { const x = await p.evaluate((o) => studio.sky2(o), o); await p.evaluate((x) => console.log(x), x); await shot(o.n); }
} };
