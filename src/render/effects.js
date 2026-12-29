// Particles, skid marks, rain, loose parts, driving line, pit crew.
import { THREE, U, clamp, mix, col, merge, tint, box, cyl, canvasTex, rnd } from './shared.js';
import { groundHeight, SURF } from '../sim/track.js';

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
      vertexShader:
        'attribute float aA,aQ; varying float vA,vQ; void main(){ vA=aA; vQ=aQ; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying float vA,vQ; void main(){ vec3 c=vQ>.5?vec3(.13,.095,.06):vec3(.012); gl_FragColor=vec4(c,vA);\n#include <colorspace_fragment>\n}',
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
        'varying float vA; uniform float uA,uNight; void main(){ gl_FragColor=vec4(mix(vec3(.72,.78,.84),vec3(.55,.62,.72),uNight),vA*uA); }',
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
  add(obj, vel, spin, r) {
    obj.updateMatrixWorld(true);
    this.scene.attach(obj);
    this.list.push({ o: obj, v: vel, w: spin, r, i: -1, rest: 0 });
    if (this.list.length > 60) {
      const d = this.list.shift();
      this.scene.remove(d.o);
    }
  }
  chip(x, y, z, vx, vy, vz, mat) {
    const s = 0.05 + Math.random() * 0.16,
      m = new THREE.Mesh(this.cg || (this.cg = new THREE.BoxGeometry(1, 0.06, 0.6)), mat);
    m.scale.set(s, s, s * (1 + Math.random()));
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
    if (this.list.length > 60) {
      const d = this.list.shift();
      this.scene.remove(d.o);
    }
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
    for (const d of this.list) this.scene.remove(d.o);
    this.list = [];
  }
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
          'varying vec3 vC; varying float vF,vD; void main(){ float d=fract(vF*.5); float a=smoothstep(.0,.08,d)*smoothstep(.72,.62,d); a*=smoothstep(190.,60.,vD)*smoothstep(5.,14.,vD)*.62; if(a<.01) discard; gl_FragColor=vec4(vC,a);\n#include <colorspace_fragment>\n}',
      }),
    );
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
}

// crew who wait at the box and work on the car
export class PitCrew {
  constructor(world, track, livery) {
    const t = track,
      p = t.pit,
      g = (this.g = new THREE.Group()),
      B = p.side * p.boxD;
    const pos = world.wpos(p.boxS, B, 0);
    g.position.copy(pos);
    g.rotation.y = world.yawAt(p.boxS);
    this.men = [];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.sd = p.side;
    const man = (suit, hat) => {
      const G = new THREE.Group(),
        parts = [
          box(0.34, 0.52, 0.22, 0, 1.12, 0, suit),
          box(0.14, 0.82, 0.17, 0.09, 0.42, 0, suit),
          box(0.14, 0.82, 0.17, -0.09, 0.42, 0, suit),
          tint(new THREE.SphereGeometry(0.135, 12, 9).translate(0, 1.56, 0), hat),
          box(0.2, 0.06, 0.05, 0, 1.55, 0.12, '#101316'),
        ];
      const b = new THREE.Mesh(merge(parts), mat);
      b.castShadow = true;
      G.add(b);
      const ar = new THREE.Mesh(merge([box(0.09, 0.09, 0.5, 0.2, 1.28, 0.22, suit), box(0.09, 0.09, 0.5, -0.2, 1.28, 0.22, suit)]), mat);
      G.add(ar);
      G.userData = { b, ar };
      g.add(G);
      return G;
    };
    const S = -p.side; // open side of the lane
    for (const [z, x] of [
      [1.42, 1],
      [1.42, -1],
      [-1.28, 1],
      [-1.28, -1],
    ]) {
      const m = man(livery.base, livery.a);
      m.userData.work = [x * 1.45, z];
      m.userData.idle = [p.side * 2.6, z * 1.5 + x * 0.5];
      this.men.push(m);
      const w = new THREE.Mesh(cyl(0.34, 0.34, 0.3, 18, 0, 0, 0, '#17181a'), mat);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.36, 0.42);
      m.add(w);
      m.userData.wheel = w;
    }
    {
      const m = man('#24303a', livery.a);
      m.userData.work = [0, 3.0];
      m.userData.idle = [p.side * 2.4, 3.6];
      m.userData.face = Math.PI;
      m.userData.board = new THREE.Mesh(
        merge([cyl(0.02, 0.02, 1.5, 6, 0, 1.4, 0.45, '#cfd3d5'), box(0.55, 0.42, 0.03, 0, 2.2, 0.45, '#c12a1d')]),
        mat,
      );
      m.add(m.userData.board);
      this.lolly = m;
      this.men.push(m);
    }
    {
      const m = man(livery.base, '#101316');
      m.userData.work = [p.side * 1.35, -1.75];
      m.userData.idle = [p.side * 3.0, -2.6];
      const h = new THREE.Mesh(merge([cyl(0.05, 0.05, 0.9, 8, 0, 0, 0, '#a8231a')]), mat);
      h.rotation.x = Math.PI / 2;
      h.position.set(0, 0.95, 0.5);
      m.add(h);
      this.fuel = m;
      this.men.push(m);
    }
    world.root.add(g);
    this.k = 0;
    this.update(0, null);
  }
  update(dt, P) {
    const on = P && P.state === 'service',
      near = P && P.inLane && P.state === 'none',
      want = on ? 1 : near ? 0.35 : 0;
    this.k += clamp(want - this.k, -dt * 1.6, dt * 2.4);
    const t = on ? P.t - P.penalty : 0;
    this.men.forEach((m, i) => {
      const u = m.userData,
        k = i === 4 ? (near || on ? 1 : 0) : on ? this.k : 0;
      u.c = u.c === undefined ? 0 : u.c + clamp(k - u.c, -dt * 1.8, dt * 2.6);
      const [ax, az] = u.idle,
        [bx, bz] = u.work;
      m.position.set(mix(ax, bx, u.c), 0, mix(az, bz, u.c));
      m.rotation.y = i === 4 ? Math.PI : Math.atan2((i < 4 ? -Math.sign(bx) : -this.sd) * (0.2 + u.c), 0.35 * (1 - u.c));
      const busy = i < 4 && on && t < P.times.tyres;
      u.b.scale.y = u.ar.scale.y = busy ? 0.62 : 1;
      u.ar.position.y = busy ? Math.sin(performance.now() * 0.03 + i) * 0.03 : 0;
      if (u.wheel) u.wheel.visible = !on || t < P.times.tyres * 0.45 + 0.2 || t > P.times.tyres * 0.7;
    });
    this.fuel.visible = true;
  }
}
