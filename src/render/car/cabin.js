// What the closed cars' interiors have in common: pillars, roof lining and door tops that follow the body's own cabin sections,
// the window openings the sun comes through, and the solids that shade the cabin.
import { THREE, mix, smooth } from '../shared.js';
import { grid, mirrorX } from './geo.js';
import { surface, rbox, cut, lod } from './cabin_kit.js';

// a point on the cabin section at z, k from 0 (roof middle) over 7 (glass edge) to 14 (belt line), pulled inwards by `off`
export function onShell(shape, z, k, off = 0) {
  const r = shape.cabin(z),
    a = Math.min(13, Math.floor(k)),
    f = k - a,
    p = [0, 1, 2].map((i) => mix(r[a][i], r[a + 1][i], f)),
    q = r[Math.min(14, a + 2)],
    o = r[Math.max(0, a - 1)];
  // inward: across the section, towards the middle of the cabin
  const tx = q[0] - o[0],
    ty = q[1] - o[1],
    l = Math.hypot(tx, ty) || 1;
  p[0] += (ty / l) * off;
  p[1] -= (tx / l) * off;
  return p;
}
const both = (g) => [g, mirrorX(g)];

// Slim pillar trims, the rail over the side glass, the header over the windscreen and the lining. Returns a list of [geometry, name].
export function greenhouse(shape, { slim = 0.012, header = 0.05 } = {}) {
  const { C } = shape,
    out = [],
    P = (z, k, o) => onShell(shape, z, k, o);
  // front pillar, from the header down to the dash: glass edge to quarter window
  const pil = [],
    np = cut(16, 5);
  for (let i = 0; i <= np; i++) {
    const z = mix(C.wsTop - 0.02, C.z1 - 0.03, i / np);
    pil.push([P(z, 6.75, 0.001), P(z, 6.95, slim), P(z, 7.4, slim * 1.35), P(z, 8.1, slim * 1.35), P(z, 8.55, slim), P(z, 8.75, 0.001)]);
  }
  both(surface(pil)).forEach((g) => out.push([g, 'pillar']));
  // the short post behind the quarter window
  const post = [],
    zp = C.sideA - 0.175;
  for (let i = 0; i <= 6; i++) {
    const k = mix(8.4, 13.6, i / 6);
    post.push([P(zp - 0.03, k, 0.001), P(zp - 0.022, k, slim * 0.9), P(zp + 0.022, k, slim * 0.9), P(zp + 0.03, k, 0.001)]);
  }
  both(surface(post)).forEach((g) => out.push([g, 'pillar']));
  // rail above the door glass, then the lining between the rails
  const rail = [],
    nr = cut(18, 6);
  for (let i = 0; i <= nr; i++) {
    const z = mix(C.wsTop - 0.01, C.rgBot + 0.1, i / nr);
    rail.push([P(z, 6.2, 0.012), P(z, 6.8, 0.03), P(z, 7.4, 0.036), P(z, 8.0, 0.028), P(z, 8.25, 0.002)]);
  }
  both(surface(rail)).forEach((g) => out.push([g, 'rail']));
  const lin = [],
    nl = cut(12, 4);
  for (let i = 0; i <= nl; i++) {
    const z = mix(C.wsTop + 0.012, C.rgTop + 0.02, i / nl),
      row = [];
    for (let k = -7; k <= 7; k++) {
      const p = P(z, Math.abs(k), i ? 0.012 + 0.012 * smooth(0, 2, i) : 0.004);
      row.push([k < 0 ? -p[0] : p[0], p[1], p[2]]);
    }
    lin.push(row);
  }
  out.push([surface(lin), 'roof']);
  // the painted band along the top of the windscreen
  const hd = [], step = lod.k < 0.5 ? 2 : 1;
  for (let i = -1; i <= 3; i++) {
    // starts a little behind the lining's edge and below it, so no light shows between the two
    const z = i < 0 ? C.wsTop - 0.02 : C.wsTop + 0.012 + (header * i) / 3,
      row = [];
    for (let k = -13; k <= 13; k += step) {
      const p = P(z, Math.abs(k) * 0.52, i < 1 ? 0.016 : 0.004);
      row.push([k < 0 ? -p[0] : p[0], p[1], p[2]]);
    }
    hd.push(row);
  }
  out.push([surface(hd), 'band']);
  return out;
}
// the four openings as flat quads, for the sun test in trim.js
export function windowsOf(shape) {
  const { C } = shape,
    P = (z, k) => onShell(shape, z, k),
    m = (p) => [-p[0], p[1], p[2]],
    a = P(C.wsTop + 0.03, 6.6),
    b = P(C.z1 - 0.06, 6.6),
    s = [P(C.sideA + 0.02, 8.4), P(C.sideA + 0.06, 13.2), P(C.sideB + 0.12, 13), P(C.sideB + 0.16, 8.3)],
    r0 = P(C.rgTop, 5.8),
    r1 = P(C.rgBot, 5.8);
  return [[a, b, m(b), m(a)], s, s.map(m), [r0, r1, m(r1), m(r0)]];
}
// door: a card from the belt line down, lofted along the car. prof(z, belt) gives [inset from the belt, height] pairs
export function door(shape, z0, z1, prof, n = 22) {
  n = cut(n, 6);
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const z = mix(z0, z1, i / n),
      w = Math.min(shape.bf(z), 0.79),
      y = shape.skin(z, w) - 0.022;
    rows.push(prof(z, y).map(([d, h]) => [w - d, h, z]));
  }
  return both(surface(rows));
}
// plain solids for the shade bake: what keeps light out of the cabin besides the trim itself
export function hull(shape) {
  const { C } = shape,
    L = [];
  for (const s of [1, -1]) {
    L.push(rbox(0.04, 0.72, 2.3, 0.004).translate(s * 0.84, 0.42, -0.35));
  }
  L.push(
    rbox(1.7, 0.04, 2.4, 0.004).translate(0, 0.17, -0.35),
    rbox(1.6, 0.6, 0.04, 0.004).translate(0, 0.5, 0.78),
    rbox(1.5, 0.7, 0.04, 0.004).translate(0, 0.5, C.sideB - 0.1),
  );
  return L;
}
export { grid, THREE };
