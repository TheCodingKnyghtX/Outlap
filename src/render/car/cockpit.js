// Everything the driver sees and touches. This file puts the pieces of each car together; the pieces are in
//   trim.js (material and cabin light), kit.js (parts), cabin.js (pillars, roof, doors), cabin_gt.js, hands.js, dash.js.
// Units are metres in the car's own mesh space. `out` carries what the game reads:
//   eye, steer (group that turns), dash (live screen), driver, head, cabin { pose, live, u }, redress(livery)
import { THREE, U, merge, tint, box } from '../shared.js';
import { tube, at } from './geo.js';
import { helmetGeo, dress, HELMET } from '../skin.js';
import { trimMat, cabinUniforms, setWindows } from './trim.js';
import { Kit, Atlas, shadeBaker, repaintLooks, lod, frame } from './kit.js';
import { windowsOf, hull } from './cabin.js';
import { gtCabin, gtWheel, GT_GRIP, L as LAMP } from './cabin_gt.js';
import { Hands } from './hands.js';
import { drawDash, screenMesh, racePage, plainPage, shiftLights } from './dash.js';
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
    if (out.hands) out.hands.g.visible = show;
    const rot = inside && c ? Math.max(-8, Math.min(8, c.delta * out.spec.steer.ratio * (input.mode === 'wheel' ? 1 : 0.62))) : 0;
    out.steer.rotation.z = rot;
    out.hands?.pose(rot);
    out.cabin.move?.(G, c, inside);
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
  // paddles sit behind the plate and click when a gear goes in
  const paddles = pads.map(([s, P]) => {
    const g = new THREE.Group();
    g.position.z = -0.03;
    col.turn.add(g);
    finishKit(out, P, M, g, bake, col.matrix);
    return { s, g, t: 0 };
  });
  const scr = screenMesh(0.186, 0.0745, 640, 256);
  const S = scr.m;
  S.applyMatrix4(frame([eye[0], 0.866, 0.262], 0, 0.1).multiply(new THREE.Matrix4().makeTranslation(0, -0.0085, 0.0004)));
  interior.add(S);
  M.screen = S.material;
  out.dash = { ...scr, page: (d, s) => racePage(d, s, 'CORVANE 54') };
  u.uSpill.value.set(eye[0], 0.87, 0.2, 0);
  let last = 0;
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
  out.cabin.move = (G, c) => {
    const g = c?.gearTarget ?? 0;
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
// the road coupé and the formula car still wear their first interiors; their own come next
function clubCockpit({ out, M, D, Hf, rf, interior, cab }) {
  setWindows(out.cabin.u, windowsOf(cab));
  const ey = D.eye,
    dz = D.dash,
    dy = Hf(dz) - 0.045;
  const I = (g, m) => mesh(g, m, interior);
  I(at(box(1.36, 0.05, 0.42), 0, dy, dz + 0.1, 0.06), M.inner);
  I(at(box(1.36, 0.2, 0.03), 0, dy - 0.11, dz - 0.1, -0.2), M.inner);
  I(at(box(0.52, 0.09, 0.16), ey[0], dy + 0.02, dz - 0.02, 0.05), M.inner);
  I(at(box(0.23, 0.125, 0.02), ey[0], dy + 0.052, dz - 0.112), M.black);
  I(at(box(0.26, 0.3, 0.8), 0, 0.45, 0.0), M.inner);
  I(at(box(1.5, 0.04, 2.0), 0, 0.2, -0.4), M.inner);
  const s1 = (x) => [
    at(box(0.42, 0.12, 0.5), x, 0.36, ey[2] - 0.02),
    at(box(0.46, 0.72, 0.12), x, 0.68, ey[2] - 0.3, -0.22),
    at(box(0.24, 0.2, 0.1), x, 1.02, ey[2] - 0.36, -0.15),
  ];
  I(merge([...s1(ey[0]), ...s1(-ey[0])]), M.black);
  const cage = [];
  for (const s of [1, -1])
    cage.push(
      tube([s * 0.53, rf(-0.12) - 0.06, -0.12], [s * 0.53, rf(-0.75) - 0.06, -0.75], 0.02, 8),
      tube([s * 0.53, rf(-0.75) - 0.06, -0.75], [s * 0.62, 0.35, -0.8], 0.02, 8),
    );
  cage.push(tube([-0.53, rf(-0.75) - 0.06, -0.75], [0.53, rf(-0.75) - 0.06, -0.75], 0.02, 8));
  I(merge(cage), M.metal);
  out.eye = ey;
  out.wheelPos = [ey[0], dy - 0.128, dz - 0.19];
  out.wheelTilt = -0.34;
  const lv = new THREE.Group();
  lv.position.set(0.04, 0.6, 0.02);
  mesh(merge([tube([0, 0, 0], [0, 0.17, -0.01], 0.008), at(new THREE.SphereGeometry(0.026, 14, 10), 0, 0.185, -0.01)]), M.metal, lv);
  interior.add(lv);
  out.lever = lv;
  oldScreen(out, M, interior, [ey[0], dy + 0.052, dz - 0.124]);
  oldWheel(out, M, interior, 0.158, false);
}
export function formulaCockpit(o) {
  const { out, M, interior } = o;
  start({ ...o, closed: false });
  out.eye = [0, 0.765, -0.165];
  out.wheelPos = [0, 0.612, 0.24];
  out.wheelTilt = -0.2;
  mesh(at(box(0.36, 0.05, 0.1), 0, 0.585, 0.34), M.inner, interior);
  oldWheel(out, M, interior, 0.125, true);
  oldScreen(out, M, out.steer, [0, 0.018, -0.0175], 0.105);
}
function oldScreen(out, M, to, p, w = 0.2) {
  const s = screenMesh(w, w / 2, 384, 192);
  s.m.position.set(...p);
  s.m.rotation.y = Math.PI;
  to.add(s.m);
  M.screen = s.m.material;
  out.dash = { ...s, page: plainPage };
}
function oldWheel(out, M, interior, R, open) {
  const { sg } = column(out, interior),
    pts = [];
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * Math.PI * 2,
      y = Math.sin(a) * R * (open ? 0.72 : 1);
    pts.push(new THREE.Vector3(Math.cos(a) * R, Math.max(y, -R * (open ? 0.6 : 0.78)) * (y > 0 && open ? 0.8 : 1), 0));
  }
  mesh(
    merge([
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 60, 0.0165, 8, true),
      box(R * 1.86, 0.045, 0.016, 0, 0, 0.004),
      box(0.135, 0.105, 0.03, 0, 0, 0.002),
    ]),
    M.grip,
    out.steer,
  );
  const bt = [],
    C = ['#d8291f', '#2aa35a', '#f2c417', '#2b6fd6'];
  for (let k = 0; k < 8; k++)
    bt.push(
      tint(
        at(
          new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 10),
          (k % 2 ? 1 : -1) * 0.052,
          0.036 - Math.floor(k / 2) * 0.024,
          -0.017,
          Math.PI / 2,
        ),
        C[k % 4],
      ),
    );
  M.keys = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  mesh(merge(bt), M.keys, out.steer);
  return sg;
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
    eye: out.eye,
    grip: gt ? [0.1475, 0.022] : open ? [0.125, 0.006] : [0.158, 0.012],
    path: gt ? GT_GRIP : null,
    round: !gt && !open,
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
