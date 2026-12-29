// The designs. Each one is a function of a Painter and draws a whole car, whatever its shape, in metres.
// House rules: it must be recognisable from the chase camera (deck, tail, wing), lines that matter are 12 mm or wider,
// paint stays under #d6d8cf so that sunlit tops keep their drawing, and nothing recalls a real car.
import { dice, mixHex, smoothLine, pencil, sampleField, traceField } from './painter.js';

const TAU = Math.PI * 2,
  lerp = (a, b, t) => a + (b - a) * t,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const box = (g, x, y, w, h, c) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
const disc = (g, x, y, r, c, r2 = r) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, r, r2, 0, 0, TAU);
  g.fill();
};
const PLATES = ['plateL', 'plateR'],
  MIRRORS = ['mirrorL', 'mirrorR'],
  SMALL = ['noseL', 'noseR', 'flapL', 'flapR'];
// plain colours for the parts that stand alone
const trim = (p, c) => {
  for (const n in c) p.panels({ plates: PLATES, mirrors: MIRRORS, noses: ['noseL', 'noseR'], flaps: ['flapL', 'flapR'] }[n] || [n], (g, w, h) => box(g, -w, -h, 2 * w, 2 * h, c[n]));
};
const tailY = (p) => p.map.panels.tail?.at[1] || 0;

// 0. The five originals: a sash that climbs from the front arch over the tail, with a stripe along the top
function sash(p) {
  const { a, b, base } = p.L;
  if (p.open) return p.L.id === 'chalk' ? sashSlate(p) : p.L.id === 'papaya' ? sashPods(p) : sashOpen(p);
  const g0 = p.g;
  for (const s of [0, 1]) {
    g0.save();
    if (s) {
      g0.translate(0, 1024);
      g0.scale(1, -1);
    }
    p.poly(g0, [[0, 515], [0, 300], [560, 300], [1080, 430], [2048, 452], [2048, 515]], a); // prettier-ignore
    p.poly(g0, [[0, 287], [565, 287], [1086, 417], [2048, 439], [2048, 449], [1080, 429], [560, 299], [0, 299]], b); // prettier-ignore
    box(g0, 0, 0, 2048, 46, a);
    box(g0, 0, 50, 2048, 9, b);
    g0.restore();
  }
  p.strip('roof', (g) => {
    box(g, -3, 0, 6, 0.155, a);
    box(g, -3, 0.168, 6, 0.03, b);
  });
  p.panel('tail', (g, w, h) => {
    const y = tailY(p) - 0.62;
    box(g, -0.155, -h, 0.31, 2 * h, a);
    for (const s of [-1, 1]) box(g, s * 0.183 - 0.015, -h, 0.03, 2 * h, b);
    box(g, -w, y - 0.04, 2 * w, 1, b);
    box(g, -w, y, 2 * w, 1, a);
  });
  trim(p, { wingBack: a, wingTop: a, plates: a, mirrors: a });
  p.wing((g) => p.raw(g, 'Outlap', 0.085, base, { wide: 1.5 }));
  p.panels(PLATES, (g) => p.raw(g, p.num, 0.08, base));
  p.panel('nose', (g, w, h) => {
    box(g, -0.155, -h, 0.31, 2 * h, a);
    for (const s of [-1, 1]) box(g, s * 0.183 - 0.015, -h, 0.03, 2 * h, b);
  });
  const l = p.L.num === base ? a : base;
  p.number({ h: 0.27, fill: l, plate: (g) => disc(g, 0, 0, 0.2, p.L.num) });
  p.words([
    ['Norbrook', 0.72, 0.655, 0.055, b],
    ['Halden Oil', 0.04, 0.215, 0.055, base],
    ['Outlap', p.id === 'gt' ? -1.96 : -1.93, 0.6, 0.06, base],
  ]);
}
function sashOpen(p) {
  const { a, b, base } = p.L;
  p.strip('body', (g) => {
    box(g, -3, 0, 6, 0.055, a);
    box(g, -3, 0.066, 6, 0.018, b);
  });
  p.strip('pod', (g) => {
    p.poly(g, [[-2, 0.2], [-0.95, 0.24], [0.1, 0.62], [0.5, 0.68], [0.5, 1.2], [-2, 1.2]], a); // prettier-ignore
    p.poly(g, [[-2, 0.18], [-0.94, 0.22], [0.11, 0.6], [0.5, 0.66]], null, b, 0.022); // prettier-ignore
  });
  trim(p, { wingBack: a, wingTop: a, plates: a, flaps: a, mirrors: a, noses: a });
  openWords(p, { wing: base, body: b, pod: base, num: p.L.num });
}
// chalk body, slate engine cover and wing, and the red kept to one thin sash
function sashSlate(p) {
  const { base, b } = p.L,
    red = '#c12a1d';
  p.strip('body', (g) => {
    p.poly(g, [[-3, -1], [-0.36, -1], [-0.36, 0], [-0.62, 1.2], [-3, 1.2]], b); // prettier-ignore
    p.poly(g, [[-0.32, -0.1], [-0.32, 0], [-0.58, 1.2]], null, red, 0.03); // prettier-ignore
    box(g, 0.6, 0, 3, 0.035, b);
  });
  p.strip('pod', (g) => {
    p.poly(g, [[-2, -1], [-0.62, -1], [-0.62, 0], [-0.98, 1.2], [-2, 1.2]], b); // prettier-ignore
    p.poly(g, [[-0.58, -0.1], [-0.58, 0], [-0.94, 1.2]], null, red, 0.03); // prettier-ignore
  });
  trim(p, { wingBack: b, wingTop: b, plates: b, flaps: b, mirrors: b, noses: base });
  p.wing((g, w, h) => box(g, -w / 2, h / 2 - 0.022, w, 0.022, red));
  p.panels(PLATES, (g, w, h) => box(g, -w / 2, h / 2 - 0.05, w, 0.022, red));
  openWords(p, { wing: base, body: b, pod: b, num: base });
}
// slate car with tangerine sidepods
function sashPods(p) {
  const { a, b, base } = p.L;
  p.fill(a);
  p.strip('body', (g) => {
    box(g, -3, 0, 6, 0.022, b);
  });
  p.strip('pod', (g) => {
    p.poly(g, [[-2, -0.1], [-1.12, -0.1], [-0.88, 1.2], [-2, 1.2]], a); // prettier-ignore
    p.poly(g, [[-1.12, -0.1], [0.6, -0.1], [0.6, 1.2], [-0.88, 1.2]], base); // prettier-ignore
    p.poly(g, [[-1.15, -0.1], [-0.91, 1.2]], null, b, 0.025); // prettier-ignore
  });
  trim(p, { wingBack: a, wingTop: a, plates: a, flaps: base, mirrors: base, noses: a });
  p.panels(PLATES, (g, w, h) => box(g, -w / 2, -h / 2, w, 0.06, base));
  openWords(p, { wing: b, body: b, pod: a, num: b });
}
const openWords = (p, c) => {
  p.number({ h: 0.15, fill: c.num, at: [-0.7, 0.62] });
  p.wing((g) => p.raw(g, 'Outlap', 0.075, c.wing, { wide: 1.3 }));
  p.strip('pod', (g, s) => p.side(g, s, 'Halden Oil', -0.2, 0.55, 0.075, c.pod, { w: 750, wide: 1.1 }));
  p.strip('body', (g, s) => p.side(g, s, 'Norbrook', 0.95, 0.2, 0.05, c.body, { w: 750, wide: 1.1 }));
};

// 1. Waterline: one dead level line round the whole car, like a hull
function waterline(p) {
  const { base, a, b } = p.L,
    Y = p.at.level;
  const hull = (part, y) =>
    p.strip(part, (g) => {
      p.below(g, p.level(y, part), a);
      p.poly(g, [...p.level(y + 0.03, part), ...p.level(y - 0.03, part).reverse()], b);
      p.poly(g, p.level(y - 0.062, part), null, base, 0.014);
    });
  if (p.open) {
    hull('body', Y);
    hull('pod', 0.3);
  } else hull('shell', Y);
  // draught marks: height above the ground in decimetres, as on a ship
  const marks = (g, s, z, y0, y1, part) => {
    for (let k = Math.ceil(y0 * 10); k <= y1 * 10; k++) {
      if (Math.abs(k / 10 - Y) < 0.045) continue;
      const c = k / 10 < Y ? base : b;
      p.side(g, s, String(k), z, p.a(z, k / 10, part), 0.052, c, { w: 750 });
      const q = z - 0.075;
      box(g, q - 0.05, p.a(q, k / 10, part) - 0.007, 0.05, 0.014, c);
    }
  };
  if (!p.open) {
    p.strip('shell', (g, s) => {
      marks(g, s, p.id === 'gt' ? 2.06 : 1.86, 0.25, 0.65);
      marks(g, s, p.id === 'gt' ? -1.9 : -1.88, 0.25, 0.85);
    });
    p.panel('tail', (g, w, h) => {
      const y = tailY(p) - Y;
      box(g, -w, y - 0.03, 2 * w, 0.06, b);
      box(g, -w, y + 0.03, 2 * w, 1, a);
      box(g, -w, y + 0.055, 2 * w, 0.014, base);
    });
    p.deck((g, w, h) => {
      // the hatch, with the number of the ship
      g.strokeStyle = b;
      g.lineWidth = 0.02;
      g.strokeRect(-w * 0.36, -h * 0.4, w * 0.72, h * 0.74);
      for (const x of [-1, 1]) for (const y of [-0.4, 0.34]) disc(g, x * w * 0.36, y * h, 0.036, b);
      g.translate(0, -h * 0.03);
      p.raw(g, p.num, h * 0.5, b, { wide: 1.35 });
    });
    p.plan('roof', (g) => p.over(g, 'Outlap', -0.43, 0, 0.17, b, { wide: 1.25 }));
    p.plan('shell', (g) => p.over(g, 'Kite Aero', 1.32, 0, 0.07, b, { front: true, wide: 1.2 }));
    p.number({ at: [0.05, 0.375], h: 0.25, fill: base });
    p.words([['Pell & Rowe', 0.05, Y + 0.12, 0.06, b]]);
  } else {
    p.strip('body', (g, s) => {
      marks(g, s, 1.35, 0.25, 0.55, 'body');
      p.side(g, s, 'Kite Aero', 0.72, p.a(0.72, 0.46), 0.055, b, { w: 750, wide: 1.1 });
    });
    p.strip('pod', (g, s) => p.side(g, s, 'Pell & Rowe', -0.15, 0.4, 0.07, b, { w: 750, wide: 1.1 }));
    p.number({ at: [-0.72, 0.6], h: 0.16, fill: b });
  }
  // the wing is a little hull of its own
  p.wing((g, w, h) => {
    box(g, -w, h * 0.08, 2 * w, h, a);
    box(g, -w, -h * 0.06, 2 * w, h * 0.14, b);
  });
  p.panels(PLATES, (g, w, h) => {
    box(g, -w, h * 0.2, 2 * w, h, a);
    box(g, -w, h * 0.12, 2 * w, h * 0.1, b);
    for (let k = -2; k < 1; k++) box(g, -0.03, k * h * 0.16, 0.06, 0.012, b);
  });
  trim(p, { mirrors: b, flaps: a });
}

