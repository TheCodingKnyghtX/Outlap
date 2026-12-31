// The town's one texture and one material. Every wall, window, shopfront, roof and sign is a layer of a single
// texture array, so a whole street is one draw call. Walls are painted pale and take their colour from the
// vertices. Alpha marks glass and lettering: those parts ignore the wall colour, shine, and glow at night.
import { THREE, U } from '../shared.js';

export const rng = (seed) => {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

// layer numbers; REP is how many metres one repeat covers
export const T = {
  stucco: 0,
  brick: 1,
  ashlar: 2,
  rubble: 3,
  boards: 4,
  tarred: 5,
  tin: 6,
  slate: 7,
  pantile: 8,
  winA: 9,
  winB: 10,
  doors: 11,
  shopA: 12,
  shopB: 13,
  shopC: 14,
  signA: 15,
  signB: 16,
  advert: 17,
  farA: 18,
  farB: 19,
  extra: 20,
  signC: 21,
  teams: 22,
  pit: 23,
  signD: 24,
  misc: 25,
};
export const REP = [4, 2.25, 3.2, 2.6, 2.4, 2.4, 2.4, 2.8, 2.4];
const LAYERS = 26;
// what the pits, stands, gantry and farms use, for a circuit without a town
export const PIT_LAYERS = [T.stucco, T.brick, T.ashlar, T.rubble, T.boards, T.tarred, T.tin, T.slate, T.winB, T.doors, T.farA, T.farB, T.teams, T.pit];

// a picture in a layer: [layer, u0, v0, u1, v1]; e pulls the edges in so that neighbours do not bleed
const pic = (l, x, y, w, h, e = 2) => [l, (x + e) / 512, 1 - (y + h - e) / 512, (x + w - e) / 512, 1 - (y + e) / 512];
export const WIN = []; // 16 windows, each 1 wide by 2 high
for (let k = 0; k < 16; k++) WIN.push(pic(k < 8 ? T.winA : T.winB, (k % 4) * 128, ((k >> 2) % 2) * 256, 128, 256));
export const DOOR = [0, 1, 2, 3].map((k) => pic(T.doors, k * 128, 0, 128, 256));
export const GATE = [pic(T.doors, 0, 256, 256, 256), pic(T.doors, 256, 256, 256, 256)]; // warehouse doors, garage door
export const SHOP = [0, 1, 2, 3, 4, 5].map((k) => pic(T.shopA + (k >> 1), 0, (k % 2) * 256, 512, 256));
export const SIGNS = [
  ['PELL & ROWE', '#17352a', '#f1ead6'],
  ['SHIP CHANDLERS', '#17352a', '#e8c866'],
  ['KITE AERO SAIL LOFT', '#ece7da', '#1c6a73'],
  ['FERRO FOUNDRY', '#8f2015', '#f3efe4'],
  ['HALDEN OIL', '#e8edf0', '#17406d'],
  ['NORBROOK TYRES', '#e3b51f', '#17191b'],
  ['LUMEN LAMPS', '#14181d', '#f0f3f5'],
  ['OUTLAP HARBOUR PRESS', '#20303a', '#f0c419'],
  ['THE BLUE ANCHOR', '#1c4468', '#efe6cf'],
  ['HARBOUR CAFE', '#e9e2d0', '#a5341f'],
  ['BAKERY', '#d9c39a', '#3c2a1c'],
  ['ROPES & RIGGING', '#5a4632', '#f0e4c8'],
  ['FISH & ICE', '#d8e4e6', '#1d4f63'],
  ['TESSEL TILE WORKS', '#cf5b36', '#f6eee0'],
  ['MARROW BAY HOTEL', '#223b36', '#e6cf93'],
  ['CHARTS & BOOKS', '#6b1f2a', '#f0dfb8'],
  ['THE OLD CUTTER', '#2b2320', '#e6c67a'],
  ['TEA ROOMS', '#cfe0d6', '#2b5548'],
  ['BOAT HIRE', '#efe9da', '#1d5a78'],
  ['OILSKINS & BOOTS', '#d8a62c', '#20262a'],
  ['POST OFFICE', '#9c2418', '#f4efe2'],
  ['CLOCKMAKER', '#24333c', '#dcc79a'],
  ['GREENGROCER', '#33603f', '#f3edda'],
  ['THE FERRYMAN', '#5b2a3a', '#ecd9ae'],
  // the teams in the other garages
  ['HALDEN RACING', '#0e3b6b', '#f4f1e6'],
  ['NORBROOK MOTORSPORT', '#d9a514', '#17191b'],
  ['TEAM TESSEL', '#e9e9e4', '#c5281c'],
  ['FERRO WORKS TEAM', '#a31c17', '#ffffff'],
  ['KITE AERO RACING', '#1b7f86', '#ffffff'],
  ['LUMEN ENDURANCE', '#17191b', '#f5e9c8'],
  ['PELL & ROWE RACING', '#20452f', '#e8e4d8'],
  ['OUTLAP RACING', '#123c4e', '#f2c11d'],
  // carved or painted on the landmarks
  ['CUSTOMS HOUSE', '#d9d2c1', '#3b3a36'],
  ['FISH MARKET', '#24505c', '#f3ead2'],
  ['TOLL HOUSE', '#43332a', '#ecd9ae'],
  ['MARROW ROPE WORKS', '#e9e0cc', '#7a2f22'],
  ['HARBOUR MASTER', '#1d3a52', '#f3efe2'],
  ['HALDEN FUEL BERTH', '#0e3b6b', '#f4f1e6'],
  ['BOATBUILDERS', '#e6dcc2', '#24505c'],
  ['MARROW BAY LIFEBOAT', '#1d5fa8', '#ffffff'],
];
// which shop window goes with which name
export const FRONT = [0, 0, 5, 0, 0, 0, 0, 4, 1, 1, 2, 0, 3, 0, 1, 4, 1, 2, 0, 5, 4, 0, 2, 1];
export const SIGN = SIGNS.map((_, k) => pic([T.signA, T.signB, T.signC, T.teams, T.signD][k >> 3], 0, (k % 8) * 64, 512, 64, 1));
export const ADVERT = [0, 1].map((k) => pic(T.advert, 0, k * 256, 512, 256));
export const EXTRA = {
  clock: pic(T.extra, 0, 0, 256, 256),
  lattice: pic(T.extra, 256, 0, 256, 256),
  arch: pic(T.extra, 38, 260, 180, 252),
  gothic: pic(T.extra, 294, 260, 180, 252),
  anchor: pic(T.misc, 0, 0, 256, 256),
  crates: pic(T.misc, 256, 0, 256, 256),
  bridge: pic(T.misc, 0, 256, 512, 128), // wheelhouse windows
  net: pic(T.misc, 0, 384, 256, 128),
  hull: pic(T.misc, 256, 384, 256, 128),
};
export const PIT = {
  tools: pic(T.pit, 0, 0, 256, 256),
  lounge: pic(T.pit, 256, 0, 256, 256),
  control: pic(T.pit, 0, 352, 512, 96),
  screens: pic(T.pit, 0, 448, 256, 64),
  medical: pic(T.pit, 256, 448, 256, 64),
  digit: [...Array(10)].map((_, k) => pic(T.pit, k * 51.2, 256, 51.2, 96, 1)),
};

function paint(size, use) {
  const c = document.createElement('canvas'),
    d = document.createElement('canvas');
  c.width = c.height = d.width = d.height = size;
  const g = c.getContext('2d', { willReadFrequently: true }),
    m = d.getContext('2d', { willReadFrequently: true }),
    data = new Uint8Array(size * size * 4 * use.length),
    R = rng(90210);
  const box = (x, y, w, h, col, special) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
    if (special !== undefined) {
      m.fillStyle = special ? '#fff' : '#000';
      m.fillRect(x, y, w, h);
    }
  };
  const grey = (v, a = 1) => `rgba(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)},${a})`;
  // soft patches that wrap round the edges
  const blot = (n, r0, r1, a) => {
    for (let k = 0; k < n; k++) {
      const x = R() * 512,
        y = R() * 512,
        r = r0 + R() * (r1 - r0),
        up = R() > 0.5;
      for (const ox of [-512, 0, 512])
        for (const oy of [-512, 0, 512]) {
          if (x + ox + r < 0 || x + ox - r > 512 || y + oy + r < 0 || y + oy - r > 512) continue;
          const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          q.addColorStop(0, up ? `rgba(255,255,255,${a})` : `rgba(70,64,54,${a})`);
          q.addColorStop(1, 'rgba(128,128,128,0)');
          g.fillStyle = q;
          g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
    }
  };
  const speck = (n, a, w = 6, h = 2) => {
    for (let k = 0; k < n; k++) {
      g.fillStyle = R() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      g.fillRect(R() * 512, R() * 512, 1 + R() * w, 1 + R() * h);
    }
  };
  const L = [];
  L[T.stucco] = () => {
    box(0, 0, 512, 512, '#e6e4df');
    blot(26, 40, 130, 0.09);
    speck(900, 0.035, 9, 3);
  };
  L[T.brick] = () => {
    box(0, 0, 512, 512, '#cdc3b4');
    const h = 512 / 30,
      w = 512 / 10;
    for (let y = 0; y < 30; y++)
      for (let x = -1; x < 10; x++) {
        const k = R(),
          b = 0.86 + R() * 0.2;
        g.fillStyle = `rgb(${Math.round((k > 0.9 ? 150 : 208) * b)},${Math.round((k > 0.9 ? 100 : 124) * b)},${Math.round((k > 0.9 ? 84 : 92) * b)})`;
        const X = (x + (y % 2) * 0.5) * w;
        g.fillRect(X + 1.4, y * h + 1.3, w - 2.8, h - 2.6);
        if (x < 0) g.fillRect(X + 512 + 1.4, y * h + 1.3, w - 2.8, h - 2.6);
      }
    blot(14, 50, 140, 0.1);
  };
  L[T.ashlar] = () => {
    box(0, 0, 512, 512, '#a8a49b');
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 4; x++) {
        const v = 0.84 + R() * 0.13;
        for (const o of [0, 512]) {
          const X = (x + (y % 2) * 0.5) * 128 + o;
          g.fillStyle = `rgb(${Math.round(v * 255)},${Math.round(v * 250)},${Math.round(v * 238)})`;
          g.fillRect(X + 2, y * 64 + 2, 124, 60);
          g.fillStyle = 'rgba(255,255,255,.35)';
          g.fillRect(X + 2, y * 64 + 2, 124, 3);
          g.fillStyle = 'rgba(0,0,0,.13)';
          g.fillRect(X + 2, y * 64 + 58, 124, 4);
        }
      }
    blot(16, 30, 110, 0.08);
    speck(700, 0.05);
  };
  L[T.rubble] = () => {
    box(0, 0, 512, 512, '#8f8879');
    for (let y = 0; y < 13; y++) {
      const h = 512 / 13;
      let x = R() * -40;
      const x0 = x,
        row = [];
      while (x < x0 + 512 - 26) {
        const w = Math.min(26 + R() * 62, x0 + 512 - x);
        row.push([x, w, 0.68 + R() * 0.3, R() * 6 - 3, R()]);
        x += w;
      }
      for (const [X, w, v, dy, k] of row)
        for (const o of [0, 512]) {
          g.fillStyle = `rgb(${Math.round(v * 250)},${Math.round(v * (k > 0.7 ? 226 : 240))},${Math.round(v * (k > 0.7 ? 190 : 218))})`;
          g.beginPath();
          g.roundRect(X + o + 2.5, y * h + 2.5 + dy, w - 5, h - 5, 9);
          g.fill();
          g.fillStyle = 'rgba(0,0,0,.16)';
          g.fillRect(X + o + 6, y * h + h - 8 + dy, w - 12, 3);
        }
    }
    blot(12, 40, 120, 0.1);
  };
  L[T.boards] = () => {
    box(0, 0, 512, 512, '#e9e8e4');
    for (let y = 0; y < 16; y++) {
      const v = 0.86 + R() * 0.1;
      g.fillStyle = grey(v);
      g.fillRect(0, y * 32, 512, 32);
      g.fillStyle = 'rgba(0,0,0,.34)';
      g.fillRect(0, y * 32 + 27, 512, 5);
      g.fillStyle = 'rgba(255,255,255,.4)';
      g.fillRect(0, y * 32, 512, 3);
      const x = R() * 512;
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.fillRect(x, y * 32, 2, 28);
    }
    speck(700, 0.04, 40, 1.5);
  };
  L[T.tarred] = () => {
    box(0, 0, 512, 512, '#c9c6c0');
    for (let x = 0; x < 14; x++) {
      const w = 512 / 14,
        v = 0.7 + R() * 0.22;
      g.fillStyle = grey(v);
      g.fillRect(x * w, 0, w, 512);
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fillRect(x * w, 0, 3, 512);
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(x * w + 3, 0, 2, 512);
    }
    for (let k = 0; k < 420; k++) {
      g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)';
      g.fillRect(R() * 512, R() * 512, 1.5, 20 + R() * 90);
    }
  };
  L[T.tin] = () => {
    for (let x = 0; x < 512; x += 2) {
      const a = 0.5 + 0.5 * Math.sin((x / 512) * Math.PI * 2 * 26);
      box(x, 0, 2, 512, grey(0.62 + a * 0.32));
    }
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(0, 170, 512, 4);
    g.fillRect(0, 426, 512, 4);
    for (let k = 0; k < 26; k++) {
      const x = R() * 512,
        y = R() * 512;
      g.fillStyle = `rgba(150,82,44,${0.05 + R() * 0.14})`;
      g.fillRect(x, y, 6 + R() * 30, 30 + R() * 120);
    }
  };
  const tiles = (rows, cols, lo, hi, round) => {
    box(0, 0, 512, 512, grey(lo * 0.5));
    const h = 512 / rows,
      w = 512 / cols;
    for (let y = 0; y < rows; y++)
      for (let x = -1; x < cols; x++) {
        const v = lo + R() * (hi - lo);
        for (const o of [0, 512]) {
          const X = (x + (y % 2) * 0.5) * w + o;
          g.fillStyle = `rgb(${Math.round(v * 255)},${Math.round(v * 253)},${Math.round(v * 250)})`;
          if (round) {
            const q = g.createLinearGradient(X, 0, X + w, 0);
            q.addColorStop(0, grey(v * 0.55));
            q.addColorStop(0.35, grey(v));
            q.addColorStop(0.7, grey(v * 0.85));
            q.addColorStop(1, grey(v * 0.5));
            g.fillStyle = q;
          }
          g.fillRect(X + (round ? 0 : 1), y * h + 1, w - (round ? 0 : 2), h - 1);
          g.fillStyle = 'rgba(0,0,0,.32)';
          g.fillRect(X, y * h + h - 4, w, 4);
          g.fillStyle = 'rgba(255,255,255,.18)';
          g.fillRect(X, y * h, w, 2);
        }
      }
  };
  L[T.slate] = () => {
    tiles(14, 10, 0.72, 0.98, false);
    blot(12, 40, 120, 0.12);
  };
  L[T.pantile] = () => {
    tiles(8, 10, 0.8, 1, true);
    blot(12, 40, 120, 0.12);
  };

  // one pane of glass with a room behind it: dark by day, and what glows by night
  const glass = (x, y, w, h, o = {}) => {
    const q = g.createLinearGradient(0, y, 0, y + h);
    q.addColorStop(0, o.top || '#1d262b');
    q.addColorStop(0.55, o.mid || '#2c3335');
    q.addColorStop(1, o.bot || '#3a3630');
    g.fillStyle = q;
    g.fillRect(x, y, w, h);
    m.fillStyle = '#fff';
    m.fillRect(x, y, w, h);
  };
  const bars = (x, y, w, h, nx, ny, t, col) => {
    for (let k = 1; k < nx; k++) box(x + (w * k) / nx - t / 2, y, t, h, col, 0);
    for (let k = 1; k < ny; k++) box(x, y + (h * k) / ny - t / 2, w, t, col, 0);
  };
  const win = (X, Y, k) => {
    const F = '#f0eee8';
    box(X, Y, 128, 256, F, 0);
    box(X + 5, Y + 5, 118, 246, '#c9c6be', 0);
    const x = X + 12,
      y = Y + 12,
      w = 104,
      h = 232;
    glass(x, y, w, h);
    const curtain = (col, f) => {
      for (const s of [0, 1]) {
        const cw = w * f;
        g.fillStyle = col;
        g.fillRect(s ? x + w - cw : x, y, cw, h);
        g.fillStyle = 'rgba(0,0,0,.16)';
        for (let i = 0; i < 4; i++) g.fillRect((s ? x + w - cw : x) + (i * cw) / 4, y, cw / 9, h);
      }
    };
    if (k === 1) curtain('#b9a98f', 0.24);
    if (k === 2) {
      g.fillStyle = '#c4b79d';
      g.fillRect(x, y, w, h * 0.38);
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.fillRect(x, y + h * 0.36, w, 5);
    }
    if (k === 3) curtain('#8a9a9c', 0.3);
    if (k === 4) {
      g.fillStyle = '#7d5a3a';
      g.fillRect(x, y + h * 0.7, w, h * 0.05);
      g.fillStyle = '#5d7a4d';
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.arc(x + 12 + R() * (w - 24), y + h * (0.55 + R() * 0.14), 9 + R() * 8, 0, 7);
        g.fill();
      }
    }
    if (k === 5) curtain('#a8614a', 0.2);
    if (k === 6) {
      g.fillStyle = 'rgba(210,205,190,.75)';
      for (let i = 0; i < 20; i++) g.fillRect(x, y + i * 11.6, w, 7);
    }
    if (k === 7) {
      g.fillStyle = '#c9b48c';
      g.beginPath();
      g.moveTo(x + w * 0.36, y + h * 0.66);
      g.lineTo(x + w * 0.64, y + h * 0.66);
      g.lineTo(x + w * 0.57, y + h * 0.55);
      g.lineTo(x + w * 0.43, y + h * 0.55);
      g.fill();
      g.fillStyle = '#4a3c2c';
      g.fillRect(x + w * 0.48, y + h * 0.66, 5, h * 0.14);
    }
    if (k < 8) {
      // sashes and casements
      const st = k % 4;
      if (st === 0) bars(x, y, w, h, 2, 2, 5, F);
      if (st === 1) bars(x, y, w, h, 2, 4, 4, F);
      if (st === 2) bars(x, y, w, h, 3, 4, 4, F);
      if (st === 3) {
        box(x, y + h * 0.27, w, 8, F, 0);
        box(x + w / 2 - 5, y, 10, h, F, 0);
      }
      if (st < 3) box(x, y + h / 2 - 5, w, 9, F, 0);
    } else if (k < 10) {
      // glazed balcony doors
      box(x + w / 2 - 5, y, 10, h, F, 0);
      bars(x, y, w, h * 0.72, 2, 3, 5, F);
      box(x, y + h * 0.74, w, h * 0.26, '#d8d5cc', 0);
      for (const s of [0, 1]) box(x + 8 + (s * w) / 2, y + h * 0.78, w / 2 - 18, h * 0.17, '#eceae3', 0);
    } else if (k < 12) {
      // workshop windows, many small panes
      bars(x, y, w, h, 4, 7, 4, '#9aa09f');
      for (let i = 0; i < 5; i++) box(x + 3 + Math.floor(R() * 4) * 26, y + 3 + Math.floor(R() * 7) * 33, 20, 26, '#59676a', 1);
    } else if (k < 14) {
      // casement with a fixed top light and a wide bar
      bars(x, y + h * 0.3, w, h * 0.7, 2, 3, 4, F);
      box(x + w / 2 - 4, y + h * 0.3, 9, h * 0.7, F, 0);
      box(x, y + h * 0.27, w, 9, F, 0);
      if (k === 13) {
        g.fillStyle = '#c9b793';
        g.fillRect(x + 4, y + h * 0.33, w - 8, 26);
      }
    } else {
      // plank hatch, closed or with one leaf open
      for (let i = 0; i < 6; i++) box(x + (i * w) / 6 + 1, y, w / 6 - 2, h, grey(0.82 + R() * 0.14), 0);
      box(x, y + 30, w, 14, '#d0cdc5', 0);
      box(x, y + h - 46, w, 14, '#d0cdc5', 0);
      if (k === 15) {
        glass(x + w / 2, y, w / 2, h, {
          top: '#15191b',
          mid: '#201d19',
          bot: '#2c251d',
        });
        box(x + w / 2 + 6, y + h * 0.6, w / 2 - 6, h * 0.4, '#6b543a', 1);
      }
    }
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(X + 12, Y + 12, 104, 5);
  };
  for (const s of [0, 1])
    L[T.winA + s] = () => {
      for (let k = 0; k < 8; k++) win((k % 4) * 128, (k >> 2) * 256, k + s * 8);
    };
  L[T.doors] = () => {
    for (let k = 0; k < 4; k++) {
      const X = k * 128;
      box(X, 0, 128, 256, '#efece5', 0);
      box(X + 10, 8, 108, 248, '#b9b6ae', 0);
      glass(X + 14, 12, 100, 40, {
        top: '#3a3a34',
        mid: '#4a4438',
        bot: '#5a4f3c',
      });
      if (k % 2) bars(X + 14, 12, 100, 40, 3, 1, 4, '#efece5');
      const c = ['#1d4a57', '#7e1f18', '#24402c', '#25282c'][k];
      box(X + 14, 58, 100, 198, c, 0);
      for (const [a, b, w, h] of k > 1
        ? [
            [10, 12, 36, 80],
            [54, 12, 36, 80],
            [10, 106, 36, 78],
            [54, 106, 36, 78],
          ]
        : [
            [10, 12, 80, 74],
            [10, 100, 80, 84],
          ]) {
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(X + 14 + a, 58 + b, w, h);
        g.fillStyle = 'rgba(255,255,255,.10)';
        g.fillRect(X + 14 + a + 4, 58 + b + 4, w - 8, h - 8);
      }
      if (k === 0)
        glass(X + 28, 74, 72, 66, {
          top: '#2b3335',
          mid: '#3a3a34',
          bot: '#4a4336',
        });
      box(X + 100, 158, 7, 14, '#d9b45a', 0);
    }
    for (let i = 0; i < 12; i++) box((i * 256) / 12 + 1, 256, 256 / 12 - 2, 256, grey(0.78 + R() * 0.16), 0);
    box(124, 256, 8, 256, '#4a4741', 0);
    for (const y of [286, 380, 470]) {
      box(8, y, 108, 14, '#6d6a64', 0);
      box(140, y, 108, 14, '#6d6a64', 0);
    }
    for (let i = 0; i < 12; i++) {
      box(256, 256 + i * 21.4, 256, 21.4, grey(0.8 + (i % 2) * 0.06), 0);
      box(256, 256 + i * 21.4 + 17, 256, 4, '#8b8982', 0);
    }
    for (let i = 0; i < 4; i++) glass(272 + i * 58, 322, 48, 30);
  };
  // shopfronts: 512 by 256 for about 4.4 by 2.7 m
  const shop = (Y, k) => {
    box(0, Y, 512, 256, '#e9e6de', 0);
    box(0, Y + 206, 512, 50, '#cfccc3', 0);
    for (let i = 0; i < 4; i++) box(14 + i * 126, Y + 214, 106, 34, '#bab7ae', 0);
    const dx = k % 2 ? 372 : 196,
      panes =
        k % 2
          ? [[14, 340]]
          : [
              [14, 168],
              [330, 168],
            ];
    for (const [x, w] of panes) {
      glass(x, Y + 14, w, 190, {
        top: '#3a3529',
        mid: '#4b4434',
        bot: '#5a4f3b',
      });
      const shelf = (y, col) => box(x, Y + y, w, 5, col, 1),
        thing = (i, n, y, W, h, col) => box(x + 8 + ((w - 16) * (i + 0.5)) / n - W / 2, Y + y - h, W, h, col, 1);
      if (k === 0) {
        shelf(98, '#8a6f4a');
        shelf(192, '#8a6f4a');
        const n = Math.round(w / 24);
        for (let i = 0; i < n; i++) {
          thing(i, n, 98, 15, 18 + R() * 36, ['#c9402f', '#e0b23a', '#d9d2bf', '#2f6b78'][Math.floor(R() * 4)]);
          thing(i, n, 192, 18, 22 + R() * 40, ['#d98f3a', '#b9a27a', '#c9402f', '#efe9da'][Math.floor(R() * 4)]);
        }
      }
      if (k === 1) {
        shelf(70, '#6d5236');
        for (let i = 0; i < 18; i++) thing(i, 18, 70, 9, 20 + R() * 14, ['#4d7a4a', '#9c5a2a', '#c7b27a', '#3b5a70'][Math.floor(R() * 4)]);
        for (let i = 0; i < 4; i++) {
          g.fillStyle = '#ffdca0';
          g.beginPath();
          g.arc(x + 44 + i * 84, Y + 92, 11, 0, 7);
          g.fill();
          thing(i, 4, 200, 46, 40, '#7d4e2c');
          thing(i, 4, 160, 20, 26, ['#2f4d62', '#8f3a2a', '#d8cdb4', '#3d5a3c'][i]);
        }
      }
      if (k === 2) {
        for (let r = 0; r < 3; r++) {
          shelf(74 + r * 59, '#a88a5a');
          const n = Math.round(w / 20);
          for (let i = 0; i < n; i++) {
            g.fillStyle = ['#d79a4e', '#c5823a', '#e6bd7a'][Math.floor(R() * 3)];
            g.beginPath();
            g.ellipse(x + 12 + (i * (w - 24)) / (n - 1), Y + 66 + r * 59, 10, 7, 0, 0, 7);
            g.fill();
          }
        }
      }
      if (k === 3) {
        box(x, Y + 120, w, 84, '#dfe9ea', 1);
        for (let i = 0; i < 60; i++) {
          g.fillStyle = ['#8fa9b0', '#c98f7a', '#5f7f8c', '#eef4f4'][Math.floor(R() * 4)];
          g.beginPath();
          g.ellipse(x + 14 + R() * (w - 28), Y + 132 + R() * 62, 15, 5, R() * 0.6 - 0.3, 0, 7);
          g.fill();
        }
      }
      if (k === 4) {
        for (let r = 0; r < 3; r++) {
          shelf(68 + r * 64, '#5d4430');
          for (let i = 0; i < w / 9 - 1; i++)
            box(
              x + 4 + i * 9,
              Y + 68 + r * 64 - 30 - R() * 14,
              7,
              44,
              ['#7d2a26', '#24506a', '#caa552', '#2f5a45', '#d9d0ba'][Math.floor(R() * 5)],
              1,
            );
          box(x, Y + 68 + r * 64, w, 5, '#5d4430', 1);
        }
      }
      if (k === 5) {
        for (let i = 0; i < 5; i++) {
          const W = (w - 30) / 5;
          box(x + 10 + i * W, Y + 30, W - 10, 168, ['#ece7da', '#1f6f79', '#e9e2cf', '#c9402f', '#dcd5c4'][i], 1);
          g.fillStyle = 'rgba(0,0,0,.18)';
          for (let j = 0; j < 4; j++) g.fillRect(x + 12 + i * W + (j * W) / 4, Y + 30, 5, 168);
        }
      }
      bars(x, Y + 14, w, 190, k % 2 ? 4 : 2, 1, 7, '#efece4');
      box(x, Y + 52, w, 5, '#efece4', 0);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(x, Y + 14, w, 8);
    }
    box(dx, Y + 8, 124, 248, '#d6d3ca', 0);
    glass(dx + 12, Y + 14, 100, 34, {
      top: '#3f3a2d',
      mid: '#4d4634',
      bot: '#5a503b',
    });
    box(dx + 12, Y + 56, 100, 200, ['#1d4a57', '#6e1c16', '#7a4a22', '#1f4f63', '#5a1c26', '#1c5a62'][k], 0);
    glass(dx + 24, Y + 68, 76, 108, {
      top: '#3a3529',
      mid: '#4b4434',
      bot: '#5a4f3b',
    });
  };
  for (const s of [0, 1, 2])
    L[T.shopA + s] = () => {
      shop(0, s * 2);
      shop(256, s * 2 + 1);
    };
  const words = (txt, x, y, w, h, col, size) => {
    for (const [ctx, f] of [
      [g, col],
      [m, '#fff'],
    ]) {
      ctx.save();
      ctx.font = `800 ${size}px Archivo, Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = f;
      ctx.translate(x + w / 2, y + h / 2 + size * 0.04);
      ctx.scale(Math.min(1.15, (w * 0.92) / ctx.measureText(txt).width), 1);
      ctx.fillText(txt, 0, 0);
      ctx.restore();
    }
  };
  for (const s of [0, 1, 2, 3, 4])
    L[[T.signA, T.signB, T.signC, T.teams, T.signD][s]] = () => {
      for (let k = 0; k < 8; k++) {
        const [txt, b, f] = SIGNS[k + s * 8];
        box(0, k * 64, 512, 64, b, 0);
        g.strokeStyle = f;
        g.globalAlpha = 0.55;
        g.lineWidth = 2;
        g.strokeRect(6, k * 64 + 6, 500, 52);
        g.globalAlpha = 1;
        words(txt, 0, k * 64, 512, 64, f, 42);
      }
    };
  L[T.advert] = () => {
    // painted on a gable long ago
    for (const [k, b, f, a, c] of [
      [0, '#1f5a66', '#f0ead8', 'HALDEN', 'OIL · LAMPS · GREASE'],
      [1, '#b5402b', '#f3ead4', 'PELL & ROWE', 'EVERYTHING FOR THE SEA'],
    ]) {
      const Y = k * 256;
      box(0, Y, 512, 256, '#e2ddd0', 0);
      box(10, Y + 10, 492, 236, b, 0);
      words(a, 10, Y + 24, 492, 130, f, 118);
      box(60, Y + 160, 392, 5, f, 0);
      words(c, 10, Y + 172, 492, 60, f, 38);
      m.fillStyle = '#000';
      m.fillRect(0, Y, 512, 256);
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = `rgba(222,216,202,${R() * 0.3})`;
        g.fillRect(R() * 512, Y + R() * 256, 2 + R() * 14, 1 + R() * 4);
      }
    }
  };
  // far walls carry their windows: four bays by two floors, 10.4 by 6.4 m
  const far = (kind) => {
    box(0, 0, 512, 512, '#e4e2dc', 0);
    blot(14, 40, 120, 0.08);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 4; x++) {
        const X = x * 128 + 36,
          Y = y * 256 + 58,
          lit = R() < 0.4;
        if (kind) {
          box(X - 24, Y + 2, 20, 118, '#a9b4b2', 0);
          box(X + 60, Y + 2, 20, 118, '#a9b4b2', 0);
        }
        box(X - 5, Y - 5, 66, 132, '#f6f4ee', 0);
        const c = lit ? ['#8d8068', '#9a8a6c', '#7b715e'] : ['#161d21', '#1b2326', '#20272a'];
        glass(X, Y, 56, 122, { top: c[0], mid: c[1], bot: c[2] });
        bars(X, Y, 56, 122, 2, 2, 5, '#f0eee8');
        box(X - 8, Y + 126, 72, 7, '#c5c2b8', 0);
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(X, Y, 56, 6);
      }
  };
  L[T.farA] = () => far(0);
  L[T.farB] = () => far(1);
  L[T.extra] = () => {
    box(0, 0, 512, 512, '#e6e3da', 0);
    // clock
    g.fillStyle = '#20303a';
    g.beginPath();
    g.arc(128, 128, 122, 0, 7);
    g.fill();
    for (const [ctx, f] of [
      [g, '#f3efe2'],
      [m, '#fff'],
    ]) {
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.arc(128, 128, 108, 0, 7);
      ctx.fill();
    }
    for (const [ctx, f] of [
      [g, '#1b2227'],
      [m, '#000'],
    ]) {
      ctx.fillStyle = f;
      ctx.save();
      ctx.translate(128, 128);
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(-4 - (i % 3 ? 0 : 3), -100, i % 3 ? 8 : 14, 22);
        ctx.rotate(Math.PI / 6);
      }
      ctx.rotate(1.05);
      ctx.fillRect(-5, -84, 10, 94);
      ctx.rotate(1.2);
      ctx.fillRect(-7, -56, 14, 66);
      ctx.restore();
    }
    // iron and glass
    glass(256, 0, 256, 256, { top: '#6d6a58', mid: '#7a7560', bot: '#857d64' });
    bars(256, 0, 256, 256, 6, 5, 8, '#dfe5e2');
    for (let i = 0; i < 6; i++) box(256 + i * 42.6 + 14, 210, 14, 46, ['#c9402f', '#e6e2d6', '#2f5f9e', '#e4b52a'][i % 4], 1);
    // round-headed and pointed windows with their stone surround
    for (const [X, pointed] of [
      [0, 0],
      [256, 1],
    ]) {
      const path = (ctx, i) => {
        ctx.beginPath();
        ctx.moveTo(X + 40 + i, 512);
        if (pointed) {
          ctx.lineTo(X + 40 + i, 380);
          ctx.quadraticCurveTo(X + 46 + i, 300, X + 128, 262 + i * 1.3);
          ctx.quadraticCurveTo(X + 210 - i, 300, X + 216 - i, 380);
        } else ctx.arc(X + 128, 350, 88 - i, Math.PI, 0);
        ctx.lineTo(X + 216 - i, 512);
        ctx.closePath();
        ctx.fill();
      };
      g.fillStyle = '#c9c4b6';
      path(g, 0);
      g.fillStyle = pointed ? '#3a4a5c' : '#2c3335';
      path(g, 18);
      m.fillStyle = '#fff';
      path(m, 18);
      for (let i = 1; i < 4; i++) box(X + 40 + (i * 176) / 4 - 4, 300, 8, 212, '#d8d3c5', 0);
      for (let i = 0; i < 4; i++) box(X + 58, 366 + i * 40, 140, 6, '#d8d3c5', 0);
    }
  };

  L[T.pit] = () => {
    box(0, 0, 512, 512, '#e9e8e2', 0);
    // tool wall: a pale board with everything in its place, drawers below
    box(6, 6, 244, 150, '#c9d0d0', 0);
    for (let i = 0; i < 11; i++) box(16 + i * 21, 18, 5, 26 + (i % 5) * 7, '#3a4348', 0);
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = '#4a545a';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(30 + i * 33, 96, 7 + (i % 3) * 3, 0, 7);
      g.stroke();
      box(28 + i * 33, 106, 5, 34, '#4a545a', 0);
    }
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        box(6 + i * 61.5, 164 + j * 22, 59, 20, ['#a5281d', '#b22d20', '#a5281d', '#98241a'][i], 0);
        box(20 + i * 61.5, 171 + j * 22, 31, 3, '#e3ddd2', 0);
      }
    // lounge glazing, two panes with people behind them
    glass(256, 0, 256, 256, { top: '#7c7462', mid: '#6d6656', bot: '#4b4a44' });
    for (let i = 0; i < 4; i++) box(270 + i * 62, 22, 40, 5, '#fff1cf', 1);
    g.fillStyle = '#2c3033';
    for (const [x, h] of [
      [286, 118],
      [318, 104],
      [412, 124],
      [452, 108],
      [480, 116],
    ]) {
      g.beginPath();
      g.arc(x, 256 - h, 10, 0, 7);
      g.fill();
      g.beginPath();
      g.roundRect(x - 16, 256 - h + 12, 32, h, 10);
      g.fill();
    }
    box(256, 0, 256, 9, '#dcdfdc', 0);
    box(256, 247, 256, 9, '#dcdfdc', 0);
    for (const x of [256, 380, 503]) box(x, 0, 9, 256, '#dcdfdc', 0);
    // garage numbers
    box(0, 256, 512, 96, '#123c4e', 0);
    for (let i = 0; i < 10; i++) words(String(i), i * 51.2, 256, 51.2, 96, '#f2c11d', 92);
    box(0, 352, 512, 96, '#17242b', 0);
    words('RACE CONTROL', 0, 352, 512, 96, '#f2c11d', 62);
    box(0, 448, 256, 64, '#1b2126', 0);
    for (let i = 0; i < 4; i++) {
      box(5 + i * 63, 453, 57, 54, '#0f2a35', 1);
      g.strokeStyle = ['#58d08a', '#f2c11d', '#6cc3ea', '#e8705a'][i];
      g.lineWidth = 3;
      g.beginPath();
      for (let x = 0; x < 9; x++) g.lineTo(9 + i * 63 + x * 6, 480 + Math.sin(x * 1.7 + i * 2) * 14);
      g.stroke();
      box(9 + i * 63, 457, 30, 4, '#e9f2f4', 1);
    }
    box(256, 448, 256, 64, '#f0efe9', 0);
    words('MEDICAL CENTRE', 256, 448, 256, 64, '#b9281c', 32);
  };

  L[T.misc] = () => {
    box(0, 0, 512, 512, '#e6e3da', 0);
    // the harbour's arms: an anchor in a roundel
    g.fillStyle = '#24505c';
    g.beginPath();
    g.arc(128, 128, 120, 0, 7);
    g.fill();
    g.strokeStyle = g.fillStyle = '#ecd9a0';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(128, 128, 108, 0, 7);
    g.stroke();
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(128, 78);
    g.lineTo(128, 206);
    g.moveTo(92, 98);
    g.lineTo(164, 98);
    g.moveTo(66, 150);
    g.quadraticCurveTo(76, 206, 128, 206);
    g.quadraticCurveTo(180, 206, 190, 150);
    g.stroke();
    g.lineWidth = 10;
    g.beginPath();
    g.arc(128, 62, 15, 0, 7);
    g.stroke();
    for (const x of [66, 190]) {
      g.beginPath();
      g.moveTo(x - 18, 160);
      g.lineTo(x + 18, 160);
      g.lineTo(x, 128);
      g.fill();
    }
    // slatted boxes, stacked
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 3; x++) {
        const X = 256 + x * 85.3,
          Y = y * 64,
          c = ['#c9a873', '#b98f58', '#4f86a0', '#d9c39a', '#a5563c'][Math.floor(R() * 5)];
        box(X, Y, 85.3, 64, '#4b3d2c', 0);
        for (let i = 0; i < 4; i++) box(X + 3, Y + 4 + i * 15, 79, 11, c, 0);
        for (const o of [6, 70]) box(X + o, Y + 3, 8, 58, 'rgba(0,0,0,.28)', 0);
      }
    // wheelhouse windows, four in a row
    box(0, 256, 512, 128, '#f1efe8', 0);
    for (let i = 0; i < 4; i++) {
      box(i * 128 + 8, 270, 112, 88, '#3a4348', 0);
      glass(i * 128 + 14, 276, 100, 76, { top: '#4a5a60', mid: '#2d3a40', bot: '#4b4a40' });
    }
    box(0, 372, 512, 7, '#b9b5a8', 0);
    // nets hung up, and planked topsides
    box(0, 384, 256, 128, '#56756b', 0);
    g.strokeStyle = 'rgba(222,205,170,.7)';
    g.lineWidth = 2;
    for (let i = -8; i < 24; i++) {
      g.beginPath();
      g.moveTo(i * 14, 384);
      g.lineTo(i * 14 + 128, 512);
      g.moveTo(i * 14 + 128, 384);
      g.lineTo(i * 14, 512);
      g.stroke();
    }
    m.fillStyle = '#000';
    m.fillRect(0, 384, 512, 128);
    for (let i = 0; i < 8; i++) {
      box(256, 384 + i * 16, 256, 16, grey(0.86 + R() * 0.1), 0);
      box(256, 384 + i * 16 + 13, 256, 3, grey(0.5), 0);
    }
  };

  for (const l of use) {
    const at = use.indexOf(l);
    g.setTransform(size / 512, 0, 0, size / 512, 0, 0);
    m.setTransform(size / 512, 0, 0, size / 512, 0, 0);
    m.fillStyle = '#000';
    m.fillRect(0, 0, 512, 512);
    L[l]();
    const a = g.getImageData(0, 0, size, size).data,
      b = m.getImageData(0, 0, size, size).data;
    for (let y = 0; y < size; y++) {
      let o = (at * size + (size - 1 - y)) * size * 4,
        i = y * size * 4;
      for (let x = 0; x < size; x++, o += 4, i += 4) {
        data[o] = a[i];
        data[o + 1] = a[i + 1];
        data[o + 2] = a[i + 2];
        data[o + 3] = 255 - b[i];
      }
    }
  }
  return data;
}

// the last painted set is kept, because changing the weather or the time of day builds the world again
let kept = null;
function tiles(q, use) {
  const size = q.level > 1 ? 512 : q.level > 0 ? 256 : 128,
    key = size + ':' + use.length;
  if (kept?.key !== key) kept = { key, data: paint(size, use) };
  const tex = new THREE.DataArrayTexture(kept.data, size, size, use.length);
  tex.format = THREE.RGBAFormat;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = q.level > 1 ? 8 : q.level > 0 ? 4 : 2;
  tex.needsUpdate = true;
  return tex;
}
// afloat: a second material on the same tiles whose instances rock on the water
export function townMaterial(q, use = [...Array(LAYERS).keys()], afloat = null) {
  const tex = afloat ? afloat.userData.tiles : tiles(q, use);
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
  });
  if (!afloat) m.addEventListener('dispose', () => tex.dispose());
  // the shader text depends on these, and the renderer must not mix them up
  m.customProgramCacheKey = () => ['town', use.length, q.level > 0, !!afloat].join();
  m.userData.tiles = tex;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uTiles: { value: tex } });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 tile; varying vec2 vTuv; varying vec2 vTk; varying vec3 vTglow; varying vec3 vTw; varying float vTs; varying float vTd; uniform float uNight,uTime;\n' +
          `const float LAYER[${LAYERS}]=float[](${[...Array(LAYERS).keys()].map((l) => Math.max(0, use.indexOf(l)).toFixed(1)).join()});`,
      )
      .replace(
        '#include <begin_vertex>',
        afloat
          ? `vec3 transformed=position; vec3 bp=instanceMatrix[3].xyz; float bt=uTime, bs=bp.x*.7+bp.z*1.3, big=1./(1.+abs(position.z)*.02);
        float ro=(sin(bt*.9+bs)+.5*sin(bt*1.7+bs*2.))*.022*big, pt=sin(bt*.7+bs*1.6)*.009;
        transformed.xy=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*transformed.xy; transformed.y+=transformed.z*pt+sin(bt*.8+bs*.5)*.06;`
          : '#include <begin_vertex>',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vTuv=uv; vTk=vec2(LAYER[int(tile.x+.5)],tile.z/255.); vTs=tile.w<127.5?tile.w/127.*uNight:(tile.w-128.)/127.*(.3+.7*uNight); vTd=tile.x>11.5&&tile.x<14.5?-1.:(tile.x<17.5||tile.x>19.5)?.1:0.; vTw=(modelMatrix*vec4(transformed,1.)).xyz;
        float hue=mod(tile.y,4.); vTglow=(hue<.5?vec3(1.,.62,.28):hue<1.5?vec3(1.,.74,.44):hue<2.5?vec3(1.,.52,.2):vec3(.62,.78,1.))*floor(tile.y/4.)/16.;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2DArray uTiles; uniform sampler2D uNoise; uniform float uNight,uWet; varying vec2 vTuv; varying vec2 vTk; varying vec3 vTglow; varying vec3 vTw; varying float vTs; varying float vTd; float tM;`,
      )
      .replace(
        '#include <map_fragment>',
        `vec4 tT=texture(uTiles,vec3(vTuv,floor(vTk.x+.5))); tM=1.-tT.a;
        diffuseColor.rgb*=tT.rgb*mix(vColor.rgb*vColor.rgb,vec3(1.),tM);
        ${q.level > 0 ? 'float tG=texture2D(uNoise,vec2(vTw.x+vTw.z,vTw.y*.4)*.045).g*.6+texture2D(uNoise,vec2(vTw.x-vTw.z,vTw.y*.16)*.21).b*.4; diffuseColor.rgb*=mix(.8+.4*tG,1.,tM); diffuseColor.rgb*=1.-.22*uWet*(1.-tM);' : ''}`,
      )
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vTk.y*(1.-.35*uWet),.07,tM);')
      .replace(
        '#include <emissivemap_fragment>',
        `{ // windows: squared, so that what stands in them keeps its contrast; shops are lit from the top of the window
        float tV=fract(vTuv.y*2.), tL=vTd<0.?.3+1.25*smoothstep(.15,.95,tV):1.;
        totalEmissiveRadiance+=vTglow*tM*uNight*(tT.rgb*tT.rgb*5.*tL+max(vTd,.03))+diffuseColor.rgb*vec3(1.,.9,.74)*vTs; }`,
      );
  };
  return m;
}
