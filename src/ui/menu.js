// Setup sheet, pause sheet and dialogs.
import { TRACKS } from '../sim/trackdata.js';
import { CARS, COMPOUNDS, SETUP_DEF, defaultSetup } from '../sim/cars.js';
import { WEATHER, TIMES } from '../sim/weather.js';
import { LIVERIES } from '../render/carmesh.js';
import { CAMS } from '../game.js';
import { WHEEL_ACTIONS, Input } from '../input.js';
import { ForceFeedback } from '../ffb.js';
import { fmt } from '../sim/timing.js';
import { boardLine } from './hud.js';
import { REFS } from '../refs.js';
import { circuit } from '../sim/track.js';
const $ = (id) => document.getElementById(id);
export const el = (tag, at = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const k in at) {
    const v = at[k];
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e[k] = v;
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
};
export const PRESETS = {
  easy: {
    name: 'Relaxed',
    aids: { abs: 2, tc: 2, esc: 2, steerHelp: 1, damage: 0.5, wear: 0, fuelUse: 0, autoLimiter: true, forceAbs: true },
    line: true,
  },
  club: {
    name: 'Club',
    aids: { abs: 1, tc: 1, esc: 0, steerHelp: 0.8, damage: 1, wear: 1, fuelUse: 1, autoLimiter: true, forceAbs: true },
    line: true,
  },
  pro: {
    name: 'Pro',
    aids: { abs: 1, tc: 1, esc: 0, steerHelp: 0.4, damage: 1, wear: 1, fuelUse: 1, autoLimiter: false, forceAbs: false },
    line: false,
  },
  raw: {
    name: 'No aids',
    aids: { abs: 0, tc: 0, esc: 0, steerHelp: 0.2, damage: 1, wear: 1, fuelUse: 1, autoLimiter: false, forceAbs: false },
    line: false,
  },
};