// 2. Signals: one big flag of our own on every panel
function signals(p) {
  const { base, a, b } = p.L,
    chalk = '#d6d4c8',
    red = '#b5452a',
    sea = '#2f7d74',
    yellow = a,
    blue = b;
  // each draws into 0..1 x 0..1
  const flag = {
    steps: (g, c, d) => {
      box(g, 0, 0, 1, 1, c);
      for (let k = 0; k < 4; k++) box(g, k / 4, 1 - (k + 1) / 4, 0.26, 1, d);
    },
    half: (g, c, d, r) => {
      box(g, 0, 0, 1, 1, c);
      g.fillStyle = d;
      g.beginPath();
      g.ellipse(0.5, 1, 0.5 * (r || 0.8), 0.8, 0, 0, TAU);
      g.fill();
    },
    notch: (g, c, d) => {
      box(g, 0, 0, 1, 1, c);
      g.fillStyle = d;
      for (const y of [0, 0.4, 0.8]) g.fillRect(0, y, 1, 0.2);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, -0.01);
      g.lineTo(0.42, 0.5);
      g.lineTo(0, 1.01);
      g.fill();
    },
    rings: (g, c, d) => {
      box(g, 0, 0, 1, 1, c);
      g.strokeStyle = d;
      g.lineWidth = 0.16;
      for (const r of [0.28, 0.6, 0.92]) {
        g.beginPath();
        g.ellipse(0, 1, r, r, 0, 0, TAU);
        g.stroke();
      }
    },
    comb: (g, c, d) => {
      box(g, 0, 0, 1, 1, c);
      box(g, 0, 0, 1, 0.3, d);
      for (let k = 0; k < 4; k++) box(g, k / 4 + 0.06, 0, 0.13, 0.78, d);
    },
    glass: (g, c, d) => {
      box(g, 0, 0, 1, 1, c);
      g.fillStyle = d;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(1, 0);
      g.lineTo(0.36, 0.5);
      g.lineTo(1, 1);
      g.lineTo(0, 1);
      g.lineTo(0.64, 0.5);
      g.fill();
    },
  };
  // put a flag into a rectangle; flip mirrors it so that both sides of the car match
  const put = (g, f, x, y, w, h, c, d, flip) => {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(flip ? x + w : x, y);
    g.scale(flip ? -w : w, h);
    flag[f](g, c, d);
    g.restore();
  };
  const row = (g, w, h, gap, list) => {
    const u = (w - gap) / list.length;
    list.forEach(([f, c, d], i) => put(g, f, -w / 2 + gap + i * u, -h / 2 + gap, u - gap, h - 2 * gap, c, d));
  };
  if (!p.open) {
    const [f0] = p.at.fa,
      [, r1] = p.at.ra,
      sh = p.at.sh;
    p.strip('shell', (g, s) => {
      put(g, 'steps', r1 + 0.03, sh + 0.01, f0 - r1 - 0.06, 1, chalk, blue, true);
      put(g, 'comb', f0 + 0.03, 0.66, p.z1 - f0, 1.2, yellow, base, false);
      put(g, 'rings', p.z0, 0.66, r1 - p.z0 - 0.03, 1.2, sea, yellow, false);
      put(g, 'half', 0.8, -0.63, p.z1 - 1.05, 1.26, red, yellow, false);
    });
    p.deck((g, w, h) => {
      box(g, -w / 2, -h / 2, w, h, base);
      row(g, w, h, 0.025, [['steps', yellow, blue], ['glass', chalk, red]]);
    });
    p.plan('roof', (g) => put(g, 'notch', -0.9, -0.52, 0.93, 1.04, sea, chalk, true));
    p.panel('tail', (g, w, h) => {
      box(g, -w, -h, 2 * w, 2 * h, base);
      row(g, w - 0.04, h, 0.025, [['steps', chalk, sea], ['notch', yellow, red], ['half', blue, chalk], ['comb', sea, yellow]]); // prettier-ignore
    });
    p.number({ h: 0.3, fill: base, at: [0.3, p.at.num[1]] });
    p.words([
      ['Lumen', -0.52, 0.72, 0.06, blue],
      ['Halden Oil', 0.62, 0.24, 0.05, chalk],
    ]);
  } else {
    p.strip('body', (g) => {
      const c = [['half', blue, yellow], ['steps', chalk, sea], ['glass', yellow, red], ['comb', sea, chalk], ['steps', yellow, red]]; // prettier-ignore
      c.forEach(([f, x, y], i) => put(g, f, 2.3 - (i + 1) * 0.42 + 0.02, 0.02, 0.38, 0.6, x, y, false));
      put(g, 'rings', -1.95, 0.03, 0.68, 1, sea, yellow, false);
      box(g, -1.25, 0.03, 0.72, 1, chalk);
    });
    p.strip('pod', (g) => {
      put(g, 'steps', -0.62, 0.03, 1, 0.94, yellow, blue, true);
      put(g, 'notch', -1.55, 0.03, 0.9, 0.94, chalk, red, false);
    });
    p.number({ at: [-0.82, 0.58], h: 0.17, fill: base });
  }
  p.wing((g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, base);
    row(g, w, h, 0.018, [['half', blue, yellow], ['comb', chalk, sea], ['glass', red, yellow], ['steps', sea, chalk], ['rings', yellow, red], ['notch', chalk, blue]]); // prettier-ignore
  });
  p.panels(PLATES, (g, w, h) => put(g, 'steps', -w / 2, -h / 2, w, h, blue, chalk));
  trim(p, { mirrors: yellow });
  p.panels(SMALL, (g, w, h, n) => put(g, n.startsWith('nose') ? 'steps' : 'notch', -w / 2, -h / 2, w, h, yellow, blue, n.endsWith('R')));
}

// 3. Big Figure: nothing but the race number, as large as each panel allows
function figure(p) {
  const { base, a, b } = p.L;
  // a number stretched to fill a width, drawn at the origin
  const huge = (g, h, w, c, o) => p.raw(g, p.num, h, c, { w: 850, ...o, wide: w / p.wide(p.num, h, { w: 850 }) });
  if (!p.open) {
    const sh = p.at.sh,
      top = sh - 0.3,
      mid = (top + p.at.sill) / 2,
      h = p.at.sill - top + 0.12,
      L = p.z1 - p.z0;
    const shade = mixHex(base, '#0c2a30', 0.32),
      [, r1] = p.at.ra;
    p.strip('shell', (g, s) => {
      // a giant in the shade behind, running out over both ends, and the number itself on the door
      g.save();
      g.translate(p.z0 + L * 0.5, mid - 0.1);
      g.scale(s > 0 ? -1 : 1, 1);
      huge(g, h * 1.25, L * 1.06, shade);
      g.restore();
      g.save();
      g.translate((r1 + p.at.fa[0]) / 2, (sh + p.at.sill) / 2);
      g.scale(s > 0 ? -1 : 1, 1);
      huge(g, p.at.sill - sh - 0.1, p.at.fa[0] - r1 - 0.24, a);
      g.restore();
      p.side(g, s, 'Norbrook', p.at.fa[1] + 0.16, p.a(p.at.fa[1] + 0.16, 0.4), 0.045, a, { w: 750 });
    });
    p.deck((g, w, h) => huge(g, h * 0.86, w * 0.98, a));
    p.plan('shell', (g) => {
      box(g, 0.74, -0.62, 3, 1.24, base);
      g.save();
      g.transform(0, 1, 1, 0, 1.36, 0);
      huge(g, 0.92, 1.08, b);
      g.restore();
    });
    p.plan('roof', (g) => {
      g.save();
      g.transform(0, -1, -1, 0, -0.43, 0);
      huge(g, 0.82, 1.02, b);
      g.restore();
    });
    p.panel('tail', (g, w, h) => huge(g, h * 1.12, w * 0.98, a));
  } else {
    p.strip('body', (g, s) => {
      g.save();
      g.translate(-1.02, 0.42);
      g.scale(s > 0 ? -1 : 1, 1);
      huge(g, 0.66, 1.15, a);
      g.restore();
    });
    p.plan('body', (g) => {
      g.save();
      g.transform(0, 1, 1, 0, 1.0, 0);
      huge(g, 0.8, 0.42, b);
      g.restore();
    });
    p.strip('pod', (g, s) => {
      g.save();
      g.translate(-0.52, 0.52);
      g.scale(s > 0 ? -1 : 1, 1);
      huge(g, 0.94, 1.75, b);
      g.restore();
    });
  }
  p.wing((g, w, h) => {
    const u = p.wide(p.num, h * 0.86, { w: 850 }) + 0.05,
      n = Math.max(3, Math.floor(w / u) | 1);
    for (let i = 0; i < n; i++) {
      g.save();
      g.translate((i - (n - 1) / 2) * (w / n), 0);
      p.raw(g, p.num, h * 0.86, i === (n - 1) / 2 ? b : a, { w: 850 });
      g.restore();
    }
  });
  p.panels(PLATES, (g, w, h) => huge(g, h * 1.1, w * 0.9, a));
  trim(p, { mirrors: a, flaps: b, noses: base });
}

