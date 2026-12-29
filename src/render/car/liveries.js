// Paint schemes and the textures they are drawn into.
import { canvasTex } from '../shared.js';

export const LIVERIES = [
  { id: 'petrol', name: 'Petrol and yellow', base: '#123c4e', a: '#f2c11d', b: '#eef0ea', num: '#eef0ea' },
  { id: 'chalk', name: 'Chalk and red', base: '#e9e7de', a: '#c12a1d', b: '#1d2a33', num: '#1d2a33' },
  { id: 'papaya', name: 'Tangerine and slate', base: '#e8651a', a: '#22303a', b: '#f1efe6', num: '#f1efe6' },
  { id: 'racing', name: 'Dark green and cream', base: '#143d2b', a: '#e9dfc0', b: '#b98a2e', num: '#e9dfc0' },
  { id: 'violet', name: 'Plum and mint', base: '#3a1f4d', a: '#8fd9c0', b: '#f0eff3', num: '#f0eff3' },
];
export function liveryTex(L, kind, num) {
  const Wd = 2048,
    Hd = 1024;
  return canvasTex(
    Wd,
    Hd,
    (g) => {
      g.fillStyle = L.base;
      g.fillRect(0, 0, Wd, Hd);
      const F = (w, s) => `${w} ${s}px Archivo, Arial, sans-serif`;
      // u runs tail to nose; v runs bonnet centre to sill, one half per side
      for (const side of [0, 1]) {
        g.save();
        if (side) {
          g.translate(0, Hd);
          g.scale(1, -1);
        }
        g.fillStyle = L.a; // a sash that climbs from the front arch over the tail
        g.beginPath();
        g.moveTo(0, 512);
        g.lineTo(0, 300);
        g.lineTo(560, 300);
        g.lineTo(1080, 430);
        g.lineTo(2048, 452);
        g.lineTo(2048, 512);
        g.closePath();
        g.fill();
        g.fillStyle = L.b;
        g.beginPath();
        g.moveTo(0, 288);
        g.lineTo(565, 288);
        g.lineTo(1086, 418);
        g.lineTo(2048, 440);
        g.lineTo(2048, 448);
        g.lineTo(1080, 428);
        g.lineTo(560, 298);
        g.lineTo(0, 298);
        g.fill();
        g.fillStyle = L.a;
        g.fillRect(0, 0, Wd, 46);
        g.fillStyle = L.b;
        g.fillRect(0, 50, Wd, 9);
        g.strokeStyle = 'rgba(0,0,0,.55)';
        g.lineWidth = 3;
        g.beginPath(); // shut lines
        const X = (z) => ((z - KZ[kind][0]) / (KZ[kind][1] - KZ[kind][0])) * Wd;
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
        const word = (txt, x, y, size, fill, wgt = 800, wide = 1) => {
          g.save();
          g.translate(x, side ? Hd - y : y);
          g.scale((side ? 1 : -1) * wide, side ? -1 : 1);
          g.fillStyle = fill;
          g.font = F(wgt, size);
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(txt, 0, size * 0.06);
          g.restore();
        };
        const nx = X(0.02),
          ny = 372;
        g.fillStyle = L.num;
        g.beginPath();
        g.ellipse(nx, side ? Hd - ny : ny, 86, 60, 0, 0, 7);
        g.fill();
        word(num, nx, ny, 92, L.num === L.base ? L.a : L.base, 800, 1.18);
        word('Norbrook', X(0.74), 318, 24, L.b, 700, 1.3);
        word('Outlap', X(kind === 'gt' ? -1.97 : -1.92), 384, 27, L.base, 800, 1.4);
        word('Halden Oil', X(0.02), 462, 26, L.b, 700, 1.3);
      }
    },
    { aniso: 8 },
  );
}
export const KZ = { gt: [-2.28, 2.42], club: [-2.2, 2.1], formula: [-1.95, 2.35] };

export function formulaTex(L, num) {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = L.base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = L.a;
    g.fillRect(0, 0, w, 26);
    g.fillRect(0, h - 26, w, 26);
    g.fillStyle = L.b;
    g.fillRect(0, 26, w, 7);
    g.fillRect(0, h - 33, w, 7);
    for (const s of [0, 1]) {
      const Y = (v) => (s ? h - v : v);
      g.fillStyle = L.a;
      g.beginPath();
      g.moveTo(0, Y(120));
      g.lineTo(420, Y(200));
      g.lineTo(560, Y(330));
      g.lineTo(560, Y(390));
      g.lineTo(0, Y(390));
      g.fill();
      g.save();
      g.translate(300, Y(205));
      g.scale(s ? 1 : -1, s ? -1 : 1);
      g.fillStyle = L.num;
      g.font = '800 74px Archivo, Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(num, 0, 0);
      g.restore();
    }
  });
}