export class Menu {
  constructor(app) {
    this.app = app;
    this.tab = 'drive';
    this.paused = false;
    this.root = $('menu');
    this.outline = {};
  }
  get cfg() {
    return this.app.cfg;
  }
  save(reload) {
    this.app.save();
    if (reload) this.app.preview();
  }
  seg(opts, val, on, o = {}) {
    const w = el('div', { class: 'seg', role: 'group', 'aria-label': o.label });
    for (const [v, t, c] of opts)
      w.append(
        el(
          'button',
          {
            'aria-pressed': String(v === val),
            onclick: () => {
              on(v);
              for (const b of w.children) b.setAttribute('aria-pressed', String(b === w._m.get(v)));
            },
          },
          c && el('i', { style: `--c:${c}` }),
          t,
        ),
      );
    w._m = new Map(opts.map(([v], i) => [v, w.children[i]]));
    return w;
  }
  segRow(label, opts, val, on, help) {
    return el(
      'div',
      { class: 'row sg' },
      el('div', { class: 'lb' }, label),
      help && el('small', {}, help),
      this.seg(opts, val, on, { label }),
    );
  }
  slider(label, o, val, on, help) {
    const f = o.fmt || ((v) => v),
      out = el('span', { class: 'val num' }, f(val)),
      i = el('input', {
        type: 'range',
        min: o.min,
        max: o.max,
        step: o.step || 1,
        value: val,
        'aria-label': label,
        oninput: () => {
          out.textContent = f(+i.value);
          on(+i.value);
        },
      });
    return el('div', { class: 'row' }, el('span', { class: 'lb' }, label), out, help && el('small', {}, help), i);
  }
  track(id) {
    if (!this.outline[id]) {
      const t = circuit(TRACKS[id]);
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let i = 0; i < t.N; i++) {
        x0 = Math.min(x0, t.x[i]);
        x1 = Math.max(x1, t.x[i]);
        z0 = Math.min(z0, t.z[i]);
        z1 = Math.max(z1, t.z[i]);
      }
      const k = 88 / Math.max(x1 - x0, z1 - z0);
      let d = '';
      for (let i = 0; i < t.N; i += 12)
        d += `${i ? 'L' : 'M'}${((t.x[i] - (x0 + x1) / 2) * k + 50).toFixed(1)} ${((t.z[i] - (z0 + z1) / 2) * k + 50).toFixed(1)}`;
      this.outline[id] = { d: d + 'Z', len: t.length, turns: t.corners.length, rise: Math.max(...t.y) - Math.min(...t.y) };
    }
    return this.outline[id];
  }
  open(paused) {
    this.paused = paused;
    this.tab = paused ? 'pause' : this.tab === 'pause' ? 'drive' : this.tab;
    this.root.hidden = false;
    this.draw();
    $('mboard').hidden = paused;
    this.board();
    setTimeout(() => this.root.querySelector('.go')?.focus({ preventScroll: true }), 30);
  }
  close() {
    this.root.hidden = true;
    $('mboard').hidden = true;
  }
  draw(keep) {
    const tabs = this.paused
      ? [
          ['pause', 'Paused'],
          ['aids', 'Aids'],
          ['controls', 'Controls'],
          ['display', 'Display'],
        ]
      : [
          ['drive', 'Drive'],
          ['setup', 'Car setup'],
          ['aids', 'Aids'],
          ['controls', 'Controls'],
          ['display', 'Display'],
          ['records', 'Records'],
        ];
    const top = keep ? this.root.querySelector('.page')?.scrollTop : 0;
    if (!tabs.some((t) => t[0] === this.tab)) this.tab = tabs[0][0];
    this.root.replaceChildren(
      el(
        'header',
        {},
        el('h1', { class: 'mark' }, 'Outlap'),
        el(
          'nav',
          { class: 'tabs', role: 'tablist' },
          tabs.map(([id, t]) =>
            el(
              'button',
              {
                role: 'tab',
                'aria-selected': String(id === this.tab),
                onclick: () => {
                  this.tab = id;
                  this.draw();
                },
              },
              t,
            ),
          ),
        ),
      ),
      el('div', { class: 'page', role: 'tabpanel' }, this[this.tab]()),
      el(
        'div',
        { class: 'foot' },
        this.paused
          ? el('button', { class: 'go', onclick: () => this.app.resume() }, 'Resume')
          : el('button', { class: 'go', onclick: () => this.app.go() }, 'Go to track'),
      ),
    );
    this.root.querySelector('[aria-selected=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (keep) this.root.querySelector('.page').scrollTop = top;
  }
  shiftTab(d) {
    const b = [...this.root.querySelectorAll('.tabs button')],
      i = b.findIndex((x) => x.getAttribute('aria-selected') === 'true'),
      n = b[(i + d + b.length) % b.length];
    n.click();
    this.root.querySelector('.tabs [aria-selected=true]').focus();
  }

  drive() {
    const c = this.cfg,
      tk = el('div', { class: 'pick' }),
      cars = el('div', { class: 'pick cars' }),
      sw = el('div', { class: 'sw', role: 'group', 'aria-label': 'Paint' });
    for (const id in TRACKS) {
      const t = TRACKS[id],
        o = this.track(id);
      tk.append(
        el(
          'button',
          {
            'aria-pressed': String(id === c.track),
            onclick: () => {
              c.track = id;
              this.save(true);
              this.draw(true);
            },
          },
          el('span', { html: `<svg viewBox="0 0 100 100"><path d="${o.d}"/></svg>` }),
          el(
            'span',
            {},
            el('b', {}, t.name),
            el(
              'span',
              {},
              `${t.place}. ${this.len(o.len)}, ${o.turns} corners, ${c.mph ? Math.round(o.rise * 3.281) + ' ft' : Math.round(o.rise) + ' m'} of climb.`,
            ),
          ),
        ),
      );
    }
    for (const id in CARS) {
      const s = CARS[id];
      cars.append(
        el(
          'button',
          {
            'aria-pressed': String(id === c.car),
            onclick: () => {
              c.car = id;
              if (!s.compounds.includes(c.compound)) c.compound = s.compounds[0];
              c.fuel = null;
              this.save(true);
              this.draw(true);
            },
          },
          el('span', {}, el('b', {}, s.name), el('span', {}, `${s.kind}. ${s.blurb}`)),
        ),
      );
    }
    for (const l of LIVERIES)
      sw.append(
        el('button', {
          'aria-pressed': String(l.id === c.livery),
          'aria-label': l.name,
          title: l.name,
          style: `--a:${l.base};--b:${l.a}`,
          onclick: (e) => {
            c.livery = l.id;
            for (const b of sw.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
            this.save(true);
          },
        }),
      );
    const s = CARS[c.car],
      num = el('input', {
        type: 'text',
        inputmode: 'numeric',
        maxlength: 2,
        value: c.number,
        'aria-label': 'Race number',
        style:
          'width:58px;border:1.5px solid var(--rule);border-radius:3px;background:none;padding:4px 8px;font-weight:700;user-select:text;-webkit-user-select:text',
        onchange: () => {
          c.number = num.value.replace(/\D/g, '').slice(0, 2) || '27';
          num.value = c.number;
          this.save(true);
        },
      });
    const fuel = c.fuel ?? s.fuelStart;
    return el(
      'div',
      {},
      el('h2', {}, 'Circuit'),
      tk,
      el('h2', {}, 'Car'),
      cars,
      el(
        'div',
        { style: 'display:flex;gap:16px;align-items:end;justify-content:space-between' },
        sw,
        el('label', { style: 'display:flex;gap:8px;align-items:center;font-weight:600' }, 'Number', num),
      ),
      el('h2', {}, 'Weather'),
      this.seg(
        Object.entries(WEATHER).map(([k, w]) => [k, w.name]),
        c.weather,
        (v) => {
          c.weather = v;
          const wet = v === 'light' || v === 'heavy' || v === 'drying';
          const list = s.compounds;
          c.compound =
            v === 'heavy'
              ? 'wet'
              : v === 'light' || v === 'drying'
                ? list.includes('inter')
                  ? 'inter'
                  : 'wet'
                : ['inter', 'wet'].includes(c.compound) && !wet
                  ? 'medium'
                  : c.compound;
          this.save(true);
          this.draw(true);
        },
      ),
      el('div', { style: 'height:8px' }),
      this.seg(
        Object.entries(TIMES).map(([k, w]) => [k, w.name]),
        c.tod,
        (v) => {
          c.tod = v;
          this.save(true);
        },
      ),
      el('h2', {}, 'Tyres and fuel'),
      this.seg(
        s.compounds.map((k) => [k, COMPOUNDS[k].name, COMPOUNDS[k].color]),
        c.compound,
        (v) => {
          c.compound = v;
          this.save(true);
        },
      ),
      this.slider(
        'Fuel',
        { min: 5, max: s.fuelMax, fmt: (v) => v + ' L' },
        fuel,
        (v) => {
          c.fuel = v;
          this.save();
        },
        'Less fuel is quicker. A lap uses roughly two litres.',
      ),
      el('h2', {}, 'Start from'),
      this.seg(
        [
          ['rolling', 'Rolling start'],
          ['grid', 'Standing start'],
          ['garage', 'Pit box'],
        ],
        c.start,
        (v) => {
          c.start = v;
          this.save();
        },
      ),
    );
  }
  len(m) {
    return this.cfg.mph ? (m / 1609.344).toFixed(2) + ' miles' : (m / 1000).toFixed(2) + ' km';
  }
  setup() {
    const c = this.cfg,
      S = (c.setups[c.car] ||= defaultSetup()),
      out = el(
        'div',
        {},
        el('p', { style: 'margin-top:16px' }, `These changes apply to the ${CARS[c.car].name}.`),
        el(
          'div',
          { class: 'btns' },
          el(
            'button',
            {
              class: 'btn quiet',
              onclick: () => {
                c.setups[c.car] = defaultSetup();
                this.save();
                this.draw(true);
              },
            },
            'Reset to default',
          ),
        ),
      );
    let g = '';
    for (const d of SETUP_DEF) {
      if (d.group !== g) {
        g = d.group;
        out.append(el('h2', {}, g));
      }
      const f = (v) =>
        d.scale
          ? (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * d.scale).toFixed(1) + d.suffix
          : d.min < 0
            ? (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + d.unit
            : v + d.unit;
      out.append(
        this.slider(
          d.label,
          { min: d.min, max: d.max, step: d.step, fmt: f },
          S[d.key],
          (v) => {
            S[d.key] = v;
            this.save();
          },
          d.help,
        ),
      );
    }
    return out;
  }
  aids() {
    const c = this.cfg,
      a = c.aids,
      lv = [
        [0, 'Off'],
        [1, 'Low'],
        [2, 'High'],
      ],
      set = (k) => (v) => {
        a[k] = v;
        this.save();
      };
    const cur = Object.keys(PRESETS).find((k) => Object.entries(PRESETS[k].aids).every(([x, y]) => a[x] === y));
    return el(
      'div',
      {},
      this.paused &&
        el('p', { class: 'note', style: 'margin-top:16px' }, 'The gearbox changes at once. Other aids change when you restart the run.'),
      el('h2', {}, 'Difficulty'),
      this.seg(
        Object.entries(PRESETS).map(([k, p]) => [k, p.name]),
        cur,
        (v) => {
          Object.assign(a, PRESETS[v].aids);
          c.line = PRESETS[v].line;
          this.save();
          this.draw(true);
        },
      ),
      el('h2', {}, 'Gearbox'),
      this.seg(
        [
          ['auto', 'Automatic'],
          ['seq', 'Manual, paddles'],
          ['h', 'Manual, H-pattern'],
        ],
        c.gearbox,
        (v) => {
          c.gearbox = v;
          this.save();
        },
      ),
      el(
        'p',
        {},
        'H-pattern reads a shifter that you have set up under Controls, or the number keys. With a real shifter and a clutch pedal set up, you work the clutch: the engine can stall, and a wrong gate can over-rev it.',
      ),
      el('h2', {}, 'Driving'),
      this.segRow('Anti-lock brakes', lv, a.abs, set('abs')),
      this.segRow('Traction control', lv, a.tc, set('tc')),
      this.segRow('Stability help', lv, a.esc, set('esc'), 'Brakes single wheels to catch a slide.'),
      this.slider(
        'Steering help',
        { min: 0, max: 100, step: 5, fmt: (v) => v + '%' },
        Math.round(a.steerHelp * 100),
        (v) => {
          a.steerHelp = v / 100;
          this.save();
        },
        'For controllers, keys and touch. Counter-steers for you. Wheels are never altered.',
      ),
      this.segRow(
        'Driving line',
        [
          [false, 'Off'],
          [true, 'On'],
        ],
        c.line,
        (v) => {
          c.line = v;
          this.save();
          this.app.game.ses && this.paused && this.app.game.setLine();
        },
        'Green, amber and red show where to ease off and brake.',
      ),
      this.segRow(
        'Automatic pit limiter',
        [
          [false, 'Off'],
          [true, 'On'],
        ],
        a.autoLimiter,
        set('autoLimiter'),
      ),
      this.segRow(
        'ABS on cars that have none',
        [
          [false, 'Off'],
          [true, 'On'],
        ],
        a.forceAbs,
        set('forceAbs'),
        'The formula car has no ABS in real rules.',
      ),
      el('h2', {}, 'Realism'),
      this.segRow(
        'Damage',
        [
          [0, 'Off'],
          [0.5, 'Reduced'],
          [1, 'Full'],
        ],
        a.damage,
        set('damage'),
      ),
      this.segRow(
        'Tyre wear',
        [
          [0, 'Off'],
          [1, 'Real'],
          [3, '3 times'],
          [6, '6 times'],
        ],
        a.wear,
        set('wear'),
      ),
      this.segRow(
        'Fuel use',
        [
          [0, 'Off'],
          [1, 'Real'],
          [3, '3 times'],
        ],
        a.fuelUse,
        set('fuelUse'),
      ),
    );
  }
  controls() {
    const c = this.cfg,
      inp = this.app.input,
      pads = inp.pads(),
      out = el('div', {});
    const W = c.wheel?.binds;
    out.append(el('h2', {}, 'Connected'));
    out.append(
      pads.length
        ? el(
            'div',
            {},
            pads.map((p) =>
              el(
                'div',
                { class: 'row' },
                el('span', { class: 'lb' }, p.id.replace(/\(.*?\)/g, '').trim() || 'Controller'),
                el('span', {}, Input.isWheel(p) ? (W?.steer?.pad === p.id ? 'Wheel, set up' : 'Wheel, needs setup') : 'Controller, ready'),
              ),
            ),
          )
        : el('p', {}, 'Nothing yet. Plug in a controller or wheel and press any button on it.'),
    );
    out.append(
      el('h2', {}, 'Wheel and pedals'),
      el(
        'p',
        {},
        'Setup asks you to turn the wheel, press each pedal and pull each paddle, then remembers them. Pedals and shifters on their own USB plug work too.',
      ),
      el(
        'div',
        { class: 'btns' },
        el('button', { class: 'btn', onclick: () => this.wizard() }, W ? 'Set up again' : 'Set up a wheel'),
        W && el('button', { class: 'btn quiet', onclick: () => this.wizard(true) }, 'Bind buttons and shifter'),
        W &&
          el(
            'button',
            {
              class: 'btn quiet',
              onclick: () => {
                c.wheel = null;
                this.save();
                this.draw(true);
              },
            },
            'Forget wheel',
          ),
      ),
    );
    if (W)
      out.append(
        this.slider(
          'Wheel rotation',
          { min: 180, max: 1080, step: 10, fmt: (v) => v + '°' },
          c.wheelRange,
          (v) => {
            c.wheelRange = v;
            this.save();
          },
          'Match the range set in your wheel’s own software.',
        ),
        this.slider(
          'Brake feel',
          { min: 0.6, max: 2.4, step: 0.1, fmt: (v) => (v === 1 ? 'Linear' : v.toFixed(1)) },
          c.brakeGamma,
          (v) => {
            c.brakeGamma = v;
            this.save();
          },
          'Higher gives finer control at light pressure.',
        ),
      );
    const ff = this.app.ffb;
    out.append(el('h2', {}, 'Force feedback (experimental)'));
    if (!ForceFeedback.supported())
      out.append(el('p', {}, 'This browser cannot send forces to a wheel. Chrome or Edge on a computer can.'));
    else {
      out.append(
        el(
          'p',
          {},
          'Sends the tyre forces to wheels that use the standard USB protocol. Keep your hands clear of the spokes the first time and start with low strength.',
        ),
        el(
          'div',
          { class: 'btns' },
          el(
            'button',
            {
              class: 'btn',
              onclick: async () => {
                try {
                  const ok = await ff.connect(true);
                  this.app.hud.say(ok ? `Force feedback on: ${ff.status}` : 'No wheel was chosen', ok ? 'good' : '');
                } catch (e) {
                  this.note(`Force feedback did not start. ${e.message}`);
                }
                this.draw(true);
              },
            },
            ff.ok ? `Connected: ${ff.status}` : 'Connect force feedback',
          ),
          ff.ok &&
            el(
              'button',
              {
                class: 'btn quiet',
                onclick: () => {
                  let k = 0;
                  const t = setInterval(() => {
                    ff.send(Math.sin((k / 40) * 6.28) * 0.16, 0.05);
                    if (++k > 80) {
                      clearInterval(t);
                      ff.stop();
                    }
                  }, 25);
                },
              },
              'Test, gentle',
            ),
        ),
      );
      const F = c.ffb;
      out.append(
        this.segRow(
          'Reconnect force feedback on drive',
          [[false, 'Off'], [true, 'On']],
          !!F.reconnect,
          (v) => {
            F.reconnect = v;
            this.save();
          },
          'Only for a wheel you already allowed in this browser.',
        ),
        this.slider('Strength', { min: 5, max: 100, step: 5, fmt: (v) => v + '%' }, Math.round(F.strength * 100), (v) => {
          F.strength = v / 100;
          this.save();
        }),
        this.slider(
          'Damping',
          { min: 0, max: 100, step: 5, fmt: (v) => v + '%' },
          Math.round(F.damp * 100),
          (v) => {
            F.damp = v / 100;
            this.save();
          },
          'Raise it if the wheel shakes on straights.',
        ),
        this.segRow(
          'Direction',
          [
            [false, 'Normal'],
            [true, 'Reversed'],
          ],
          F.invert,
          (v) => {
            F.invert = v;
            this.save();
          },
          'Reverse it if the wheel pulls away from centre.',
        ),
      );
    }
    out.append(
      el('h2', {}, 'Controller'),
      this.slider('Stick dead zone', { min: 0, max: 30, fmt: (v) => v + '%' }, Math.round(c.deadzone * 100), (v) => {
        c.deadzone = v / 100;
        this.save();
      }),
      this.slider(
        'Steering curve',
        { min: 1, max: 2.4, step: 0.1, fmt: (v) => (v === 1 ? 'Linear' : v.toFixed(1)) },
        c.padCurve,
        (v) => {
          c.padCurve = v;
          this.save();
        },
        'Higher is calmer near the centre.',
      ),
      this.slider('Vibration', { min: 0, max: 100, step: 10, fmt: (v) => (v ? v + '%' : 'Off') }, Math.round(c.rumble * 100), (v) => {
        c.rumble = v / 100;
        this.save();
      }),
    );
    const R = [
      ['Throttle and brake', 'Right and left trigger', 'W S or arrows'],
      ['Steer', 'Left stick', 'A D or arrows'],
      ['Look around', 'Right stick', 'B looks back'],
      ['Shift up, down', 'RB or B, LB or X', 'E, Q'],
      ['Handbrake', 'A', 'Space'],
      ['Change camera', 'Y', 'C'],
      ['Pit stop order', 'D-pad up', 'P'],
      ['Pit limiter', 'D-pad right', 'L'],
      ['Telemetry', 'D-pad left', 'T'],
      ['Hide display', 'D-pad down', 'H'],
      ['Back to track', 'View or Share', 'R'],
      ['Restart run', '', 'Backspace'],
      ['Pause', 'Menu or Options', 'Esc'],
    ];
    out.append(
      el('h2', {}, 'Buttons and keys'),
      el(
        'table',
        {},
        el('tr', {}, el('th', {}, ''), el('th', {}, 'Controller'), el('th', {}, 'Keyboard')),
        R.map((r) =>
          el(
            'tr',
            {},
            r.map((x) => el('td', {}, x)),
          ),
        ),
      ),
    );
    return out;
  }
  display() {
    const c = this.cfg,
      G = this.app.game,
      yn = [
        [false, 'Off'],
        [true, 'On'],
      ];
    return el(
      'div',
      {},
      el('h2', {}, 'Picture'),
      this.segRow(
        'Quality',
        [
          ['auto', 'Automatic'],
          [0, 'Low'],
          [1, 'Medium'],
          [2, 'High'],
          [3, 'Ultra'],
        ],
        c.quality,
        (v) => {
          c.quality = v;
          G.scale = 1;
          G.scaleProbe = null;
          G.scaleHold = 0;
          this.save();
          if (!this.paused) this.app.preview();
          G.resize();
        },
        this.paused
          ? 'Scenery detail changes when you next load a circuit.'
          : !G.post.hdr
            ? 'The game started at Low. After choosing more, reload the page once for the full picture.'
            : null,
      ),
      this.segRow('Lower resolution to hold 60 fps', yn, c.adapt, (v) => {
        c.adapt = v;
        if (!v) {
          G.scale = 1;
          G.scaleProbe = null;
          G.scaleHold = 0;
          G.resize();
        }
        this.save();
      }),
      this.segRow('Speed read-out (F8)', yn, !!G.post.time.on, (v) => G.post.time.show(v), 'Shows frame rate and how long the graphics card takes.'),
      document.documentElement.requestFullscreen &&
        el(
          'div',
          { class: 'btns' },
          el(
            'button',
            {
              class: 'btn',
              onclick: () => {
                try {
                  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
                } catch (e) {}
              },
            },
            'Full screen on or off',
          ),
        ),
      el('h2', {}, 'Camera'),
      this.seg(
        CAMS.map(([k, n]) => [k, n]),
        c.cam,
        (v) => {
          c.cam = v;
          G.setCam(v);
          G.camReset = true;
          this.save();
        },
      ),
      this.slider(
        'Cockpit field of view',
        { min: 25, max: 90, fmt: (v) => v + '°' },
        c.fov,
        (v) => {
          c.fov = v;
          this.save();
        },
        'Vertical angle. For a screen close to a wheel, 30 to 45 is true to scale.',
      ),
      this.segRow(
        'Steering wheel in the cockpit',
        [
          [false, 'Shown'],
          [true, 'Hidden'],
        ],
        c.hideWheel,
        (v) => {
          c.hideWheel = v;
          this.save();
        },
        'Hide it if you have a real one in front of you.',
      ),
      this.slider('Seat height', { min: -8, max: 8, fmt: (v) => v + ' cm' }, c.seatY, (v) => {
        c.seatY = v;
        this.save();
      }),
      this.slider('Seat forward', { min: -12, max: 12, fmt: (v) => v + ' cm' }, c.seatZ, (v) => {
        c.seatZ = v;
        this.save();
      }),
      this.slider('Head movement', { min: 0, max: 200, step: 10, fmt: (v) => v + '%' }, Math.round(c.camShake * 100), (v) => {
        c.camShake = v / 100;
        this.save();
      }),
      this.slider('Hold the horizon level', { min: 0, max: 100, step: 5, fmt: (v) => v + '%' }, Math.round(c.horizon * 100), (v) => {
        c.horizon = v / 100;
        this.save();
      }),
      this.segRow('Look into corners', yn, c.lookApex, (v) => {
        c.lookApex = v;
        this.save();
      }),
      el('h2', {}, 'Information'),
      this.segRow(
        'Units',
        [
          [true, 'Miles'],
          [false, 'Kilometres'],
        ],
        c.mph,
        (v) => {
          c.mph = v;
          this.save();
        },
      ),
      this.segRow(
        'Tyre reading',
        [
          [true, 'Temperature'],
          [false, 'Tread left'],
        ],
        c.tyreTemp,
        (v) => {
          c.tyreTemp = v;
          this.save();
        },
      ),
      this.segRow(
        'Ghost car',
        [
          ['best', 'My best lap'],
          ['ref', 'Reference lap'],
          ['off', 'Hidden'],
        ],
        c.ghost,
        (v) => {
          c.ghost = v;
          this.save();
          if (this.paused) G.setGhost();
        },
        'The live gap is measured against the same lap.',
      ),
      el('h2', {}, 'Sound'),
      this.slider('Volume', { min: 0, max: 100, step: 5, fmt: (v) => v + '%' }, Math.round(c.volume * 100), (v) => {
        c.volume = v / 100;
        this.app.sound.vol = c.volume;
        this.save();
      }),
      this.segRow('Sector tones', yn, c.beeps, (v) => {
        c.beeps = v;
        this.save();
      }),
    );
  }
  records() {
    const c = this.cfg,
      out = el('div', {});
    let any = false;
    for (const t in TRACKS) {
      const rows = [];
      for (const k in CARS)
        for (const w of ['dry', 'wet']) {
          const g = c.store.ghost(`${t}.${k}.${w}`),
            r = w === 'dry' && REFS[`${t}.${k}`];
          if (!g && !r) continue;
          if (g) any = true;
          rows.push(
            el(
              'tr',
              {},
              el('td', {}, CARS[k].name + (w === 'wet' ? ', wet' : '')),
              el('td', { class: 't' }, g ? fmt(g.time) : '–'),
              el('td', { class: 't r' }, r ? fmt(r.time) : '–'),
              el(
                'td',
                { class: 'r' },
                g
                  ? el(
                      'button',
                      {
                        class: 'btn quiet',
                        style: 'padding:2px 9px',
                        'aria-label': `Delete ${CARS[k].name} record`,
                        onclick: () => {
                          c.store.drop(`${t}.${k}.${w}`);
                          this.draw(true);
                          this.board();
                        },
                      },
                      'Delete',
                    )
                  : '',
              ),
            ),
          );
        }
      out.append(
        el('h2', {}, TRACKS[t].name),
        el(
          'table',
          {},
          el('tr', {}, el('th', {}, 'Car'), el('th', {}, 'Your best'), el('th', { class: 'r' }, 'Reference'), el('th', {}, '')),
          rows,
        ),
      );
    }
    out.append(
      el(
        'p',
        { style: 'margin-top:14px' },
        any ? 'Records and ghosts are kept in this browser.' : 'Set a clean lap and it appears here, with a ghost to race.',
      ),
    );
    return out;
  }
  pause() {
    const G = this.app.game,
      S = G.ses,
      T = S.timer,
      L = T.laps.slice(-12).reverse();
    return el(
      'div',
      {},
      el(
        'div',
        { class: 'btns', style: 'margin-top:18px' },
        el('button', { class: 'btn', onclick: () => this.app.restart() }, 'Restart run'),
        el('button', { class: 'btn', onclick: () => this.app.replay() }, 'Watch replay'),
        el('button', { class: 'btn', onclick: () => this.pitOrder() }, 'Pit stop order'),
        el(
          'button',
          {
            class: 'btn',
            onclick: () => {
              S.recover();
              this.app.resume();
            },
          },
          'Back to track',
        ),
        el('button', { class: 'btn quiet', onclick: () => this.app.toMenu() }, 'Leave to garage'),
      ),
      el('h2', {}, 'This run'),
      L.length
        ? el(
            'table',
            {},
            el('tr', {}, el('th', {}, 'Lap'), el('th', {}, 'Time'), el('th', {}, 'Sectors'), el('th', { class: 'r' }, '')),
            L.map((l) =>
              el(
                'tr',
                {},
                el('td', {}, String(l.n)),
                el('td', { class: 't', style: l === T.best ? 'color:var(--green)' : l.valid ? '' : 'color:var(--soft)' }, fmt(l.time)),
                el('td', { class: 'num' }, l.sect.map((x) => x.toFixed(1)).join('  ')),
                el('td', { class: 'r' }, l === T.best ? 'Best' : l.valid ? '' : l.why),
              ),
            ),
          )
        : el('p', {}, 'No laps finished yet. The clock starts when you cross the line.'),
    );
  }
  board() {
    const c = this.cfg,
      b = $('mboard'),
      r = REFS[`${c.track}.${c.car}`],
      wet = ['light', 'heavy', 'drying'].includes(c.weather),
      g = c.store.ghost(`${c.track}.${c.car}.${wet ? 'wet' : 'dry'}`),
      o = this.track(c.track);
    const tg =
      !wet && r
        ? [
            ['Gold', r.time * 1.0],
            ['Silver', r.time * 1.025],
            ['Bronze', r.time * 1.06],
          ]
        : [];
    b.innerHTML = `<div class="tn">${TRACKS[c.track].name}</div><div class="cap">${this.len(o.len)}, ${o.turns} corners</div>${boardLine(g ? fmt(g.time, 2) : '-:--.--')}<div class="cap">${g ? 'Your best' + (wet ? ' in the wet' : '') : 'No lap set yet'} in the ${CARS[c.car].name}</div>${tg.map(([n, t]) => `<div class="tg"><span>${n}</span><b style="${g && g.time <= t ? 'color:#4fe08d' : ''}">${fmt(t, 2)}</b></div>`).join('')}`;
  }
  note(t) {
    this.dialog(
      el('div', {}, el('h2', {}, t), el('div', { class: 'btns' }, el('button', { class: 'btn', onclick: () => this.shut() }, 'Close'))),
    );
  }
  dialog(body) {
    const d = $('dlg');
    d.replaceChildren(body);
    if (!d.open) d.showModal();
    setTimeout(() => (d.querySelector('.go') || d.querySelector('button'))?.focus(), 20);
    return d;
  }
  shut() {
    const d = $('dlg');
    if (d.open) d.close();
    this.app.input.cancelCapture();
  }
  pitOrder(quick) {
    const G = this.app.game,
      S = G.ses,
      o = S.pit.order,
      s = G.spec,
      c = G.car;
    const tot = el('p', { style: 'font-weight:640;color:var(--ink)' }),
      up = () => {
        const x = S.serviceTimes();
        tot.textContent = `About ${x.total.toFixed(0)} seconds in the box.`;
      };
    if (!o.set) {
      if (!o.fuel && c.fuel < 2) o.fuel = 10;
      o.set = true;
      if (G.weather.B > 0.8) o.compound = 'wet';
      else if (G.weather.B > 0.08) o.compound = s.compounds.includes('inter') ? 'inter' : 'wet';
    }
    up();
    const close = () => {
      this.shut();
      if (quick) this.app.resume();
    };
    this.dialog(
      el(
        'div',
        {},
        el('h2', {}, 'Next pit stop'),
        el('p', {}, 'Drive into the pit lane and stop in the yellow box. The crew does the rest.'),
        this.segRow(
          'Tyres',
          [['keep', 'Keep these'], ...s.compounds.map((k) => [k, COMPOUNDS[k].name, COMPOUNDS[k].color])],
          o.tyres ? o.compound : 'keep',
          (v) => {
            o.tyres = v !== 'keep';
            if (o.tyres) o.compound = v;
            up();
          },
        ),
        this.slider(
          'Fuel to add',
          { min: 0, max: Math.floor(s.fuelMax - c.fuel), fmt: (v) => v + ' L' },
          Math.min(o.fuel, Math.floor(s.fuelMax - c.fuel)),
          (v) => {
            o.fuel = v;
            up();
          },
        ),
        this.segRow(
          'Repair damage',
          [
            [true, 'Yes'],
            [false, 'No'],
          ],
          o.repair,
          (v) => {
            o.repair = v;
            up();
          },
        ),
        tot,
        el('button', { class: 'go', onclick: close }, quick ? 'Drive on' : 'Done'),
      ),
    );
  }
  // calibration, one prompt at a time
  wizard(extra) {
    const c = this.cfg,
      inp = this.app.input,
      B = extra ? { ...(c.wheel?.binds || {}) } : {};
    const steps = WHEEL_ACTIONS.filter(([a]) =>
      extra
        ? !['steer', 'throttle', 'brake', 'clutch'].includes(a)
        : ['steer', 'throttle', 'brake', 'clutch', 'shiftUp', 'shiftDown'].includes(a),
    );
    let i = 0;
    const lvl = el('i', { style: 'left:0;width:0' });
    const finish = () => {
      inp.cancelCapture();
      if (B.steer) {
        c.wheel = { binds: B };
        inp.setMode('wheel');
      }
      this.save();
      this.shut();
      this.draw(true);
      if (B.steer && !extra) this.app.hud.say('Wheel is ready', 'good');
    };
    const step = () => {
      if (i >= steps.length) return finish();
      const [a, name, kind] = steps[i],
        txt =
          a === 'steer'
            ? 'Turn the wheel a little to the left'
            : kind === 'pedal'
              ? `Press the ${name.toLowerCase()} all the way down, then let go`
              : `Press the button or paddle for “${name.toLowerCase()}”`;
      lvl.style.width = '0';
      this.dialog(
        el(
          'div',
          {},
          el('h2', {}, extra ? 'Buttons and shifter' : 'Set up your wheel'),
          el('p', {}, `Step ${i + 1} of ${steps.length}`),
          el('div', { class: 'step' }, txt),
          kind === 'pedal' && el('div', { class: 'axis' }, lvl),
          el(
            'div',
            { class: 'btns', style: 'margin-top:18px' },
            a !== 'steer' &&
              el(
                'button',
                {
                  class: 'btn quiet',
                  onclick: () => {
                    inp.cancelCapture();
                    delete B[a];
                    i++;
                    step();
                  },
                },
                a === 'clutch' ? 'I have no clutch' : 'Skip',
              ),
            extra && el('button', { class: 'btn', onclick: finish }, 'Finish'),
            el('button', { class: 'btn quiet', onclick: () => this.shut() }, 'Cancel'),
          ),
        ),
      );
      setTimeout(() => {
        inp.startCapture(kind, (r) => {
          B[a] = r;
          i++;
          setTimeout(step, 260);
        });
        inp.capture.skip = B.steer;
        inp.capture.onLevel = (v) => (lvl.style.width = Math.round(v * 100) + '%');
      }, 120);
    };
    step();
  }
  // controller navigation: move focus to the nearest control in that direction
  nav(k) {
    const d = $('dlg'),
      root = d.open ? d : this.root;
    if (root.hidden) return;
    root.classList.add('nav');
    const F = [...root.querySelectorAll('button,input')].filter((e) => e.offsetParent);
    let a = document.activeElement;
    if (!F.includes(a)) a = null;
    if (k === 'ok') {
      if (a) a.click();
      return;
    }
    if (k === 'back') {
      if (d.open) this.shut();
      else if (this.paused) this.app.resume();
      return;
    }
    if (k === 'start') {
      if (!d.open) root.querySelector('.go')?.click();
      return;
    }
    if (k === 'tabL' || k === 'tabR') {
      if (!d.open) this.shiftTab(k === 'tabL' ? -1 : 1);
      return;
    }
    if (!a) {
      (root.querySelector('.go') || F[0])?.focus();
      return;
    }
    if (a.type === 'range' && (k === 'left' || k === 'right')) {
      const st = +a.step || 1,
        sp = +a.max - +a.min;
      a.value = +a.value + (k === 'left' ? -1 : 1) * Math.max(st, Math.round(sp / 40 / st) * st);
      a.dispatchEvent(new Event('input'));
      return;
    }
    const r = a.getBoundingClientRect(),
      cx = r.left + r.width / 2,
      cy = r.top + r.height / 2;
    let best = null,
      bd = 1e9;
    for (const e of F) {
      if (e === a) continue;
      const q = e.getBoundingClientRect(),
        dx = Math.max(q.left - cx, cx - q.right, 0) * Math.sign(q.left + q.width / 2 - cx),
        dy = q.top + q.height / 2 - cy;
      let m;
      if (k === 'down') {
        if (dy < 6) continue;
        m = dy + Math.abs(dx) * 0.6;
      } else if (k === 'up') {
        if (dy > -6) continue;
        m = -dy + Math.abs(dx) * 0.6;
      } else {
        const h = q.left + q.width / 2 - cx;
        if (k === 'right' ? h < 4 : h > -4) continue;
        if (Math.abs(dy) > 14) continue;
        m = Math.abs(h);
      }
      if (m < bd) {
        bd = m;
        best = e;
      }
    }
    if (best) {
      best.focus({ preventScroll: true });
      best.scrollIntoView({ block: 'nearest' });
    }
  }
}
