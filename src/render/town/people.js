// Spectators and flags. Every person is one small upright picture that turns towards you, so a stand is full of
// separate people who jump and wave, for one draw call. Flags are cloth moved in the vertex shader, also one call.
import { THREE, U } from '../shared.js';
import { rng } from './tiles.js';

const COLS = 16,
  ROWS = 4;
const SHIRT = [
    '#c9402f',
    '#efece2',
    '#2f5f9e',
    '#e4b52a',
    '#2e353a',
    '#8fa0a8',
    '#d98b5f',
    '#3f7f56',
    '#ded8c8',
    '#123c4e',
    '#7a3550',
    '#5fa3b5',
  ],
  SKIN = ['#d9a583', '#a8704e', '#efc4a4', '#6b4631', '#c98f6c'],
  HAIR = ['#2a211c', '#5a3f2a', '#a97f4c', '#191919', '#8d8a86'];

function sprites(level) {
  const W = level > 1 ? 1024 : 512,
    c = document.createElement('canvas');
  c.width = W;
  c.height = W / 2;
  const g = c.getContext('2d', { willReadFrequently: true }),
    R = rng(3301),
    of = (a) => a[Math.floor(R() * a.length)];
  g.scale(W / 1024, W / 1024);
  g.lineCap = g.lineJoin = 'round';
  for (let k = 0; k < COLS * ROWS; k++) {
    const x = (k % COLS) * 64 + 32,
      y = Math.floor(k / COLS) * 128 + 128, // feet end of the cell
      up = k % 4 === 0 ? 2 : k % 4 === 1 ? 1 : 0, // arms in the air
      shirt = of(SHIRT),
      skin = of(SKIN),
      wide = 11 + R() * 3,
      lean = (R() - 0.5) * 3;
    const limb = (pts, w, col) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach(([a, b], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b)));
      g.stroke();
    };
    // legs, body, a darker side so that figures read as round
    limb(
      [
        [-5, -2],
        [-5, -32],
      ],
      10,
      of(['#2b3440', '#3d4a5c', '#6b6252', '#25282b']),
    );
    limb(
      [
        [5, -2],
        [5, -32],
      ],
      10,
      of(['#2b3440', '#3d4a5c', '#6b6252', '#25282b']),
    );
    g.fillStyle = shirt;
    g.beginPath();
    g.roundRect(x - wide + lean, y - 74, wide * 2, 44, 8);
    g.fill();
    if (R() < 0.3) {
      g.fillStyle = of(SHIRT);
      g.fillRect(x - wide + lean, y - 60, wide * 2, 8);
    }
    for (const s of [-1, 1]) {
      const a = up === 2 || (up === 1 && s > 0);
      if (a) {
        limb(
          [
            [s * (wide - 2) + lean, -70],
            [s * (wide + 7), -88],
          ],
          8,
          shirt,
        );
        limb(
          [
            [s * (wide + 7), -88],
            [s * (wide + 4), -106],
          ],
          6,
          skin,
        );
      } else {
        limb(
          [
            [s * (wide - 1) + lean, -69],
            [s * (wide + 2), -50],
          ],
          8,
          shirt,
        );
        limb(
          [
            [s * (wide + 2), -50],
            [s * (wide - 6), -40],
          ],
          6,
          skin,
        );
      }
    }
    g.fillStyle = 'rgba(0,0,0,.17)';
    g.fillRect(x + wide * 0.35 + lean, y - 72, wide * 0.65, 42);
    // head, hair or cap
    limb(
      [
        [lean, -76],
        [lean, -84],
      ],
      8,
      skin,
    );
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(x + lean, y - 90, 8.5, 10, 0, 0, 7);
    g.fill();
    const cap = R();
    g.fillStyle = cap < 0.45 ? of(SHIRT) : of(HAIR);
    g.beginPath();
    g.ellipse(x + lean, y - 93, 9.5, 9, 0, Math.PI, 0);
    g.fill();
    if (cap < 0.45) g.fillRect(x + lean - 10, y - 95, 20, 3.5);
    else if (cap > 0.8) g.fillRect(x + lean - 9.5, y - 94, 4, 15);
    if (up === 1 && k % 3 === 0) {
      // a small flag
      limb(
        [
          [wide + 4, -104],
          [wide + 6, -124],
        ],
        1.6,
        '#e9e7de',
      );
      g.fillStyle = of(['#f2c11d', '#c12a1d', '#1d5fa8', '#1b7f86']);
      g.fillRect(x + wide - 8, y - 125, 14, 9);
    }
  }
  // outside the figures the colour carries on, so that smaller mip levels do not get a pale rim
  const im = g.getImageData(0, 0, W, W / 2),
    d = im.data,
    out = new Uint8Array(d.length),
    H = W / 2;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4,
        q = ((H - 1 - y) * W + x) * 4;
      let k = o;
      if (d[o + 3] < 40)
        for (const [a, b] of [
          [2, 0],
          [-2, 0],
          [0, 2],
          [0, -2],
          [4, 2],
          [-4, 2],
        ]) {
          const X = Math.min(W - 1, Math.max(0, x + a)),
            Y = Math.min(H - 1, Math.max(0, y + b)),
            p = (Y * W + X) * 4;
          if (d[p + 3] > 200) {
            k = p;
            break;
          }
        }
      const none = d[k + 3] < 40;
      out[q] = none ? 70 : d[k];
      out[q + 1] = none ? 66 : d[k + 1];
      out[q + 2] = none ? 62 : d[k + 2];
      out[q + 3] = d[o + 3];
    }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export class People {
  constructor(q) {
    this.q = q;
    this.R = rng(777);
    this.lists = new Map();
    this.n = 0;
  }
  // in a kit's frame; y is what they stand on. calm people do not jump
  add(k, x, y, z, calm = false, group = 'loose') {
    this.at(k.ox + x * k.c + z * k.s, k.oy + y, k.oz - x * k.s + z * k.c, calm, group);
  }
  at(x, y, z, calm, group, shade = 1) {
    if (!this.lists.has(group)) this.lists.set(group, { p: [], a: [], c: [] });
    const l = this.lists.get(group),
      R = this.R,
      s = Math.floor(R() * COLS * ROWS),
      ph = Math.floor(R() * 256),
      sz = 0.92 + R() * 0.16,
      v = 228 + R() * 27,
      act = calm ? 0 : R() < 0.45 ? Math.floor(60 + R() * 195) : 0;
    for (let i = 0; i < 4; i++) {
      l.p.push(x, y, z);
      l.a.push(i, s, ph, act);
      l.c.push(v * shade * (0.96 + R() * 0.04), v * shade, v * shade, sz * 200);
    }
    this.n++;
  }
  meshes() {
    const tex = sprites(this.q.level),
      m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.42 });
    if (this.q.msaa) m.alphaToCoverage = true;
    m.addEventListener('dispose', () => tex.dispose());
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 who; attribute vec4 look; uniform float uTime; uniform vec3 uCam; varying vec3 vLook;',
        )
        .replace(
          '#include <uv_vertex>',
          `vec2 pc=vec2(who.x>.5&&who.x<2.5?1.:0.,who.x>1.5?1.:0.); vLook=look.rgb*look.rgb;
          vMapUv=(vec2(mod(who.y,${COLS}.),${ROWS - 1}.-floor(who.y/${COLS}.+.001))+vec2(.03+.94*pc.x,.015+.96*pc.y))/vec2(${COLS}.,${ROWS}.);`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 toC=uCam-position; toC.y=0.; toC=normalize(toC+vec3(1e-4,0.,0.)); vec3 objectNormal=normalize(toC+vec3(0.,.9,0.));',
        )
        .replace(
          '#include <begin_vertex>',
          `float ph=who.z*.0245, act=who.w/255., sc=look.a/200.*255.; vec3 rt=vec3(toC.z,0.,-toC.x);
          float hop=act*max(0.,sin(uTime*(5.+act*3.)+ph))*.16, sway=(.02+.05*act)*sin(uTime*(1.3+act*2.)+ph*3.)*pc.y;
          vec3 transformed=position+rt*((pc.x-.5)*.82*sc+sway)+vec3(0.,pc.y*1.72*sc+hop,0.);`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLook;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vLook;');
    };
    const out = [];
    for (const l of this.lists.values()) {
      const g = new THREE.BufferGeometry(),
        n = l.p.length / 12,
        I = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
      for (let i = 0; i < n; i++)
        I.set(
          [0, 1, 2, 0, 2, 3].map((v) => v + i * 4),
          i * 6,
        );
      g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n * 12).fill(90), 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(new Uint8Array(n * 8), 2));
      g.setAttribute('who', new THREE.BufferAttribute(new Uint8Array(l.a), 4));
      g.setAttribute('look', new THREE.BufferAttribute(new Uint8Array(l.c), 4, true));
      g.setIndex(new THREE.BufferAttribute(I, 1));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 2;
      const o = new THREE.Mesh(g, m);
      o.receiveShadow = true;
      o.userData.live = true;
      out.push(o);
    }
    if (!out.length) m.dispose();
    return out;
  }
}

