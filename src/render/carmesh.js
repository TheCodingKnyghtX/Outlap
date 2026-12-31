// Procedural car bodies: lofted shells with cut wheel arches, cockpit, wheels.
// Mesh space: x left, y up from the ground, z forward, origin under the CG.
import { THREE, canvasTex } from './shared.js';
import { join, sharing } from './car/geo.js';
import { lean } from './car/cut.js';
import { coupe } from './car/coupe.js';
import { paintMap, inkPanels } from './car/sheet.js';
import { LIVERIES, paintCar } from './car/liveries.js';
import { Glow } from './car/glow.js';
import { deformCar, remember } from './car/damage.js';
import { wheelMesh, tyreSheet, tyreMat, discMaps, treadOf } from './car/wheels.js';
import { formula } from './car/formula.js';
import { bodyTrimMat } from './car/bodytrim.js';
import { coupeCockpit, formulaCockpit, driverAndWheel } from './car/cockpit.js';
export { LIVERIES, deformCar };

// twill weave: each strand is lighter along its middle, the two directions catch the light differently
function carbon() {
  return canvasTex(
    128,
    128,
    (g) => {
      const c = 16;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const up = (x + y) % 4 < 2,
            f = up ? g.createLinearGradient(x * c, 0, x * c + c, 0) : g.createLinearGradient(0, y * c, 0, y * c + c);
          f.addColorStop(0, up ? '#1b1f22' : '#050607');
          f.addColorStop(0.5, up ? '#4d555b' : '#0f1214');
          f.addColorStop(1, up ? '#1b1f22' : '#050607');
          g.fillStyle = f;
          g.fillRect(x * c, y * c, c, c);
        }
    },
    { repeat: true },
  );
}
// grille mesh: hexagons, black behind; uv 1 = 4 cm
function honeycomb() {
  return canvasTex(
    128,
    128,
    (g) => {
      g.fillStyle = '#2b2f32';
      g.fillRect(0, 0, 128, 128);
      const R = 19;
      for (let r = -1; r < 5; r++)
        for (let c = -1; c < 4; c++) {
          const x = (c + (r % 2 ? 0.5 : 0)) * 42.67,
            y = r * 32;
          g.fillStyle = '#030404';
          g.beginPath();
          for (let k = 0; k < 6; k++) g.lineTo(x + Math.sin((k * Math.PI) / 3) * R, y + Math.cos((k * Math.PI) / 3) * R * 0.92);
          g.closePath();
          g.fill();
        }
    },
    { repeat: true },
  );
}

