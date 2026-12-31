// Interior of the GT racer: a workplace. Flocked shelf, carbon panels, a screen on a stalk, one switch panel turned to the driver.
import { THREE, clamp, mix, smooth } from '../shared.js';
import { mirrorX } from './geo.js';
import { KIND } from './trim.js';
import { rbox, pipe, turned, plate, circle, rrect, stitches, surface, frame, text, cut } from './cabin_kit.js';
import { greenhouse, onShell, door } from './cabin.js';

const K = KIND,
  FLOCK = ['#343a3f', 0.97, 0, K.suede],
  CARBON = ['#33383c', 0.34, 0.15, K.carbon],
  PLAST = ['#272c30', 0.62, 0, K.grain],
  DARK = ['#14171a', 0.7],
  SOFT = ['#1d2124', 0.85, 0, K.rubber],
  CAGE = ['#b3b8b5', 0.42, 0.1],
  STEEL = ['#9ba2a6', 0.32, 0.95, K.brushed],
  BOLT = ['#7d8488', 0.3, 0.9],
  RED = ['#c12a1d', 0.45],
  ACC = ['@a', 0.5],
  WEB = ['#a5281d', 0.85, 0, K.cloth];
const lamp = (i, c = '#ffffff') => [c, 0.35, 0, 0, -1 - i];
// lamp numbers, shared with dash.js: 0 to 13 shift lights, then warnings
export const L = { abs: 14, tc: 15, pit: 16, fuel: 17, temp: 18, eng: 19, lights: 20, rain: 21, wiper: 22, tyre: 23 };

const screw = (Q, x, y, z = 0, r = 0.0032) =>
  Q.add(
    turned(
      [
        [r, 0],
        [r, 0.0008],
        [r * 0.7, 0.0016],
        [r * 0.45, 0.0016],
        [r * 0.4, 0.0009],
        [0, 0.0009],
      ],
      10,
    ),
    BOLT,
    x,
    y,
    z,
  );
// round switch with a collar and a coloured cap
export function key(Q, x, y, z, r, c, name, o = {}) {
  Q.add(
    turned(
      [
        [r * 1.42, 0],
        [r * 1.42, 0.002],
        [r * 1.18, 0.0034],
        [r * 1.06, 0.0034],
        [r * 1.06, 0.001],
      ],
      20,
    ),
    o.ring || ['#5a6266', 0.35, 0.85],
    x,
    y,
    z,
  );
  Q.add(
    turned(
      [
        [r, 0],
        [r, 0.0045],
        [r * 0.86, 0.0058],
        [r * 0.5, 0.0062],
        [0, 0.0063],
      ],
      18,
    ),
    o.lamp !== undefined ? lamp(o.lamp, c) : [c, 0.5, 0, 0, o.glow ?? 0.35],
    x,
    y,
    z,
  );
  if (name) Q.label(text(name, { size: 0.86 }), r * 3.6, r * 0.82, x, y + (o.under ? -r * 2.05 : r * 2.0), z + 0.0004, { glow: 0.9 });
}
export function rotary(Q, x, y, z, r, name, n = 10, at = 0.3, o = {}) {
  const pr = [];
  // knurled knob: a turned body with flutes pressed in
  const g = turned(
      [
        [r * 1.12, 0],
        [r * 1.12, 0.002],
        [r, 0.0034],
        [r * 0.94, 0.0135],
        [r * 0.82, 0.0152],
        [0, 0.0154],
      ],
      36,
    ),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const zz = P.getZ(i);
    if (zz > 0.003 && zz < 0.0148) {
      const a = Math.atan2(P.getY(i), P.getX(i)),
        f = 1 - 0.07 * (0.5 + 0.5 * Math.cos(a * 12));
      P.setXY(i, P.getX(i) * f, P.getY(i) * f);
    }
  }
  g.computeVertexNormals();
  Q.add(g, o.look || ['#2a3034', 0.5], x, y, z);
  const a = mix(2.4, -2.4, at);
  Q.add(
    rbox(r * 0.2, r * 0.78, 0.0014, 0.0006),
    ['#f4f2ea', 0.5, 0, 0, 1],
    x - Math.sin(a) * -r * 0.42,
    y + Math.cos(a) * r * 0.42,
    z + 0.0157,
    0,
    0,
    a,
  );
  Q.label(
    (c, w, h) => {
      c.strokeStyle = c.fillStyle = '#e9e7de';
      c.lineWidth = h * 0.012;
      c.font = `700 ${h * 0.085}px Archivo, Arial`;
      for (let i = 0; i < n; i++) {
        const q = mix(-2.4, 2.4, i / (n - 1)) - Math.PI / 2;
        c.beginPath();
        c.moveTo(w / 2 + Math.cos(q) * h * 0.335, h / 2 + Math.sin(q) * h * 0.335);
        c.lineTo(w / 2 + Math.cos(q) * h * 0.375, h / 2 + Math.sin(q) * h * 0.375);
        c.stroke();
        c.fillText(i + (o.from || 0), w / 2 + Math.cos(q) * h * 0.44, h / 2 + Math.sin(q) * h * 0.44);
      }
    },
    r * 3.7,
    r * 3.7,
    x,
    y,
    z + 0.0004,
    { glow: 0.9, key: 'dial' + n + (o.from || 0), res: 2600 },
  );
  if (name) Q.label(text(name, { size: 0.84 }), r * 2.6, r * 0.62, x, y + r * 2.02, z + 0.0004, { glow: 0.9 });
  return pr;
}
export function toggle(Q, x, y, z, up = true, guard) {
  Q.add(
    turned(
      [
        [0.0075, 0],
        [0.0075, 0.003],
        [0.0062, 0.0036],
        [0.0045, 0.0036],
        [0.004, 0.006],
        [0, 0.006],
      ],
      12,
    ),
    ['#8b9296', 0.35, 0.9],
    x,
    y,
    z,
  );
  Q.in(new THREE.Matrix4().makeRotationX(up ? -0.45 : 0.45).setPosition(x, y, z + 0.004), () =>
    Q.add(
      turned(
        [
          [0.0022, 0],
          [0.003, 0.016],
          [0.0034, 0.019],
          [0.0025, 0.021],
          [0, 0.0214],
        ],
        10,
      ),
      ['#c9cfd2', 0.25, 0.95],
    ),
  );
  if (guard) {
    Q.add(plate(rrect(0.02, 0.034, 0.003), 0.0016, 0.0005), RED, x, y + 0.021, z + 0.016, -0.95);
    for (const s of [-1, 1]) Q.add(rbox(0.0014, 0.018, 0.016, 0.0006), RED, x + s * 0.0095, y + 0.006, z + 0.008);
  }
}

