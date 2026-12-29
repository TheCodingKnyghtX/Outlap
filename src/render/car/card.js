// Side views for the paint picker: the real design on the real body, looked up pixel by pixel, with no 3D involved.
import { paintMap, inkPanels } from './sheet.js';
import { paintCar, liveryOf } from './liveries.js';
import { SPOT } from './painter.js';
import { CARS } from '../../sim/cars.js';

const W = 280,
  H = 104,
  SHEET = 640, // width of the small sheet the design is drawn on first
  look = {};
// for one car: which sheet pixel every card pixel shows, from its left side
function table(id) {
  if (look[id]) return look[id];
  const map = paintMap(id),
    s = CARS[id],
    open = id === 'formula',
    at = SPOT[id],
    z1 = s.dims.front + 0.12,
    z0 = -s.dims.rear - 0.12,
    k = (W - 8) / (z1 - z0), // card pixels per metre
    ground = H - 8,
    Q = 2, // looked up at twice the size, then averaged
    n = W * Q,
    m = H * Q,
    I = new Int32Array(n * m).fill(-1),
    f = SHEET / map.w,
    sw = SHEET,
    names = open ? ['pod', 'tub', 'cover'] : ['shell', 'roof'],
    rects = names.map((name) => map.parts.find((p) => p.name === name && p.s === 1));
  for (let i = 0; i < n; i++) {
    const z = z1 - (i / Q - 4) / k; // nose to the left
    names.forEach((name, q) => {
      const r = rects[q],
        a = map.inverse(r.x + 0.5, r.y + r.h / 2),
        b = map.inverse(r.x + r.w - 0.5, r.y + r.h / 2),
        px = r.x + ((z - a.z) / (b.z - a.z)) * r.w;
      if (px < r.x || px >= r.x + r.w) return;
      // walk down the section and fill the card column from height to height
      let last = null;
      for (let j = 0; j <= 64; j++) {
        const t = name === 'roof' ? 1 - j / 64 : j / 64,
          py = Math.min(r.y + r.h - 0.6, r.y + 0.3 + t * (r.h - 0.6)),
          h = map.inverse(px, py);
        if (!h) continue;
        if (last && h.y < last[0] - 1e-5) {
          const y0 = Math.round((ground - last[0] * k) * Q),
            y1 = Math.round((ground - h.y * k) * Q);
          for (let y = Math.max(0, y0); y < Math.min(m, y1); y++) {
            const u = (y - y0) / Math.max(1, y1 - y0),
              sy = Math.min(Math.round(map.h * f) - 1, Math.floor((last[1] + (py - last[1]) * u) * f)),
              o = y * n + i;
            // the lower body stands further out than the cabin, and the sidepod further than the tub
            if (I[o] < 0) I[o] = sy * sw + Math.min(sw - 1, Math.floor(px * f));
          }
        }
        if (!last || h.y < last[0]) last = [h.y, py];
      }
    });
  }
  return (look[id] = { map, I, n, m, Q, k, z1, ground, at, open, s, f });
}

