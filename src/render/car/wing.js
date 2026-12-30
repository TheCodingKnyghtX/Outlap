// Aerofoils. Racing wings push down: the trailing edge is high and the belly hangs low.
import { mix } from '../shared.js';
import { loft } from './kit.js';
import { lean } from './cut.js';

// One element. (y, z) is the leading edge, ang its angle in radians, chord and camber may be functions of t (0..1 along the span).
// Gives `top` (seen from the front and above), `back` (the belly, seen from behind) or `all` as one closed solid.
// uv: [metres from the middle of the span, metres along the chord from its middle].
export function element({ span, x = 0, y, z, chord, th = 0.1, camber = 0.08, ang, bend = () => [0, 0], n = 10, steps = 1, curl = 0 }) {
  if (lean.on) n = Math.ceil(n / 2);
  const f = (v, t) => (typeof v === 'function' ? v(t) : v),
    sec = (t) => {
      const c = f(chord, t),
        a = f(ang, t),
        [dy, dz] = bend(t),
        up = [],
        dn = [],
        cs = Math.cos(a),
        sn = Math.sin(a);
      for (let i = 0; i <= n; i++) {
        // points crowd towards the leading edge, where the curve is tight
        const u = (i / n) ** 1.6,
          h = 2.6 * th * (Math.sqrt(u) * 0.55 - u * 0.36 - u * u * 0.19) + 0.004,
          m = -camber * 4 * u * (1 - u) + curl * u * u;
        const at = (v) => [y + dy + (u * sn + v * cs) * c, z + dz - (u * cs - v * sn) * c, u];
        up.push(at(m + h * 0.42));
        dn.push(at(m - h));
      }
      return { up, dn, c };
    },
    S = Array.from({ length: steps + 1 }, (_, i) => ({ t: i / steps, ...sec(i / steps) })),
    X = (t) => x + (t - 0.5) * span,
    ring = (k) => S.map((s) => s[k].map(([v, w]) => [X(s.t), v, w])),
    uv = (list) => (j, i) => [(S[j].t - 0.5) * span, (0.5 - list(j, i)) * S[j].c];
  return {
    top: () =>
      loft(
        ring('up').map((r) => r.reverse()),
        { closed: false, uv: uv((j, i) => S[j].up[n - i][2]), deg: 60 },
      ),
    back: () => loft(ring('dn'), { closed: false, uv: uv((j, i) => S[j].dn[i][2]), deg: 60 }),
    all: () =>
      loft(
        S.map((s) => [...s.up, ...s.dn.slice(1).reverse()].map(([v, w]) => [X(s.t), v, w])),
        { deg: 40, uv: (j, i, p) => [p[0] * 4, p[2] * 4] },
      ),
    // a point on the upper face: t along the span, u along the chord
    at: (t, u) => {
      const s = sec(t),
        i = Math.min(n - 1, Math.floor(u ** (1 / 1.6) * n)),
        f2 = u ** (1 / 1.6) * n - i;
      return [X(t), mix(s.up[i][0], s.up[i + 1][0], f2), mix(s.up[i][1], s.up[i + 1][1], f2)];
    },
  };
}