export function gtCabin({ Q, shape, eye, hi, number }) {
  const { bf, C } = shape,
    ex = eye[0];
  // ---- pillars, roof, cage -----------------------------------------------------------------
  for (const [g, name] of greenhouse(shape, { slim: 0.008, header: 0.036 }))
    Q.add(
      g,
      name === 'band'
        ? ['#181c1f', 0.6]
        : name === 'roof'
          ? ['#3b4246', 0.8, 0, K.grain]
          : name === 'pillar'
            ? ['#30363a', 0.75, 0, K.suede]
            : ['#30363a', 0.75, 0, K.suede],
    );
  const S = (z, k, o, s = 1) => {
      const p = onShell(shape, z, k, o);
      return [p[0] * s, p[1], p[2]];
    },
    tubeAt = (p, r, n = 10, look = CAGE) => Q.add(pipe(p, r, n, hi ? 12 : 6), look);
  for (const s of [1, -1]) {
    // the leg hides behind the pillar as seen from the seat
    tubeAt(
      [
        S(-0.06, 7.7, 0.034, s),
        S(0.12, 7.75, 0.03, s),
        S(0.32, 7.8, 0.028, s),
        S(0.5, 7.9, 0.028, s),
        [s * 0.585, 0.8, 0.6],
        [s * 0.6, 0.45, 0.62],
      ],
      0.0185,
      20,
    );
    if (!hi) continue;
    tubeAt([S(-0.06, 7.7, 0.034, s), S(-0.4, 7.5, 0.036, s), S(-0.82, 7.4, 0.036, s)], 0.0195, 10);
    tubeAt([S(-0.82, 7.4, 0.036, s), [s * 0.66, 0.75, -0.9], [s * 0.68, 0.3, -0.92]], 0.021, 8);
    tubeAt(
      [
        [s * 0.66, 0.62, -0.9],
        [s * 0.7, 0.6, -0.2],
        [s * 0.672, 0.63, 0.46],
        [s * 0.605, 0.62, 0.61],
      ],
      0.019,
      8,
    );
    if (hi)
      tubeAt(
        [
          [s * 0.66, 0.34, -0.9],
          [s * 0.7, 0.5, -0.2],
          [s * 0.675, 0.6, 0.44],
          [s * 0.605, 0.6, 0.61],
        ],
        0.019,
        8,
      );
    if (hi) {
      // corner gusset with lightening holes, and the weld beads where tubes meet
      const a = S(-0.05, 7.6, 0.036, s),
        g = plate(
          [
            [0, 0],
            [0.075, 0],
            [0.07, 0.007],
            [0.014, 0.046],
            [0, 0.052],
          ].map(([x, y]) => [x, y]),
          0.0025,
          0.0006,
          [circle(0.0085, 14, 0.021, 0.018), circle(0.0055, 12, 0.042, 0.0125)],
        );
      Q.in(
        new THREE.Matrix4()
          .makeRotationFromEuler(new THREE.Euler(-0.42, s > 0 ? Math.PI : 0, 0))
          .setPosition(a[0] - s * 0.012, a[1] - 0.006, a[2] + 0.012),
        () => Q.add(g, CAGE, 0, 0, 0, Math.PI),
      );
      Q.add(new THREE.TorusGeometry(0.02, 0.0032, 6, 18), CAGE, a[0], a[1], a[2] + 0.004, 0.5);
    }
  }
  tubeAt([S(-0.055, 7.6, 0.034, -1), [-0.3, 1.128, -0.045], [0, 1.137, -0.04], [0.3, 1.128, -0.045], S(-0.055, 7.6, 0.034, 1)], 0.0175, 16);
  tubeAt([S(-0.82, 7.4, 0.036, -1), [0, 1.085, -0.84], S(-0.82, 7.4, 0.036, 1)], 0.021, 10);
  tubeAt([S(-0.82, 7.4, 0.036, 1), [-0.62, 0.35, -0.92]], 0.019, 4);
  // cross bar under the shelf, seen on the empty side
  tubeAt(
    [
      [-0.62, 0.755, 0.43],
      [0, 0.755, 0.43],
      [0.62, 0.755, 0.43],
    ],
    0.0175,
    6,
  );

  // ---- dash shelf ----------------------------------------------------------------------------
  const nx = hi ? 60 : 12,
    hump = (x) => smooth(0.27, 0.15, Math.abs(x - ex)),
    low = (x) => smooth(-0.06, -0.14, x), // the empty side steps down and back
    prof = (x) => {
      const h = hump(x),
        l = low(x),
        f = 0.055 * l,
        d = -0.016 * l;
      return [
        [0.655, 0.832],
        [0.6, 0.843 + d * 0.3],
        [0.52, 0.85 + d * 0.7 + 0.004 * h],
        [0.45 + f * 0.5, 0.853 + d + 0.012 * h],
        [0.39 + f, 0.852 + d + 0.021 * h],
        [0.355 + f, 0.847 + d + 0.024 * h],
        [0.338 + f, 0.838 + d + 0.022 * h],
        [0.334 + f, 0.827 + d + 0.018 * h],
        [0.342 + f, 0.816 + d + 0.014 * h],
        [0.362 + f, 0.808 + d + 0.01 * h],
      ];
    },
    xs = (u, z) => u * Math.min(0.7, mix(0.7, Math.max(0.3, bf(Math.min(z, 0.66)) - 0.015), smooth(0.36, 0.62, z))),
    rows = [];
  for (let i = 0; i <= nx; i++) {
    const u = 1 - (2 * i) / nx;
    rows.push(prof(u * 0.68).map(([z, y]) => [xs(u, z), y - 0.012 * Math.pow(Math.abs(u), 6), z]));
  }
  Q.add(surface(rows), FLOCK);
  const fas = [];
  for (let i = 0; i <= nx / 2; i++) {
    const u = 1 - (4 * i) / nx,
      x = u * 0.68,
      e = prof(x)[9];
    fas.push([
      [x * 1.03, e[1] + 0.004, e[0]],
      [x * 1.03, e[1] - 0.014, e[0] + 0.004],
      [x * 1.03, 0.735, e[0] - 0.004],
      [x * 1.03, 0.66, e[0] - 0.012],
      [x * 1.03, 0.58, e[0] - 0.012],
      [x * 1.03, 0.38, e[0] + 0.12],
    ]);
  }
  Q.add(surface(fas), CARBON);
  if (hi) {
    // seam along the lip, in the car's accent colour
    const seam = [];
    for (let i = 2; i <= 40; i++) {
      const u = 1 - (2 * i) / 42,
        p = prof(u * 0.68)[5];
      seam.push([xs(u, p[0]), p[1] + 0.0008 - 0.012 * Math.pow(Math.abs(u), 6), p[0] + 0.006]);
    }
    Q.add(stitches(seam, { pitch: 0.0075, len: 0.005, r: 0.0009 }), ['@trim', 0.7]);
    // demister slots under the glass
    for (let i = 0; i < 17; i++)
      Q.add(rbox(0.034, 0.003, 0.011, 0.0014), DARK, -0.44 + i * 0.055, 0.8475 - (i < 6 ? 0.004 : 0), 0.585, 0.12);
  }

  // ---- column: finished on its own, for players with a real wheel --------------------------------
  // (built in the wheel's frame by gtWheel)

  // ---- screen on two stalks -------------------------------------------------------------------
  const scr = frame([ex, 0.866, 0.262], 0, 0.1);
  Q.in(scr, () => {
    Q.add(plate(rrect(0.216, 0.112, 0.014, 5), 0.02, 0.003), CARBON, 0, 0, -0.012);
    Q.add(plate(rrect(0.206, 0.104, 0.011, 5), 0.007, 0.002, [rrect(0.188, 0.0765, 0.004, 3, 0, -0.0085)]), PLAST, 0, 0, 0.0005);
    Q.add(rbox(0.19, 0.079, 0.003, 0.001), ['#050708', 0.12], 0, -0.0085, -0.0021);
    // a thin brow against the sun
    Q.add(plate(rrect(0.212, 0.03, 0.006, 3), 0.0022, 0.0008), CARBON, 0, 0.0555, 0.012, Math.PI / 2 + 0.06);
    // shift lights: green, red, blue
    for (let i = 0; i < 14; i++)
      Q.add(
        rbox(0.0092, 0.0052, 0.004, 0.0014),
        lamp(i, i < 6 ? '#1fbf5a' : i < 11 ? '#e02a1c' : '#2a62f0'),
        (i - 6.5) * 0.0132,
        0.0405,
        0.0032,
      );
    const W = [
      ['abs', '#f2b41d', 'ABS'],
      ['tc', '#f2b41d', 'TC'],
      ['pit', '#2f7bf0', 'PIT'],
      ['fuel', '#f2b41d', 'FUEL'],
      ['temp', '#e02a1c', 'TEMP'],
      ['eng', '#e02a1c', 'ENG'],
    ];
    W.forEach(([k, c, n], i) => {
      const x = (i < 3 ? -1 : 1) * 0.0985,
        y = 0.018 - (i % 3) * 0.0265;
      if (!hi) return Q.add(rbox(0.006, 0.006, 0.002), lamp(L[k], c), x, y, 0.005);
      Q.add(
        turned(
          [
            [0.0036, 0],
            [0.0036, 0.0016],
            [0.0026, 0.0026],
            [0, 0.0029],
          ],
          12,
        ),
        lamp(L[k], c),
        x,
        y,
        0.0035,
      );
      if (hi) Q.label(text(n, { size: 0.9 }), 0.0092, 0.0042, x, y - 0.0068, 0.0042, { glow: 0.6, res: 6500 });
    });
    for (const [x, y] of [
      [-0.0985, 0.0455],
      [0.0985, 0.0455],
      [-0.0985, -0.0455],
      [0.0985, -0.0455],
    ])
      screw(Q, x, y, 0.004, 0.0026);
    for (const s of [-1, 1])
      Q.add(
        pipe(
          [
            [s * 0.06, -0.04, -0.022],
            [s * 0.06, -0.062, -0.045],
            [s * 0.06, -0.07, -0.09],
          ],
          0.0075,
          8,
          10,
        ),
        STEEL,
      );
    Q.add(
      pipe(
        [
          [0.02, -0.03, -0.022],
          [0.028, -0.045, -0.05],
          [0.05, -0.05, -0.09],
          [0.12, -0.05, -0.12],
        ],
        0.0045,
        12,
        8,
      ),
      DARK,
    );
  });

  // Keep the screen, open sightline and cage on low. A solid switch box and a
  // single bottle replace the machined controls and passenger-side plumbing.
  if (!hi) {
    Q.in(frame([0.052, 0.762, 0.292], -0.42, 0.2), () => {
      Q.add(rbox(0.266, 0.172, 0.07), CARBON, 0, 0, -0.034);
      for (let i = 0; i < 5; i++) Q.add(rbox(0.033, 0.028, 0.008), i === 4 ? RED : STEEL, -0.099 + i * 0.048, 0.042, 0.004);
    });
    Q.add(turned([[0.065, -0.15], [0.065, 0.15], [0, 0.15]], 24), RED, -0.38, 0.719, 0.31, 0, Math.PI / 2);
    for (const s of [-1, 1]) Q.add(rbox(0.065, 0.51, 1.36), CARBON, s * 0.69, 0.57, -0.23);
    Q.add(rbox(1.38, 0.04, 1.87), DARK, 0, 0.24, -0.33);
    Q.add(rbox(0.42, 0.76, 0.12), FLOCK, ex, 0.68, eye[2] - 0.29, -0.22);
    return;
  }

  // ---- switch panel, turned to the driver --------------------------------------------------------
  Q.in(frame([0.052, 0.762, 0.292], -0.42, 0.2), () => {
    const w = 0.266,
      h = 0.172;
    Q.add(plate(rrect(w, h, 0.014, 5), 0.007, 0.0016), CARBON);
    Q.add(plate(rrect(w - 0.014, h - 0.014, 0.01, 5), 0.003, 0.0008), ['#23282c', 0.55, 0.1, K.grain], 0, 0, 0.0045);
    Q.add(rbox(w - 0.03, h - 0.03, 0.07, 0.01), DARK, 0, 0, -0.036);
    const z = 0.006,
      names = ['LIGHTS', 'RAIN\nLIGHT', 'WIPER', 'DEMIST', 'RADIO', 'DRINK', 'FAN', 'PUMP', 'ALT', 'FLASH'],
      lit = { 0: L.lights, 1: L.rain, 2: L.wiper };
    for (let i = 0; i < 10; i++) {
      const x = -0.0985 + (i % 5) * 0.0332,
        y = 0.052 - Math.floor(i / 5) * 0.0318;
      Q.add(rbox(0.029, 0.0272, 0.005, 0.0024), DARK, x, y, z - 0.0012);
      Q.add(rbox(0.0252, 0.0234, 0.0085, 0.003), ['#3a4248', 0.75], x, y, z + 0.001);
      Q.label(text(names[i], { size: names[i].includes('\n') ? 0.74 : 0.6 }), 0.0215, 0.0092, x, y - 0.0018, z + 0.0056, {
        glow: 1,
        res: 5200,
      });
      Q.add(
        rbox(0.0085, 0.0022, 0.0018, 0.0008),
        lamp(lit[i] ?? 39, lit[i] !== undefined ? '#ffb52e' : '#5e6a70'),
        x,
        y + 0.0072,
        z + 0.0053,
      );
    }
    rotary(Q, -0.087, -0.037, z, 0.0128, 'ABS', 12, 0.35, { from: 0 });
    rotary(Q, -0.034, -0.037, z, 0.0128, 'TC', 12, 0.45, { from: 0 });
    rotary(Q, 0.019, -0.037, z, 0.0128, 'MAP', 12, 0.2, { from: 0, look: ['#7b2019', 0.5] });
    // right column: ignition under a guard, starter, master
    const x = 0.088;
    Q.add(rbox(0.066, 0.146, 0.0025, 0.001), ['#1b1f22', 0.5, 0.1], x, 0, z - 0.0004);
    toggle(Q, x - 0.016, 0.046, z, true, true);
    toggle(Q, x + 0.017, 0.046, z, true, false);
    Q.label(text('IGN'), 0.024, 0.0075, x - 0.016, 0.0275, z + 0.0012, { glow: 0.9 });
    Q.label(text('FUEL'), 0.024, 0.0075, x + 0.017, 0.0275, z + 0.0012, { glow: 0.9 });
    key(Q, x, -0.004, z, 0.0118, '#c12a1d', 'START', { glow: 0.5 });
    Q.label(text('MASTER'), 0.034, 0.0075, x, -0.0325, z + 0.0012, { glow: 0.9 });
    // battery master: a red key on a yellow triangle
    Q.add(
      plate(
        [
          [-0.019, -0.013],
          [0.019, -0.013],
          [0, 0.019],
        ],
        0.0012,
        0.0004,
      ),
      ['#f2c11d', 0.5],
      x,
      -0.0555,
      z + 0.0012,
    );
    Q.add(
      turned(
        [
          [0.0085, 0],
          [0.0085, 0.006],
          [0.0065, 0.008],
          [0, 0.008],
        ],
        16,
      ),
      RED,
      x,
      -0.0565,
      z + 0.001,
    );
    Q.add(rbox(0.006, 0.024, 0.009, 0.0022), RED, x, -0.0565, z + 0.0105, 0, 0, 0.6);
    for (const a of [-1, 1]) for (const b of [-1, 1]) screw(Q, a * (w / 2 - 0.0115), b * (h / 2 - 0.0115), 0.0055);
  });
  // fire handle hanging below the lip between screen and panel
  Q.in(frame([0.2, 0.79, 0.325], -0.2, 0.05), () => {
    Q.label(
      (c, w, h) => {
        c.fillStyle = '#c12a1d';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#f4f2ea';
        c.font = `800 ${h * 0.62}px Archivo, Arial`;
        c.fillText('FIRE', w / 2, h * 0.54);
      },
      0.034,
      0.013,
      0,
      0.014,
      0.0006,
      { glow: 0.5 },
    );
    Q.add(rbox(0.04, 0.019, 0.0012, 0.0004), DARK, 0, 0.014, -0.0008);
    Q.add(
      pipe(
        [
          [0, -0.002, -0.01],
          [0, -0.004, 0.014],
        ],
        0.003,
        2,
        8,
      ),
      STEEL,
    );
    Q.add(
      pipe(
        [
          [-0.018, -0.004, 0.016],
          [0.018, -0.004, 0.016],
        ],
        0.0062,
        4,
        10,
      ),
      RED,
    );
    for (const s of [-1, 1]) Q.add(new THREE.SphereGeometry(0.0062, 10, 8), RED, s * 0.018, -0.004, 0.016);
  });

  // ---- the empty side: bottle, control box, looms, hose --------------------------------------------
  Q.in(frame([-0.27, 0.7, 0.32], -0.25, 0.1), () => {
    // extinguisher, strapped to the bulkhead
    Q.add(
      turned(
        [
          [0, -0.15],
          [0.03, -0.146],
          [0.043, -0.132],
          [0.045, -0.12],
          [0.045, 0.1],
          [0.04, 0.118],
          [0.02, 0.13],
          [0.013, 0.134],
          [0.013, 0.15],
          [0, 0.15],
        ],
        28,
      ),
      RED,
      0,
      0,
      0,
      0,
      Math.PI / 2,
    );
    for (const x of [-0.075, 0.055]) {
      Q.add(new THREE.TorusGeometry(0.0462, 0.0026, cut(6, 3), cut(30, 9)), STEEL, x, 0, 0, 0, Math.PI / 2);
      Q.add(rbox(0.012, 0.018, 0.012, 0.002), STEEL, x, 0.03, 0.038, 0.7);
    }
    Q.label(
      (c, w, h) => {
        c.fillStyle = '#e9e7de';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#c12a1d';
        c.fillRect(0, 0, w, h * 0.3);
        c.fillStyle = '#e9e7de';
        c.font = `800 ${h * 0.2}px Archivo, Arial`;
        c.fillText('FIRE SYSTEM', w / 2, h * 0.165);
        c.fillStyle = '#20282d';
        c.font = `700 ${h * 0.15}px Archivo, Arial`;
        c.fillText('4.0 kg  CHECK WEEKLY', w / 2, h * 0.47);
        c.fillText('PULL PIN  ARM  RELEASE', w / 2, h * 0.7);
      },
      0.082,
      0.036,
      -0.01,
      0,
      0.0462,
      { res: 2600 },
    );
  });
  // control box on the shelf with cooling ribs and plugs
  Q.in(frame([-0.33, 0.853, 0.5], -0.1, 1.45), () => {
    Q.add(rbox(0.17, 0.11, 0.034, 0.004), ['#4a5257', 0.45, 0.6], 0, 0, 0.012);
    if (hi) for (let i = 0; i < 9; i++) Q.add(rbox(0.15, 0.0035, 0.008, 0.001), ['#4a5257', 0.45, 0.6], 0, -0.038 + i * 0.0095, 0.031);
    Q.label(text('PELL & ROWE  ECU 54', { bg: '#123c4e' }), 0.07, 0.012, 0, 0.0475, 0.0295, { res: 2400 });
    for (const s of [-1, 0, 1]) Q.add(rbox(0.03, 0.02, 0.02, 0.003), ['#1a1d20', 0.6], s * 0.048, -0.062, 0.012);
  });
  const loom = (p, r, look = ['#1b1e21', 0.8, 0, K.cloth]) => Q.add(pipe(p, r, 26, hi ? 8 : 5), look);
  loom(
    [
      [-0.28, 0.858, 0.43],
      [-0.24, 0.855, 0.39],
      [-0.16, 0.842, 0.398],
      [-0.1, 0.83, 0.4],
      [-0.05, 0.8, 0.41],
    ],
    0.0085,
  );
  loom(
    [
      [-0.33, 0.858, 0.43],
      [-0.3, 0.852, 0.4],
      [-0.2, 0.846, 0.41],
      [-0.08, 0.83, 0.415],
    ],
    0.006,
  );
  loom(
    [
      [-0.38, 0.858, 0.43],
      [-0.4, 0.852, 0.405],
      [-0.5, 0.846, 0.42],
      [-0.6, 0.83, 0.45],
      [-0.63, 0.78, 0.5],
    ],
    0.0075,
  );
  if (hi)
    for (const p of [
      [-0.2, 0.8475, 0.394],
      [-0.46, 0.8495, 0.411],
    ])
      Q.add(rbox(0.012, 0.019, 0.019, 0.003), ['#f2c11d', 0.6], ...p);
  // corrugated cooling hose from the shelf to the driver's seat
  Q.add(
    pipe(
      [
        [-0.02, 0.8, 0.44],
        [-0.09, 0.78, 0.35],
        [-0.12, 0.7, 0.24],
        [-0.06, 0.6, 0.1],
        [0.0, 0.55, -0.1],
      ],
      (t) => 0.023 + 0.0024 * Math.sin(t * 6.2832 * 44),
      hi ? 230 : 40,
      hi ? 14 : 8,
    ),
    ['#4c5458', 0.7],
  );

  // ---- fresh air nozzle at the door end, number plate ------------------------------------------------
  for (const [x, yaw] of [[0.605, 0.32]]) {
    Q.in(frame([x, 0.808, 0.35], yaw, 0.1), () => {
      Q.add(
        turned(
          [
            [0.034, -0.03],
            [0.034, 0.002],
            [0.031, 0.006],
            [0.027, 0.006],
            [0.025, 0],
            [0.024, -0.02],
            [0, -0.02],
          ],
          26,
        ),
        PLAST,
      );
      Q.add(
        turned(
          [
            [0.0235, -0.01],
            [0.0235, 0.003],
            [0.021, 0.0055],
            [0.0185, 0.0055],
            [0.0175, -0.004],
          ],
          24,
        ),
        ACC,
      );
      for (let i = -2; i <= 2; i++)
        Q.add(rbox(Math.sqrt(1 - (i * 0.4) ** 2) * 0.036, 0.0016, 0.012, 0.0006), DARK, 0, i * 0.0068, -0.003, 0.25);
    });
  }
  Q.in(frame([-0.5, 0.79, 0.412], -0.35, 0.05), () => {
    Q.label(
      (c, w, h) => {
        c.fillStyle = '#e9e7de';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#20282d';
        c.font = `800 ${h * 0.5}px Archivo, Arial`;
        c.fillText(`CORVANE 54   No ${number}`, w / 2, h * 0.33);
        c.font = `600 ${h * 0.24}px Archivo, Arial`;
        c.fillText('BUILT FOR KESTREL RIDGE', w / 2, h * 0.76);
      },
      0.11,
      0.026,
      0,
      0,
      0.001,
      { res: 2600 },
    );
  });

  // ---- doors ---------------------------------------------------------------------------------------------
  door(shape, -1.02, 0.5, (z, y) => {
    const a = smooth(0.5, 0.36, z);
    return [
      [-0.004, y + 0.002],
      [0.006, y + 0.013],
      [0.024, y + 0.014],
      [0.036, y + 0.004],
      [0.04, y - 0.02],
      [0.034, y - 0.045],
      [0.012, y - 0.06 - 0.01 * a],
      [0.002, y - 0.16],
      [0.012, 0.42],
      [0.03, 0.2],
    ];
  }).forEach((g) => Q.add(g, CARBON));
  if (hi)
    for (const s of [1, -1]) {
      // pull strap, release handle, net clips
      const y = shape.skin(0.05, 0.76) - 0.022,
        w = 0.752,
        st = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14,
          b = Math.sin(t * Math.PI) * 0.03;
        st.push([
          [s * (w - 0.004 - b), y - 0.075 - 0.012 + Math.sin(t * Math.PI) * -0.012, 0.18 - t * 0.26],
          [s * (w - 0.004 - b), y - 0.075 + 0.014 + Math.sin(t * Math.PI) * -0.012, 0.18 - t * 0.26],
        ]);
      }
      Q.add(surface(st), WEB);
      for (const z of [0.18, -0.08]) Q.add(rbox(0.008, 0.036, 0.02, 0.002), STEEL, s * (w - 0.002), y - 0.075, z);
      Q.add(rbox(0.006, 0.05, 0.075, 0.003), ['#1b1f22', 0.5], s * (w - 0.002), y - 0.07, 0.29);
      Q.add(rbox(0.012, 0.016, 0.062, 0.004), RED, s * (w - 0.016), y - 0.064, 0.285);
    }

  // ---- floor and seat (seen from outside and when looking round) --------------------------------------------
  Q.add(rbox(1.5, 0.04, 2.24, 0.004), DARK, 0, 0.2, -0.28);
  // footwell: bulkhead and side panels up to it
  Q.add(rbox(1.36, 0.62, 0.02, 0.004), CARBON, 0, 0.5, 0.83);
  for (const s of [1, -1]) Q.add(rbox(0.02, 0.56, 0.42, 0.004), CARBON, s * 0.665, 0.48, 0.64, 0, s * -0.22);
  Q.add(rbox(0.24, 0.24, 1.1, 0.03), CARBON, 0.02, 0.34, -0.15);
  seat(Q, ex, eye[2], hi, 0.98);
  return { L };
}

