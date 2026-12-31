// All the smoke near the camera drawn once from the sun, into a small map. The smoke reads it to go dark inside and
// underneath, and light.js reads it to lay a soft shadow on road, walls and cars.
import { THREE, U } from '../shared.js';

const N = 256,
  F = 20, // floats per puff, see puffs.js
  FAR = 60;

export class SunMap {
  constructor(geo) {
    this.rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false;
    this.X = new THREE.Vector3();
    this.Y = new THREE.Vector3();
    this.Z = new THREE.Vector3();
    this.box = new Float64Array(6);
    this.old = new THREE.Color();
    this.warm = 3;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      uniforms: { uSmokeMat: U.uSmokeMat },
      // R: all the smoke on the way to the ground. G, B, A: what lies in front of a quarter, half and three quarters of its depth
      vertexShader: `
        attribute vec4 aP, aQ, aV; uniform mat4 uSmokeMat; varying vec2 v; varying vec4 vK;
        void main(){
          vec3 q = (uSmokeMat * vec4(aP.xyz, 1.)).xyz;
          mat3 M = mat3(uSmokeMat);
          vec2 r = vec2(length(vec3(M[0][0], M[1][0], M[2][0])), length(vec3(M[0][1], M[1][1], M[2][1]))) * aP.w, p = position.xy;
          // drawn out the same way as on screen
          vec2 st = (M * aV.xyz).xy / r * aP.w; float sl = length(st);
          if (sl > .001) p += st * (dot(p, st) / sl) / max(aP.w, .05);
          v = position.xy;
          float a = aQ.z * (1. - .6 * aQ.w) * .3, t = q.z * 4.;
          vK = a * vec4(1., smoothstep(1.5, .5, t), smoothstep(2.5, 1.5, t), smoothstep(3.5, 2.5, t));
          gl_Position = vec4((q.xy + p * r) * 2. - 1., 0., 1.);
        }`,
      fragmentShader: `varying vec2 v; varying vec4 vK; void main(){ float d = max(1. - dot(v, v), 0.); gl_FragColor = vK * d * d; }`,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.scene.matrixWorldAutoUpdate = false;
  }
  // choose the piece of the world the map covers. O: the packed puffs, m of them; c: the eye
  fit(O, m, cx, cy, cz) {
    if (!m) return void (this.n = 0);
    const { X, Y, Z, box: b } = this,
      s = U.uSunDir.value;
    Z.copy(s).negate();
    X.set(0, 0, 1);
    if (Math.abs(s.z) > 0.8) X.set(1, 0, 0);
    Y.crossVectors(Z, X).normalize();
    X.crossVectors(Y, Z);
    b[0] = b[2] = b[4] = 1e9;
    b[1] = b[3] = b[5] = -1e9;
    let n = 0;
    for (let i = 0; i < m; i++) {
      const o = i * F,
        x = O[o],
        y = O[o + 1],
        z = O[o + 2],
        r = O[o + 3] * 1.3;
      if ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 > FAR * FAR) continue;
      n++;
      const u = x * X.x + y * X.y + z * X.z,
        v = x * Y.x + y * Y.y + z * Y.z,
        w = x * Z.x + y * Z.y + z * Z.z;
      if (u - r < b[0]) b[0] = u - r;
      if (u + r > b[1]) b[1] = u + r;
      if (v - r < b[2]) b[2] = v - r;
      if (v + r > b[3]) b[3] = v + r;
      if (w - r < b[4]) b[4] = w - r;
      if (w + r > b[5]) b[5] = w + r;
    }
    this.n = n;
    if (!n) {
      if (this.warm > 0) this.n = 1; // see warm in puffs.js: one picture of nothing, so that the shader is ready
      this.warm--;
      return;
    }
    // whole steps, so that the picture does not crawl as the cloud grows
    const q = 2,
      u0 = Math.floor(b[0] / q) * q,
      v0 = Math.floor(b[2] / q) * q,
      a = 1 / Math.max(q, Math.ceil(b[1] / q) * q - u0),
      c = 1 / Math.max(q, Math.ceil(b[3] / q) * q - v0),
      e = 1 / Math.max(0.1, b[5] - b[4]);
    // prettier-ignore
    U.uSmokeMat.value.set(X.x * a, X.y * a, X.z * a, -u0 * a, Y.x * c, Y.y * c, Y.z * c, -v0 * c, Z.x * e, Z.y * e, Z.z * e, -b[4] * e, 0, 0, 0, 1);
  }
  draw(r) {
    U.uSmokeOn.value = this.n ? 1 : 0;
    U.uSmokeMap.value = null; // never bound while it is drawn into
    if (!this.n) return;
    const a = r.getClearAlpha(),
      t = r.getRenderTarget();
    r.getClearColor(this.old);
    r.setClearColor(0, 0);
    r.setRenderTarget(this.rt);
    r.clear(true, false, false);
    r.render(this.scene, this.cam);
    r.setRenderTarget(t);
    r.setClearColor(this.old, a);
    U.uSmokeMap.value = this.rt.texture;
  }
  dispose() {
    this.rt.dispose();
    this.mat.dispose();
    U.uSmokeMap.value = null;
  }
}
