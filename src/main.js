import { Game, CAMS } from './game.js';
import { Input, KEYMAP } from './input.js';
import { Sound } from './audio.js';
import { ForceFeedback } from './ffb.js';
import { Hud, boardLine } from './ui/hud.js';
import { Menu, PRESETS } from './ui/menu.js';
import { CARS } from './sim/cars.js';
import { TRACKS } from './sim/trackdata.js';
import { fmt, fmtDelta } from './sim/timing.js';
import { Progress } from './progress.js';
import { PaintNews, paintLine, turnCar } from './ui/paint.js';
import { LIVERIES } from './render/car/liveries.js';
import { driver } from './render/car/lapdata.js';
const $ = (id) => document.getElementById(id);
// browser storage can be missing or refuse: fall back to memory
const mem = {};
const LS = {
  get(k) {
    try {
      const v = localStorage.getItem(k);
      if (v != null) return v;
    } catch (e) {}
    return mem[k] ?? null;
  },
  set(k, v) {
    mem[k] = v;
    try {
      localStorage.setItem(k, v);
      return true;
    } catch (e) {
      return false;
    }
  },
  del(k) {
    delete mem[k];
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  },
};
const parse = (s, d) => {
  try {
    return JSON.parse(s) ?? d;
  } catch (e) {
    return d;
  }
};
const us = /en-US|en-GB/i.test(navigator.language || '');
const DEF = {
  track: 'kestrel',
  car: 'gt',
  livery: 'petrol',
  number: '27',
  weather: 'clear',
  tod: 'midday',
  compound: 'medium',
  fuel: null,
  start: 'rolling',
  gearbox: 'auto',
  aids: { ...PRESETS.club.aids },
  line: true,
  ghost: 'best',
  quality: 'auto',
  adapt: true,
  cam: 'chase',
  fov: 50,
  seatY: 0,
  seatZ: 0,
  camShake: 1,
  horizon: 0.35,
  lookApex: false,
  hideWheel: false,
  mph: us,
  tyreTemp: true,
  volume: 0.7,
  beeps: true,
  deadzone: 0.08,
  padCurve: 1.5,
  rumble: 1,
  wheelRange: 540,
  brakeGamma: 1,
  ffb: { strength: 0.4, damp: 0.4, gamma: 1, invert: false },
  wheel: null,
  setups: {},
};
const old = parse(LS.get('outlap.cfg'), {});
const cfg = { ...DEF, ...old, aids: { ...DEF.aids, ...(old.aids || {}) }, ffb: { ...DEF.ffb, ...(old.ffb || {}) } };
if (!TRACKS[cfg.track]) cfg.track = 'kestrel';
if (!CARS[cfg.car]) cfg.car = 'gt';
if (!CAMS.some((c) => c[0] === cfg.cam)) cfg.cam = 'chase';
Object.defineProperty(cfg, 'store', {
  enumerable: false,
  value: {
    c: {},
    ghost(k) {
      if (!(k in this.c)) this.c[k] = parse(LS.get('outlap.g.' + k), null);
      return this.c[k];
    },
    saveGhost(k, g) {
      this.c[k] = g;
      LS.set('outlap.g.' + k, JSON.stringify(g));
    },
    drop(k) {
      this.c[k] = null;
      LS.del('outlap.g.' + k);
    },
  },
});
const prog = new Progress(LS, (k) => cfg.store.ghost(k)); // what has been driven, and the paint it earned
if (typeof cfg.paint !== 'object') cfg.paint = null;
if (!prog.has(cfg.livery) || !LIVERIES.some((l) => l.id === cfg.livery)) cfg.livery = 'petrol';
Object.assign(driver, { record: (k) => cfg.store.ghost(k), track: () => cfg.track, stop: () => prog.p.stop });
Object.defineProperty(cfg, 'save', { enumerable: false, value: () => app.save() });
const app = (window.app = {
  cfg,
  prog,
  save() {
    LS.set('outlap.cfg', JSON.stringify(cfg));
  },
  sel() {
    return {
      track: cfg.track,
      car: cfg.car,
      livery: cfg.livery,
      number: cfg.number,
      weather: cfg.weather,
      tod: cfg.tod,
      compound: cfg.compound,
      fuel: cfg.fuel ?? CARS[cfg.car].fuelStart,
      start: cfg.start,
    };
  },
  busy(part, fn) {
    const l = $('load');
    l.className = part ? 'part' : '';
    l.hidden = false;
    requestAnimationFrame(() =>
      setTimeout(() => {
        try {
          fn();
        } finally {
          l.hidden = true;
        }
      }, 30),
    );
  },
  preview() {
    clearTimeout(this.pt);
    const ticket = (this.pt = setTimeout(() => {
      const s = this.sel(),
        heavy = game.wk !== [s.track, s.tod === 'night', game.q.level].join();
      const f = () => {
        if (this.pt !== ticket) return;
        game.load(s);
        game.state = 'menu';
        menu.board();
      };
      heavy ? this.busy(true, f) : f();
    }, 60));
  },
  go() {
    clearTimeout(this.pt);
    this.pt = null; // a queued preview may already be waiting on the loading screen
    sound.init();
    if (cfg.ffb.reconnect && !ffb.ok && ForceFeedback.supported()) {
      ffb.connect(false).catch(() => hud.say('Wheel feedback unavailable. Check Controls.', 'pit', 4000));
    }
    if (mobile()) goFull();
    this.busy(true, () => {
      menu.close();
      begin();
    });
  },
  resume() {
    if (!game.ses) return; // Esc while leaving to the garage
    game.applyControls();
    menu.close();
    menu.shut();
    document.body.classList.remove('held');
    touchUi();
    game.state = 'drive';
    input.driving = true;
    last = performance.now();
  },
  pause() {
    if (game.state !== 'drive') return;
    game.state = 'paused';
    input.driving = false;
    ffb.stop();
    quiet();
    document.body.classList.add('held');
    $('touch').hidden = true;
    menu.open(true);
  },
  restart() {
    this.busy(true, () => {
      menu.close();
      begin();
    });
  },
  replay() {
    menu.close();
    document.body.classList.remove('held');
    if (!game.startReplay()) {
      menu.open(true);
      return;
    }
    $('hud').classList.add('rep');
    const r = $('h-rep');
    r.hidden = false;
    r.innerHTML =
      '<span>Replay</span><button data-a="cam">Camera</button><button data-a="slow">Slow motion</button><button data-a="end">Close replay</button>';
    r.onclick = (e) => {
      const a = e.target.dataset.a;
      if (a === 'cam') game.nextCam();
      if (a === 'slow') {
        game.rp.speed = game.rp.speed === 1 ? 0.25 : 1;
        e.target.textContent = game.rp.speed === 1 ? 'Slow motion' : 'Full speed';
      }
      if (a === 'end') this.endReplay();
    };
  },
  endReplay() {
    game.stopReplay();
    $('h-rep').hidden = true;
    $('hud').classList.remove('rep');
    document.body.classList.add('held');
    quiet();
    menu.open(true);
  },
  toMenu() {
    news.clear();
    menu.shut();
    $('hud').hidden = true;
    $('touch').hidden = true;
    input.driving = false;
    ffb.stop();
    quiet();
    game.ses = null;
    game.car = game.shown = null;
    this.busy(true, () => {
      game.debris.clear();
      game.skids.clear();
      game.fx.clear();
      game.carK = null;
      game.load(this.sel());
      game.state = 'menu';
      menu.open(false);
    });
  },
});
const quiet = () => {
  if (sound.ctx) sound.set(sound.master.gain, 0, 0.05);
  input.rumble(0, 0);
};
const mobile = () => matchMedia('(pointer:coarse)').matches;
const goFull = () => {
  try {
    const p = document.documentElement.requestFullscreen?.();
    p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch?.(() => {});
  } catch (e) {}
};
const input = (app.input = new Input(cfg)),
  sound = (app.sound = new Sound()),
  ffb = (app.ffb = new ForceFeedback());
