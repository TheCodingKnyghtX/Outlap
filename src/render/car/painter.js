// Draws paint in car metres. A design never sees pixels: it draws on the "strip" of each side, (z, a) with z forward from the
// centre of gravity and a = metres round the body from the centreline down to the sill, on plan views, and on flat panels.

// where things are on each car, in metres
export const SPOT = {
  gt: {
    fa: [1.0, 1.84],
    ra: [-1.71, -0.86],
    sh: 0.89,
    sill: 1.68,
    axF: 1.42,
    axR: -1.28,
    r: 0.395,
    num: [0.04, 0.5],
    level: 0.58,
    deck: [-1.93, 1.5, 0.66],
  },
  club: {
    fa: [0.88, 1.66],
    ra: [-1.71, -0.92],
    sh: 0.81,
    sill: 1.58,
    axF: 1.27,
    axR: -1.31,
    r: 0.37,
    num: [-0.02, 0.52],
    level: 0.6,
    deck: [-1.95, 1.3, 0.42],
  },
  formula: { fa: [1.2, 2.0], ra: [-1.8, -1.0], sh: 0.3, sill: 0.6, num: [-1, 0.2], numH: 0.13, level: 0.34 },
};
// the wrapped surfaces of a sheet as straight frames: px = x0 + z * kx, py = y0 + s * a * ka, for z0 < z < z1 and 0 < a < a1
const strips = {};
function stripsOf(map) {
  if (strips[map.id]) return strips[map.id];
  const o = {},
    X0 = map.X(0),
    kx = map.X(1) - X0,
    zAt = (px) => (px - X0) / kx;
  if (map.id === 'formula') {
    const zc = zAt(map.parts.find((p) => p.name === 'cover').x),
      pod = map.parts.find((p) => p.name === 'pod');
    o.body = { x0: X0, kx, y0: [0, 1024], ka: 280 / 0.92, z0: zc, z1: zAt(2048), a1: 0.92 };
    o.pod = { x0: X0, kx, y0: [296, 728], ka: 208, z0: zAt(pod.x), z1: zAt(pod.x + pod.w), a1: 1 };
  } else {
    o.shell = { x0: X0, kx, y0: [0, 1024], ka: 512 / 1.72, z0: zAt(0), z1: zAt(2048), a1: 1.72 };
    const a = map.inverse(8, 1200).z,
      b = map.inverse(1048, 1200).z,
      k = 1040 / (b - a);
    o.roof = { x0: 8 - a * k, kx: k, y0: [1280, 1280], ka: -248 / 0.95, z0: a, z1: b, a1: 0.95 };
  }
  for (const n in o) {
    // true heights over the surface, so that a height can be found again
    const f = o[n],
      nz = 96,
      na = 48,
      t = (f.t = new Float32Array((nz + 1) * (na + 1)));
    for (let i = 0; i <= nz; i++)
      for (let j = 0; j <= na; j++) {
        const z = f.z0 + ((f.z1 - f.z0) * i) / nz,
          px = Math.min(2047, f.x0 + z * f.kx),
          q = map.inverse(Math.max(px, 0), f.y0[0] + ((f.a1 * j) / na) * f.ka * 0.999);
        t[i * (na + 1) + j] = q?.y ?? -1;
      }
    Object.assign(f, { nz, na });
  }
  return (strips[map.id] = o);
}

const FONT = (w, s) => `${w} ${s}px Archivo, Arial, sans-serif`;

