// The paint sheet: which place on the texture belongs to which place on the car.
// The layout is fixed here; everything drawn on it belongs to liveries.js.
//
// paintMap(id) works in metres on the car and in sheet pixels (2048 wide at every quality; small sheets are only scaled):
//   side(z, y, s)   the outside of the car at height y, seen from the side     -> [px, py, part]
//   top(z, x, s)    the outside at distance x from the centreline, from above  -> [px, py, part]
//   on(part, a, b)  a flat panel, a metres to the right and b up from its centre, as you stand in front of it -> [px, py]
//   inverse(px, py) back to the car -> { part, s, x, y, z } or { part, a, b } for a flat panel, null in the gaps
//   parts           rectangles: { name, s, x, y, w, h } plus real size { mw, mh } for flat panels. Paint 8 px over the edge.
//   holes           openings that carry no paint, as outlines in sheet pixels
// s is 1 for the car's left side and -1 for its right.
import { clamp, mix } from '../shared.js';
import { coupeShape, formulaShape } from './body.js';

export const KZ = { gt: [-2.28, 2.42], club: [-2.2, 2.1], formula: [-1.95, 2.35] };
const ARC = 1.72, // metres of section on 512 rows of the closed cars' flank
  COLS = 200;

const arcsOf = (row) => {
  let a = 0;
  return row.map((p, k) => (k ? (a += Math.hypot(p[0] - row[k - 1][0], p[1] - row[k - 1][1])) : 0));
};
// even columns along the car through rows of [x, y, z] half sections, so look-ups need no splines
const table = (rows, z0, z1) => {
  const n = rows[0].length,
    arcs = rows.map(arcsOf),
    cols = [];
  for (let i = 0; i <= COLS; i++) {
    const z = mix(z0, z1, i / COLS),
      c = [];
    for (let k = 0; k < n; k++) {
      let r = 0;
      while (r < rows.length - 2 && rows[r + 1][k][2] < z) r++;
      const a = rows[r][k],
        b = rows[r + 1][k],
        t = clamp((z - a[2]) / Math.max(1e-6, b[2] - a[2]), 0, 1);
      c.push([mix(a[0], b[0], t), mix(a[1], b[1], t), mix(arcs[r][k], arcs[r + 1][k], t)]);
    }
    cols.push(c);
  }
  return cols;
};
// where a section crosses x = v (q = 0, highest hit) or y = v (q = 1, outermost hit); past its ends it is carried on straight
const cross = (c, q, v) => {
  let best = null;
  const o = 1 - q;
  for (let k = 1; k < c.length; k++) {
    const a = c[k - 1],
      b = c[k];
    if ((a[q] - v) * (b[q] - v) > 0 || a[q] === b[q]) continue;
    const t = (v - a[q]) / (b[q] - a[q]),
      m = mix(a[o], b[o], t);
    if (!best || m > best[0]) best = [m, mix(a[2], b[2], t), true];
  }
  if (best) return best;
  const e = q ? c.reduce((l, p) => (p[1] < l[1] ? p : l)) : c.reduce((l, p) => (p[0] > l[0] ? p : l));
  if (q ? v < e[1] : v > e[0]) return [-1, e[2] + Math.abs(v - e[q]), false];
  return [-1, 0, false];
};