sound.vol = cfg.volume;
let game;
try {
  game = app.game = new Game($('c'), cfg, sound, ffb);
} catch (e) {
  $('load').textContent =
    'This browser could not start 3D graphics. Turn on hardware acceleration, or open the file in Chrome, Edge or Firefox.';
  throw e;
}
game.input = input;
game.setCam(cfg.cam);
sound.onPop = (s, pipe) => game.pop(s, pipe);
const hud = (app.hud = new Hud(cfg)),
  menu = (app.menu = new Menu(app)),
  news = (app.news = new PaintNews(app));
turnCar(game, game.r.domElement);
let fuel0 = 0,
  last = 0,
  slowT = 0;
function begin() {
  document.body.classList.remove('held');
  prog.begin();
  const a = { ...cfg.aids };
  game.baseAids = a;
  game.start(app.sel(), a, cfg.setups[cfg.car]);
  hud.setTrack(game.track);
  hud.perLap = 0;
  fuel0 = game.car.fuel;
  $('hud').hidden = !(cfg.hud ?? true);
  $('lboard').classList.remove('on');
  $('h-msg').replaceChildren();
  input.driving = true;
  last = performance.now();
  touchUi();
  if (!app.hinted) {
    app.hinted = true;
    if (mobile() && !input.pads().length) hud.say('Slide to steer. Hold Go and Brake.', '', 6000);
    else if (!input.pads().length) hud.say('W A S D or arrows to drive. C changes camera, P plans a pit stop, Esc pauses.', '', 8000);
  }
  hud.say(
    cfg.start === 'garage' ? 'Leave the box and head out' : cfg.start === 'grid' ? 'Go when you are ready' : 'You have control',
    '',
    2400,
  );
  const P = input.pads().find((p) => Input.isWheel(p));
  if (P && !cfg.wheel) hud.say('Wheel found. Set it up under Controls.', 'pit', 5000);
  if (innerHeight > innerWidth && mobile()) hud.say('Turn your phone sideways for a wider view', '', 4500);
}
function touchUi() {
  const on = mobile() && !input.pads().length;
  $('touch').hidden = !on;
  document.body.classList.toggle('touching', on);
  if (on) input.setMode('touch');
  $('t-sh').hidden = cfg.gearbox === 'auto';
}
function handle(e) {
  const won = prog.on(e, game.sel, game.track.length);
  if (won) news.add(won.earned, e.type === 'lap' ? 5600 : 1500);
  switch (e.type) {
    case 'invalid':
      hud.say(e.why === 'Track limits' ? 'Track limits. This lap will not count.' : 'This lap will not count.', 'bad');
      break;
    case 'sector':
      hud.sector(e);
      break;
    case 'lap': {
      const l = e.lap,
        d = l.vs != null ? l.time - l.vs : null;
      if (fuel0 - game.car.fuel > 0) hud.perLap = fuel0 - game.car.fuel;
      fuel0 = game.car.fuel;
      hud.board(
        boardLine(fmt(l.time, 2), l.record ? 'v' : e.pb ? 'g' : l.valid ? '' : 'd') +
          (d != null ? boardLine(fmtDelta(d), 's ' + (d < 0 ? 'g' : 'w')) : '') +
          `<div class="cap">${l.record ? 'New personal best' : l.valid ? `Lap ${l.n}` : l.why + ', not counted'}</div>` +
          paintLine(won, prog, cfg.mph),
      );
      if (l.record) hud.say(`New personal best, ${fmt(l.time)}`, 'rec', 4200);
      break;
    }
    case 'pitIn':
      hud.say(
        cfg.aids.autoLimiter
          ? 'Pit lane. Limiter is automatic.'
          : `Pit lane. Limit is ${Math.round(game.track.pit.speed * (cfg.mph ? 2.237 : 3.6))} ${cfg.mph ? 'mph' : 'km/h'}. Press L for the limiter.`,
        'pit',
        3600,
      );
      break;
    case 'speeding':
      hud.say('Speeding in the pit lane. 5 seconds added to your stop.', 'bad', 3600);
      break;
    case 'release':
      hud.say('Go, go, go', 'good', 1800);
      fuel0 = game.car.fuel;
      break;
    case 'impact':
      if (e.g > 9) hud.say(`${Math.round(e.g)} g impact`, 'bad', 2600);
      break;
    case 'detach':
      hud.say(
        e.part === 'wheel'
          ? `Lost the ${['front left', 'front right', 'rear left', 'rear right'][e.wheel]} wheel`
          : e.part === 'frontWing'
            ? game.spec.dims.open
              ? 'Front wing is gone'
              : 'Front splitter is gone'
            : 'Rear wing is gone',
        'bad',
        3800,
      );
      break;
    case 'puncture':
      hud.say(`Puncture, ${['front left', 'front right', 'rear left', 'rear right'][e.wheel]}`, 'bad', 3800);
      break;
    case 'nofuel':
      hud.say('Out of fuel. Press R to be towed with a splash of fuel.', 'bad', 6000);
      break;
    case 'refuse':
      hud.say('Too fast for that gear', '', 900);
      break;
    case 'stall':
      hud.say('Stalled. Clutch down to restart', '', 2600);
      break;
    case 'overrev':
      hud.say('Over-revved: that gear was too low', 'bad', 2600);
      break;
    case 'recover':
      hud.say('Back on track', '', 1500);
      break;
  }
}
function hot() {
  const s = game.state;
  if (s === 'replay') {
    if (input.hit('camera')) game.nextCam();
    if (input.hit('pause') || input.navs.includes('back') || input.navs.includes('start')) app.endReplay();
    return;
  }
  if (s !== 'drive') {
    if (!$('dlg').open && s === 'paused' && input.hit('pause')) app.resume();
    else for (const k of input.navs) menu.nav(k);
    return;
  }
  if (input.hit('pause')) {
    app.pause();
    return;
  }
  if (input.hit('camera')) hud.say(game.nextCam(), '', 1100);
  if (input.hit('recover')) game.ses.recover();
  if (input.hit('restart')) {
    app.restart();
    return;
  }
  if (input.hit('limiter')) {
    game.car.pitLimiter = !game.car.pitLimiter;
  }
  if (input.hit('hud')) {
    cfg.hud = !(cfg.hud ?? true);
    $('hud').hidden = !cfg.hud;
    app.save();
  }
  if (input.pressed.has('F8')) game.post.time.toggle();
  if (input.hit('telemetry')) hud.tele.hidden = !hud.tele.hidden;
  if (input.hit('ghost')) {
    cfg.ghost = { best: 'ref', ref: 'off', off: 'best' }[cfg.ghost];
    game.setGhost();
    hud.say({ best: 'Ghost: your best lap', ref: 'Ghost: reference lap', off: 'Ghost hidden' }[cfg.ghost], '', 1500);
    app.save();
  }
  if (input.hit('line')) {
    cfg.line = !cfg.line;
    game.setLine();
    app.save();
  }
  if (input.hit('pit')) {
    game.state = 'paused';
    input.driving = false;
    ffb.stop();
    quiet();
    menu.paused = true;
    menu.pitOrder(true);
  }
}
$('dlg').addEventListener('cancel', (e) => {
  e.preventDefault();
  input.pressed.delete('Escape');
  menu.shut();
});
$('dlg').addEventListener('close', () => {
  input.cancelCapture();
  if (game.state === 'paused' && menu.root.hidden) app.resume();
});
function advise() {
  // things a race engineer would tell you, once each
  const S = game.ses,
    c = game.car,
    w = game.weather,
    A = (S.adv ||= { rain: w.rain > 0.04 });
  const wet = w.rain > 0.04 || (A.rain && w.rain > 0.015);
  if (wet !== A.rain) {
    A.rain = wet;
    hud.say(wet ? 'Rain is starting. Plan a stop for wet tyres.' : 'The rain has stopped', 'pit', 4200);
  }
  const slick = !['inter', 'wet'].includes(c.compound);
  if (!slick && w.B < 0.01 && !A.dry) {
    A.dry = true;
    hud.say('The track is dry. These tyres will overheat.', 'pit', 4200);
  }
  if (w.B > 0.05) A.dry = false;
  const worn = Math.max(...c.wheels.map((q) => q.wear));
  if (worn > 0.7 && !A.worn) {
    A.worn = true;
    hud.say('Tyres are nearly finished. Time to pit.', 'pit', 4200);
  }
  if (worn < 0.2) A.worn = false;
  if (hud.perLap > 0.1 && c.fuel < hud.perLap * 1.3 && !A.fuel) {
    A.fuel = true;
    hud.say('Fuel for one more lap', 'pit', 4200);
  }
  if (hud.perLap && c.fuel > hud.perLap * 2) A.fuel = false;
}
let adT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0.0001, (now - last) / 1000));
  last = now;
  if (document.hidden) return;
  const s = input.poll(dt);
  hot();
  game.frame(dt, s);
  if (game.state === 'drive' && game.ses) {
    for (const e of game.events.splice(0)) handle(e);
    if (cfg.hud ?? true) hud.update(game, s);
    if ((adT += dt) > 1) {
      adT = 0;
      advise();
    }
    if (game.wreckT > 2.2) {
      game.wreckT = -4;
      hud.say(mobile() ? 'Tap “Reset” to go back to the track' : 'Press R or View to go back to the track', 'pit', 4200);
    }
  }
  input.endFrame();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (game.state === 'drive') app.pause();
    quiet();
    ffb.stop();
  }
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && game.state === 'drive') app.pause();
});
addEventListener('pagehide', () => ffb.stop());
addEventListener('blur', () => ffb.stop());
input.onPad = (p, on) => {
  if (!menu.root.hidden && menu.tab === 'controls') menu.draw(true);
  if (on) {
    hud.say(Input.isWheel(p) ? 'Wheel connected' : 'Controller connected', 'good', 2200);
    if (!cfg.wheel && Input.isWheel(p) && !menu.root.hidden && !menu.paused) {
      menu.tab = 'controls';
      menu.draw();
    }
  } else if (game.state === 'drive' && input.mode !== 'keys' && input.mode !== 'touch') app.pause();
  touchUi0();
};
const touchUi0 = () => {
  if (game.state === 'drive') touchUi();
};
{
  // touch controls
  const st = $('t-st'),
    kn = st.querySelector('.kn'),
    T = input.touch;
  let id = null,
    x0 = 0;
  const w = () => st.querySelector('.tr').clientWidth / 2 - 27;
  const mv = (e) => {
    const d = Math.max(-1, Math.min(1, (e.clientX - x0) / w()));
    T.steer = -d;
    kn.style.transform = `translateX(${d * w()}px)`;
  };
  st.addEventListener('pointerdown', (e) => {
    id = e.pointerId;
    st.setPointerCapture(id);
    const r = st.querySelector('.tr').getBoundingClientRect();
    x0 = Math.abs(e.clientX - (r.left + r.width / 2)) < r.width / 2 ? r.left + r.width / 2 : e.clientX;
    mv(e);
    input.setMode('touch');
  });
  st.addEventListener('pointermove', (e) => {
    if (e.pointerId === id) mv(e);
  });
  const up = () => {
    id = null;
    T.steer = 0;
    kn.style.transform = '';
  };
  st.addEventListener('pointerup', up);
  st.addEventListener('pointercancel', up);
  for (const [z, k] of [
    ['t-br', 'brk'],
    ['t-th', 'thr'],
  ]) {
    const e = $(z),
      pd = e.querySelector('.pd'),
      f = pd.querySelector('i');
    const v = (ev) => {
      const r = pd.getBoundingClientRect(),
        y = (r.bottom - ev.clientY) / r.height;
      T[k] = Math.max(0.25, Math.min(1, y * 1.5));
      f.style.height = T[k] * 100 + '%';
    };
    let pid = null;
    e.addEventListener('pointerdown', (ev) => {
      pid = ev.pointerId;
      e.setPointerCapture(pid);
      v(ev);
      input.setMode('touch');
    });
    e.addEventListener('pointermove', (ev) => {
      if (ev.pointerId === pid) v(ev);
    });
    const u = () => {
      pid = null;
      T[k] = 0;
      f.style.height = '0';
    };
    e.addEventListener('pointerup', u);
    e.addEventListener('pointercancel', u);
  }
  const tap = (el, a) =>
    $(el).addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.pressed.add(KEYMAP[a][0]);
    });
  tap('t-pause', 'pause');
  tap('t-cam', 'camera');
  tap('t-rec', 'recover');
  tap('t-pit', 'pit');
  tap('t-up', 'shiftUp');
  tap('t-dn', 'shiftDown');
}
const boot = () =>
  setTimeout(() => {
    game.load(app.sel());
    game.state = 'menu';
    menu.open(false);
    $('load').hidden = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }, 40);
if (document.fonts?.load)
  Promise.race([
    Promise.all([document.fonts.load('800 40px Archivo'), document.fonts.load('600 16px Archivo')]),
    new Promise((r) => setTimeout(r, 1200)),
  ]).then(boot, boot);
else boot();