// one-piece shell seat with bolsters, head wings and a six-point harness
export function seat(Q, x, ez, hi, top, look = ['#24292d', 0.95, 0, KIND.suede], shell = CARBON, belts = true) {
  const pr = [
      [0.42, 0.24, 0.225, 0.05],
      [0.35, 0.22, 0.23, 0.07],
      [0.31, 0.02, 0.23, 0.08],
      [0.33, -0.14, 0.23, 0.09],
      [0.45, -0.21, 0.225, 0.13],
      [0.62, -0.25, 0.24, 0.15],
      [0.78, -0.285, 0.25, 0.12],
      [0.87, -0.305, 0.17, 0.07],
      [0.93, -0.315, 0.16, 0.12],
      [top + 0.05, -0.335, 0.155, 0.13],
      [top + 0.1, -0.345, 0.12, 0.05],
    ],
    rows = [],
    back = [],
    m = cut(12, 6);
  for (const [y, z, w, wing] of pr) {
    const a = [],
      b = [];
    for (let j = 0; j <= m; j++) {
      const u = (j / m) * 2 - 1,
        f = Math.pow(Math.abs(u), 3.2);
      // bolsters rise towards the driver: up on the cushion, forward on the back
      const up = clamp((0.42 - y) / 0.1, 0, 1);
      a.push([x + u * w, y + f * wing * up * 0.7, ez + z + f * wing * (1 - up)]);
      b.push([x + u * (w + 0.012), y - 0.02 * up + f * wing * up * 0.7, ez + z - 0.03 * (1 - up) + f * wing * (1 - up)]);
    }
    rows.push(a);
    back.push(b);
  }
  Q.add(surface(rows, { to: [x, 0.7, ez + 0.3] }), look);
  Q.add(surface(back, { to: [x, 0.6, ez + 0.2], out: true }), shell);
  if (!belts || !hi) return;
  for (const s of [1, -1]) {
    const st = [];
    for (const [y, z, o] of [
      [top - 0.06, -0.31, 0.055],
      [0.82, -0.24, 0.07],
      [0.7, -0.19, 0.075],
      [0.55, -0.13, 0.05],
      [0.42, -0.06, 0.012],
    ])
      st.push([
        [x + s * (o + 0.024), y, ez + z],
        [x + s * (o - 0.024), y, ez + z + 0.002],
      ]);
    Q.add(surface(st), ['@a', 0.85, 0, KIND.cloth]);
  }
  Q.add(
    turned(
      [
        [0.026, 0],
        [0.026, 0.01],
        [0.02, 0.014],
        [0, 0.014],
      ],
      18,
    ),
    STEEL,
    x,
    0.41,
    ez - 0.04,
    -Math.PI / 2 - 0.4,
  );
}