// 4. Your Lap: the speed graph of the driver's own best lap as a skyline, nose to tail
function lap(p) {
  const { base, a, b, num } = p.L,
    D = p.lap,
    n = D.v.length,
    vm = Math.max(...D.v),
    at = (arr, u) => {
      const q = clamp(u, 0, 1) * (arr.length - 1),
        i = Math.min(arr.length - 2, Math.floor(q));
      return lerp(arr[i], arr[i + 1], q - i);
    },
    grid = 'rgba(217,226,228,.13)';
  const graph = (part, y0, y1, z0, z1) =>
    p.strip(part, (g) => {
      for (let k = 1; k < 16; k++) box(g, lerp(z1, z0, k / 16) - 0.004, 0, 0.008, 2, grid);
      const top = p.level((z) => y0 + (y1 - y0) * (at(D.v, (z1 - z) / (z1 - z0)) / vm), part, 0.012),
        q = g.createLinearGradient(0, p.a(0, y1, part), 0, p.a(0, y0 - 0.02, part));
      q.addColorStop(0, a);
      q.addColorStop(1, b);
      p.below(g, top, q);
      p.poly(g, top, null, num, 0.024);
    });
  // the circuit, drawn from where the car really went. Fits a w x h box, north as on the map board
  const circuit = (g, w, h, c, lw) => {
    const X = D.path.map((q) => q[0]),
      Z = D.path.map((q) => q[1]),
      x0 = Math.min(...X),
      x1 = Math.max(...X),
      z0 = Math.min(...Z),
      z1 = Math.max(...Z),
      k = Math.min(w / (x1 - x0), h / (z1 - z0));
    const P = D.path.map((q) => [(q[0] - (x0 + x1) / 2) * k, (q[1] - (z0 + z1) / 2) * k]);
    g.beginPath();
    P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    g.closePath();
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.stroke();
    disc(g, P[0][0], P[0][1], lw * 1.7, a);
  };
  // the same graph flat, w wide, standing on y
  const sky = (g, w, h, y) => {
    const q = g.createLinearGradient(0, y - h, 0, y);
    q.addColorStop(0, a);
    q.addColorStop(1, b);
    const P = Array.from({ length: 200 }, (_, i) => [lerp(-w / 2, w / 2, i / 199), y - h * (at(D.v, i / 199) / vm)]);
    p.poly(g, [...P, [w, y + 1], [-w, y + 1]], q);
    p.poly(g, P, null, num, Math.min(0.022, h * 0.11));
  };
  // throttle above the line, brakes below it
  const pedals = (g, x0, x1, y, h) => {
    const m = Math.min(110, n);
    for (let i = 0; i < m; i++) {
      const u = i / (m - 1),
        x = lerp(x0, x1, u),
        w = (Math.abs(x1 - x0) / m) * 0.62;
      const t = at(D.thr, u),
        k = at(D.brk, u);
      if (t > 0.04) box(g, x - w / 2, y - t * h, w, t * h, num);
      if (k > 0.04) box(g, x - w / 2, y, w, k * h, a);
    }
  };
  if (!p.open) {
    graph('shell', 0.15, p.at.level + 0.29, p.z0, p.z1);
    p.plan('roof', (g) => {
      g.save();
      g.transform(0, -1, -1, 0, -0.43, 0);
      circuit(g, 0.86, 0.68, num, 0.034);
      g.restore();
    });
    p.plan('shell', (g) => {
      g.save();
      g.transform(0, 1, 1, 0, 1.32, 0);
      circuit(g, 0.8, 0.78, num, 0.028);
      g.restore();
    });
    p.deck((g, w, h) => {
      box(g, -w / 2 - 0.2, -h * 0.62, w + 0.4, h * 1.3, base);
      sky(g, w + 0.3, h * 0.92, h * 0.5);
      p.raw(g, D.text, h * 0.24, num, { wide: 1.2, line: base, lw: 0.045 });
    });
    p.panel('tail', (g, w, h) => {
      box(g, -w, -h, 2 * w, 2 * h, b);
    });
    p.tail((g, w, h) => pedals(g, -w / 2 + 0.03, w / 2 - 0.03, h * 0.2, h * 0.55));
    const plate = (g, h) => {
      box(g, -0.23, -h * 0.76, 0.46, h * 1.52, base);
    };
    p.number({ h: 0.23, fill: num, plate });
    p.words([
      [D.track, p.id === 'gt' ? 0.66 : 0.6, 0.23, 0.05, num],
      [D.text, -0.52, 0.23, 0.07, num],
    ]);
  } else {
    graph('body', 0.12, 0.86, p.z0, 2.35);
    graph('pod', 0.02, 0.5, -1.55, 0.42);
    p.number({ at: [-0.72, 0.6], h: 0.15, fill: num });
    p.strip('pod', (g, s) => p.side(g, s, D.text, -0.18, 0.66, 0.09, num));
  }
  p.wing((g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, base);
    p.raw(g, D.track, h * 0.5, num, { w: 700, wide: 1.25 });
  });
  p.panels(PLATES, (g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, base);
    p.raw(g, p.num, h * 0.55, num);
  });
  trim(p, { mirrors: a, flaps: a, noses: base });
}

// 5. Workshop: an unfinished car in primer, tape and pencil
function workshop(p) {
  const { base, a, b } = p.L,
    dark = '#666d70',
    pale = '#a5aaa8',
    oxide = '#86472f',
    lead = '#23292c',
    chalk = '#dcdad0',
    r = dice(41);
  const tape = (g, x0, y0, x1, y1, w = 0.05) => {
    const L = Math.hypot(x1 - x0, y1 - y0);
    g.save();
    g.translate(x0, y0);
    g.rotate(Math.atan2(y1 - y0, x1 - x0));
    g.fillStyle = a;
    g.beginPath();
    g.moveTo(0.01 * r(), -w / 2);
    g.lineTo(L - 0.01 * r(), -w / 2);
    for (let k = 1; k < 5; k++) g.lineTo(L - (k % 2) * 0.014 * (0.5 + r()), -w / 2 + (w * k) / 5);
    g.lineTo(L, w / 2);
    g.lineTo(0, w / 2);
    for (let k = 4; k > 0; k--) g.lineTo((k % 2) * 0.014 * (0.5 + r()), -w / 2 + (w * k) / 5);
    g.fill();
    g.fillStyle = 'rgba(90,60,10,.13)';
    for (let k = 0; k < L / 0.09; k++) g.fillRect(k * 0.09 + r() * 0.04, -w / 2, 0.008 + r() * 0.012, w);
    g.restore();
  };
  // sanded patches with a feathered edge: filler, then primer, then the old paint
  const sand = (g, x, y, rx, ry) => {
    const lobe = (k, c) => {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = (i / 40) * TAU,
          q = k * (1 + 0.14 * Math.sin(t * 3 + x * 5) + 0.09 * Math.sin(t * 5 + y * 9));
        i ? g.lineTo(x + rx * q * Math.cos(t), y + ry * q * Math.sin(t)) : g.moveTo(x + rx * q * Math.cos(t), y + ry * q * Math.sin(t));
      }
      g.fill();
    };
    lobe(1.3, mixHex(base, pale, 0.6));
    lobe(1, pale);
    g.save();
    g.translate(0.02, -0.01);
    lobe(0.62, '#b8ae92');
    g.restore();
  };
  const stencil = (g, t, h, c, ground, o) => {
    p.raw(g, t, h, c, o);
    const w = p.wide(t, h, o);
    for (let k = 0; k < t.length; k++) box(g, -w / 2 + ((k + 0.5) * w) / t.length - h * 0.035, -h * 0.7, h * 0.07, h * 1.4, ground);
  };
  if (!p.open) {
    const [f0, f1] = p.at.fa,
      sh = p.at.sh;
    p.strip('shell', (g, s) => {
      box(g, 0.82, 0, 0.94, 0.66, pale); // bonnet
      box(g, f1 + 0.02, 0, 1, 2, oxide); // front bumper, still in red primer
      box(g, -0.53, sh - 0.08, 1.05, 1, dark); // a door from another car
      sand(g, -1.95, sh + 0.32, 0.14, 0.1);
      sand(g, f0 - 0.22, sh + 0.14, 0.11, 0.08);
      tape(g, -0.545, sh - 0.1, -0.545, p.at.sill - 0.02);
      tape(g, 0.535, sh + 0.02, 0.535, p.at.sill - 0.06);
      tape(g, 0.8, 0.66, f1 - 0.08, 0.63);
      tape(g, f1 + 0.02, 0.05, f1 + 0.02, 1.3, 0.055);
      tape(g, -2.1, 0.62, -0.7, 0.8, 0.045);
      g.save();
      g.translate(s > 0 ? 0.72 : 0.78, sh + 0.42);
      g.scale(s > 0 ? -1 : 1, 1);
      g.rotate(-0.1);
      pencil(g, 'lift here', 0.07, lead, 0.012, { wobble: 0.7 });
      g.restore();
      g.save();
      g.translate(-1.93, p.a(-1.93, 0.78));
      g.scale(s > 0 ? -1 : 1, 1);
      g.rotate(-0.06);
      pencil(g, p.lap.stop ? `stop ${p.lap.stop.toFixed(1)}` : 'fill 2 mm', 0.075, lead, 0.013, { wobble: 0.6, seed: 9 });
      g.restore();
    });
    p.strip('shell', (g, s) => {
      g.save();
      g.translate(0, p.a(0, p.at.num[1] + 0.03));
      g.scale(s > 0 ? -1 : 1, 1);
      stencil(g, p.num, 0.33, chalk, dark, { wide: 1.05 });
      g.translate(0, 0.31);
      stencil(g, 'NORBROOK', 0.045, chalk, dark, { w: 750, track: 8 });
      g.restore();
    });
    p.plan('shell', (g) => {
      g.save();
      g.transform(0, 1, 1, 0, 1.36, 0.02);
      g.rotate(0.05);
      pencil(g, 'bonnet ok', 0.11, lead, 0.016, { wobble: 0.7, seed: 5 });
      g.restore();
    });
    p.deck((g, w, h) => {
      box(g, w * 0.14, -h * 0.7, w, h * 1.5, dark);
      tape(g, w * 0.14, -h * 0.6, w * 0.14, h * 0.62, 0.06);
      tape(g, -w * 0.62, -h * 0.4, w * 0.62, -h * 0.43, 0.055);
      g.save();
      g.translate(-w * 0.19, h * 0.02);
      g.rotate(-0.04);
      pencil(g, 'sand', h * 0.24, lead, 0.02, { wobble: 0.6, seed: 12 });
      g.translate(0.02, h * 0.28);
      pencil(g, 'again', h * 0.24, lead, 0.02, { wobble: 0.6, seed: 14 });
      g.restore();
      g.save();
      g.translate(w * 0.36, h * 0.08);
      stencil(g, p.num, h * 0.5, chalk, dark, {});
      g.restore();
    });
    p.plan('roof', (g) => {
      box(g, -0.9, -0.7, 0.93, 1.4, oxide);
      tape(g, -0.86, -0.6, 0, 0.5, 0.055);
      tape(g, -0.84, 0.56, -0.04, -0.6, 0.055);
    });
    p.panel('tail', (g, w, h) => {
      box(g, -w / 2, -h, w * 0.36, 2 * h, dark);
      box(g, w * 0.2, -h, w, 2 * h, oxide);
      tape(g, -w * 0.14, -h / 2, -w * 0.14, h / 2);
      tape(g, w * 0.2, -h / 2, w * 0.2, h / 2);
      g.save();
      g.translate(w * 0.03, -h * 0.02);
      stencil(g, p.num, h * 0.5, chalk, base, {});
      g.restore();
    });
  } else {
    p.strip('body', (g, s) => {
      box(g, 1.5, 0, 1, 2, oxide);
      box(g, 0.45, 0, 1.05, 2, pale);
      box(g, -2, 0, 0.72, 2, dark);
      tape(g, 1.5, 0, 1.5, 0.7);
      tape(g, 0.45, 0, 0.45, 0.7);
      tape(g, -1.28, 0, -1.28, 0.9);
      g.save();
      g.translate(0.98, 0.2);
      g.scale(s > 0 ? -1 : 1, 1);
      pencil(g, 'nose ok', 0.07, lead, 0.011, { wobble: 0.7 });
      g.restore();
      g.save();
      g.translate(-0.72, p.a(-0.72, 0.6));
      g.scale(s > 0 ? -1 : 1, 1);
      stencil(g, p.num, 0.18, chalk, base, {});
      g.restore();
    });
    p.strip('pod', (g, s) => {
      box(g, -0.45, 0, 1.2, 1.2, oxide);
      sand(g, -0.95, 0.55, 0.12, 0.09);
      tape(g, -0.45, 0, -0.45, 1);
      g.save();
      g.translate(-0.02, 0.5);
      g.scale(s > 0 ? -1 : 1, 1);
      g.rotate(-0.05);
      pencil(g, p.lap.stop ? `stop ${p.lap.stop.toFixed(1)}` : 'left side', 0.09, chalk, 0.013, { wobble: 0.7 });
      g.restore();
    });
  }
  p.wing((g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, pale);
    box(g, w * 0.24, -h, w, 2 * h, dark);
    tape(g, w * 0.24, -h / 2, w * 0.24, h / 2, 0.06);
    tape(g, -w * 0.44, -h / 2, -w * 0.41, h / 2, 0.05);
    g.save();
    g.translate(-w * 0.1, 0);
    g.rotate(-0.02);
    pencil(g, 'check wing', h * 0.5, lead, 0.015, { wobble: 0.6, seed: 3 });
    g.restore();
  });
  p.panels(PLATES, (g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, oxide);
    tape(g, -w / 2, h * 0.2, w / 2, h * 0.32, 0.04);
  });
  trim(p, { mirrors: b, flaps: pale, noses: dark });
}

