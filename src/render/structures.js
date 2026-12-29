// Pit building, start gantry, grandstands, footbridge.
// ctx comes from world.js:
//   t track, N samples, L length, q quality, at(s) sample index, T(x, z) land height, near(x, z) [distance, sample]
//   clear(x, z, m) true when m metres clear of every barrier, keepOut(x, z) pits and stands, isSea(x, z, d, i)
//   st: push vertex-coloured solids here, they become one draw call. put(geo, s, lat, yaw, f) places one by track position
import { THREE, rnd, canvasTex, merge, box } from './shared.js';

export function buildPitsAndGantry(ctx) {
  const { t, night, root, at, M4, put, place, glass } = ctx;
  {
    // pit building
    const p = t.pit,
      s0 = p.s1 + 14,
      s1 = p.s2 - 10,
      n = Math.floor((s1 - s0) / 13.5),
      sd = p.side,
      D = p.garageD;
    const ga = canvasTex(256, 128, (g) => {
      g.fillStyle = '#e9e8e2';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#15191c';
      g.fillRect(14, 22, 228, 106);
      const gr = g.createLinearGradient(0, 22, 0, 128);
      gr.addColorStop(0, '#dfe9ee');
      gr.addColorStop(0.12, '#5d6a72');
      gr.addColorStop(1, '#262c30');
      g.fillStyle = gr;
      g.fillRect(22, 28, 212, 100);
      g.fillStyle = '#3a444b';
      for (let k = 0; k < 6; k++) g.fillRect(30 + k * 34, 64 + (k % 2) * 8, 26, 64);
      g.fillStyle = '#b92a1e';
      g.fillRect(36, 84, 20, 44);
      g.fillStyle = '#f0c419';
      g.fillRect(184, 92, 30, 36);
      g.fillStyle = '#f6fbff';
      for (let k = 0; k < 4; k++) g.fillRect(34 + k * 52, 32, 34, 4);
    });
    const gm = new THREE.MeshStandardMaterial({
        map: ga,
        roughness: 0.8,
        emissive: '#fff',
        emissiveMap: ga,
        emissiveIntensity: night ? 0.55 : 0.12,
      }),
      gg = [];
    for (let k = 0; k < n; k++) {
      const s = s0 + (k + 0.5) * 13.5,
        g = new THREE.PlaneGeometry(13.5, 4.2);
      g.rotateY(sd > 0 ? -Math.PI / 2 : Math.PI / 2);
      g.translate(0, 2.1, 0);
      place(at(s), sd * (D + 0.35), 0);
      g.applyMatrix4(M4);
      gg.push(g);
      put(box(12, 0.5, 13.5, sd * 6, 4.45, 0, '#e4e2da'), s, sd * (D - 0.6));
      put(box(9.4, 3.2, 13.5, sd * 6.6, 6.3, 0, '#c9cbc8'), s, sd * (D + 1));
      put(box(14.5, 0.35, 13.5, sd * 5.2, 8.15, 0, '#f0efe9'), s, sd * (D - 0.6));
      put(box(0.3, 4.4, 0.4, 0, 2.2, 6.75, '#d5d3ca'), s, sd * (D + 0.25));
      const w = new THREE.PlaneGeometry(12.9, 2.2);
      w.rotateY(sd > 0 ? -Math.PI / 2 : Math.PI / 2);
      w.translate(sd * 1.86, 6.4, 0);
      place(at(s), sd * (D + 1), 0);
      w.applyMatrix4(M4);
      glass.push(w);
    }
    const m = new THREE.Mesh(merge(gg), gm);
    m.receiveShadow = true;
    root.add(m);
    put(box(0.5, 13, 0.5, 0, 6.5, 0, '#e4e2da'), 4, sd * (D + 3)); // timing tower
    put(box(3.2, 9, 3.2, 0, 13.5, 0, '#20303a'), 4, sd * (D + 4));
  }
  {
    // start gantry
    const h = t.hwL[0] + 1.6;
    for (const sg of [1, -1]) put(box(0.55, 6.6, 0.55, 0, 3.3, 0, '#39434a'), 3, sg * h);
    put(box(h * 2 + 0.6, 1.5, 0.7, 0, 6.3, 0, '#20303a'), 3, 0);
    put(box(2.6, 0.8, 0.5, 0, 5.15, -0.1, '#101315'), 3, 0);
    const lg = [];
    for (let k = 0; k < 5; k++) {
      const g = new THREE.CircleGeometry(0.17, 16);
      g.rotateY(Math.PI);
      g.translate(-0.96 + k * 0.48, 5.15, -0.37);
      place(at(3), 0, 0);
      g.applyMatrix4(M4);
      lg.push(g);
    }
    root.add(new THREE.Mesh(merge(lg), new THREE.MeshBasicMaterial({ color: '#2bd06a' })));
    const tx = canvasTex(1024, 128, (g) => {
      g.fillStyle = '#20303a';
      g.fillRect(0, 0, 1024, 128);
      g.fillStyle = '#f0c419';
      g.font = '800 92px Archivo, Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t.def.name, 512, 70);
    });
    const g = new THREE.PlaneGeometry(9.5, 1.2);
    g.rotateY(Math.PI);
    g.translate(0, 6.3, -0.36);
    place(at(3), 0, 0);
    g.applyMatrix4(M4);
    root.add(
      new THREE.Mesh(
        g,
        new THREE.MeshStandardMaterial({
          map: tx,
          roughness: 0.6,
          emissive: '#fff',
          emissiveMap: tx,
          emissiveIntensity: night ? 0.6 : 0.05,
        }),
      ),
    );
  }
}

