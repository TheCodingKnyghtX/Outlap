// Sharp little things, drawn in the main scene at full size: streaks (sparks, water drops, flame) and tumbling bits
// (stones, clods, rubber, glass).
import { THREE, clamp } from '../shared.js';
import { shared } from './puffs.js';

const r = Math.random;
const FS = 12; // floats per streak on the card

export class Streaks {
  constructor(scene, max) {
    this.max = max;
    this.head = 0;
    this.warm = 3; // see puffs.js
    this.scene = scene;
    const f = (k) => new Float32Array(max * k);
    this.P = f(4); // x y z width
    this.V = f(4); // vx vy vz drag
    this.L = f(4); // life left, whole life, fall, height of the ground
    this.C = f(4); // r g b, kind: 0 spark (cools down), 1 water (see-through), 2 flame
    this.T = f(3); // flame only: how far it reaches, and which way
    const ib = (this.ib = new THREE.InstancedInterleavedBuffer(new Float32Array(max * FS), FS).setUsage(THREE.DynamicDrawUsage)),
      g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    ['aP', 'aT', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uSkyCol: shared('uSkyCol', new THREE.Color(0.6, 0.7, 0.8)), uSunCol: shared('uSunCol', new THREE.Color(3, 3, 3)) },
      vertexShader: `
        uniform vec3 uSkyCol, uSunCol;
        attribute vec4 aP, aT, aC; varying vec2 vU; varying vec4 vC;
        void main(){
          vec4 a = viewMatrix * vec4(aP.xyz, 1.), b = viewMatrix * vec4(aP.xyz - aT.xyz, 1.);
          vec2 d = b.xy / max(-b.z, .05) - a.xy / max(-a.z, .05); float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.);
          vec4 v = mix(a, b, position.x);
          // never thinner than about a pixel and a half; dimmed to match, so far sparks do not flicker
          float w = aP.w, px = -v.z / (projectionMatrix[1][1] * 500.), k = max(w, px);
          v.xy += vec2(-d.y, d.x) * position.y * k - d * (position.x < .5 ? k : -k);
          vU = vec2(position.x, position.y); if (aT.w < 0.) vU.x += 2. + floor(aP.x * 7. + aP.z * 5.) * 2.; vC = vec4(aC.rgb, aC.a * min(1., w / px + .25)) ; vC.rgb *= vC.a;
          if (aT.w > 0.) vC.rgb *= uSkyCol + uSunCol * .25; // water has no light of its own
          vC.a *= max(aT.w, 0.);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `
        varying vec2 vU; varying vec4 vC;
        void main(){
          float e = 1. - vU.y * vU.y, k = e * (vC.a > 0. ? smoothstep(1., .5, abs(vU.x * 2. - 1.)) : 1. - vU.x * vU.x);
          vec3 c = vC.rgb;
          if (vU.x > 1.5 || vU.x < -.5) {
            // flame: thin at the pipe, fat in the middle, licking out to a ragged tip; blue at the root, then white-yellow to red
            float u = fract(vU.x * .5) * 2., s = floor(vU.x * .5) * 2.7, y = vU.y + .22 * u * sin(u * 7. + s) + .1 * u * sin(u * 17. - s * 2.);
            float w = (.3 + 1.5 * u) * (1. - u) * (1.1 + .25 * sin(u * 11. + s)), q = max(1. - abs(y) / max(w, .02), 0.);
            k = q * q * (3. - 2. * q) * smoothstep(1., .55, u); float hot = q * (1.25 - u);
            c *= mix(vec3(1., .16, .03), vec3(1., .62, .22), smoothstep(.1, .8, hot)) + vec3(.02, .1, .55) * smoothstep(.3, 0., u);
          }
          gl_FragColor = vec4(c * k, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = vC.a * k;
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  add(kind, x, y, z, vx, vy, vz, width, life, cr, cg, cb, gy, fall = 9.8, drag = 0.4) {
    const p = this.head * 4,
      { P, V, L, C } = this;
    this.head = (this.head + 1) % this.max;
    P[p] = x;
    P[p + 1] = y;
    P[p + 2] = z;
    P[p + 3] = width;
    V[p] = vx;
    V[p + 1] = vy;
    V[p + 2] = vz;
    V[p + 3] = drag;
    L[p] = L[p + 1] = life;
    L[p + 2] = fall;
    L[p + 3] = gy;
    C[p] = cr;
    C[p + 1] = cg;
    C[p + 2] = cb;
    C[p + 3] = kind;
  }
  // moves with the car (v), reaches (tx, ty, tz) metres out of the pipe
  flame(x, y, z, vx, vy, vz, tx, ty, tz, width, life, hot) {
    const i = this.head * 3;
    this.T[i] = tx;
    this.T[i + 1] = ty;
    this.T[i + 2] = tz;
    this.add(2, x, y, z, vx, vy, vz, width, life, hot, hot, hot, -99, 0, 0);
  }
  update(dt) {
    const { max, P, V, L, C } = this,
      O = this.ib.array;
    let m = 0;
    for (let i = 0; i < max; i++) {
      const p = i * 4;
      if (L[p] <= 0) continue;
      L[p] -= dt;
      if (L[p] <= 0) continue;
      const k = 1 / (1 + V[p + 3] * dt),
        kind = C[p + 3];
      V[p] *= k;
      V[p + 2] *= k;
      V[p + 1] = V[p + 1] * k - L[p + 2] * dt;
      P[p] += V[p] * dt;
      P[p + 1] += V[p + 1] * dt;
      P[p + 2] += V[p + 2] * dt;
      if (P[p + 1] < L[p + 3] + 0.01 && V[p + 1] < 0) {
        if (kind === 1) {
          L[p] = 0;
          continue;
        }
        P[p + 1] = L[p + 3] + 0.01;
        V[p + 1] *= -0.42;
        V[p] *= 0.8;
        V[p + 2] *= 0.8;
      }
      const o = m++ * FS,
        u = L[p] / L[p + 1],
        // the eye smears a moving light over about a fiftieth of a second
        t = kind === 1 ? 0.009 : 0.022;
      O[o] = P[p];
      O[o + 1] = P[p + 1];
      O[o + 2] = P[p + 2];
      O[o + 3] = P[p + 3];
      if (kind === 2) {
        const T = this.T,
          l = -(1.25 - 0.5 * u);
        O[o + 4] = T[i * 3] * l;
        O[o + 5] = T[i * 3 + 1] * l;
        O[o + 6] = T[i * 3 + 2] * l;
      } else {
        O[o + 4] = V[p] * t;
        O[o + 5] = V[p + 1] * t;
        O[o + 6] = V[p + 2] * t;
      }
      O[o + 7] = kind === 1 ? 0.4 : kind === 2 ? -1 : 0; // light adds, water covers
      // a spark starts yellow-white and cools through orange to a dull red
      const g = kind === 0 ? clamp(u * 1.5, 0, 1) : 1;
      O[o + 8] = C[p];
      O[o + 9] = C[p + 1] * g;
      O[o + 10] = C[p + 2] * g * g;
      O[o + 11] = kind === 0 ? Math.min(1, u * 2.5) : Math.min(1, u * 4);
    }
    if (this.warm > 0) {
      this.warm--;
      if (!m) O.fill(0, 0, (m = 1) * FS);
    }
    this.geo.instanceCount = m;
    this.mesh.visible = m > 0;
    if (m) {
      this.ib.clearUpdateRanges();
      this.ib.addUpdateRange(0, m * FS);
      this.ib.needsUpdate = true;
    }
  }
  clear() {
    this.L.fill(0);
    this.mesh.visible = false;
  }
  dispose() {
    this.scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
  }
}

// stones, clods and crumbs: small solids that bounce, roll to a stop and lie there for a moment
export class Bits {
  constructor(scene, max) {
    this.max = max;
    this.head = 0;
    this.warm = 3; // see puffs.js
    this.scene = scene;
    const f = (k) => new Float32Array(max * k);
    this.P = f(4); // x y z size
    this.V = f(4); // vx vy vz, height of the ground
    this.R = f(4); // two angles and their speeds
    this.L = f(1);
    const g = new THREE.IcosahedronGeometry(1, 0),
      a = g.attributes.position;
    // knock the corners about so that it is a stone, not a ball
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        y = a.getY(i),
        z = a.getZ(i),
        k = 0.8 + 0.35 * Math.sin(x * 5.1 + y * 3.7) * Math.sin(z * 4.3 + y * 2.1 + 1);
      a.setXYZ(i, x * k, y * k * 0.68, z * k * 0.85);
    }
    g.computeVertexNormals();
    this.geo = g;
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    this.mesh = new THREE.InstancedMesh(g, this.mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.col = f(3);
    scene.add(this.mesh);
  }
  add(x, y, z, vx, vy, vz, size, life, cr, cg, cb, gy) {
    const i = this.head,
      p = i * 4,
      { P, V, R, col } = this;
    this.head = (i + 1) % this.max;
    P[p] = x;
    P[p + 1] = y;
    P[p + 2] = z;
    P[p + 3] = size;
    V[p] = vx;
    V[p + 1] = vy;
    V[p + 2] = vz;
    V[p + 3] = gy;
    R[p] = r() * 6;
    R[p + 1] = r() * 6;
    R[p + 2] = (r() - 0.5) * 40;
    R[p + 3] = (r() - 0.5) * 40;
    this.L[i] = life;
    const j = 0.75 + r() * 0.5;
    col[i * 3] = cr * j;
    col[i * 3 + 1] = cg * j;
    col[i * 3 + 2] = cb * j;
  }
  update(dt) {
    const { max, P, V, R, L, col } = this,
      M = this.mesh.instanceMatrix.array,
      K = this.mesh.instanceColor.array;
    let m = 0;
    for (let i = 0; i < max; i++) {
      if (L[i] <= 0) continue;
      L[i] -= dt;
      const p = i * 4;
      V[p + 1] -= 9.8 * dt;
      P[p] += V[p] * dt;
      P[p + 1] += V[p + 1] * dt;
      P[p + 2] += V[p + 2] * dt;
      const s = P[p + 3] * clamp(L[i] * 3, 0, 1),
        gy = V[p + 3] + s * 0.4;
      if (P[p + 1] < gy) {
        P[p + 1] = gy;
        if (V[p + 1] < 0) V[p + 1] *= V[p + 1] < -0.8 ? -0.36 : 0;
        const f = 1 / (1 + 5 * dt);
        V[p] *= f * 0.97;
        V[p + 2] *= f * 0.97;
        R[p + 2] *= f;
        R[p + 3] *= f;
      }
      R[p] += R[p + 2] * dt;
      R[p + 1] += R[p + 3] * dt;
      const a = Math.sin(R[p]),
        b = Math.cos(R[p]),
        c = Math.sin(R[p + 1]),
        d = Math.cos(R[p + 1]),
        o = m * 16;
      M[o] = d * s;
      M[o + 1] = 0;
      M[o + 2] = -c * s;
      M[o + 4] = a * c * s;
      M[o + 5] = b * s;
      M[o + 6] = a * d * s;
      M[o + 8] = b * c * s;
      M[o + 9] = -a * s;
      M[o + 10] = b * d * s;
      M[o + 12] = P[p];
      M[o + 13] = P[p + 1];
      M[o + 14] = P[p + 2];
      M[o + 15] = 1;
      K[m * 3] = col[i * 3];
      K[m * 3 + 1] = col[i * 3 + 1];
      K[m * 3 + 2] = col[i * 3 + 2];
      m++;
    }
    if (this.warm > 0) {
      this.warm--;
      if (!m) M.fill(0, 0, (m = 1) * 16);
    }
    const q = this.mesh;
    q.count = m;
    q.visible = m > 0;
    if (m) {
      q.instanceMatrix.clearUpdateRanges();
      q.instanceMatrix.addUpdateRange(0, m * 16);
      q.instanceMatrix.needsUpdate = true;
      q.instanceColor.clearUpdateRanges();
      q.instanceColor.addUpdateRange(0, m * 3);
      q.instanceColor.needsUpdate = true;
    }
  }
  clear() {
    this.L.fill(0);
    this.mesh.visible = false;
  }
  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.dispose();
    this.geo.dispose();
    this.mat.dispose();
  }
}
