// What the designs know about the driver: the best lap in this car, the last pit stop, the true sizes of the car.
import { unpackGhost, fmt } from '../../sim/timing.js';
import { REFS } from '../../refs.js';
import { CARS } from '../../sim/cars.js';
import { TRACKS } from '../../sim/trackdata.js';

// main.js fills these in: record('kestrel.gt.dry') gives a saved lap or null, track() the circuit on the menu, stop() seconds
export const driver = { record: () => null, track: () => 'kestrel', stop: () => 0 };

const memo = new Map(); // saved lap -> its curves
function curves(g) {
  let c = memo.get(g);
  if (c) return c;
  // An old record may have a time but no usable samples. Even ordinary paint draws through this path.
  if (!Number.isFinite(g.time) || g.time <= 0 || !Number.isFinite(g.hz) || g.hz <= 0 || !Number.isInteger(g.n) || g.n < 5) return null;
  let A;
  try {
    A = unpackGhost(g).a;
  } catch {
    return null;
  }
  if (A.length !== g.n * 9) return null;
  const n = g.n - 1,
    v = [],
    thr = [],
    brk = [],
    path = [];
  for (let k = 0; k < n; k++) {
    const o = k * 9;
    v.push((Math.hypot(A[o + 9] - A[o], A[o + 11] - A[o + 2]) / 20) * g.hz);
    thr.push((A[o + 8] >> 8) / 100);
    brk.push((A[o + 8] & 255) / 100);
    if (k % 3 === 0) path.push([A[o] / 20, A[o + 2] / 20]);
  }
  // positions are stored to 5 cm, so single steps are noisy
  const s = v.map((_, k) => {
    let a = 0,
      m = 0;
    for (let j = Math.max(0, k - 3); j <= Math.min(n - 1, k + 3); j++) {
      a += v[j];
      m++;
    }
    return a / m;
  });
  c = { v: s, thr, brk, path };
  memo.set(g, c);
  if (memo.size > 8) memo.delete(memo.keys().next().value);
  return c;
}
// the best lap at the circuit on the menu, else at the other one, else the reference lap
export function lapData(car) {
  const here = driver.track(),
    tracks = [here, ...Object.keys(TRACKS).filter((t) => t !== here)];
  let g = REFS[`${here}.${car}`],
    track = here;
  // A wet best here belongs on the car ahead of a dry best at another circuit.
  find: for (const t of tracks)
    for (const w of ['dry', 'wet']) {
      const saved = driver.record(`${t}.${car}.${w}`);
      if (saved && curves(saved)) {
        g = saved;
        track = t;
        break find;
      }
    }
  const s = CARS[car];
  return {
    ...curves(g),
    text: fmt(g.time, 2),
    track: TRACKS[track].name,
    stamp: `${track}${g.time.toFixed(3)}`,
    stop: driver.stop(),
    spec: { name: s.name.replace(/ Clubsport$/, ''), wb: s.a + s.b, trackF: s.trackF, trackR: s.trackR, wid: s.dims.wid },
  };
}
