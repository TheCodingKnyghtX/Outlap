// The driving display. Text nodes are only touched when their value changes.
import { fmt, fmtDelta } from '../sim/timing.js';
import { COMPOUNDS } from '../sim/cars.js';

const $ = (id) => document.getElementById(id),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const set = (el, v) => {
    if (el._v !== v) {
      el._v = v;
      el.textContent = v;
    }
  },
  sty = (el, k, v) => {
    const c = el._s || (el._s = {});
    if (c[k] !== v) {
      c[k] = v;
      el.style[k] = v;
    }
  },
  cls = (el, k, on) => {
    const c = el._c || (el._c = {});
    if (c[k] !== on) {
      c[k] = on;
      el.classList.toggle(k, on);
    }
  };
const lerpC = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
const TC = [
  [58, 118, 190],
  [47, 167, 101],
  [224, 161, 0],
  [209, 48, 31],
];
export const tempColor = (T, opt, win) => {
  const d = (T - opt) / win;
  return d < -1.4
    ? lerpC(TC[0], TC[0], 0)
    : d < -0.55
      ? lerpC(TC[0], TC[1], (d + 1.4) / 0.85)
      : d < 0.55
        ? lerpC(TC[1], TC[1], 0)
        : d < 1.1
          ? lerpC(TC[1], TC[2], (d - 0.55) / 0.55)
          : lerpC(TC[2], TC[3], clamp((d - 1.1) / 0.7, 0, 1));
};
export const boardLine = (txt, c = '') =>
  `<div class="bl ${c}">${[...txt].map((x) => `<b class="${'.:'.includes(x) ? 'p' : ''}">${x}</b>`).join('')}</div>`;
