// Soft puffs: motion, wake, depth sorting and the lit shader. One draw call, drawn after the scene (or in post's
// half-size pass), so this file never needs the scene's own depth buffer.
import { THREE, U, clamp } from '../shared.js';
import { puffTextures, COLS, ROWS } from './volume.js';
import { SunMap } from './sunmap.js';

const F = 20; // floats per puff on the card
const r = Math.random;
const between = (a) => a[0] + (a[1] - a[0]) * r();
// a uniform that sky.js provides once it has one; a plain stand-in until then
export const shared = (k, v) => U[k] || (U[k] = { value: v });

export class Puffs {
  constructor(max, level) {
    this.max = max;
    this.level = level;
    this.head = 0;
    this.alive = 0;
    this.load = 0;
    this.thin = 1; // below 1 when the screen is filling up: emitters lay fewer puffs, and each is denser and larger
    this.warm = 3; // frames in which one invisible puff is drawn, so that the card has everything ready before the first slide
    const f = (k) => new Float32Array(max * k);
    this.P = f(4); // x y z radius
    this.V = f(4); // vx vy vz spin
    this.L = f(4); // age, life, drag, lift
    this.S = f(4); // first radius, last radius, growth rate, opacity
    this.C = f(4); // r g b, height of the ground below
    this.M = f(4); // rotation, atlas tile, softness, how much the car's wake moves it
    this.N = f(4); // direction from the middle of the trail, turbulence
    this.E = f(4); // break-up at birth and at the end, stretch, fade-in time
    this.D = f(4); // drawn longer along the road by the speed it was laid at (x, z); opacity left when spread wide
    this.ex = this.ez = 0;
    this.span = 1; // life of the kinds marked quick
    this.key = new Uint8Array(max);
    this.cnt = new Uint32Array(257);
    this.ord = new Uint16Array(max);
    this.wake = { on: false, x: 0, y: 0, z: 0, fx: 0, fz: 1, vx: 0, vz: 0, v: 0, swirl: 0, half: 0.8 };
    this.scene = new THREE.Scene();
    const T = puffTextures(level === 0);
    const ib = (this.ib = new THREE.InstancedInterleavedBuffer(new Float32Array(max * F), F).setUsage(THREE.DynamicDrawUsage)),
      g = (this.geo = new THREE.InstancedBufferGeometry()),
      k = Math.SQRT2 - 1;
    // eight sides that just hold the round puff: a fifth less area to shade than a square
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([1, k, 0, k, 1, 0, -k, 1, 0, -1, k, 0, -1, -k, 0, -k, -1, 0, k, -1, 0, 1, -k, 0], 3),
    );
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
    ['aP', 'aQ', 'aC', 'aV', 'aN'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      defines: level > 1 ? { FINE: 1, SELF: 1 } : level ? { FINE: 1 } : {},
      uniforms: {
        tA: { value: T.a },
        tB: { value: T.b },
        tN: { value: T.noise },
        uNear: { value: new THREE.Vector3(1, 3, 0) }, // fade-in distances, and how much to clear above the car's roof
        uTime: U.uTime,
        uSunDir: shared('uSunDir', new THREE.Vector3(0, 1, 0)),
        uSunCol: shared('uSunCol', new THREE.Color(3, 3, 3)),
        uSkyCol: shared('uSkyCol', new THREE.Color(0.6, 0.7, 0.8)),
        uGndCol: shared('uGndCol', new THREE.Color(0.3, 0.3, 0.3)),
        uFogCol: shared('uFogCol', new THREE.Color(0.7, 0.75, 0.8)),
        uFogDen: shared('uFogDen', 0),
        uDepth: shared('uDepth', null),
        uDepthOn: shared('uDepthOn', 0),
        uSmokeMap: shared('uSmokeMap', null),
        uSmokeMat: shared('uSmokeMat', new THREE.Matrix4()),
        uSmokeOn: shared('uSmokeOn', 0),
        uFxRes: shared('uFxRes', new THREE.Vector2(1, 1)),
        // the car's own lamps: where, and which way it points
        uTailP: { value: new THREE.Vector3() },
        uTailC: { value: new THREE.Color(0, 0, 0) },
        uHeadP: { value: new THREE.Vector3() },
        uHeadC: { value: new THREE.Color(0, 0, 0) },
        uAhead: { value: new THREE.Vector3(0, 0, 1) },
      },
      vertexShader: `
        attribute vec4 aP, aQ, aC, aV, aN;
        uniform vec3 uSunDir, uTailP, uTailC, uHeadP, uHeadC, uAhead; uniform vec3 uNear; uniform float uTime, uFogDen;
        varying vec2 vT; varying vec3 vL, vU, vW, vC; varying vec4 vD; varying vec3 vS, vE;
        void main(){
          vec3 c = aP.xyz;
          // slow rolling of the whole body of smoke: neighbours move together, so it stays one cloud
          c += aN.w * vec3(sin(c.y*1.7+c.z*.9+uTime*1.3), .6*sin(c.x*1.1+c.z*1.4+uTime*1.1), sin(c.y*1.5-c.x*.8+uTime*1.2));
          vec4 mv = viewMatrix * vec4(c, 1.);
          float s = sin(aQ.x), k = cos(aQ.x), flip = aQ.y < 0. ? -1. : 1.;
          vec2 p = vec2(position.x * flip, position.y);
          mat2 R = mat2(k, s, -s, k);
          vec2 q = R * p;
          // stretch along the way it moves across the picture
          vec2 st = (mat3(viewMatrix) * aV.xyz).xy; float sl = length(st);
          if (sl > .001) q += st * (dot(q, st) / sl) / max(aP.w, .05);
          mv.xy += q * aP.w;
          vW = c + (vec4(mv.xyz - (viewMatrix * vec4(c, 1.)).xyz, 0.) * viewMatrix).xyz;
          vec3 l = mat3(viewMatrix) * uSunDir, u = mat3(viewMatrix) * vec3(0., 1., 0.);
          vL = vec3(l.xy * R, l.z); vU = vec3(u.xy * R, u.z); vL.x *= flip; vU.x *= flip;
          float t = abs(aQ.y) - 1.;
          vT = (vec2(mod(t, ${COLS}.), floor(t / ${COLS}.)) + (position.xy * .5 + .5) * .97 + .015) / vec2(${COLS}., ${ROWS}.);
          vC = aC.rgb;
          float z = -mv.z;
          vD = vec4(aQ.z * smoothstep(uNear.x, uNear.y, z - aP.w * .35) * (1. - uNear.z * smoothstep(1., 1.9, vW.y - aC.w)), aQ.w, z, aC.w);
          // where the puff sits in the trail: outside towards the sun is bright, the far side and the underside are not
          float side = dot(aN.xyz, uSunDir);
          vS = vec3(mix(.45, 1.1, smoothstep(-.9, .7, side)), mix(.62, 1.15, smoothstep(-.1, 1.3, vW.y - aC.w)), aV.w);
          vS.x *= mix(.72, 1.06, smoothstep(-.1, 1.4, vW.y - aC.w));
          #ifdef SELF
            vS.x = mix(vS.x, 1., .7); // the map from the sun knows better
          #endif
          // light that comes through the smoke when looking towards the sun
          vec3 e = normalize(vW - cameraPosition);
          vS.x *= .86 + .75 * pow(max(dot(e, uSunDir), 0.), 5.);
          // red glow round the tail, white beams ahead; both show most in smoke between the lamp and the eye
          vec3 t1 = vW - uTailP; float t2 = dot(t1, t1);
          vE = uTailC * (.35 + .65 * smoothstep(-.6, .5, -dot(t1, uAhead) / sqrt(t2 + .1))) / (.3 + t2 * (1. + t2));
          vec3 h1 = vW - uHeadP; float h2 = dot(h1, h1), h3 = dot(h1, uAhead) / sqrt(h2 + .01);
          vE += uHeadC * smoothstep(.88, .985, h3) * (.4 + .9 * pow(max(-dot(e, uAhead), 0.), 4.)) / (4. + h2 * .12);
          gl_Position = projectionMatrix * mv;
          if (vD.x < .003) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `
        precision highp sampler3D;
        uniform sampler2D tA, tB, uDepth; uniform sampler3D tN;
        uniform vec3 uSunCol, uSkyCol, uGndCol, uFogCol; uniform vec2 uFxRes; uniform float uTime, uFogDen, uDepthOn;
        varying vec2 vT; varying vec3 vL, vU, vW, vC; varying vec4 vD; varying vec3 vS, vE;
        #ifdef SELF
          uniform sampler2D uSmokeMap; uniform mat4 uSmokeMat; uniform float uSmokeOn;
          // how much sun gets through the smoke in front of this point; part of it always arrives, scattered
          float through(vec3 w){
            vec3 q = (uSmokeMat * vec4(w, 1.)).xyz; vec4 m = texture2D(uSmokeMap, q.xy); float t = clamp(q.z, 0., 1.) * 4.;
            float od = t < 1. ? m.g * t : t < 2. ? mix(m.g, m.b, t - 1.) : t < 3. ? mix(m.b, m.a, t - 2.) : mix(m.a, m.r, t - 3.);
            return .3 + 1.2 * exp(-2.6 * od);
          }
        #endif
        // lit from direction l; part of the light is even, or every puff would stand out as its own ball
        float six(vec3 l, vec3 a, vec3 b){ vec3 p = max(l, 0.), n = max(-l, 0.); return .42 + .46 * (dot(p * p, a) + dot(n * n, b)); }
        void main(){
          vec4 a = texture2D(tA, vT);
          float d = a.a;
          #ifdef FINE
            // read in world space, so the torn edges run on from one puff into the next
            float n = texture(tN, vW * .21 + vec3(0., -uTime * .06, 0.)).r;
            n = n * .5 + texture(tN, vW * .63 + n * .3 + vec3(uTime * .04, 0., 0.)).r * .3 + texture(tN, vW * 1.9 + n * .5).r * .2;
            float w = max(.1, .42 + .5 * vD.y); // below 0 it is still whole and dense
            d = d * (1. + w) - (1. - n) * w;
          #endif
          d = max(d, 0.); d *= .45 + .55 * d; // a long thin rim instead of an outline
          float cut = max(vD.y, 0.) * .3, al = smoothstep(cut, cut + vS.z, d) * vD.x;
          al *= smoothstep(-.02, .3, vW.y - vD.w);
          if (al < .004) discard;
          vec4 b = texture2D(tB, vT);
          #ifdef FINE
            if (uDepthOn > .5) al *= smoothstep(0., 1., (texture2D(uDepth, gl_FragCoord.xy / uFxRes).r - vD.z + (b.a - .5) * .7) / .8);
          #endif
          float sun = vS.x;
          #ifdef SELF
            if (uSmokeOn > 0.) sun *= through(vW);
          #endif
          vec3 c = vC * (.32 * (uSunCol * six(vL, a.rgb, b.rgb) * sun + (uSkyCol * six(vU, a.rgb, b.rgb) + uGndCol * six(-vU, a.rgb, b.rgb)) * vS.y) + vE);
          float f = uFogDen * vD.z; c = mix(uFogCol, c, exp(-f * f));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * al, al);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.scene.add(this.mesh);
    this.scene.matrixWorldAutoUpdate = false;
    this.sun = level > 1 ? new SunMap(g) : null;
  }

