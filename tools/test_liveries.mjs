// Node regression checks for every car, including the gap at the rear of the Formula paint sheet.
import './dom_stub.mjs';
import assert from 'node:assert/strict';
import { buildCar, LIVERIES } from '../src/render/carmesh.js';
import { cardPicture } from '../src/render/car/liveries.js';
import { driver, lapData } from '../src/render/car/lapdata.js';
import { CARS } from '../src/sim/cars.js';
import { REFS } from '../src/refs.js';
import { TRACKS } from '../src/sim/trackdata.js';

const records = {
  'kestrel.gt.dry': { ...REFS['kestrel.gt'], data: '!' },
  'kestrel.gt.wet': { ...REFS['kestrel.gt'], time: 120 },
  'marrow.gt.dry': REFS['marrow.gt'],
};
driver.record = (key) => records[key];
assert.equal(lapData('gt').track, TRACKS.kestrel.name);
assert.equal(lapData('gt').text, '2:00.00');
records['kestrel.gt.wet'] = { ...records['kestrel.gt.wet'], data: 'AAAA' };
assert.equal(lapData('gt').track, TRACKS.marrow.name);
driver.record = () => null;
assert.equal(lapData('gt').track, TRACKS.kestrel.name);

for (const [id, spec] of Object.entries(CARS)) {
  const car = buildCar(spec, { level: 2 });
  const { glow } = car;
  const sheet = car.M.paint.map;
  for (const design of LIVERIES) {
    assert.ok(cardPicture(design.id, id, '88').width > 0);
    let swaps = 0;
    glow.reveal(() => {
      swaps++;
      car.repaint(design.id, '88');
    });
    for (let frame = 0; frame < 70; frame++) glow.tick(1 / 60);
    assert.equal(swaps, 1);
    assert.equal(car.livery.id, design.id);
    assert.equal(car.M.paint.map, sheet);
    assert.equal(glow.t, -1);
    glow.dark(1);
    assert.equal(car.M.paint.emissiveIntensity > 0, design.id === 'lights');
  }
  // Go to track before the paint has swapped. No delayed callback should overwrite the next choice.
  glow.reveal(() => car.repaint('lights'));
  glow.tick(0.01);
  glow.end();
  assert.equal(car.livery.id, 'lights');
  car.repaint('chalk');
  glow.tick(0.05);
  assert.equal(car.livery.id, 'chalk');
  assert.equal(car.M.paint.emissiveIntensity, 0);
  car.dispose();
  for (const opt of [{ level: 0 }, { level: 2, ghost: true }]) {
    const light = buildCar(spec, { ...opt, livery: 'lights' });
    assert.equal(light.glow, undefined);
    light.dispose();
  }
  console.log(`pass  ${id}  ${LIVERIES.length} cards and reveals, interruption, Low and ghost`);
}
