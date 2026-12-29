import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Session } from '../src/sim/session.js';
import { LineDriver } from '../src/sim/driver.js';
import { fmt } from '../src/sim/timing.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const run = (tid, id, mode, grip, aids, dt = 0.001, w = 'clear', comp) => {
  const t = (run.t[tid] ||= buildTrack(TRACKS[tid])),
    s = new Session({
      track: t,
      spec: CARS[id],
      weather: w,
      tod: 'midday',
      compound: comp || 'medium',
      fuel: 20,
      aids: {
        abs: 1,
        tc: 1,
        esc: 0,
        damage: 1,
        wear: 1,
        fuelUse: 1,
        autoGear: true,
        autoLimiter: true,
        steerHelp: 0.8,
        padCurve: 1.5,
        ...aids,
      },
    }),
    c = s.car,
    L = new LineDriver(c, grip);
  let tr = [],
    out = [],
    T = 0,
    spins = 0,
    hit = 0,
    maxB = 0,
    key = 0,
    kt = 0,
    inv = 0;
  while (T < 260 && out.length < 2) {
    const d = L.drive(dt);
    let raw;
    const v = Math.max(5, c.fwdSpeed),
      dir = Math.atan2(c.latSpeed + c.spec.a * c.w[1], v);
    if (mode === 'pad') {
      const x = clamp((L.want - (s.ctl.dir ?? 0)) / (s.ctl.span ?? 0.2), -1, 1);
      raw = { mode: 'pad', steer: Math.sign(x) * Math.pow(Math.abs(x), 1 / 1.5), throttle: d.throttle, brake: d.brake };
    } else if (mode === 'keys') {
      kt -= dt;
      if (kt < 0) {
        kt = 0.05;
        const x = clamp((L.want - (s.ctl.dir ?? 0)) / (s.ctl.span ?? 0.2), -1, 1);
        const cur = s.ctl.steer;
        key = x > cur + 0.12 ? 1 : x < cur - 0.12 ? -1 : 0;
        if (Math.abs(x) > 0.5 && Math.sign(x) === Math.sign(cur) && Math.abs(cur) > 0.3)
          key = x > 0 ? (cur < x + 0.1 ? 1 : 0) : cur > x - 0.1 ? -1 : 0;
      }
      raw = { mode: 'keys', steer: key, throttle: d.throttle > 0.35 ? 1 : 0, brake: d.brake > 0.25 ? 1 : 0 };
    } else raw = d;
    s.update(dt, raw);
    T += dt;
    const b = Math.abs(Math.atan2(c.latSpeed, Math.max(3, c.fwdSpeed)));
    maxB = Math.max(maxB, b);
    for (const e of s.events.splice(0)) {
      if (e.type === 'lap') out.push(fmt(e.lap.time) + (e.lap.valid ? '' : 'x'));
      if (e.type === 'impact') hit++;
      if (e.type === 'invalid') inv = c.loc.s | 0;
    }
    if (process.env.TR && Math.round(T / dt) % 100 === 0 && c.loc.s > +process.env.TR && c.loc.s < +process.env.TR + 300)
      tr.push(
        [
          T.toFixed(1),
          c.loc.s | 0,
          'v' + ((c.fwdSpeed * 3.6) | 0),
          'st' + raw.steer?.toFixed(2),
          'dl' + (c.delta * 57).toFixed(1),
          'want' + (d.delta * 57).toFixed(1),
          'dir' + (dir * 57).toFixed(1),
          'b' + (Math.atan2(c.latSpeed, v) * 57).toFixed(1),
          'thr' + c.input.throttle.toFixed(1),
          'brk' + c.input.brake.toFixed(1),
          'err' + L.err.toFixed(1),
          'g' + c.gLat.toFixed(1),
          'rho' + c.wheels.map((q) => q.rho.toFixed(1)).join('/'),
          'Fz' + c.wheels.map((q) => q.Fz | 0).join('/'),
        ].join(' '),
      );
    if (!Number.isFinite(c.pos[0])) {
      out.push('NaN');
      break;
    }
    if (c.speed < 0.5 && T > 6) {
      out.push('stopped@' + (c.loc.s | 0));
      break;
    }
  }
  if (process.env.TR) console.log(tr.join('\n'));
  console.log(
    tid.padEnd(8),
    id.padEnd(8),
    mode.padEnd(6),
    'grip',
    grip,
    'dt',
    dt,
    w.padEnd(6),
    out.join(' '),
    'β',
    (maxB * 57).toFixed(0),
    'hits',
    hit,
    inv ? 'inv@' + inv : '',
  );
};
run.t = {};
const H = { steerHelp: 0.8 };
if (process.env.TR) run('kestrel', process.argv[2] || 'gt', process.argv[3] || 'pad', +(process.argv[4] || 0.8), H);
else
  for (const id of ['gt', 'formula', 'club']) {
    run('kestrel', id, 'pad', 0.8, { ...H, abs: 1 });
    run('kestrel', id, 'keys', 0.74, { ...H, abs: 1, esc: 1 });
    run('kestrel', id, 'direct', 0.84, { ...H }, 0.002);
    run('marrow', id, 'pad', 0.76, { ...H, abs: 1 });
    run('kestrel', id, 'pad', 0.5, { ...H, abs: 1 }, 0.001, 'heavy', 'wet');
  }