// one grip of the wheel, from the lower end to the upper
export const GT_GRIP = [
  [0.074, -0.0865],
  [0.105, -0.0845],
  [0.131, -0.072],
  [0.1455, -0.045],
  [0.149, -0.005],
  [0.1465, 0.04],
  [0.138, 0.076],
  [0.122, 0.0985],
  [0.102, 0.106],
];
// ---- steering wheel -------------------------------------------------------------------------------------------
// Laid out in the wheel's own frame, x right, y up, z towards the driver. W: what turns. F: what stays (column, hub).
export function gtWheel({ W, F, paddle, hi }) {
  const half = GT_GRIP,
    end = (t) => Math.sqrt(Math.max(0.02, 1 - Math.pow(clamp((t - 0.94) / 0.06, 0, 1), 2)));
  const grip = pipe(
    half.map(([x, y]) => [x, y, 0.002]),
    (t) =>
      (0.0162 + 0.0012 * Math.sin((t - 0.16) * 30) * smooth(0.16, 0.3, t) * smooth(0.82, 0.62, t)) *
      end(t) *
      mix(0.72, 1, smooth(0, 0.12, t)),
    hi ? 48 : 40,
    hi ? 16 : 8,
  );
  const GRIP = ['#262b2f', 0.95, 0, K.suede];
  W.add(grip, GRIP);
  W.add(mirrorX(grip), GRIP);
  if (hi)
    for (const s of [1, -1])
      W.add(
        stitches(
          half.slice(1, 8).map(([x, y]) => [s * (x - 0.0118), y, 0.0135]),
          { pitch: 0.0058, len: 0.0042, r: 0.0008, up: [0, 0, 1] },
        ),
        ['@trim', 0.7],
      );
  if (!hi) {
    W.add(rbox(0.256, 0.042, 0.016), CARBON, 0, -0.057, -0.002);
    W.add(rbox(0.186, 0.105, 0.025), PLAST, 0, -0.012);
    for (const s of [-1, 1]) W.add(rbox(0.035, 0.023, 0.008), s > 0 ? RED : STEEL, s * 0.061, 0.016, 0.014);
    F.add(turned([[0.034, -0.24], [0.034, -0.042], [0, -0.042]], 24), PLAST);
    F.add(turned([[0.026, -0.042], [0.026, -0.026], [0, -0.026]], 24), ['#c79a1e', 0.32, 0.85]);
    return;
  }
  // carbon face plate with hand holes
  const o = [
      [0, 0.046],
      [0.05, 0.05],
      [0.086, 0.066],
      [0.116, 0.078],
      [0.134, 0.062],
      [0.14, 0.0],
      [0.134, -0.052],
      [0.112, -0.076],
      [0.07, -0.0905],
      [0, -0.0925],
    ],
    out = [
      ...o,
      ...o
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ],
    hole = [
      [0.1, 0.05],
      [0.119, 0.051],
      [0.1285, 0.03],
      [0.1295, -0.006],
      [0.122, -0.04],
      [0.104, -0.051],
      [0.0965, -0.03],
      [0.0945, 0.02],
    ];
  W.add(plate(out, 0.007, 0.0016, [hole, hole.map(([x, y]) => [-x, y]).reverse()], hi ? 60 : 24), CARBON, 0, 0, -0.002);
  // control pod
  const bx = 0.088;
  W.add(
    plate(
      [
        [0, 0.043],
        [0.055, 0.044],
        [0.083, 0.036],
        [bx, 0.0],
        [0.083, -0.05],
        [0.055, -0.07],
        [0, -0.0725],
        [-0.055, -0.07],
        [-0.083, -0.05],
        [-bx, 0],
        [-0.083, 0.036],
        [-0.055, 0.044],
      ],
      0.024,
      0.0035,
      [],
      hi ? 48 : 20,
    ),
    PLAST,
    0,
    0,
    0.012,
  );
  const z = 0.0242;
  W.add(
    plate(
      [
        [0, 0.037],
        [0.05, 0.038],
        [0.076, 0.031],
        [0.081, 0],
        [0.077, -0.046],
        [0.051, -0.064],
        [0, -0.0665],
        [-0.051, -0.064],
        [-0.077, -0.046],
        [-0.081, 0],
        [-0.076, 0.031],
        [-0.05, 0.038],
      ],
      0.002,
      0.0006,
      [],
      hi ? 48 : 20,
    ),
    CARBON,
    0,
    0,
    z,
  );
  const B = [
    [-0.062, 0.02, '#2a8f4c', 'RADIO'],
    [0.062, 0.02, '#c12a1d', 'PIT', L.pit],
    [-0.036, 0.0265, '#e9e7de', 'FLASH'],
    [0.036, 0.0265, '#e9e7de', 'DRINK'],
    [-0.066, -0.009, '#1d5fa8', 'WIPER'],
    [0.066, -0.009, '#f2c11d', 'BOX'],
  ];
  for (const [x, y, c, n] of B) key(W, x, y, z + 0.0008, 0.0066, c, n, { under: true });
  const zz = z + 0.001;
  if (hi) rotary(W, -0.044, -0.045, zz, 0.0098, 'TC', 10, 0.45);
  rotary(W, 0, -0.049, zz, 0.0098, 'BIAS', 10, 0.55, { look: ['#8c6f14', 0.5] });
  if (hi) rotary(W, 0.044, -0.045, zz, 0.0098, 'ABS', 10, 0.35);
  // hub cap with the maker's mark
  W.add(
    turned(
      [
        [0.0205, 0],
        [0.0205, 0.004],
        [0.0185, 0.0058],
        [0.0165, 0.0058],
        [0.016, 0.0045],
        [0, 0.0045],
      ],
      30,
    ),
    ['#8b9296', 0.3, 0.9, K.brushed],
    0,
    0.0,
    zz,
  );
  W.label(
    (c, w, h) => {
      c.fillStyle = '#123c4e';
      c.beginPath();
      c.arc(w / 2, h / 2, w * 0.49, 0, 7);
      c.fill();
      c.fillStyle = '#f2c11d';
      c.font = `800 ${h * 0.52}px Archivo, Arial`;
      c.fillText('54', w / 2, h * 0.53);
    },
    0.031,
    0.031,
    0,
    0,
    zz + 0.0048,
    { glow: 0.4, res: 4200 },
  );
  if (hi)
    for (const s of [-1, 1])
      for (const [x, y] of [
        [0.0765, 0.0335],
        [0.066, -0.0565],
      ])
        screw(W, s * x, y, z + 0.0006, 0.0028);
  // paddles: carbon, one each side, on their own hinge
  for (const s of [1, -1]) {
    const P = paddle(s);
    P.add(
      plate(
        [
          [0.05, -0.022],
          [0.092, -0.03],
          [0.124, -0.02],
          [0.13, 0.012],
          [0.121, 0.045],
          [0.103, 0.054],
          [0.088, 0.034],
          [0.05, 0.024],
        ].map(([x, y]) => [s * x, y]),
        0.0042,
        0.0012,
        [],
        hi ? 40 : 16,
      ),
      CARBON,
    );
    P.add(rbox(0.03, 0.02, 0.016, 0.003), STEEL, s * 0.048, 0, -0.004);
    if (hi) P.label(text(s > 0 ? '+' : '-', { size: 1.1, w: 800 }), 0.012, 0.012, s * 0.108, 0.035, 0.0026);
  }
  // column with quick release: a finished piece on its own when the wheel is hidden
  F.add(
    turned(
      [
        [0.0335, -0.24],
        [0.0335, -0.07],
        [0.031, -0.062],
        [0.021, -0.06],
        [0.021, -0.05],
        [0, -0.05],
      ],
      28,
    ),
    ['#30363a', 0.55, 0.2, K.grain],
  );
  F.add(
    turned(
      [
        [0.0275, -0.052],
        [0.0275, -0.043],
        [0.0255, -0.041],
        [0.0255, -0.0385],
        [0.0275, -0.0365],
        [0.0275, -0.03],
        [0.024, -0.028],
        [0.0195, -0.028],
      ],
      28,
    ),
    ['#c79a1e', 0.32, 0.85],
    0,
    0,
    0,
  );
  const sp = [];
  const ns = hi ? 48 : 12;
  for (let i = 0; i < ns; i++) {
    const a = (i / ns) * 6.2832,
      r = i % 4 < 2 ? 0.0185 : 0.0162;
    sp.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  F.add(plate(sp, 0.022, 0.0012), STEEL, 0, 0, -0.031);
  F.add(
    turned(
      [
        [0.0135, -0.021],
        [0.0135, -0.0195],
        [0.011, -0.0185],
        [0.0095, -0.0185],
        [0.0095, -0.026],
        [0, -0.026],
      ],
      18,
    ),
    DARK,
  );
}
export { SOFT };
