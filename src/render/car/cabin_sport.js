// Cockpits of the Aurel single seater and the road-going Tarn.
// All steering assemblies use the wheel frame (right, up, towards the seat).

import { KIND } from './trim.js';
import { rbox, pipe, turned, plate, rrect, stitches, surface, frame, text, cut } from './cabin_kit.js';
import { greenhouse, door } from './cabin.js';
import { formulaShape } from './body.js';
import { key, rotary, seat } from './cabin_gt.js';

const BLACK = ['#171c20', 0.6],
  RUBBER = ['#2a2e32', 0.8, 0, KIND.rubber],
  TRIM = ['#30373d', 0.7, 0, KIND.grain],
  LEATHER = ['#272b31', 0.56, 0, KIND.grain],
  TWILL = ['#383e43', 0.36, 0.2, KIND.carbon],
  METAL = ['#aab1b4', 0.32, 0.86, KIND.brushed],
  ACCENT = ['@a', 0.62],
  YELLOW = ['#ffbd24', 0.58],
  RED = ['#d6382f', 0.47],
  STEEL = ['#555c61', 0.35, 0.65, KIND.brushed];
const pin = (Q, x, y, z, r = 0.003) =>
  Q.add(
    turned(
      [
        [r, 0],
        [r, 0.0015],
        [r * 0.7, 0.002],
        [0, 0.002],
      ],
      10,
    ),
    METAL,
    x,
    y,
    z,
  );

// The release collar stays on the car with a physical wheel in place.
export function hub(F, hi) {
  F.add(
    turned(
      [
        [0.041, -0.14],
        [0.038, -0.063],
        [0.03, -0.045],
        [0, -0.045],
      ],
      24,
    ),
    LEATHER,
  );
  F.add(
    turned(
      [
        [0.027, -0.046],
        [0.027, -0.028],
        [0.024, -0.024],
        [0, -0.024],
      ],
      32,
    ),
    STEEL,
  );
  F.add(
    turned(
      [
        [0.029, -0.042],
        [0.029, -0.035],
        [0.028, -0.034],
        [0.026, -0.034],
      ],
      32,
    ),
    YELLOW,
  );
  if (!hi) return;
  F.add(
    turned(
      [
        [0.013, -0.025],
        [0.013, -0.016],
        [0.011, -0.014],
        [0, -0.014],
      ],
      24,
    ),
    BLACK,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    pin(F, 0.019 * Math.cos(a), 0.019 * Math.sin(a), -0.024);
    pin(F, 0.008 * Math.cos(a), 0.008 * Math.sin(a), -0.014, 0.0015);
  }
}

