// Paint schemes: what is drawn on the paint sheet laid out in sheet.js.

export const LIVERIES = [
  { id: 'petrol', name: 'Petrol and yellow', base: '#123c4e', a: '#f2c11d', b: '#eef0ea', num: '#eef0ea' },
  { id: 'chalk', name: 'Chalk and red', base: '#e9e7de', a: '#c12a1d', b: '#1d2a33', num: '#1d2a33' },
  { id: 'papaya', name: 'Tangerine and slate', base: '#e8651a', a: '#22303a', b: '#f1efe6', num: '#f1efe6' },
  { id: 'racing', name: 'Dark green and cream', base: '#143d2b', a: '#e9dfc0', b: '#b98a2e', num: '#e9dfc0' },
  { id: 'violet', name: 'Plum and mint', base: '#3a1f4d', a: '#8fd9c0', b: '#f0eff3', num: '#f0eff3' },
];
// draw one car's paint. g is in sheet pixels, map comes from paintMap(id); shut lines are added afterwards
export function paintCar(g, L, id, num, map) {
  g.fillStyle = L.base;
  g.fillRect(0, 0, map.w, map.h);
  const block = (name, fill) => {
    const p = map.panels[name];
    g.fillStyle = fill;
    g.fillRect(p.x - 8, p.y - 8, p.w + 16, p.h + 16);
  };
  (id === 'formula' ? formulaPaint : coupePaint)(g, L, id, num, map, block);
}
function coupePaint(g, L, kind, num, map, block) {
  const Wd = 2048,
    Hd = 1024,
    X = map.X,
    F = (w, s) => `${w} ${s}px Archivo, Arial, sans-serif`;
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
  // roof panel in the accent colour
  g.fillStyle = L.a;
  const [x0, y0] = map.top(-0.73, 0.25, 1),
    [x1, y1] = map.top(-0.11, 0.25, -1);
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (const n of ['wingBack', 'wingTop', 'plateL', 'plateR', 'mirrorL', 'mirrorR']) block(n, L.a);
}
function formulaPaint(g, L, id, num, map, block) {
  for (const s of [1, -1]) {
    g.save();
    if (s < 0) {
      g.translate(0, map.h);
      g.scale(1, -1);
    }
    const X = map.X;
    g.fillStyle = L.a;
    // engine cover: accent below a line that falls towards the cockpit, then the whole sidepod
    g.beginPath();
    g.moveTo(0, 26);
    g.lineTo(X(-0.82), 26);
    g.lineTo(X(-0.48), 112);
    g.lineTo(X(-0.48), 288);
    g.lineTo(0, 288);
    g.fill();
    g.beginPath();
    g.moveTo(X(-1.6), 288);
    g.lineTo(X(0.26), 288);
    g.lineTo(X(0.02), 512);
    g.lineTo(X(-1.6), 512);
    g.fill();
    g.fillRect(0, 0, map.w, 14);
    g.fillStyle = L.b;
    g.fillRect(0, 14, map.w, 4);
    g.restore();
    // number high on the engine cover, behind the stretch it shares with the tub
    const lum = (h) => parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.6 + parseInt(h.slice(5, 7), 16) * 0.1,
      far = (h) => Math.abs(lum(h) - lum(L.a));
    g.save();
    g.translate(X(-0.98), s > 0 ? 66 : map.h - 66);
    g.scale(s > 0 ? -1.4 : 1.4, s > 0 ? 1 : -1);
    g.fillStyle = [L.num, L.base, L.b].sort((p, q) => far(q) - far(p))[0];
    g.font = '800 72px Archivo, Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(num, 0, 4);
    g.restore();
  }
  for (const n of ['wingBack', 'wingTop', 'noseL', 'noseR', 'flapL', 'flapR', 'mirrorL', 'mirrorR']) block(n, L.a);
}