export function buildCar(spec, opt = {}) {
  const find = (l) => (typeof l === 'object' && l) || LIVERIES.find((q) => q.id === l) || LIVERIES[0],
    L = find(opt.livery),
    ghost = !!opt.ghost, // shape only: no interior, no driver, no paint
    open = !!spec.dims.open,
    hi = opt.level > 0,
    root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  const P = (o) =>
    hi
      ? new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05, roughness: 0.42, metalness: 0.12, ...o })
      : new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.1, ...o });
  const map = paintMap(spec.id),
    sheet = ghost ? null : canvasTex(map.w / (hi ? 1 : 2), map.h / (hi ? 1 : 2), () => {}),
    cb = ghost ? null : carbon(),
    mt = ghost ? null : honeycomb();
  cb?.repeat.set(4, 4);
  const M = {
    paint: P({ map: sheet }),
    solid: P({ color: L.base }),
    acc: P({ color: L.a }),
    carbon: new THREE.MeshStandardMaterial({ map: cb, roughness: 0.34, metalness: 0.75, envMapIntensity: 0.7 }), // metal, so the weave shows in the reflections,
    mesh: new THREE.MeshStandardMaterial({ map: mt, roughness: 0.5, metalness: 0.4 }),
    trim: bodyTrimMat(),
    black: new THREE.MeshStandardMaterial({ color: '#0c0d0e', roughness: 0.75 }),
    liner: new THREE.MeshBasicMaterial({ color: '#08090a', side: THREE.BackSide }),
    inner: new THREE.MeshStandardMaterial({ color: '#17191b', roughness: 0.9, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({
      color: '#0a1013',
      roughness: 0.03,
      metalness: 0.5,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
    band: new THREE.MeshStandardMaterial({ color: '#f2c417', roughness: 0.7 }), // only its colour counts: the compound marks on the tyres
    rim: new THREE.MeshStandardMaterial({ color: spec.id === 'club' ? '#c7ccd0' : '#3a3f44', metalness: 0.85, roughness: 0.32 }),
    rimIn: new THREE.MeshStandardMaterial({ color: '#1b1d1f', metalness: 0.5, roughness: 0.6, side: THREE.DoubleSide }),
    nut: new THREE.MeshStandardMaterial({ color: '#c12a1d', metalness: 0.6, roughness: 0.35 }),
    cal: new THREE.MeshStandardMaterial({ color: L.a, roughness: 0.5 }),
    head: new THREE.MeshStandardMaterial({
      color: '#a9b6be',
      roughness: 0.06,
      metalness: 0.8,
      emissive: '#eef4ff',
      emissiveIntensity: 0.25,
    }),
    // always lit, so it reads by day too; clear is the cover over the lamps
    drl: new THREE.MeshStandardMaterial({ color: '#dfe8ee', roughness: 0.3, emissive: '#eef4ff', emissiveIntensity: 1.7 }),
    clear: new THREE.MeshStandardMaterial({
      color: '#1a2226',
      roughness: 0.03,
      metalness: 0.6,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
    tail: new THREE.MeshStandardMaterial({ color: '#5c0d0a', roughness: 0.2, emissive: '#ff1a0c', emissiveIntensity: 0.35 }),
    rainL: new THREE.MeshStandardMaterial({ color: '#3a0a08', emissive: '#ff2010', emissiveIntensity: 0 }),
    grip: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.85 }),
    glove: new THREE.MeshStandardMaterial({ color: L.base === '#e9e7de' ? '#1d2a33' : '#d9d6cc', roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: '#8d9396', metalness: 0.9, roughness: 0.35 }),
    helmet: P({ color: L.b }),
    visor: new THREE.MeshStandardMaterial({ color: '#0b0d0f', roughness: 0.05, metalness: 0.6 }),
  };
  const rubber = ghost ? null : tyreSheet(hi);
  M.tyre = ghost ? new THREE.MeshStandardMaterial({ color: '#191a1b' }) : tyreMat(rubber, M.band);
  const discs = ghost || !hi ? [] : discMaps();
  Object.defineProperty(M, 'discMaps', { value: discs }); // not a material: kept out of loops over M
  const out = {
    root,
    body,
    M,
    soft: [], // meshes that bend in a crash
    livery: L,
    spec,
    map,
    parts: {}, // what can come off: frontWing, rearWing
    ext: [], // hidden in the cockpit view
    mirrors: [], // glass, left then right, texture coordinates 0 to 1
    wheels: [],
  };
  const interior = (out.interior = new THREE.Group());
  body.add(interior);
  // Parts are collected and merged per group and material. Options: to (group), cast, tag (for the shell's dark inside),
  // ext (hide in the cockpit view), own (keep a mesh of its own, returned), anchor and frail (see damage.js).
  // Small parts are anchored at their middle unless told otherwise.
  const bins = [],
    mesh = (list, m, to, cast) => {
      const k = new THREE.Mesh(join(list), m);
      k.castShadow = cast;
      k.receiveShadow = true;
      to.add(k);
      out.soft.push(k);
      return k;
    },
    add = (g, m, o = {}) => {
      let anchor = o.anchor;
      if (anchor === undefined && !o.tag) {
        g.computeBoundingBox();
        const { min, max } = g.boundingBox;
        if (min.distanceTo(max) < 0.32) anchor = [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2];
      }
      const to = o.to || body,
        cast = o.cast !== false,
        part = { g, anchor, frail: o.frail, tag: o.tag };
      if (o.own) return mesh([part], m, to, cast);
      let b = bins.find((q) => q.m === m && q.to === to);
      if (!b) bins.push((b = { m, to, list: [], cast: false, ext: false }));
      b.list.push(part);
      b.cast ||= cast;
      b.ext ||= !!o.ext;
    };
  let shape = null;
  lean.on = !hi;
  if (open) formula(out, add, M, spec, map);
  else shape = coupe(out, add, M, spec, map, !hi);
  for (const b of bins) {
    const k = mesh(b.list, b.m, b.to, b.cast);
    if (b.ext) out.ext.push(k);
    if (b.m !== M.paint || b.to !== body || ghost) continue;
    // the dark inside of the shell uses the same vertices, so it bends along for free
    for (const [tags, to] of open
      ? [[['tub'], interior]]
      : [
          [['shell'], body],
          [['cabin'], body],
        ]) {
      const l = new THREE.Mesh(sharing(k.geometry, tags, tags[0] === 'shell' && ((z) => z < 1.05)), M.liner);
      l.receiveShadow = true;
      to.add(l);
      if (tags[0] === 'cabin') out.ext.push(l); // the cockpit has its own trim
    }
  }
  if (!ghost) {
    if (open) formulaCockpit({ out, M, spec, interior });
    else {
      const { D, Hf, rf, bf, skin, C, gt } = shape;
      coupeCockpit({ out, M, D, Hf, rf, gt, spec, interior, cab: { C, bf, rf, skin } });
    }
    driverAndWheel({ out, M, body, interior, open, level: opt.level || 0 });
  }
  // wheels
  for (let i = 0; i < 4; i++) {
    const fr = i < 2,
      w = wheelMesh(fr ? spec.wheel.rF : spec.wheel.rR, fr ? spec.wheel.wF : spec.wheel.wR, spec, i, M, ghost ? 0 : (opt.level ?? 2));
    root.add(w);
    out.wheels.push(w);
  }
  if (sheet && hi) out.glow = new Glow(M.paint, map);
  // paint, or paint again: same canvas, same meshes
  out.repaint = (design = out.livery, number = out.number || '27') => {
    const l = find(design);
    out.livery = l;
    out.number = number;
    if (sheet) {
      const g = sheet.ctx,
        k = sheet.canvas.width / map.w;
      g.setTransform(k, 0, 0, k, 0, 0);
      paintCar(g, l, spec.id, number, map);
      inkPanels(g, spec.id);
      if (!open) {
        // the right half meets the centreline at row 1024: mirror a few rows past it so no other colour bleeds in
        g.setTransform(1, 0, 0, -1, 0, 0);
        g.drawImage(sheet.canvas, 0, 1016 * k, map.w * k, 8 * k, 0, -1032 * k, map.w * k, 8 * k);
      }
      sheet.needsUpdate = true;
      out.glow?.wear(l, spec.id, number);
    }
    const f = l.finish || {};
    for (const m of [M.paint, M.solid, M.acc]) {
      m.roughness = f.rough ?? (hi ? 0.42 : 0.28);
      m.metalness = f.metal ?? (hi ? 0.12 : 0.1);
      if (hi) m.clearcoat = f.coat ?? 1;
    }
    M.solid.color.set(l.sill || l.base);
    M.acc.color.set(l.a);
    out.redress?.(l);
    M.cal.color.set(l.cal || l.a);
    M.rim.color.set(l.rim || (spec.id === 'club' ? '#c7ccd0' : '#3a3f44'));
    M.helmet.color.set(l.b);
    M.glove.color.set(l.glove || (l.base === '#e9e7de' ? '#1d2a33' : '#d9d6cc'));
  };
  out.repaint(L, opt.number);
  // soft contact shadow
  {
    const tx = canvasTex(
      128,
      256,
      (g) => {
        g.clearRect(0, 0, 128, 256);
        g.fillStyle = 'rgba(0,0,0,.085)';
        for (let k = 0; k < 26; k++) {
          const q = 4 + k * 1.75,
            r = 34 - k * 0.7;
          g.beginPath();
          g.moveTo(q + r, q);
          g.arcTo(128 - q, q, 128 - q, 256 - q, r);
          g.arcTo(128 - q, 256 - q, q, 256 - q, r);
          g.arcTo(q, 256 - q, q, q, r);
          g.arcTo(q, q, 128 - q, q, r);
          g.fill();
        }
      },
      { aniso: 1 },
    );
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.dims.wid * 1.55, spec.dims.len * 1.22).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: tx,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        toneMapped: false,
      }),
    );
    m.renderOrder = 1;
    out.blob = m;
  }
  out.soft.forEach(remember);
  // wheel i on or off the car; the group itself stays so other code can still hide everything
  out.showWheel = (i, on) => out.wheels[i].userData.show(on);
  // tread and marks for a tyre compound; road tyres carry no marks
  out.setCompound = (c) => {
    M.band.color.set(c.color);
    const u = M.tyre.userData;
    if (!u.uTread) return;
    u.uTread.value = treadOf(c.id, spec.id === 'club');
    u.uMark.value = spec.id === 'club' ? 0 : 1;
  };
  out.setCompound({ id: 'medium', color: '#f2c417' });
  out.dispose = () => {
    root.traverse((o) => {
      o.geometry?.dispose();
    });
    out.blob.geometry.dispose();
    out.blob.material.map.dispose();
    out.blob.material.dispose();
    sheet?.dispose();
    out.glow?.dispose();
    cb?.dispose();
    mt?.dispose();
    out.dash?.tx.dispose();
    for (const k in M) M[k].dispose();
    for (const w of out.wheels) w.userData.dispose();
    rubber?.dispose();
    discs.forEach((t) => t.dispose());
  };
  return out;
}