  // K: kind (see KINDS in particles.js); pre: seconds since it really left the tyre; (nx, ny, nz): side of the trail it is on
  puff(K, x, y, z, vx, vy, vz, gy, amount, size = 1, pre = 0, nx = 0, ny = 0, nz = 0) {
    const i = this.head,
      p = i * 4,
      { P, V, L, S, C, M, N, E } = this,
      j = 1 + (r() - 0.5) * K.jit,
      t = Math.sqrt(this.thin);
    this.head = (i + 1) % this.max;
    size /= Math.sqrt(t);
    const s0 = between(K.s0) * size,
      s1 = between(K.s1) * size;
    P[p] = x;
    P[p + 1] = y;
    P[p + 2] = z;
    P[p + 3] = s0;
    V[p] = vx;
    V[p + 1] = vy;
    V[p + 2] = vz;
    V[p + 3] = (r() - 0.5) * K.spin;
    L[p] = pre;
    L[p + 1] = between(K.life) * (K.quick ? this.span : 1);
    L[p + 2] = K.drag;
    L[p + 3] = K.lift;
    S[p] = s0;
    S[p + 1] = s1;
    S[p + 2] = K.grow;
    S[p + 3] = Math.min(1, (K.a * amount) / t);
    C[p] = K.col[0] * j;
    C[p + 1] = K.col[1] * j;
    C[p + 2] = K.col[2] * j;
    C[p + 3] = gy;
    this.D[p] = this.ex * K.long;
    this.D[p + 1] = this.ez * K.long;
    this.D[p + 2] = K.thick;
    M[p] = r() * 6.283;
    M[p + 1] = (1 + (r() < K.mix ? 2 : K.row) * COLS + ((r() * COLS) | 0)) * (r() < 0.5 ? -1 : 1);
    M[p + 2] = K.soft;
    M[p + 3] = K.wake;
    N[p] = nx;
    N[p + 1] = ny;
    N[p + 2] = nz;
    N[p + 3] = K.turb;
    E[p] = K.ero[0];
    E[p + 1] = K.ero[1];
    E[p + 2] = K.stretch;
    E[p + 3] = K.fade;
    if (pre > 0) {
      P[p] += vx * pre;
      P[p + 1] += vy * pre;
      P[p + 2] += vz * pre;
    }
  }