// 6. Contour: map lines over the whole surface, with the hills on the wheel arches
function contour(p) {
  const { base, a, b } = p.L,
    hills = p.open
      ? [[-1.35, 0.05, 0.9, 0.3], [0.1, 0.1, 0.75, 0.3], [1.7, 0.1, 0.5, 0.25], [-0.6, 0.6, 0.5, 0.2]] // prettier-ignore
      : [[p.at.axR - 0.15, p.at.sh + 0.05, 1.3, 0.34], [p.at.axF + 0.1, p.at.sh - 0.05, 0.92, 0.26], [p.z0 + 0.1, 0, 0.75, 0.3], [0.72, 0.1, 0.5, 0.3]]; // prettier-ignore
  const f = (z, u) => {
    let h = 0.1 * Math.sin(z * 2.9 + u * 2.1) * Math.cos(u * 3.3 - z * 0.8) + 0.05 * Math.sin(z * 6.1 - u * 4.7) + 0.12;
    for (const [z0, u0, k, r] of hills) h += k * Math.exp(-((z - z0) ** 2 + (u - u0) ** 2 * 1.3) / r);
    return h;
  };
  const tint = [mixHex(base, a, 0.16), mixHex(base, a, 0.34), mixHex(base, a, 0.56)],
    stepH = 0.082;
  const map = (g, z0, z1, u0, u1, cell) => {
    const F = sampleField(f, z0, z1, Math.round((z1 - z0) / cell), u0, u1, Math.round((u1 - u0) / cell));
    tint.forEach((c, i) => {
      g.beginPath();
      traceField(g, F, stepH * (4 + i * 4), true);
      g.fillStyle = c;
      g.fill();
    });
    for (const major of [false, true]) {
      g.beginPath();
      for (let k = 0; k < 20; k++) if ((k % 4 === 0) === major) traceField(g, F, k * stepH, false);
      g.strokeStyle = major ? b : a;
      g.lineWidth = major ? 0.024 : 0.012;
      g.lineCap = 'round';
      g.stroke();
      g.lineCap = 'butt';
    }
  };
  if (!p.open) {
    p.strip('shell', (g) => map(g, p.z0 - 0.02, p.z1 + 0.02, -0.01, 1.76, 0.024));
    p.strip('roof', (g) => map(g, p.F.roof.z0, p.F.roof.z1, -0.01, 0.98, 0.03));
    // the tail panel shows the same hills cut across: the ridge line from behind
    p.panel('tail', (g, w, h) => {
      box(g, -w, -h, 2 * w, 2 * h, base);
      const F = sampleField((x, y) => 1.25 * Math.exp(-(((Math.abs(x) - 0.62) / 0.42) ** 2) - ((y - 0.02) / 0.3) ** 2) + 0.06 * Math.sin(x * 9) + 0.1, -w / 2, w / 2, 90, -h / 2, h / 2, 24);
      tint.forEach((c, i) => {
        g.beginPath();
        traceField(g, F, stepH * (3 + i * 4), true);
        g.fillStyle = c;
        g.fill();
      });
      for (let k = 1; k < 16; k++) {
        g.beginPath();
        traceField(g, F, k * stepH, false);
        g.strokeStyle = k % 4 ? a : b;
        g.lineWidth = k % 4 ? 0.012 : 0.024;
        g.stroke();
      }
      p.raw(g, p.num, h * 0.5, b);
    });
  } else {
    p.strip('body', (g) => map(g, p.z0, p.z1, -0.01, 0.94, 0.02));
    p.strip('pod', (g) => map(g, -1.6, 0.45, -0.01, 1.02, 0.024));
  }
  const spot = (g, h) => {
    disc(g, 0, 0, h * 0.95, base);
    g.strokeStyle = b;
    g.lineWidth = 0.018;
    g.beginPath();
    g.arc(0, 0, h * 0.95, 0, TAU);
    g.stroke();
  };
  p.number(p.open ? { at: [-0.72, 0.6], h: 0.13, fill: p.L.num, plate: spot } : { h: 0.22, fill: p.L.num, plate: spot });
  p.wing((g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, mixHex(base, a, 0.8));
    p.raw(g, 'Kestrel Ridge', h * 0.46, base, { w: 700, wide: 1.35 });
  });
  p.panels(PLATES, (g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, b);
    p.raw(g, p.num, h * 0.5, base);
  });
  trim(p, { mirrors: b, flaps: mixHex(base, a, 0.8), noses: base });
}

// 7. Rope Walk: one laid rope over the bonnet, round the number and tied off at the tail
export function drawRope(g, P, w, c, dark, light) {
  g.lineCap = 'round';
  for (const [k, col] of [[1.28, dark], [1, c]]) { // prettier-ignore
    g.beginPath();
    P.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    g.strokeStyle = col;
    g.lineWidth = w * k;
    g.stroke();
  }
  // strands: short S curves laid across, one every two thirds of the rope's width
  let d = 0,
    next = 0;
  g.lineCap = 'butt';
  for (const [col, lw, off] of [[dark, w * 0.13, 0], [light, w * 0.1, w * 0.24]]) { // prettier-ignore
    d = 0;
    next = off;
    g.beginPath();
    for (let i = 1; i < P.length; i++) {
      const [x0, y0] = P[i - 1],
        [x1, y1] = P[i],
        L = Math.hypot(x1 - x0, y1 - y0);
      while (next <= d + L && L > 0) {
        const t = (next - d) / L,
          x = lerp(x0, x1, t),
          y = lerp(y0, y1, t),
          tx = (x1 - x0) / L,
          ty = (y1 - y0) / L,
          e = w * 0.49,
          q = (u, v) => [x + tx * u - ty * v, y + ty * u + tx * v];
        g.moveTo(...q(-w * 0.42, -e));
        g.bezierCurveTo(...q(-w * 0.05, -e * 0.7), ...q(w * 0.05, e * 0.7), ...q(w * 0.42, e));
        next += w * 0.62;
      }
      d += L;
    }
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.stroke();
  }
}
function rope(p) {
  const { base, a, b } = p.L,
    dark = '#2a0f13',
    light = '#e2c791',
    R = (g, P, w) => drawRope(g, P, w, a, dark, light),
    ring = (z, y, r, from, to, n = 40) => Array.from({ length: n + 1 }, (_, i) => [z + r * Math.cos(lerp(from, to, i / n)), y + r * Math.sin(lerp(from, to, i / n))]);
  // two bights through each other: a reef knot, drawn under, over, under
  const knot = (g, w, k) => {
    const L = smoothLine([[-w, -0.045 * k], [-0.3 * k, -0.045 * k], [-0.02 * k, -0.075 * k], [0.13 * k, -0.06 * k], [0.17 * k, 0], [0.13 * k, 0.06 * k], [-0.02 * k, 0.075 * k], [-0.3 * k, 0.045 * k], [-w, 0.045 * k]], 12), // prettier-ignore
      M = L.map(([x, y]) => [-x, y]),
      n = L.length;
    R(g, L, 0.062 * k);
    R(g, M, 0.062 * k);
    R(g, L.slice(Math.floor(n * 0.1), Math.floor(n * 0.47)), 0.062 * k);
    R(g, M.slice(Math.floor(n * 0.53), Math.floor(n * 0.9)), 0.062 * k);
  };
  if (!p.open) {
    const [f0, f1] = p.at.fa,
      zn = p.at.num[0],
      an = p.a(zn, p.at.num[1]),
      r = 0.27,
      sh = p.at.sh;
    p.strip('shell', (g, s) => {
      box(g, -3, p.at.sill - 0.13, 6, 1, dark);
      const inn = smoothLine([[p.z1 - 0.12, -0.12], [p.z1 - 0.22, 0.1], [f1 - 0.02, 0.46], [f0 + 0.32, 0.63], [f0 - 0.02, 0.86], [zn + r + 0.16, an - 0.13], [zn + r, an]], 12), // prettier-ignore
        out = smoothLine([[zn - r, an], [zn - r - 0.2, an - 0.16], [p.at.ra[1] + 0.02, sh + 0.02], [p.at.axR, sh - 0.12], [p.at.ra[0] - 0.02, sh - 0.22], [p.at.deck[0] + 0.02, 0.48], [p.at.deck[0], 0.3]], 12); // prettier-ignore
      R(g, ring(zn, an, r, 0, Math.PI), 0.085);
      R(g, [...inn, ...ring(zn, an, r, 0, -Math.PI * 1.02).slice(1)], 0.085);
      R(g, [...ring(zn, an, r, Math.PI * 0.8, Math.PI).slice(0, -1), ...out], 0.085);
      p.side(g, s, 'Pell & Rowe', zn - 0.62, p.a(zn - 0.62, 0.3), 0.05, b, { w: 750, wide: 1.1 });
      p.side(g, s, 'Halden Oil', f0 - 0.24, p.a(f0 - 0.24, 0.3), 0.045, b, { w: 750, wide: 1.1 });
    });
    p.deck((g) => knot(g, 0.42, 1.5));
    p.panel('tail', (g, w, h) => box(g, -w, -h, 2 * w, 2 * h, base));
    p.plan('roof', (g) => p.over(g, p.num, -0.42, 0, 0.44, b, { wide: 1.1 }));
    p.number({ h: 0.25, fill: b });
  } else {
    p.strip('body', (g) => {
      R(g, smoothLine([[2.36, -0.05], [2.1, 0.06], [1.5, 0.12], [0.9, 0.3], [0.45, 0.42], [0.1, 0.5], [-0.3, 0.42], [-0.5, 0.36], [-0.72, 0.2], [-1.0, 0.3], [-1.4, 0.42], [-1.9, 0.3]], 12), 0.055); // prettier-ignore
    });
    p.strip('pod', (g, s) => {
      R(g, smoothLine([[0.45, 0.55], [0.2, 0.5], [-0.05, 0.62], [-0.4, 0.42], [-0.85, 0.6], [-1.6, 0.4]], 12), 0.07); // prettier-ignore
      p.side(g, s, 'Pell & Rowe', -0.3, 0.22, 0.06, b, { w: 750 });
    });
    p.number({ at: [-0.86, 0.46], h: 0.14, fill: b });
  }
  p.wing((g, w, h) => {
    R(g, [[-w, 0], [w, 0]], h * 0.52); // prettier-ignore
    for (const x of [-0.36, 0.36]) for (let k = 0; k < 7; k++) box(g, x * w + (k - 3) * 0.017 - 0.006, -h * 0.36, 0.012, h * 0.72, k % 2 ? b : '#b9ab8f'); // whipping
  });
  p.panels(PLATES, (g, w, h) => {
    disc(g, 0, 0, h * 0.42, b);
    p.raw(g, p.num, h * 0.42, base);
  });
  trim(p, { mirrors: a, flaps: a, noses: base });
}

