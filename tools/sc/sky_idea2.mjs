// Throwaway: three sun maps (moving things every frame, a static window, the whole circuit once) through three's own lights.
export default { page: 'studio', size: [900, 500], timeout: 160, run: async (p, shot) => {
  await p.evaluate(() => studio.world({ track: 'kestrel', tod: 'morning', level: 1 }));
  console.log; let i = await p.evaluate(() => JSON.stringify(studio.view(860, 4, 14, 70, 0, 0.5, 70))); await p.evaluate((x) => console.log('today', x), i); await shot('today');
  i = await p.evaluate(() => { const { THREE: T, r, sky, scene, w, cam } = studio, C = T.ShaderChunk;
    const from = C.lights_fragment_begin.indexOf('	#pragma unroll_loop_start', C.lights_fragment_begin.indexOf('DirectionalLight directionalLight;')), endS = '#pragma unroll_loop_end', to = C.lights_fragment_begin.indexOf(endS, from) + endS.length;
    C.lights_fragment_begin = C.lights_fragment_begin.slice(0, from) + `
      getDirectionalLightInfo( directionalLights[0], directLight );
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 2
      if(receiveShadow){ float s=1.; vec3 b=abs(vDirectionalShadowCoord[1].xyz-.5); float k=smoothstep(.42,.49,max(b.x,b.y));
        if(k<1.) s=getShadow(directionalShadowMap[1],vec2(2048.),1.,-.0006,1.6,vDirectionalShadowCoord[1]);
        if(k>0.) s=mix(s,getShadow(directionalShadowMap[2],vec2(4096.),1.,-.0012,1.2,vDirectionalShadowCoord[2]),k);
        s=min(s,getShadow(directionalShadowMap[0],vec2(2048.),1.,-.0004,2.,vDirectionalShadowCoord[0])); directLight.color*=s; }
      #endif
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );` + C.lights_fragment_begin.slice(to);
    const box = new T.Box3(); w.root.traverse((o) => { if (o.isMesh && o.castShadow) { o.layers.set(2); } if (o.isMesh && o.castShadow && o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere(); });
    cam.layers.enable(2); const d = sky.dir, S0 = sky.sun.shadow; S0.camera.layers.mask = 3;
    const t = studio.track; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < t.N; k++) { x0 = Math.min(x0, t.x[k]); x1 = Math.max(x1, t.x[k]); z0 = Math.min(z0, t.z[k]); z1 = Math.max(z1, t.z[k]); }
    const mk = (e, size, c, far) => { const l = new T.DirectionalLight('#fff', 0); l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: far * 2 }); l.shadow.camera.layers.mask = 4; l.shadow.normalBias = e / 260; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; l.target.position.copy(c); l.position.copy(c).addScaledVector(d, far); scene.add(l, l.target); return l; };
    const f = w.wpos(935, 0, 0); mk(60, 2048, new T.Vector3(f.x, f.y, f.z), 300); mk(Math.max(x1 - x0, z1 - z0) / 2 + 160, 4096, new T.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), 1500);
    scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    const a = studio.view(860, 4, 14, 70, 0, 0.5, 70), b = studio.view(860, 4, 14, 70, 0, 0.5, 70); return 'circuit ' + (x1 - x0).toFixed(0) + ' x ' + (z1 - z0).toFixed(0) + ' m, first frame ' + JSON.stringify(a) + ' next frames ' + JSON.stringify(b) + ' gl ' + r.getContext().getError() + ' units ' + r.capabilities.maxTextures; });
  await p.evaluate((x) => console.log('three maps', x), i); await shot('maps');
} };
