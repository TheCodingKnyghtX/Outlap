import { buildTrack, WALL } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Car } from '../src/sim/car.js';
import { Controls } from '../src/sim/driver.js';
const t = buildTrack(TRACKS.kestrel),
  dt = 0.001;
const wt0 = t.wtL.slice();
const run = (id, name, wall, v, yaw, extra) => {
  t.wtL.fill(wall);
  const c = new Car(CARS[id], t, null, {}),
    k = new Controls(c, { autoGear: true });
  c.place(100, 5, v, yaw);
  if (extra) extra(c);
  let e0 = 0,
    maxG = 0,
    ev = {},
    firstV = 0,
    tHit = 0,
    rolls = 0,
    minUp = 1,
    maxPen = 0,
    maxY = 0,
    eMax = 0,
    vAfter = null,
    bad = false,
    det = [];
  for (let i = 0; i < 7000; i++) {
    k.update(dt, { mode: 'direct', delta: 0, throttle: 0, brake: i > 1500 ? 0.6 : 0 });
    c.step(dt);
    const g = c.wallF / c.m / 9.81;
    if (g > maxG) maxG = g;
    if (g > 0.5 && !tHit) tHit = i;
    if (tHit && i === tHit + 400) vAfter = c.speed;
    minUp = Math.min(minUp, c.R[4]);
    maxY = Math.max(maxY, c.pos[1] - t.y[c.loc.i] - c.spec.h);
    const L = c.loc;
    maxPen = Math.max(maxPen, L.lat - t.wallL[L.i], -L.lat - t.wallR[L.i]);
    for (const e of c.events.splice(0)) {
      ev[e.type] = (ev[e.type] || 0) + 1;
      if (e.type === 'detach') det.push(e.part + (e.wheel ?? ''));
    }
    if (!Number.isFinite(c.pos[0] + c.vel[1] + c.w[0])) {
      bad = true;
      break;
    }
  }
  const D = c.dmg;
  console.log(
    `${id.padEnd(8)}${name.padEnd(34)} peakG ${maxG.toFixed(0).padStart(4)} v+0.4s ${(vAfter ?? 0).toFixed(1).padStart(5)} final ${c.speed.toFixed(2).padStart(5)} up ${minUp.toFixed(2)}→${c.R[4].toFixed(2)} maxY ${maxY.toFixed(2)} cgpen ${maxPen.toFixed(2)} dmg F${D.front.toFixed(2)} R${D.rear.toFixed(2)} L${D.left.toFixed(2)} Ri${D.right.toFixed(2)} crushMax ${Math.max(...c.hull.map((h) => h.c)).toFixed(2)} bend ${c.wheels.map((w) => (w.bend * 57.3).toFixed(0)).join('/')} det ${det.join(',')} ${bad ? 'NaN!!' : ''}`,
  );
};
for (const id of ['gt', 'formula', 'club']) {
  run(id, 'light tap concrete 5 m/s 20deg', WALL.CONCRETE, 5, 0.35);
  run(id, 'glance armco 50 m/s 8deg', WALL.ARMCO, 50, 0.14);
  run(id, 'glance concrete 60 m/s 15deg', WALL.CONCRETE, 60, 0.26);
  run(id, 'armco 40 m/s 45deg', WALL.ARMCO, 40, 0.785);
  run(id, 'tyre wall head-on 40 m/s', WALL.TYRE, 40, 1.57);
  run(id, 'concrete head-on 28 m/s', WALL.CONCRETE, 28, 1.57);
  run(id, 'concrete head-on 60 m/s', WALL.CONCRETE, 60, 1.57);
  run(id, 'reverse into concrete 25 m/s', WALL.CONCRETE, -25, -1.57);
  run(id, 'barrel roll 30 m/s', WALL.ARMCO, 30, 0, (c) => {
    c.vel[1] = 5;
    c.w[2] = 6;
  });
}
