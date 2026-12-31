// Particles, skid marks, rain, loose parts, driving line, pit crew.
import { THREE, U, clamp, rnd } from './shared.js';
import { groundHeight } from '../sim/track.js';

export class Skids {
  constructor(scene, segs) {
    this.n = segs;
    this.head = 0;
    const P = (this.P = new Float32Array(segs * 12)),
      A = (this.A = new Float32Array(segs * 4)),
      I = new Uint32Array(segs * 6),
      Q = (this.Q = new Float32Array(segs * 4));
    for (let i = 0; i < segs; i++) I.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6);
    const g = new THREE.BufferGeometry();
    this.aP = new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage);
    this.aA = new THREE.BufferAttribute(A, 1).setUsage(THREE.DynamicDrawUsage);
    this.aQ = new THREE.BufferAttribute(Q, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aP);
    g.setAttribute('aA', this.aA);
    g.setAttribute('aQ', this.aQ);
    g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      uniforms: { uHdr: U.uHdr },
      vertexShader:
        'attribute float aA,aQ; varying float vA,vQ; void main(){ vA=aA; vQ=aQ; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader:
        // blending in linear light needs more cover for the same darkness
        'varying float vA,vQ; uniform float uHdr; void main(){ vec3 c=vQ>.5?vec3(.13,.095,.06):vec3(.012); gl_FragColor=vec4(c,mix(vA,1.-pow(1.-min(vA,1.),2.),uHdr));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.last = [null, null, null, null];
  }
  mark(i, x, y, z, lx, lz, w, a, dirt) {
    const L = this.last[i];
    if (a < 0.03) {
      this.last[i] = null;
      return;
    }
    const c = [x + (lx * w) / 2, y + 0.012, z + (lz * w) / 2, x - (lx * w) / 2, y + 0.012, z - (lz * w) / 2];
    if (!L) {
      this.last[i] = { c, a, x, z };
      return;
    }
    const d = Math.hypot(x - L.x, z - L.z);
    if (d < 0.32) return;
    if (d > 6) {
      this.last[i] = { c, a, x, z };
      return;
    }
    const h = this.head;
    this.head = (h + 1) % this.n;
    this.P.set(L.c, h * 12);
    this.P.set(c, h * 12 + 6);
    this.A.set([L.a, L.a, a, a], h * 4);
    this.Q.fill(dirt ? 1 : 0, h * 4, h * 4 + 4);
    this.aP.needsUpdate = this.aA.needsUpdate = this.aQ.needsUpdate = true;
    this.last[i] = { c, a, x, z };
  }
  clear() {
    this.A.fill(0);
    this.aA.needsUpdate = true;
    this.last = [null, null, null, null];
  }
}

