// Gear changes: what the driver asks for, and what each kind of gearbox makes of it.
//   dog       sequential race box: ignition cut, a moment in neutral, the next dogs slam in
//   seamless  the next gear is already waiting: no neutral on the way up, only a dip in torque
//   synchro   road box with a lever: clutch, gate, synchro, clutch
// Mixed into Car. Nothing here allocates per step.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  LEVER = { kind: 'synchro', straight: [0.19, 0.21], cross: [0.23, 0.25], first: 0.28, drop: 0.075, bite: 0.08 };
const lane = (g) => (g < 0 ? 0 : (g + 1) >> 1); // which slot of the H a gear sits in

export const gearbox = {
  boxOf() {
    return this.opt.hpattern && this.spec.box.kind !== 'synchro' ? LEVER : this.spec.box;
  },
  resetShift(g) {
    this.gear = this.gearTarget = this.lastGear = g;
    this.shiftT = 0;
    this.shiftDur = 0.05;
    this.shiftKind = '';
    this.shiftUp = false;
    this.wish = null; // a gear asked for but not possible yet
    this.wishT = 0;
    this.biteT = 0;
    this.burn = 1; // share of the ignition that is firing: cut by shifts and the limiter
    this.cutting = 0;
    this.leverT = 0;
    this.crankT = 0;
    this.stalled = false;
    this.noT = 0;
    if (!this.lever) this.lever = { from: 0, to: 0, p: 1 };
    this.lever.from = this.lever.to = g;
    this.lever.p = 1;
  },
  // engine speed that road speed asks for in a gear
  syncRpm(g) {
    return g === 0
      ? 0
      : ((Math.abs(this.fwdSpeed) / this.wheels[2].r0) * (g > 0 ? this.spec.gears[g - 1] : -this.spec.rev) * this.finalD * 30) / Math.PI;
  },
  tooFast(g, k = 1.03) {
    return g > 0 && g < (this.gear || this.lastGear || 99) && this.syncRpm(g) > this.spec.engine.limit * k;
  },
  refuse() {
    if (this.noT > 0) return false;
    this.noT = 0.35;
    this.events.push({ type: 'refuse' });
    return false;
  },
  // any gear, from the automatic box, the number keys or the pit crew
  requestGear(g) {
    if (g > this.spec.gears.length || g < -1) return false;
    if (g < 0 && this.fwdSpeed > 3) return false;
    if (g === this.gearTarget) {
      this.wish = null;
      return false;
    }
    if (this.shiftT > 0) return this.want(g, 0.3);
    if (this.tooFast(g)) return this.refuse();
    this.begin(g);
    return true;
  },
  // one pull on a paddle. Early or repeated pulls are kept for a moment and done one gear at a time
  paddle(d) {
    let g = (this.wish ?? this.gearTarget) + d;
    if (Math.abs(this.fwdSpeed) > 3) {
      // rolling: down never means neutral, and up from neutral finds the lowest gear that fits the speed
      if (d < 0 && g === 0) return this.wish === null ? this.refuse() : false;
      if (d > 0 && this.gearTarget === 0) while (g < this.spec.gears.length && this.syncRpm(g) > this.spec.engine.limit) g++;
      if (this.gearTarget === 0) return g > 0 && this.shiftT <= 0 ? (this.begin(g), true) : false;
    }
    if (g > this.spec.gears.length || g < -1 || Math.abs(g - this.gearTarget) > 2) return false;
    if (this.shiftT <= 0 && !this.tooFast(g)) return this.requestGear(g);
    if (g === this.gearTarget) {
      this.wish = null;
      return true;
    }
    return this.want(g, this.shiftT > 0 ? 0.3 : 0.16);
  },
  want(g, t) {
    this.wish = g;
    this.wishT = t;
    return true;
  },
  // a real H shifter, read every frame: g is the gate the lever sits in, 0 between gates
  shifter(g) {
    if (g > this.spec.gears.length || g === this.gearTarget) return;
    if (g === 0) {
      this.leverT = 0;
      this.begin(0);
      return;
    }
    const pedal = this.opt.manualClutch,
      open = this.input.clutch > 0.45,
      gap = this.syncRpm(g) - this.rpm;
    if (g < 0 && this.fwdSpeed > 3) return;
    if (this.tooFast(g, pedal ? 1.15 : 1.03)) this.refuse();
    else if (pedal && !open && Math.abs(gap) > 450) {
      if (this.noT <= 0) {
        this.noT = 0.24;
        this.events.push({ type: 'grind', k: clamp(Math.abs(gap) / 3000, 0.3, 1) });
      }
    } else this.begin(g, true);
  },
  begin(g, held) {
    const b = this.boxOf(),
      from = this.gear || this.lastGear,
      up = g > from;
    let t,
      kind = b.kind;
    if (g === 0) t = 0.04;
    else if (held) {
      // the hand has done the travel: what is left is the synchro working through the speed difference
      t = 0.045 + Math.min(0.09, Math.abs(this.syncRpm(g) - this.syncRpm(this.lastGear)) * 0.00002);
      if (this.leverT < 0.06) t += 0.06;
    } else if (kind === 'synchro')
      t = g === 1 && from > 1 ? b.first : (lane(g) === lane(from) || Math.abs(g - from) > 1 ? b.straight : b.cross)[up ? 0 : 1];
    else t = up ? this.spec.shiftUp : this.spec.shiftDn;
    if (kind === 'seamless' && (!up || this.gear < 1)) kind = 'dog';
    if (this.gear) this.lastGear = this.gear;
    this.shiftFrom = from;
    this.gearTarget = g;
    this.shiftUp = up;
    this.shiftKind = kind;
    this.shiftHeld = !!held;
    this.shiftT = this.shiftDur = t;
    this.wish = null;
    if (kind !== 'seamless') this.gear = 0;
    this.lever.from = from;
    this.lever.to = g;
    this.lever.p = 0;
    this.events.push({ type: 'shift', up, from, to: g, dur: t, kind: b.kind, held: !!held });
  },
  // called every step before the engine: returns the throttle the engine may use
  stepShift(dt, thr, wheelOm) {
    const s = this.spec,
      pedal = this.opt.manualClutch;
    if (this.noT > 0) this.noT -= dt;
    if (this.gear === 0) this.leverT += dt;
    if (this.biteT > 0) this.biteT -= dt;
    if (this.shiftT > 0) {
      const b = this.boxOf(),
        g = this.gearTarget,
        sync = g === 0 ? this.we : Math.abs(wheelOm * (g > 0 ? s.gears[g - 1] : s.rev) * this.finalD);
      this.shiftT -= dt;
      this.lever.p = clamp(1 - this.shiftT / this.shiftDur, 0, 1);
      if (this.shiftKind === 'seamless') {
        this.burn = Math.min(this.burn, b.dip);
        if (this.lever.p > 0.35) this.gear = g;
      } else if (!pedal && g !== 0) {
        if (this.shiftUp) {
          if (b.kind === 'synchro') thr = 0;
          else this.burn = 0;
          const low = Math.max(sync, s.engine.idle * 0.105);
          if (this.we > low) this.we -= (this.we - low) * Math.min(1, dt / b.drop);
        } else thr = this.we < sync * (b.over || 1) ? Math.max(thr, b.blip || 0.75) : 0;
      }
      if (this.shiftT <= 0) {
        this.shiftT = 0;
        this.gear = g;
        if (g) this.lastGear = g;
        this.lever.p = 1;
        this.boxT = b.gap || 0;
        if (!pedal) this.biteT = b.bite || 0;
      }
    } else if (this.boxT > 0) this.boxT -= dt;
    else if (this.wish !== null) {
      // sequential boxes work through a double pull one gear at a time
      const step = this.gearTarget + Math.sign(this.wish - this.gearTarget),
        g = this.boxOf().kind === 'synchro' ? this.wish : step;
      this.wishT -= dt;
      if (!this.tooFast(g) && !(g < 0 && this.fwdSpeed > 3)) {
        const w = this.wish;
        this.begin(g);
        if (w !== g) this.want(w, 0.3);
      } else if (this.wishT <= 0) {
        this.wish = null;
        this.refuse();
      }
    }
    return thr;
  },
  // rev limiter: each engine has its own rhythm
  stepLimiter(dt, rpm) {
    const E = this.spec.engine;
    if (rpm > E.limit) this.limiterT = E.cut;
    if (this.limiterT > 0) {
      this.limiterT -= dt;
      this.burn = 0;
    }
  },
  // with a real clutch pedal the engine can be stalled, and over-revved by a wrong gate
  stepAbuse(dt, rpm, cl, ratio) {
    const E = this.spec.engine;
    if (this.crankT > 0) {
      this.crankT -= dt;
      this.we += (E.idle * 0.026 - this.we) * Math.min(1, dt / 0.06);
      if (this.crankT <= 0) {
        this.engineOn = this.fuel > 0;
        this.stalled = false;
        if (this.engineOn) {
          this.we = Math.max(this.we, E.idle * 0.055);
          this.events.push({ type: 'fire' });
        }
      }
      return;
    }
    if (this.stalled) {
      if (cl < 0.3 || this.gear === 0 || !this.opt.manualClutch) this.crank(0.75);
      return;
    }
    if (!this.opt.manualClutch) return;
    if (this.engineOn && !this.boxed && ratio !== 0 && cl > 0.35 && rpm < E.idle * 0.45) {
      this.engineOn = false;
      this.stalled = true;
      this.events.push({ type: 'stall' });
    }
    if (rpm > E.limit * 1.03) {
      if (!this.overT) this.events.push({ type: 'overrev', rpm });
      this.overT = 0.5;
      if (this.opt.damage) this.engHealth = Math.max(0.3, this.engHealth - (rpm / E.limit - 1.02) * 2.7 * dt);
    } else if (this.overT > 0) this.overT = Math.max(0, this.overT - dt);
  },
  // turn the engine over on the starter; it fires at the end
  crank(t) {
    if (this.crankT > 0) return;
    this.engineOn = false;
    this.crankT = t;
    this.events.push({ type: 'crank', t });
  },
};
