// Everything the driver sees and touches. This file puts the pieces of each car together; the pieces are in
//   trim.js (material and cabin light), cabin_kit.js (parts), cabin.js (pillars, roof, doors), cabin_gt.js, hands.js, dash.js.
// Units are metres in the car's own mesh space. `out` carries what the game reads:
//   eye, steer (group that turns), dash (live screen), driver, head, cabin { pose, live, u }, redress(livery)
import { THREE, U, clamp } from '../shared.js';
import { at } from './geo.js';
import { helmetGeo, dress, HELMET } from '../skin.js';
import { trimMat, cabinUniforms, setWindows } from './trim.js';
import { Kit, Atlas, shadeBaker, repaintLooks, lod, frame } from './cabin_kit.js';
import { windowsOf, hull } from './cabin.js';
import { gtCabin, gtWheel, GT_GRIP, L as LAMP } from './cabin_gt.js';
import { hub, singleSeat, butterfly, roadCabin, roadWheel, stick, F_GRIP } from './cabin_sport.js';
import { Hands } from './hands.js';
import { drawDash, screenMesh, racePage, roadPage, shiftLights } from './dash.js';
export { drawDash };

const helmetLook = (L) => {
  const o = [];
  o[HELMET.shell] = [L.b, 0.3];
  o[HELMET.band] = [L.a, 0.3];
  o[HELMET.visor] = ['#0b0d0f', 0.06, 0.7];
  o[HELMET.trim] = [L.a, 0.4];
  o[HELMET.dark] = ['#0c0d0e', 0.8];
  o[HELMET.metal] = ['#9aa0a4', 0.35, 0.9];
  return o;
};
const mesh = (g, m, to) => {
  const k = new THREE.Mesh(g, m);
  k.castShadow = false;
  to.add(k);
  return k;
};
// materials and uniforms every car's cabin starts from
function start({ out, M, closed, level }) {
  const u = cabinUniforms(),
    atlas = new Atlas(level > 0 ? 1024 : 512);
  lod.k = [0.26, 0.75][level] ?? 1;
  M.trim = trimMat({ cabin: u, closed, level });
  M.print = trimMat({
    cabin: u,
    closed,
    level: Math.min(level, 1),
    map: atlas.tx,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  M.print.addEventListener('dispose', () => atlas.tx.dispose());
  const inv = new THREE.Matrix4();
  out.cabin = { u, atlas, looks: [], parts: [], live: null };
  // called at the end of Game.view: everything that moves with the driver's hands, and light that depends on where the car is
  out.cabin.pose = (G, c, inside, input) => {
    const cfg = G.cfg,
      show = !(inside && cfg.hideWheel);
    out.steer.visible = show;
    if (out.hands) out.hands.g.visible = show && !(inside && cfg.hideHands);
    // delta is positive to the left; seen from the seat a positive turn about the column is to the right, so it is negated
    const rot = inside && c ? -Math.max(-8, Math.min(8, c.delta * out.spec.steer.ratio * (input.mode === 'wheel' ? 1 : 0.62))) : 0;
    out.steer.rotation.z = rot;
    out.cabin.move?.(G, c, inside);
    if (out.hands?.g.visible) out.hands.pose(rot, out.cabin.reach, out.cabin.target);
    u.uCarInv.value.copy(inv.copy(out.root.matrixWorld).invert());
    if (G.sky?.dir) u.uSunW.value.copy(G.sky.dir);
  };
}
function finishKit(out, K, M, to, bake, matrix) {
  const add = (list, m) => {
    if (!list.length) return null;
    const g = Kit.finish(list, bake && ((q) => bake(q, matrix)));
    out.cabin.looks.push(g);
    return mesh(g, m, to);
  };
  const a = add(K.trim, M.trim),
    b = add(K.print, M.print);
  if (b) b.renderOrder = 2;
  return [a, b];
}
// steering group: `sg` stays with the column, `sw` turns. Parts laid out in a wheel frame (x right, y up, z to the driver) hang on `turn`.
function column(out, interior) {
  const sg = new THREE.Group(),
    sw = new THREE.Group(),
    turn = new THREE.Group(),
    still = new THREE.Group();
  sg.position.set(...out.wheelPos);
  sg.rotation.x = out.wheelTilt;
  turn.rotation.y = still.rotation.y = Math.PI;
  sw.add(turn);
  sg.add(sw, still);
  interior.add(sg);
  sg.updateMatrixWorld(true);
  out.steer = sw;
  return {
    sg,
    turn,
    still,
    matrix: new THREE.Matrix4()
      .makeRotationX(out.wheelTilt)
      .setPosition(...out.wheelPos)
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI)),
  };
}

