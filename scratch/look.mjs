// prototype only: today's discs against six-way lit puffs, same emission, on the studio floor
import { bakePuffs } from './bake.mjs';
export default { page: 'studio', size: [900, 500], run: async (p, shot) => {
  const setup = async (tod) => {
    await p.evaluate((o) => studio.garage([{ car: 'gt', steer: 0.3 }], o), { tod });
    console.log(await p.evaluate(({ src, tod }) => {
      const T = studio.THREE, t0 = performance.now(), b = (0, eval)('(' + src + ')')(), ms = performance.now() - t0;
      const tex = (d) => { const t = new T.DataTexture(d, b.W, b.H, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
      // a car that slid 14 m with both rear tyres smoking, ending where it stands
      const L = []; let sd = 5; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      for (let k = 0; k < 60; k++) for (const s of [-0.8, 0.8]) { const a = k / 60; L.push([s + (r() - 0.5) * (0.2 + a * 1.6), 0.25 + a * 1.1 * r() + a * 0.35, -1.5 - a * 14 + (r() - 0.5) * 0.4, 0.55 + a * 2.3, a, r()]); }
      const n = L.length, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
      const A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), B = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aP', A); g.setAttribute('aB', B);
      const S = studio.sky, m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: { uA: { value: tex(b.A) }, uB: { value: tex(b.B) }, uL: { value: S.dir }, uSun: { value: S.sun.color.clone().multiplyScalar(S.sun.intensity) }, uSky: { value: S.hemi.color.clone().multiplyScalar(S.hemi.intensity) }, uGnd: { value: S.hemi.groundColor.clone().multiplyScalar(S.hemi.intensity) } },
        vertexShader: `attribute vec4 aP,aB; uniform vec3 uL; varying vec2 vT; varying vec3 vL,vU,vW; varying vec4 vB; void main(){ float a=aB.x*6.283, c=cos(a), s=sin(a); mat2 R=mat2(c,s,-s,c); vec2 q=R*position.xy; vec4 mv=viewMatrix*vec4(aP.xyz,1.); mv.xy+=q*aP.w; vW=(inverse(viewMatrix)*mv).xyz; vec3 l=mat3(viewMatrix)*uL, u=mat3(viewMatrix)*vec3(0.,1.,0.); vL=vec3(l.xy*R,l.z); vU=vec3(u.xy*R,u.z); float f=floor(aB.y*7.99); vT=(vec2(mod(f,4.),floor(f/4.))+(position.xy*.5+.5)*.98+.01)/vec2(4.,2.); vB=aB; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform sampler2D uA,uB; uniform vec3 uSun,uSky,uGnd; varying vec2 vT; varying vec3 vL,vU,vW; varying vec4 vB;
          float six(vec3 l,vec4 a,vec4 b){ vec3 p=max(l,0.),n=max(-l,0.); return dot(p*p,a.rgb)+dot(n*n,b.rgb); }
          void main(){ vec4 a=texture2D(uA,vT),b=texture2D(uB,vT); float al=smoothstep(vB.z*.55,vB.z*.55+.75,a.a)*vB.w*smoothstep(-.02,.45,vW.y); if(al<.004) discard;
          vec3 c=uSun*six(vL,a,b)*.33+uSky*six(vU,a,b)*.45+uGnd*six(-vU,a,b)*.3; gl_FragColor=vec4(c*.82,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*al,al); }` });
      const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; studio.scene.add(o);
      studio.fx.mesh.visible = false; const lt = Math.min(1.1, Math.max(0.2, 0.35 + S.hemi.intensity * 0.35 + S.sun.intensity * 0.12)); studio.fx.mat.uniforms.uLight.value = lt;
      studio.mode = (nw) => { o.visible = nw; studio.fx.mesh.visible = !nw; studio.fx.clear(); if (!nw) L.forEach((e, i) => studio.fx.add(e[0], e[1], e[2], 0, 0, 0, e[3] * 2, 0, 9, 0.8, 0.8, 0.816, 0.4 * (1 - e[4] * 0.75))); studio.fx.aP.needsUpdate = studio.fx.aC.needsUpdate = true; const f = new T.Vector3(); studio.sort = () => { studio.cam.getWorldDirection(f); const d = (e) => e[0] * f.x + e[1] * f.y + e[2] * f.z; [...L].sort((x, y) => d(y) - d(x)).forEach((e, i) => { A.setXYZW(i, e[0], e[1], e[2], e[3]); B.setXYZW(i, e[5], (e[5] * 7.3) % 1, e[4], 0.62 * Math.pow(1 - e[4], 1.1) + 0.03); }); A.needsUpdate = B.needsUpdate = true; }; };
      return tod + ' bake in page ' + ms.toFixed(0) + ' ms'; }, { src: bakePuffs.toString(), tod }));
  };
  const V = { side: [[7.5, 1.7, -2], [0, 0.7, -5.5], 48], tv: [[-7, 3.2, 6], [0, 0.6, -5], 40] };
  const go = async (v, nw, name) => { await p.evaluate(([v, nw]) => { studio.mode(nw); studio.look(...v); studio.sort(); studio.render(); }, [V[v], nw]); await shot(name); };
  await setup('midday'); await go('side', false, 'today'); await go('side', true, 'new'); await go('tv', true, 'new_tv');
  await setup('evening'); await go('side', true, 'new_evening');
} };
