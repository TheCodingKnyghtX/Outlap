import { buildTrack, speedProfile } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { createRequire } from 'module';
const sharp = createRequire('/opt/npm-tools/node_modules/')('sharp');
for (const id of process.argv[2] ? [process.argv[2]] : Object.keys(TRACKS)) {
  const t0 = performance.now();
  const t = buildTrack(TRACKS[id]);
  const t1 = performance.now();
  const minx = Math.min(...t.x) - 60,
    maxx = Math.max(...t.x) + 60,
    minz = Math.min(...t.z) - 60,
    maxz = Math.max(...t.z) + 60;
  const poly = (f, st = 4) => {
    let s = '';
    for (let i = 0; i < t.N; i += st) {
      const l = f(i);
      s += `${(t.x[i] + t.tz[i] * l).toFixed(1)},${(t.z[i] - t.tx[i] * l).toFixed(1)} `;
    }
    return s;
  };
  let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minx} ${minz} ${maxx - minx} ${maxz - minz}" width="1400"><rect x="${minx}" y="${minz}" width="100%" height="100%" fill="#eef"/>`;
  g += `<polygon points="${poly((i) => t.wallL[i])}" fill="none" stroke="#a33" stroke-width="1"/><polygon points="${poly((i) => -t.wallR[i])}" fill="none" stroke="#33a" stroke-width="1"/>`;
  g += `<polygon points="${poly((i) => t.hwL[i], 2)}" fill="none" stroke="#111" stroke-width="1"/><polygon points="${poly((i) => -t.hwR[i], 2)}" fill="none" stroke="#111" stroke-width="1"/>`;
  let pp = '';
  for (let i = 0; i < t.N; i++) {
    const j = ((i + t.N / 2) | 0) % t.N;
    if (t.pit.center[j]) pp += `${t.x[j] + t.tz[j] * t.pit.center[j]},${t.z[j] - t.tx[j] * t.pit.center[j]} `;
  }
  g += `<polyline points="${pp}" fill="none" stroke="#c70" stroke-width="3"/>`;
  const l = t.line;
  let q = '';
  for (let i = 0; i < l.n; i++) q += `${l.x[i]},${l.z[i]} `;
  g += `<polygon points="${q}" fill="none" stroke="#0a0" stroke-width="1"/>`;
  for (const c of t.corners) {
    const i = Math.round(c.mid / t.ds) % t.N;
    g += `<text x="${t.x[i] + 14}" y="${t.z[i]}" font-size="20">${c.n} ${c.name}</text>`;
  }
  g += `<circle cx="${t.x[0]}" cy="${t.z[0]}" r="6" fill="red"/></svg>`;
  await sharp(Buffer.from(g)).png().toFile(`out/${id}.png`);
  const sp = speedProfile(t, {
    mass: 1400,
    CLA: 3,
    CDA: 1.2,
    muLat: 1.45,
    muLong: 1.4,
    brakeMax: 25,
    power: 390e3,
    vmax: 80,
    driveShare: 0.62,
  });
  let mx = 0,
    mk = 0;
  for (let i = 0; i < l.n; i++) {
    mx = Math.max(mx, l.k[i]);
    mk = Math.min(mk, l.k[i]);
  }
  let sl = 0;
  for (let i = 0; i < t.N; i++) sl = Math.max(sl, Math.abs(t.slopeY[i]));
  console.log(
    id,
    'L',
    t.length.toFixed(0),
    'build ms',
    (t1 - t0).toFixed(0),
    'est lap',
    sp.time.toFixed(1),
    'vmin/max',
    (Math.min(...sp.v) * 3.6).toFixed(0),
    (Math.max(...sp.v) * 3.6).toFixed(0),
    'max slope',
    sl.toFixed(3),
    'min radius',
    (1 / Math.max(mx, -mk)).toFixed(1),
    'auto',
    t.def.segments.map((s) => (s.auto ? 'x' : '')).join(''),
  );
  console.log(t.corners.map((c) => `${c.n}:${c.name} ${c.left ? 'L' : 'R'}${c.a.toFixed(0)} s${c.s0.toFixed(0)}`).join(' | '));
  for (const isl of t.islands) console.log('pit wall', isl, 'pit', t.pit.s0, t.pit.s3);
}