export class Painter {
  constructor(g, design, id, num, map, lap) {
    Object.assign(this, { g, L: design, id, num: String(num), map, lap, open: id === 'formula', at: SPOT[id], F: stripsOf(map) });
    this.main = this.open ? 'body' : 'shell';
    this.z0 = this.F[this.main].z0;
    this.z1 = this.F[this.main].z1;
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    this.fill(design.base);
  }
  fill(c) {
    this.g.fillStyle = c;
    this.g.fillRect(0, 0, this.map.w, this.map.h);
  }
  // ---- strips ------------------------------------------------------------------
  // f(g, s) with g in (z, a) metres; s = 1 left, -1 right. parts: 'shell' 'roof' on closed cars, 'body' 'pod' on the formula car
  strip(part, f, sides = [1, -1]) {
    const g = this.g,
      q = this.F[part];
    for (const s of sides) {
      g.save();
      g.transform(q.kx, 0, 0, s * q.ka, q.x0, q.y0[s > 0 ? 0 : 1]);
      g.beginPath();
      g.rect(q.z0 - 0.02, 0, q.z1 - q.z0 + 0.04, q.a1 + 0.03);
      g.clip();
      f(g, s);
      g.restore();
    }
  }
  // the same strips seen from above, (z, x) with x to the left: one drawing runs across the centreline
  plan(part, f) {
    this.strip(part, (g, s) => {
      g.scale(1, s);
      f(g, s);
    });
  }
  // every strip there is
  all(f) {
    for (const part of this.open ? ['body', 'pod'] : ['shell', 'roof']) this.strip(part, (g, s) => f(g, s, part));
  }
  // a at a true height above the ground, so that lines can run dead level. 0 where the body is lower than that
  a(z, y, part = this.main) {
    const f = this.F[part],
      u = Math.min(1, Math.max(0, (z - f.z0) / (f.z1 - f.z0))) * f.nz,
      i = Math.min(f.nz - 1, Math.floor(u)),
      find = (i) => {
        const o = i * (f.na + 1);
        for (let j = f.na; j > 0; j--) {
          const lo = f.t[o + j],
            hi = f.t[o + j - 1];
          if (lo <= y && hi > y) return ((j - 1 + (hi - y) / (hi - lo)) / f.na) * f.a1;
        }
        return f.t[o + f.na] > y ? f.a1 : 0;
      };
    return find(i) + (find(i + 1) - find(i)) * (u - i);
  }
  // a line of [z, a] points at a height, which may depend on z
  level(y, part = this.main, step = 0.03) {
    const o = [],
      { z0, z1 } = this.F[part];
    for (let z = z0; z < z1 + step; z += step) {
      const q = Math.min(z, z1);
      o.push([q, this.a(q, typeof y === 'function' ? y(q) : y, part)]);
    }
    return o;
  }
  // ---- flat panels ----------------------------------------------------------------
  // f(g, w, h) with g in metres from the panel's centre, x right and y down as you look at it
  panel(name, f) {
    const P = this.map.panels[name],
      g = this.g;
    if (!P) return;
    const o = this.map.on(name, 0, 0),
      r = this.map.on(name, 1, 0),
      d = this.map.on(name, 0, -1);
    g.save();
    g.transform(r[0] - o[0], r[1] - o[1], d[0] - o[0], d[1] - o[1], o[0], o[1]);
    g.beginPath();
    g.rect(-P.mw / 2 - 0.012, -P.mh / 2 - 0.012, P.mw + 0.024, P.mh + 0.024);
    g.clip();
    f(g, P.mw, P.mh);
    g.restore();
  }
  // both faces of the wing flap
  wing(f) {
    this.panels(['wingTop', 'wingBack'], f);
  }
  // the rear deck as the chase camera sees it: x right, y down towards the tail, from its centre. f(g, w, h)
  deck(f) {
    if (this.open) return;
    const [zc, w, h] = this.at.deck;
    this.plan('shell', (g) => {
      g.transform(0, -1, -1, 0, zc, 0);
      f(g, w, h);
    });
  }
  // [x0, y0, x1, y1] on the tail panel, y up, with neither lamps nor openings
  free() {
    return this.map.panels.tail?.free || [-0.8, -0.13, 0.8, -0.03];
  }
  // the free middle of the tail between lamps and outlet, same axes. f(g, w, h)
  tail(f) {
    const q = this.free();
    this.panel('tail', (g) => {
      g.translate((q[0] + q[2]) / 2, -(q[1] + q[3]) / 2);
      f(g, q[2] - q[0], q[3] - q[1]);
    });
  }
  panels(names, f) {
    for (const n of names) this.panel(n, (g, w, h) => f(g, w, h, n));
  }
  // ---- marks -----------------------------------------------------------------------
  poly(g, pts, fill, stroke, w) {
    g.beginPath();
    pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    if (fill) {
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = w;
      g.stroke();
    }
  }
  // everything on a strip below a line of points
  below(g, pts, fill) {
    this.poly(g, [...pts, [pts[pts.length - 1][0], 3], [pts[0][0], 3]], fill);
  }
  // text drawn at the origin in metres; h is the height of a capital
  raw(g, txt, h, fill, o = {}) {
    g.save();
    g.scale((h / 70) * (o.wide || 1), h / 70);
    g.font = FONT(o.w || 800, 100);
    g.textAlign = o.align || 'center';
    g.textBaseline = 'alphabetic';
    if (o.track) g.letterSpacing = o.track + 'px';
    if (o.line) {
      g.strokeStyle = o.line;
      g.lineWidth = ((o.lw || 0.02) * 70) / h;
      g.strokeText(txt, 0, 35);
    }
    if (fill) {
      g.fillStyle = fill;
      g.fillText(txt, 0, 35);
    }
    if (o.track) g.letterSpacing = '0px';
    g.restore();
  }
  // on a flank, upright and readable from that side
  side(g, s, txt, z, a, h, fill, o = {}) {
    g.save();
    g.translate(z, a);
    g.scale(s > 0 ? -1 : 1, 1);
    if (o.rot) g.rotate(o.rot);
    this.raw(g, txt, h, fill, o);
    g.restore();
  }
  // on a plan view, readable from behind the car, or from in front of it
  over(g, txt, z, x, h, fill, o = {}) {
    g.save();
    if (o.front) g.transform(0, 1, 1, 0, z, x);
    else g.transform(0, -1, -1, 0, z, x);
    this.raw(g, txt, h, fill, o);
    g.restore();
  }
  // width in metres of a text at capital height h
  wide(txt, h, o = {}) {
    this.g.save();
    this.g.font = FONT(o.w || 800, 100);
    const w = (this.g.measureText(txt).width * h * (o.wide || 1)) / 70;
    this.g.restore();
    return w;
  }
  // the same, made smaller if it would be wider than w
  fit(g, txt, h, w, fill, o = {}) {
    this.raw(g, txt, h * Math.min(1, w / this.wide(txt, h, o)), fill, o);
  }
  // the race number on both doors, or high on the open car's engine cover, behind the stretch that the cover shares with the tub
  number(o = {}) {
    const [z, y] = o.at || this.at.num,
      h = o.h || this.at.numH || 0.24;
    this.strip(this.main, (g, s) => {
      const a = this.open && !o.at ? y : this.a(z, y);
      if (o.plate) {
        g.save();
        g.translate(z, a);
        g.scale(s > 0 ? -1 : 1, 1);
        o.plate(g, h);
        g.restore();
      }
      this.side(g, s, this.num, z, a, h, o.fill || this.L.num, { wide: 1.06, ...o });
    });
  }
  // sponsor names in our own lettering; list: [text, z, height above ground, capital height, colour]
  words(list, o = {}) {
    this.strip(this.main, (g, s) => {
      for (const [t, z, y, h, c] of list) this.side(g, s, t, z, this.a(z, y), h, c, { w: 750, wide: 1.12, ...o });
    });
  }
}

