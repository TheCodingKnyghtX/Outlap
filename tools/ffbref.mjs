import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Car } from '../src/sim/car.js';
import { Controls, LineDriver } from '../src/sim/driver.js';
const t = buildTrack(TRACKS.kestrel);
for (const id of ['gt', 'formula', 'club']) {
  const c = new Car(CARS[id], t, null, {}),
    k = new Controls(c, { autoGear: true }),
    b = new LineDriver(c, 0.86);
  c.place(t.length - 300, 0, 40);
  const F = [],
    sl = [];
  for (let i = 0; i < 100000; i++) {
    k.update(0.001, b.drive(0.001));
    c.step(0.001);
    if (i > 8000 && i % 10 === 0) {
      F.push(Math.abs(c.ffb));
    }
  }
  F.sort((a, b) => a - b);
  const q = (p) => F[Math.floor(F.length * p)].toFixed(0);
  console.log(id, 'rack Nm p50', q(0.5), 'p90', q(0.9), 'p98', q(0.98), 'max', q(0.9999));
}
