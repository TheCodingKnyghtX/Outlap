// One material for everything inside the car and for the driver: colour comes from the vertices, and `surf` carries
// roughness, metalness, surface kind and glow, so a whole interior can be a few merged meshes.
import { THREE } from '../shared.js';

export function trimMat(o = {}) {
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
  m.customProgramCacheKey = () => 'trim' + (gloss ? 'G' : '');
  return m;
}
