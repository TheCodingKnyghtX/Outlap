// Choosing paint: the row on the Drive page, the picker page, and the message when a design is earned.
import { LIVERIES, liveryOf, cardPicture } from '../render/car/liveries.js';
import { CARS } from '../sim/cars.js';
import { el } from './menu.js';

const LOCK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path class="bow" d="M5 7.5V5a3 3 0 0 1 6 0v2.5"/><path d="M3 7h10v7H3z"/></svg>';
export const paintName = (id) => liveryOf(id).name;

// each car keeps its own paint; a car that never had one takes the paint you were driving
export function swapCar(c, id, prog) {
  (c.paint ||= {})[c.car] = c.livery;
  c.car = id;
  const l = c.paint[id];
  if (l && LIVERIES.some((x) => x.id === l) && prog.has(l)) c.livery = l;
}
export function choosePaint(c, id) {
  c.livery = id;
  (c.paint ||= {})[c.car] = id;
}

// side views of the current car, made one at a time while nothing else is going on
class Pictures {
  constructor() {
    this.k = '';
    this.c = new Map();
    this.q = [];
  }
  // put the picture for one design into a canvas, now if it exists, otherwise in a moment
  into(cv, id, car, number, first) {
    const k = [car, number].join();
    if (k !== this.k) {
      this.k = k;
      this.c.clear();
      this.q.length = 0;
    }
    const paint = () => {
      let p = this.c.get(id);
      if (!p || p.stamp !== liveryOf(id).stamp?.(car)) {
        p = { cv: cardPicture(id, car, number), stamp: liveryOf(id).stamp?.(car) };
        this.c.set(id, p);
      }
      cv.width = p.cv.width;
      cv.height = p.cv.height;
      cv.getContext('2d').drawImage(p.cv, 0, 0);
    };
    if (first || this.c.has(id)) return paint();
    this.q.push(() => k === this.k && cv.isConnected && paint());
    if (this.q.length === 1) this.next();
  }
  next() {
    setTimeout(() => {
      this.q[0]?.();
      this.q.shift();
      if (this.q.length) this.next();
    }, 16);
  }
}
const pics = new Pictures(),
  picture = (id, c, first) => {
    const cv = el('canvas', { class: 'pcar', width: 280, height: 104, 'aria-hidden': 'true' });
    pics.into(cv, id, c.car, c.number, first);
    return cv;
  };

// the row under the cars on the Drive page
export function paintRow(menu, number) {
  const c = menu.cfg,
    prog = menu.app.prog,
    fresh = prog.fresh(),
    mine = LIVERIES.filter((l) => prog.has(l.id)).length;
  return el(
    'div',
    { class: 'prow' },
    el(
      'button',
      { class: 'pbtn', onclick: () => openPaint(menu) },
      picture(c.livery, c, true),
      el('span', {}, el('b', {}, paintName(c.livery)), el('span', {}, `Choose paint, ${mine} of ${LIVERIES.length} yours`)),
      fresh.length > 0 && el('i', { class: 'pnew' }, 'New'),
    ),
    el('label', {}, 'Number', number),
  );
}
export function openPaint(menu) {
  menu.app.game.model?.glow?.end(); // finish any reward before the first preview
  menu.tab = 'paint';
  menu.painting = true;
  menu.app.game.garage.on = true;
  menu.draw();
  document.getElementById('mboard').hidden = true; // the times would cover the car
  menu.root.querySelector('.pcard[aria-pressed=true]')?.focus({ preventScroll: true });
}
// leaving puts the chosen paint back on the car and marks what was new as seen
export function closePaint(menu) {
  if (menu.tab !== 'paint') return;
  leavePaint(menu);
  menu.tab = 'drive';
  menu.draw();
  menu.root.querySelector('.pbtn')?.focus({ preventScroll: true });
  menu.root.querySelector('.pbtn')?.scrollIntoView({ block: 'center' });
}
export function leavePaint(menu) {
  clearTimeout(menu.paintT);
  menu.painting = false;
  menu.app.game.garage.on = false;
  document.getElementById('mboard').hidden = menu.paused;
  menu.app.prog.see(menu.app.prog.fresh());
  if (menu.app.game.model?.livery.id !== menu.cfg.livery) menu.app.game.tryPaint(menu.cfg.livery);
}