const memo = {};
export function paintMap(id) {
  if (memo[id]) return memo[id];
  const [k0, k1] = KZ[id],
    X = (z) => ((z - k0) / (k1 - k0)) * 2048,
    Zx = (px) => mix(k0, k1, px / 2048),
    W = 2048,
    surf = [],
    parts = [],
    panels = {},
    open = id === 'formula',
    h = open ? 1024 : 1536;
  // a surface that wraps the car: px from z, py from the distance along the section
  const wrap = (name, rows, z0, z1, X, Zx, Y, Ay, rect) => {
    surf.push({ name, z0, z1, X, Zx, Y, Ay, cols: table(rows, z0, z1) });
    for (const s of [1, -1]) parts.push({ name, s, ...rect(s) });
  };
  const panel = (name, x, y, w, ph, mw, s = 0) => {
    const p = { name, s, x, y, w, h: ph, mw, mh: (mw * ph) / w };
    panels[name] = p;
    parts.push(p);
    return p;
  };
  const row3 = (f, zs) => zs.map((z) => f(z).map(([x, y]) => [x, y, z])),
    rng = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
  if (!open) {
    const B = coupeShape(id),
      { D, C } = B,
      half = (a) => Math.min(511, (a / ARC) * 512);
    wrap(
      'shell',
      row3(B.sect, B.Z),
      D.z0,
      D.z1,
      X,
      Zx,
      (a, s) => (s > 0 ? half(a) : 1024 - half(a)),
      (py) => ((py < 512 ? py : 1024 - py) / 512) * ARC,
      (s) => ({ x: 0, y: s > 0 ? 0 : 512, w: W, h: 512 }),
    );
    // roof and pillars, unrolled to both sides of row 1280
    const rx = (z) => 8 + ((z - C.z0) / (C.z1 - C.z0)) * 1040;
    wrap(
      'roof',
      B.cz.map(B.cabin),
      C.z0,
      C.z1,
      rx,
      (px) => mix(C.z0, C.z1, (px - 8) / 1040),
      (a, s) => 1280 - s * Math.min(248, (a / 0.95) * 248),
      (py) => (Math.abs(py - 1280) / 248) * 0.95,
      (s) => ({ x: 8, y: s > 0 ? 1032 : 1280, w: 1040, h: 248 }),
    );
    panel('tail', 1072, 1032, 968, 240, 1.84).at = [0, id === 'gt' ? 0.71 : 0.62, D.z0];
    // what stays clear of lamps and openings, metres from the panel's centre: [x0, y0, x1, y1]
    panels.tail.free = id === 'gt' ? [-0.3, -0.03, 0.3, 0.13] : [-0.278, -0.07, 0.278, 0.115];
    panel('wingBack', 1072, 1288, 968, 88, 1.84);
    panel('nose', 1072, 1392, 480, 136, 1.2).at = [0, id === 'gt' ? 0.33 : 0.36, D.z1];
    panel('plateL', 1568, 1392, 160, 84, 0.54, 1);
    panel('plateR', 1736, 1392, 160, 84, 0.54, -1);
    panel('mirrorL', 1912, 1392, 128, 60, 0.24, 1);
    panel('mirrorR', 1912, 1464, 128, 60, 0.24, -1);
    panel('wingTop', 1568, 1488, 328, 40, 1.84);
  } else {
    const F = formulaShape(),
      up = (a, s) => (s > 0 ? Math.min(280, (a / 0.92) * 280) : 1024 - Math.min(280, (a / 0.92) * 280)),
      dn = (py) => ((py < 512 ? py : 1024 - py) / 280) * 0.92,
      band = (z0, z1) => (s) => ({ x: X(z0), y: s > 0 ? 0 : 744, w: X(z1) - X(z0), h: 280 });
    wrap('tub', row3(F.tub, rng(...F.tubZ, 60)), ...F.tubZ, X, Zx, up, dn, band(-0.48, F.tubZ[1]));
    wrap('cover', row3(F.cover, rng(...F.coverZ, 30)), ...F.coverZ, X, Zx, up, dn, band(...F.coverZ));
    // sidepod: starts at the inner top edge, over the top and down the outside, one metre in all
    const pod = row3((z) => F.pod(z).slice(3, 20), rng(...F.podZ, 26));
    wrap(
      'pod',
      pod,
      ...F.podZ,
      X,
      Zx,
      (a, s) => (s > 0 ? 296 + Math.min(208, a * 208) : 728 - Math.min(208, a * 208)),
      (py) => (py < 512 ? py - 296 : 728 - py) / 208,
      (s) => ({ x: X(F.podZ[0]), y: s > 0 ? 296 : 520, w: X(F.podZ[1]) - X(F.podZ[0]), h: 208 }),
    );
    panel('wingBack', 1152, 296, 880, 120, 0.98);
    panel('wingTop', 1152, 432, 432, 80, 0.98);
    panel('plateL', 1600, 432, 144, 200, 0.47, 1);
    panel('plateR', 1760, 432, 144, 200, 0.47, -1);
    panel('noseL', 1152, 528, 208, 100, 0.52, 1);
    panel('noseR', 1376, 528, 208, 100, 0.52, -1);
    panel('flapL', 1152, 644, 208, 76, 0.6, 1);
    panel('flapR', 1376, 644, 208, 76, 0.6, -1);
    panel('mirrorL', 1920, 432, 112, 60, 0.15, 1);
    panel('mirrorR', 1920, 508, 112, 60, 0.15, -1);
  }
  const look = (q, z, v, s) => {
    let best = null,
      m = -9;
    for (const f of surf) {
      if (z < f.z0 - 1e-4 || z > f.z1 + 1e-4) continue;
      const u = clamp((z - f.z0) / (f.z1 - f.z0), 0, 1) * COLS,
        i = Math.min(COLS - 1, Math.floor(u)),
        a = cross(f.cols[i], q, v),
        b = cross(f.cols[i + 1], q, v),
        t = a[2] === b[2] ? u - i : a[2] ? 0 : 1,
        d = mix(a[0], b[0], t);
      if (d > m) {
        m = d;
        best = [f.X(z), f.Y(mix(a[1], b[1], t), s), f.name];
      }
    }
    if (best) return best;
    // just past the nose or tail: carry the end section on
    const f = surf[0],
      e = clamp(z, f.z0, f.z1);
    return [f.X(z), f.Y(cross(f.cols[z < f.z0 ? 0 : COLS], q, v)[1], s), f.name, e];
  };
  const M = {
    id,
    w: W,
    h,
    parts,
    panels,
    // the end of the tub lies under the engine cover but shares its rows: no words there
    holes: open ? [0, 744].map((y) => [[X(-0.82), y], [X(-0.48), y], [X(-0.48), y + 280], [X(-0.82), y + 280]]) : [], // prettier-ignore
    X,
    side: (z, y, s = 1) => look(1, z, y, s),
    top: (z, x, s = x < 0 ? -1 : 1) => look(0, z, Math.abs(x), s),
    on(name, a, b) {
      const p = panels[name];
      return [p.x + p.w / 2 + (a / p.mw) * p.w, p.y + p.h / 2 - (b / p.mh) * p.h];
    },
    inverse(px, py) {
      for (const p of parts) {
        if (px < p.x || px > p.x + p.w || py < p.y || py > p.y + p.h) continue;
        if (p.mw) return { part: p.name, a: ((px - p.x) / p.w - 0.5) * p.mw, b: (0.5 - (py - p.y) / p.h) * p.mh };
        const f = surf.find((k) => k.name === p.name),
          z = f.Zx(px),
          c = f.cols[clamp(Math.round(((z - f.z0) / (f.z1 - f.z0)) * COLS), 0, COLS)],
          arc = f.Ay(py);
        let k = 1;
        while (k < c.length - 1 && c[k][2] < arc) k++;
        const t = clamp((arc - c[k - 1][2]) / Math.max(1e-6, c[k][2] - c[k - 1][2]), 0, 1);
        return { part: p.name, s: p.s, x: p.s * mix(c[k - 1][0], c[k][0], t), y: mix(c[k - 1][1], c[k][1], t), z };
      }
      return null;
    },
    // for the meshes: texture coordinates of a point on a wrapped surface or a panel
    at(name, z, arc, s) {
      const f = surf.find((k) => k.name === name);
      return [f.X(z), f.Y(arc, s)];
    },
    uv(name, z, arc, s) {
      const [x, y] = M.at(name, z, arc, s);
      return [x / W, 1 - y / h];
    },
    uvOn(name, a, b) {
      const p = panels[name],
        [x, y] = M.on(name, a, b);
      return [clamp(x, p.x + 1.5, p.x + p.w - 1.5) / W, 1 - clamp(y, p.y + 1.5, p.y + p.h - 1.5) / h];
    },
  };
  return (memo[id] = M);
}

// Shut lines, drawn over every livery so all designs share the same car.
export function inkPanels(g, id) {
  if (id === 'formula') return;
  const X = paintMap(id).X;
  g.save();
  g.strokeStyle = 'rgba(0,0,0,.55)';
  g.lineWidth = 3;
  for (const side of [0, 1]) {
    g.save();
    if (side) {
      g.translate(0, 1024);
      g.scale(1, -1);
    }
    g.beginPath();
    for (const z of [0.52, -0.52]) {
      g.moveTo(X(z), 235);
      g.lineTo(X(z) - (z < 0 ? 12 : -6), 492);
    }
    g.moveTo(X(-0.52), 490);
    g.lineTo(X(0.52), 490);
    g.moveTo(X(0.86), 0);
    g.lineTo(X(0.8), 200);
    g.lineTo(X(1.72), 190);
    g.lineTo(X(1.95), 170);
    g.moveTo(X(-1.72), 0);
    g.lineTo(X(-1.72), 190);
    g.stroke();
    g.restore();
  }
  g.restore();
}