// 8. Works Drawing: the car drawn on itself, with its own true sizes
function drawing(p) {
  const { base, a, b } = p.L,
    thin = 0.0095,
    fat = 0.018,
    S = p.lap.spec;
  const line = (g, x0, y0, x1, y1, w = thin, dash) => {
    g.save();
    if (dash) g.setLineDash(dash);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.strokeStyle = b;
    g.lineWidth = w;
    g.stroke();
    g.restore();
  };
  const head = (g, x, y, d) => p.poly(g, [[x, y], [x + d * 0.055, y - 0.018], [x + d * 0.055, y + 0.018]], b); // prettier-ignore
  // a dimension line with its figure in millimetres
  const dim = (g, x0, x1, y, mm, flip, h = 0.05) => {
    line(g, x0, y, x1, y);
    head(g, x0, y, 1);
    head(g, x1, y, -1);
    for (const x of [x0, x1]) line(g, x, y - 0.045, x, y + 0.045);
    const w = String(mm).length * (h / 6) * 5.6 + 0.04,
      m = (x0 + x1) / 2;
    box(g, m - w / 2, y - h * 0.7, w, h * 1.4, base);
    g.save();
    g.translate(m, y);
    if (flip) g.scale(-1, 1);
    pencil(g, String(mm), h, b, 0.0105);
    g.restore();
  };
  const squares = (g, x0, x1, y0, y1, u) => {
    g.beginPath();
    for (let x = Math.ceil(x0 / u) * u; x < x1; x += u) {
      g.moveTo(x, y0);
      g.lineTo(x, y1);
    }
    for (let y = Math.ceil(y0 / u) * u; y < y1; y += u) {
      g.moveTo(x0, y);
      g.lineTo(x1, y);
    }
    g.strokeStyle = a;
    g.lineWidth = 0.007;
    g.stroke();
  };
  const CL = [0.16, 0.03, 0.03, 0.03];
  p.all((g) => squares(g, -3, 3, 0, 2, 0.1));
  if (!p.open) {
    const { axF, axR, r, sh, sill } = p.at;
    p.strip('shell', (g, s) => {
      line(g, -3, 0, 3, 0, fat * 2, CL);
      const tops = [0.62, sh - 0.02];
      line(g, p.z0 + 0.62, tops[0], p.z0, tops[0] - 0.1, thin);
      line(g, 0.8, 0.64, p.z1 - 0.2, 0.42, thin);
      line(g, p.at.ra[1], sh, p.at.fa[0], sh, fat);
      // wheel centres, arch radii
      for (const z of [axF, axR]) {
        const c = p.a(p.at.fa[0] - 0.1, r - 0.04);
        g.beginPath();
        g.arc(z, c, r + 0.1, Math.PI, 0);
        g.strokeStyle = b;
        g.lineWidth = fat;
        g.stroke();
        line(g, z, sh - 0.12, z, c, thin, CL);
        g.save();
        g.translate(z + (z > 0 ? 0.36 : -0.38), c - r - 0.02);
        if (s > 0) g.scale(-1, 1);
        pencil(g, `r${Math.round(r * 1000)}`, 0.05, b, 0.0105);
        g.restore();
      }
      dim(g, axR + 0.5, axF - 0.5, sill - 0.17, Math.round(S.wb * 1000), s > 0, 0.06);
      // sections every half metre along the door
      for (let k = -1; k < 2; k++) {
        const z = k * 0.55 + 0.05;
        if (k) line(g, z, sh - 0.05, z, sill - 0.28, thin, [0.05, 0.03]);
        g.save();
        g.translate(z + 0.06, sh + 0.05);
        if (s > 0) g.scale(-1, 1);
        if (k) pencil(g, 'ABC'[k + 1], 0.055, b, 0.0115);
        g.restore();
      }
    });
    p.plan('shell', (g) => {
      g.save();
      g.transform(0, 1, 1, 0, 1.28, 0);
      dim(g, -0.58, 0.58, 0, Math.round(S.trackF * 1000), false, 0.07);
      g.restore();
      g.save();
      g.transform(0, -1, -1, 0, p.z0 + 0.3, 0);
      dim(g, -0.6, 0.6, 0, Math.round(S.trackR * 1000), false, 0.08);
      g.restore();
    });
    p.plan('roof', (g) => {
      line(g, -3, 0, 3, 0, fat * 1.6, CL);
      g.beginPath();
      g.rect(-0.84, -0.48, 0.82, 0.96);
      g.strokeStyle = b;
      g.lineWidth = fat;
      g.stroke();
      p.over(g, p.num, -0.43, 0.0, 0.46, null, { line: b, lw: 0.02, wide: 1.1 });
    });
    p.panel('tail', (g, w, h) => {
      squares(g, -w, w, -h, h, 0.1);
      line(g, 0, -h, 0, h, fat, CL);
      dim(g, -w / 2 + 0.05, w / 2 - 0.05, h * 0.3, Math.round(S.wid * 1000), false, 0.085);
      g.save();
      g.translate(-w * 0.24, -h * 0.17);
      pencil(g, S.name, 0.09, b, 0.015);
      g.restore();
      g.save();
      g.translate(w * 0.27, -h * 0.17);
      pencil(g, `sheet ${p.num}`, 0.09, b, 0.015);
      g.restore();
    });
    p.strip('shell', (g, s) => {
      const [z, y] = p.at.num,
        c = p.a(z, y);
      box(g, z - 0.21, c - 0.14, 0.42, 0.28, base);
      p.side(g, s, p.num, z, c, 0.25, null, { line: b, lw: 0.019, wide: 1.08 });
    });
  } else {
    p.strip('body', (g, s) => {
      line(g, -3, 0, 3, 0, fat * 2, CL);
      for (const z of [1.9, 1.45, 1.0, 0.55]) line(g, z, 0, z, 0.8, thin, [0.05, 0.03]);
      ['D', 'C', 'B', 'A'].forEach((c, i) => {
        g.save();
        g.translate(0.55 + i * 0.45 + 0.07, 0.2);
        if (s > 0) g.scale(-1, 1);
        pencil(g, c, 0.05, b, 0.011);
        g.restore();
      });
      dim(g, -1.8, -0.55, 0.72, Math.round(S.wb * 1000), s > 0, 0.055);
      p.side(g, s, p.num, -0.74, p.a(-0.74, 0.6), 0.17, null, { line: b, lw: 0.016 });
    });
    p.strip('pod', (g, s) => {
      g.beginPath();
      g.rect(-1.0, 0.12, 1.3, 0.72);
      g.strokeStyle = b;
      g.lineWidth = fat;
      g.stroke();
      dim(g, -0.95, 0.25, 0.68, Math.round(S.trackR * 1000), s > 0, 0.06);
      g.save();
      g.translate(-0.35, 0.36);
      if (s > 0) g.scale(-1, 1);
      pencil(g, S.name, 0.08, b, 0.0125);
      g.restore();
    });
  }
  p.wing((g, w, h) => {
    squares(g, -w, w, -h, h, 0.05);
    dim(g, -w / 2 + 0.04, w / 2 - 0.04, 0, p.open ? 980 : 1840, false, h * 0.5);
  });
  p.panels(PLATES, (g, w, h) => {
    g.beginPath();
    for (let x = -w; x < w * 2; x += 0.05) {
      g.moveTo(x, -h / 2);
      g.lineTo(x - h, h / 2);
    }
    g.strokeStyle = b;
    g.lineWidth = 0.009;
    g.stroke();
  });
  p.panels(SMALL, (g, w, h) => squares(g, -w, w, -h, h, 0.05));
  trim(p, { mirrors: b });
}

