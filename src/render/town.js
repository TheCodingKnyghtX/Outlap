// Marrow Bay: the harbour town, the sea, boats and quay.
// ctx comes from world.js:
//   t track, N samples, L length, q quality, at(s) sample index, T(x, z) land height, near(x, z) [distance, sample]
//   clear(x, z, m) true when m metres clear of every barrier, keepOut(x, z) pits and stands, isSea(x, z, d, i)
//   st: push vertex-coloured solids here, they become one draw call. put(geo, s, lat, yaw, f) places one by track position
import { THREE, U, mix, rnd, merge, tint, box, cyl } from './shared.js';
import { Kit } from './town/kit.js';
import { Plan, layStreets } from './town/streets.js';
import { place, draw, beamMesh } from './town/landmarks.js';
import { lampPosts, trees } from './town/dress.js';

const SECTORS = 16;
export function buildTown(ctx) {
  const { t, N, L, q, root, at, T, seaR, M4, Q, V, S1, Y, st } = ctx;
  const lamps = (ctx.lamps ||= []),
    bulbs = ctx.bulbs,
    mat = ctx.tiles,
    kits = [],
    fars = [];
  // one mesh per stretch of road, so that what lies behind you is not drawn; the hillside is split by direction
  const kitFor = (s) => {
    const n = Math.min(SECTORS - 1, Math.floor(((((s % L) + L) % L) / L) * SECTORS));
    if (!kits[n]) {
      kits[n] = new Kit(q.level > 0 ? 12000 : 2000);
      kits[n].lamps = lamps;
    }
    return kits[n];
  };
  const mx = (ctx.bx0 + ctx.bx1) / 2,
    mz = (ctx.bz0 + ctx.bz1) / 2;
  const farKit = (x, z) => (fars[Math.floor((Math.atan2(x - mx, z - mz) / Math.PI + 1) * 2.999)] ||= new Kit(2000));
  const plan = new Plan(),
    marks = place(ctx, plan),
    alone = {};
  // landmarks you see from far away: by quarter, so that they do not drag a whole street with them
  const own = (name) => {
    const k = (alone[name] ||= new Kit(3000));
    k.lamps = lamps;
    return k;
  };
  const stats = layStreets(ctx, plan, kitFor, farKit);
  lampPosts(ctx, kitFor, bulbs);
  trees(ctx, plan, kitFor, farKit);
  let ymin = 1e9;
  for (let i = 0; i < N; i++) ymin = Math.min(ymin, t.y[i]);
  const beams = draw(ctx, marks, kitFor, own, bulbs, ymin - 3.2);
  if (beams.length && (ctx.night || q.level > 0)) root.add(beamMesh(...beams));
  for (const list of [kits, fars, Object.values(alone)])
    for (const k of list) {
      if (!k) continue;
      const m = k.mesh(mat);
      m.castShadow = q.level > 0;
      m.receiveShadow = true;
      root.add(m);
      stats.tris = (stats.tris || 0) + k.tris;
    }
  stats.marks = marks.filter((e) => e.x).map((e) => [e.name, Math.round(e.x), Math.round(e.z)].join(' '));
  root.userData.town = stats;
  // sea
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 6000),
    new THREE.MeshStandardMaterial({
      color: '#1d4350',
      roughness: 0.16,
      metalness: 0.1,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = ymin - 3.2;
  sea.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWp; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uCam;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{ vec2 p=vWp.xz; float t=uTime; vec2 a=texture2D(uNoise,p*.021+vec2(t*.006,t*.004)).gb-.5, b=texture2D(uNoise,p*.063-vec2(t*.011,-t*.006)).gb-.5; float f=1./(1.+distance(uCam,vWp)*.004); normal=normalize(normal+(viewMatrix*vec4((a.x+b.x)*.5*f,0.,(a.y+b.y)*.5*f,0.)).xyz); }`,
      );
  };
  root.add(sea);
  // boats and quay furniture
  for (let k = 0; k < 46; k++) {
    const s = mix(seaR[0] + 60, seaR[1] - 60, rnd()),
      i = at(s),
      lat = -(t.wallR[i] + 34 + rnd() * rnd() * 150),
      x = t.x[i] + t.tz[i] * lat,
      z = t.z[i] - t.tx[i] * lat,
      l = 8 + rnd() * 18;
    const hull = new THREE.BoxGeometry(l * 0.26, l * 0.16, l, 2, 1, 6),
      P = hull.attributes.position;
    for (let a = 0; a < P.count; a++) {
      const zz = P.getZ(a) / l + 0.5;
      P.setX(a, P.getX(a) * (zz > 0.5 ? 1 - (zz - 0.5) * 1.7 : 1) * (P.getY(a) < 0 ? 0.7 : 1));
    }
    hull.computeVertexNormals();
    tint(hull, ['#f2f1ec', '#e9ebea', '#1f3b57', '#f2f1ec'][k % 4]);
    const parts = [
      hull,
      box(l * 0.2, l * 0.09, l * 0.4, 0, l * 0.12, -l * 0.06, '#f6f5f0'),
      box(l * 0.18, l * 0.04, l * 0.3, 0, l * 0.13, -l * 0.02, '#22333c'),
    ];
    if (k % 3 === 0) parts.push(cyl(0.06, 0.08, l * 0.95, 5, 0, l * 0.5, 0, '#d5d8d9'));
    const g = merge(parts);
    V.set(x, sea.position.y + l * 0.05, z);
    Q.setFromAxisAngle(Y, rnd() * 6.28);
    M4.compose(V, Q, S1);
    g.applyMatrix4(M4);
    st.push(g);
  }
}
