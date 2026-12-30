// Tyres, rims, brakes. Everything is built once per axle with the outer face towards +x; the right-hand wheels are turned
// round, not mirrored, so the lettering always reads.
import { THREE, U, mix, smooth, canvasTex } from '../shared.js';
import { loft, dress, block, prism } from './kit.js';
import { join, at } from './geo.js';

const TAU = Math.PI * 2,
  STYLE = {
    // n spokes, each as a pair of blades: half angle between them at hub and rim, width at hub and rim, thickness,
    // where the face sits at hub and rim (share of the half width, front and rear)
    gt: { rim: 0.735, n: 10, pair: [0.075, 0.115], w: [0.017, 0.0125], th: 0.026, face: [0.5, 0.86, 0.26, 0.86], hub: 0.07, bow: 0.02 },
    club: { rim: 0.735, n: 5, pair: [0.05, 0.27], w: [0.026, 0.017], th: 0.024, face: [0.72, 0.84, 0.62, 0.84], hub: 0.066, bow: 0.025 },
    formula: {
      rim: 0.55,
      n: 7,
      pair: null,
      w: [0.05, 0.03],
      th: 0.011,
      face: [0.52, 0.84, 0.4, 0.84],
      hub: 0.055,
      bow: 0.012,
      twist: 0.22,
    },
  };

// a turned part about the x axis: prof is [[radius, x], ...] running so that the outside is on the left of the path
const lathe = (prof, n, { uv, deg = 32 } = {}) =>
  loft(
    prof.map(([r, x]) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * TAU;
        return [x, i % n ? r * Math.cos(a) : r, i % n ? -r * Math.sin(a) : 0];
      }),
    ),
    { closed: false, deg, uv: uv && ((j, i) => uv(j, i / n)) },
  );

// ---- tyre sheet: one sidewall strip and four treads, half a turn long, 1024 x 640 ----
// Green marks what takes the colour of the compound.
const ROWS = 640,
  STRIP = 128,
  TREAD = { soft: 0, medium: 0, hard: 0, inter: 1, wet: 2, road: 3 };