// flags on poles, bunting between two points
export class Flags {
  constructor(kitFor) {
    this.p = [];
    this.c = [];
    this.w = [];
    this.kitFor = kitFor;
    this.n = 0;
  }
  tri(A, B, C, col, wa, wb, wc, ph) {
    const q = new THREE.Color(col);
    for (const [P, w] of [
      [A, wa],
      [B, wb],
      [C, wc],
    ]) {
      this.p.push(...P);
      this.c.push(q.r, q.g, q.b);
      this.w.push(w, ph);
    }
  }
  // pole in the kit, cloth in the flag mesh
  pole(k, x, y, z, h, a, b) {
    k.bar([x, y, z], [x, y + h, z], 0.09, '#e6e8e5');
    this.cloth(k.ox + x * k.c + z * k.s, k.oy + y + h - 0.05, k.oz - x * k.s + z * k.c, Math.min(2.6, h * 0.4), a, b);
  }
  // hangs from the top of a pole at x, z; streams along +x, a over b
  cloth(x, y, z, l, a, b) {
    const n = 6,
      H = l * 0.62,
      ph = this.n++ * 1.7;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 2; j++) {
        const u = i / n,
          v = (i + 1) / n,
          y0 = y - (H * (j + 1)) / 2,
          y1 = y - (H * j) / 2,
          P = (f, yy) => [x + f * l * 0.92, yy - f * f * 0.18 * l, z + f * l * 0.38],
          c = j ? b : a;
        this.tri(P(u, y0), P(v, y0), P(v, y1), c, u, v, v, ph);
        this.tri(P(u, y0), P(v, y1), P(u, y1), c, u, v, u, ph);
      }
  }
  // a string of pennants from A to B with some sag
  bunting(A, B, cols, sag = 0.6) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]),
      n = Math.max(4, Math.round(L / 0.55)),
      ph = this.n++ * 0.9,
      P = (f) => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f - Math.sin(f * Math.PI) * sag, A[2] + (B[2] - A[2]) * f];
    for (let i = 0; i < n; i++) {
      const a = P((i + 0.1) / n),
        b = P((i + 0.9) / n),
        c = P((i + 0.5) / n);
      c[1] -= 0.42;
      this.tri(c, b, a, cols[i % cols.length], 0.5, 0.06, 0.06, ph + i * 0.5);
    }
  }
  mesh() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('wave', new THREE.Float32BufferAttribute(this.w, 2));
    g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 wave; uniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          'vec3 transformed=position; float fw=uTime*6.-wave.x*7.+wave.y; transformed+=vec3(-.35*sin(fw),.12*cos(fw*1.3),sin(fw))*.3*wave.x;',
        );
    };
    const o = new THREE.Mesh(g, m);
    o.userData.live = true;
    return o;
  }
}