export function drawCard(id, car, number) {
  const T = table(car),
    { map, I, n, m, k, z1, ground, at, open, s, f } = T,
    L = liveryOf(id, car);
  const sheet = document.createElement('canvas');
  sheet.width = SHEET;
  sheet.height = Math.round(map.h * f);
  const sg = sheet.getContext('2d', { willReadFrequently: true });
  sg.scale(f, f);
  paintCar(sg, L, car, number, map);
  inkPanels(sg, car);
  const src = new Uint32Array(sg.getImageData(0, 0, sheet.width, sheet.height).data.buffer),
    big = document.createElement('canvas');
  big.width = n;
  big.height = m;
  const bg = big.getContext('2d'),
    im = bg.createImageData(n, m),
    out = new Uint32Array(im.data.buffer);
  for (let i = 0; i < I.length; i++) if (I[i] >= 0) out[i] = src[I[i]];
  bg.putImageData(im, 0, 0);
  // ---- everything that is not paint, in card units
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d'),
    X = (z) => 4 + (z1 - z) * k,
    Y = (y) => ground - y * k,
    shape = (P, c) => {
      g.fillStyle = c;
      g.beginPath();
      P.forEach(([z, y], i) => (i ? g.lineTo(X(z), Y(y)) : g.moveTo(X(z), Y(y))));
      g.closePath();
      g.fill();
    },
    panel = (name, z, y, w, h) => {
      const p = map.panels[name];
      if (p) g.drawImage(sheet, p.x * f, p.y * f, p.w * f, p.h * f, X(z + w / 2), Y(y + h / 2), w * k, h * k);
    },
    dark = '#15191b';
  g.imageSmoothingQuality = 'high';
  g.fillStyle = 'rgba(10,20,24,.22)';
  g.beginPath();
  g.ellipse(W / 2, ground + 1, W * 0.47, 4.5, 0, 0, 7);
  g.fill();
  if (!open) {
    const zf = at.axF,
      zr = at.axR;
    shape([[zf + 0.6, 0.12], [zr - 0.7, 0.12], [zr - 0.5, 0.7], [zf + 0.4, 0.7]], dark); // prettier-ignore
    if (car === 'gt') shape([[z1 - 0.14, 0.09], [zf + 0.3, 0.09], [zf + 0.3, 0.16], [z1 - 0.14, 0.13]], dark); // prettier-ignore
  } else {
    shape([[1.1, 0.06], [-1.9, 0.06], [-1.9, 0.12], [1.1, 0.12]], dark); // prettier-ignore
    shape([[2.62, 0.05], [2.12, 0.05], [2.12, 0.1], [2.62, 0.1]], dark); // prettier-ignore
    shape([[-1.55, 0.35], [-1.75, 0.35], [-1.95, 0.9], [-1.8, 0.9]], dark); // prettier-ignore
  }
  g.drawImage(big, 0, 0, W, H);
  // light from above
  g.globalCompositeOperation = 'source-atop';
  const q = g.createLinearGradient(0, Y(s.dims.high), 0, Y(0.15));
  q.addColorStop(0, 'rgba(255,255,255,.2)');
  q.addColorStop(0.4, 'rgba(255,255,255,0)');
  q.addColorStop(1, 'rgba(0,10,16,.34)');
  g.fillStyle = q;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  if (!open) {
    // side glass, and the edge of the windscreen
    const c = car === 'gt' ? { a: [0.14, 0.94], b: [-0.08, 1.11], c: [-0.56, 1.12], d: [-0.96, 0.95], w: [0.6, 0.9], t: [0.06, 1.13] } : { a: [0.12, 0.97], b: [-0.1, 1.19], c: [-0.6, 1.19], d: [-1.08, 0.98], w: [0.54, 0.94], t: [0.04, 1.21] }; // prettier-ignore
    shape([c.a, c.b, c.c, c.d], '#1b2429');
    shape([c.w, c.t, [c.t[0] - 0.05, c.t[1] - 0.02], [c.w[0] - 0.16, c.w[1] + 0.01]], '#1b2429');
    if (car === 'gt') {
      shape([[-1.98, 0.93], [-2.12, 0.93], [-2.2, 1.2], [-2.1, 1.2]], dark); // prettier-ignore
      panel('plateL', -2.185, 1.23, 0.54, 0.28);
    } else shape([[-1.86, 0.94], [-2.2, 1.0], [-2.24, 0.95], [-2.0, 0.9]], L.a); // prettier-ignore
  } else {
    disc(g, X(-0.2), Y(0.79), 0.13 * k, L.b);
    shape([[-0.02, 0.83], [-0.02, 0.75], [-0.2, 0.75], [-0.2, 0.83]], '#0d1012'); // prettier-ignore
    panel('plateL', -1.73, 0.655, 0.47, 0.65);
    panel('noseL', 2.37, 0.17, 0.5, 0.24);
  }
  const zf = open ? s.a : at.axF,
    zr = open ? -s.b : at.axR;
  for (const [z, r] of [[zf, s.wheel.rF], [zr, s.wheel.rR]]) { // prettier-ignore
    disc(g, X(z), Y(r), r * k, '#17191a');
    disc(g, X(z), Y(r), r * k * (open ? 0.56 : 0.72), '#596066');
    disc(g, X(z), Y(r), r * k * (open ? 0.5 : 0.66), '#2a2f33');
    g.strokeStyle = '#7b8389';
    g.lineWidth = 1.4;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - 0.3;
      g.moveTo(X(z), Y(r));
      g.lineTo(X(z) + Math.cos(a) * r * k * 0.6, Y(r) + Math.sin(a) * r * k * 0.6);
    }
    g.stroke();
  }
  return cv;
}
const disc = (g, x, y, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
