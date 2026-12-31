// Pit building, start gantry, grandstands, footbridge: puts together the pieces in town/.
// ctx comes from world.js:
//   t track, N samples, L length, q quality, at(s) sample index, T(x, z) land height, near(x, z) [distance, sample]
//   clear(x, z, m) true when m metres clear of every barrier, keepOut(x, z) pits and stands, isSea(x, z, d, i)
//   st: push vertex-coloured solids here, they become one draw call. put(geo, s, lat, yaw, f) places one by track position
import { THREE, canvasTex, merge } from './shared.js';
import { townMaterial, PIT_LAYERS } from './town/tiles.js';
import { Kit, Bulbs } from './town/kit.js';
import { People, Flags } from './town/people.js';
import { buildPits } from './town/pits.js';
import { buildStand, buildGantry, buildBridge } from './town/stands.js';

// sponsor boards on structures, one mesh, with the same prints as the boards along the barriers
class Boards {
  constructor(ctx) {
    this.ctx = ctx;
    this.list = [];
    this.n = 0;
  }
  put(w, h, x, y, z, yaw) {
    const g = this.ctx.adGeo(this.n++ % 8, w, h);
    g.rotateY(yaw);
    g.translate(x, y, z);
    this.list.push(g);
  }
  // upright board from a to b along the road, facing it
  between(a, b, h, sg) {
    const w = Math.hypot(b[0] - a[0], b[2] - a[2]),
      fx = (b[0] - a[0]) / w,
      fz = (b[2] - a[2]) / w;
    this.put(Math.min(w, h * 8), h, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(-sg * fz, sg * fx));
  }
  // boards in a kit's frame at the given x positions, facing z
  at(k, xs, y, z, w, h) {
    for (const x of xs) this.put(w, h, k.ox + x * k.c + z * k.s, k.oy + y, k.oz - x * k.s + z * k.c, k.yaw);
  }
  mesh() {
    return this.list.length ? new THREE.Mesh(merge(this.list), this.ctx.adM) : null;
  }
}

export function buildPitsAndGantry(ctx) {
  const { t, night, root, street, q } = ctx;
  // one material for the pits and the town; a circuit without a town paints only what the pits need
  const mat = (ctx.tiles = townMaterial(q, street ? undefined : PIT_LAYERS)),
    bulbs = (ctx.bulbs = new Bulbs(night)),
    people = (ctx.people = new People(q)),
    flags = (ctx.flags = new Flags()),
    boards = (ctx.boards = new Boards(ctx)),
    k = (ctx.iron = new Kit(4000));
  k.lamps = ctx.lamps;
  buildPits(ctx, mat, bulbs, people, flags);
  const { y } = buildGantry(ctx, k, bulbs);
  const tx = canvasTex(1024, 128, (g) => {
    g.fillStyle = '#17242b';
    g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#f2c11d';
    g.font = '800 96px Archivo, Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t.def.name.toUpperCase(), 512, 70);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(10.4, 1.3),
    new THREE.MeshStandardMaterial({
      map: tx,
      roughness: 0.6,
      emissive: '#fff',
      emissiveMap: tx,
      emissiveIntensity: night ? 0.8 : 0.05,
    }),
  );
  m.position.set(k.ox, k.oy + y, k.oz);
  m.rotation.y = k.yaw;
  m.translateZ(0.22);
  root.add(m);
}

export function buildStands(ctx) {
  const { t, street, root, tiles, bulbs, people, flags, boards, iron, q } = ctx,
    stand = (s, sg, len, rows, back) => buildStand(ctx, tiles, people, flags, boards, { s, sg, len, rows, back });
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
  buildBridge(ctx, iron, bulbs, flags, boards, street ? t.corners[6].s1 + 300 : t.corners[8].s1 + 110);
  const m = iron.mesh(tiles);
  m.castShadow = q.level > 0;
  m.receiveShadow = true;
  root.add(m);
}
// after the town has added its own people, flags and lanterns
export function finishStructures(ctx) {
  const { root, bulbs, people, flags, boards } = ctx;
  for (const m of [bulbs.mesh(), flags.mesh(), boards.mesh(), ...people.meshes()]) if (m) root.add(m);
}
