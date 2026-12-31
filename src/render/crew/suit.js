// What the pit crew wears: one painted sheet per crew, the cloth fold texture, and the single material everything uses.
import { THREE, U, clamp, canvasTex } from '../shared.js';

const TAU = Math.PI * 2,
  S = 1024; // the sheet is laid out on a 1024 grid and drawn at whatever size the quality level allows

// charts: where each part of a person lies on the sheet. u takes the angle round the limb, v the height or the distance along it
const chart = (x, y, w, h, top, bottom) => ({
  x, y, w, h, top, bottom,
  u: (t, mid) => (x + clamp(0.5 - (t - mid) / TAU, 0, 1) * (w - 2) + 1) / S,
  v: (d) => 1 - (y + clamp((d - top) / (bottom - top), 0, 1) * (h - 2) + 1) / S,
}); // prettier-ignore
export const CH = {
  body: chart(0, 0, 1024, 480, 1.53, 0.83),
  arm: chart(0, 484, 320, 540, -0.09, 0.52),
  leg: chart(324, 484, 420, 540, 0.99, 0.12),
  helmet: chart(748, 484, 276, 190, 0.15, -0.13),
  bib: chart(748, 676, 276, 156, 1.48, 1.02),
  stop: chart(748, 886, 138, 138, 1, -1),
  go: chart(886, 886, 138, 138, 1, -1),
};
// the bib has its front on the left half and its back on the right half
CH.bib.u = (t) => {
  const back = t < 0,
    f = clamp(0.5 - (t - (back ? -1 : 1) * TAU * 0.25) / 1.9, 0, 1);
  return (748 + (back ? 138 : 0) + 1 + f * 136) / S;
};
const SW = 'base a b black dark pale glove boot sole visor steel red yellow orange green grey hose white rim tyre lampR lampA lampG tape'.split(' ');
export const swatch = (n) => {
  const i = SW.indexOf(n);
  return [(748 + ((i % 12) + 0.5) * 23) / S, 1 - (836 + (Math.floor(i / 12) + 0.5) * 24) / S];
};

const rgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const blend = (a, b, t) => {
  const p = rgb(a),
    q = rgb(b);
  return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join()})`;
};
const luma = (h) => rgb(h).reduce((s, v, i) => s + (v / 255) * [0.3, 0.59, 0.11][i], 0);

// draws the whole sheet for one livery
export function paintSuit(g, W, L, number = '27', spec) {
  const suit = L.suit || L,
    { base, a, b } = { base: L.base, a: L.a, b: L.b, ...suit },
    pale = luma(base) > 0.55,
    deep = blend(base, '#0b1014', pale ? 0.72 : 0.42),
    glove = L.glove || '#1b2126',
    ink = (on) => (luma(on) > 0.42 ? '#14202a' : '#eef0ea'),
    font = (w, s) => `${w} ${s}px Archivo, Arial, sans-serif`;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.setTransform(W / S, 0, 0, W / S, 0, 0);
  g.clearRect(0, 0, S, S);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  const into = (c, fn) => {
    g.save();
    g.beginPath();
    g.rect(c.x, c.y, c.w, c.h);
    g.clip();
    fn(
      (t, mid = Math.PI) => c.x + (0.5 - (t - mid) / TAU) * c.w,
      (d) => c.y + ((d - c.top) / (c.bottom - c.top)) * c.h,
    );
    g.restore();
  };
  const poly = (pts, fill) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  const line = (pts, w, style) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.lineWidth = w;
    g.strokeStyle = style;
    g.stroke();
  };
  // a sewn seam: dark valley, light lip
  const seam = (pts) => {
    line(pts, 3, 'rgba(0,0,0,.34)');
    line(pts.map(([x, y]) => [x + 2, y + 2]), 1.2, 'rgba(255,255,255,.14)'); // prettier-ignore
  };
  // sx widens the letters: the chart is not square on the body
  const text = (s, x, y, size, fill, sx = 1, rot = 0, wgt = 800) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(sx, 1);
    g.font = font(wgt, size);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = fill;
    g.fillText(s, 0, size * 0.06);
    g.restore();
  };
  // reflective tape is stored with half alpha, which the shader reads as "shine back at the camera at night"
  const tape = (x, y, w, h) => {
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(x, y - 2, w, h + 4);
    g.clearRect(x, y, w, h);
    g.fillStyle = 'rgba(196,201,204,.5)';
    g.fillRect(x, y, w, h);
  };
  // soft worn shading, so flat cloth never looks like plastic
  const wear = (c, n, y0, y1) => {
    for (let i = 0; i < n; i++) {
      const x = c.x + rnd() * c.w,
        y = c.y + (y0 + (y1 - y0) * rnd()) * c.h,
        w = 30 + rnd() * 70,
        k = (rnd() - 0.5) * 34;
      for (const [dy, s] of [
        [0, 'rgba(0,0,0,.055)'],
        [-7, 'rgba(255,255,255,.035)'],
      ])
        for (const lw of [11, 6]) {
          g.beginPath();
          g.moveTo(x - w, y + dy - k);
          g.quadraticCurveTo(x, y + dy + k * 0.8, x + w, y + dy + k);
          g.lineWidth = lw;
          g.lineCap = 'round';
          g.strokeStyle = s;
          g.stroke();
        }
    }
    g.lineCap = 'butt';
  };
  const F = TAU / 4;

  into(CH.body, (X, Y) => {
    // stretch panels under the arms
    for (const t of [0, Math.PI, TAU]) {
      poly([[X(t - 0.34), Y(1.06)], [X(t - 0.42), Y(1.2)], [X(t - 0.3), Y(1.42)], [X(t + 0.3), Y(1.42)], [X(t + 0.42), Y(1.2)], [X(t + 0.34), Y(1.06)]], deep); // prettier-ignore
      for (let y = 1.08; y < 1.38; y += 0.014) line([[X(t - 0.4), Y(y)], [X(t + 0.4), Y(y)]], 1.6, 'rgba(255,255,255,.07)'); // prettier-ignore
      seam([[X(t - 0.34), Y(1.06)], [X(t - 0.42), Y(1.2)], [X(t - 0.3), Y(1.42)]]);
      seam([[X(t + 0.34), Y(1.06)], [X(t + 0.42), Y(1.2)], [X(t + 0.3), Y(1.42)]]);
      // side stripe that runs on down the leg
      g.fillStyle = b;
      g.fillRect(X(t) - 32, Y(1.045), 64, 200);
      g.fillStyle = a;
      g.fillRect(X(t) - 25, Y(1.045), 50, 200);
    }
    // yoke over chest and shoulder blades
    const yoke = (d) => {
      const p = [];
      for (let i = 0; i <= 40; i++) {
        const t = (i / 40) * TAU,
          front = Math.max(0, Math.sin(t)),
          back = Math.max(0, -Math.sin(t));
        p.push([X(t), Y(1.405 - 0.045 * front ** 2 - 0.03 * back ** 1.5 + d)]);
      }
      return p;
    };
    poly([...yoke(-0.014), [X(TAU), Y(1.6)], [X(0), Y(1.6)]], b);
    poly([...yoke(0), [X(TAU), Y(1.6)], [X(0), Y(1.6)]], a);
    seam(yoke(0));
    // zip under a storm flap
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(X(F) - 13, Y(1.5), 26, Y(1.0) - Y(1.5));
    seam([[X(F) - 14, Y(1.5)], [X(F) - 14, Y(0.9)]]); // prettier-ignore
    seam([[X(F) + 14, Y(1.5)], [X(F) + 14, Y(0.98)]]); // prettier-ignore
    line([[X(F), Y(1.5)], [X(F), Y(1.0)]], 3, '#0d1114'); // prettier-ignore
    g.fillStyle = '#c9ced1';
    g.fillRect(X(F) - 4, Y(1.475), 8, 20);
    seam([[X(-F + TAU), Y(1.02)], [X(-F + TAU), Y(0.83)]]); // prettier-ignore
    // pockets
    for (const s of [1, -1]) {
      seam([[X(F + s * 0.5), Y(1.03)], [X(F + s * 1.0), Y(0.965)]]); // prettier-ignore
      seam([[X(-F + TAU + s * 0.25), Y(0.99)], [X(-F + TAU + s * 0.25), Y(0.9)], [X(-F + TAU + s * 0.85), Y(0.9)], [X(-F + TAU + s * 0.85), Y(0.99)], [X(-F + TAU + s * 0.25), Y(0.99)]]); // prettier-ignore
    }
    wear(CH.body, 26, 0.5, 0.66);
    wear(CH.body, 26, 0.1, 0.95);
    // print. The chart is about 1000 px a metre round the body and 690 along it
    const on = ink(base);
    text('OUTLAP', X(-F + TAU), Y(1.305), 46, on, 1.5);
    text(number, X(-F + TAU), Y(1.195), 92, a === base ? b : a, 1.4);
    text('Halden Oil', X(F - 0.6), Y(1.325), 19, on, 1.4, 0, 700);
    text('Norbrook', X(F + 0.6), Y(1.325), 21, on, 1.4, 0, 700);
    text('Tessel', X(F + 0.6), Y(1.285), 17, a, 1.4, 0, 700);
    // under the arms and between the legs less light arrives
    for (const t of [0, Math.PI, TAU]) {
      const gr = g.createLinearGradient(0, Y(1.44), 0, Y(1.28));
      gr.addColorStop(0, 'rgba(0,0,0,.4)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(X(t + 0.4), Y(1.44), X(t - 0.4) - X(t + 0.4), Y(1.28) - Y(1.44));
    }
  });
  into(CH.arm, (X, Y) => {
    const x0 = CH.arm.x,
      w = CH.arm.w,
      cx = x0 + w / 2;
    g.fillStyle = b;
    g.fillRect(x0, Y(-0.1), w, Y(0.103) - Y(-0.1));
    g.fillStyle = a;
    g.fillRect(x0, Y(-0.1), w, Y(0.09) - Y(-0.1));
    seam([[x0, Y(0.103)], [x0 + w, Y(0.103)]]); // prettier-ignore
    // inner sleeve in the stretch cloth, elbow patch at the back
    g.fillStyle = deep;
    g.fillRect(x0, Y(0.105), w * 0.13, 600);
    g.fillRect(x0 + w * 0.87, Y(0.105), w * 0.13, 600);
    seam([[x0 + w * 0.13, Y(0.105)], [x0 + w * 0.13, Y(0.5)]]); // prettier-ignore
    seam([[x0 + w * 0.87, Y(0.105)], [x0 + w * 0.87, Y(0.5)]]); // prettier-ignore
    text('NORBROOK', cx, Y(0.265), 34, ink(base), 1.05, F);
    g.fillStyle = deep;
    g.fillRect(x0, Y(0.44), w, 200);
    seam([[x0, Y(0.44)], [x0 + w, Y(0.44)]]); // prettier-ignore
    for (let y = 0.452; y < 0.52; y += 0.01) line([[x0, Y(y)], [x0 + w, Y(y)]], 1.6, 'rgba(255,255,255,.07)'); // prettier-ignore
    wear(CH.arm, 34, 0.2, 0.9);
    tape(x0, Y(0.385), w, 17);
  });
  into(CH.leg, (X, Y) => {
    const { x, w } = CH.leg,
      cx = x + w / 2;
    // u runs from the back of the inside seam round the outside, so front is at a quarter on one leg and three quarters on the other
    g.fillStyle = deep;
    g.fillRect(x, Y(0.93), w * 0.07, 600);
    g.fillRect(x + w * 0.93, Y(0.93), w * 0.07, 600);
    for (const k of [0.25, 0.75]) {
      g.fillStyle = blend(base, '#0b1014', pale ? 0.14 : 0.22);
      g.fillRect(x + w * (k - 0.12), Y(0.6), w * 0.24, Y(0.39) - Y(0.6));
      const p = [[x + w * (k - 0.12), Y(0.6)], [x + w * (k + 0.12), Y(0.6)], [x + w * (k + 0.12), Y(0.39)], [x + w * (k - 0.12), Y(0.39)], [x + w * (k - 0.12), Y(0.6)]]; // prettier-ignore
      seam(p);
    }
    g.fillStyle = b;
    g.fillRect(cx - 30, Y(1), 60, 600);
    g.fillStyle = a;
    g.fillRect(cx - 23, Y(1), 46, 600);
    text('OUTLAP', cx, Y(0.74), 30, ink(a), 1, F);
    // thigh pockets
    for (const s of [1, -1]) seam([[cx + s * 40, Y(0.8)], [cx + s * 96, Y(0.8)], [cx + s * 96, Y(0.665)], [cx + s * 40, Y(0.665)], [cx + s * 40, Y(0.8)], [cx + s * 40, Y(0.775)], [cx + s * 96, Y(0.775)]]); // prettier-ignore
    wear(CH.leg, 40, 0.1, 0.98);
    tape(x, Y(0.268), w, 19);
    seam([[x, Y(0.142)], [x + w, Y(0.142)]]); // prettier-ignore
  });
  into(CH.helmet, (X, Y) => {
    const { x, y, w, h } = CH.helmet;
    g.fillStyle = a;
    g.fillRect(x, y, w, h);
    // a stripe of even width over the crown, so each row is drawn to its own radius
    const R = (d) => (d > 0.03 ? 0.14 * Math.sqrt(Math.max(0.0004, 1 - ((d - 0.02) / 0.129) ** 2)) : 0.14);
    for (let q = 0; q < h; q++) {
      const d = 0.15 - (q / h) * 0.28,
        k = (r) => ((r / R(d)) * w) / TAU;
      for (const t of [F, F * 3])
        for (const [r, c] of [
          [0.036, b],
          [0.028, base === a ? b : base],
        ]) {
          g.fillStyle = c;
          g.fillRect(X(t) - k(r), y + q, 2 * k(r), 1.2);
        }
    }
    g.fillStyle = base;
    g.fillRect(x, Y(-0.075), w, 60);
    g.fillStyle = b;
    g.fillRect(x, Y(-0.075), w, 3);
    for (const t of [0, Math.PI, TAU]) text(number, X(t), Y(0.055), 34, ink(a), 1.05);
    text('OUTLAP', X(F), Y(0.068), 11, ink(base), 1.05);
    text('OUTLAP', X(-F + TAU), Y(-0.02), 11, ink(base), 1.05);
  });
  into(CH.bib, (X, Y) => {
    const { x, y, w, h } = CH.bib;
    g.fillStyle = '#f0b81a';
    g.fillRect(x, y, w, h);
    for (const c of [x + w / 4, x + (w * 3) / 4]) {
      g.strokeStyle = '#1b2227';
      g.lineWidth = 5;
      g.strokeRect(c - w / 4 + 2, y + 2, w / 2 - 4, h - 4);
      text('CHIEF', c, Y(1.3), 30, '#14202a', 1.05);
    }
    tape(x, Y(1.17), w, 11);
  });
  for (const [c, fill, word] of [
    [CH.stop, '#c12a1d', 'STOP'],
    [CH.go, '#1f8a4c', 'GO'],
  ]) {
    g.fillStyle = '#eef0ea';
    g.fillRect(c.x, c.y, c.w, c.h);
    g.fillStyle = fill;
    g.beginPath();
    g.arc(c.x + 69, c.y + 69, 61, 0, TAU);
    g.fill();
    text(word, c.x + 69, c.y + 69, word === 'GO' ? 62 : 42, '#f4f5f0');
  }
  const flat = {
    base, a, b, glove, black: '#101417', dark: '#232b31', pale: '#dcd9cf', boot: '#15191c', sole: '#8e8c84', visor: '#10151b', steel: '#b4babd', red: '#c12a1d',
    yellow: '#f2c11d', orange: '#e0691c', green: '#1f8a4c', grey: '#6d777d', hose: '#1d2226', white: '#eef0ea', rim: spec?.id === 'club' ? '#c7ccd0' : '#4a5056', tyre: '#191a1b',
    lampR: '#ff2a1a', lampA: '#ffa21a', lampG: '#33ff7a', tape: '#c4c9cc',
  }; // prettier-ignore
  SW.forEach((n, i) => {
    g.fillStyle = flat[n];
    g.fillRect(748 + (i % 12) * 23, 836 + Math.floor(i / 12) * 24, 23, 24);
  });
}

// vertex alpha of parts that change while the game runs
export const TAG = { bandOld: 0, bandNew: 40, red: 80, amber: 120, green: 160 };

// creases of heavy cloth as a tileable normal map
function foldMap(n = 256) {
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    noise = (a, b) => {
      const q = Float32Array.from({ length: a * b }, rnd);
      return (u, v) => {
        const x = (((u % 1) + 1) % 1) * a,
          y = (((v % 1) + 1) % 1) * b,
          i = Math.floor(x),
          j = Math.floor(y),
          f = x - i,
          h = y - j,
          sx = f * f * (3 - 2 * f),
          sy = h * h * (3 - 2 * h),
          p = (k, l) => q[(l % b) * a + (k % a)];
        return (p(i, j) * (1 - sx) + p(i + 1, j) * sx) * (1 - sy) + (p(i, j + 1) * (1 - sx) + p(i + 1, j + 1) * sx) * sy;
      };
    };
  const w1 = noise(3, 3),
    w2 = noise(4, 4),
    big = noise(3, 5),
    mid = noise(4, 9),
    fine = noise(9, 16),
    H = new Float32Array(n * n);
  const ridge = (x) => (1 - Math.abs(2 * x - 1)) ** 2.2;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        a = u + 0.12 * (w1(u, v) - 0.5),
        b = v + 0.26 * (w2(u, v) - 0.5);
      H[y * n + x] = ridge(big(a, b)) * 1.0 + ridge(mid(a + 0.3, b)) * 0.5 + ridge(fine(a, b + 0.2)) * 0.1;
    }
  const d = new Uint8Array(n * n * 4),
    at = (x, y) => H[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const gx = (at(x - 1, y) - at(x + 1, y)) * 5.5,
        gy = (at(x, y - 1) - at(x, y + 1)) * 5.5,
        l = 1 / Math.hypot(gx, gy, 1),
        o = (y * n + x) * 4;
      d[o] = (gx * l * 0.5 + 0.5) * 255;
      d[o + 1] = (gy * l * 0.5 + 0.5) * 255;
      d[o + 2] = (l * 0.5 + 0.5) * 255;
      d[o + 3] = 255;
    }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.channel = 1;
  t.needsUpdate = true;
  return t;
}

// One material for people, tools and box equipment. The `surf` attribute gives roughness, metalness, glow and cloth per vertex.
export class SuitKit {
  constructor(level) {
    const size = [512, 1024, 1536, 1536][clamp(level, 0, 3)];
    this.tex = canvasTex(size, size, () => {}, { aniso: 4 });
    this.fold = level > 0 ? foldMap() : null;
    this.band = [new THREE.Color('#d8291f'), new THREE.Color('#f2c417')]; // compound rings: wheels coming off, wheels going on
    this.lamp = new THREE.Vector3(); // release light: red, amber, green, 0 to 1
    this.mat = new THREE.MeshStandardMaterial({ map: this.tex, vertexColors: true, roughness: 1, metalness: 1 });
    if (this.fold) {
      this.mat.normalMap = this.fold;
      this.mat.normalScale.set(0.9, 0.9);
    }
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.uniforms.uBand = { value: this.band };
      s.uniforms.uLamp = { value: this.lamp };
      s.uniforms.uTapeNight = U.uNight; // own name, so it never clashes with what the shared light code declares
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 surf;\nvarying vec4 vSurf;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSurf = surf;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vSurf;\nuniform float uTapeNight;\nuniform vec3 uBand[2];\nuniform vec3 uLamp;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat tag = floor(vColor.a * 6.375 + 0.5), lampK = 0.0;\nif (tag < 0.5) diffuseColor.rgb = uBand[0];\nelse if (tag < 1.5) diffuseColor.rgb = uBand[1];\nelse if (tag < 4.5) lampK = tag < 2.5 ? uLamp.x : tag < 3.5 ? uLamp.y : uLamp.z;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
        .replace('#include <normal_fragment_maps>', '#ifdef USE_NORMALMAP_TANGENTSPACE\nvec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;\nmapN.xy *= normalScale * vSurf.w;\nnormal = normalize(tbn * mapN);\n#endif')
        // lamps glow; reflective tape sends light back to the camera after dark
        .replace(
          '#include <emissivemap_fragment>',
          'totalEmissiveRadiance += diffuseColor.rgb * (vSurf.z + lampK) * 8.0;\nfloat tapeK = 1.0 - smoothstep(0.5, 0.9, sampledDiffuseColor.a);\ntotalEmissiveRadiance += vec3(0.62, 0.66, 0.68) * tapeK * uTapeNight * pow(saturate(dot(normal, normalize(vViewPosition))), 1.5);',
        ); // prettier-ignore
    };
  }
  dress(livery, number, spec) {
    const c = this.tex.canvas;
    paintSuit(this.tex.ctx, c.width, livery, number, spec);
    this.tex.needsUpdate = true;
  }
  dispose() {
    this.tex.dispose();
    this.fold?.dispose();
    this.mat.dispose();
  }
}