// A padded edge following the opening of the survival cell. The liner continues down past the elbows.
export function singleSeat(Q, hi) {
  const { Yc, B } = formulaShape();
  for (const s of [-1, 1]) {
    const rail = [],
      wall = [];
    const n = cut(30, 10);
    for (let i = 0; i <= n; i++) {
      const a = (Math.PI * i) / n,
        z = -0.065 + 0.405 * Math.cos(a),
        x = s * 0.226 * Math.sin(a) * (z > 0.1 ? 0.88 : 1),
        y = Yc(z) + B(z) * 0.93;
      rail.push([x, y + 0.001, z]);
      wall.push([
        [x, y, z],
        [x * 0.92, y - 0.052, z],
        [x * 0.91, 0.32, z],
      ]);
    }
    Q.add(surface(wall, { to: [0, 0.66, 0] }), TWILL);
    Q.add(pipe(rail, 0.021, 40, 12), RUBBER);
    if (hi) {
      Q.add(
        pipe(
          rail.slice(1, 16).map(([x, y, z]) => [x * 0.96, y + 0.02, z]),
          0.0015,
          24,
          6,
        ),
        ACCENT,
      );
      Q.add(
        pipe(
          [
            [s * 0.065, 0.6, 0.317],
            [s * 0.132, 0.579, 0.21],
            [s * 0.172, 0.58, 0.128],
            [s * 0.182, 0.566, 0.045],
          ],
          0.006,
          16,
        ),
        BLACK,
      );
      Q.add(rbox(0.024, 0.042, 0.012), STEEL, s * 0.156, 0.585, 0.151, 0, s * 0.76);
    }
  }
  Q.in(frame([0, 0.585, 0.329], 0, 0.18), () => {
    Q.add(rbox(0.273, 0.1, 0.044, 0.016), TWILL);
    for (const s of [-1, 1]) pin(Q, s * 0.093, 0.018, 0.022, 0.007);
  });
  if (hi)
    Q.in(frame([0.155, 0.611, 0.144], 0.9, 0.42), () => {
      Q.add(rbox(0.074, 0.038, 0.036), TWILL);
      rotary(Q, 0, 0, 0.018, 0.008, 'BAL', 9, 0.61, { look: RED });
      pin(Q, 0.026, 0, 0.018);
      pin(Q, -0.026, 0, 0.018);
    });
}
export const F_GRIP = [
  [0.076, -0.061],
  [0.111, -0.056],
  [0.124, -0.032],
  [0.125, 0.006],
  [0.121, 0.039],
  [0.113, 0.054],
  [0.093, 0.057],
];
export function butterfly(W, hi, paddle) {
  const edge = [
    [0, 0.062],
    [0.052, 0.062],
    [0.071, 0.05],
    [0.095, 0.055],
    [0.104, 0.049],
    [0.099, 0.014],
    [0.087, 0.004],
    [0.097, -0.03],
    [0.092, -0.055],
    [0.055, -0.069],
    [0, -0.069],
  ];
  W.add(
    plate(
      [
        ...edge,
        ...edge
          .slice(1, -1)
          .reverse()
          .map(([x, y]) => [-x, y]),
      ],
      0.026,
      0.003,
    ),
    TWILL,
  );
  W.add(rbox(0.131, 0.06, 0.009, 0.004), BLACK, 0, 0.013, 0.015);
  W.add(rbox(0.12, 0.013, 0.007), BLACK, 0, 0.051, 0.015);
  for (let i = 0; i < 14; i++)
    W.add(
      rbox(0.0065, 0.0065, 0.002, 0.001),
      [i < 6 ? '#24ff68' : i < 11 ? '#ff2918' : '#407bff', 0.42, 0, 0, -1 - i],
      (i - 6.5) * 0.008,
      0.051,
      0.019,
    );
  for (const s of [-1, 1]) {
    W.add(
      pipe(
        F_GRIP.map(([x, y]) => [s * x, y, 0]),
        (t) => 0.016 + 0.0012 * Math.cos(t * 19),
        40,
        16,
      ),
      RUBBER,
    );
    W.add(rbox(0.047, 0.032, 0.023, 0.007), TWILL, s * 0.09, -0.048, 0);
    if (!hi) continue;
    const P = paddle(s);
    P.add(rbox(0.045, 0.063, 0.005, 0.002), TWILL, s * 0.089, 0.022, 0, 0, -s * 0.15);
    P.add(rbox(0.051, 0.021, 0.005, 0.002), STEEL, s * 0.078, -0.031, -0.004);
    for (const y of [0.038, 0.003]) pin(P, s * 0.092, y, 0.004);
    key(W, s * 0.081, 0.036, 0.013, 0.0065, s < 0 ? '#fc3830' : '#16be7a', s < 0 ? 'PIT' : 'RADIO', { under: true });
    key(W, s * 0.076, 0.006, 0.013, 0.0055, s < 0 ? '#ffd239' : '#348bfe', s < 0 ? 'N' : 'DRINK', { under: true });
    rotary(W, s * 0.069, -0.036, 0.013, 0.01, s < 0 ? 'DIFF' : 'MAP', 10, s < 0 ? 0.67 : 0.35, { look: s < 0 ? RED : STEEL });
    pin(W, s * 0.059, 0.055, 0.013);
    pin(W, s * 0.087, -0.052, 0.013);
  }
  if (hi) {
    rotary(W, 0, -0.041, 0.013, 0.012, 'MODE', 12, 0.54, {
      look: ['#235cb1', 0.46],
    });
    key(W, -0.039, -0.036, 0.013, 0.006, '#e6e8e6', '−', { under: true });
    key(W, 0.039, -0.036, 0.013, 0.006, '#e6e8e6', '+', { under: true });
  }
}