// 9. Downpour: long drops blown back from the front of the car, few at the nose, all but solid at the tail
function downpour(p) {
  const { base, a, b } = p.L,
    red = '#c8402c';
  const drop = (g, z, u, L, w, c) => {
    // blunt end leads, tail streams back
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(z - L, u);
    g.quadraticCurveTo(z - L * 0.4, u - w * 0.55, z - w * 0.5, u - w / 2);
    g.arc(z - w * 0.5, u, w / 2, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(z - L * 0.4, u + w * 0.55, z - L, u);
    g.fill();
  };
  const rain = (g, z0, z1, u0, u1, seed, size = 1, tilt = 0.04) => {
    const r = dice(seed),
      rows = Math.round((u1 - u0) / (0.062 * size));
    for (let k = 0; k <= rows; k++) {
      const u = u0 + (k / rows) * (u1 - u0);
      let z = z1 - 0.15 - r() * 0.9 * size;
      while (z > z0 - 0.2) {
        const t = clamp((z1 - z) / (z1 - z0), 0, 1), // 0 nose, 1 tail
          L = (0.13 + 0.62 * t * (0.6 + r() * 0.8)) * size,
          w = (0.018 + 0.04 * t) * size;
        if (r() < 0.24 + 0.9 * t) drop(g, z, u + (z1 - z) * tilt * (r() - 0.5) * 0.5, L, w, r() < 0.28 - 0.2 * t ? b : a);
        z -= L * (0.86 - 0.3 * t) + (1 - t) * 0.34 * size * (0.4 + r());
      }
    }
  };
  if (!p.open) {
    p.strip('shell', (g) => rain(g, p.z0 - 0.1, p.z1, 0.03, 1.7, 11));
    p.strip('roof', (g) => rain(g, p.z0 - 0.1, p.z1, 0.02, 0.95, 23));
    p.panel('tail', (g, w, h) => {
      box(g, -w, -h, 2 * w, 2 * h, a);
      const r = dice(5);
      for (let k = 0; k < 26; k++) disc(g, (r() - 0.5) * w, (r() - 0.5) * h, 0.012 + r() * 0.02, base);
      box(g, -0.37, -h, 0.74, 2 * h, a);
      p.raw(g, p.num, h * 0.62, base, { wide: 1.1 });
    });
    const plate = (g, h) => {
      g.fillStyle = base;
      g.beginPath();
      g.roundRect(-h * 0.95, -h * 0.72, h * 1.9, h * 1.44, h * 0.7);
      g.fill();
    };
    p.number({ h: 0.24, fill: p.L.num, plate });
    p.words([['Norbrook', p.at.fa[1] + 0.12, 0.4, 0.04, b]]);
  } else {
    p.strip('body', (g) => rain(g, -2.2, 2.35, 0.02, 0.92, 11, 0.62));
    p.strip('pod', (g) => rain(g, -1.7, 0.9, 0.02, 1, 31, 0.72));
    p.number({
      at: [-0.7, 0.6],
      h: 0.15,
      fill: p.L.num,
      plate: (g, h) => {
        g.fillStyle = base;
        g.beginPath();
        g.roundRect(-h * 1.05, -h * 0.75, h * 2.1, h * 1.5, h * 0.75);
        g.fill();
      },
    });
  }
  trim(p, { wingBack: red, wingTop: red, plates: red, mirrors: red, flaps: red, noses: base });
  p.wing((g, w, h) => p.raw(g, 'Lumen', h * 0.55, '#ded9cd', { wide: 1.5 }));
}

// 10. Harbour Lights: the waterfront after dark along the sills, and its reflection
const skyline = (x0, x1, seed) => {
  // houses as [x, width, height, roof]; the same town every time
  const r = dice(seed),
    o = [];
  let x = x0;
  while (x < x1) {
    const w = 0.1 + r() * 0.13;
    o.push([x, w, 0.13 + r() * 0.17, r() < 0.62 ? 'gable' : r() < 0.5 ? 'flat' : 'hip', r()]);
    x += w;
  }
  return o;
};
function town(g, list, y, up, wall, lamp, water, glow) {
  const k = up ? -1 : 1;
  for (const [x, w, h, roof, q] of list) {
    const H = h * (up ? 1 : 0.62);
    g.fillStyle = up ? mixHex(wall, '#000000', q * 0.25) : water;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y + k * H);
    if (roof === 'gable') g.lineTo(x + w / 2, y + k * (H + w * 0.42));
    if (roof === 'hip') {
      g.lineTo(x + w * 0.22, y + k * (H + w * 0.24));
      g.lineTo(x + w * 0.78, y + k * (H + w * 0.24));
    }
    g.lineTo(x + w, y + k * H);
    g.lineTo(x + w, y);
    g.fill();
    const n = Math.max(1, Math.round(w / 0.055)),
      m = Math.floor(h / 0.062);
    const r = dice(1 + Math.floor(q * 1e6));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const lit = r() < 0.52,
          wx = x + ((i + 0.5) / n) * w,
          wy = y + k * (0.036 + j * 0.06);
        if (!lit) continue;
        if (up) box(g, wx - 0.0095, wy - 0.014, 0.019, 0.028, lamp);
        else if (!glow) box(g, wx - 0.0095, y + 0.02 + j * 0.05, 0.019, 0.034 + r() * 0.03, 'rgba(240,180,90,.4)');
      }
  }
}
function lights(p, glow) {
  const { base, a, b } = p.L,
    wall = '#2f3866',
    water = '#161a33',
    lamp = a;
  if (glow) p.fill('#000');
  const quay = (part, y, seed, z0, z1, k = 1) =>
    p.strip(part, (g, s) => {
      const u = p.a(p.at.num[0], y, part),
        T = skyline(z0 / k, z1 / k, seed);
      if (!glow) {
        const q = g.createLinearGradient(0, u - 0.75 * k, 0, u);
        q.addColorStop(0, base);
        q.addColorStop(1, '#3a3f78');
        box(g, z0, u - 0.75 * k, z1 - z0, 0.75 * k, q);
        box(g, z0, u, z1 - z0, 2, water);
      }
      g.save();
      g.translate(0, u);
      g.scale(k, k);
      town(g, T, 0, true, glow ? '#000000' : wall, lamp, water, glow);
      if (!glow) {
        town(g, T, 0, false, wall, lamp, '#20264a', glow);
        box(g, z0 / k, -0.012, (z1 - z0) / k, 0.018, b);
        for (let i = 0; i < 26; i++) box(g, lerp(z0, z1, ((i * 0.381) % 1)) / k, 0.06 + ((i * 0.17) % 0.2), 0.14, 0.0085, 'rgba(120,190,180,.45)'); // ripples
      }
      g.restore();
    });
  // the lighthouse and its beam, seen from behind on the deck and roof
  const beam = (g, x, y, x1, w, k) => {
    const q = g.createLinearGradient(x, 0, x1, 0);
    q.addColorStop(0, `rgba(247,205,120,${k})`);
    q.addColorStop(1, 'rgba(247,205,120,0)');
    p.poly(g, [[x, y - 0.012], [x1, y - w], [x1, y + w], [x, y + 0.012]], q); // prettier-ignore
  };
  if (!p.open) {
    quay('shell', p.id === 'gt' ? 0.37 : 0.38, 7, p.z0 - 0.1, p.z1 + 0.1);
    p.plan('roof', (g) => {
      const r = dice(3);
      if (glow) box(g, -3, -2, 6, 4, '#000');
      for (let i = 0; i < 46; i++) disc(g, -0.9 + r() * 0.95, (r() - 0.5) * 1.1, 0.006 + r() * 0.007, '#cfd4ea');
    });
    p.panel('tail', (g, w, h) => {
      const y = h * 0.2;
      if (glow) box(g, -w, -h, 2 * w, 2 * h, '#000');
      else {
        const q = g.createLinearGradient(0, -h / 2, 0, y);
        q.addColorStop(0, base);
        q.addColorStop(1, '#454a86');
        box(g, -w, -h, 2 * w, h + y, q);
        box(g, -w, y, 2 * w, h, water);
      }
      const T = skyline(-w / 2, w / 2, 19).filter((q) => q[0] + q[1] < w * 0.24 || q[0] > w * 0.36);
      const X = w * 0.3,
        Y = -h * 0.3;
      if (!glow) {
        beam(g, X, Y, -w * 0.62, h * 0.24, 0.85);
        beam(g, X, Y, w * 0.6, h * 0.1, 0.5);
      }
      g.save();
      g.translate(0, y);
      g.scale(1, 0.8);
      town(g, T, 0, true, glow ? '#000000' : '#232a52', lamp, water, glow);
      if (!glow) town(g, T, 0, false, wall, lamp, '#1c2142', glow);
      g.restore();
      if (!glow) {
        p.poly(g, [[X - 0.042, y], [X - 0.024, Y + 0.02], [X + 0.024, Y + 0.02], [X + 0.042, y]], '#c9c7bd'); // prettier-ignore
        p.poly(g, [[X - 0.036, y - 0.075], [X - 0.03, y - 0.13], [X + 0.03, y - 0.13], [X + 0.036, y - 0.075]], '#a83a2c'); // prettier-ignore
        box(g, X - 0.034, Y + 0.012, 0.068, 0.012, '#c9c7bd');
      }
      box(g, X - 0.02, Y - 0.018, 0.04, 0.03, lamp);
      if (!glow) box(g, -w, y - 0.008, 2 * w, 0.016, b);
    });
    // the beam runs on over the deck
    if (!glow) p.plan('shell', (g) => p.poly(g, [[p.z0, -0.5], [p.z0 + 0.72, 0.9], [p.z0 + 0.42, 1.2], [p.z0, -0.36]], 'rgba(247,205,120,.4)')); // prettier-ignore
  } else {
    quay('pod', 0.17, 7, -1.65, 0.5, 0.8);
    quay('body', 0.36, 13, p.z0, p.z1, 0.5);
    if (glow) p.strip('body', (g) => box(g, -3, 0, 6, 0.12, '#000'));
  }
  if (!glow) {
    p.number(p.open ? { at: [-0.72, 0.64], h: 0.15, fill: p.L.num } : { at: [0.04, 0.68], h: 0.2, fill: p.L.num });
    if (!p.open) p.words([['Lumen', -0.55, 0.71, 0.06, a]]);
  }
  p.panel('wingBack', (g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, glow ? '#000' : base);
    // festoon: a string of lamps
    const n = p.open ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + (i * w) / n,
        u = w / n;
      if (!glow) {
        g.beginPath();
        g.moveTo(x0, -h * 0.3);
        g.quadraticCurveTo(x0 + u / 2, h * 0.42, x0 + u, -h * 0.3);
        g.strokeStyle = '#6a719f';
        g.lineWidth = 0.009;
        g.stroke();
      }
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.5) / 6;
        disc(g, x0 + u * t, -h * 0.3 + 0.72 * h * t * (1 - t) * 2 + 0.014, 0.0135, k % 3 === 1 ? '#7fd0bd' : lamp);
      }
    }
  });
  p.panels(PLATES, (g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, glow ? '#000' : b);
    if (!glow) p.raw(g, p.num, h * 0.5, base);
  });
  if (glow) trim(p, { mirrors: '#000', flaps: '#000', noses: '#000', wingTop: '#000', nose: '#000' });
  else trim(p, { mirrors: a, flaps: b, noses: base, wingTop: base });
}

