// One time-trial session: car, driver aids, weather, pit crew and clock.
import { Car } from './car.js';
import { Controls, LineDriver } from './driver.js';
import { Weather } from './weather.js';
import { LapTimer } from './timing.js';
import { COMPOUNDS } from './cars.js';

export class Session {
  constructor(o) {
    this.o = o;
    this.track = o.track;
    this.spec = o.spec;
    const a = (this.aids = o.aids);
    this.weather = new Weather(o.weather, o.tod, o.seed || (Math.random() * 1e5) | 0);
    this.car = new Car(o.spec, o.track, this.weather, {
      setup: o.setup,
      compound: o.compound,
      fuel: o.fuel,
      abs: a.abs,
      tc: a.tc,
      damage: a.damage,
      wear: a.wear,
      fuelUse: a.fuelUse,
      hpattern: a.hpattern,
      manualClutch: a.manualClutch,
    });
    this.ctl = new Controls(this.car, a);
    this.timer = new LapTimer(o.track, this.car);
    this.pit = {
      inLane: false,
      state: 'none',
      t: 0,
      total: 0,
      order: { compound: o.compound, fuel: 0, repair: true, tyres: true },
      speeding: 0,
      penalty: 0,
      warned: false,
      phase: 0,
    };
    this.events = [];
    this.t = 0;
    this.auto = null;
    this.ghostT = 0;
    this.start(o.start || 'rolling');
  }
  start(where) {
    const t = this.track,
      c = this.car,
      p = t.pit;
    this.pit.state = 'none';
    this.pit.inLane = false;
    this.car.boxed = false;
    if (where === 'garage') {
      const s = ((p.boxS % t.length) + t.length) % t.length;
      c.place(s, p.side * p.boxD, 0, 0);
      this.pit.inLane = true;
      this.pit.state = 'left';
      this.pit.leftAt = c.pos.slice();
      c.pitLimiter = !!this.aids.autoLimiter;
    } else {
      const last = t.corners[t.corners.length - 1],
        s = last.s1 + 6;
      if (where === 'grid') c.place(t.length - 12, -2.9, 0);
      else c.place(s, t.lineLat[Math.round(s / t.ds) % t.N], Math.min(38, Math.sqrt(last.r * 9.81 * 1.25)));
      c.pitLimiter = false;
    }
    this.timer.reset();
    this.events.push({ type: 'start', where });
  }
  // put the car back on the road after a crash, keeping its damage
  recover() {
    const c = this.car,
      t = this.track,
      s = c.loc.s;
    if (this.pit.inLane && this.pit.state === 'service') return;
    const inPit = this.pit.inLane,
      lat = inPit ? t.pit.center[c.loc.i] : t.lineLat[c.loc.i]; // the lane tapers at both ends
    c.place(s, lat, 0, 0);
    for (const w of c.wheels)
      if (w.off || Math.abs(w.bend) > 0.05) {
        w.off = false;
        w.hits = Math.min(w.hits, 0.1);
        w.bend *= 0.25;
        w.camD *= 0.3;
      } // roadside fix, enough to reach the pits
    if (!c.engineOn && c.fuel > 0) c.engineOn = true;
    if (c.fuel <= 0) {
      c.fuel = 1.5;
      c.engineOn = true;
    }
    c.engHealth = Math.max(c.engHealth, 0.6);
    this.timer.invalidate('Reset to track');
    this.events.push({ type: 'recover' });
  }
  setAuto(on, grip = 0.86) {
    this.auto = on ? new LineDriver(this.car, grip * (this.weather.B > 0.05 ? 0.62 : 1)) : null;
  }
  update(dt, raw) {
    this.t += dt;
    const c = this.car,
      t = this.track,
      p = t.pit,
      P = this.pit;
    this.weather.update(dt);
    if (this.auto) raw = this.auto.drive(dt);
    // braking for the box must not select reverse, unless the car has gone past it or stands beside it
    this.ctl.noRev = P.inLane && P.state === 'none' && P.dist < 5 && P.dist > -2.2 && Math.abs(P.latErr) < 2;
    this.ctl.update(dt, raw);
    if (P.state === 'service') {
      c.input.throttle = 0;
      c.input.brake = 1;
    }
    if (P.inLane && this.aids.autoLimiter && P.state !== 'service') this.limitAssist();
    c.step(dt);
    // pit lane
    let s = c.loc.s;
    if (s > t.length / 2) s -= t.length;
    const side = c.loc.lat * p.side,
      pc = Math.abs(p.center[c.loc.i]);
    const wall = t.islands[0],
      raceSide = wall && s > wall.s0 && s < wall.s1 && side < Math.abs(wall.d0); // running wide along the pit wall
    const lane = pc > 0 && !raceSide && side > t.hwL[c.loc.i] + 1.2 && s > p.s0 && s < p.s3;
    if (lane !== P.inLane) {
      P.inLane = lane;
      this.events.push({ type: lane ? 'pitIn' : 'pitOut' });
      if (!lane) {
        P.state = 'none';
        c.pitLimiter = false;
        P.warned = false;
        P.speeding = 0;
      }
    }
    if (lane) {
      const lim = s > p.limitS0 && s < p.limitS1;
      if (this.aids.autoLimiter) c.pitLimiter = lim || (s <= p.limitS0 && c.fwdSpeed < p.speed);
      if (lim && c.fwdSpeed > p.speed + 0.8) {
        P.speeding += dt;
        if (P.speeding > 0.15 && !P.warned) {
          P.warned = true;
          P.penalty += 5;
          this.events.push({ type: 'speeding' });
        }
      }
      const dist = p.boxS - s,
        latErr = side - p.boxD;
      P.dist = dist;
      P.latErr = latErr;
      if (P.state === 'none' && Math.abs(dist) < 2.2 && Math.abs(latErr) < 2.0 && c.speed < 0.6 && c.input.throttle < 0.35)
        this.beginService();
      if (P.state === 'service') this.service(dt);
      if (P.state === 'left' && P.leftAt && Math.hypot(c.pos[0] - P.leftAt[0], c.pos[2] - P.leftAt[2]) > 12) P.state = 'done';
    }
    this.timer.update(dt, lane, pc > 0 && side > 0);
    if (this.timer.events.length) this.events.push(...this.timer.events.splice(0));
    if (c.events.length) this.events.push(...c.events.splice(0));
  }
  // brake for the pit speed line when the driver does not
  limitAssist() {
    const c = this.car,
      p = this.track.pit;
    let s = c.loc.s;
    if (s > this.track.length / 2) s -= this.track.length;
    if (s > p.limitS1) return;
    const past = s > p.limitS0,
      v = c.fwdSpeed,
      need = (v * v - (p.speed - 0.6) ** 2) / (2 * Math.max(0.1, p.limitS0 - s));
    if (v > p.speed - 0.3 && (need > 4 || past)) {
      c.input.throttle = 0;
      c.input.brake = Math.max(c.input.brake, Math.min(1, past ? (v - p.speed + 0.3) * 0.5 : need / 13));
    }
  }
  serviceTimes() {
    const o = this.pit.order,
      c = this.car,
      q = this.spec.pit,
      D = c.dmg;
    // A driver who never opened the pit plan should be able to leave on an empty tank.
    const request = !o.set && !o.fuel && c.fuel < 2 ? 10 : o.fuel;
    const fuel = Math.min(request, this.spec.fuelMax - c.fuel);
    const ty = o.tyres ? q.tyres + c.wheels.filter((w) => w.off).length * 4 : 0,
      fu = fuel > 0 ? 1.2 + fuel / q.fuel : 0;
    const dmg =
      (o.tyres ? 0 : c.wheels.filter((w) => w.off).length * 4) + // no new set to replace it
      Math.min(1, D.front) * 7 +
      Math.min(1, D.rear) * 7 +
      (Math.min(1, D.left) + Math.min(1, D.right)) * 3 +
      (D.wingF ? 4 : 0) +
      (D.wingR ? 5 : 0) +
      c.wheels.reduce((a, w) => a + Math.min(3, Math.abs(w.bend) * 40), 0) +
      (1 - c.engHealth) * 14;
    const re = o.repair && dmg > 0.4 ? (2 + dmg) * q.repair : 0;
    return {
      tyres: ty,
      fuel: fu,
      repair: re,
      litres: fuel,
      total: Math.max(ty, this.spec.id === 'formula' ? fu : 0) + (this.spec.id === 'formula' ? 0 : fu) + re,
    };
  }
  beginService() {
    const P = this.pit,
      T = this.serviceTimes();
    P.state = 'service';
    P.t = 0;
    P.times = T;
    P.total = Math.max(1, T.total) + P.penalty;
    this.car.boxed = true;
    P.from = this.car.fuel;
    P.done = {};
    this.events.push({ type: 'service', times: T, total: P.total, penalty: P.penalty, order: { ...P.order } });
  }
  service(dt) {
    const P = this.pit,
      c = this.car,
      T = P.times,
      o = P.order;
    P.t += dt;
    const t = P.t - P.penalty;
    const par = this.spec.id === 'formula',
      fStart = par ? 0.3 : T.tyres + 0.6;
    // engine off while the hose is on, and back on in time to leave; the formula car has no starter of its own and keeps running
    if (!par && T.fuel > 1.6) {
      if (!P.done.off && t > fStart - 0.2) {
        P.done.off = true;
        c.engineOn = false;
      }
      if (P.done.off && !P.done.crank && P.t > P.total - 1.1) {
        P.done.crank = true;
        c.crank(0.8);
      }
    }
    if (T.fuel > 0 && t > fStart)
      c.fuel = Math.min(P.from + T.litres, P.from + T.litres * Math.min(1, (t - fStart) / Math.max(0.5, T.fuel - 1.2)));
    if (t > T.tyres * 0.75 && T.tyres > 0 && !P.done.tyres) {
      P.done.tyres = true;
      for (const w of c.wheels) {
        if (w.off) w.hits = 0;
        w.off = false;
      }
      c.newTyres(COMPOUNDS[o.compound]);
      this.events.push({ type: 'newTyres', compound: o.compound });
    }
    if (P.t >= P.total) {
      if (T.fuel > 0) c.fuel = P.from + T.litres;
      if (T.repair > 0) {
        const f = c.fuel;
        for (const w of c.wheels) if (w.off) ((w.punct = false), (w.flat = 0));
        c.resetDamage();
        c.fuel = f;
        this.events.push({ type: 'repaired' });
      }
      c.engineOn = c.fuel > 0;
      P.state = 'left';
      P.leftAt = c.pos.slice();
      P.penalty = 0;
      c.boxed = false;
      c.requestGear(1);
      c.updateMass();
      this.events.push({ type: 'release', t: P.t });
    }
  }
}
