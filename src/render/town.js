// Marrow Bay: the harbour town, the sea, boats and quay.
// ctx comes from world.js:
//   t track, N samples, L length, q quality, at(s) sample index, T(x, z) land height, near(x, z) [distance, sample]
//   clear(x, z, m) true when m metres clear of every barrier, keepOut(x, z) pits and stands, isSea(x, z, d, i)
//   st: push vertex-coloured solids here, they become one draw call. put(geo, s, lat, yaw, f) places one by track position
import { THREE, U, mix, rnd, canvasTex, merge, tint, box, cyl } from './shared.js';

export function buildTown(ctx) {
  const { t, N, L, q, night, root, at, T, near, isSea, clear, keepOut, bx0, bx1, bz0, bz1, seaR, M4, Q, V, S1, Y, st } = ctx;
  const facade = (wall, frame, win) => {
    const a = [],
      w = 128,
      h = 128;
    const map = canvasTex(
      w,
      h,
      (g) => {
        g.fillStyle = wall;
        g.fillRect(0, 0, w, h);
        for (let k = 0; k < 260; k++) {
          g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},.035)`;
          g.fillRect(rnd() * w, rnd() * h, 14, 3);
        }
        for (const x of [14, 74]) {
          g.fillStyle = frame;
          g.fillRect(x, 26, 40, 74);
          g.fillStyle = win;
          g.fillRect(x + 4, 30, 32, 66);
          g.fillStyle = frame;
          g.fillRect(x + 19, 30, 2, 66);
          g.fillRect(x + 4, 58, 32, 2);
          g.fillStyle = 'rgba(0,0,0,.25)';
          g.fillRect(x - 2, 100, 44, 4);
        }
      },
      { repeat: true },
    );
    const em = canvasTex(
      256,
      256,
      (g) => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 2; y++)
          for (let x = 0; x < 4; x++)
            if (rnd() > 0.45) {
              g.fillStyle = ['#ffd58a', '#ffe9bd', '#ffc870'][Math.floor(rnd() * 3)];
              g.fillRect(x * 64 + 9, y * 128 + 30, 16, 66);
            }
      },
      { repeat: true },
    );
    em.repeat.set(0.5, 0.5);
    return new THREE.MeshStandardMaterial({
      map,
      roughness: 0.85,
      emissive: '#fff',
      emissiveMap: em,
      emissiveIntensity: night ? 0.9 : 0,
    });
  };
  const F = [
      facade('#d9c7a5', '#efe8d8', '#2a3b45'),
      facade('#c98f6b', '#efe3d0', '#26343c'),
      facade('#dcd9d0', '#8d999f', '#233640'),
      facade('#a9b8bd', '#e9ecea', '#22323b'),
    ],
    G4 = F.map(() => []),
    roofs = [];
  const bld = (x, z, y, yaw, w, d, h, f) => {
    const g = new THREE.BoxGeometry(w, h, d),
      u = g.attributes.uv;
    for (let a = 0; a < u.count; a++) {
      const face = Math.floor(a / 4),
        W = face < 2 ? d : w;
      u.setXY(a, u.getX(a) * Math.round(W / 6.4), u.getY(a) * Math.round(h / 3.4));
    }
    const I = g.index.array,
      keep = [];
    for (let a = 0; a < 6; a++) if (a !== 2 && a !== 3) for (let b = 0; b < 6; b++) keep.push(I[a * 6 + b]);
    g.setIndex(keep);
    V.set(x, y + h / 2 - 1, z);
    Q.setFromAxisAngle(Y, yaw);
    M4.compose(V, Q, S1);
    g.applyMatrix4(M4);
    G4[f].push(g);
    const r = box(w + 0.7, 0.5, d + 0.7, 0, 0, 0, f === 1 ? '#8f8a80' : f === 0 ? '#a5563d' : '#7d8488');
    V.y = y + h - 1;
    M4.compose(V, Q, S1);
    r.applyMatrix4(M4);
    roofs.push(r);
    if (rnd() > 0.5) {
      const r2 = box(w * 0.3, 2.2, d * 0.3, w * 0.15, 1.2, 0, '#8b9196');
      r2.applyMatrix4(M4);
      roofs.push(r2);
    }
  };
  const spots = [];
  const tryB = (x, z, yaw, w, d, h, f, m) => {
    const R = Math.hypot(w, d) / 2;
    for (const s of spots) if (Math.hypot(s[0] - x, s[1] - z) < (s[2] + R) * 0.86) return;
    const [dn, k] = near(x, z);
    if (isSea(x, z, dn, k)) return;
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const [a, b] of [
      [0, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const px = x + ((a * w) / 2) * c + ((b * d) / 2) * s,
        pz = z - ((a * w) / 2) * s + ((b * d) / 2) * c;
      if (!clear(px, pz, m) || keepOut(px, pz)) return;
    }
    spots.push([x, z, R]);
    bld(x, z, T(x, z), yaw, w, d, h, f);
  };
  for (let s = 0; s < L; s += 7)
    for (const sg of [1, -1]) {
      const i = at(s),
        W = sg > 0 ? t.wallL : t.wallR,
        w = 11 + rnd() * 5,
        d = 13 + rnd() * 12,
        lat = sg * (W[i] + 6.5 + w / 2 + rnd() * 2);
      tryB(t.x[i] + t.tz[i] * lat, t.z[i] - t.tx[i] * lat, Math.atan2(t.tx[i], t.tz[i]), w, d, 9 + rnd() * 15, Math.floor(rnd() * 4), 4.5);
    }
  for (let k = 0; k < q.trees * 0.9; k++) {
    const x = mix(bx0 - 300, bx1 + 260, rnd()),
      z = mix(bz0 - 300, bz1 + 300, rnd());
    tryB(x, z, Math.floor(rnd() * 8) * 0.4, 16 + rnd() * 14, 16 + rnd() * 16, 12 + rnd() * rnd() * 52, Math.floor(rnd() * 4), 8);
    if (spots.length > (q.level > 0 ? 520 : 300)) break;
  }
  G4.forEach((g, k) => {
    if (g.length) {
      const m = new THREE.Mesh(merge(g), F[k]);
      m.castShadow = q.level > 0;
      m.receiveShadow = true;
      root.add(m);
    }
  });
  st.push(...roofs);
  // sea
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000),
    new THREE.MeshStandardMaterial({ color: '#1d4350', roughness: 0.16, metalness: 0.1 }),
  );
  sea.rotation.x = -Math.PI / 2;
  let ymin = 1e9;
  for (let i = 0; i < N; i++) ymin = Math.min(ymin, t.y[i]);
  sea.position.y = ymin - 3.2;
  sea.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWp; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uCam;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{ vec2 p=vWp.xz; float t=uTime; vec2 a=texture2D(uNoise,p*.021+vec2(t*.006,t*.004)).gb-.5, b=texture2D(uNoise,p*.063-vec2(t*.011,-t*.006)).gb-.5; float f=1./(1.+distance(uCam,vWp)*.004); normal=normalize(normal+(viewMatrix*vec4((a.x+b.x)*.5*f,0.,(a.y+b.y)*.5*f,0.)).xyz); }`,
      );
  };
  root.add(sea);
  // boats and quay furniture
  for (let k = 0; k < 46; k++) {
    const s = mix(seaR[0] + 60, seaR[1] - 60, rnd()),
      i = at(s),
      lat = -(t.wallR[i] + 34 + rnd() * rnd() * 150),
      x = t.x[i] + t.tz[i] * lat,
      z = t.z[i] - t.tx[i] * lat,
      l = 8 + rnd() * 18;
    const hull = new THREE.BoxGeometry(l * 0.26, l * 0.16, l, 2, 1, 6),
      P = hull.attributes.position;
    for (let a = 0; a < P.count; a++) {
      const zz = P.getZ(a) / l + 0.5;
      P.setX(a, P.getX(a) * (zz > 0.5 ? 1 - (zz - 0.5) * 1.7 : 1) * (P.getY(a) < 0 ? 0.7 : 1));
    }
    hull.computeVertexNormals();
    tint(hull, ['#f2f1ec', '#e9ebea', '#1f3b57', '#f2f1ec'][k % 4]);
    const parts = [
      hull,
      box(l * 0.2, l * 0.09, l * 0.4, 0, l * 0.12, -l * 0.06, '#f6f5f0'),
      box(l * 0.18, l * 0.04, l * 0.3, 0, l * 0.13, -l * 0.02, '#22333c'),
    ];
    if (k % 3 === 0) parts.push(cyl(0.06, 0.08, l * 0.95, 5, 0, l * 0.5, 0, '#d5d8d9'));
    const g = merge(parts);
    V.set(x, sea.position.y + l * 0.05, z);
    Q.setFromAxisAngle(Y, rnd() * 6.28);
    M4.compose(V, Q, S1);
    g.applyMatrix4(M4);
    st.push(g);
  }
  {
    const c = t.corners[4],
      i = at(c.mid),
      lat = -(t.wallR[i] + 17),
      x = t.x[i] + t.tz[i] * lat,
      z = t.z[i] - t.tx[i] * lat,
      y = T(x, z);
    for (let k = 0; k < 6; k++) st.push(cyl(2.5 - k * 0.22, 2.72 - k * 0.22, 4, 18, x, y + 2 + k * 4, z, k % 2 ? '#c43224' : '#f1efe8'));
    st.push(cyl(1.9, 1.9, 0.3, 18, x, y + 24, z, '#30383d'), cyl(0.1, 1.5, 1.6, 18, x, y + 27.2, z, '#c43224'));
    const lamp = new THREE.Mesh(cyl(1.0, 1.0, 2.2, 14, x, y + 25.3, z), new THREE.MeshBasicMaterial({ color: '#fff2c4' }));
    root.add(lamp);
  }
}
