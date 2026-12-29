import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Session } from '../src/sim/session.js';
import { packGhost, unpackGhost, ghostTrace, sampleGhost, fmt } from '../src/sim/timing.js';
const t = buildTrack(TRACKS.kestrel),
  dt = 0.001;
const aids = { abs: 1, tc: 1, esc: 0, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoLimiter: true, steerHelp: 0.8 };
for (const w of (process.argv[2] || 'clear,light,heavy,drying,change').split(',').filter((x) => x !== 'none')) {
  const s = new Session({
    track: t,
    spec: CARS.gt,
    aids,
    weather: w,
    tod: 'midday',
    compound: w === 'heavy' ? 'wet' : w === 'light' ? 'inter' : 'medium',
    fuel: 40,
    seed: 3,
  });
  s.setAuto(true, 0.84);
  let log = [];
  for (let i = 0; i < 230000; i++) {
    s.update(dt, null);
    if (i % 40000 === 0) log.push(`B${s.weather.B.toFixed(2)}/L${s.weather.Ln.toFixed(2)}/r${s.weather.rain.toFixed(2)}`);
    for (const e of s.events.splice(0))
      if (e.type === 'lap') log.push(fmt(e.lap.time) + (e.lap.valid ? '' : ' x ' + e.lap.why));
      else if (e.type === 'invalid') log.push('inv ' + e.why + '@' + (s.car.loc.s | 0));
  }
  console.log(
    w,
    log.join('  '),
    'Ts',
    s.car.wheels.map((q) => q.Ts | 0).join('/'),
    'Tc',
    s.car.wheels.map((q) => q.Tc | 0).join('/'),
    'wear',
    s.car.wheels.map((q) => q.wear.toFixed(3)).join('/'),
  );
  if (w === 'clear') {
    const g = packGhost(s.timer.laps[0]),
      u = unpackGhost(JSON.parse(JSON.stringify(g))),
      tr = ghostTrace(u, t),
      o = {};
    let e = 0,
      m = 0;
    for (let i = 5; i < tr.length - 5; i++) m = Math.max(m, Math.abs(tr[i] - s.timer.laps[0].trace[i]));
    console.log('ghost bytes', g.data.length, 'max trace error', m.toFixed(3));
  }
}
// pit stop: steer by hand into the box
const P = t.pit;
const s = new Session({ track: t, spec: CARS.gt, aids, weather: 'clear', tod: 'midday', compound: 'medium', fuel: 10 });
s.car.place(t.length + P.s0 + 2, P.side * 3, 32);
s.pit.order = { compound: 'soft', fuel: 30, repair: true, tyres: true };
s.car.dmg.front = 0.3;
s.car.dmg.wingF = true;
let done = false;
for (let i = 0; i < 90000 && !done; i++) {
  let q = s.car.loc.s;
  if (q > t.length / 2) q -= t.length;
  const tgt =
    q < P.s0 - 20
      ? 4
      : (Math.abs(P.boxS - q) < 32 || (q > P.boxS && q < P.boxS + 14)) && s.pit.state !== 'done'
        ? P.boxD
        : P.center[Math.min(t.N - 1, s.car.loc.i + 8)]
          ? Math.abs(P.center[(s.car.loc.i + 8) % t.N])
          : 3;
  const e = s.car.loc.lat * P.side - tgt,
    yawE = Math.atan2(
      s.car.R[2] * t.tz[s.car.loc.i] - s.car.R[8] * t.tx[s.car.loc.i],
      s.car.R[2] * t.tx[s.car.loc.i] + s.car.R[8] * t.tz[s.car.loc.i],
    );
  const d = P.boxS - q,
    need = s.pit.state === 'none' && q < P.boxS + 1 ? s.car.speed ** 2 / 2 / Math.max(0.15, d) : 0;
  const thr = s.pit.state === 'none' ? (d < 14 ? (s.car.speed < 2.5 && d > 0.4 ? 0.25 : 0) : 0.6) : 0.5;
  s.update(dt, {
    mode: 'direct',
    delta:
      -Math.max(-3, Math.min(3, e)) * P.side * Math.min(0.09, 0.9 / Math.max(4, s.car.speed)) -
      yawE * Math.min(1.3, 14 / Math.max(5, s.car.speed)),
    throttle: need > 4 ? 0 : thr,
    brake: need > 4 ? Math.min(1, need / 10) : d < 0.6 && s.pit.state === 'none' && s.car.speed < 5 ? 0.6 : 0,
  });
  for (const ev of s.events.splice(0)) {
    if (ev.type === 'shift') continue;
    console.log(
      (i / 1000).toFixed(1),
      ev.type,
      ev.type === 'service' ? JSON.stringify(ev.times) : ev.type === 'impact' ? ev.g.toFixed(1) : '',
      'v',
      (s.car.speed * 3.6).toFixed(0),
      's',
      q.toFixed(0),
      'lat',
      (s.car.loc.lat * P.side).toFixed(1),
    );
    if (ev.type === 'pitOut') done = true;
  }
}
console.log('fuel', s.car.fuel.toFixed(1), 'compound', s.car.compound, 'dmg', s.car.dmg.front, s.car.dmg.wingF, 'dist', s.pit.dist);
console.log(
  'state',
  s.pit.state,
  'latErr',
  s.pit.latErr,
  'v',
  s.car.speed,
  'thr',
  s.car.input.throttle,
  'lat',
  s.car.loc.lat,
  'boxD',
  P.boxD,
);
