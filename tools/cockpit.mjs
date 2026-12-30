// Headless cockpit regression checks. Run with node tools/cockpit.mjs.
import './dom_stub.mjs';
import assert from 'node:assert/strict';
import { buildCar } from '../src/render/carmesh.js';
import { drawDash } from '../src/render/car/cockpit.js';
import { CARS } from '../src/sim/cars.js';

const budgets = { gt: 3500, club: 3800, formula: 6400 };
for (const spec of Object.values(CARS))
  for (const level of [0, 1, 2, 3]) {
    const model = buildCar(spec, { level }),
      cockpit = model.cabin;
    const c = {
      gear: 3,
      gearTarget: 4,
      fuel: 23,
      engHealth: 0.92,
      absOn: true,
      wheels: [{}, {}, {}, {}],
      lever: { from: 3, to: 4, p: 0.5 },
    };
    const G = { model, spec, shown: c, car: { fuel: 0 }, cfg: {}, state: 'replay', track: { length: 3300 } };
    const strings = [];
    model.dash.g.fillText = (t) => strings.push(String(t));
    let triangles = 0;
    model.interior.traverse((m) => {
      if (!m.geometry) return;
      triangles += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
      for (const a of Object.values(m.geometry.attributes)) assert.ok(a.array.every(Number.isFinite), spec.id + ' geometry');
    });
    if (!level) assert.ok(triangles <= budgets[spec.id], spec.id + ' Low budget');
    for (let i = -8; i <= 8; i++) {
      c.delta = (i * Math.PI) / (4 * spec.steer.ratio);
      c.lever.p = (i + 8) / 16;
      cockpit.pose(G, c, true, { mode: 'wheel' });
      model.root.updateMatrixWorld(true);
      model.interior.traverse((m) => assert.ok(m.matrixWorld.elements.every(Number.isFinite)));
      if (model.lever) {
        if (!i) assert.equal(cockpit.reach, 1);
        if (Math.abs(i) === 8) assert.equal(cockpit.reach, 0);
      }
    }
    for (const [hideWheel, hideHands] of [
      [false, false],
      [false, true],
      [true, false],
    ]) {
      Object.assign(G.cfg, { hideWheel, hideHands });
      cockpit.pose(G, c, true, { mode: 'keys' });
      assert.equal(model.hands.g.visible, !hideHands && !hideWheel);
      assert.equal(model.steer.visible, !hideWheel);
      let visible = 0;
      model.interior.traverseVisible((m) => {
        if (m.material === model.M.screen) visible++;
      });
      assert.equal(visible, 1);
    }
    for (const f of [0.3, 0.96]) {
      model.dash.next = 0;
      drawDash(G, 3, 40, f * spec.engine.red, null);
      if (spec.id !== 'club') assert.equal(cockpit.u.uLamp.value[0] > 1, f > 0.6);
      if (spec.id === 'gt') assert.ok(cockpit.u.uLamp.value[14] > 1);
    }
    assert.ok(!strings.some((t) => /NaN|undefined/.test(t)));
    assert.ok(strings.includes(spec.id === 'club' ? '23' : '23.0 L'));
    model.dispose();
    console.log('pass', spec.id, level, triangles, 'triangles');
  }
