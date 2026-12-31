// Regression tests for input, pit lane, timing and gearbox rules that need no browser. Run: node tools/test_core.mjs
import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
import { CARS } from '../src/sim/cars.js';
import { Session } from '../src/sim/session.js';
let bad = 0;
const say = (n, ok, d = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${n}  ${d}`);
};

// ---- a wheel driver presses keyboard keys, on screens of any speed ----
{
  const H = {};
  globalThis.addEventListener = (n, f) => (H[n] ||= []).push(f);
  const pad = {
    id: 'MOZA R3 Base (Vendor: 346e)',
    mapping: '',
    axes: [0, -1, -1, -1],
    buttons: Array.from({ length: 12 }, () => ({ value: 0, pressed: false })),
  };
  let plugged = true;
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => (plugged ? [pad] : []) }, configurable: true });
  const { Input } = await import('../src/input.js');
  const b = (axis) => ({ pad: pad.id, axis, rest: -1, full: 1 }),
    cfg = {
      wheel: { binds: { steer: { pad: pad.id, axis: 0, sign: -1, center: 0 }, throttle: b(1), brake: b(2) } },
      brakeGamma: 1,
      deadzone: 0.08,
    };
  for (const hz of [60, 144, 240]) {
    const mk = () => {
      const I = new Input(cfg),
        ev = (n, code) => H[n][H[n].length - 1]({ code, repeat: false, target: {}, preventDefault() {} });
      I.driving = true;
      let t = 0;
      // a long corner: 60 degrees of lock with slow corrections
      const run = (sec, thr) => {
        let lost = 0;
        for (let k = 0; k < sec * hz; k++) {
          t += 1 / hz;
          pad.axes[0] = (60 + 25 * Math.sin(t * Math.PI)) / 270;
          pad.axes[1] = -1 + 2 * thr(k / hz);
          if (I.poll(1 / hz).mode !== 'wheel') lost += 1 / hz;
          I.endFrame();
        }
        return lost;
      };
      run(1, () => 0.7);
      return { I, ev, run };
    };
    for (const code of ['KeyC', 'Space', 'KeyE']) {
      const { ev, run } = mk();
      ev('keydown', code);
      ev('keyup', code);
      say(`${hz} Hz, ${code} while on the wheel`, run(5, () => 0.7) === 0);
    }
    {
      const { I, ev, run } = mk();
      ev('keydown', 'Escape');
      I.driving = false;
      run(1, (x) => Math.max(0, 0.7 * (1 - x / 0.25)));
      I.driving = true;
      say(`${hz} Hz, pause, resume, press the throttle slowly`, run(5, (x) => Math.min(1, x / 0.45)) === 0);
    }
    {
      const { I, ev, run } = mk();
      ev('keydown', 'KeyW');
      const held = run(1, () => 0.7);
      ev('keyup', 'KeyW');
      const after = run(3, () => 0.7);
      say(
        `${hz} Hz, a driving key takes over while held, the wheel comes back after`,
        held > 0.99 && after < 0.6,
        `back after ${after.toFixed(2)} s`,
      );
      plugged = false;
      I.poll(1 / hz);
      ev('keydown', 'KeyW');
      ev('keyup', 'KeyW');
      plugged = true;
      I.poll(1 / hz);
      say(`${hz} Hz, wheel plugged back in`, I.poll(1 / hz).mode === 'wheel');
    }
    {
      // keys driver with an idle wheel on the desk
      const { I, ev } = mk();
      ev('keydown', 'KeyW');
      ev('keyup', 'KeyW');
      let k = 0;
      for (let i = 0; i < hz * 5; i++) if (I.poll(1 / hz).mode === 'keys') k++;
      say(`${hz} Hz, an idle wheel does not steal the car from the keys`, k === hz * 5);
    }
  }
}

// ---- pit lane rules ----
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
  wheelRange: 540,
};
const mk0 = (t) =>
  new Session({ track: t, spec: CARS.gt, weather: 'clear', tod: 'midday', compound: 'medium', fuel: 20, start: 'grid', seed: 3, aids: A });
const keys = (f) => ({ mode: 'keys', steer: 0, throttle: 0, brake: 0, ...f }),
  straight = (f) => ({ mode: 'direct', delta: 0, throttle: 0, brake: 0, ...f });
for (const tid in TRACKS) {
  const t = buildTrack(TRACKS[tid]),
    p = t.pit,
    m = (x) => t.mod(x);
  for (const id in CARS) {
    const mk = (a = {}) =>
      new Session({
        track: t,
        spec: CARS[id],
        weather: 'clear',
        tod: 'midday',
        compound: 'medium',
        fuel: 20,
        start: 'grid',
        seed: 3,
        aids: { ...A, ...a },
      });
    const run = (S, n, raw) => {
      const o = [];
      for (let k = 0; k < n; k++) {
        S.update(0.001, typeof raw === 'function' ? raw(k) : raw);
        if (S.events.length) o.push(...S.events.splice(0));
      }
      return o;
    };
    const who = `${id} ${tid}`;
    {
      const S = mk();
      S.car.fuel = 0;
      say(who + ' unplanned stop gives enough fuel to leave', S.serviceTimes().litres === 10);
      S.pit.order.set = true;
      say(who + ' explicit no-fuel order wins', S.serviceTimes().litres === 0);
      const timer = S.timer;
      timer.off = true;
      timer.begin(0);
      for (const wheel of S.car.wheels) wheel.loc.lat = 50;
      timer.update(0.001, false, false);
      say(who + ' still beyond limits at the start of the next lap', !timer.valid);
    }
    {
      let hits = 0,
        n = 0;
      for (let x = p.s0 + 4; x < p.s3 - 2; x += 9) {
        const S = mk(),
          c = S.car,
          i = Math.round(m(x) / t.ds) % t.N;
        if (Math.abs(p.center[i]) < t.hwL[i] + 1.4) continue;
        c.place(m(x), p.center[i], 5);
        S.update(0.001, keys());
        if (!S.pit.inLane) hits += 1000;
        S.recover();
        S.events.length = 0;
        hits += run(S, 700, keys()).filter((e) => e.type === 'impact').length;
        n++;
      }
      say(`${who}: back to track in the pit lane`, n > 20 && !hits, `${n} places, ${hits} impacts`);
    }
    {
      const S = mk(),
        c = S.car;
      c.place(m(-100), p.side * (t.hwL[0] + 1.3), 50);
      const ev = run(S, 500, straight({ throttle: 1 }));
      say(`${who}: wide beside the pit wall is still the circuit`, !S.pit.inLane && !c.input.brake && !ev.some((e) => e.type === 'pitIn'));
      const S2 = mk();
      S2.car.place(m(-100), p.side * p.laneD, 15);
      run(S2, 50, straight());
      say(`${who}: the pit lane is the pit lane`, S2.pit.inLane);
    }
    {
      const go = (past, lat = p.boxD) => {
        const S = mk(),
          c = S.car;
        c.place(m(p.boxS + past), p.side * lat, 0);
        let rev = false;
        run(S, 1500, () => ((rev ||= c.gearTarget < 0), keys({ brake: 1 })));
        return [rev, S.pit.state];
      };
      const [r1] = go(3.6),
        [r2, s2] = go(0.5),
        [r3] = go(-3.5),
        [r4] = go(0.5, p.laneD);
      say(
        `${who}: reverse past the box, never on the way in`,
        r1 && !r2 && !r3 && r4 && s2 === 'service',
        `past ${r1}, in ${r2} ${s2}, before ${r3}`,
      );
    }
    {
      const S = mk({ autoLimiter: false }),
        c = S.car,
        first = () => {
          c.place(m(p.limitS0 + 10), p.side * p.laneD, p.speed + 1.5);
          let at = 0;
          for (let k = 1; k < 400 && !at; k++) if (run(S, 1, straight()).some((e) => e.type === 'speeding')) at = k;
          return at;
        };
      const a = first();
      c.place(m(p.s3 + 60), 0, 20);
      run(S, 1, straight());
      const b = first();
      say(`${who}: speeding is judged afresh each visit`, a > 100 && b > 100, `${a} ms, then ${b} ms`);
    }
    for (const [name, order, bend] of [
      ['keep tyres, repair, bent hub', { compound: 'medium', fuel: 0, repair: true, tyres: false }, 0.12],
      ['keep tyres, repair, clean break', { compound: 'medium', fuel: 0, repair: true, tyres: false }, 0],
      ['new tyres, no repair', { compound: 'medium', fuel: 0, repair: false, tyres: true }, 0.05],
    ]) {
      const S = mk(),
        c = S.car,
        w = c.wheels[0];
      c.place(m(p.boxS), p.side * p.boxD, 0);
      w.hits = 0.5;
      w.bend = bend;
      c.loseWheel(w);
      S.pit.order = order;
      let ev = [];
      for (let k = 0; k < 80 && S.pit.state !== 'left'; k++) ev.push(...run(S, 500, keys({ brake: 1 })));
      say(
        `${who}: lost wheel, ${name}`,
        S.pit.state === 'left' && !w.off && w.hits < 0.2,
        ev
          .filter((e) => /newT|repaired/.test(e.type))
          .map((e) => e.type)
          .join(),
      );
    }
  }
}
// ---- crash events carry the force of the crash ----
{
  const t = buildTrack(TRACKS.marrow);
  for (const id in CARS)
    for (const h of [0.001, 0.002]) {
      const mk = () =>
        new Session({
          track: t,
          spec: CARS[id],
          weather: 'clear',
          tod: 'midday',
          compound: 'medium',
          fuel: 20,
          start: 'grid',
          seed: 3,
          aids: A,
        });
      let worst = 1,
        most = 0,
        line = [];
      for (const [v, yaw] of [
        [8, 0.4],
        [20, 0.3],
        [45, 0.2],
        [45, 0.9],
      ]) {
        const S = mk(),
          o = [];
        S.car.place(300, 0, v, yaw);
        for (let k = 0; k < 3 / h; k++) {
          S.update(h, keys());
          for (const e of S.events.splice(0)) if (e.type === 'impact') o.push(e.g);
        }
        worst = Math.min(worst, Math.max(0, ...o) / S.car.peakG);
        most = Math.max(most, o.length);
        line.push(`${Math.max(0, ...o).toFixed(0)}/${S.car.peakG.toFixed(0)}`);
      }
      say(
        `${id}, ${h * 1000} ms steps: impact events report the real peak`,
        worst > 0.8 && most < 12,
        `${line.join(', ')} g, at most ${most} events`,
      );
    }
  const S = mk0(t);
  S.car.place(t.length - 250, -t.hwL[0] + 0.5, 30, -0.08);
  let n = 0,
    on = 0;
  for (let k = 0; k < 6000; k++) {
    S.update(0.001, straight({ delta: -0.03, throttle: 0.5 }));
    if (S.car.wCont) on++;
    for (const e of S.events.splice(0)) if (e.type === 'impact') n++;
  }
  say('leaning on a wall is not a string of crashes', on > 1000 && n < 10, `${n} events in ${(on / 1000).toFixed(1)} s of contact`);
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