function vent(Q, x, y, z, hi) {
  Q.add(
    turned(
      [
        [0.043, -0.024],
        [0.043, 0.006],
        [0.04, 0.01],
        [0, 0.01],
      ],
      30,
    ),
    BLACK,
    x,
    y,
    z,
  );
  Q.add(
    turned(
      [
        [0.042, 0.008],
        [0.042, 0.012],
        [0.04, 0.014],
        [0.037, 0.014],
        [0.037, 0.008],
      ],
      36,
    ),
    METAL,
    x,
    y,
    z,
  );
  if (hi)
    for (let i = -2; i <= 2; i++)
      Q.add(rbox(2 * Math.sqrt(0.036 ** 2 - (i * 0.012) ** 2), 0.003, 0.009, 0.001), TRIM, x, y + i * 0.012, z + 0.012, -0.28);
}
export function roadCabin(Q, cab, eye, hi, cluster, lever) {
  const [x, y, z] = cluster;
  for (const [g, name] of greenhouse(cab, { header: 0.038 })) Q.add(g, name === 'band' ? BLACK : TRIM);
  for (const g of door(cab, -1, 0.42, (_, b) => [
    [0, b],
    [0.04, b],
    [0.067, b - 0.025],
    [0.063, b - 0.16],
    [0.1, b - 0.2],
    [0.067, 0.31],
  ]))
    Q.add(g, LEATHER);
  Q.add(rbox(1.41, 0.045, 1.98), BLACK, 0, 0.22, -0.4);
  for (const s of [-1, 1]) {
    if (hi) {
      seat(Q, s * x, eye[2], true, 1.045);
      Q.add(rbox(0.033, 0.125, 0.51, 0.015), ['#485055', 0.91, 0, KIND.cloth], s * 0.649, 0.743, -0.16);
      Q.add(
        pipe(
          [
            [s * 0.625, 0.764, -0.16],
            [s * 0.6, 0.725, -0.072],
            [s * 0.635, 0.69, -0.049],
          ],
          0.011,
          14,
        ),
        ACCENT,
      );
      Q.add(
        pipe(
          [
            [s * 0.624, 0.311, -0.87],
            [s * 0.55, 1.08, -0.84],
            [s * 0.46, 1.12, -0.83],
            [0, 1.135, -0.83],
          ],
          0.021,
          16,
        ),
        STEEL,
      );
    } else {
      Q.add(rbox(0.44, 0.79, 0.125), TRIM, s * x, 0.706, -0.65, -0.22);
    }
  }
  // Continuous rolled dash, fascia and piping share the same curve across the car.
  const shelf = [],
    line = [],
    n = cut(36, 10);
  for (let i = 0; i <= n; i++) {
    const a = 0.7 * ((2 * i) / n - 1),
      b = y - 0.053 - 0.019 * a * a,
      t = z + 0.024 - 0.11 * a * a;
    shelf.push([
      [a, b - 0.014, 0.638],
      [a, b + 0.009, t + 0.13],
      [a, b + 0.007, t + 0.043],
      [a, b, t + 0.008],
      [a, b - 0.016, t - 0.007],
      [a, b - 0.055, t],
      [a, b - 0.22, t + 0.034],
      [a, b - 0.29, t + 0.15],
    ]);
    line.push([a, b + 0.0055, t + 0.022]);
  }
  Q.add(surface(shelf), TRIM);
  if (hi) Q.add(stitches(line, { pitch: 0.008, len: 0.005 }), ACCENT);
  Q.add(
    pipe(
      line.map(([a, b, t]) => [a, b - 0.072, t + 0.001]),
      0.005,
      36,
    ),
    METAL,
  );
  // Low eyebrow over the instrument binnacle.
  Q.in(frame(cluster, 0, 0.11), () => {
    Q.add(rbox(0.381, 0.128, 0.073, 0.015), LEATHER, 0, 0, -0.037);
    Q.add(rbox(0.368, 0.118, 0.007, 0.003), BLACK, 0, 0, -0.002);
    const lip = [
      [-0.193, -0.039, 0.009],
      [-0.19, 0.047, 0.01],
      [-0.157, 0.061, 0.011],
      [0, 0.065, 0.011],
      [0.157, 0.061, 0.011],
      [0.19, 0.047, 0.01],
      [0.193, -0.039, 0.009],
    ];
    Q.add(pipe(lip, 0.0075, 42, 10), LEATHER);
    if (hi)
      Q.add(
        stitches(
          lip.map(([x, y, z]) => [x, y, z + 0.007]),
          { up: [0, 0, 1] },
        ),
        ACCENT,
      );
  });
  for (const s of [-1, 1])
    Q.in(frame([s * 0.604, y - 0.13, z - 0.015], 0, 0.14), () => {
      vent(Q, 0, 0, 0, hi);
    });
  Q.in(frame([-0.005, y - 0.161, z - 0.037], -0.12, 0.22), () => {
    Q.add(rbox(0.246, 0.261, 0.066, 0.012), BLACK);
    for (const s of [-1, 1]) vent(Q, s * 0.061, 0.073, 0.033, hi);
    if (hi) {
      for (const s of [-1, 0, 1]) rotary(Q, s * 0.069, -0.015, 0.033, 0.017, ['FAN', 'TEMP', 'VENT'][s + 1], 7, 0.51);
      Q.add(rbox(0.204, 0.035, 0.013), TRIM, 0, -0.083, 0.034);
      Q.label(text('T A R N     /     3 2   C S'), 0.153, 0.02, 0, -0.083, 0.041, { glow: 0.5 });
    }
  });
  if (hi)
    Q.in(frame([-0.341, y - 0.148, z + 0.009], 0, 0.17), () => {
      Q.add(rbox(0.365, 0.145, 0.022, 0.01), LEATHER);
      Q.add(rbox(0.102, 0.017, 0.014), STEEL, 0, 0.035, 0.015);
      Q.label(text('Clubsport', { c: '#c9c7c0' }), 0.144, 0.032, 0, -0.015, 0.012);
    });
  Q.add(rbox(0.26, 0.327, 0.81, 0.03), LEATHER, 0, 0.43, -0.081);
  Q.add(
    turned(
      [
        [0.076, 0],
        [0.069, 0.016],
        [0.052, 0.016],
        [0, 0.016],
      ],
      32,
    ),
    STEEL,
    ...lever,
    -Math.PI / 2,
  );
}
export function roadWheel(W, hi) {
  const arc = (r, z, a = 0, b = Math.PI * 2, n = 44) =>
    Array.from({ length: n + 1 }, (_, i) => [r * Math.sin(a + ((b - a) * i) / n), r * Math.cos(a + ((b - a) * i) / n), z]);
  W.add(pipe(arc(0.158, 0).slice(0, -1), 0.0165, 84, 16, true), LEATHER);
  W.add(pipe(arc(0.158, 0, -0.065, 0.065, 6), 0.0173, 8, 16), YELLOW);
  if (hi) W.add(stitches(arc(0.146, 0.011), { up: [0, 0, 1] }), ACCENT);
  for (const a of [0, Math.PI, -Math.PI / 2]) {
    W.add(
      plate(
        [
          [0, 0.031],
          [0.15, 0.017],
          [0.15, -0.017],
          [0, -0.031],
        ],
        0.008,
        0.001,
        hi ? [rrect(0.065, 0.015, 0.007, 4, 0.093, 0)] : [],
      ),
      STEEL,
      0,
      0,
      0,
      0,
      0,
      a,
    );
  }
  W.add(
    turned(
      [
        [0.047, -0.025],
        [0.047, 0.009],
        [0.042, 0.013],
        [0, 0.013],
      ],
      32,
    ),
    BLACK,
  );
  W.add(
    turned(
      [
        [0.029, 0.012],
        [0.029, 0.018],
        [0.025, 0.021],
        [0, 0.021],
      ],
      32,
    ),
    LEATHER,
  );
  if (hi) for (let i = 0; i < 6; i++) pin(W, 0.036 * Math.cos((i * Math.PI) / 3), 0.036 * Math.sin((i * Math.PI) / 3), 0.013);
  W.label(text('TARN', { c: '#edeae0' }), 0.037, 0.012, 0, 0, 0.0214);
}
export function stick(K, hi) {
  K.add(
    turned(
      [
        [0.056, 0.012],
        [0.045, 0.048],
        [0.034, 0.054],
        [0.037, 0.069],
        [0.023, 0.091],
        [0.01, 0.095],
      ],
      24,
    ),
    LEATHER,
    0,
    0,
    0,
    -Math.PI / 2,
  );
  K.add(
    turned(
      [
        [0.009, 0.082],
        [0.009, 0.166],
        [0.016, 0.171],
        [0.023, 0.19],
        [0.021, 0.205],
        [0.016, 0.211],
        [0, 0.211],
      ],
      24,
    ),
    METAL,
    0,
    0,
    0,
    -Math.PI / 2,
  );
  if (hi) K.label(text('1  3  5\n2  4  6', { size: 0.9, bg: '#191c1e' }), 0.024, 0.018, 0, 0.2113, 0, { rx: -Math.PI / 2 });
}