// 11. Cadence: upright bars, hair-thin at the nose, each a fixed step wider, to one broad band at the tail
function cadence(p) {
  const { base, a, b } = p.L;
  const L = p.z1 - p.z0,
    N = p.open ? 15 : 14,
    unit = L / (N * (N + 1) * 0.5 + N * 0.9);
  // bar k is k units wide, and the gap after it a fixed 0.9 units plus a share that shrinks
  let z = p.z1 + unit * 0.4;
  const bars = [];
  for (let k = 1; k <= N; k++) {
    const pitch = unit * (k + 0.9),
      w = pitch * lerp(0.22, 0.8, k / N);
    bars.push([z - pitch, w]);
    z -= pitch;
  }
  const lean = 0; // upright from the side
  p.all((g, s, part) => {
    const shift = part === 'roof' ? 0 : lean;
    bars.forEach(([x, w], i) => box(g, x + shift, 0, i === N - 1 ? w + 0.4 : w, 2, a));
    // an ink edge on the wide ones keeps the beat readable from far away
    bars.forEach(([x, w], i) => i > 5 && box(g, x + w + 0.016, 0, 0.02, 2, b));
  });
  const last = bars[N - 1];
  if (!p.open) {
    p.panel('tail', (g, w, h) => {
      box(g, -w, -h, 2 * w, 2 * h, a);
      p.raw(g, p.num, h * 0.66, base, { wide: 1.25 });
      // the same beat, sideways
      let x = w / 2;
      for (let k = 7; k > 0; k--) {
        const q = 0.0085 * k;
        x -= q + 0.03;
        for (const s of [-1, 1]) box(g, s > 0 ? x : -x - q, -h, q, 2 * h, base);
      }
    });
    const plate = (g, h) => {
      box(g, -h * 0.92, -h * 0.78, h * 1.84, h * 1.56, b);
    };
    p.number({ h: 0.24, fill: base, plate });
    p.words([['Tessel', p.at.ra[0] - 0.24, 0.66, 0.07, base]]);
  } else {
    p.number({ at: [last[0] + last[1] * 0.5 + 0.12, 0.42], h: 0.13, fill: base });
    p.strip('pod', (g, s) => {
      box(g, -0.42, 0.3, 0.52, 0.34, b);
      p.side(g, s, p.num, -0.16, 0.47, 0.19, base);
    });
  }
  trim(p, { wingBack: a, wingTop: a, plates: b, mirrors: a, flaps: a, noses: base });
  p.wing((g, w, h) => {
    let x = w / 2;
    for (let k = 9; k > 0; k--) {
      const q = 0.0075 * k * (p.open ? 0.6 : 1);
      x -= q + 0.026;
      for (const s of [-1, 1]) box(g, s > 0 ? x : -x - q, -h, q, 2 * h, base);
    }
  });
}

// 12. Barred Wing: layers of long feathers fan back from the front arch
function feather(g, L, w, c, bar, tip, n = 4) {
  // along +x, from the quill to the tip
  g.beginPath();
  g.moveTo(0, -w * 0.28);
  g.bezierCurveTo(L * 0.3, -w * 0.62, L * 0.8, -w * 0.6, L, 0);
  g.bezierCurveTo(L * 0.86, w * 0.56, L * 0.3, w * 0.52, 0, w * 0.28);
  g.closePath();
  g.save();
  g.fillStyle = c;
  g.fill();
  g.clip();
  g.strokeStyle = bar;
  for (let k = 0; k < n; k++) {
    const x = L * (0.32 + (0.5 * k) / Math.max(1, n - 1));
    g.lineWidth = L * 0.036;
    g.beginPath();
    g.moveTo(x - w * 0.22, -w);
    g.quadraticCurveTo(x + w * 0.2, 0, x - w * 0.22, w);
    g.stroke();
  }
  // pale tip
  g.strokeStyle = tip;
  g.lineWidth = w * 0.3;
  g.beginPath();
  g.moveTo(L * 0.86, -w);
  g.quadraticCurveTo(L * 1.03, 0, L * 0.86, w);
  g.stroke();
  g.strokeStyle = bar;
  g.lineWidth = 0.011;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(L * 0.94, 0);
  g.stroke();
  g.restore();
  g.strokeStyle = 'rgba(40,20,14,.5)';
  g.lineWidth = 0.01;
  g.stroke();
}
function wing(p) {
  const { base, a, b } = p.L,
    bar = b,
    warm = mixHex(base, '#7c3c1f', 0.45);
  // feathers from an edge curve [z, a, angle, length, width], laid tip first so that the front ones lie on top
  const lay = (g, rows) => {
    for (const [list, c, n] of rows)
      for (const [z, u, ang, L, w] of list) {
        g.save();
        g.translate(z, u);
        g.rotate(ang);
        feather(g, L, w, c, bar, a, n);
        g.restore();
      }
  };
  if (!p.open) {
    const { sh, sill } = p.at,
      z = p.at.fa[0],
      R = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1), i));
    p.strip('shell', (g) => {
      lay(g, [
        [R(8, (t) => [lerp(-0.5, -0.15, t), lerp(sill - 0.02, sh - 0.42, t), Math.PI + lerp(0.02, 0.2, t), lerp(1.75, 2.0, t), 0.25]), base, 6],
        [R(8, (t) => [lerp(0.35, 0.5, t), lerp(sill - 0.02, sh - 0.3, t), Math.PI + lerp(0.02, 0.16, t), lerp(1.15, 1.25, t), 0.22]), warm, 4],
        [R(9, (t) => [lerp(0.86, 0.98, t), lerp(sill, sh - 0.2, t), Math.PI + lerp(-0.02, 0.14, t), lerp(0.74, 0.84, t), 0.18]), base, 3],
        [R(10, (t) => [lerp(z + 0.32, z + 0.4, t), lerp(sill, sh - 0.24, t), Math.PI + 0.06, 0.56, 0.15]), warm, 2],
      ]);
      box(g, p.at.fa[1] - 0.06, 0, 2, 2, b); // dark face
      const q = R(11, (t) => [p.at.fa[1] + 0.02, lerp(0.02, sill, t), Math.PI, 0.4, 0.17]);
      lay(g, [[q, a, 1]]);
      box(g, p.at.fa[1] + 0.02, 0, 2, 2, b);
    });
    // bonnet feathers run back from the dark nose
    p.plan('roof', (g) => {
      const fan = (z, n, L, w, c, k) => [R(n, (t) => [z, lerp(-0.62, 0.62, t), Math.PI + lerp(-0.12, 0.12, t), L, w]), c, k];
      lay(g, [fan(-0.36, 7, 0.62, 0.21, base, 3), fan(-0.02, 7, 0.52, 0.2, warm, 2)]);
    });
    // tail feathers, spread as you see them from behind
    p.plan('shell', (g) => {
      box(g, p.z0 - 0.1, -0.62, 0.78, 1.24, warm);
      lay(g, [[[-1, 1, -0.66, 0.66, -0.33, 0.33, 0].map((t) => [p.z0 + 0.74, t * 0.3, Math.PI - t * 0.42, 0.78, 0.25]), base, 3]]);
    });
    p.panel('tail', (g, w, h) => {
      box(g, -w, -h, 2 * w, 2 * h, b);
      for (const [y, n, c, L] of [[-h * 0.28, 9, warm, 0.36], [-h * 0.62, 8, base, 0.32]]) // prettier-ignore
        for (let i = 0; i < n; i++) {
          const x = lerp(-w * 0.5, w * 0.5, i / (n - 1));
          g.save();
          g.translate(x, y);
          g.rotate(Math.PI / 2 - (x / w) * 0.5);
          feather(g, L, w / n + 0.03, c, bar, a, 2);
          g.restore();
        }
    });
    p.number({ h: 0.25, fill: a, plate: (g, h) => disc(g, 0, 0, h * 0.88, b) });
    p.words([['Kite Aero', p.at.fa[1] + 0.16, 0.38, 0.036, a]]);
  } else {
    const R = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1), i));
    p.strip('body', (g) => {
      lay(g, [
        [R(6, (t) => [-1.05, lerp(0.9, 0.0, t), Math.PI, 1.0, 0.21]), base, 4],
        [R(6, (t) => [-0.62, lerp(0.9, 0.0, t), Math.PI, 0.7, 0.2]), warm, 3],
        [R(6, (t) => [0.1, lerp(0.8, 0.0, t), Math.PI, 0.85, 0.17]), base, 3],
        [R(6, (t) => [0.6, lerp(0.7, 0.0, t), Math.PI, 0.7, 0.15]), warm, 3],
        [R(6, (t) => [1.1, lerp(0.6, 0.0, t), Math.PI, 0.62, 0.13]), base, 3],
      ]);
      box(g, 1.08, 0, 2, 2, b);
    });
    p.strip('pod', (g) =>
      lay(g, [
        [R(6, (t) => [-0.62, lerp(0.98, 0.02, t), Math.PI, 1.05, 0.22]), base, 5],
        [R(6, (t) => [-0.12, lerp(0.98, 0.02, t), Math.PI, 0.72, 0.21]), warm, 3],
        [R(7, (t) => [0.45, lerp(0.98, 0.02, t), Math.PI, 0.7, 0.18]), base, 3],
      ]),
    );
    p.number({ at: [-0.72, 0.6], h: 0.13, fill: a, plate: (g, h) => disc(g, 0, 0, h * 0.95, b) });
  }
  p.panel('wingBack', (g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, a);
    const n = p.open ? 9 : 15;
    for (let i = 0; i < n; i++) {
      const x = lerp(-w / 2, w / 2, (i + 0.5) / n);
      box(g, x - (w / n) * 0.3, -h, (w / n) * 0.6, 2 * h, i % 2 ? base : b);
    }
    box(g, -w, -h / 2, 2 * w, h * 0.2, b);
  });
  p.panels(PLATES, (g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, base);
    for (let k = 0; k < 4; k++) box(g, -w / 2 + (k + 0.4) * (w / 4), -h, w * 0.08, 2 * h, b);
  });
  trim(p, { mirrors: a, flaps: base, noses: b, wingTop: b });
}

