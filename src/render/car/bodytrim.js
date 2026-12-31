// One material for the small vertex-coloured parts of the body and wheels (the cabin has its own, trim.js): colour comes from the vertices, and `surf` carries
// roughness, metalness, surface kind and glow, so a whole interior can be a few merged meshes.
import { THREE } from '../shared.js';

export function bodyTrimMat(o = {}) {
  const { gloss, ...rest } = o,
    m = gloss
      ? new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.06, ...rest })
      : new THREE.MeshStandardMaterial({ vertexColors: true, ...rest });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec4 surf;\nvarying vec4 vSurf;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
    s.fragmentShader =
      'varying vec4 vSurf;\n' +
      s.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSurf.w;');
  };
  m.customProgramCacheKey = () => 'bodytrim' + (gloss ? 'G' : '');
  return m;
}
