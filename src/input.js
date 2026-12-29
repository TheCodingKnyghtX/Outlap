// Keyboard, controllers, wheels and touch, reduced to one driving state.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const KEYMAP = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  hand: ['Space'],
  shiftUp: ['KeyE', 'ShiftRight'],
  shiftDown: ['KeyQ', 'ControlRight'],
  clutch: ['KeyX'],
  camera: ['KeyC'],
  recover: ['KeyR'],
  restart: ['Backspace'],
  limiter: ['KeyL'],
  pit: ['KeyP'],
  pause: ['Escape'],
  look: ['KeyB'],
  hud: ['KeyH'],
  telemetry: ['KeyT'],
  ghost: ['KeyG'],
  line: ['KeyN'],
};
const PADMAP = {
  shiftUp: [5, 1],
  shiftDown: [4, 2],
  hand: [0],
  camera: [3],
  pause: [9],
  recover: [8],
  look: [11],
  pit: [12],
  limiter: [15],
  hud: [13],
  telemetry: [14],
};
export const WHEEL_ACTIONS = [
  ['steer', 'Steering', 'axis'],
  ['throttle', 'Throttle', 'pedal'],
  ['brake', 'Brake', 'pedal'],
  ['clutch', 'Clutch', 'pedal'],
  ['shiftUp', 'Shift up', 'btn'],
  ['shiftDown', 'Shift down', 'btn'],
  ['camera', 'Change camera', 'btn'],
  ['pause', 'Pause', 'btn'],
  ['recover', 'Back to track', 'btn'],
  ['pit', 'Pit menu', 'btn'],
  ['limiter', 'Pit limiter', 'btn'],
  ['look', 'Look back', 'btn'],
  ['gear1', 'Gear 1', 'btn'],
  ['gear2', 'Gear 2', 'btn'],
  ['gear3', 'Gear 3', 'btn'],
  ['gear4', 'Gear 4', 'btn'],
  ['gear5', 'Gear 5', 'btn'],
  ['gear6', 'Gear 6', 'btn'],
  ['gear7', 'Gear 7', 'btn'],
  ['gearR', 'Reverse', 'btn'],
];
// only these take the car over from a wheel: the camera key or Esc must not
const DRIVE_KEYS = new Set(['throttle', 'brake', 'left', 'right'].flatMap((a) => KEYMAP[a]));
const WHEELISH = /wheel|moza|fanatec|thrustmaster|simagic|cammus|simucube|g29|g920|g923|g27|g25|t150|t300|t248|346e/i;
export class Input {
  constructor(cfg) {
    this.cfg = cfg;
    this.down = new Set();
    this.pressed = new Set();
    this.prev = {};
    this.mode = 'keys';
    this.s = { mode: 'keys', steer: 0, throttle: 0, brake: 0, clutch: 0, hand: 0, look: 0 };
    this.touch = { on: false, steer: 0, thr: 0, brk: 0 };
    this.navT = 0;
    this.gearHeld = null;
    this.capture = null;
    this.navs = [];
    this.lastPad = null;
    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input[type=text]')) return;
      const drive = this.driving;
      if (drive && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Backspace'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.down.add(e.code);
        if (drive || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code)) this.pressed.add(e.code);
        if (drive && DRIVE_KEYS.has(e.code)) this.setMode('keys');
      }
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => {
      this.down.clear();
    });
    addEventListener('gamepadconnected', (e) => this.onPad?.(e.gamepad, true));
    addEventListener('gamepaddisconnected', (e) => this.onPad?.(e.gamepad, false));
  }
  setMode(m) {
    if (this.mode !== m) {
      this.mode = m;
      this.onMode?.(m);
    }
  }
  pads() {
    try {
      return [...(navigator.getGamepads?.() || [])].filter(Boolean);
    } catch (e) {
      return [];
    }
  }
  static isWheel(p) {
    return p.mapping !== 'standard' || WHEELISH.test(p.id);
  }
  key(a) {
    return KEYMAP[a].some((k) => this.down.has(k));
  }
  hit(a) {
    let r = false;
    for (const k of KEYMAP[a] || []) if (this.pressed.has(k)) r = true;
    return r || this.padHit?.has(a);
  }
  readBind(b, pads) {
    const p = pads.find((q) => q.id === b.pad);
    if (!p) return null;
    if (b.axis !== undefined) {
      const v = p.axes[b.axis];
      return v === undefined ? null : v;
    }
    return p.buttons[b.btn] ? p.buttons[b.btn].value : null;
  }
  poll(dt) {
    const s = this.s,
      pads = this.pads(),
      W = this.cfg.wheel?.binds,
      hits = (this.padHit = new Set()),
      edge = (k, v) => {
        if (v && !this.prev[k]) hits.add(k);
        this.prev[k] = v;
      };
    // wheel, once it has been set up
    let wheel = null;
    if (W?.steer) {
      const v = this.readBind(W.steer, pads);
      if (v !== null) {
        const ped = (b) => {
          if (!b) return 0;
          const q = this.readBind(b, pads);
          return q === null ? 0 : clamp(((q - b.rest) / (b.full - b.rest || 1)) * 1.02 - 0.01, 0, 1);
        };
        wheel = {
          steer: clamp((v - (W.steer.center || 0)) * W.steer.sign, -1, 1),
          throttle: ped(W.throttle),
          brake: Math.pow(ped(W.brake), this.cfg.brakeGamma || 1),
          clutch: ped(W.clutch),
        };
        for (const [a, , t] of WHEEL_ACTIONS)
          if (t === 'btn' && W[a]) {
            const on = (this.readBind(W[a], pads) || 0) > 0.5;
            edge(a, on);
            if (a === 'look') wheel.look = on ? 1 : 0;
          }
        // take over again once it has moved from where it was when it lost the car,
        // whatever the frame rate, and no driving key is held
        const ws = this.lastWheel,
          moved = (k, d) => Math.abs(ws[k] - wheel[k]) > d;
        if (
          !ws ||
          (![...DRIVE_KEYS].some((k) => this.down.has(k)) && (moved('steer', 0.015) || moved('throttle', 0.05) || moved('brake', 0.05)))
        )
          this.setMode('wheel');
        if (this.mode === 'wheel') this.lastWheel = { ...wheel };
      } else this.lastWheel = null;
    }
    // controller
    let pad = null;
    const p = pads.find((q) => q.mapping === 'standard' && !(W?.steer && q.id === W.steer.pad));
    this.lastPad = p || null;
    if (p) {
      const dz = (v, d) => Math.sign(v) * clamp((Math.abs(v) - d) / (1 - d - 0.02), 0, 1),
        b = (i) => (p.buttons[i] ? p.buttons[i].value : 0);
      pad = {
        steer: -dz(p.axes[0] || 0, this.cfg.deadzone ?? 0.08),
        throttle: dz(b(7), 0.03),
        brake: dz(b(6), 0.03),
        hand: b(0) > 0.5 ? 1 : 0,
        look: b(11) > 0.5 ? 1 : 0,
        lx: p.axes[2] || 0,
        ly: p.axes[3] || 0,
      };
      for (const a in PADMAP)
        if (!this.cfg.wheelOnly)
          edge(
            'p_' + a,
            PADMAP[a].some((i) => b(i) > 0.5),
          );
      for (const a in PADMAP) if (hits.has('p_' + a)) hits.add(a);
      if (Math.abs(pad.steer) > 0.1 || pad.throttle > 0.1 || pad.brake > 0.1 || [...hits].some((h) => h.startsWith('p_')))
        this.setMode('pad');
    }
    // menu navigation from any controller
    const nav = { up: 0, down: 0, left: 0, right: 0, ok: 0, back: 0, start: 0, tabL: 0, tabR: 0 };
    for (const q of pads) {
      const b = (i) => (q.buttons[i] ? q.buttons[i].pressed : false);
      if (q.mapping === 'standard') {
        if (b(12) || q.axes[1] < -0.6) nav.up = 1;
        if (b(13) || q.axes[1] > 0.6) nav.down = 1;
        if (b(14) || q.axes[0] < -0.6) nav.left = 1;
        if (b(15) || q.axes[0] > 0.6) nav.right = 1;
        if (b(0)) nav.ok = 1;
        if (b(1)) nav.back = 1;
        if (b(9)) nav.start = 1;
        if (b(4)) nav.tabL = 1;
        if (b(5)) nav.tabR = 1;
      }
    }
    this.navs.length = 0;
    let held = false;
    for (const k in nav) {
      const on = nav[k],
        was = this.prev['n_' + k];
      if (on && !was) {
        this.navs.push(k);
        this.navT = 0.38;
      } else if (on && 'updownleftright'.includes(k)) held = k;
      this.prev['n_' + k] = on;
    }
    if (held) {
      this.navT -= dt;
      if (this.navT < 0) {
        this.navs.push(held);
        this.navT = 0.09;
      }
    }
    const T = this.touch,
      m = this.mode;
    s.mode = m;
    s.look = 0;
    s.hand = 0;
    s.clutch = 0;
    if (m === 'wheel' && wheel) {
      Object.assign(s, wheel);
      s.mode = 'wheel';
      s.hand = this.key('hand') ? 1 : 0;
    } else if (m === 'pad' && pad) {
      s.mode = 'pad';
      s.steer = pad.steer;
      s.throttle = pad.throttle;
      s.brake = pad.brake;
      s.hand = pad.hand;
      s.look = pad.look;
      s.lx = pad.lx;
      s.ly = pad.ly;
    } else if (m === 'touch') {
      s.mode = 'pad';
      s.steer = T.steer;
      s.throttle = T.thr;
      s.brake = T.brk;
    } else {
      s.mode = 'keys';
      s.steer = (this.key('left') ? 1 : 0) - (this.key('right') ? 1 : 0);
      s.throttle = this.key('throttle') ? 1 : 0;
      s.brake = this.key('brake') ? 1 : 0;
      s.clutch = this.key('clutch') ? 1 : 0;
      s.hand = this.key('hand') ? 1 : 0;
    }
    if (this.key('look')) s.look = 1;
    if (this.capture) this.captureStep(pads);
    return s;
  }
  // H-pattern: returns the gear the shifter is in, 0 for neutral, null when there is none
  hGear() {
    const W = this.cfg.wheel?.binds;
    if (!W || !W.gear1) {
      for (let g = 1; g <= 7; g++) if (this.pressed.has('Digit' + g)) return { tap: g };
      if (this.pressed.has('Digit0')) return { tap: 0 };
      if (this.pressed.has('Minus')) return { tap: -1 };
      return null;
    }
    const pads = this.pads();
    for (let g = 1; g <= 7; g++) if (W['gear' + g] && (this.readBind(W['gear' + g], pads) || 0) > 0.5) return { hold: g };
    if (W.gearR && (this.readBind(W.gearR, pads) || 0) > 0.5) return { hold: -1 };
    return { hold: 0 };
  }
  endFrame() {
    this.pressed.clear();
  }
  // calibration: watch every axis and button until one clearly moves
  startCapture(kind, done) {
    this.capture = {
      kind,
      done,
      base: this.pads().map((p) => ({ id: p.id, axes: [...p.axes], btn: p.buttons.map((b) => b.value) })),
      best: null,
      t: performance.now(),
    };
  }
  cancelCapture() {
    this.capture = null;
  }
  captureStep(pads) {
    const c = this.capture;
    for (const p of pads) {
      let b = c.base.find((q) => q.id === p.id);
      if (!b) {
        c.base.push({ id: p.id, axes: [...p.axes], btn: p.buttons.map((q) => q.value) });
        continue;
      }
      if (c.kind === 'btn') {
        for (let i = 0; i < p.buttons.length; i++)
          if (p.buttons[i].value > 0.6 && b.btn[i] < 0.4) {
            const r = { pad: p.id, btn: i };
            this.capture = null;
            c.done(r);
            return;
          }
      } else if (c.kind === 'axis') {
        for (let i = 0; i < p.axes.length; i++) {
          const d = p.axes[i] - b.axes[i];
          if (Math.abs(d) > 0.09 && Math.abs(d) < 1.6 && !(b.axes[i] === 0 && Math.abs(p.axes[i]) > 0.95)) {
            this.capture = null;
            c.done({ pad: p.id, axis: i, sign: d < 0 ? -1 : 1, center: Math.abs(b.axes[i]) < 0.02 ? b.axes[i] : 0 });
            return;
          }
        }
      } else {
        // pedal: press fully, then release
        const all = [...p.axes.map((v, i) => ['axis', i, v, b.axes[i]]), ...p.buttons.map((q, i) => ['btn', i, q.value, b.btn[i]])],
          S = (c.seen ||= {});
        for (const [t, i, v, v0] of all) {
          if (t === 'axis' && c.skip && c.skip.pad === p.id && c.skip.axis === i) continue;
          const k = p.id + t + i,
            e = S[k] || (S[k] = { min: v, max: v, v0, t, i, pad: p.id });
          e.v = v;
          if (Math.abs(v - v0) < 0.02 && e.first === undefined) continue;
          // browsers report 0 for an axis that has not moved yet, so the first real value matters
          if (e.first === undefined) {
            e.first = v;
            if (v0 === 0 && Math.abs(v) > 0.5) e.min = e.max = v;
          }
          e.min = Math.min(e.min, v);
          e.max = Math.max(e.max, v);
          if (e.ext === undefined && Math.abs(v) > 0.88) e.ext = Math.sign(v);
          const span = e.max - e.min;
          if (span > 0.45 && (!c.best || span > c.best.max - c.best.min + 0.05) && !(t === 'btn' && c.best?.t === 'axis')) c.best = e;
        }
        const B = c.best;
        if (B) {
          const span = B.max - B.min,
            r = B.v0 !== 0 ? B.v0 : Math.abs(B.first) > 0.5 ? Math.sign(B.first) : span > 1.5 ? -B.ext : 0,
            restMax = Math.abs(B.max - r) < Math.abs(B.min - r),
            rest = restMax ? B.max : B.min,
            full = restMax ? B.min : B.max;
          c.onLevel?.(Math.min(1, Math.abs(B.v - rest) / Math.max(span, 0.7)));
          if (span > 0.7 && Math.abs(B.v - rest) < 0.08 * span) {
            B.hold ||= performance.now();
            if (performance.now() - B.hold > 170) {
              this.capture = null;
              c.done({ pad: B.pad, [B.t]: B.i, rest, full });
              return;
            }
          } else B.hold = 0;
        }
      }
    }
  }
  rumble(strong, weak, lt = 0, rt = 0) {
    const p = this.lastPad,
      a = p?.vibrationActuator;
    if (!a || this.mode !== 'pad' || !this.cfg.rumble) return;
    const now = performance.now();
    if (now - (this.rT || 0) < 55) return;
    this.rT = now;
    const k = this.cfg.rumble;
    if (strong + weak + lt + rt < 0.02) {
      if (this.rOn) {
        this.rOn = false;
        a.reset?.()?.catch?.(() => {});
      }
      return;
    }
    this.rOn = true;
    const o = { duration: 90, strongMagnitude: clamp(strong * k, 0, 1), weakMagnitude: clamp(weak * k, 0, 1) };
    try {
      const tr = a.effects?.includes?.('trigger-rumble') && lt + rt > 0.02;
      if (tr) {
        o.leftTrigger = clamp(lt * k, 0, 1);
        o.rightTrigger = clamp(rt * k, 0, 1);
      }
      a.playEffect(tr ? 'trigger-rumble' : 'dual-rumble', o)?.catch?.(() => {});
    } catch (e) {}
  }
}
