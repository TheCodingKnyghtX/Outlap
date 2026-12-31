// Tarn road coupé. Rounded lamps at both ends and a small lip on the boot.
import { rounded, roundRect } from './cut.js';
import { box } from '../shared.js';
import { block, dress, loft, pipe, turned } from './kit.js';

export function club({ out, add, M, B, open, low }) {
  const { z0: rear, z1: nose } = B.D,
    trim = (g, look, o) => add(dress(g, look), M.trim, { cast: false, ...o }),
    light = (g, m) => add(g, m, { cast: false, frail: true }),
    pocket = (end, outline, d) =>
      open(end, outline, {
        push: ([x, y, z]) => [x, y, z + d],
        wall: [M.trim, 'satin'],
        floor: [M.trim, 'deep'],
      }),
    lens = (points, r, m) => light(pipe([...points, points[0]], r, low ? 4 : 6, { seg: low ? 16 : 40 }), m),
    n = low ? 2 : 4;
  // Two recessed grilles. Keep a painted bridge between them.
  pocket(
    'nose',
    rounded(
      [
        [-0.425, 0.25],
        [0.425, 0.25],
        [0.366, 0.391],
        [-0.366, 0.391],
      ],
      0.04,
      n,
    ),
    -0.075,
  );
  pocket('nose', roundRect(-0.34, 0.424, 0.34, 0.466, 0.017, n), -0.044);
  for (let i = 0; i < 3; i++) trim(block(0.78 - i * 0.034, 0.012, 0.042).translate(0, 0.274 + 0.044 * i, nose - 0.038), 'satin');
  trim(block(0.096, 0.041, 0.015).translate(0, 0.445, nose - 0.002), 'steel');
  const rim = (inset) =>
    rounded(
      [
        [1.69 + inset, 0.553 + inset],
        [1.733 + inset, 0.735 - inset],
        [2.03 - inset, 0.614 - inset],
        [2.036 - inset, 0.383 + inset],
      ],
      0.063 - inset,
      n,
    );
  open(
    'flank',
    rim(0).map(([z, x]) => [z, B.spot(z, { x }).a]),
    {
      push: ([x, y, z]) => [x * 0.99, y - 0.066, z - 0.044],
      wall: [M.trim, 'gloss'],
      floor: [M.trim, 'deep'],
      cover: M.clear,
    },
  );
  for (const s of [1, -1]) {
    const outline = rim(0.023).map(([z, x]) => {
      const { p } = B.spot(z, { x });
      return [s * p[0], p[1] - 0.013, p[2] - 0.007];
    });
    lens(outline, 0.009, M.head);
    const { p } = B.spot(1.866, { x: 0.571 }),
      o = [s * p[0], p[1] - 0.061, p[2] - 0.034],
      axis = [s * 0.12, 0.42, 1];
    trim(
      turned(
        [
          [0.045, -0.014],
          [0.049, 0.037],
          [0.042, 0.042],
          [0.034, 0.034],
        ],
        o,
        axis,
        low ? 10 : 20,
      ),
      'chrome',
      { frail: true },
    );
    light(
      turned(
        [
          [0.038, 0.025],
          [0.03, 0.039],
          [0.001, 0.046],
        ],
        o,
        axis,
        low ? 10 : 20,
      ),
      M.head,
    );
    if (!low) {
      const side = (z, y) => {
        const { p } = B.spot(z, { y });
        return [s * p[0], p[1], p[2]];
      };
      trim(block(0.013, 0.026, 0.076, 0.4).translate(...side(0.796, 0.727)), 'amber');
      trim(block(0.018, 0.047, 0.164, 0.44).translate(...side(-0.522, 0.726)), 'gloss');
      trim(block(0.028, 0.021, 0.153, 0.35).translate(...side(-0.522, 0.737)), 'steel');
      const seal = B.cz
        .filter((z) => z >= -1.13 && z <= 0.37)
        .map((z) => {
          const [x, y] = B.cabin(z)[B.NG - 1];
          return [s * x, y, z];
        });
      trim(pipe(seal, 0.008, 5, { seg: seal.length }), 'rubber');
    }
    // Tail lights have a short reflector inside each luminous loop.
    const rect = (x0, y0, x1, y1, r) => roundRect(x0, y0, x1, y1, r, n).map(([x, y]) => [x * s, y]);
    pocket('tail', rect(0.287, 0.579, 0.681, 0.748, 0.06), 0.041);
    lens(
      rect(0.316, 0.604, 0.656, 0.724, 0.044).map(([x, y]) => [x, y, rear + 0.012]),
      0.013,
      M.tail,
    );
    trim(block(0.146, 0.019, 0.02).translate(s * 0.47, 0.658, rear + 0.017), 'steel');
    trim(block(0.076, 0.019, 0.02).translate(s * 0.582, 0.658, rear + 0.017), 'amber');
    trim(block(0.155, 0.026, 0.016).translate(s * 0.547, 0.42, rear), 'red');
  }
  out.lamps = {
    tail: [
      [0.49, 0.66, rear - 0.01],
      [-0.49, 0.66, rear - 0.01],
    ],
    rain: [0, 0.287, rear - 0.012],
  };
  // Recessed plate holder under the boot latch. Keep the top of the boot clear for the team mark.
  pocket('tail', roundRect(-0.26, 0.384, 0.26, 0.534, 0.034, n), 0.043);
  trim(block(0.438, 0.104, 0.012).translate(0, 0.453, rear + 0.019), 'white');
  // Stamped T-32, read from the rear (+x is on the left).
  const stamp = (x, y, w, h) => trim(box(w, h, 0.004).translate(-x, 0.453 + y, rear + 0.011), 'deep');
  stamp(-0.089, 0.03, 0.05, 0.009);
  stamp(-0.089, 0, 0.01, 0.063);
  stamp(-0.037, 0, 0.026, 0.009);
  for (const x of [0.018, 0.089]) {
    for (const y of [-0.03, 0, 0.03]) stamp(x, y, 0.044, 0.009);
    stamp(x + 0.018, 0.015, 0.009, 0.026);
    stamp(x + (x > 0.05 ? -0.018 : 0.018), -0.015, 0.009, 0.026);
  }
  if (!low)
    for (const x of [-0.192, 0.192])
      trim(
        turned(
          [
            [0.006, 0],
            [0.006, 0.009],
            [0.001, 0.01],
          ],
          [x, 0.46, rear + 0.015],
          [0, 0, -1],
          8,
        ),
        'cast',
      );
  const valance = [-0.71, -0.646, -0.58, -0.295, 0, 0.295, 0.58, 0.646, 0.71].map((x) => {
    const t = Math.abs(x) / 0.71,
      z = rear + 0.06 * t ** 4,
      y = 0.188 + 0.079 * t ** 3;
    return [
      [x, y, z + 0.059],
      [x, y + 0.043, z + 0.002],
      [x, 0.365, z + 0.006],
      [x, 0.37, z + 0.36],
      [x, 0.141, z + 0.36],
    ];
  });
  trim(loft(valance), 'satin', { anchor: null });
  light(block(0.114, 0.036, 0.016).translate(0, 0.289, rear), M.rainL);
  out.exhaust = [];
  for (const x of [0.387, 0.5]) {
    const o = [x, 0.27, rear + 0.103],
      d = [0, 0, -1],
      k = low ? 10 : 20;
    trim(
      turned(
        [
          [0.046, -0.025],
          [0.049, 0.137],
          [0.046, 0.144],
          [0.04, 0.144],
        ],
        o,
        d,
        k,
      ),
      'chrome',
    );
    trim(
      turned(
        [
          [0.04, 0.144],
          [0.039, 0.087],
          [0.001, 0.086],
        ],
        o,
        d,
        k,
      ),
      'deep',
    );
    out.exhaust.push([x, 0.27, rear - 0.051]);
  }
}