// 13. Launch: planked and varnished like a small wooden boat
function launch(p) {
  const { base, a, b } = p.L,
    seam = '#2a120a',
    brass = '#c9a45a';
  const wood = (k) => mixHex(base, k % 3 === 0 ? '#93502a' : k % 3 === 1 ? '#5a2814' : '#a4602f', 0.25 + ((k * 0.37) % 0.4));
  // planks that taper towards both ends; width(z) scales the plank breadth, butt joints wander
  const planks = (g, z0, z1, u1, n, taper, seed) => {
    const r = dice(seed),
      m = 40,
      at = (k, z) => ((k / n) * u1) * (1 - taper * Math.pow(Math.abs((z - (z0 + z1) / 2) / ((z1 - z0) / 2)), 2.2));
    for (let k = 0; k < n + 6; k++) {
      const P = [];
      for (let i = 0; i <= m; i++) P.push([lerp(z0, z1, i / m), at(k, lerp(z0, z1, i / m))]);
      for (let i = m; i >= 0; i--) P.push([lerp(z0, z1, i / m), at(k + 1, lerp(z0, z1, i / m)) + 0.004]);
      p.poly(g, P, wood(k + seed));
      // grain
      g.lineWidth = 0.004;
      for (let q = 0; q < 6; q++) {
        const o = r();
        g.strokeStyle = r() < 0.5 ? 'rgba(40,14,4,.28)' : 'rgba(255,190,120,.16)';
        g.beginPath();
        for (let i = 0; i <= m; i++) {
          const z = lerp(z0, z1, i / m),
            y = lerp(at(k, z), at(k + 1, z), clamp(o + 0.05 * Math.sin(z * 3 + q * 2 + k), 0.04, 0.96));
          i ? g.lineTo(z, y) : g.moveTo(z, y);
        }
        g.stroke();
      }
    }
    for (let k = 0; k < n + 6; k++) {
      g.beginPath();
      for (let i = 0; i <= m; i++) {
        const z = lerp(z0, z1, i / m);
        i ? g.lineTo(z, at(k, z)) : g.moveTo(z, at(k, z));
      }
      g.strokeStyle = seam;
      g.lineWidth = 0.013;
      g.stroke();
      // butt joint with four pins
      const z = lerp(z0 + 0.3, z1 - 0.3, (k * 0.618 + seed * 0.21) % 1),
        y0 = at(k, z),
        y1 = at(k + 1, z);
      box(g, z - 0.005, y0, 0.01, y1 - y0, seam);
      for (const s of [-1, 1]) for (const t of [0.28, 0.72]) disc(g, z + s * 0.035, lerp(y0, y1, t), 0.0085, brass);
    }
  };
  if (!p.open) {
    p.strip('shell', (g) => planks(g, p.z0 - 0.02, p.z1 + 0.02, p.at.sill, 13, 0.16, 3));
    p.strip('roof', (g) => planks(g, p.F.roof.z0, p.F.roof.z1, 0.95, 8, 0.05, 5));
    // cream boot-top over a green bottom, dead level
    const y = p.id === 'gt' ? 0.3 : 0.32;
    p.strip('shell', (g) => {
      p.below(g, p.level(y + 0.05), a);
      p.below(g, p.level(y), b);
      // cream covering board along the shoulder
    });
    // the king plank
    p.strip('shell', (g) => {
      box(g, -3, 0, 6, 0.055, a);
      box(g, -3, 0.055, 6, 0.012, seam);
    });
    p.strip('roof', (g) => {
      box(g, -3, 0, 6, 0.055, a);
      box(g, -3, 0.055, 6, 0.012, seam);
    });
    p.panel('tail', (g, w, h) => {
      g.save();
      g.translate(-w / 2 - 0.02, -h / 2);
      planks(g, 0, w + 0.04, h, 4, 0, 8);
      g.restore();
      const Y = tailY(p) - y;
      box(g, -w, Y - 0.05, 2 * w, 1, a);
      box(g, -w, Y, 2 * w, 1, b);
      g.save();
      g.translate(0, -h * 0.13);
      p.raw(g, p.lap.spec.name, h * 0.27, seam, { w: 750, wide: 1.25, line: seam, lw: 0.026 });
      p.raw(g, p.lap.spec.name, h * 0.27, '#e0bf73', { w: 750, wide: 1.25 });
      g.translate(0, h * 0.27);
      p.raw(g, 'Marrow Bay', h * 0.12, '#e0bf73', { w: 650, wide: 1.3 });
      g.restore();
    });
    p.number({ h: 0.23, fill: seam, plate: (g, h) => (disc(g, 0, 0, h * 0.98, seam, h * 0.84), disc(g, 0, 0, h * 0.93, a, h * 0.79)) });
    p.words([['Pell & Rowe', -0.62, 0.62, 0.05, '#e0bf73']]);
  } else {
    p.strip('body', (g) => {
      planks(g, p.z0, p.z1 + 0.02, 0.8, 9, 0.35, 3);
      box(g, -3, 0, 6, 0.03, a);
    });
    p.strip('pod', (g, s) => {
      planks(g, -1.6, 0.45, 1, 9, 0.12, 5);
      p.below(g, p.level(0.2, 'pod'), a);
      p.below(g, p.level(0.16, 'pod'), b);
      p.side(g, s, 'Pell & Rowe', -0.2, 0.4, 0.07, '#e0bf73', { w: 750, wide: 1.1 });
    });
    p.number({ at: [-0.72, 0.6], h: 0.14, fill: seam, plate: (g, h) => disc(g, 0, 0, h * 1.02, a, h * 0.86) });
  }
  p.wing((g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, a);
    box(g, -w, h * 0.18, 2 * w, h, b);
    g.save();
    g.translate(0, -h * 0.17);
    p.raw(g, p.open ? 'Marrow Bay' : 'Pell & Rowe', h * 0.34, b, { w: 750, wide: 1.4 });
    g.restore();
  });
  trim(p, { plates: b, mirrors: '#c9a45a', flaps: a, noses: b });
}

// 14. Engraver: rosettes and wave borders, as on a trophy or a banknote, in bare metal
function engraver(p) {
  const { base, a, b } = p.L;
  const rosette = (g, x, y, R, c, o = {}) => {
    const { n = 14, k = 0.22, lw = 0.0085, m = 5, r0 = 0.45 } = o;
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.beginPath();
    for (let j = 0; j < m; j++)
      for (let i = 0; i <= 420; i++) {
        const t = (i / 420) * TAU,
          r = R * lerp(r0, 1, (Math.sin(t * n + (j * TAU) / m) * k + 0.5 + k) / (1 + 2 * k)),
          X = x + r * Math.cos(t + j * 0.02),
          Y = y + r * Math.sin(t + j * 0.02);
        i ? g.lineTo(X, Y) : g.moveTo(X, Y);
      }
    g.stroke();
  };
  // interlaced waves between two rules
  const border = (g, x0, x1, y, h, c, per = 0.16) => {
    g.strokeStyle = c;
    g.lineWidth = 0.0085;
    g.beginPath();
    for (let j = 0; j < 4; j++)
      for (let x = x0; x <= x1; x += 0.01) {
        const Y = y + Math.sin((x / per) * TAU + (j * TAU) / 4) * h * 0.42;
        x === x0 ? g.moveTo(x, Y) : g.lineTo(x, Y);
      }
    g.stroke();
    box(g, x0, y - h * 0.58, x1 - x0, 0.013, c);
    box(g, x0, y + h * 0.58 - 0.013, x1 - x0, 0.013, c);
  };
  if (!p.open) {
    const [z, y] = p.at.num,
      c = p.a(z, y),
      { sh, sill } = p.at;
    p.strip('shell', (g, s) => {
      // champagne field sweeping up to the tail
      p.poly(g, smoothLine([[3, sill - 0.3], [1.2, sill - 0.36], [0.2, sh + 0.12], [-0.9, sh - 0.16], [-3, sh - 0.3]], 14).concat([[-3, 3], [3, 3]]), a); // prettier-ignore
      p.poly(g, smoothLine([[3, sill - 0.3], [1.2, sill - 0.36], [0.2, sh + 0.12], [-0.9, sh - 0.16], [-3, sh - 0.3]], 14), null, b, 0.014); // prettier-ignore
      border(g, -3, 3, sill - 0.12, 0.13, b);
      border(g, -3, 3, 0.0, 0.2, b, 0.2);
      rosette(g, p.at.axR + 0.05, sh + 0.02, 0.62, b, { n: 22, r0: 0.6, m: 6 });
      rosette(g, p.at.axF + 0.05, sh + 0.02, 0.56, b, { n: 20, r0: 0.62, m: 5 });
      disc(g, z, c, 0.3, base);
      rosette(g, z, c, 0.33, b, { n: 18, r0: 0.62, m: 6, lw: 0.0075 });
      p.side(g, s, p.num, z, c, 0.2, b, { wide: 1.05 });
    });
    p.plan('roof', (g) => {
      disc(g, -0.43, 0, 0.44, a);
      rosette(g, -0.43, 0, 0.45, b, { n: 24, r0: 0.5, m: 8 });
      p.over(g, p.num, -0.43, 0, 0.26, b);
    });
    p.plan('shell', (g) => {
      disc(g, p.z0 + 0.28, 0, 0.46, a, 0.6);
      g.save();
      g.translate(p.z0 + 0.28, 0);
      g.scale(0.72, 1.12);
      rosette(g, 0, 0, 0.5, b, { n: 20, r0: 0.3, m: 8, lw: 0.01 });
      g.restore();
      disc(g, 1.32, 0, 0.4, a);
      rosette(g, 1.32, 0, 0.42, b, { n: 20, r0: 0.4, m: 7 });
    });
    p.panel('tail', (g, w, h) => {
      box(g, -w, -h, 2 * w, 2 * h, a);
      border(g, -w / 2, w / 2, -h * 0.34, h * 0.2, b, 0.12);
      border(g, -w / 2, w / 2, h * 0.36, h * 0.2, b, 0.12);
      g.save();
      g.translate(0, h * 0.01);
      p.raw(g, p.lap.spec.name, h * 0.25, b, { w: 700, wide: 1.3 });
      g.restore();
    });
  } else {
    p.strip('body', (g) => {
      border(g, -3, 3, 0, 0.13, b, 0.14);
      for (const [z, u, r] of [[-1.3, 0.42, 0.4], [0.62, 0.4, 0.3], [1.35, 0.3, 0.24]]) rosette(g, z, u, r, b, { n: 18, r0: 0.4, m: 5 }); // prettier-ignore
    });
    p.strip('pod', (g) => {
      box(g, -3, 0.3, 6, 2, a);
      border(g, -3, 3, 0.86, 0.12, b, 0.13);
      rosette(g, -0.35, 0.44, 0.38, b, { n: 20, r0: 0.35, m: 7 });
      border(g, -3, 3, 0.1, 0.1, b, 0.13);
    });
    p.number({ at: [-0.72, 0.62], h: 0.13, fill: b, plate: (g, h) => disc(g, 0, 0, h * 0.95, a) });
  }
  p.wing((g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, a);
    border(g, -w / 2, w / 2, 0, h * 0.62, b, 0.1);
  });
  p.panels(PLATES, (g, w, h) => {
    box(g, -w, -h, 2 * w, 2 * h, base);
    rosette(g, 0, 0, h * 0.56, b, { n: 12, r0: 0.3, m: 4 });
  });
  trim(p, { mirrors: a, flaps: a, noses: base });
}

export const DRAW = { sash, waterline, signals, figure, lap, workshop, contour, rope, drawing, downpour, lights, cadence, wing, launch, engraver };