export function coupeCockpit(o) {
  start({ ...o, closed: true });
  (o.gt ? gtCockpit : clubCockpit)(o);
}
function gtCockpit({ out, M, D, interior, cab, level }) {
  const hi = level > 0,
    eye = D.eye,
    u = out.cabin.u,
    Q = new Kit(out.cabin.atlas),
    W = new Kit(out.cabin.atlas),
    F = new Kit(out.cabin.atlas),
    pads = [];
  setWindows(u, windowsOf(cab));
  out.eye = eye;
  out.wheelPos = [eye[0], 0.733, 0.205];
  out.wheelTilt = -0.3;
  gtCabin({ Q, shape: cab, eye, hi, number: out.number || '27' });
  gtWheel({
    W,
    F,
    hi,
    paddle: (s) => {
      const P = new Kit(out.cabin.atlas);
      pads.push([s, P]);
      return P;
    },
  });
  const bake = shadeBaker([...Q.trim, ...hull(cab)], hi ? {} : { cell: 0.045, rays: 8 });
  finishKit(out, Q, M, interior, bake);
  const col = column(out, interior);
  finishKit(out, W, M, col.turn, bake, col.matrix);
  finishKit(out, F, M, col.still, bake, col.matrix);
  fitPaddles(out, M, col, pads, bake);
  const scr = screenMesh(0.186, 0.0745, 640, 256);
  const S = scr.m;
  S.applyMatrix4(frame([eye[0], 0.866, 0.262], 0, 0.1).multiply(new THREE.Matrix4().makeTranslation(0, -0.0085, 0.0004)));
  interior.add(S);
  M.screen = S.material;
  out.dash = { ...scr, page: (d, s) => racePage(d, s, 'CORVANE 54') };
  u.uSpill.value.set(eye[0], 0.87, 0.2, 0);
  out.cabin.live = (s, G) => {
    const l = u.uLamp.value,
      night = U.uNight.value;
    shiftLights(l, s.f);
    l[LAMP.abs] = s.abs ? 2.4 : 0.05;
    l[LAMP.tc] = s.tc ? 2.4 : 0.05;
    l[LAMP.pit] = s.pit ? 2.6 : 0.05;
    l[LAMP.fuel] = s.low ? 2.4 : 0.05;
    l[LAMP.temp] = s.temp > 118 ? 2.6 : 0.05;
    l[LAMP.eng] = s.eng ? 2.6 : 0.05;
    const on = !!G.lights;
    l[LAMP.lights] = on ? 2.4 : 0.08;
    l[LAMP.rain] = l[LAMP.wiper] = U.uRain.value > 0.05 ? 2.4 : 0.08;
    u.uBack.value = night ? 0.62 : on ? 0.35 : 0;
    u.uSpill.value.w = night ? 0.05 : 0;
  };
}