export function tyreSheet(hi = true) {
  return canvasTex(
    hi ? 1024 : 512,
    hi ? ROWS : ROWS / 2,
    (g) => {
      if (!hi) g.scale(0.5, 0.5);
      const grey = (v) => `rgb(${v},${v},${v})`;
      g.fillStyle = grey(40);
      g.fillRect(0, 0, 1024, ROWS);
      // sidewall: row 0 is the shoulder, row 127 the rim. Fine ribs, a raised ring, maker and construction
      for (const [y, h, v] of [[0, 10, 34], [14, 2, 58], [98, 2, 60], [104, 1.5, 52], [109, 1.5, 52], [114, 14, 30]]) { g.fillStyle = grey(v); g.fillRect(0, y, 1024, h); } // prettier-ignore
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillStyle = '#d6d6d6';
      g.font = '800 58px Archivo, Arial';
      g.fillText('NORBROOK', 760, 58, 400);
      g.fillStyle = '#00ff00';
      g.beginPath();
      // two bars that follow the tyre, open at the ends like a stencil
      g.roundRect(70, 38, 380, 15, 4);
      g.roundRect(110, 62, 300, 9, 4);
      g.fill();
      g.fillStyle = grey(92);
      g.font = '700 15px Archivo, Arial';
      g.fillText('NBR  RADIAL', 260, 88);
      // treads
      const strip = (k, draw) => {
        g.save();
        g.translate(0, STRIP * (k + 1));
        g.beginPath();
        g.rect(0, 0, 1024, STRIP);
        g.clip();
        g.fillStyle = grey(35);
        g.fillRect(0, 0, 1024, STRIP);
        g.strokeStyle = grey(7);
        g.fillStyle = grey(7);
        g.lineCap = 'round';
        draw();
        g.restore();
      };
      const line = (w, ...p) => {
        g.lineWidth = w;
        g.beginPath();
        p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      };
      // slick: scrubbed bands, wear dimples
      strip(0, () => {
        for (let i = 0; i < 9; i++) {
          g.fillStyle = grey(32 + ((i * 5) % 9));
          g.fillRect(0, 8 + i * 13, 1024, 8);
        }
        g.fillStyle = grey(16);
        for (let x = 40; x < 1024; x += 128) for (const y of [26, 64, 102]) g.fillRect(x, y, 7, 5);
      });
      // intermediate: slanted slots, both halves pointing the same way
      strip(1, () => {
        for (let x = 0; x < 1024; x += 64)
          for (const s of [1, -1]) {
            line(6, [x + 8, 64 + s * 8], [x + 44, 64 + s * 38], [x + 52, 64 + s * 56]);
            line(4, [x + 42, 64 + s * 14], [x + 66, 64 + s * 34]);
          }
        for (const y of [64]) line(4, [0, y], [1024, y]);
      });
      // wet: deep channels all round and cross grooves
      strip(2, () => {
        for (const y of [24, 48, 80, 104]) line(8, [0, y], [1024, y]);
        for (let x = 0; x < 1024; x += 42.667)
          for (const s of [1, -1]) line(6, [x, 64 + s * 4], [x + 20, 64 + s * 26], [x + 26, 64 + s * 62]);
      });
      // road tyre: two channels, blocks at the shoulder, solid middle
      strip(3, () => {
        for (const y of [44, 84]) line(8, [0, y], [1024, y]);
        for (let x = 0; x < 1024; x += 51.2) for (const s of [1, -1]) line(5, [x, 64 + s * 32], [x + 18, 64 + s * 62]);
        for (let x = 0; x < 1024; x += 102.4) line(4, [x, 52], [x + 26, 76]);
      });
    },
    { repeat: true },
  );
}
// Rubber that reads its compound colour from another material, so changing that one colour repaints all four tyres.
// uSmear stretches the look-up along the tread: at speed the marks run together into a ring instead of flickering.
export function tyreMat(sheet, band) {
  const m = new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.86 });
  m.userData = { uTread: { value: 0 }, uSmear: { value: 0 }, uMark: { value: 1 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, m.userData, { uBand: { value: band.color } });
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'uniform float uTread;\nvoid main() {')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nif (uv.y < ${(1 - STRIP / ROWS).toFixed(3)}) vMapUv.y -= uTread * ${(STRIP / ROWS).toFixed(4)};`); // prettier-ignore
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform float uSmear, uMark;\nuniform vec3 uBand;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `vec4 ty = textureGrad(map, vMapUv, dFdx(vMapUv) + vec2(uSmear, 0.), dFdy(vMapUv));
        float mk = clamp((ty.g - ty.r) * 1.05, 0., 1.);
        diffuseColor.rgb = mix(ty.rrr, uBand * .92, mk * uMark);`,
      );
  };
  m.customProgramCacheKey = () => 'tyre';
  return m;
}

// ---- shapes ----
const memo = new WeakMap(); // per car: buffers are never shared between cars, so one can be thrown away alone
const segs = (level) => (level > 1 ? 40 : level > 0 ? 32 : 22);

function tyre(r, w, rim, level) {
  const hw = w / 2,
    H = r - rim,
    n = segs(level),
    wall = [
      [rim - 0.003, hw * 0.88],
      [rim + 0.006, hw * 0.955],
      [rim + H * 0.22, hw * 1.0],
      [rim + H * 0.5, hw * 1.02],
      [rim + H * 0.76, hw * 1.0],
      [r - 0.013, hw * 0.955],
      [r - 0.004, hw * 0.885],
    ].filter((_, i) => level > 0 || (i !== 1 && i !== 3)),
    crown = [0.885, 0.72, 0.36, 0, -0.36, -0.72, -0.885].filter((_, i) => level > 0 || i % 3 === 0),
    top = 1 - 1 / ROWS,
    low = 1 - (STRIP - 1) / ROWS,
    vw = (i) => mix(low, top, Math.max(0, (wall[i][0] - rim) / H)),
    outer = lathe(wall, n, { deg: 50, uv: (j, t) => [t * 2, vw(j)] }),
    inner = lathe(wall.map(([a, b]) => [a, -b]).reverse(), n, { deg: 50, uv: (j, t) => [-t * 2, vw(wall.length - 1 - j)] }), // prettier-ignore
    tread = lathe(
      crown.map((k) => [r - 0.004 * (k / 0.885) ** 4, hw * k]),
      n,
      { deg: 50, uv: (j, t) => [t * 2, 1 - (STRIP + 2 + (0.5 - crown[j] / 1.77) * (STRIP - 4)) / ROWS] },
    );
  // one normal where tread and walls meet, or the shoulder would show an edge
  for (const [g, s] of [
    [outer, 1],
    [inner, -1],
    [tread, 0],
  ]) {
    const P = g.attributes.position,
      N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i),
        z = P.getZ(i),
        R = Math.hypot(y, z);
      if (Math.abs(R - (r - 0.004)) > 5e-4 || Math.abs(Math.abs(P.getX(i)) - hw * 0.885) > 1e-3) continue;
      const q = s || Math.sign(P.getX(i));
      N.setXYZ(i, q * 0.42, (y / R) * 0.907, (z / R) * 0.907);
    }
  }
  return join([outer, tread, inner].map((g) => ({ g })));
}

function rimParts(id, r, w, front, level) {
  const S = STYLE[id],
    rim = r * S.rim,
    hw = w / 2,
    n = segs(level),
    f0 = hw * S.face[front ? 0 : 2],
    f1 = hw * S.face[front ? 1 : 3],
    R1 = rim - 0.014,
    face = (t) => mix(f0, f1, t ** 1.4) + S.bow * Math.sin(Math.PI * t),
    lip = [],
    spokes = [];
  // stepped lip: flange, a step down, then the seat the spokes run into
  lip.push(
    lathe(
      [
        [rim + 0.003, hw * 0.9],
        [rim + 0.004, hw * 0.955],
        [rim - 0.003, hw * 0.975],
        [rim - 0.009, hw * 0.96],
        [rim - 0.011, hw * 0.9],
        [rim - 0.018, hw * 0.885],
        [rim - 0.02, hw * 0.78],
      ]
        .filter((_, i) => level > 0 || i % 2 === 0)
        .reverse(),
      n,
    ),
  );
  // hub: a bowl for the centre lock, or a flat pad for five nuts
  const h = S.hub,
    nut5 = id === 'club';
  lip.push(
    lathe(
      nut5
        ? [[0.0005, f0 + 0.004], [0.03, f0 + 0.004], [0.034, f0 - 0.004], [h - 0.006, f0 - 0.004], [h, f0 - 0.012], [h, f0 - 0.04]]
        : [[0.028, f0 - 0.016], [0.034, f0 - 0.014], [h - 0.01, f0 + 0.006], [h - 0.004, f0 + 0.006], [h + 0.001, f0 - 0.002], [h + 0.002, f0 - 0.04]], // prettier-ignore
      level > 0 ? 24 : 12,
    ),
  );
  const m = level > 1 ? 4 : level > 0 ? 3 : 2;
  for (let k = 0; k < S.n; k++)
    for (const s of S.pair ? [1, -1] : [0]) {
      const rings = [];
      for (let i = 0; i <= m; i++) {
        const t = i / m,
          R = mix(h - 0.006, R1, t),
          a = (k / S.n) * TAU + (s ? s * mix(S.pair[0], S.pair[1], id === 'club' ? t ** 1.3 : t) : 0),
          // the foot widens where it grows out of hub and rim
          b = (mix(S.w[0], S.w[1], t) / 2) * (1 + 0.45 * smooth(0.2, 0, t) + 0.55 * smooth(0.82, 1, t)),
          x = face(t),
          th = S.th * mix(1.25, 0.9, t),
          tw = (S.twist || 0) * (1 - t * 0.6),
          c = 0.3,
          q = level > 0 ? [[-1, -th], [-1, -th * c * 0.6], [-0.62, 0], [0.62, 0], [1, -th * c * 0.6], [1, -th]] : [[-1, -th], [-0.8, 0], [0.8, 0], [1, -th]]; // prettier-ignore
        rings.push(
          q.map(([u, d]) => {
            const U = u * b,
              y = R,
              z = -U * Math.cos(tw) + d * Math.sin(tw);
            return [x + d * Math.cos(tw) + U * Math.sin(tw), y * Math.cos(a) + z * Math.sin(a), -y * Math.sin(a) + z * Math.cos(a)];
          }),
        );
      }
      spokes.push(loft(rings, { cap: false, deg: 40 }));
    }
  // barrel, seen from inside; it goes on behind the spokes to the inner flange
  const barrel = lathe(
    [
      [rim + 0.003, -hw * 0.95],
      [rim - 0.012, -hw * 0.95],
      [rim - 0.02, -hw * 0.75],
      [rim - 0.034, -hw * 0.1],
      [rim - 0.022, hw * 0.55],
      [rim - 0.019, hw * 0.8],
    ],
    n,
  );
  const nut = [];
  if (nut5)
    for (let k = 0; k < 5; k++) {
      const a = ((k + 0.5) / 5) * TAU,
        g = lathe([[0.012, f0 - 0.012], [0.0105, f0 + 0.012], [0.0085, f0 + 0.016], [0.0005, f0 + 0.016]].reverse(), 6, { deg: 20 }); // prettier-ignore
      nut.push(at(g, 0, 0.049 * Math.cos(a), -0.049 * Math.sin(a)));
    }
  else {
    // centre lock: a flanged hexagon with a bore and its safety pin
    nut.push(lathe([[0.037, f0 - 0.016], [0.037, f0 - 0.006], [0.031, f0 - 0.004]].reverse(), level > 0 ? 20 : 10)); // prettier-ignore
    nut.push(lathe([[0.031, f0 - 0.006], [0.0295, f0 + 0.024], [0.026, f0 + 0.029], [0.015, f0 + 0.029], [0.0135, f0 + 0.008]].reverse(), 6, { deg: 20 })); // prettier-ignore
  }
  const bits = [];
  if (level > 0) {
    if (!nut5) {
      bits.push([lathe([[0.0135, f0 + 0.009], [0.0005, f0 + 0.009]].reverse(), 12), 'steel']); // prettier-ignore
      bits.push([block(0.006, 0.05, 0.006).translate(f0 + 0.031, 0, 0), 'steel']);
    }
    // valve and two balance weights
    bits.push([block(0.03, 0.008, 0.008).translate(hw * 0.8, rim - 0.03, 0.03), 'black']);
    for (const a of [2.1, 2.3]) bits.push([at(block(0.02, 0.004, 0.022).translate(hw * 0.35, rim - 0.029, 0), 0, 0, 0, a), 'steel']);
  }
  return { lip, spokes, barrel, nut, bits, face, hub: h, R1, S };
}

// Plain geometries of one wheel for whoever wants to batch loose ones: { tyre, band, rim, inner, nut }.
// Axle along x, outer face towards +x, centred on the hub. inner is the barrel; band the painted compound bars.
export function wheelParts(spec, front, level) {
  const r = front ? spec.wheel.rF : spec.wheel.rR,
    w = front ? spec.wheel.wF : spec.wheel.wR,
    rim = r * STYLE[spec.id].rim,
    H = r - rim,
    q = rimParts(spec.id, r, w, front, level),
    one = (list) => join(list.map((g) => ({ g }))),
    bars = [];
  for (const k of [0, 1])
    for (const [y0, y1, a0, a1] of [
      [0.585, 0.7, 70, 450],
      [0.445, 0.515, 110, 410],
    ]) {
      const n = level > 0 ? 12 : 6,
        x = (w / 2) * 1.02 + 0.0015,
        P = [y1, y0].map((v) =>
          Array.from({ length: n + 1 }, (_, i) => {
            const a = (mix(a0, a1, i / n) / 1024 + k) * Math.PI,
              R = rim + H * v;
            return [x, R * Math.cos(a), -R * Math.sin(a)];
          }),
        );
      bars.push(loft(P.reverse(), { closed: false }));
    }
  return { tyre: tyre(r, w, rim, level), band: one(bars), rim: one([...q.lip, ...q.spokes]), inner: q.barrel, nut: one(q.nut) };
}

// everything the wheels of one axle share
function axle(spec, front, level, M) {
  if (!memo.has(M)) memo.set(M, {});
  const kept = memo.get(M);
  if (kept[front]) return kept[front];
  const r = front ? spec.wheel.rF : spec.wheel.rR,
    w = front ? spec.wheel.wF : spec.wheel.wR,
    rim = r * STYLE[spec.id].rim,
    hw = w / 2,
    q = rimParts(spec.id, r, w, front, level),
    { S } = q,
    count = (l) => l.reduce((a, g) => a + g.index.count, 0),
    A = { r, w, rim, solid: count(q.lip) };
  A.tyre = tyre(r, w, rim, level);
  A.rim = join([...q.lip, ...q.spokes].map((g) => ({ g })));
  A.trim = join([
    { g: dress(q.barrel, ['#1b1e20', 0.45, 0.6]) },
    ...q.nut.map((g) => ({ g: dress(g, spec.id === 'club' ? 'steel' : ['#c12a1d', 0.3, 0.55]) })),
    ...q.bits.map(([g, look]) => ({ g: dress(g, look) })),
  ]);
  // the spokes as they look when they run together: how much of each radius they cover
  if (level > 0) {
    const rows = 5,
      n = segs(level),
      pos = [],
      C = [],
      I = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= n; i++) {
        const t = j / rows,
          R = mix(q.hub, q.R1, t),
          a = (i / n) * TAU,
          cover = Math.min(1, (S.n * (S.pair ? 2 : 1) * mix(S.w[0], S.w[1], t) * 1.1) / (TAU * R));
        pos.push(q.face(t) - 0.004, R * Math.cos(a), -R * Math.sin(a));
        C.push(1, 1, 1, Math.min(0.94, cover ** 0.8 + 0.3 * smooth(0.85, 1, t) + 0.3 * smooth(0.15, 0, t)));
        if (j < rows && i < n) {
          const o = j * (n + 1) + i;
          I.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
        }
      }
    A.blur = new THREE.BufferGeometry();
    A.blur.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    A.blur.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
    A.blur.setIndex(I);
    A.blur.computeVertexNormals();
  }
  // ---- brakes: these stay on the car ----
  const D = spec.dims.open ? rim * 0.8 : rim * 0.76,
    flat = (g) => {
      // texture straight on to the face
      const P = g.attributes.position,
        U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) U.setXY(i, 0.5 - P.getZ(i) / D / 2, 0.5 + P.getY(i) / D / 2);
      return g;
    },
    x0 = hw * 0.02;
  A.D = D;
  A.disc = flat(
    lathe(
      [[D, x0 - 0.017], [D, x0 + 0.017], [D * 0.58, x0 + 0.017], [D * 0.56, x0 + 0.026], [0.07, x0 + 0.044], [0.058, x0 + 0.05], [0.03, x0 + 0.05], [0.026, x0 + 0.075], [0.0005, x0 + 0.075]].reverse(), // prettier-ignore
      level > 0 ? 40 : 20,
    ),
  );
  // caliper: a curved block round the edge of the disc, two halves with a bridge
  const cal = [],
    a0 = 0.62,
    arc = (R0, R1, x1, x2, a) => {
      const k = level > 0 ? 8 : 4,
        rings = [];
      for (let i = 0; i <= k; i++) {
        const b = mix(-a, a, i / k),
          e = 0.12 * (R1 - R0),
          f = i === 0 || i === k ? 0.86 : 1,
          m = (x1 + x2) / 2,
          X = (x) => m + (x - m) * f;
        rings.push(
          [[R0, x1], [R1 - e, x1], [R1, x1 + e], [R1, x2 - e], [R1 - e, x2], [R0, x2]].map(([R, x]) => [X(x), R * Math.sin(b), R * Math.cos(b)]), // prettier-ignore
        );
      }
      return loft(rings, { deg: 30 });
    };
  cal.push(arc(D * 0.66, D * 1.08, x0 + 0.02, x0 + 0.058, a0), arc(D * 0.66, D * 1.08, x0 - 0.058, x0 - 0.02, a0));
  cal.push(arc(D * 1.02, D * 1.1, x0 - 0.03, x0 + 0.03, a0 * 0.5));
  if (level > 0)
    for (const b of [-0.36, 0, 0.36])
      cal.push(at(lathe([[0.021, x0 + 0.05], [0.02, x0 + 0.063], [0.014, x0 + 0.065], [0.0005, x0 + 0.062]].reverse(), 14), 0, D * 0.84 * Math.sin(b), D * 0.84 * Math.cos(b))); // prettier-ignore
  A.cal = join(cal.map((g) => ({ g })));
  // open wheels: the brakes sit in a carbon drum fed by a scoop, all one sees from the front and from the cockpit
  if (spec.dims.open) {
    const k = level > 0 ? 28 : 14,
      R = rim * 0.88;
    A.duct = join(
      [
        [lathe([[R * 0.7, x0 - 0.02], [R, x0 - 0.03], [R, -hw * 0.98], [R * 0.93, -hw * 1.06], [0.05, -hw * 1.1]], k), 'weave'], // prettier-ignore
        [
          prism(
            [
              [0.03, -0.085],
              [0.13, -0.075],
              [0.14, 0.08],
              [0.03, 0.09],
            ],
            (z, y, t) => [-hw * 1.08 - 0.055 * (t < 0.5 ? 0 : 1), y, z + 0.02],
          ),
          'satin',
        ],
        [at(block(0.004, 0.125, 0.075), -hw * 1.08 - 0.028, 0, 0.158), 'deep'],
      ].map(([g, look]) => ({ g: dress(g, look) })),
    );
  }
  return (kept[front] = A);
}
// the same vertices under another geometry object, so each wheel can be thrown away or drawn in part by itself
const share = (g) => {
  const o = new THREE.BufferGeometry();
  for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
  o.setIndex(g.index);
  return o;
};

// brake disc face: iron with drilled holes and a dark bell; the second picture says where it can glow
export function discMaps() {
  const face = (glow) =>
    canvasTex(
      256,
      256,
      (g) => {
        g.fillStyle = glow ? '#000' : '#3a3d40';
        g.fillRect(0, 0, 256, 256);
        g.translate(128, 128);
        const ring = (R, c) => {
          g.fillStyle = c;
          g.beginPath();
          g.arc(0, 0, R, 0, TAU);
          g.fill();
        };
        ring(128, glow ? '#fff' : '#8d9194');
        if (!glow)
          for (let k = 0; k < 9; k++) {
            g.strokeStyle = k % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.1)';
            g.lineWidth = 3;
            g.beginPath();
            g.arc(0, 0, 78 + k * 5.6, 0, TAU);
            g.stroke();
          }
        for (let k = 0; k < 36; k++) {
          g.rotate(TAU / 36);
          g.fillStyle = '#08090a';
          for (const [R, a] of [[84, 0], [99, 0.06], [114, 0.12]]) { g.beginPath(); g.arc(R * Math.cos(a), R * Math.sin(a), 3, 0, TAU); g.fill(); } // prettier-ignore
        }
        ring(73, glow ? '#000' : '#1b1d1f');
        if (glow) return;
        ring(66, '#2e3134');
        g.fillStyle = '#a4a9ad';
        for (let k = 0; k < 10; k++) {
          g.rotate(TAU / 10);
          g.beginPath();
          g.arc(66, 0, 4, 0, TAU);
          g.fill();
        }
        ring(40, '#6d7276');
        ring(22, '#a4a9ad');
      },
      { aniso: 4 },
    );
  return [face(false), face(true)];
}

export function wheelMesh(r, w, spec, i, M, level = 2) {
  const front = i < 2,
    turn = i % 2 === 0 ? 0 : Math.PI,
    A = axle(spec, front, level, M),
    g = new THREE.Group(),
    spin = new THREE.Group(),
    put = (geo, m, to, cast) => {
      const k = new THREE.Mesh(share(geo), m);
      k.rotation.y = turn;
      k.castShadow = cast;
      k.receiveShadow = true;
      to.add(k);
      return k;
    };
  const tm = put(A.tyre, M.tyre, spin, true),
    rm = put(A.rim, M.rim, spin, false);
  put(A.trim, M.trim, spin, false);
  const dm = new THREE.MeshStandardMaterial({
      color: M.discMaps?.[0] ? 0xffffff : 0x87898c,
      map: M.discMaps?.[0] || null,
      emissiveMap: M.discMaps?.[1] || null,
      metalness: 0.65,
      roughness: 0.42,
      emissive: '#ff4a10',
      emissiveIntensity: 0,
    }),
    rotor = put(A.disc, dm, g, false),
    cal = put(A.cal, M.cal, g, false);
  rotor.castShadow = level > 0;
  cal.rotation.set((front ? 1 : 0) * Math.PI, turn, 0, 'YXZ');
  if (turn) cal.rotation.x += Math.PI;
  if (A.duct) put(A.duct, M.trim, g, false);
  // spokes in motion, only built where it can be seen
  let blur = null;
  if (level > 0 && M.rim.isMeshStandardMaterial) {
    const bm = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      metalness: 0.6,
      roughness: 0.45,
    });
    blur = put(A.blur, bm, spin, false);
    blur.visible = false;
  }
  g.add(spin);
  g.userData = {
    spin,
    disc: dm,
    rotor,
    r,
    tyre: tm,
    band: new THREE.Object3D(), // the compound bars are painted on the tyre now, see M.band
    show(on) {
      spin.visible = on;
    },
    // rad/s: from about 25 the spokes run together, from 45 only the smear is left
    speed(om) {
      if (!i && M.tyre.userData.uSmear) M.tyre.userData.uSmear.value = Math.min(0.2, Math.abs(om) * 0.0026);
      if (!blur) return;
      const k = spin.visible && g.visible ? smooth(22, 45, Math.abs(om)) : 0;
      blur.visible = k > 0;
      blur.material.opacity = k;
      blur.material.color.copy(M.rim.color);
      rm.geometry.setDrawRange(0, k > 0.99 ? A.solid : Infinity);
    },
    dispose() {
      dm.dispose();
      blur?.material.dispose();
    },
  };
  return g;
}
export const treadOf = (compound, road) => (road && compound !== 'wet' ? TREAD.road : (TREAD[compound] ?? 0));
