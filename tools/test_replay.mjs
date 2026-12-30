// The replay recorder against the real car: does the stand-in show what happened? Run: node tools/test_replay.mjs
import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Session } from '../src/sim/session.js';
import { Recorder } from '../src/replay.js';
let bad = 0;
const say = (n, ok, d = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${n}  ${d}`);
};
const t = buildTrack(TRACKS.kestrel),
  p = t.pit;
const A = {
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
};
const mk = () =>
  new Session({
    track: t,
    spec: CARS.gt,
    weather: 'clear',
    tod: 'midday',
    compound: 'medium',
    fuel: 20,
    start: 'rolling',
    seed: 3,
    aids: A,
  });
const R = new Recorder();
const h = 0.001;
const drive = (S, sec, raw, log) => {
  for (let k = 0; k < sec / h; k++) {
    S.update(h, raw);
    R.tick(h, S.car, S, S.car.wCont ? S.car.hitPt : null);
    for (const e of S.events.splice(0)) R.event(e, S.car.vel);
    if (log && k % 7 === 0)
      log.push([
        R.t,
        ...S.car.pos,
        S.car.fwdSpeed,
        S.car.rpm,
        S.car.gear,
        S.car.input.brake,
        S.car.wheels[0].d,
        S.pit.t,
        S.timer.t,
        S.car.wheels[2].om,
        ...S.car.q,
      ]);
  }
};
// 1. a brisk lap, compared field by field
{
  const S = mk(),
    log = [];
  R.reset('medium');
  S.setAuto(true, 0.86);
  drive(S, 40, null, log);
  const P = R.play(30, CARS.gt),
    c = P.car;
  let e = { pos: 0, v: 0, rpm: 0, brake: 0, d: 0, lap: 0, q: 0, gear: 0 },
    n = 0;
  for (const l of log) {
    if (l[0] < P.t0 + 0.1 || l[0] > P.t1 - 0.1) continue;
    P.step(l[0] - P.t);
    n++;
    e.pos = Math.max(e.pos, Math.hypot(c.pos[0] - l[1], c.pos[1] - l[2], c.pos[2] - l[3]));
    e.v = Math.max(e.v, Math.abs(c.fwdSpeed - l[4]));
    e.gear += c.gear === l[6] ? 0 : 1;
    e.brake = Math.max(e.brake, Math.abs(c.input.brake - l[7]));
    e.lap = Math.max(e.lap, Math.abs(P.timer.t - l[10]));
    e.q = Math.max(e.q, 1 - Math.abs(c.q[0] * l[12] + c.q[1] * l[13] + c.q[2] * l[14] + c.q[3] * l[15]));
  }
  say(
    'position, speed, clock and attitude',
    n > 3000 && e.pos < 0.03 && e.v < 0.5 && e.lap < 0.04 && e.q < 1e-5,
    `${n} samples, worst ${(e.pos * 100).toFixed(1)} cm, ${e.v.toFixed(2)} m/s, ${e.lap.toFixed(3)} s`,
  );
  say('gear', e.gear / n < 0.05, `${((e.gear / n) * 100).toFixed(1)} % of samples differ, around the changes`);
  const shifts = P.ev.filter((x) => x.type === 'shift').length;
  P.rewind();
  let seen = 0,
    late = 0;
  while (P.step(1 / 60)) for (let x; (x = P.due());) if (x.type === 'shift') (seen++, (late = Math.max(late, P.t - x.t)));
  say(
    'every shift comes back on time',
    shifts > 5 && seen === shifts && late < 0.02,
    `${seen} of ${shifts}, at most ${(late * 1000).toFixed(0)} ms late`,
  );
  P.rewind();
  P.speed = 0.25;
  let k = 0;
  while (P.step(1 / 60)) k++;
  say('slow motion takes four times as long', Math.abs(k / 60 / 4 - (P.t1 - P.t0)) < 0.1);
}
// 2. crash, reset, pit stop, and what the car looks like at each moment
{
  const S = mk(),
    c = S.car;
  R.reset('medium');
  const keys = (f) => ({ mode: 'keys', steer: 0, throttle: 0, brake: 0, ...f });
  drive(S, 1, keys());
  c.place(300, 0, 45, 0.9);
  drive(S, 3, keys());
  const hits = R.ev.filter((e) => e.type === 'impact').length;
  c.loseWheel(c.wheels[1]);
  c.compoundWas = c.compound;
  drive(S, 1, keys());
  const tBroken = R.t;
  S.recover();
  drive(S, 1, keys());
  const tReset = R.t;
  c.loseWheel(c.wheels[1]);
  S.pit.order = { compound: 'soft', fuel: 5, repair: true, tyres: true };
  c.place(t.mod(p.boxS), p.side * p.boxD, 0);
  for (let k = 0; k < 90 && S.pit.state !== 'left'; k++) drive(S, 0.5, keys({ brake: 1 }));
  drive(S, 2, keys());
  say('crash was recorded with place and force', hits > 0 && R.ev.some((e) => e.type === 'impact' && e.g > 5 && e.x !== undefined));
  const a = R.stateAt(tBroken),
    b = R.stateAt(tReset),
    d = R.stateAt(R.t);
  say(
    'state after the crash, the reset and the stop',
    a.lost.has(1) && !b.lost.has(1) && !d.lost.size && !d.hull && d.compound === 'soft' && a.compound === 'medium',
  );
  const P = R.play(180, CARS.gt),
    q = P.pit;
  let on = 0,
    back = 0,
    last = 0,
    sv = 0,
    scr = 0,
    lost = 0,
    jump = 0;
  const dt = 1 / 60;
  let px = P.car.pos.slice();
  while (P.step(dt)) {
    while (P.due());
    if (q.state === 'service') {
      on += dt;
      if (q.t < last - 1e-6) back++;
      last = q.t;
      if (!q.times || !q.total || q.order.compound !== 'soft') sv++;
    }
    if (P.car.scr) scr++;
    t.locate(P.car.pos[0], P.car.pos[2], P.car.loc.i, P.car.loc);
    if (Math.abs(P.car.loc.lat) > 40) lost++;
    const m = Math.hypot(P.car.pos[0] - px[0], P.car.pos[2] - px[2]);
    if (m > 3 && m < 30) jump++;
    px = P.car.pos.slice();
  }
  say(
    'pit stop replays with its clock, times and order',
    Math.abs(on - S.pit.total) < 0.1 && !back && !sv,
    `${on.toFixed(1)} s of ${S.pit.total.toFixed(1)}`,
  );
  say('wall contact point is there while it scrapes', scr > 3, `${scr} frames`);
  say('a reset jumps, it does not glide', jump <= 1, `${jump} frames in between`);
  say('the car is always found on the circuit, also after a jump', !lost, `${lost} frames lost`);
  say('compound changes during the replay', P.car.compound === 'soft');
}
// the game hands events over once per screen frame, after its steps: the clock and the times of a stop must still agree
{
  let bare = 0,
    lever = 0;
  for (let r = 0; r < 4; r++) {
    const S = mk(),
      c = S.car;
    R.reset('medium');
    const frames = (sec, hz, raw) => {
      for (let k = 0; k < sec * hz; k++) {
        for (let i = 0; i < 1000 / hz; i++) {
          S.update(h, raw);
          R.tick(h, c, S, null);
        }
        for (const e of S.events.splice(0)) R.event(e, c.vel);
      }
    };
    S.setAuto(true, 0.8);
    frames(6 + r * 0.037, 25, null);
    S.setAuto(false);
    S.pit.order = { compound: 'soft', fuel: 0, repair: false, tyres: true };
    c.place(t.mod(p.boxS), p.side * p.boxD, 0);
    frames(6, 25, { mode: 'keys', steer: 0, throttle: 0, brake: 1 });
    const P = R.play(180, CARS.gt);
    let was = false;
    while (P.step(1 / 240)) {
      was ||= P.pit.state === 'service';
      if (P.pit.state === 'service' && !P.pit.times) bare++;
      while (P.due());
      if (P.pit.state === 'service' && !P.pit.times) bare++;
      if (P.car.lever.p > 0.2 && P.car.lever.p < 0.9) lever++;
    }
    if (!was) bare++;
  }
  say('a stop always comes with its times, at 25 frames a second', bare === 0, `${bare} frames without`);
  say('the lever moves during changes', lever > 20, `${lever} frames`);
}
// 3. hours of driving: nothing grows, nothing is forgotten
{
  const S = mk(),
    c = S.car;
  R.reset('medium');
  R.event({ type: 'detach', part: 'rearWing' }, [0, 0, 0]);
  R.event({ type: 'newTyres', compound: 'hard' }, [0, 0, 0]);
  for (let i = 0; i < 30 * 60 * 60 * 3; i++) {
    R.tick(1 / 30, c, S, null);
    if (i % 15 === 0) R.event({ type: 'shift', up: true }, [0, 0, 0]);
  }
  const s = R.stateAt(R.t),
    P = R.play(45, CARS.gt);
  P.step(1);
  say(
    'three hours: events stay bounded, damage and tyres are remembered',
    R.ev.length < 1300 && s.lost.has('rearWing') && s.compound === 'hard',
    `${R.ev.length} events kept at ${(R.t / 3600).toFixed(1)} h`,
  );
  say('three hours: 45 s replay, frames still evenly spaced', Math.abs(P.t1 - P.t0 - 45) < 0.05 && P.car.spec.id === 'gt');
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