export function paintPage(menu) {
  const c = menu.cfg,
    prog = menu.app.prog,
    fresh = prog.fresh(),
    cards = new Map();
  const say = (id) => {
    const box = menu.root.querySelector('.pinfo');
    if (!box) return;
    const s = prog.state(id, c.mph),
      own = prog.has(id);
    box.replaceChildren(
      el('b', {}, paintName(id)),
      el(
        'span',
        {},
        own ? (id === c.livery ? 'On your car. ' : '') + liveryOf(id).about : `${s.text}${s.count ? `. ${s.count} so far` : ''}.`,
      ),
    );
  };
  // show a design on the car in the garage, after a moment so that sweeping across the cards stays smooth
  const show = (id, now) => {
    say(id);
    clearTimeout(menu.paintT);
    const preview = () => {
      const game = menu.app.game;
      if (menu.tab === 'paint' && !menu.root.hidden && game.model?.livery.id !== id) game.tryPaint(id);
    };
    // A tap can choose a design before the hover timer fires. The saved choice is already updated by then.
    if (now) preview();
    else menu.paintT = setTimeout(preview, 150);
  };
  const pick = (id) => {
    if (prog.has(id)) {
      choosePaint(c, id);
      for (const [k, b] of cards) b.setAttribute('aria-pressed', String(k === id));
      menu.save();
    }
    show(id, true);
  };
  const card = (l) => {
    const own = prog.has(l.id),
      s = own ? null : prog.state(l.id, c.mph),
      b = el(
        'button',
        {
          class: 'pcard' + (own ? '' : ' lock'),
          'aria-pressed': String(l.id === c.livery),
          'aria-label': own ? l.name : `${l.name}, not earned yet. ${s.text}${s.count ? `, ${s.count}` : ''}`,
          onclick: () => pick(l.id),
          onfocus: () => show(l.id),
          onpointerenter: (e) => e.pointerType === 'mouse' && show(l.id),
        },
        picture(l.id, c),
        el('b', {}, l.name),
        own
          ? fresh.includes(l.id) && el('i', { class: 'pnew' }, 'New')
          : [
              el('i', { class: 'plock', html: LOCK }),
              el('span', { class: 'pbar' }, el('i', { style: `width:${Math.round(s.part * 100)}%` })),
              el('small', {}, s.count || 'Not yet'),
            ],
      );
    cards.set(l.id, b);
    return b;
  };
  const back = () =>
      show(
        menu.root.contains(document.activeElement) && document.activeElement.classList.contains('pcard')
          ? idOf(document.activeElement)
          : c.livery,
      ),
    idOf = (b) => [...cards].find(([, v]) => v === b)?.[0] || c.livery,
    grid = (list) => el('div', { class: 'pgrid', onpointerleave: (e) => e.pointerType === 'mouse' && back() }, list.map(card)),
    own = LIVERIES.filter((l) => prog.has(l.id)),
    rest = LIVERIES.filter((l) => !prog.has(l.id));
  setTimeout(() => say(c.livery));
  return el(
    'div',
    { class: 'ppage' },
    el('button', { class: 'btn quiet', onclick: () => closePaint(menu) }, 'Back to Drive'),
    el('h2', {}, `Paint for the ${CARS[c.car].name}`),
    !prog.kept && el('p', { class: 'note' }, 'This browser is not keeping progress. Paint you earn lasts until you close the page.'),
    grid(own),
    rest.length > 0 && el('h2', {}, 'To earn'),
    rest.length > 0 && grid(rest),
  );
}

// what the sheet shows above the yellow button
export function paintFoot(menu) {
  if (menu.tab === 'paint') return el('div', { class: 'pinfo', role: 'status' });
  const c = menu.cfg,
    prog = menu.app.prog,
    fresh = menu.tab === 'drive' && !menu.paused ? prog.fresh() : [];
  if (!fresh.length) return null;
  const id = fresh[fresh.length - 1],
    more = fresh.length - 1;
  return el(
    'button',
    {
      class: 'pearned',
      onclick: () => {
        if (more) return openPaint(menu);
        choosePaint(c, id);
        prog.see([id]);
        menu.save();
        // On short screens the lap board sits over the car. Keep it clear for the reveal and a look at the result.
        document.getElementById('mboard').animate({ visibility: ['hidden', 'hidden'] }, 2400);
        menu.app.game.tryPaint(id, true);
        menu.draw(true);
      },
    },
    picture(id, c, true),
    el('span', {}, el('b', {}, `New paint: ${paintName(id)}`), el('span', {}, more ? `and ${more} more. See them all` : 'Put it on')),
  );
}

// a drag on the picture turns the car, by mouse or finger
export function turnCar(game, canvas) {
  let x = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (game.state === 'menu') x = e.clientX;
  });
  addEventListener('pointermove', (e) => {
    if (x === null) return;
    const g = game.garage;
    g.turn = Math.max(-1.35, Math.min(1.35, g.turn + (e.clientX - x) * 0.006 * -game.track.pit.side));
    g.hold = 5; // then it moves on by itself
    x = e.clientX;
  });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => (x = null));
}

// Arrow keys and Escape work on the picker page; everywhere else the browser's own Tab order is enough.
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'back' };
export function paintKeys(menu) {
  addEventListener('keydown', (e) => {
    if (menu.root.hidden || menu.tab !== 'paint' || document.getElementById('dlg').open || !KEYS[e.code]) return;
    e.preventDefault();
    menu.nav(KEYS[e.code]);
  });
}

// On track: a small board on the right once the lap board has left. Several designs take turns.
export class PaintNews {
  constructor(app) {
    this.app = app;
    this.q = [];
    this.el = el('div', { id: 'pnews', class: 'board', 'aria-live': 'polite' });
    document.body.append(this.el);
  }
  add(ids, wait) {
    if (!ids.length) return;
    this.q.push(...ids);
    if (!this.t) this.t = setTimeout(() => this.next(), wait);
  }
  next() {
    const c = this.app.cfg,
      id = this.q.shift();
    this.el.classList.remove('on');
    if (!id || this.app.game.state === 'menu') return this.clear();
    this.t = setTimeout(() => {
      const s = this.app.prog.state(id, c.mph);
      this.el.replaceChildren(
        picture(id, c, true),
        el('div', { class: 'pt' }, 'New paint'),
        el('div', { class: 'tn' }, paintName(id)),
        el('div', { class: 'cap' }, s.why + '. Waiting in the garage.'),
      );
      this.el.classList.add('on');
      if (c.beeps) {
        this.app.sound.tone?.(784, 0.16, 0.08);
        setTimeout(() => this.app.sound.tone?.(1175, 0.34, 0.08), 150);
      }
      this.t = setTimeout(() => this.next(), 5200);
    }, 350);
  }
  clear() {
    clearTimeout(this.t);
    this.t = 0;
    this.q.length = 0;
    this.el.classList.remove('on');
  }
}
// one quiet line on the lap board: how far the nearest goal has come
export function paintLine(news, prog, mph) {
  if (!news?.moved || news.earned.length) return '';
  const s = prog.state(news.moved, mph);
  return `<div class="cap">Paint: ${paintName(news.moved)}, ${s.count}</div>`;
}
