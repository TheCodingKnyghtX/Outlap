// Smoke, dust, spray, sparks: the particle system and the rules that feed it.
import { THREE, U, clamp } from './shared.js';

export class Particles {
  constructor(scene, max) {
    this.max = max;
    this.n = 0;
    this.head = 0;
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('uv', q.attributes.uv);
    this.P = new Float32Array(max * 4);
    this.C = new Float32Array(max * 4);
    this.V = new Float32Array(max * 3);
    this.L = new Float32Array(max * 5); // life, maxLife, grow, drag, gravity
    this.aP = new THREE.InstancedBufferAttribute(this.P, 4).setUsage(THREE.DynamicDrawUsage);
    this.aC = new THREE.InstancedBufferAttribute(this.C, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aP', this.aP);
    g.setAttribute('aC', this.aC);
    g.instanceCount = max;
    const m = (this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uFog: { value: new THREE.Color() }, uLight: { value: 1 } },
      vertexShader:
        'attribute vec4 aP,aC; varying vec2 vU; varying vec4 vC; void main(){ vU=uv; vC=aC; vec4 mv=viewMatrix*vec4(aP.xyz,1.); float r=aP.x*7.+aP.z*3.; vec2 p=position.xy; p=mat2(cos(r),sin(r),-sin(r),cos(r))*p; mv.xy+=p*aP.w; mv.z+=aP.w*.25; gl_Position=projectionMatrix*mv; if(aC.a<.003) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader:
        'varying vec2 vU; varying vec4 vC; uniform float uLight; void main(){ vec2 q=vU-.5; float d=length(q)*2.; float a=smoothstep(1.,.15,d); a*=a; if(vC.a>1.){ gl_FragColor=vec4(vC.rgb*2.,a*(vC.a-1.)); } else gl_FragColor=vec4(vC.rgb*uLight,a*vC.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }
  add(x, y, z, vx, vy, vz, size, grow, life, r, g, b, a, drag = 1.5, grav = 0) {
    const i = this.head;
    this.head = (i + 1) % this.max;
    const p = i * 4,
      v = i * 3,
      l = i * 5;
    this.P[p] = x;
    this.P[p + 1] = y;
    this.P[p + 2] = z;
    this.P[p + 3] = size;
    this.C[p] = r;
    this.C[p + 1] = g;
    this.C[p + 2] = b;
    this.C[p + 3] = a;
    this.V[v] = vx;
    this.V[v + 1] = vy;
    this.V[v + 2] = vz;
    this.L[l] = life;
    this.L[l + 1] = a;
    this.L[l + 2] = grow;
    this.L[l + 3] = drag;
    this.L[l + 4] = grav;
  }
  update(dt, wx, wz) {
    const { P, C, V, L } = this;
    for (let i = 0; i < this.max; i++) {
      const l = i * 5;
      if (L[l] <= 0) continue;
      const p = i * 4,
        v = i * 3;
      L[l] -= dt;
      if (L[l] <= 0) {
        C[p + 3] = 0;
        continue;
      }
      const k = Math.exp(-L[l + 3] * dt);
      V[v] = wx + (V[v] - wx) * k;
      V[v + 2] = wz + (V[v + 2] - wz) * k;
      V[v + 1] = V[v + 1] * k - L[l + 4] * dt;
      P[p] += V[v] * dt;
      P[p + 1] += V[v + 1] * dt;
      P[p + 2] += V[v + 2] * dt;
      P[p + 3] += L[l + 2] * dt;
      if (L[l + 1] <= 1) C[p + 3] = L[l + 1] * Math.min(1, L[l] * 1.6);
      else C[p + 3] = 1 + (L[l + 1] - 1) * Math.min(1, L[l] * 4);
    }
    this.aP.needsUpdate = this.aC.needsUpdate = true;
  }
  clear() {
    this.L.fill(0);
    for (let i = 3; i < this.C.length; i += 4) this.C[i] = 0;
  }
}

// G is the Game: G.fx particles, G.skids marks, G.model, G.spec, G.car, G.weather, G.lights
export function emitSparks(G, x, y, z, n, up) {
  const c = G.car,
    v = c ? c.vel : [0, 0, 0];
  for (let k = 0; k < n; k++)
    G.fx.add(
      x + (Math.random() - 0.5) * 0.3,
      y,
      z + (Math.random() - 0.5) * 0.3,
      v[0] * 0.6 + (Math.random() - 0.5) * 7,
      Math.random() * 5 * up + 0.8,
      v[2] * 0.6 + (Math.random() - 0.5) * 7,
      0.035 + Math.random() * 0.04,
      -0.03,
      0.25 + Math.random() * 0.6,
      1.5,
      0.72 + Math.random() * 0.3,
      0.25,
      1.95,
      0.6,
      9,
    );
}

// called once per drawn frame, live and in replays
export function emitEffects(G, dt, W, vel, c) {
  const w0 = G.weather,
    sp = Math.hypot(vel[0], vel[2]),
    R = G.model.root,
    r = Math.random;
  for (let i = 0; i < 4; i++) {
    const w = W[i];
    if (w.off) {
      if (w.contact && sp > 4 && r() < dt * 50) emitSparks(G, w.C[0], w.C[1] + 0.02, w.C[2], 3, 0.7);
      G.skids.last[i] = null;
      continue;
    }
    if (!w.contact) {
      G.skids.last[i] = null;
      continue;
    }
    const C = w.C,
      hard = w.surf <= 2 || w.surf === 5,
      sl = clamp((w.rho - 0.95) / 1.6, 0, 1) * clamp(w.slideV / 4, 0, 1.4);
    const wet = clamp(w.film * 4, 0, 1);
    if (hard) {
      G.skids.mark(
        i,
        C[0],
        C[1],
        C[2],
        w.lf[0],
        w.lf[2],
        w.wid * 0.82,
        clamp(sl * 0.75 * (1 - wet) * clamp(w.Fz / 3500, 0, 1), 0, 0.72),
        false,
      );
      if (wet < 0.4 && sl > 0.16 && r() < dt * 60 * sl) {
        const g = 0.8;
        G.fx.add(
          C[0],
          C[1] + 0.15,
          C[2],
          vel[0] * 0.22 + (r() - 0.5) * 2,
          0.7 + r(),
          vel[2] * 0.22 + (r() - 0.5) * 2,
          0.45,
          2.6 + r() * 2,
          1.1 + r() * 1.3,
          g,
          g,
          g * 1.02,
          0.2 + 0.3 * sl,
          1.7,
          -0.25,
        );
      }
      if (wet > 0.05 && sp > 9 && r() < dt * (w.front ? 26 : 60) * wet * clamp(sp / 35, 0.2, 1.3))
        G.fx.add(
          C[0] - w.fw[0] * 0.3,
          C[1] + 0.12,
          C[2] - w.fw[2] * 0.3,
          vel[0] * 0.48 + (r() - 0.5) * 3,
          1.2 + sp * 0.045 * r(),
          vel[2] * 0.48 + (r() - 0.5) * 3,
          0.6,
          4.2 + r() * 3,
          0.8 + r() * 0.9,
          0.56,
          0.6,
          0.64,
          0.055 + 0.07 * wet,
          1.6,
          0.6,
        );
    } else {
      G.skids.mark(i, C[0], C[1], C[2], w.lf[0], w.lf[2], w.wid * 0.9, sp > 1.5 ? 0.42 : 0, true);
      if (sp > 5 && r() < dt * 48 * clamp(sp / 18, 0, 1.4)) {
        const g = w.surf === 4,
          k = wet || w0.wetness > 0.3 ? 0.45 : 1;
        G.fx.add(
          C[0],
          C[1] + 0.1,
          C[2],
          vel[0] * 0.35 + (r() - 0.5) * 3,
          1.4 + r() * 2,
          vel[2] * 0.35 + (r() - 0.5) * 3,
          0.4,
          2.8 * k + r() * 2,
          1 + r() * 1.3,
          g ? 0.62 : 0.46,
          g ? 0.54 : 0.4,
          g ? 0.42 : 0.27,
          (g ? 0.42 : 0.22) * k + 0.05,
          1.5,
          0.3,
        );
        if (g)
          for (let q = 0; q < 2; q++)
            G.fx.add(
              C[0],
              C[1] + 0.05,
              C[2],
              vel[0] * 0.5 + (r() - 0.5) * 6,
              2 + r() * 4,
              vel[2] * 0.5 + (r() - 0.5) * 6,
              0.05 + r() * 0.05,
              0,
              0.7,
              0.45,
              0.39,
              0.3,
              0.95,
              0.2,
              10,
            );
      }
    }
    G.model.wheels[i].userData.disc.emissiveIntensity = clamp((w.Tb - 420) / 380, 0, 1.6);
  }
  G.model.M.tail.emissiveIntensity = c.input.brake > 0.04 ? 3.4 : G.lights ? 1.0 : 0.3;
  G.model.M.rainL.emissiveIntensity = w0.wetness > 0.15 || c.pitLimiter ? ((U.uTime.value * 4) % 1 < 0.5 ? 4 : 0.2) : 0;
  if (c.engHealth < 0.75 || c.engHeat > 122) {
    if (r() < dt * 26 * (1.1 - c.engHealth)) {
      const p = G.v[3].set(0, 0.8, G.spec.id === 'formula' ? -1.2 : 1.7).applyMatrix4(R.matrixWorld);
      const g = c.engHealth < 0.45 ? 0.12 : 0.55;
      G.fx.add(p.x, p.y, p.z, vel[0] * 0.3, 1.6, vel[2] * 0.3, 0.4, 2.4, 2, g, g, g, 0.35, 1.2, -0.5);
    }
  }
}

// flame out of the exhaust on the overrun
export function emitPop(G) {
  const m = G.model,
    e = m.exhaust;
  if (!e || G.state !== 'drive') return;
  const s = e[Math.random() < 0.5 ? 0 : 1],
    p = G.v[3].set(...s).applyMatrix4(m.root.matrixWorld),
    c = G.car;
  G.fx.add(p.x, p.y, p.z, c.vel[0] * 0.92, 0.2, c.vel[2] * 0.92, 0.16, 1.4, 0.07, 1.4, 0.62, 0.22, 1.85, 0.5, 0);
}
