// Everything that does not move: terrain, barriers, buildings, trees.
import { THREE, U, clamp, mix, smooth, rnd, reseed, col, makeNoise, canvasTex, merge, tint, box, cyl } from './shared.js';
import { groundHeight, WALL, speedProfile } from '../sim/track.js';
import { groundMaterial, buildGround } from './ground.js';

const BRANDS = [
  ['Halden Oil', '#0e3b6b', '#f4f1e6'],
  ['Norbrook Tyres', '#f0b90b', '#17191b'],
  ['Tessel', '#f4f4f0', '#c5281c'],
  ['Ferro Brakes', '#b81d18', '#ffffff'],
  ['Kite Aero', '#1b7f86', '#ffffff'],
  ['Lumen', '#17191b', '#f5e9c8'],
  ['Pell & Rowe', '#e8e4d8', '#20452f'],
  ['Outlap', '#20303a', '#f0c419'],
];
export function buildWorld(track, scene, q, renderer) {
  reseed(track.def.street ? 4242 : 1717);
  const t = track,
    N = t.N,
    L = t.length,
    root = new THREE.Group(),
    street = !!t.def.street,
    night = q.night;
  scene.add(root);
  if (!U.uNoise.value) U.uNoise.value = makeNoise(256);
  const at = (s) => ((Math.round(s / t.ds) % N) + N) % N;
  const wpos = (s, lat, h = 0) => {
    const i = at(s);
    return new THREE.Vector3(t.x[i] + t.tz[i] * lat, groundHeight(t, i, 0, lat) + h, t.z[i] - t.tx[i] * lat);
  };
  const yawAt = (s) => {
    const i = at(s);
    return Math.atan2(t.tx[i], t.tz[i]);
  };
  const prof = speedProfile(t, {
    mass: 1400,
    CLA: 3,
    CDA: 1.2,
    muLat: 1.45,
    muLong: 1.4,
    brakeMax: 25,
    power: 390e3,
    vmax: 80,
    driveShare: 0.62,
  });

  // ---- landscape height ------------------------------------------------------
  const cs = [];
  for (let i = 0; i < N; i += 18) cs.push([t.x[i], t.z[i], t.y[i]]);
  const h2 = (x, z) => {
    const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  const vn = (x, z) => {
    const x0 = Math.floor(x),
      z0 = Math.floor(z),
      fx = x - x0,
      fz = z - z0,
      u = fx * fx * (3 - 2 * fx),
      v = fz * fz * (3 - 2 * fz);
    return mix(mix(h2(x0, z0), h2(x0 + 1, z0), u), mix(h2(x0, z0 + 1), h2(x0 + 1, z0 + 1), u), v);
  };
  const fbm = (x, z) => vn(x, z) * 0.55 + vn(x * 2.1 + 5, z * 2.1) * 0.28 + vn(x * 4.3, z * 4.3 + 9) * 0.17;
  const near = (x, z) => {
    let d = 1e18,
      k = 0;
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i],
        e = (a[0] - x) ** 2 + (a[1] - z) ** 2;
      if (e < d) {
        d = e;
        k = i;
      }
    }
    return [Math.sqrt(d), k * 18];
  };
  const seaR = t.def.street ? [t.corners[4].s1 + 20, t.corners[7].s0 + 40] : null;
  const isSea = (x, z, d, i) => {
    if (!seaR) return false;
    const s = i * t.ds;
    if (s < seaR[0] || s > seaR[1]) return false;
    const lat = (x - t.x[i]) * t.tz[i] - (z - t.z[i]) * t.tx[i];
    return lat < 0;
  };
  const T = (x, z) => {
    let w = 0,
      y = 0,
      m = 1e18,
      k = 0;
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i],
        d = (a[0] - x) ** 2 + (a[1] - z) ** 2 + 60;
      if (d < m) {
        m = d;
        k = i;
      }
      const g = 1 / (d * d);
      w += g;
      y += g * a[2];
    }
    y /= w;
    const d = Math.sqrt(m);
    if (street) {
      if (isSea(x, z, d, k * 18)) return y - 0.1 - smooth(24, 30, d) * 7.5;
      return y - 0.15 + smooth(90, 420, d) * (fbm(x * 0.006, z * 0.006) * 46);
    }
    return (
      y -
      0.35 +
      smooth(34, 170, d) * ((fbm(x * 0.0065, z * 0.0065) - 0.42) * 34) +
      smooth(160, 900, d) * (fbm(x * 0.0022 + 3, z * 0.0022) * 150 - 8) * 0.9
    );
  };
  let bx0 = 1e9,
    bx1 = -1e9,
    bz0 = 1e9,
    bz1 = -1e9;
  for (let i = 0; i < N; i++) {
    bx0 = Math.min(bx0, t.x[i]);
    bx1 = Math.max(bx1, t.x[i]);
    bz0 = Math.min(bz0, t.z[i]);
    bz1 = Math.max(bz1, t.z[i]);
  }

  // ---- materials ------------------------------------------------------------------
  const G = street ? { gA: '#55652f', gB: '#66743a', gC: '#8a8152' } : { gA: '#475a2b', gB: '#667038', gC: '#8e8250' };
  const mats = {
    asphalt: groundMaterial('asphalt'),
    pit: groundMaterial('pit'),
    runoff: groundMaterial('runoff'),
    kerb: groundMaterial('kerb', street ? { kerbA: '#1d5fa8', kerbB: '#ecebe4' } : { kerbA: '#bf2a1c', kerbB: '#ecebe4' }),
    grass: groundMaterial('grass', G),
    gravel: groundMaterial('gravel'),
    paved: groundMaterial('paved'),
  };
  // verge must not reach across a neighbouring piece of track
  const other = new Float32Array(N * 2).fill(1e3);
  for (let i = 0; i < N; i += 4) {
    let m1 = 1e3,
      m2 = 1e3;
    for (let j = 0; j < N; j += 6) {
      const da = Math.min(Math.abs(i - j), N - Math.abs(i - j)) * t.ds;
      if (da < 120) continue;
      const dx = t.x[j] - t.x[i],
        dz = t.z[j] - t.z[i],
        D = Math.hypot(dx, dz);
      if (D > 110) continue;
      const lat = dx * t.tz[i] - dz * t.tx[i];
      if (lat > 0) m1 = Math.min(m1, D);
      else m2 = Math.min(m2, D);
    }
    for (let k = 0; k < 4 && i + k < N; k++) {
      other[(i + k) * 2] = m1;
      other[(i + k) * 2 + 1] = m2;
    }
  }
  t.vergeLim = (i, sg) => {
    const o = other[i * 2 + (sg > 0 ? 0 : 1)],
      w = sg > 0 ? t.wallL[i] : t.wallR[i],
      k = t.k[i] * sg;
    let m = Math.max(1.2, o / 2 - w);
    if (k > 0.002) m = Math.min(m, Math.max(1, 0.93 / k - w));
    return m;
  };
  buildGround(t, root, mats, q, T, prof);

  // ---- terrain grid ------------------------------------------------------------------
  {
    const cell = q.terrain,
      M = street ? 420 : 560,
      x0 = bx0 - M,
      z0 = bz0 - M,
      nx = Math.ceil((bx1 - bx0 + 2 * M) / cell),
      nz = Math.ceil((bz1 - bz0 + 2 * M) / cell);
    const mk = (ax, az, w, h, c, sink) => {
      const pw = w + 1,
        ph = h + 1,
        P = new Float32Array(pw * ph * 3),
        K = new Float32Array(pw * ph * 4),
        B = new Float32Array(pw * ph),
        I = [],
        loc = { i: 0, d: 0, lat: 0, s: 0 };
      for (let j = 0; j < ph; j++)
        for (let i = 0; i < pw; i++) {
          const x = ax + i * c,
            z = az + j * c,
            o = j * pw + i;
          let y = T(x, z);
          const [d, k] = near(x, z);
          if (d < 90) {
            t.locate(x, z, k, loc);
            const w2 = loc.lat > 0 ? t.wallL[loc.i] : t.wallR[loc.i],
              e = Math.abs(loc.lat) - w2;
            if (
              Math.abs(loc.d) < 3 &&
              e < Math.min(14, t.vergeLim(loc.i, Math.sign(loc.lat) || 1)) - c * 0.72 * (street ? 0.6 : 1) &&
              e < 6
            )
              y = Math.min(y, groundHeight(t, loc.i, 0, clamp(loc.lat, -w2, w2))) - 2.2;
          }
          if (sink && x > sink[0] && x < sink[1] && z > sink[2] && z < sink[3]) y -= 40;
          P[o * 3] = x;
          P[o * 3 + 1] = y;
          P[o * 3 + 2] = z;
          K[o * 4 + 2] = 9;
          if (i < w && j < h) I.push(o, o + pw, o + 1, o + 1, o + pw, o + pw + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('aTrk', new THREE.BufferAttribute(K, 4));
      g.setAttribute('aBrk', new THREE.BufferAttribute(B, 1));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    };
    const tm = street ? mats.paved : mats.grass;
    const cx = 3,
      cz = 3; // split for culling
    for (let a = 0; a < cx; a++)
      for (let b = 0; b < cz; b++) {
        const w = Math.ceil(nx / cx),
          h = Math.ceil(nz / cz),
          m = new THREE.Mesh(mk(x0 + a * w * cell, z0 + b * h * cell, w, h, cell), tm);
        m.receiveShadow = true;
        root.add(m);
      }
    const X1 = x0 + Math.ceil(nx / cx) * cx * cell,
      Z1 = z0 + Math.ceil(nz / cz) * cz * cell,
      c2 = 62,
      R = 2300;
    root.add(
      new THREE.Mesh(
        mk(bx0 - R, bz0 - R, Math.ceil((bx1 - bx0 + 2 * R) / c2), Math.ceil((bz1 - bz0 + 2 * R) / c2), c2, [
          x0 + c2,
          X1 - c2,
          z0 + c2,
          Z1 - c2,
        ]),
        groundMaterial('grass', G),
      ),
    );
  }

  // ---- barriers ----------------------------------------------------------------------
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa1a5', metalness: 0.75, roughness: 0.48 }),
    dark = new THREE.MeshStandardMaterial({ color: '#24282b', roughness: 0.85 });
  const conc = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.88, vertexColors: true, flatShading: true });
  const wetList = [steel, conc];
  const extrude = (i0, i1, sg, W, prof2, st, colr) => {
    // prof2: [offset behind the face, height]
    const p = [],
      c = [],
      I = [],
      np = prof2.length;
    const row = (k) => {
      const i = ((k % N) + N) % N,
        w = W[i],
        y = groundHeight(t, i, 0, sg * w);
      for (const [o, h] of prof2) {
        const la = sg * (w + o);
        p.push(t.x[i] + t.tz[i] * la, y + h, t.z[i] - t.tx[i] * la);
      }
    };
    const quads = (o) => {
      for (let a = 0; a < np - 1; a++) {
        const q = o + a;
        if (sg > 0) I.push(q, q + np, q + 1, q + 1, q + np, q + np + 1);
        else I.push(q, q + 1, q + np, q + 1, q + np + 1, q + np);
      }
    };
    if (colr) {
      // separate quads so that painted blocks keep a hard edge
      for (let k = i0; k < i1; k += st) {
        const o = p.length / 3,
          i = ((k % N) + N) % N;
        row(k);
        row(Math.min(k + st, i1));
        for (let r = 0; r < 2; r++)
          for (const [, h] of prof2) {
            const q = colr(i, h);
            c.push(q.r, q.g, q.b);
          }
        quads(o);
      }
    } else {
      let r = 0;
      for (let k = i0; ; k += st) {
        const e = Math.min(k, i1);
        row(e);
        if (r) quads((r - 1) * np);
        r++;
        if (e >= i1) break;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    if (colr) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(I);
    return g;
  };
  const wbeam = [
    [0.1, 0.18],
    [0, 0.24],
    [0, 0.33],
    [0.07, 0.38],
    [0, 0.43],
    [0, 0.52],
    [0.1, 0.58],
    [0.1, 0.62],
    [0, 0.68],
    [0, 0.77],
    [0.07, 0.82],
    [0, 0.87],
    [0, 0.96],
    [0.1, 1.02],
  ];
  const cwall = [
    [0, -0.1],
    [0, 0.95],
    [0.04, 1.02],
    [0.26, 1.02],
    [0.3, 0.95],
    [0.3, -0.1],
  ];
  const wA = col('#d8d6cc'),
    wB = col(street ? '#1f5fa6' : '#b92a1e'),
    wC = col('#cfcdc3');
  const segs = []; // contiguous wall runs of one type
  for (const sg of [1, -1]) {
    const WT = sg > 0 ? t.wtL : t.wtR;
    let a = 0;
    for (let i = 1; i <= N; i++)
      if (i === N || WT[i] !== WT[a] || i - a > 260) {
        segs.push({ sg, i0: a, i1: i, type: WT[a] });
        a = i;
      }
  }
  const posts = [],
    stacks = [],
    fences = [];
  const pitS = (i, sg) => sg === t.pit.side && t.pit.center[i] !== 0 && Math.abs(t.pit.center[i]) > t.pit.laneD - 0.5;
  for (const { sg, i0, i1, type } of segs) {
    const W = sg > 0 ? t.wallL : t.wallR;
    if (type === WALL.CONCRETE) {
      if (pitS((i0 + i1) >> 1, sg) && pitS(i0 + 2, sg)) continue; // garages
      const m = new THREE.Mesh(
        extrude(i0, i1, sg, W, cwall, 2, (i, h) =>
          Math.floor((i * t.ds) / 6) % 2 && t.kerbL[i] + t.kerbR[i] > 0.4 ? wB : Math.floor((i * t.ds) / 4) % 9 === 0 ? wC : wA,
        ),
        conc,
      );
      m.geometry.computeVertexNormals();
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    } else {
      const off = type === WALL.TYRE ? 1.15 : 0,
        m = new THREE.Mesh(
          extrude(
            i0,
            i1,
            sg,
            W,
            wbeam.map(([o, h]) => [o + off, h]),
            2,
          ),
          steel,
        );
      m.geometry.computeVertexNormals();
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      for (let i = i0; i < i1; i += Math.round(4 / t.ds)) posts.push([i, sg, W[i] + 0.16 + off]);
    }
    if (type === WALL.TYRE)
      for (let i = i0; i < i1;) {
        const f = Math.floor(i);
        stacks.push([f, sg, W[f] + 0.33, i - f]);
        i += 0.64 / t.ds / Math.max(0.3, 1 - t.k[f] * sg * (W[f] + 0.33));
      }
  }
  const M4 = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    V = new THREE.Vector3(),
    S1 = new THREE.Vector3(1, 1, 1),
    Y = new THREE.Vector3(0, 1, 0);
  const inst = (geo, mat, list, fn, shadow = true) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((e, k) => {
      fn(e, k, m);
      m.setMatrixAt(k, M4);
    });
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.computeBoundingSphere();
    root.add(m);
    return m;
  };
  const chunked = (geo, mat, list, key, fn, shadow) => {
    const g = {};
    for (const e of list) (g[key(e)] ||= []).push(e);
    return Object.values(g).map((l) => inst(geo, mat, l, fn, shadow));
  };
  const place = (i, lat, h, yaw = 0, sc = S1, f = 0) => {
    V.set(t.x[i] + t.tz[i] * lat + t.tx[i] * f, groundHeight(t, i, 0, lat) + h, t.z[i] - t.tx[i] * lat + t.tz[i] * f);
    Q.setFromAxisAngle(Y, Math.atan2(t.tx[i], t.tz[i]) + yaw);
    M4.compose(V, Q, sc);
  };
  chunked(
    box(0.12, 1.1, 0.16, 0, 0.5, 0),
    steel,
    posts,
    (e) => Math.floor(e[0] / 400),
    (e) => place(e[0], e[1] * e[2], 0),
    false,
  );
  {
    // tyre stacks
    const pr = [
      [0.1, 0],
      [0.31, 0.02],
      [0.33, 0.1],
      [0.28, 0.2],
      [0.33, 0.3],
      [0.33, 0.4],
      [0.28, 0.5],
      [0.33, 0.6],
      [0.33, 0.72],
      [0.28, 0.82],
      [0.32, 0.92],
      [0.12, 0.94],
      [0.1, 0.6],
    ].map((p) => new THREE.Vector2(...p));
    const g = new THREE.LatheGeometry(q.level > 1 ? pr : pr.filter((_, k) => k % 2 === 0), q.level > 1 ? 8 : 6),
      m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 }),
      cA = col(street ? '#e6e4dc' : '#dcdad2'),
      cB = col(street ? '#1f5fa6' : '#b92a1e'),
      cC = col('#1a1c1e');
    chunked(
      g,
      m,
      stacks,
      (e) => Math.floor(e[0] / 220) + ':' + e[1],
      (e, k, im) => {
        place(e[0], e[1] * e[2], 0, 0, S1, e[3] * t.ds);
        const b = Math.floor((e[0] * t.ds) / 3) % 4;
        im.setColorAt(k, b === 0 ? cB : b === 2 ? cA : cC);
      },
    );
    const back = stacks.filter((_, k) => k % 1 === 0).map((e) => [e[0], e[1], e[2] + 0.55, e[3]]);
    if (q.level > 2)
      chunked(
        g,
        m,
        back,
        (e) => Math.floor(e[0] / 220) + ':' + e[1],
        (e, k, im) => {
          place(e[0], e[1] * e[2], 0, 0, S1, e[3] * t.ds);
          im.setColorAt(k, cC);
        },
      );
  }
  // pit wall
  for (const w of t.islands) {
    const c = (w.d0 + w.d1) / 2,
      i0 = at(w.s0),
      n = Math.round((w.s1 - w.s0) / t.ds),
      sg = Math.sign(c),
      Wp = {};
    const arr = new Float32Array(N).fill(Math.min(Math.abs(w.d0), Math.abs(w.d1)));
    const m = new THREE.Mesh(
      extrude(
        i0,
        i0 + n,
        sg,
        arr,
        [
          [0, -0.1],
          [0, 1.0],
          [0.6, 1.0],
          [0.6, -0.1],
        ],
        4,
        (i, h) => wA,
      ),
      conc,
    );
    m.geometry.computeVertexNormals();
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    for (const s of [w.s0, w.s1]) {
      place(at(s), c, 0.45);
      const e = new THREE.Mesh(box(0.62, 1.1, 0.7), conc);
      tint(e.geometry, '#e8c21c');
      e.applyMatrix4(M4);
      root.add(e);
    }
  }
  // debris fence
  {
    const tx = canvasTex(
      64,
      64,
      (g) => {
        g.clearRect(0, 0, 64, 64);
        g.strokeStyle = 'rgba(190,197,200,.95)';
        g.lineWidth = 2.2;
        for (const [a, b, c, d] of [
          [0, 0, 64, 64],
          [64, 0, 0, 64],
          [32, -32, 96, 32],
          [-32, 32, 32, 96],
          [32, -32, -32, 32],
          [96, 32, 32, 96],
        ]) {
          g.beginPath();
          g.moveTo(a, b);
          g.lineTo(c, d);
          g.stroke();
        }
      },
      { repeat: true },
    );
    const m = new THREE.MeshStandardMaterial({
        map: tx,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        roughness: 0.6,
        metalness: 0.4,
        alphaTest: 0.02,
      }),
      fp = [];
    const add = (sg, i0, i1) => {
      const W = sg > 0 ? t.wallL : t.wallR,
        p = [],
        uv = [],
        nn = [],
        I = [];
      let r = 0;
      for (let i = i0; i <= i1; i += 4) {
        const k = ((i % N) + N) % N;
        if ((i - i0) % 8 === 0) fp.push([k, sg, W[k] + 0.55]);
        for (const [h, o] of [
          [1.0, 0.5],
          [3.3, 0.5],
          [3.9, 0.05],
        ]) {
          const la = sg * (W[k] + o + 0.05),
            y = groundHeight(t, k, 0, sg * W[k]);
          p.push(t.x[k] + t.tz[k] * la, y + h, t.z[k] - t.tx[k] * la);
          uv.push(i * t.ds * 4, h * 4);
          nn.push(-sg * t.tz[k], 0.2, sg * t.tx[k]);
        }
        if (r)
          for (let a = 0; a < 2; a++) {
            const o = (r - 1) * 3 + a;
            I.push(o, o + 1, o + 3, o + 1, o + 4, o + 3);
          }
        r++;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
      g.setIndex(I);
      const o = new THREE.Mesh(g, m);
      o.renderOrder = 2;
      root.add(o);
    };
    if (street)
      for (const sg of [1, -1])
        for (let a = 0; a < N; a += 240) {
          if (!pitS(at((a + 120) * t.ds), sg)) add(sg, a, Math.min(N, a + 240));
        }
    else {
      const o = -t.pit.side;
      add(o, N - Math.round(330 / t.ds), N + Math.round(380 / t.ds));
      for (const c of t.corners)
        if (c.a > 75) add(c.left ? -1 : 1, Math.round((c.s0 - 20) / t.ds), Math.round((c.s0 + ((c.s1 - c.s0 + L) % L) * 0.95) / t.ds));
    }
    inst(box(0.07, 3.6, 0.07, 0, 1.8, 0), steel, fp, (e) => place(e[0], e[1] * e[2], 0), false);
  }

  // ---- advertising boards ------------------------------------------------------------
  const atlas = canvasTex(1024, 1024, (g) => {
    BRANDS.forEach(([n, a, b], k) => {
      const y = k * 128;
      g.fillStyle = a;
      g.fillRect(0, y, 1024, 128);
      g.fillStyle = b;
      g.font = '800 86px Archivo, Arial, sans-serif';
      try {
        g.fontStretch = 'expanded';
      } catch (e) {}
      g.textBaseline = 'middle';
      const w = g.measureText(n).width;
      g.save();
      g.translate(512, y + 68);
      g.scale(Math.min(1.25, 900 / w), 1);
      g.textAlign = 'center';
      g.fillText(n, 0, 0);
      g.restore();
      if (k % 3 === 0) {
        g.fillRect(0, y + 116, 1024, 12);
      }
    });
  });
  const adM = new THREE.MeshStandardMaterial({
    map: atlas,
    roughness: 0.7,
    emissive: '#fff',
    emissiveMap: atlas,
    emissiveIntensity: night ? 0.5 : 0,
  });
  const adGeo = (k, w, h) => {
    const g = new THREE.PlaneGeometry(w, h),
      u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setY(i, 1 - (k + 1 - u.getY(i)) / 8);
    return g;
  };
  {
    const L1 = [];
    const board = (s, sg, k) => {
      const i = at(s),
        W = sg > 0 ? t.wallL : t.wallR,
        WT = sg > 0 ? t.wtL : t.wtR;
      if (pitS(i, sg)) return;
      const off = WT[i] === WALL.CONCRETE ? -0.025 : WT[i] === WALL.TYRE ? 1.55 : 0.32,
        h = WT[i] === WALL.CONCRETE ? 0.5 : 1.02 + 0.35,
        g = adGeo(k % 8, 6.4, 0.8);
      g.rotateY(sg > 0 ? -Math.PI / 2 : Math.PI / 2);
      place(i, sg * (W[i] + off), h);
      g.applyMatrix4(M4);
      L1.push(g);
    };
    let k = 0;
    for (let s = 20; s < L; s += street ? 27 : 21) {
      const i = at(s),
        c = t.cornerAt(s);
      if (c) {
        board(s, c.left ? -1 : 1, k++);
      } else if (Math.floor(s / 160) % (street ? 1 : 2) === 0) {
        board(s, Math.floor(s / 320) % 2 ? 1 : -1, k++);
      }
      if (s < 380 || s > L - 330) board(s, -t.pit.side, k++);
    }
    const m = new THREE.Mesh(merge(L1), adM);
    root.add(m);
  }

  // ---- start line, grid, pit markings ---------------------------------------------------
  {
    const paint = new THREE.MeshStandardMaterial({
        color: '#d9dad5',
        roughness: 0.65,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      yel = paint.clone();
    yel.color.set('#e2b714');
    const chk = canvasTex(256, 32, (g) => {
        for (let a = 0; a < 16; a++)
          for (let b = 0; b < 2; b++) {
            g.fillStyle = (a + b) % 2 ? '#e8e8e2' : '#101214';
            g.fillRect(a * 16, b * 16, 16, 16);
          }
      }),
      cm = paint.clone();
    cm.map = chk;
    cm.color.set('#fff');
    const flat = (s, lat, w, d, mat, yaw = 0) => {
      const g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      const i = at(s);
      place(i, lat, 0.012, yaw);
      const m = new THREE.Mesh(g, mat);
      m.applyMatrix4(M4);
      m.receiveShadow = true;
      root.add(m);
      return m;
    };
    flat(0, 0, t.hwL[0] * 2, 1.2, cm);
    for (let k = 0; k < 12; k++) {
      const s = -9 - k * 8,
        lat = (k % 2 ? 1 : -1) * 2.9;
      flat(s, lat, 2.5, 0.16, paint);
      flat(s - 0.6, lat - 1.25, 0.12, 1.2, paint);
      flat(s - 0.6, lat + 1.25, 0.12, 1.2, paint);
    }
    const p = t.pit,
      B = p.side * p.boxD;
    for (let k = -14; k < 15; k++) {
      const s = p.boxS + k * 13.5;
      if (s < p.s1 + 8 || s > p.s2 - 8) continue;
      const mine = k === 0,
        m = mine ? yel : paint;
      flat(s + 2.9, B, 3.0, 0.14, m);
      flat(s - 3.4, B, 3.0, 0.14, m);
      flat(s, B - 1.5, 0.12, 6.3, m);
      flat(s, B + 1.5, 0.12, 6.3, m);
      if (mine) {
        flat(s + 2.55, B, 0.5, 0.6, m);
        for (const [a, b] of [
          [1.42, 0.82],
          [1.42, -0.82],
          [-1.28, 0.82],
          [-1.28, -0.82],
        ])
          flat(s + a, B + b, 0.42, 0.75, m);
      }
    }
    for (const s of [p.limitS0, p.limitS1]) {
      flat(s, p.side * p.laneD, 5.2, 0.35, yel);
    }
    const sg = canvasTex(256, 256, (g) => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(128, 128, 124, 0, 7);
      g.fill();
      g.lineWidth = 30;
      g.strokeStyle = '#c4201a';
      g.beginPath();
      g.arc(128, 128, 108, 0, 7);
      g.stroke();
      g.fillStyle = '#111';
      g.font = '800 118px Archivo, Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(t.def.pit.speed), 128, 136);
    });
    for (const lat of [p.laneD + 3.4]) {
      place(at(p.limitS0), p.side * lat, 1.9, Math.PI);
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(0.62, 28),
        new THREE.MeshStandardMaterial({ map: sg, roughness: 0.5, side: THREE.DoubleSide }),
      );
      m.applyMatrix4(M4);
      root.add(m);
      place(at(p.limitS0), p.side * lat, 0.65);
      const m2 = new THREE.Mesh(cyl(0.04, 0.04, 1.5, 6), steel);
      m2.applyMatrix4(M4);
      root.add(m2);
    }
  }

  // ---- structures ------------------------------------------------------------------------
  const st = []; // vertex-coloured solids, one draw call
  const put = (g, s, lat, yaw = 0, f = 0) => {
    place(at(s), lat, 0, yaw, S1, f);
    g.applyMatrix4(M4);
    st.push(g);
  };
  const glassM = new THREE.MeshStandardMaterial({
      color: '#1c2b33',
      roughness: 0.12,
      metalness: 0.6,
      emissive: '#ffdf9e',
      emissiveIntensity: night ? 0.35 : 0,
    }),
    glass = [];
  {
    // pit building
    const p = t.pit,
      s0 = p.s1 + 14,
      s1 = p.s2 - 10,
      n = Math.floor((s1 - s0) / 13.5),
      sd = p.side,
      D = p.garageD;
    const ga = canvasTex(256, 128, (g) => {
      g.fillStyle = '#e9e8e2';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#15191c';
      g.fillRect(14, 22, 228, 106);
      const gr = g.createLinearGradient(0, 22, 0, 128);
      gr.addColorStop(0, '#dfe9ee');
      gr.addColorStop(0.12, '#5d6a72');
      gr.addColorStop(1, '#262c30');
      g.fillStyle = gr;
      g.fillRect(22, 28, 212, 100);
      g.fillStyle = '#3a444b';
      for (let k = 0; k < 6; k++) g.fillRect(30 + k * 34, 64 + (k % 2) * 8, 26, 64);
      g.fillStyle = '#b92a1e';
      g.fillRect(36, 84, 20, 44);
      g.fillStyle = '#f0c419';
      g.fillRect(184, 92, 30, 36);
      g.fillStyle = '#f6fbff';
      for (let k = 0; k < 4; k++) g.fillRect(34 + k * 52, 32, 34, 4);
    });
    const gm = new THREE.MeshStandardMaterial({
        map: ga,
        roughness: 0.8,
        emissive: '#fff',
        emissiveMap: ga,
        emissiveIntensity: night ? 0.55 : 0.12,
      }),
      gg = [];
    for (let k = 0; k < n; k++) {
      const s = s0 + (k + 0.5) * 13.5,
        g = new THREE.PlaneGeometry(13.5, 4.2);
      g.rotateY(sd > 0 ? -Math.PI / 2 : Math.PI / 2);
      g.translate(0, 2.1, 0);
      place(at(s), sd * (D + 0.35), 0);
      g.applyMatrix4(M4);
      gg.push(g);
      put(box(12, 0.5, 13.5, sd * 6, 4.45, 0, '#e4e2da'), s, sd * (D - 0.6));
      put(box(9.4, 3.2, 13.5, sd * 6.6, 6.3, 0, '#c9cbc8'), s, sd * (D + 1));
      put(box(14.5, 0.35, 13.5, sd * 5.2, 8.15, 0, '#f0efe9'), s, sd * (D - 0.6));
      put(box(0.3, 4.4, 0.4, 0, 2.2, 6.75, '#d5d3ca'), s, sd * (D + 0.25));
      const w = new THREE.PlaneGeometry(12.9, 2.2);
      w.rotateY(sd > 0 ? -Math.PI / 2 : Math.PI / 2);
      w.translate(sd * 1.86, 6.4, 0);
      place(at(s), sd * (D + 1), 0);
      w.applyMatrix4(M4);
      glass.push(w);
    }
    const m = new THREE.Mesh(merge(gg), gm);
    m.receiveShadow = true;
    root.add(m);
    put(box(0.5, 13, 0.5, 0, 6.5, 0, '#e4e2da'), 4, sd * (D + 3)); // timing tower
    put(box(3.2, 9, 3.2, 0, 13.5, 0, '#20303a'), 4, sd * (D + 4));
  }
  {
    // start gantry
    const h = t.hwL[0] + 1.6;
    for (const sg of [1, -1]) put(box(0.55, 6.6, 0.55, 0, 3.3, 0, '#39434a'), 3, sg * h);
    put(box(h * 2 + 0.6, 1.5, 0.7, 0, 6.3, 0, '#20303a'), 3, 0);
    put(box(2.6, 0.8, 0.5, 0, 5.15, -0.1, '#101315'), 3, 0);
    const lg = [];
    for (let k = 0; k < 5; k++) {
      const g = new THREE.CircleGeometry(0.17, 16);
      g.rotateY(Math.PI);
      g.translate(-0.96 + k * 0.48, 5.15, -0.37);
      place(at(3), 0, 0);
      g.applyMatrix4(M4);
      lg.push(g);
    }
    root.add(new THREE.Mesh(merge(lg), new THREE.MeshBasicMaterial({ color: '#2bd06a' })));
    const tx = canvasTex(1024, 128, (g) => {
      g.fillStyle = '#20303a';
      g.fillRect(0, 0, 1024, 128);
      g.fillStyle = '#f0c419';
      g.font = '800 92px Archivo, Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t.def.name, 512, 70);
    });
    const g = new THREE.PlaneGeometry(9.5, 1.2);
    g.rotateY(Math.PI);
    g.translate(0, 6.3, -0.36);
    place(at(3), 0, 0);
    g.applyMatrix4(M4);
    root.add(
      new THREE.Mesh(
        g,
        new THREE.MeshStandardMaterial({
          map: tx,
          roughness: 0.6,
          emissive: '#fff',
          emissiveMap: tx,
          emissiveIntensity: night ? 0.6 : 0.05,
        }),
      ),
    );
  }
  {
    // braking boards and marshal posts
    const bt = {};
    for (const n of [50, 100, 150])
      bt[n] = new THREE.MeshStandardMaterial({
        roughness: 0.6,
        map: canvasTex(128, 160, (g) => {
          g.fillStyle = '#f3f2ec';
          g.fillRect(0, 0, 128, 160);
          g.fillStyle = '#16191b';
          g.font = '800 66px Archivo, Arial';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(n, 64, 62);
          g.fillStyle = '#b92a1e';
          for (let k = 0; k < n / 50; k++) g.fillRect(16, 104 + k * 17, 96, 10);
        }),
      });
    for (const c of t.corners) {
      const u = Math.floor((c.s0 + 10) / t.line.step) % t.line.n,
        v1 = prof.v[u],
        v0 = prof.v[(u - Math.round(130 / t.line.step) + t.line.n) % t.line.n];
      const sg = c.left ? -1 : 1,
        W = sg > 0 ? t.wallL : t.wallR,
        HW = sg > 0 ? t.hwL : t.hwR;
      if (v0 - v1 > 12)
        for (const n of [150, 100, 50]) {
          const i = at(c.s0 - n),
            lat = Math.min(W[i] - 0.5, HW[i] + (street ? 1.1 : 3.4));
          place(i, sg * lat, street ? 1.65 : 0.95, Math.PI);
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.12, 0.05), bt[n]);
          m.applyMatrix4(M4);
          m.castShadow = true;
          root.add(m);
        }
      if (!street) {
        const s = c.s0 + 8,
          i = at(s);
        put(box(2.2, 2.2, 1.8, 0, 1.3, 0, '#d9691a'), s, sg * (W[i] + 3.4));
        put(box(2.7, 0.14, 2.3, 0, 2.5, 0, '#eceae2'), s, sg * (W[i] + 3.4));
      }
    }
  }
  // grandstands
  const crowd = canvasTex(
    512,
    256,
    (g, w, h) => {
      g.fillStyle = '#4b5359';
      g.fillRect(0, 0, w, h);
      const P = ['#c9402f', '#e6e2d6', '#2f5f9e', '#e4b52a', '#3b4045', '#7f8f98', '#d98b5f', '#4f7f56', '#ded8c8'];
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 64; x++) {
          if (rnd() < 0.16) continue;
          const px = x * 8 + rnd() * 3,
            py = y * 16;
          g.fillStyle = P[Math.floor(rnd() * P.length)];
          g.fillRect(px, py + 7, 6, 9);
          g.fillStyle = ['#c69474', '#8d5f43', '#e0b394', '#5b3c2b'][Math.floor(rnd() * 4)];
          g.beginPath();
          g.arc(px + 3, py + 4.4, 2.7, 0, 7);
          g.fill();
        }
    },
    { repeat: true },
  );
  const crM = new THREE.MeshStandardMaterial({ map: crowd, roughness: 0.95 }),
    cr = [];
  const stand = (s, sg, len, rows, back) => {
    const n = Math.round(len / 12),
      i = at(s),
      W = sg > 0 ? t.wallL : t.wallR,
      D = W[i] + back;
    for (let k = 0; k < n; k++) {
      const gap = 12 / Math.max(1, 1 + Math.abs(t.k[at(s + 20)]) * (D + rows * 0.5)),
        q = s + (k - (n - 1) / 2) * gap,
        w0 = (sg > 0 ? t.wallL : t.wallR)[at(q)] + back,
        lat = sg * Math.max(D, w0);
      put(box(rows * 0.9 + 1, 1.6, 12, sg * (rows * 0.45), 0.6, 0, '#8d9498'), q, lat);
      const g = new THREE.PlaneGeometry(12, rows * 1.02, 1, 1);
      const u = g.attributes.uv;
      for (let a = 0; a < u.count; a++) {
        u.setX(a, u.getX(a) * 0.38 + k * 0.17);
        u.setY(a, (u.getY(a) * rows) / 16);
      }
      g.rotateX(-1.02);
      g.rotateY(sg > 0 ? -Math.PI / 2 : Math.PI / 2);
      g.translate(sg * rows * 0.44, 1.4 + rows * 0.27, 0);
      place(at(q), lat, 0);
      g.applyMatrix4(M4);
      cr.push(g);
      put(box(rows * 1.0 + 2.5, 0.25, 12, sg * (rows * 0.5 - 0.4), rows * 0.62 + 4.6, 0, k % 2 ? '#e9e7df' : '#dfddd4'), q, lat);
      put(box(0.35, rows * 0.62 + 4.6, 0.35, sg * (rows * 0.95), (rows * 0.62 + 4.6) / 2, 5.8, '#5e676d'), q, lat);
      put(box(0.4, rows * 0.55 + 2, 12, sg * (rows * 0.95 + 0.3), rows * 0.28 + 1, 0, '#767e83'), q, lat);
    }
  };
  if (!street) {
    stand(-120, -t.pit.side, 132, 13, 4.5);
    stand(120, -t.pit.side, 156, 13, 4.5);
    const c1 = t.corners[0],
      c10 = t.corners[9],
      c5 = t.corners[4];
    stand(c1.s0 + 34, 1, 60, 11, 6);
    stand(c10.s0 + 90, 1, 72, 9, 7);
    stand(c5.s0 - 70, 1, 48, 8, 5);
  } else {
    stand(-150, -1, 84, 10, 4);
    stand(40, -1, 96, 10, 4);
    stand(t.corners[6].s1 + 110, 1, 96, 9, 4);
  }
  if (cr.length) {
    const m = new THREE.Mesh(merge(cr), crM);
    m.receiveShadow = true;
    root.add(m);
  }

  // footbridge
  const bridge = (s) => {
    const i = at(s),
      a = t.wallL[i] + 1.8,
      b = t.wallR[i] + 1.8,
      w = a + b;
    put(box(w + 3, 0.4, 3, (a - b) / 2, 6.0, 0, '#d9d7ce'), s, 0);
    put(box(w + 3, 1.15, 0.12, (a - b) / 2, 6.75, -1.45, '#20303a'), s, 0);
    put(box(w + 3, 1.15, 0.12, (a - b) / 2, 6.75, 1.45, '#20303a'), s, 0);
    for (const x of [a, -b]) put(box(1, 6, 2.4, x, 3, 0, '#b9bab4'), s, 0);
    for (let k = -1; k < 2; k++) {
      const g = adGeo((k + 9) % 8, 8, 1);
      g.rotateY(Math.PI);
      g.translate(k * 9, 6.75, -1.53);
      place(i, 0, 0);
      g.applyMatrix4(M4);
      const m = new THREE.Mesh(g, adM);
      root.add(m);
    }
  };
  bridge(street ? t.corners[6].s1 + 300 : t.corners[8].s1 + 110);

  // floodlights
  if (night || street) {
    const lamps = [],
      hd = [];
    for (let s = 0; s < L; s += street ? 46 : 64) {
      const i = at(s),
        sg = Math.floor(s / 64) % 2 ? 1 : -1,
        W = sg > 0 ? t.wallL : t.wallR;
      if (pitS(i, sg)) continue;
      const lat = sg * (W[i] + 1.6),
        H = street ? 9 : 15;
      put(cyl(0.09, 0.14, H, 6, 0, H / 2, 0, '#596268'), s, lat);
      put(box(2.2, 0.16, 0.4, -sg * 1.0, H, 0, '#596268'), s, lat);
      const g = new THREE.BoxGeometry(1.1, 0.1, 0.5);
      g.translate(-sg * 1.7, H - 0.12, 0);
      place(i, lat, 0);
      g.applyMatrix4(M4);
      hd.push(g);
    }
    root.add(new THREE.Mesh(merge(hd), new THREE.MeshBasicMaterial({ color: night ? '#f3f7ff' : '#9aa2a6' })));
  }

  const clear = (x, z, m) => {
    const [d, k] = near(x, z);
    if (d > 120) return true;
    const loc = { i: k, d: 0, lat: 0, s: 0 };
    let ok = true;
    for (let i = 0; i < N; i += 10) {
      const e = Math.hypot(t.x[i] - x, t.z[i] - z);
      if (e < 75) {
        const lat = (x - t.x[i]) * t.tz[i] - (z - t.z[i]) * t.tx[i],
          al = (x - t.x[i]) * t.tx[i] + (z - t.z[i]) * t.tz[i];
        if (Math.abs(al) < 9 && Math.abs(lat) < (lat > 0 ? t.wallL[i] : t.wallR[i]) + m) {
          ok = false;
          break;
        }
      }
    }
    return ok;
  };
  const keepOut = (x, z) => {
    // pit building and stands
    const loc = { i: near(x, z)[1], d: 0, lat: 0, s: 0 };
    t.locate(x, z, loc.i, loc);
    let s = loc.s;
    if (s > L / 2) s -= L;
    if (Math.abs(loc.d) > 4) return false;
    const a = Math.abs(loc.lat);
    if (s > t.pit.s1 - 20 && s < t.pit.s2 + 20 && a < t.pit.garageD + 26 && loc.lat * t.pit.side > 0) return true;
    if (!street && s > -210 && s < 215 && a < 40 && loc.lat * t.pit.side < 0) return true;
    for (const c of [t.corners[0], t.corners[9], t.corners[4]])
      if (c && loc.s > c.s0 - 110 && loc.s < c.s0 + 145 && a < 66 && loc.lat > 0) return true;
    return false;
  };

  // trackside cameras need a clear view of the road
  t.tvSpots = [];
  {
    const add = (s, sg) => {
      const i = at(s),
        la = sg * ((sg > 0 ? t.wallL[i] : t.wallR[i]) + 2.6);
      t.tvSpots.push({ s: ((s % L) + L) % L, i, sg, x: t.x[i] + t.tz[i] * la, z: t.z[i] - t.tx[i] * la });
    };
    if (street) {
      for (let s = 40; s < L - 30; s += 78) {
        const c = t.cornerAt(s),
          sg = c ? (c.left ? -1 : 1) : Math.floor(s / 156) % 2 ? 1 : -1;
        add(s, sg);
        const o = t.tvSpots[t.tvSpots.length - 1],
          la = sg * ((sg > 0 ? t.wallL[o.i] : t.wallR[o.i]) + 0.7);
        o.x = t.x[o.i] + t.tz[o.i] * la;
        o.z = t.z[o.i] - t.tx[o.i] * la;
      }
    } else for (const c of t.corners) add(c.s1 + 6, c.left ? -1 : 1);
    if (!street)
      for (let s = 60; s < L; s += 60) {
        let m = 1e9;
        for (const o of t.tvSpots) {
          const d = Math.abs(o.s - s);
          m = Math.min(m, d, L - d);
        }
        if (m > 150) add(s, -t.pit.side);
      }
    t.tvSpots.sort((a, b) => a.s - b.s);
  }
  const blocks = (x, z) => {
    for (const c of t.tvSpots) {
      if (Math.hypot(c.x - x, c.z - z) < 9) return true;
      if (Math.abs(c.x - x) > 200 || Math.abs(c.z - z) > 200) continue;
      for (let d = -190; d <= 70; d += 13) {
        const i = at(c.s + d),
          ex = t.x[i] - c.x,
          ez = t.z[i] - c.z,
          q = ((x - c.x) * ex + (z - c.z) * ez) / (ex * ex + ez * ez);
        if (q > 0 && q < 1 && Math.hypot(c.x + ex * q - x, c.z + ez * q - z) < 5.5) return true;
      }
    }
    return false;
  };
  if (!street) buildTrees();
  else buildTown();
  function buildTrees() {
    const paintTree = (kind) =>
      canvasTex(
        256,
        512,
        (g, w, h) => {
          g.clearRect(0, 0, w, h);
          const c =
            kind === 'fir'
              ? ['#1d3320', '#26422a', '#31532f', '#3d6236']
              : kind === 'birch'
                ? ['#3f5a24', '#54702c', '#6b8636', '#839a45']
                : ['#263f1c', '#355423', '#466a2b', '#5b7d35'];
          g.fillStyle = kind === 'birch' ? '#b5afa0' : '#3b2f25';
          g.fillRect(w / 2 - (kind === 'fir' ? 5 : 8), h * 0.55, kind === 'fir' ? 10 : 15, h * 0.45);
          if (kind === 'fir') {
            for (let tier = 0; tier < 21; tier++) {
              const f = (tier + 0.6) / 21,
                y0 = 12 + f * h * 0.8,
                len = (7 + Math.pow(f, 0.85) * 98) * (0.78 + rnd() * 0.34);
              for (let k = 0; k < 30 + f * 70; k++) {
                const x = rnd() * 2 - 1,
                  ax = Math.abs(x) * len,
                  dr = ax * 0.34 + (rnd() - 0.4) * 10,
                  sh = clamp(0.42 + x * 0.36 - (rnd() - 0.35) * 0.6, 0, 0.99);
                g.strokeStyle = c[Math.floor(sh * 4)];
                g.lineWidth = 1.6 + rnd() * 2.4;
                g.beginPath();
                g.moveTo(w / 2 + x * len * 0.55, y0 + dr * 0.35);
                g.lineTo(w / 2 + x * len, y0 + dr);
                g.lineTo(w / 2 + x * len * 1.04, y0 + dr + 5 + rnd() * 9);
                g.stroke();
              }
            }
          } else {
            const blobs = [];
            for (let k = 0; k < 26; k++) {
              const a = rnd() * 6.28,
                r = Math.sqrt(rnd());
              blobs.push([w / 2 + Math.cos(a) * r * 82, h * 0.36 + Math.sin(a) * r * 134, 26 + rnd() * 26]);
            }
            blobs.sort((a, b) => a[1] - b[1]);
            for (const [bx, by, br] of blobs)
              for (let k = 0; k < 170; k++) {
                const a = rnd() * 6.28,
                  r = Math.sqrt(rnd()) * br,
                  x = bx + Math.cos(a) * r,
                  y = by + Math.sin(a) * r,
                  sh = clamp(0.55 - ((y - by) / br) * 0.4 + (x - w / 2) / 260 + (rnd() - 0.5) * 0.5 - (by - h * 0.3) / 500, 0, 0.99);
                g.fillStyle = c[Math.floor(sh * 4)];
                g.beginPath();
                g.ellipse(x, y, 2 + rnd() * 3.4, 1.6 + rnd() * 2, rnd() * 3, 0, 7);
                g.fill();
              }
          }
        },
        { aniso: 4 },
      );
    const card = (w, h, n) => {
      const gs = [];
      for (let k = 0; k < n; k++) {
        const g = new THREE.PlaneGeometry(w, h);
        g.translate(0, h / 2 - 0.2, 0);
        g.rotateY((k * Math.PI) / n);
        const N2 = g.attributes.normal,
          P = g.attributes.position;
        for (let a = 0; a < P.count; a++) {
          const x = P.getX(a),
            z = P.getZ(a),
            l = Math.hypot(x, z) || 1;
          const nv = new THREE.Vector3((x / l) * 0.55, 0.75, (z / l) * 0.55).normalize();
          N2.setXYZ(a, nv.x, nv.y, nv.z);
        }
        gs.push(g);
      }
      return merge(gs);
    };
    const kinds = [
      ['fir', card(6.2, 13, q.level > 0 ? 3 : 2)],
      ['oak', card(8.4, 11.5, q.level > 0 ? 3 : 2)],
      ['birch', card(6.6, 11, q.level > 0 ? 3 : 2)],
    ].map(([k, g]) => {
      const m = new THREE.MeshLambertMaterial({ map: paintTree(k), alphaTest: 0.42, side: THREE.DoubleSide });
      if (q.msaa) m.alphaToCoverage = true;
      m.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal = normalize(vNormal);',
        );
      };
      return { g, m, list: [] };
    });
    const want = q.trees;
    let tries = 0,
      n = 0;
    while (n < want && tries++ < want * 14) {
      let x, z;
      if (rnd() < 0.62) {
        const i = Math.floor(rnd() * N),
          sg = rnd() < 0.5 ? 1 : -1,
          e = sg * ((sg > 0 ? t.wallL[i] : t.wallR[i]) + 9 + rnd() * rnd() * 130);
        x = t.x[i] + t.tz[i] * e;
        z = t.z[i] - t.tx[i] * e;
      } else {
        x = mix(bx0 - 330, bx1 + 330, rnd());
        z = mix(bz0 - 330, bz1 + 330, rnd());
      }
      const f = fbm(x * 0.014 + 11, z * 0.014);
      const [d] = near(x, z);
      if (d < 19) continue;
      if (f < (d < 90 ? 0.47 : 0.43)) continue;
      if (!clear(x, z, 9) || keepOut(x, z) || blocks(x, z)) continue;
      const high = fbm(x * 0.004, z * 0.004 + 40),
        k = high > 0.5 ? (rnd() < 0.8 ? 0 : 1) : rnd() < 0.55 ? 1 : rnd() < 0.6 ? 2 : 0;
      kinds[k].list.push([x, T(x, z), z, 0.72 + rnd() * 0.65, rnd() * 6.28, 0.78 + rnd() * 0.32]);
      n++;
    }
    const c = new THREE.Color(),
      sc = new THREE.Vector3();
    for (const k of kinds)
      chunked(
        k.g,
        k.m,
        k.list,
        (e) => Math.floor((e[0] + 3000) / 420) + ':' + Math.floor((e[2] + 3000) / 420),
        (e, i, im) => {
          V.set(e[0], e[1], e[2]);
          Q.setFromAxisAngle(Y, e[4]);
          sc.set(e[3], e[3] * (0.9 + (e[5] - 0.78)), e[3]);
          M4.compose(V, Q, sc);
          im.setColorAt(i, c.setRGB(e[5], e[5] * (0.96 + rnd() * 0.08), e[5] * 0.94));
        },
        q.level > 0,
      );
    // distant treeline
    {
      const far = [],
        g = card(9, 14, 2);
      for (let k = 0; k < q.trees * 0.8; k++) {
        const a = rnd() * 6.28,
          r = 560 + rnd() * 900,
          x = (bx0 + bx1) / 2 + Math.cos(a) * r,
          z = (bz0 + bz1) / 2 + Math.sin(a) * r;
        if (near(x, z)[0] < 330 || fbm(x * 0.006 + 2, z * 0.006) < 0.47) continue;
        far.push([x, T(x, z), z, 1 + rnd() * 1.1, rnd() * 6.28]);
      }
      chunked(
        g,
        kinds[0].m,
        far,
        (e) => (e[0] > 0 ? 1 : 0) + (e[2] > 0 ? 2 : 0),
        (e) => {
          V.set(e[0], e[1] - 0.5, e[2]);
          Q.setFromAxisAngle(Y, e[4]);
          sc.set(e[3], e[3], e[3]);
          M4.compose(V, Q, sc);
        },
        false,
      );
    }
  }
  function buildTown() {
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
        tryB(
          t.x[i] + t.tz[i] * lat,
          t.z[i] - t.tx[i] * lat,
          Math.atan2(t.tx[i], t.tz[i]),
          w,
          d,
          9 + rnd() * 15,
          Math.floor(rnd() * 4),
          4.5,
        );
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
  if (glass.length) {
    const m = new THREE.Mesh(merge(glass), glassM);
    root.add(m);
  }
  {
    const m = new THREE.Mesh(merge(st), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
    m.castShadow = q.level > 0;
    m.receiveShadow = true;
    root.add(m);
  }
  root.traverse((o) => {
    if (o.isMesh) {
      o.matrixAutoUpdate = false;
      o.updateMatrix();
    }
  });
  return {
    root,
    T,
    prof,
    wpos,
    yawAt,
    at,
    dispose() {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          for (const k of ['map', 'emissiveMap']) if (o.material[k]) o.material[k].dispose();
          o.material.dispose();
        }
        if (o.isInstancedMesh) o.dispose();
      });
      scene.remove(root);
    },
  };
}