export class Hud {
  constructor(cfg) {
    this.cfg = cfg;
    this.root = $('hud');
    this.root.innerHTML =
      `<div id="h-time" class="slab"><div class="big">0:00.000</div><div id="h-delta"><i></i><span></span></div><div id="h-sect"><span></span><span></span><span></span></div></div>
    <canvas id="h-map" style="position:absolute"></canvas>
    <div id="h-info" class="slab"><div><span>Last lap</span><b id="i-last"></b></div><div><span>Best lap</span><b id="i-best"></b></div><div><span id="i-gn">Ghost</span><b id="i-ghost"></b></div><div class="wx"><span id="i-wx"></span><b id="i-air"></b></div><div><span id="i-tr"></span><b id="i-film"></b></div></div>
    <div id="h-car" class="slab"><svg viewBox="0 0 150 150"><g id="c-dm" stroke="none"><path data-z="front" d="M55 32 Q75 16 95 32 L93 52 L57 52Z"/><path data-z="left" d="M57 54 L74 54 L74 104 L55 104 Q52 78 57 54Z"/><path data-z="right" d="M76 54 L93 54 Q98 78 95 104 L76 104Z"/><path data-z="rear" d="M55 106 L95 106 L96 128 Q75 135 54 128Z"/></g><g id="c-ty">${[
      [24, 26],
      [106, 26],
      [24, 92],
      [106, 92],
    ]
      .map(
        ([x, y], i) =>
          `<rect x="${x}" y="${y}" width="20" height="34" rx="5"/><text x="${x + 10}" y="${y + 47}" text-anchor="middle" font-size="12.5" font-weight="640" fill="#f2f5f2" style="font-stretch:80%"></text>`,
      )
      .join('')}</g><g id="c-br">${[
      [47, 36],
      [99, 36],
      [47, 102],
      [99, 102],
    ]
      .map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="14" rx="1.5"/>`)
      .join('')}</g></svg><div class="fl"><span id="f-cmp"></span><span id="f-fuel"></span></div></div>
    <div id="h-dash" class="slab"><div id="h-leds">${'<i></i>'.repeat(15)}</div><div class="m"><div><span id="h-speed">0</span><small id="h-unit"></small></div><div id="h-gear">N</div><div id="h-ped"><div><i style="background:#4fb6ff"></i></div><div><i style="background:#ff5a48"></i></div><div><i style="background:#3ddc84"></i></div></div></div><div id="h-aid"><span>ABS</span><span>TC</span><span>ESC</span><span class="lim">Pit limiter</span></div></div>
    <div id="h-msg"></div><div id="h-pit" class="slab" hidden></div><div id="h-tele" class="slab" hidden><canvas width="720" height="180" style="width:460px;height:115px;display:block"></canvas></div><div id="h-rep" class="slab" hidden></div>`;
    this.time = document.querySelector('#h-time .big');
    this.dI = document.querySelector('#h-delta i');
    this.dS = document.querySelector('#h-delta span');
    this.sec = [...document.querySelectorAll('#h-sect span')];
    this.leds = [...$('h-leds').children];
    this.ty = [...document.querySelectorAll('#c-ty rect')];
    this.tt = [...document.querySelectorAll('#c-ty text')];
    this.br = [...document.querySelectorAll('#c-br rect')];
    this.dm = [...document.querySelectorAll('#c-dm path')];
    this.ped = [...document.querySelectorAll('#h-ped i')];
    this.aid = [...$('h-aid').children];
    this.map = $('h-map');
    this.tele = $('h-tele');
    this.tb = [];
    this.n = 0;
  }
  setTrack(t, sel) {
    const d = Math.min(2, devicePixelRatio || 1),
      W = 168,
      H = 196,
      m = this.map;
    m.width = W * d;
    m.height = H * d;
    const bg = (this.bg = document.createElement('canvas'));
    bg.width = m.width;
    bg.height = m.height;
    const g = bg.getContext('2d');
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
    const k = Math.min((W - 22) / (x1 - x0), (H - 22) / (z1 - z0));
    this.mp = (x, z) => [((x - (x0 + x1) / 2) * k + W / 2) * d, ((z - (z0 + z1) / 2) * k + H / 2) * d];
    this.md = d;
    const path = (a, b) => {
      g.beginPath();
      for (let i = a; i <= b; i += 6) {
        const q = i % t.N,
          [x, y] = this.mp(t.x[q], t.z[q]);
        i === a ? g.moveTo(x, y) : g.lineTo(x, y);
      }
    };
    g.lineJoin = g.lineCap = 'round';
    path(0, t.N);
    g.strokeStyle = 'rgba(8,13,16,.62)';
    g.lineWidth = 8.5 * d;
    g.stroke();
    const S = [0, t.sectors[0], t.sectors[1], t.length],
      C = ['#f2f5f2', '#c4cfcf', '#dfe6e4'];
    for (let i = 0; i < 3; i++) {
      path(Math.round(S[i] / t.ds), Math.round(S[i + 1] / t.ds));
      g.strokeStyle = C[i];
      g.lineWidth = 3.6 * d;
      g.stroke();
    }
    const [sx, sy] = this.mp(t.x[0], t.z[0]),
      a = Math.atan2(t.tz[0], t.tx[0]) + Math.PI / 2;
    g.save();
    g.translate(sx, sy);
    g.rotate(a);
    g.fillStyle = '#c42b1d';
    g.fillRect(-8 * d, -1.6 * d, 16 * d, 3.2 * d);
    g.restore();
    this.sec.forEach((e) => {
      set(e, '');
      e.className = '';
    });
  }
  say(txt, kind = '', ms = 2600) {
    const m = $('h-msg');
    for (const c of [...m.children]) if (c.textContent === txt) c.remove();
    const d = document.createElement('div');
    d.className = kind;
    d.textContent = txt;
    m.appendChild(d);
    while (m.children.length > 3) m.firstChild.remove();
    setTimeout(() => d.remove(), ms);
  }
  board(lines, ms = 5200) {
    const b = $('lboard');
    b.innerHTML = lines;
    b.classList.add('on');
    clearTimeout(this.bt);
    this.bt = setTimeout(() => b.classList.remove('on'), ms);
  }
  sector(e) {
    if (e.i === 0)
      this.sec.forEach((s, i) => {
        if (i) {
          set(s, '');
          s.className = '';
        }
      });
    const s = this.sec[e.i];
    set(s, e.t.toFixed(3));
    s.className = e.color;
  }
  update(game, input) {
    const S = game.ses,
      c = game.car,
      T = S.timer,
      cfg = this.cfg,
      n = this.n++;
    const v = Math.abs(c.fwdSpeed);
    cls(this.root, 'in', !!game.inside);
    cls(this.root, 'dash', !!game.dashSeen);
    cls(this.root, 'box', !$('h-pit').hidden);
    set(this.time, T.running ? fmt(T.t) : c.boxed ? 'Pit stop' : S.pit.inLane ? 'Pit lane' : 'Out lap');
    cls($('h-time'), 'bad', T.running && !T.valid);
    const d = T.running ? T.delta : null;
    if (d == null) {
      sty(this.dI, 'width', '0');
      set(this.dS, '');
    } else {
      const w = clamp(Math.abs(d) / 1.5, 0, 1) * 50;
      sty(this.dI, 'width', w.toFixed(1) + '%');
      sty(this.dI, 'left', (d < 0 ? 50 : 50 - w).toFixed(1) + '%');
      sty(this.dI, 'background', d < 0 ? '#138a4d' : '#c42b1d');
      if (n % 3 === 0) set(this.dS, fmtDelta(d));
    }
    const g = c.shiftT > 0 ? c.gearTarget : c.gear;
    set($('h-gear'), g === 0 ? 'N' : g < 0 ? 'R' : String(g));
    set($('h-speed'), String(Math.round(v * (cfg.mph ? 2.23694 : 3.6))));
    set($('h-unit'), cfg.mph ? 'mph' : 'km/h');
    const f = c.rpm / c.redline,
      lit = clamp(((f - 0.6) / 0.385) * 15, 0, 15),
      fl = f > 0.985 && ((performance.now() / 55) | 0) % 2;
    this.leds.forEach((e, i) =>
      sty(e, 'background', fl ? '#4b8dff' : i < lit ? (i < 6 ? '#2ed573' : i < 11 ? '#ff4b38' : '#4b8dff') : 'rgba(255,255,255,.14)'),
    );
    const I = c.input;
    sty(this.ped[0].parentNode, 'display', game.aids.manualClutch ? '' : 'none');
    sty(this.ped[0], 'height', ((I.clutch * 100) | 0) + '%');
    sty(this.ped[1], 'height', ((I.brake * 100) | 0) + '%');
    sty(this.ped[2], 'height', ((I.throttle * 100) | 0) + '%');
    const abs = c.wheels.some((w) => w.absF < 0.92) && I.brake > 0.1;
    cls(this.aid[0], 'on', abs);
    cls(this.aid[1], 'on', !!c.tcOn);
    cls(this.aid[2], 'on', !!c.escOn);
    cls(this.aid[3], 'on', c.pitLimiter);
    sty(this.aid[0], 'display', game.aids.abs ? '' : 'none');
    sty(this.aid[1], 'display', game.aids.tc ? '' : 'none');
    sty(this.aid[2], 'display', game.aids.esc ? '' : 'none');
    if (n % 2 === 0) {
      const m = this.map.getContext('2d'),
        k = this.md;
      m.clearRect(0, 0, this.map.width, this.map.height);
      m.drawImage(this.bg, 0, 0);
      const dot = (x, z, r, col) => {
        const [a, b] = this.mp(x, z);
        m.beginPath();
        m.arc(a, b, r * k, 0, 7);
        m.fillStyle = col;
        m.fill();
        m.lineWidth = 1.6 * k;
        m.strokeStyle = '#0f1518';
        m.stroke();
      };
      if (game.ghostP) dot(game.ghostP.x, game.ghostP.z, 4, '#9cc9e6');
      dot(c.pos[0], c.pos[2], 5.4, '#f4c20d');
    }
    if (n % 8 === 0) {
      const C = COMPOUNDS[c.compound];
      c.wheels.forEach((w, i) => {
        const Tm = w.Ts * 0.6 + w.Tc * 0.4;
        sty(this.ty[i], 'fill', w.off ? '#3a4347' : w.punct ? '#111' : tempColor(Tm, C.opt, C.win));
        set(this.tt[i], w.off ? 'gone' : w.punct ? 'flat' : cfg.tyreTemp ? Math.round(Tm) + '°' : Math.round((1 - w.wear) * 100) + '%');
        sty(this.br[i], 'fill', tempColor(w.Tb, game.spec.brakes.opt, 260));
      });
      this.dm.forEach((p) => {
        const q = c.dmg[p.dataset.z] || 0;
        sty(p, 'fill', q < 0.02 ? 'rgba(255,255,255,.26)' : q < 0.25 ? '#d6a500' : q < 0.6 ? '#e2761b' : '#d1301f');
      });
      set($('f-cmp'), C.name);
      const per = this.perLap || 0;
      set(
        $('f-fuel'),
        c.fuel <= 0 ? 'No fuel' : per > 0.1 ? `${c.fuel.toFixed(1)} L, ${(c.fuel / per).toFixed(1)} laps` : `${c.fuel.toFixed(1)} L`,
      );
      set($('i-last'), T.last ? fmt(T.last.time) : '–');
      set($('i-best'), T.best ? fmt(T.best.time) : '–');
      set($('i-gn'), game.ghostWho || 'No ghost yet');
      set($('i-ghost'), game.ghostWho ? fmt(game.refTime) : '');
      const w = game.weather,
        r = w.rain;
      set(
        $('i-wx'),
        r > 0.6 ? 'Heavy rain' : r > 0.03 ? 'Light rain' : w.cloud > 0.75 ? 'Overcast' : w.tod === 'night' ? 'Clear night' : 'Clear',
      );
      set($('i-air'), Math.round(w.tAir) + ' °C');
      set(
        $('i-tr'),
        w.B < 0.01
          ? 'Dry track'
          : w.Ln < 0.03
            ? 'Dry line, wet edges'
            : w.B < 0.3
              ? 'Damp track'
              : w.B < 0.9
                ? 'Wet track'
                : 'Standing water',
      );
      set($('i-film'), w.B < 0.01 ? Math.round(w.tTrack) + ' °C' : w.Ln.toFixed(2) + ' mm');
    }
    this.pit(S, c, game);
    if (!this.tele.hidden) this.telemetry(c, T);
  }
  pit(S, c, game) {
    const P = S.pit,
      e = $('h-pit');
    if (P.state === 'service') {
      const T = P.times,
        t = P.t - P.penalty,
        now =
          P.penalty && P.t < P.penalty
            ? 'Serving a 5 second penalty'
            : t < T.tyres
              ? `Fitting ${COMPOUNDS[P.order.compound].name.toLowerCase()} tyres`
              : T.fuel && c.fuel < P.from + T.litres - 0.05
                ? `Refuelling, ${c.fuel.toFixed(1)} L`
                : T.repair
                  ? 'Repairing the car'
                  : 'Ready to go';
      if (e._m !== 1) {
        e._m = 1;
        e.innerHTML = '<div class="o"><span></span><span class="big"></span></div><div class="bar"><i></i></div>';
      }
      e.hidden = false;
      const [a, b] = e.querySelectorAll('span');
      set(a, now);
      set(b, Math.max(0, P.total - P.t).toFixed(1));
      e.querySelector('i').style.width = ((P.t / P.total) * 100).toFixed(1) + '%';
    } else if (P.inLane && P.state === 'none') {
      if (e._m !== 2) {
        e._m = 2;
        e.innerHTML = '<div class="o"><span></span><span class="big"></span></div><div class="so"></div>';
      }
      e.hidden = false;
      const d = P.dist,
        [a, b] = e.querySelectorAll('span');
      set(a, d > 30 ? 'Your box is ahead' : d > 2 ? 'Pull into the yellow box' : d > -2.2 ? 'Stop here' : 'You passed the box');
      set(b, d > -3 ? Math.max(0, d).toFixed(0) + ' m' : '');
      const o = P.order,
        x = S.serviceTimes();
      set(
        e.querySelector('.so'),
        [
          o.tyres ? COMPOUNDS[o.compound].name + ' tyres' : 'Keep tyres',
          x.litres > 0 ? `+${x.litres.toFixed(0)} L` : 'no fuel',
          x.repair ? 'repairs' : null,
          `about ${x.total.toFixed(0)} s`,
        ]
          .filter(Boolean)
          .join(', '),
      );
    } else e.hidden = true;
  }
  telemetry(c, T) {
    const B = this.tb;
    if (this.n % 2 === 0) {
      B.push([c.input.throttle, c.input.brake, c.fwdSpeed / 95, 0.5 + c.gLat / 9, c.delta / c.spec.steer.lock]);
      if (B.length > 300) B.shift();
    }
    if (this.n % 4) return;
    const g = this.tele.firstChild.getContext('2d'),
      W = 720,
      H = 180;
    g.clearRect(0, 0, W, H);
    g.lineWidth = 2.4;
    const L = (k, col, f = (v) => v) => {
      g.beginPath();
      B.forEach((b, i) => {
        const x = (i / 300) * W,
          y = H - 6 - clamp(f(b[k]), 0, 1) * (H - 12);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      g.strokeStyle = col;
      g.stroke();
    };
    L(2, 'rgba(255,255,255,.55)');
    L(4, '#f4c20d', (v) => 0.5 + v * 0.9);
    L(0, '#3ddc84');
    L(1, '#ff5a48');
    g.fillStyle = '#c3cfce';
    g.font = '600 17px Archivo, Arial';
    g.fillText(
      `${Math.abs(c.gLat).toFixed(1)} g cornering   ${Math.abs(c.gLong).toFixed(1)} g ${c.gLong < 0 ? 'braking' : 'accelerating'}   ${Math.abs(Math.atan2(c.latSpeed, Math.max(3, c.fwdSpeed)) * 57.3).toFixed(0)}° slide`,
      8,
      20,
    );
  }
}
