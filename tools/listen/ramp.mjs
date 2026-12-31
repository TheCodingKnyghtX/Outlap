// The same made-up drive in Node and in a real browser, to compare the two: idle, full throttle up to the limiter, shift, lift.
// Must stand alone, it is sent to the browser as text.
export function ramp(spec) {
  const E = spec.engine,
    w = [0, 1, 2, 3].map((i) => ({ i, contact: true, surf: 0, rho: 0, Fz: 3000, slideV: 0, om: 100, r0: 0.33, film: 0 })),
    car = {
      spec,
      rpm: E.idle,
      thrEff: 0,
      engineOn: true,
      speed: 30,
      fwdSpeed: 30,
      gear: 2,
      gearTarget: 2,
      shiftT: 0,
      limiterT: 0,
      scrape: 0,
      wheels: w,
      engHeat: 95,
      engHealth: 1,
      pos: [0, 0, 0],
      vel: [0, 0, 30],
      finalD: spec.final,
      clutchE: 1,
      torque: 100,
      input: { clutch: 0 },
    };
  let done = 0;
  return (snd, t) => {
    const u = Math.min(1, Math.max(0, (t - 1) / 5));
    car.thrEff = t < 1 || t > 6.4 ? 0 : 1;
    car.rpm = t < 6.4 ? E.idle * Math.pow(E.limit / E.idle, u) : E.limit * Math.exp(-(t - 6.4) * 0.5);
    car.limiterT = t > 6 && t < 6.4 ? 0.02 : 0;
    if (t > 3 && !done) {
      done = 1;
      snd.shift({ up: true, from: 2, to: 3, dur: spec.shiftUp, kind: spec.box.kind });
    }
    snd.update(car, { active: true, view: 'chase', w: { rain: 0 }, crowd: 0 });
  };
}