export class Rain {
  constructor(scene, n) {
    const g = new THREE.BufferGeometry(),
      P = new Float32Array(n * 6),
      E = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = rnd(),
        y = rnd(),
        z = rnd();
      P.set([x, y, z, x, y, z], i * 6);
      E[i * 2 + 1] = 1;
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aE', new THREE.BufferAttribute(E, 1));
    this.u = {
      uT: { value: 0 },
      uC: { value: new THREE.Vector3() },
      uV: { value: new THREE.Vector3() },
      uA: { value: 0 },
      uB: { value: 1 },
      uWind: { value: new THREE.Vector2() },
      uNight: U.uNight,
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float aE; uniform float uT; uniform vec3 uC,uV; uniform vec2 uWind; varying float vA; void main(){ vec3 B=vec3(26.,16.,26.); vec3 f=vec3(uWind.x,-9.5,uWind.y); vec3 p=position*B+f*uT; p=mod(p-uC+B*.5,B)-B*.5; vec3 rel=f-uV; p+=uC-rel*aE*.021; vec4 mv=viewMatrix*vec4(p,1.); vA=(1.-aE*.8)*smoothstep(.4,2.,-mv.z)*smoothstep(15.,5.,-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader:
        'varying float vA; uniform float uA,uNight; void main(){ gl_FragColor=vec4(mix(vec3(.46,.55,.65),vec3(.22,.28,.38),uNight),vA*uA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    this.mesh = new THREE.LineSegments(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    scene.add(this.mesh);
    this.n = n;
  }
  update(t, cam, vel, rain, w) {
    this.mesh.visible = rain > 0.01;
    this.u.uT.value = t % 400;
    this.u.uC.value.copy(cam);
    this.u.uV.value.lerp(vel, 0.4);
    this.u.uA.value = 0.16 + 0.24 * rain;
    this.u.uWind.value.set(w.windX * 0.6, w.windZ * 0.6);
    this.mesh.geometry.setDrawRange(0, Math.floor(this.n * clamp(rain * 1.05, 0, 1)) * 2);
  }
}

// pieces that came off the car
export class Debris {
  constructor(scene, track, world) {
    this.scene = scene;
    this.t = track;
    this.list = [];
    this.loc = { i: 0, d: 0, lat: 0, s: 0 };
  }
  // own: the geometry was made for this piece and goes with it
  add(obj, vel, spin, r, own) {
    obj.updateMatrixWorld(true);
    this.scene.attach(obj);
    this.list.push({ o: obj, v: vel, w: spin, r, i: -1, rest: 0, own });
    if (this.list.length > 60) this.drop(this.list.shift());
  }
  chip(x, y, z, vx, vy, vz, mat) {
    const s = 0.07 + Math.random() * Math.random() * 0.3,
      m = new THREE.Mesh((this.shards ||= [1, 2, 3, 4].map(shard))[(Math.random() * 4) | 0], mat);
    m.scale.set(s * (0.7 + Math.random() * 0.6), s, s);
    m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    m.position.set(x, y, z);
    this.scene.add(m);
    this.list.push({
      o: m,
      v: [vx, vy, vz],
      w: [Math.random() * 20 - 10, Math.random() * 20 - 10, Math.random() * 20 - 10],
      r: 0.02,
      i: -1,
      rest: 0,
      chip: true,
    });
    if (this.list.length > 60) this.drop(this.list.shift());
  }
  update(dt) {
    const t = this.t,
      L = this.loc;
    for (const d of this.list) {
      if (d.rest > 0.6) continue;
      const o = d.o,
        p = o.position;
      d.v[1] -= 9.81 * dt;
      p.x += d.v[0] * dt;
      p.y += d.v[1] * dt;
      p.z += d.v[2] * dt;
      t.locate(p.x, p.z, d.i, L);
      d.i = L.i;
      const W = L.lat > 0 ? t.wallL[L.i] : t.wallR[L.i];
      if (Math.abs(L.lat) > W) {
        const sg = Math.sign(L.lat),
          nx = t.tz[L.i] * sg,
          nz = -t.tx[L.i] * sg,
          vn = d.v[0] * nx + d.v[2] * nz;
        if (vn > 0) {
          d.v[0] -= nx * vn * 1.4;
          d.v[2] -= nz * vn * 1.4;
        }
        p.x -= nx * (Math.abs(L.lat) - W);
        p.z -= nz * (Math.abs(L.lat) - W);
      }
      const g = groundHeight(t, L.i, L.d, clamp(L.lat, -W, W)) + d.r;
      if (p.y < g) {
        p.y = g;
        if (d.v[1] < 0) d.v[1] *= -0.38;
        const f = Math.exp(-(d.wheel ? 0.55 : 2.6) * dt);
        d.v[0] *= f;
        d.v[2] *= f;
        for (let k = 0; k < 3; k++) d.w[k] *= Math.exp(-2.2 * dt);
        if (Math.hypot(...d.v) < 0.5) d.rest += dt;
      }
      const w = Math.hypot(...d.w);
      if (w > 0.01) {
        this.q ||= new THREE.Quaternion();
        this.ax ||= new THREE.Vector3();
        this.q.setFromAxisAngle(this.ax.set(...d.w).multiplyScalar(1 / w), w * dt);
        o.quaternion.premultiply(this.q);
      }
    }
  }
  clear() {
    for (const d of this.list) this.drop(d);
    this.list = [];
  }
  drop(d) {
    this.scene.remove(d.o);
    if (d.own) d.o.traverse((o) => o.geometry?.dispose());
  }
  dispose() {
    this.clear();
    this.shards?.forEach((g) => g.dispose());
    this.shards = null;
  }
}
// a torn piece of bodywork: a sheet with a ragged outline, bent and with one corner folded over
function shard(seed) {
  let h = seed * 7919;
  const r = () => (h = (h * 16807) % 2147483647) / 2147483647,
    n = 9,
    bend = 0.5 + r() * 0.9,
    fold = r() * 6.28,
    P = [],
    rim = [],
    lift = (x, z) => {
      const e = Math.max(0, x * Math.cos(fold) + z * Math.sin(fold) - 0.22);
      return x * x * bend + e * 1.3 + z * x * 0.3;
    },
    at = (x, z) => [x, lift(x, z), z];
  for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.55) / n) * Math.PI * 2,
      d = (i % 2 ? 0.34 : 0.56) * (0.75 + r() * 0.5);
    rim.push([Math.cos(a) * d, Math.sin(a) * d * 0.72]);
  }
  for (let i = 0; i < n; i++) {
    const a = rim[i],
      b = rim[(i + 1) % n],
      t = [at(0, 0), at(...b), at(...a)];
    P.push(...t.flat(), ...[t[0], t[2], t[1]].flatMap(([x, y, z]) => [x, y - 0.05, z]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

// ribbon on the racing line, coloured by how hard the reference car is braking
export class LineRibbon {
  constructor(scene, track, v) {
    const t = track,
      l = t.line,
      n = l.n,
      P = [],
      C = [],
      I = [],
      F = [];
    const g = new THREE.BufferGeometry();
    for (let i = 0; i <= n; i++) {
      const k = i % n,
        w = 0.34,
        a = (v[(k + 1) % n] ** 2 - v[k] ** 2) / 2 / l.len[k];
      const nx = l.tz[k],
        nz = -l.tx[k],
        c = a < -9 ? [0.86, 0.1, 0.06] : a < -2.5 ? [0.95, 0.66, 0.05] : [0.12, 0.62, 0.3];
      for (const s of [1, -1]) {
        P.push(l.x[k] + nx * w * s, l.y[k] + 0.03, l.z[k] + nz * w * s);
        C.push(...c);
        F.push(i);
      }
      if (i) {
        const o = (i - 1) * 2;
        I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 1));
    g.setIndex(I);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -5,
        uniforms: { uCam: U.uCam },
        vertexShader:
          'attribute vec3 aC; attribute float aF; varying vec3 vC; varying float vF,vD; uniform vec3 uCam; void main(){ vC=aC; vF=aF; vD=distance(uCam,position); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec3 vC; varying float vF,vD; void main(){ float d=fract(vF*.5); float a=smoothstep(.0,.08,d)*smoothstep(.72,.62,d); a*=smoothstep(190.,60.,vD)*smoothstep(5.,14.,vD)*.62; if(a<.01) discard; gl_FragColor=vec4(vC,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      }),
    );
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
}
