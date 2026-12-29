// Bodywork of the two closed cars.
import { THREE, mix, box } from '../shared.js';
import { grid, mirrorX, tube, foil, shape2, at } from './geo.js';
import { coupeShape } from './body.js';
import { surface, cut, solidify, wall } from './cut.js';
import { dress } from './kit.js';
import { gtTail } from './gt.js';

export function coupe(out, add, M, spec, map) {
  const B = coupeShape(spec.id),
    { D, gt, Wf, Hf, Z, NC, sect, ends, real, C, bf, NG, cz } = B,
    body = out.body;
  const lay = (g, f) => {
    // texture coordinates from positions
    const p = g.attributes.position,
      uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  };
  const arcsOf = (q) => {
    let a = 0;
    return q.map((p, k) => (k ? (a += Math.hypot(p[0] - q[k - 1][0], p[1] - q[k - 1][1])) : 0));
  };
  const flip = (rows) => rows.map((r) => r.map(([x, y, z]) => [-x, y, z]));
  // ---- shell ----
  const flat = Z.map((z) => sect(z).map(([x, y]) => [x, y, z])),
    rows = flat.map((q) => q.map(([x, y, z]) => [x, y, real(x, y, z)])),
    arcs = flat.map(arcsOf),
    holed = (r, c) => {
      const z = (Z[r] + Z[Math.min(r + 1, Z.length - 1)]) / 2;
      return z > C.z0 + 0.35 && z < C.z1 - 0.18 && rows[r][c + 1][0] < bf(z) - 0.015 ? null : 'a';
    }, // the cabin is open inside
    nr = rows[0].length,
    skinG = grid(rows, (r, c) => map.uv('shell', Z[r], arcs[r][c], 1), holed, false, true).a;
  // outlines on the flank are given in (z, metres round the section from the centreline)
  const flank = surface(skinG, (i) => [
    Z[Math.floor(skinG.userData.at[i] / nr)],
    arcs[Math.floor(skinG.userData.at[i] / nr)][skinG.userData.at[i] % nr],
  ]);
  // The end of the car: the flank turns the corner with a radius and becomes the face. One smooth surface, outlines in (x, y).
  const end = (e, row, prev, panel) => {
    const p = map.panels[panel],
      turn = 4,
      across = 22,
      R = [],
      ring = row.map((q, k) => {
        const a = row[Math.max(0, k - 1)],
          b = row[Math.min(row.length - 1, k + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return k ? [-(a[1] - b[1]) / l, -(b[0] - a[0]) / l] : [0, -1]; // points into the car
      }),
      side = (k, j) => {
        const t = (j / turn) * 1.45,
          [x, y] = row[k],
          h = e.r * (1 - Math.cos(t)),
          X = Math.max(0, x + ring[k][0] * h),
          Y = y + ring[k][1] * h;
        return [X, Y, e.z - e.d * e.r * Math.sin(t) + e.off(X, Y)];
      };
    for (let k = 0; k < row.length; k++) {
      const q = [];
      for (let j = 0; j <= turn; j++) q.push(side(k, j));
      const [x, y] = q[turn],
        z = (X) => e.z - e.d * e.r * Math.sin(1.45) + e.off(X, y);
      for (let i = 1; i < across; i++) q.push([x * (1 - (2 * i) / across), y, z(x * (1 - (2 * i) / across))]);
      for (let j = turn; j >= 0; j--) {
        const v = side(k, j);
        q.push([-v[0], v[1], v[2]]);
      }
      R.push(q);
    }
    const g = grid(R, (r, c) => map.uvOn(panel, -e.d * R[r][c][0], R[r][c][1] - p.at[1]), null, e.d < 0).a,
      n = g.attributes.normal,
      nc = R[0].length;
    // the first and last column carry the flank's own direction, so no edge shows where the two meet
    for (let k = 0; k < row.length; k++) {
      const a = row[Math.max(0, k - 1)],
        b = row[Math.min(row.length - 1, k + 1)],
        u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
        w = new THREE.Vector3(prev[k][0] - row[k][0], prev[k][1] - row[k][1], prev[k][2] - row[k][2]).multiplyScalar(e.d),
        m = u.cross(w).negate().normalize();
      if (!k) m.x = 0;
      n.setXYZ(k * nc, m.x, m.y, m.z);
      n.setXYZ(k * nc + nc - 1, -m.x, m.y, m.z);
    }
    return surface(g, (i) => [g.attributes.position.getX(i), g.attributes.position.getY(i)]);
  };
  const faces = {
    flank,
    tail: end(ends[0], rows[0], rows[1], 'tail'),
    nose: end(ends[1], rows[rows.length - 1], rows[rows.length - 2], 'nose'),
  };
  // Cuts an opening. push(v) moves an edge point to the bottom of the pocket. floor and wall: [material, look].
  // On the flank one outline does both sides of the car.
  const open = (on, outline, o) => {
    const c = cut(faces[on], outline),
      put = (g, [m, look], x = {}) => {
        const twin = on === 'flank' ? mirrorX(g) : null;
        for (const k of [g, twin]) if (k) add(look ? dress(k, look) : k, m, { anchor: null, cast: false, ...x });
      },
      rim = o.edge ? c.rim.filter(([p, q]) => o.edge(p, q)) : c.rim;
    if (!c.I.length) return;
    if (o.wall) put(wall(rim, o.push), o.wall);
    if (o.floor)
      put(
        solidify({ S: c.S.map((v) => [...o.push(v), ...v.slice(3)]), I: c.I }, (v) => (o.uv ? o.uv(v) : [v[8] * 25, v[9] * 25])),
        o.floor,
      );
    if (o.cover)
      put(
        solidify({ S: c.S.map((v) => [v[0] + v[3] * 0.001, v[1] + v[4] * 0.001, v[2] + v[5] * 0.001, ...v.slice(3)]), I: c.I }),
        [o.cover],
        { frail: true, ...o.coverOpt },
      );
  };
  const finish = () => {
    const back = (g) => map.uv('shell', g[8], g[9], -1);
    add(solidify(flank), M.paint, { tag: 'shell' });
    add(mirrorX(solidify(flank, back)), M.paint, { tag: 'shell' });
    for (const k of ['tail', 'nose']) add(solidify(faces[k]), M.paint, { tag: 'shell' });
  };
  // surface-following patches for lamps, vents and grilles
  const patch = (z0, z1, u0, u1, off, taper = 0) => {
    const R = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const z = mix(z0, z1, i / n),
        s = sect(z),
        q = [];
      for (let k = 0; k <= 6; k++) {
        const u = mix(u0 + (taper * i) / n, u1, k / 6) * NC,
          a = Math.min(NC - 1, Math.floor(u)),
          f = u - a;
        q.push([mix(s[a][0], s[a + 1][0], f), mix(s[a][1], s[a + 1][1], f), z]);
      }
      R.push(q);
    }
    const g = grid(R, () => [0, 0]).a,
      N = g.attributes.normal,
      Q = g.attributes.position;
    for (let k = 0; k < Q.count; k++) Q.setXYZ(k, Q.getX(k) + N.getX(k) * off, Q.getY(k) + N.getY(k) * off, Q.getZ(k) + N.getZ(k) * off);
    return [g, mirrorX(g)];
  };
  const stick = (list, m) => list.forEach((g) => add(g, m, { cast: false, anchor: null }));
  const f0 = D.z1;
  stick(patch(f0 - 0.5, f0 - 0.16, 0.3, 0.45, 0.004, 0.05), M.head);
  stick(patch(f0 - 0.53, f0 - 0.13, 0.285, 0.47, 0.002, 0.05), M.black);
  if (gt) {
    stick(patch(1.05, 1.52, 0.07, 0.17, 0.004), M.carbon);
    stick(patch(1.22, 1.62, 0.36, 0.44, 0.005), M.carbon);
    stick(patch(-1.55, -1.05, 0.36, 0.44, 0.005), M.carbon);
  }
  // nose: grille, splitter, canards
  const wn = Wf(f0 - 0.02),
    gy = gt ? 0.29 : 0.34;
  add(at(box(wn * 1.5, gt ? 0.17 : 0.15, 0.05), 0, gy, f0 + 0.002), M.black);
  for (let k = 0; k < 3; k++) add(at(box(wn * 1.46, 0.012, 0.05), 0, gy - 0.05 + k * 0.05, f0 + 0.006), M.metal, { cast: false });
  for (const s of [1, -1]) add(at(box(0.16, 0.13, 0.05), s * wn * 1.0, gy + 0.005, f0 - 0.085, 0, s * 0.62), M.black);
  const edge = [];
  for (let k = 0; k <= 12; k++) {
    const z = mix(D.axF + D.rF + 0.07, f0 + 0.05, k / 12);
    edge.push([Math.max(0.12, Wf(Math.min(z, f0)) * (z > f0 ? 0.94 : 1) + (gt ? 0.03 : 0.004)), z]);
  }
  const poly = [
    ...edge.map(([x, z]) => [x, z]),
    ...edge
      .slice()
      .reverse()
      .map(([x, z]) => [-x, z]),
  ];
  const fw = new THREE.Group();
  body.add(fw);
  out.parts.frontWing = fw;
  add(at(shape2(poly, gt ? 0.018 : 0.05, 'xz'), 0, gt ? 0.1 : 0.21, 0), gt ? M.carbon : M.black, { to: fw });
  if (gt)
    for (const s of [1, -1]) {
      for (const [y, z] of [
        [0.33, 1.93],
        [0.45, 1.9],
      ])
        add(at(box(0.09, 0.008, 0.26), s * (Wf(z) + 0.032), y, z, -0.24, 0, s * 0.12), M.carbon, { to: fw, frail: true });
      add(at(box(0.02, 0.1, 0.34), s * (Wf(2.05) + 0.02), 0.145, 2.02), M.carbon, { to: fw });
    }
  // sills, floor, arch liners
  for (const s of [1, -1])
    add(
      at(box(0.1, 0.09, D.axF - D.axR - D.rF - D.rR - 0.14), s * (Wf(0) - 0.03), D.sill + 0.005, (D.axF + D.axR) / 2 + (D.rR - D.rF) / 2),
      gt ? M.carbon : M.solid,
    );
  {
    // flat floor, drawn in at the wheels; on the GT it ends where the diffuser starts
    const wo = Wf(0) - 0.07,
      f = [
        [D.z1 - 0.12, Wf(D.z1 - 0.12) - 0.06],
        [D.axF + D.rF + 0.06, Wf(D.axF + D.rF + 0.06) - 0.06],
        [D.axF + D.rF + 0.05, 0.6],
        [D.axF - D.rF - 0.06, 0.6],
        [D.axF - D.rF - 0.07, wo],
        [D.axR + D.rR + 0.07, wo],
        [D.axR + D.rR + 0.06, 0.6],
        [gt ? -1.44 : D.z0 + 0.2, 0.6],
      ];
    add(
      at(shape2([...f.map(([z, x]) => [x, z]), ...f.reverse().map(([z, x]) => [-x, z])], 0.02, 'xz'), 0, D.sill - 0.012, 0),
      M.black,
    );
  }
  for (const [ax, r, tw] of [
    [D.axF, D.rF, spec.trackF],
    [D.axR, D.rR, spec.trackR],
  ])
    for (const s of [1, -1]) {
      const g = new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.42, 20, 1, true, 0, Math.PI);
      g.rotateZ(Math.PI / 2);
      at(g, s * (tw / 2 - 0.1), r, ax);
      add(g, M.liner, { cast: false });
      add(at(new THREE.CircleGeometry(r * 0.94, 20), s * (tw / 2 - 0.3), r, ax, 0, (s * Math.PI) / 2), M.black, { cast: false });
    }
  // ---- cabin ----
  const crow = cz.map(B.cabin),
    carc = crow.map(arcsOf),
    uvC = (s) => (r, c) => map.uv('roof', crow[r][c][2], carc[r][c], s);
  const kind = (r, c) => {
    const z = (cz[r] + cz[Math.min(r + 1, cz.length - 1)]) / 2;
    if (c < 7) return (z > C.wsTop && z < C.z1 - 0.03) || (z < C.rgTop && z > C.rgBot && c < 6) ? 'glass' : 'paint';
    if (c < 8 || c > NG - 2 || z < C.sideB + 0.1) return 'paint';
    // door glass, a slim post, and a small quarter window ahead of it
    if (z < C.sideA - 0.2) return Math.abs(z + (gt ? 0.62 : 0.66)) > 0.035 ? 'glass' : 'paint';
    return z > C.sideA - 0.15 && z < C.sideA + 0.12 && c > 8 ? 'glass' : 'paint';
  };
  const cl = grid(crow, uvC(1), kind),
    cr = grid(flip(crow), uvC(-1), kind, true);
  add(cl.paint, M.paint, { tag: 'cabin' });
  add(cr.paint, M.paint, { tag: 'cabin' });
  add(cl.glass, M.glass, { ext: true });
  add(cr.glass, M.glass, { ext: true });
  // mirrors
  for (const s of [1, -1]) {
    const x = s * (bf(0.4) + 0.27),
      y = 0.97 + (gt ? 0 : 0.03),
      foot = [s * bf(0.4), 0.88, 0.4],
      o = { anchor: foot, frail: true },
      panel = s > 0 ? 'mirrorL' : 'mirrorR';
    add(
      lay(at(new THREE.SphereGeometry(0.1, 14, 10).scale(1.0, 0.62, 0.62), x, y, 0.42), (px, py) => map.uvOn(panel, px - x, py - y)),
      M.paint,
      o,
    );
    add(tube([s * (bf(0.4) + 0.02), 0.9, 0.4], [s * (bf(0.4) + 0.22), 0.965, 0.42], 0.013), M.black, o);
    out.mirrors.push(
      add(at(new THREE.CircleGeometry(0.075, 18).scale(1.05, 0.62, 1), x, y, 0.352, 0, Math.PI), M.metal, { ...o, own: true, cast: false }),
    );
  }
  // ---- tail ----
  const zr = D.z0,
    kit = { out, add, M, B, map, open, spec };
  if (gt) gtTail(kit);
  else clubTail();
  finish();
  function clubTail() {
    add(at(box(Wf(zr) * 1.72, 0.2, 0.02), 0, Hf(zr) - 0.17, zr - 0.004), M.black);
    for (const s of [1, -1]) {
      add(at(box(Wf(zr) * 0.62, 0.035, 0.02), s * Wf(zr) * 0.52, Hf(zr) - 0.12, zr - 0.014), M.tail, { cast: false });
      add(at(box(Wf(zr) * 0.62, 0.012, 0.02), s * Wf(zr) * 0.52, Hf(zr) - 0.19, zr - 0.014), M.tail, { cast: false });
    }
    add(at(box(Wf(zr) * 1.66, gt ? 0.24 : 0.16, 0.02), 0, gt ? 0.415 : 0.36, zr - 0.004), gt ? M.carbon : M.black);
    add(at(box(Wf(zr) * 1.5, 0.014, 0.03), 0, gt ? 0.545 : 0.45, zr - 0.006), M.acc, { cast: false });
    add(at(box(0.09, 0.12, 0.03), 0, 0.42, zr - 0.02), M.rainL, { cast: false });
    add(at(box(1.35, 0.02, 0.62), 0, 0.26, zr + 0.24, 0.32), M.carbon);
    for (let k = -2; k <= 2; k++) add(at(box(0.012, 0.19, 0.56), k * 0.26, 0.22, zr + 0.16, 0.16), M.carbon);
    const ey = gt ? 0.44 : 0.3;
    for (const s of [1, -1]) {
      const ex = new THREE.CylinderGeometry(0.05, 0.05, 0.14, 14, 1, true);
      ex.rotateX(Math.PI / 2);
      add(at(ex, s * (gt ? 0.24 : 0.42), ey, zr - 0.02), M.rimIn, { cast: false });
    }
    out.exhaust = [
      [gt ? 0.24 : 0.42, ey, zr - 0.08],
      [gt ? -0.24 : -0.42, ey, zr - 0.08],
    ];
  }
  // a wing element whose two faces carry paint: 'wingBack' is what the chase camera sees
  const painted = (rw, span, chord, th, ang, y, z, up) => {
    const w = map.panels.wingBack.mw,
      hb = map.panels.wingBack.mh,
      ht = map.panels.wingTop.mh;
    for (const side of ['back', 'top']) {
      const g = foil(span, chord, th, ang, 0, y, z, up, 9, side),
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i) - 0.5,
          t = 0.5 - uv.getY(i);
        uv.setXY(i, ...(side === 'back' ? map.uvOn('wingBack', -u * w, t * hb) : map.uvOn('wingTop', u * w, -t * ht)));
      }
      add(g, M.paint, { to: rw });
    }
  };
  if (!gt) {
    const rw = new THREE.Group();
    body.add(rw);
    out.parts.rearWing = rw;
    painted(rw, 1.4, 0.34, 0.05, -0.3, Hf(-2.05) + 0.045, -2.06, 0.02);
    add(at(box(1.36, 0.08, 0.16), 0, Hf(-2.05) - 0.01, -2.08, -0.15), M.acc, { to: rw });
  }
  // ---- what others need to know about this body ----
  const xl = Wf(zr) * 0.52,
    q = sect(f0 - 0.33)[10];
  out.lamps = {
    tail: [
      [xl, Hf(zr) - 0.14, zr - 0.02],
      [-xl, Hf(zr) - 0.14, zr - 0.02],
    ],
    rain: [0, 0.42, zr - 0.03],
    ...out.lamps,
    head: [
      [q[0], q[1], f0 - 0.3],
      [-q[0], q[1], f0 - 0.3],
    ],
  };
  out.skid = [0, 0.12, zr + 0.1];
  out.pit = gt
    ? {
        fuel: [
          [0.8, 0.88, -1.62],
          [-0.8, 0.88, -1.62],
        ],
        air: [0.3, 0.47, zr - 0.02],
        jackF: 2.05,
        jackR: -2.0,
      }
    : {
        fuel: [[-0.84, 0.76, -1.45]],
        air: null,
        jackF: 1.75,
        jackR: -1.85,
        jackSide: [
          [0.8, 0.17, 0.62],
          [0.8, 0.17, -0.72],
          [-0.8, 0.17, 0.62],
          [-0.8, 0.17, -0.72],
        ],
      };
  return B;
}
