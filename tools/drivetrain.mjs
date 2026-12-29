// Gear changes, limiter, traction control and stalling, checked by numbers.
//   node tools/drivetrain.mjs           this workspace
//   node tools/drivetrain.mjs laps      lap times against main as well (about a minute)
import { existsSync } from 'fs';
const own = new URL('../src/sim/', import.meta.url).href,
  main = '/home/claude/outlap/src/sim/';
const load = async (b) => ({
  ...(await import(b + 'track.js')),
  ...(await import(b + 'trackdata.js')),
  ...(await import(b + 'cars.js')),
  ...(await import(b + 'car.js')),
  ...(await import(b + 'session.js')),
  ...(await import(b + 'driver.js')),
});
let bad = 0;
const say = (n, ok, d) => (ok || bad++, console.log(`${ok ? 'pass' : 'FAIL'}  ${n}  ${d}`)),
  M = await load(own),
  trk = {},
  T = (m, id) => ((m.trk ||= {})[id] ||= m.buildTrack(m.TRACKS[id]));
const mk = (id, opt = {}, v = 60, s = 3550) => {
  const c = new M.Car(M.CARS[id], T(M, 'kestrel'), null, { abs: 1, tc: 1, ...opt });
  c.place(s, 0, v);
  return c;
};
if (process.argv[2] !== 'laps') {
  // four quick pulls on the down paddle, at every rhythm
  for (const id of ['gt', 'formula'])
    for (const gap of [25, 40, 60, 90, 150, 400]) {
      const c = mk(id),
        g0 = c.gear;
      let mx = 0,
        up = 0;
      c.input.brake = 0.5;
      for (let k = 0; k < 2500; k++) {
        if (k >= 100 && (k - 100) % gap === 0 && (k - 100) / gap < 4) c.paddle(-1);
        c.step(0.001);
        mx = Math.max(mx, c.rpm);
        for (const e of c.events.splice(0)) if (e.type === 'shift' && e.up) up++;
      }
      say(`${id} four down pulls ${gap} ms apart`, mx < c.spec.engine.limit * 1.045 && !up, `${g0} to ${c.gear}, peak ${mx | 0} rpm`);
    }
  // too fast for the next gear down: stays in gear, and the up paddle still works
  for (const id in M.CARS)
    for (const gap of [40, 80, 120, 200]) {
      const v = { gt: 34, formula: 36, club: 21 }[id],
        c = mk(id, {}, v);
      c.resetShift(2);
      let neutral = 0;
      for (let k = 0; k < 1500; k++) {
        if (k === 100 || k === 100 + gap) c.paddle(-1);
        if (k === 900) c.paddle(1);
        c.step(0.001);
        if (c.gear === 0 && c.shiftT <= 0) neutral++;
      }
      const n = mk(id, {}, v);
      n.resetShift(0);
      n.paddle(1);
      for (let k = 0; k < 400; k++) n.step(0.001);
      say(
        `${id} two down pulls in 2nd, ${gap} ms`,
        !neutral && c.gear >= 2 && n.gear > 0 && n.rpm < n.spec.engine.limit * 1.03,
        `gear ${c.gear}, neutral ${neutral} ms, up from neutral gives ${n.gear}`,
      );
    }
  // standing: 1st to 2nd must not pull the revs under idle
  for (const id in M.CARS) {
    const c = mk(id, {}, 0);
    c.input.brake = 1;
    for (let k = 0; k < 500; k++) c.step(0.001);
    c.requestGear(2);
    let lo = 1e9;
    for (let k = 0; k < 500; k++) (c.step(0.001), (lo = Math.min(lo, c.rpm)));
    say(`${id} 1st to 2nd at rest`, lo > c.spec.engine.idle * 0.85, `lowest ${lo | 0} rpm`);
  }
  // upshift: how long is there no drive, and does the V10 ever sit in neutral
  for (const id in M.CARS) {
    const c = mk(id, {}, 30, 200);
    c.input.throttle = 1;
    let gapT = 0,
      neu = 0,
      n = 0,
      v0 = 0;
    for (let k = 0; k < 6000 && n < 2; k++) {
      if (c.rpm > c.spec.engine.red && c.shiftT <= 0) c.requestGear(c.gearTarget + 1);
      c.step(0.001);
      for (const e of c.events.splice(0)) if (e.type === 'shift') n++;
      if (n === 1) {
        if (c.gear === 0) neu++;
        if (c.torque * (c.gear ? 1 : 0) < 5) gapT++;
        v0 = c.shiftDur;
      }
    }
    say(`${id} upshift`, id === 'formula' ? neu === 0 : neu > 30, `${(v0 * 1000).toFixed(0)} ms, neutral ${neu} ms, no drive ${gapT} ms`);
  }
  // limiter rhythm in first gear with the driver holding on
  const want = { gt: [12, 17], formula: [32, 48], club: [7, 11] };
  for (const id in M.CARS) {
    const c = mk(id, {}, id === 'club' ? 15 : 26, 200);
    c.resetShift(1);
    c.input.throttle = 1;
    let hi = 0,
      lo = 1e9,
      n = 0,
      last = false;
    for (let k = 0; k < 4000; k++) {
      c.step(0.001);
      if (k < 1500) continue;
      const on = c.limiterT > 0;
      if (on && !last) n++;
      last = on;
      hi = Math.max(hi, c.rpm);
      lo = Math.min(lo, c.rpm);
    }
    const f = n / 2.5;
    say(`${id} limiter`, f >= want[id][0] && f <= want[id][1], `${f.toFixed(1)} cuts a second, ${lo | 0} to ${hi | 0} rpm`);
  }
  // idle
  for (const id in M.CARS) {
    const c = mk(id, {}, 0);
    c.input.brake = 1;
    for (let k = 0; k < 2500; k++) c.step(0.001);
    say(`${id} idle`, Math.abs(c.rpm / c.spec.engine.idle - 1) < 0.05, `${c.rpm | 0} of ${c.spec.engine.idle}`);
  }
  // real shifter: down changes blip or not, guard, grind, stall and restart
  const H = (pedal) => mk('club', { hpattern: true, manualClutch: pedal }, 40);
  const move = (c, g, ms, clutch = 0, thr = 0) => {
    const ev = [];
    let mx = 0;
    for (let k = 0; k < ms; k++) {
      c.input.clutch = clutch;
      c.input.throttle = thr;
      c.shifter(g);
      c.step(0.001);
      mx = Math.max(mx, c.rpm);
      for (const e of c.events.splice(0)) ev.push(e.type + (e.type === 'shift' ? (e.up ? '+' : '-') + e.to : ''));
    }
    return { ev: ev.join(' '), mx, g: c.gear };
  };
  let c = H(false),
    a = move(c, 4, 200),
    b = move(c, 0, 90);
  a = move(c, 3, 400);
  say('lever, no pedal, 4th to 3rd', a.g === 3 && a.ev.includes('shift-3') && a.mx < 8100, `${b.ev} ${a.ev}, peak ${a.mx | 0}`);
  c = H(false);
  move(c, 4, 200);
  move(c, 0, 90);
  a = move(c, 1, 400);
  say('lever, no pedal, wrong gate', a.g === 0 && a.ev.includes('refuse') && a.mx < 8000, `${a.ev}, peak ${a.mx | 0}`);
  c = H(true);
  move(c, 4, 200);
  move(c, 0, 90, 1);
  a = move(c, 3, 500, 0);
  b = move(c, 3, 300, 1);
  say('pedal, clutch forgotten', a.g === 0 && a.ev.includes('grind') && b.g === 3, `${a.ev} then ${b.ev}`);
  c = H(true);
  c.place(3550, 0, 33);
  c.resetShift(4);
  move(c, 0, 90, 1);
  a = move(c, 2, 160, 1);
  b = move(c, 2, 700, 0);
  say(
    'pedal, money shift',
    b.mx > 8250 && c.engHealth < 0.995 && c.engHealth > 0.8,
    `peak ${b.mx | 0} rpm, engine health ${c.engHealth.toFixed(2)}, ${b.ev}`,
  );
  c = H(true);
  c.place(3550, 0, 0);
  c.resetShift(0);
  move(c, 1, 300, 1);
  a = move(c, 1, 900, 0);
  b = move(c, 1, 1500, 1);
  say(
    'pedal, stall and restart',
    a.ev.includes('stall') && b.ev.includes('fire') && c.engineOn && c.rpm > 800,
    `${a.ev} then ${b.ev}, ${c.rpm | 0} rpm`,
  );
  c = mk('club', { hpattern: true, manualClutch: true }, 0);
  c.resetShift(0);
  move(c, 1, 300, 1);
  for (let k = 0; k <= 10; k++) a = move(c, 1, 120, 1 - k / 10, 0.45);
  a = move(c, 1, 800, 0, 0.6);
  say('pedal, clean launch', c.engineOn && c.speed > 4, `${c.speed.toFixed(1)} m/s, ${c.rpm | 0} rpm`);
} else {
  const O = existsSync(main) ? await load(main) : null;
  const lap = (m, tid, id, grip, mode, tc = 1, w = 'clear') => {
    const s = new m.Session({
        track: T(m, tid),
        spec: m.CARS[id],
        weather: w,
        tod: 'midday',
        seed: 7,
        compound: w === 'clear' ? 'medium' : 'wet',
        fuel: 20,
        start: 'rolling',
        aids: {
          abs: 1,
          tc,
          esc: mode === 'keys' ? 1 : 0,
          damage: 1,
          wear: 1,
          fuelUse: 1,
          autoGear: true,
          autoLimiter: true,
          steerHelp: 0.8,
          padCurve: 1.5,
        },
      }),
      c = s.car,
      L = new m.LineDriver(c, grip),
      cl = (v, a, b) => Math.min(b, Math.max(a, v)),
      tg = [];
    let time = 0,
      ck = 0,
      n = 0,
      hits = 0,
      key = 0,
      kt = 0,
      wob = 0,
      wn = 0,
      lo = c.rpm;
    while (!time && ck < 260) {
      const d = L.drive(0.002),
        x = cl((L.want - (s.ctl.dir ?? 0)) / (s.ctl.span ?? 0.2), -1, 1);
      let raw = { mode: 'pad', steer: Math.sign(x) * Math.pow(Math.abs(x), 1 / 1.5), throttle: d.throttle, brake: d.brake };
      if (mode === 'keys') {
        if ((kt -= 0.002) < 0) {
          kt = 0.05;
          const u = s.ctl.steer;
          key = x > u + 0.12 ? 1 : x < u - 0.12 ? -1 : 0;
          if (Math.abs(x) > 0.5 && x * u > 0 && Math.abs(u) > 0.3) key = x > 0 ? (u < x + 0.1 ? 1 : 0) : u > x - 0.1 ? -1 : 0;
        }
        raw = { mode: 'keys', steer: key, throttle: d.throttle > 0.35 ? 1 : 0, brake: d.brake > 0.25 ? 1 : 0 };
      }
      s.update(0.002, raw);
      ck += 0.002;
      tg[c.gearTarget] = (tg[c.gearTarget] || 0) + 0.002;
      // wobble: revs falling while the driver asks for more, away from gear changes
      if (c.shiftT > 0) lo = c.rpm;
      else if (c.input.throttle > 0.5) {
        lo = Math.max(lo * 0.9999, c.rpm);
        wob += (lo - c.rpm) / c.rpm;
        wn++;
      } else lo = c.rpm;
      for (const e of s.events.splice(0)) {
        if (e.type === 'lap') time = e.lap.time;
        if (e.type === 'impact') hits++;
        if (e.type === 'shift') n++;
      }
    }
    return {
      time,
      n,
      hits,
      wob: (100 * wob) / wn,
      tg: tg
        .map((x) => Math.round(x))
        .slice(1)
        .join('/'),
    };
  };
  for (const [id, g, mode] of [
    ['gt', 0.8, 'pad'],
    ['formula', 0.76, 'pad'],
    ['club', 0.74, 'keys'],
  ])
    for (const tid of ['kestrel', 'marrow'])
      for (const tc of [1, 2]) {
        const b = lap(M, tid, id, g, mode, tc),
          a = O && lap(O, tid, id, g, mode, tc);
        say(
          `${id} ${tid} tc${tc}`,
          b.time > 0 && !b.hits,
          `${a ? a.time.toFixed(2) + ' s -> ' : ''}${b.time.toFixed(2)} s, ${a ? a.n + ' -> ' : ''}${b.n} shifts, rev sag under power ${a ? a.wob.toFixed(1) + ' -> ' : ''}${b.wob.toFixed(1)} %, gears ${b.tg}`,
        );
      }
}
process.exit(bad ? 1 : 0);