function fitPaddles(out, M, col, pads, bake) {
  // paddles sit behind the plate and click when a gear goes in
  const paddles = pads.map(([s, P]) => {
    const g = new THREE.Group();
    g.position.z = -0.03;
    col.turn.add(g);
    finishKit(out, P, M, g, bake, col.matrix);
    return { s, g, t: 0 };
  });
  let last = null;
  out.cabin.move = (G, c) => {
    const g = c?.gearTarget ?? 0;
    if (last === null) last = g;
    if (g !== last) {
      const up = g > last;
      for (const p of paddles) if (p.s > 0 === up) p.t = 1;
      last = g;
    }
    for (const p of paddles) {
      p.t = Math.max(0, p.t - (G.dt || 0.016) * 7);
      p.g.rotation.y = p.s * -0.09 * Math.sin(Math.min(1, p.t * 1.4) * Math.PI);
    }
  };
}
function clubCockpit({ out, M, D, Hf, interior, cab, level }) {
  const hi = level > 0,
    { atlas, u } = out.cabin,
    eye = D.eye,
    cluster = [eye[0], Hf(D.dash) + 0.002, D.dash - 0.122],
    base = [0.044, 0.592, 0.085],
    Q = new Kit(atlas),
    W = new Kit(atlas),
    F = new Kit(atlas),
    K = new Kit(atlas);
  setWindows(u, windowsOf(cab));
  out.eye = eye;
  out.wheelPos = [eye[0], 0.728, 0.199];
  out.wheelTilt = -0.34;
  roadCabin(Q, cab, eye, hi, cluster, base);
  roadWheel(W, hi);
  hub(F, hi);
  stick(K, hi);
  const bake = hi && shadeBaker([...Q.trim, ...hull(cab)]),
    col = column(out, interior);
  finishKit(out, Q, M, interior, bake);
  finishKit(out, W, M, col.turn, bake, col.matrix);
  finishKit(out, F, M, col.still, bake, col.matrix);
  const lv = (out.lever = new THREE.Group());
  lv.position.set(...base);
  interior.add(lv);
  finishKit(out, K, M, lv);
  const scr = screenMesh(0.358, 0.114, 896, 286);
  scr.m.applyMatrix4(frame(cluster, 0, 0.11).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.002)));
  interior.add(scr.m);
  M.screen = scr.m.material;
  out.dash = { ...scr, page: roadPage };
  u.uSpill.value.set(...cluster, 0);
  u.uSpillC.value.set('#ffb25d');
  out.cabin.live = (_, G) => {
    u.uBack.value = U.uNight.value ? 0.68 : G.lights ? 0.25 : 0;
    u.uSpill.value.w = U.uNight.value ? 0.07 : 0;
  };
  // Move through neutral before crossing the gate. Replay exposes the same shift fraction.
  const target = (out.cabin.target = new THREE.Vector3()),
    row = (g) => (g === 0 ? 0 : g > 0 && g % 2 ? 0.21 : -0.21),
    slot = (g) => (g === 0 ? 0 : g < 0 ? 0.35 : Math.floor((g - 1) / 2) * 0.18 - 0.18);
  out.cabin.move = (_, c) => {
    const from = c?.lever?.from ?? c?.gear ?? 0,
      to = c?.lever?.to ?? from,
      p = c?.lever?.p ?? 1,
      v = clamp((p - 0.34) / 0.32, 0, 1);
    lv.rotation.x = row(from) * Math.max(0, 1 - p * 3) + row(to) * Math.max(0, p * 3 - 2);
    lv.rotation.z = slot(from) + (slot(to) - slot(from)) * v;
    target.set(0, 0.19, 0).applyQuaternion(lv.quaternion).add(lv.position);
    out.cabin.reach = clamp(Math.min(p, 1 - p) * 4, 0, 1);
  };
}
export function formulaCockpit(o) {
  const { out, M, interior, level } = o;
  start({ ...o, closed: false });
  const hi = level > 0,
    { atlas, u } = out.cabin,
    Q = new Kit(atlas),
    W = new Kit(atlas),
    F = new Kit(atlas),
    pads = [];
  out.eye = [0, 0.765, -0.165];
  out.wheelPos = [0, 0.612, 0.24];
  out.wheelTilt = -0.2;
  singleSeat(Q, hi);
  butterfly(W, hi, (s) => {
    const K = new Kit(atlas);
    pads.push([s, K]);
    return K;
  });
  hub(F, hi);
  const col = column(out, interior),
    bake = hi && shadeBaker(Q.trim);
  // a slightly smaller wheel, so hands clear the sides
  out.wheelScale = 0.95;
  out.steer.scale.setScalar(out.wheelScale);
  finishKit(out, Q, M, interior, bake);
  finishKit(out, W, M, col.turn, bake, col.matrix);
  finishKit(out, F, M, col.still, bake, col.matrix);
  fitPaddles(out, M, col, pads, bake);
  const scr = screenMesh(0.125, 0.05, 640, 256);
  scr.m.position.set(0, 0.013, 0.02);
  col.turn.add(scr.m);
  M.screen = scr.m.material;
  // A second mounting position for drivers with a physical wheel. Only one screen draws.
  const fixed = scr.m.clone();
  fixed.position.set(0, 0.039, -0.019);
  fixed.visible = false;
  col.still.add(fixed);
  out.dash = { ...scr, page: (d, s) => racePage(d, s, 'AUREL V10') };
  const click = out.cabin.move;
  out.cabin.move = (G, c) => {
    click(G, c);
    fixed.visible = !out.steer.visible;
  };
  u.uSpill.value.set(0, 0.63, 0.193, 0);
  out.cabin.live = (s) => {
    shiftLights(u.uLamp.value, s.f);
    u.uBack.value = U.uNight.value ? 0.4 : 0;
    u.uSpill.value.w = U.uNight.value ? 0.08 : 0;
  };
}

export function driverAndWheel({ out, M, body, interior, open, level = 2 }) {
  M.helmetSkin = trimMat({ gloss: level > 0, level: 0 });
  const gt = out.spec.id === 'gt';
  out.hands = new Hands({
    mat: M.trim,
    livery: out.livery,
    level,
    centre: out.wheelPos,
    tilt: out.wheelTilt,
    scale: out.wheelScale,
    grip: gt ? [0.1475, 0.022] : open ? [0.125, 0.006] : [0.158, 0.012],
    path: gt ? GT_GRIP : open ? F_GRIP : null,
  });
  interior.add(out.hands.g);
  // driver, for everyone looking in from outside
  const e = out.eye,
    d = (out.driver = new THREE.Group());
  body.add(d);
  const hg = helmetGeo(Math.min(level, 2)),
    h = new THREE.Mesh(dress(hg, helmetLook(out.livery)), M.helmetSkin);
  h.position.set(e[0], e[1] - 0.005, e[2] - 0.05);
  d.add(h, new THREE.Mesh(at(new THREE.SphereGeometry(0.2, 16, 12).scale(1.15, 1.0, 0.72), e[0], e[1] - 0.33, e[2] - 0.1), M.glove));
  for (const m of d.children) m.castShadow = !open || m === h;
  out.head = h;
  // new paint on a car that is already built
  out.redress = (L) => {
    for (const g of out.cabin.looks) repaintLooks(g, L);
    out.hands.look(L);
    dress(hg, helmetLook(L));
  };
  for (const g of out.cabin.looks) repaintLooks(g, out.livery);
}