// ---- small tools the designs share ------------------------------------------------------
// repeatable random numbers, so that a design looks the same every time
export const dice = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
export const mixHex = (a, b, t) => {
  const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    '#' +
    [0, 1, 2]
      .map((i) =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
// smooth curve through points
export const smoothLine = (P, n = 10) => {
  const o = [];
  for (let k = 0; k < P.length - 1; k++) {
    const a = P[Math.max(0, k - 1)],
      b = P[k],
      c = P[k + 1],
      d = P[Math.min(P.length - 1, k + 2)];
    for (let i = 0; i < n; i++) {
      const t = i / n;
      o.push(
        [0, 1].map(
          (q) =>
            0.5 *
            (2 * b[q] +
              (c[q] - a[q]) * t +
              (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
              (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t),
        ),
      );
    }
  }
  o.push(P[P.length - 1]);
  return o;
};
// single-stroke lettering for drawings and pencil notes: each glyph is strokes on a 4 x 6 grid
const G = {
  A: '06 20 46|14 34', B: '00 06 36 45 44 33 03|00 30 41 42 33', C: '41 30 10 01 05 16 36 45', D: '00 06 26 44 42 20 00', E: '40 00 06 46|03 33',
  F: '40 00 06|03 33', G: '41 30 10 01 05 16 36 45 43 23', H: '00 06|40 46|03 43', I: '20 26', J: '40 45 36 16 05', K: '00 06|40 03 46', L: '00 06 46',
  M: '06 00 23 40 46', N: '06 00 46 40', O: '10 01 05 16 36 45 41 30 10', P: '06 00 30 41 42 33 03', Q: '10 01 05 16 36 45 41 30 10|24 46',
  R: '06 00 30 41 42 33 03|23 46', S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40|20 26', U: '00 05 16 36 45 40', V: '00 26 40', W: '00 16 23 36 40',
  X: '00 46|40 06', Y: '00 23 40|23 26', Z: '00 40 06 46', 0: '10 01 05 16 36 45 41 30 10', 1: '11 20 26', 2: '01 10 30 41 42 06 46', 3: '00 40 22 33 44 45 36 16 05',
  4: '36 30 04 44', 5: '40 00 03 33 44 45 36 06', 6: '30 01 05 16 36 45 44 33 03', 7: '00 40 16', 8: '10 01 02 13 33 42 41 30 10|13 04 05 16 36 45 44 33',
  9: '43 13 02 01 10 30 41 43 16', '.': '26 25', ':': '22 21|25 24', '-': '13 33', '/': '06 40', ' ': '', '?': '01 10 30 41 42 23 24|26 25', '+': '23 25|14 34',
}; // prettier-ignore
export function pencil(g, txt, h, color, w, o = {}) {
  const u = h / 6,
    step = u * (o.step || 5.6),
    r = o.wobble ? dice(o.seed || 77) : null,
    j = () => (r ? (r() - 0.5) * u * o.wobble : 0);
  let x = o.align === 'left' ? 0 : -(txt.length * step - (step - 4 * u)) / 2;
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  for (const ch of String(txt).toUpperCase()) {
    const dy = j() * 1.5;
    for (const st of (G[ch] || '').split('|'))
      st.split(' ').forEach((q, i) => {
        if (!q) return;
        const X = x + +q[0] * u + j(),
          Y = (+q[1] - 3) * u + dy + j();
        i ? g.lineTo(X, Y) : g.moveTo(X, Y);
      });
    x += step;
  }
  g.stroke();
  g.restore();
}
// lines and areas of a height field, by walking the cells of a grid. f(x, y); returns [x, y] segments or polygons for one level
export function sampleField(f, x0, x1, nx, y0, y1, ny) {
  const v = new Float32Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = f(x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny);
  return { v, x0, y0, nx, ny, dx: (x1 - x0) / nx, dy: (y1 - y0) / ny };
}
const CX = [0, 1, 1, 0],
  CY = [0, 0, 1, 1];
// draws the area above height L, or, given pick, the lines at every multiple k * L for which pick(k) is true
export function traceField(g, F, L, pick) {
  const { v, nx, ny, x0, y0, dx, dy } = F,
    q = [0, 0, 0, 0];
  for (let j = 0; j < ny; j++) {
    let run = -1; // whole cells side by side become one rectangle
    for (let i = 0; i <= nx; i++) {
      const o = j * (nx + 1) + i,
        end = i === nx;
      if (!end) {
        q[0] = v[o];
        q[1] = v[o + 1];
        q[2] = v[o + nx + 2];
        q[3] = v[o + nx + 1];
      }
      const lo = Math.min(q[0], q[1], q[2], q[3]),
        hi = Math.max(q[0], q[1], q[2], q[3]);
      if (pick) {
        if (!end) for (let k = Math.ceil(lo / L); k * L <= hi; k++) if (pick(k)) cell(g, q, k * L, x0 + i * dx, y0 + j * dy, dx, dy, false);
        continue;
      }
      if (!end && lo >= L) {
        if (run < 0) run = i;
        continue;
      }
      if (run >= 0) g.rect(x0 + run * dx, y0 + j * dy, (i - run) * dx, dy);
      run = -1;
      if (!end && hi >= L) cell(g, q, L, x0 + i * dx, y0 + j * dy, dx, dy, true);
    }
  }
}
function cell(g, q, L, x, y, dx, dy, area) {
  let pen = 0;
  for (let e = 0; e < 4; e++) {
    const a = q[e],
      n = (e + 1) & 3,
      b = q[n],
      X = x + CX[e] * dx,
      Y = y + CY[e] * dy;
    if (area && a >= L) pen++ ? g.lineTo(X, Y) : g.moveTo(X, Y);
    if (a < L !== b < L) {
      const t = (L - a) / (b - a),
        u = X + (CX[n] - CX[e]) * dx * t,
        w = Y + (CY[n] - CY[e]) * dy * t;
      (area ? pen++ : pen++ & 1) ? g.lineTo(u, w) : g.moveTo(u, w);
    }
  }
  if (area && pen) g.closePath();
}
