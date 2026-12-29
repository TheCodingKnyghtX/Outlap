// Combined-slip tyre. A Magic Formula curve is evaluated on a normalised slip
// vector, so braking and cornering share one friction budget.
export function fitCurve(q, C) {
  // choose E so that the curve peaks at exactly 1 with initial slope q
  const B = q / C,
    T = Math.tan(Math.PI / (2 * C)),
    E = (B - T) / (B - Math.atan(B));
  return { B, C, E };
}
export function mf(c, r) {
  const x = c.B * r;
  return Math.sin(c.C * Math.atan(x - c.E * (x - Math.atan(x))));
}

const ss = (a, b, x) => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};

// grip multiplier for a given tread (0 slick … 1 full wet) on a water film (mm)
export function wetGrip(tread, film, v, wear) {
  if (film < 0.004) return 1;
  const t = Math.max(0, tread - wear * 0.45 * tread);
  // damp-surface friction loss
  const slick = 0.4 + 0.6 / (1 + Math.pow(film / 0.13, 1.15));
  const inter = 0.62 + 0.38 / (1 + Math.pow(film / 0.85, 1.5));
  const full = 0.74 + 0.26 / (1 + Math.pow(film / 1.9, 1.7));
  const base = t <= 0.5 ? slick + (inter - slick) * (t / 0.5) : inter + (full - inter) * ((t - 0.5) / 0.5);
  // aquaplaning: water supports part of the load above a critical speed
  const vc = (16 + 34 * Math.min(t, 0.5) * 2 * 0.72 + 44 * Math.max(0, t - 0.5) * 2 * 0.75) / Math.sqrt(Math.max(0.05, film));
  return base * (1 - 0.72 * ss(vc * 0.85, vc * 2.0, v));
}
export function tempGrip(T, opt, win) {
  const d = (T - opt) / win;
  return d < 0 ? Math.max(0.74, 1 - 0.085 * d * d) : Math.max(0.68, 1 - 0.1 * d * d);
}
export function wearGrip(w) {
  return 1 - 0.09 * w - 0.34 * ss(0.72, 1.0, w);
}