export function buildStands(ctx) {
  const {
    t,
    N,
    L,
    q,
    night,
    street,
    root,
    at,
    wpos,
    yawAt,
    T,
    near,
    fbm,
    isSea,
    clear,
    keepOut,
    blocks,
    bx0,
    bx1,
    bz0,
    bz1,
    seaR,
    M4,
    Q,
    V,
    S1,
    Y,
    st,
    put,
    place,
    inst,
    chunked,
    glass,
    adGeo,
    adM,
    prof,
  } = ctx;
  // grandstands
  const crowd = canvasTex(
    512,
    256,
    (g, w, h) => {
      g.fillStyle = '#4b5359';
      g.fillRect(0, 0, w, h);
      const P = ['#c9402f', '#e6e2d6', '#2f5f9e', '#e4b52a', '#3b4045', '#7f8f98', '#d98b5f', '#4f7f56', '#ded8c8'];
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 64; x++) {
          if (rnd() < 0.16) continue;
          const px = x * 8 + rnd() * 3,
            py = y * 16;
          g.fillStyle = P[Math.floor(rnd() * P.length)];
          g.fillRect(px, py + 7, 6, 9);
          g.fillStyle = ['#c69474', '#8d5f43', '#e0b394', '#5b3c2b'][Math.floor(rnd() * 4)];
          g.beginPath();
          g.arc(px + 3, py + 4.4, 2.7, 0, 7);
          g.fill();
        }
    },
    { repeat: true },
  );
  const crM = new THREE.MeshStandardMaterial({ map: crowd, roughness: 0.95 }),
    cr = [];
  const stand = (s, sg, len, rows, back) => {
    const n = Math.round(len / 12),
      i = at(s),
      W = sg > 0 ? t.wallL : t.wallR,
      D = W[i] + back;
    // the town keeps its houses behind the stands
    (ctx.taken ||= []).push({ s, sg, half: len / 2 + 4, depth: back + rows + 5.5 });
    for (let k = 0; k < n; k++) {
      const gap = 12 / Math.max(1, 1 + Math.abs(t.k[at(s + 20)]) * (D + rows * 0.5)),
        q = s + (k - (n - 1) / 2) * gap,
        w0 = (sg > 0 ? t.wallL : t.wallR)[at(q)] + back,
        lat = sg * Math.max(D, w0);
      put(box(rows * 0.9 + 1, 1.6, 12, sg * (rows * 0.45), 0.6, 0, '#8d9498'), q, lat);
      const g = new THREE.PlaneGeometry(12, rows * 1.02, 1, 1);
      const u = g.attributes.uv;
      for (let a = 0; a < u.count; a++) {
        u.setX(a, u.getX(a) * 0.38 + k * 0.17);
        u.setY(a, (u.getY(a) * rows) / 16);
      }
      g.rotateX(-1.02);
      g.rotateY(sg > 0 ? -Math.PI / 2 : Math.PI / 2);
      g.translate(sg * rows * 0.44, 1.4 + rows * 0.27, 0);
      place(at(q), lat, 0);
      g.applyMatrix4(M4);
      cr.push(g);
      put(box(rows * 1.0 + 2.5, 0.25, 12, sg * (rows * 0.5 - 0.4), rows * 0.62 + 4.6, 0, k % 2 ? '#e9e7df' : '#dfddd4'), q, lat);
      put(box(0.35, rows * 0.62 + 4.6, 0.35, sg * (rows * 0.95), (rows * 0.62 + 4.6) / 2, 5.8, '#5e676d'), q, lat);
      put(box(0.4, rows * 0.55 + 2, 12, sg * (rows * 0.95 + 0.3), rows * 0.28 + 1, 0, '#767e83'), q, lat);
    }
  };
  if (!street) {
    stand(-120, -t.pit.side, 132, 13, 4.5);
    stand(120, -t.pit.side, 156, 13, 4.5);
    const c1 = t.corners[0],
      c10 = t.corners[9],
      c5 = t.corners[4];
    stand(c1.s0 + 34, 1, 60, 11, 6);
    stand(c10.s0 + 90, 1, 72, 9, 7);
    stand(c5.s0 - 70, 1, 48, 8, 5);
  } else {
    stand(-150, -1, 84, 10, 4);
    stand(40, -1, 96, 10, 4);
    stand(t.corners[6].s1 + 110, 1, 96, 9, 4);
  }
  if (cr.length) {
    const m = new THREE.Mesh(merge(cr), crM);
    m.receiveShadow = true;
    root.add(m);
  }

  // footbridge
  const bridge = (s) => {
    const i = at(s),
      a = t.wallL[i] + 1.8,
      b = t.wallR[i] + 1.8,
      w = a + b;
    put(box(w + 3, 0.4, 3, (a - b) / 2, 6.0, 0, '#d9d7ce'), s, 0);
    put(box(w + 3, 1.15, 0.12, (a - b) / 2, 6.75, -1.45, '#20303a'), s, 0);
    put(box(w + 3, 1.15, 0.12, (a - b) / 2, 6.75, 1.45, '#20303a'), s, 0);
    for (const x of [a, -b]) put(box(1, 6, 2.4, x, 3, 0, '#b9bab4'), s, 0);
    for (let k = -1; k < 2; k++) {
      const g = adGeo((k + 9) % 8, 8, 1);
      g.rotateY(Math.PI);
      g.translate(k * 9, 6.75, -1.53);
      place(i, 0, 0);
      g.applyMatrix4(M4);
      const m = new THREE.Mesh(g, adM);
      root.add(m);
    }
  };
  bridge(street ? t.corners[6].s1 + 300 : t.corners[8].s1 + 110);
}
