import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Session } from '../src/sim/session.js';
import { LineDriver } from '../src/sim/driver.js';
const t = buildTrack(TRACKS.kestrel),
  A = {
    abs: 1,
    tc: 1,
    esc: 0,
    damage: 1,
    wear: 1,
    fuelUse: 1,
    autoGear: true,
    autoReverse: true,
    autoLimiter: true,
    steerHelp: 0.8,
    padCurve: 1.5,
    wheelRange: 540,
  };
const S = (id, a = {}, o = {}) =>
  new Session({
    track: t,
    spec: CARS[id],
    weather: 'clear',
    tod: 'midday',
    compound: 'medium',
    fuel: 20,
    start: 'grid',
    aids: { ...A, ...a },
    ...o,
  });
const W = (f) => ({ mode: 'wheel', steer: 0, throttle: 0, brake: 0, clutch: 0, hand: 0, ...f });
for (const id of ['gt', 'formula', 'club']) {
  {
    const s = S(id, { tc: 0 });
    let t100 = 0,
      slip = 0,
      mb = 0;
    for (let i = 0; i < 9000; i++) {
      const c = s.car;
      s.update(0.001, { mode: 'pad', steer: -c.w[1] * 1.5 - (c.loc.lat + 2.9) * 0.05, throttle: 1, brake: 0 });
      slip = Math.max(slip, c.wheels[2].sx);
      mb = Math.max(mb, Math.abs(Math.atan2(c.latSpeed, Math.max(3, c.fwdSpeed))));
      if (!t100 && c.speed > 27.8) t100 = i / 1000;
      if (c.loc.s > 400 && c.loc.s < 2000) break;
    }
    console.log(id, 'no TC launch 0-100', t100, 'max slip', slip.toFixed(2), 'β', (mb * 57).toFixed(1));
  }
  {
    const s = S(id, { autoGear: false, manualClutch: true, tc: 0 });
    const c = s.car;
    let min = 1e9,
      v2 = 0;
    c.requestGear(1);
    for (let i = 0; i < 6000; i++) {
      const T = i / 1000;
      s.update(0.001, W({ clutch: T < 1 ? 1 : Math.max(0, 1 - (T - 1) / 1.2), throttle: 0.6 }));
      min = Math.min(min, c.rpm);
      v2 = c.speed;
    }
    console.log('   manual clutch launch v', v2.toFixed(1), 'min rpm', min.toFixed(0), 'gear', c.gear);
  }
  {
    const s = S(id);
    const c = s.car;
    for (let i = 0; i < 5000; i++) s.update(0.001, { mode: 'keys', steer: 0, throttle: 0, brake: 1 });
    console.log('   reverse gear', c.gear, 'v', c.fwdSpeed.toFixed(1));
    for (let i = 0; i < 5000; i++) s.update(0.001, { mode: 'keys', steer: 0, throttle: 1, brake: 0 });
    console.log('   forward again', c.gear, 'v', c.fwdSpeed.toFixed(1));
  }
  {
    // power oversteer: hold 2nd gear corner, then floor it without TC
    const s = S(id, { tc: 0, esc: 0 });
    const c = s.car;
    const r = [];
    c.place(2700, 0, 24);
    const L = new LineDriver(c, 0.8);
    let mb = 0;
    for (let i = 0; i < 5000; i++) {
      const d = L.drive(0.001);
      if (i > 1500) ((d.throttle = 1), (d.brake = 0));
      s.update(0.001, d);
      const b = Math.atan2(c.latSpeed, Math.max(3, c.fwdSpeed)) * 57.3;
      if (Math.abs(b) > Math.abs(mb)) mb = b;
      if (i % 500 === 0) r.push(b.toFixed(0));
    }
    console.log('   floored mid-corner, no TC: slip angle', r.join(' '), 'max', mb.toFixed(0));
  }
  {
    const s = S(id, { fuelUse: 1 }, { fuel: 1 });
    s.setAuto(true, 0.8);
    let ev = [];
    for (let i = 0; i < 120000; i++) {
      s.update(0.001, null);
      for (const e of s.events.splice(0)) if (e.type === 'nofuel') ev.push('dry at ' + (i / 1000).toFixed(0) + 's');
    }
    console.log('   1 L:', ev.join(), 'v', s.car.speed.toFixed(1));
  }
  {
    const s = S(id, { wear: 6 }, { start: 'rolling', compound: CARS[id].compounds[0], fuel: 60 });
    s.setAuto(true, 0.8);
    let ev = [];
    for (let i = 0; i < 800000; i++) {
      s.update(0.001, null);
      for (const e of s.events.splice(0)) {
        if (e.type === 'lap') ev.push(e.lap.time.toFixed(1) + '/' + (Math.max(...s.car.wheels.map((w) => w.wear)) * 100).toFixed(0) + '%');
        if (e.type === 'puncture') ev.push('PUNCT');
      }
      if (s.car.speed < 0.5 && i > 5000) {
        ev.push('stopped');
        break;
      }
      if (ev.length > 9) break;
    }
    console.log('   wear x6:', ev.join(' '));
  }
}