  // near: metres from the eye where puffs begin to show, they are not even sorted closer than that
  update(dt, wx, wz, cam, near) {
    const { max, P, V, L, S, C, M, N, E, D, key, cnt, ord } = this,
      w = this.wake,
      e = cam.matrixWorld.elements,
      cx = e[12],
      cy = e[13],
      cz = e[14],
      fx = -e[8],
      fy = -e[9],
      fz = -e[10],
      th = Math.tan((cam.fov * Math.PI) / 360),
      wide = th * cam.aspect,
      hurry = this.thin < 0.7 ? 1 + (0.7 - this.thin) * 0.8 : 1;
    let m = 0,
      area = 0;
    cnt.fill(0);
    for (let i = 0; i < max; i++) {
      const p = i * 4;
      if (L[p] >= L[p + 1]) continue;
      const age = (L[p] += dt * hurry);
      if (age >= L[p + 1]) continue;
      // drag towards the air around it: the wind, or the car's wake while it is close behind
      let ax = wx,
        ay = 0,
        az = wz,
        k = 1 - 1 / (1 + L[p + 2] * dt);
      const high = clamp((P[p + 1] - C[p + 3]) / 0.6, 0.15, 1);
      ax *= high;
      az *= high;
      if (w.on && M[p + 3] > 0 && age < 1.6) {
        const dx = P[p] - w.x,
          dz = P[p + 2] - w.z,
          back = -(dx * w.fx + dz * w.fz);
        if (back > -1 && back < 16) {
          const lat = dx * w.fz - dz * w.fx,
            h = P[p + 1] - w.y,
            pull = M[p + 3] * Math.exp(-Math.max(0, back) / 5) * Math.exp(-(lat * lat) / 2.2) * clamp(1.6 - h, 0, 1);
          // two swirls: up in the middle, out at the top, down outside
          const a = lat - w.half,
            b = lat + w.half,
            hh = h - 0.75,
            ia = 1 / (a * a + hh * hh + 0.35),
            ib = 1 / (b * b + hh * hh + 0.35),
            g = w.swirl * M[p + 3] * Math.exp(-Math.max(0, back - 2) / 9),
            vl = g * hh * (ia - ib),
            vu = g * (b * ib - a * ia);
          ax += w.vx * 0.55 * pull + w.fz * vl;
          az += w.vz * 0.55 * pull - w.fx * vl;
          ay = vu;
          k = 1 - 1 / (1 + (L[p + 2] + 3 * pull + Math.min(3, g)) * dt);
        }
      }
      V[p] += (ax - V[p]) * k;
      V[p + 1] += (ay - V[p + 1]) * k + L[p + 3] * dt;
      V[p + 2] += (az - V[p + 2]) * k;
      const x = (P[p] += V[p] * dt),
        z = (P[p + 2] += V[p + 2] * dt);
      let y = (P[p + 1] += V[p + 1] * dt);
      const s = (P[p + 3] = S[p] + (S[p + 1] - S[p]) * (1 - Math.exp(-S[p + 2] * age))),
        low = C[p + 3] + s * 0.25;
      if (y < low) {
        y = P[p + 1] = low;
        if (V[p + 1] < 0) V[p + 1] *= 0.3;
      }
      M[p] += V[p + 3] * dt;
      const d = (x - cx) * fx + (y - cy) * fy + (z - cz) * fz;
      if (d - s * 0.35 < near || d > 420) continue;
      const q = 255 - (((255 * (d + 4)) / (d + 28)) | 0);
      key[i] = q;
      cnt[q + 1]++;
      ord[m++] = i;
      // how much of the picture it covers, counting only the part inside the frame
      if (d > 0.3) {
        const X = (x - cx) * e[0] + (y - cy) * e[1] + (z - cz) * e[2],
          Y = (x - cx) * e[4] + (y - cy) * e[5] + (z - cz) * e[6],
          a = d * wide,
          b = d * th,
          u = Math.min(a, X + s) - Math.max(-a, X - s),
          v = Math.min(b, Y + s) - Math.max(-b, Y - s);
        if (u > 0 && v > 0) area += (0.2 * u * v) / (a * b);
      }
    }
    for (let i = 0; i < 256; i++) cnt[i + 1] += cnt[i];
    const O = this.ib.array;
    for (let j = 0; j < m; j++) {
      const i = ord[j],
        p = i * 4,
        o = cnt[key[i]]++ * F,
        u = L[p] / L[p + 1],
        s = P[p + 3];
      O[o] = P[p];
      O[o + 1] = P[p + 1];
      O[o + 2] = P[p + 2];
      O[o + 3] = s;
      O[o + 4] = M[p];
      O[o + 5] = M[p + 1];
      // the same smoke spread over a bigger puff is thinner
      O[o + 6] = S[p + 3] * Math.min(1, L[p] / E[p + 3]) * (D[p + 2] + (1 - D[p + 2]) * Math.min(1, (S[p] + 0.35) / (s + 0.35))) * (1 - u * Math.sqrt(u));
      O[o + 7] = E[p] + (E[p + 1] - E[p]) * u;
      O[o + 8] = C[p];
      O[o + 9] = C[p + 1];
      O[o + 10] = C[p + 2];
      O[o + 11] = C[p + 3];
      const t = E[p + 2];
      O[o + 12] = V[p] * t + D[p] * s;
      O[o + 13] = V[p + 1] * t;
      O[o + 14] = V[p + 2] * t + D[p + 1] * s;
      O[o + 15] = M[p + 2] + 0.35 * u;
      O[o + 16] = N[p];
      O[o + 17] = N[p + 1];
      O[o + 18] = N[p + 2];
      O[o + 19] = N[p + 3] * Math.min(1, L[p] * 1.2);
    }
    this.alive = m;
    this.load = area;
    const lim = LIMIT[this.level],
      // area is what is left after thinning, so the aim is relative to where we are; slow, or it swings
      want = clamp((this.thin * lim) / Math.max(area, 0.01), 0.3, 1);
    this.thin += (want - this.thin) * Math.min(1, dt * (want < this.thin ? 3 : 1));
    if (this.warm > 0) {
      this.warm--;
      if (!m) O.fill(0, 0, (m = 1) * F);
    }
    this.geo.instanceCount = m;
    this.mesh.visible = m > 0;
    if (!m) shared('uSmokeOn').value = 0;
    this.sun?.fit(O, m, cx, cy, cz);
    if (m) {
      this.ib.clearUpdateRanges();
      this.ib.addUpdateRange(0, m * F);
      this.ib.needsUpdate = true;
    }
  }
  clear() {
    this.L.fill(0);
    this.alive = this.load = 0;
    this.thin = 1;
    this.geo.instanceCount = 0;
    this.mesh.visible = false;
    this.wake.on = false;
    shared('uSmokeOn').value = 0;
  }
  dispose() {
    shared('uSmokeOn').value = 0;
    this.sun?.dispose();
    this.geo.dispose();
    this.mat.dispose();
  }
}
// how many whole screens of puffs may lie on top of each other, by quality level
// (level 0 draws them at full size, the others at half, which is a quarter of the work)
const LIMIT = [6, 11, 18, 26];
