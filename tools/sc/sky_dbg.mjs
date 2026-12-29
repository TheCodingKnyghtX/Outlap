export default { page: 'studio', size: [600, 340], run: async (p, shot) => {
  const T = ['vec3(sunShade())', 'fract(vDirectionalShadowCoord[1].xyz*4.)', 'directLight.color*.3', 'vec3(tent5(directionalShadowMap[1],vDirectionalShadowCoord[1].xyz,directionalLightShadows[1].shadowMapSize.x))', 'vec3(tent5(directionalShadowMap[0],vDirectionalShadowCoord[0].xyz,directionalLightShadows[0].shadowMapSize.x))','vec3(texture(directionalShadowMap[1],vDirectionalShadowCoord[1].xyz))'];
  await p.evaluate(() => { const C = studio.THREE.ShaderChunk; window.L0 = C.lights_fragment_begin; window.O0 = C.opaque_fragment; C.lights_pars_begin = 'vec3 dbg=vec3(0.);\n' + C.lights_pars_begin; });
  for (let k = 0; k < T.length; k++) {
    await p.evaluate((t) => { const C = studio.THREE.ShaderChunk; C.lights_fragment_begin = L0.replace('directLight.color*=sunShade();', 'dbg=' + t + ';directLight.color*=sunShade();'); C.opaque_fragment = O0 + '\n#ifdef SKY_VIS\ngl_FragColor.rgb=dbg;\n#endif\n';
      studio.world({ track: 'kestrel', tod: 'midday' }); studio.view(966, 1.2, 2.4, 90, 0, 0.5, 60); }, T[k]);
    await shot('d' + k); }
} };
