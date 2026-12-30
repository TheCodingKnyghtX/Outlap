// What the player has driven, and the paint it earns. One small storage entry; nothing here runs per frame.
import { TRACKS } from './sim/trackdata.js';
import { CARS } from './sim/cars.js';
import { REFS } from './refs.js';

const MILE = 1609.344,
  KEY = 'outlap.prog',
  LIMIT = { gold: 1, silver: 1.025, bronze: 1.06 },
  RUN = { laps: 3, within: 1 }; // laps in a row, and how close they must be in seconds

// the times to beat on a dry track, or null where there is no reference lap
export function medalTimes(track, car) {
  const r = REFS[`${track}.${car}`];
  return r ? { gold: r.time * LIMIT.gold, silver: r.time * LIMIT.silver, bronze: r.time * LIMIT.bronze } : null;
}
export function medalFor(track, car, time) {
  const m = time > 0 && medalTimes(track, car);
  return m ? ['gold', 'silver', 'bronze'].find((k) => time <= m[k]) || null : null;
}

const RANK = { bronze: 1, silver: 2, gold: 3 },
  sum = (p, i, track) => {
    let n = 0;
    for (const k in p.laps) if (!track || k.startsWith(track + '.')) n += p.laps[k][i];
    return n;
  },
  medals = (p, rank, track) => {
    let n = 0;
    for (const k in p.best) {
      const [t, c] = k.split('.');
      if ((!track || t === track) && RANK[medalFor(t, c, p.best[k])] >= rank) n++;
    }
    return n;
  };
// id: how much is needed, how much the player has, and the rule in words. A design without a rule is open to everyone.
export const RULES = {
  lap: { need: 1, have: (p) => sum(p, 1), text: 'Finish 1 clean lap', why: 'First clean lap' },
  workshop: { need: 1, have: (p) => p.stops, text: 'Make 1 pit stop with new tyres', why: 'First pit stop' },
  contour: {
    need: 3,
    have: (p) => sum(p, 1, 'kestrel'),
    text: 'Finish 3 clean laps at Kestrel Ridge',
    why: '3 clean laps at Kestrel Ridge',
  },
  rope: {
    need: 10,
    have: (p) => (p.dist.marrow || 0) / MILE,
    text: (mph) => `Drive ${mph ? '10 miles' : '16 km'} at Marrow Bay, clean or not`,
    why: (mph) => `${mph ? '10 miles' : '16 km'} at Marrow Bay`,
    show: (v, mph) => (mph ? `${+v.toFixed(1)} of 10 miles` : `${+(v * 1.609344).toFixed(1)} of 16 km`),
  },
  drawing: {
    need: Object.keys(CARS).length,
    have: (p) => Object.keys(CARS).filter((c) => Object.keys(p.laps).some((k) => k.endsWith('.' + c) && p.laps[k][0])).length,
    text: 'Finish a lap in all three cars',
    why: 'A lap in all three cars',
  },
  downpour: { need: 2, have: (p) => sum(p, 2), text: 'Finish 2 clean laps on a wet track', why: '2 clean laps in the wet' },
  lights: { need: 2, have: (p) => sum(p, 3), text: 'Finish 2 clean laps at night', why: '2 clean laps at night' },
  cadence: {
    need: RUN.laps,
    have: (p) => p.run,
    text: 'Finish 3 clean laps in a row, all within 1 second of each other',
    why: '3 laps within 1 second',
  },
  wing: { need: 1, have: (p) => medals(p, 1, 'kestrel'), text: 'Win bronze or better at Kestrel Ridge', why: 'A medal at Kestrel Ridge' },
  launch: { need: 1, have: (p) => medals(p, 2, 'marrow'), text: 'Win silver or better at Marrow Bay', why: 'Silver at Marrow Bay' },
  engraver: { need: 1, have: (p) => medals(p, 3), text: 'Win gold on either circuit', why: 'Gold' },
};
const words = (t, mph) => (typeof t === 'function' ? t(mph) : t);

const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0),
  clean = (o) => {
    // whatever was stored, hand back something the rest can trust
    const p = {
      v: 1,
      laps: {},
      dist: {},
      stops: num(o.stops),
      stop: num(o.stop),
      run: Math.min(RUN.laps, num(o.run)),
      best: {},
      got: {},
      seen: [],
    };
    for (const t in TRACKS) {
      p.dist[t] = num(o.dist?.[t]);
      for (const c in CARS) {
        const k = `${t}.${c}`,
          a = o.laps?.[k];
        if (Array.isArray(a)) p.laps[k] = [0, 1, 2, 3].map((i) => num(a[i]));
        if (num(o.best?.[k])) p.best[k] = o.best[k];
      }
    }
    for (const id in RULES) if (o.got?.[id]) p.got[id] = num(o.got[id]) || 1;
    if (Array.isArray(o.seen)) p.seen = o.seen.filter((id) => RULES[id]);
    return p;
  };

export class Progress {
  // store: { get(key), set(key, text) }; record(key): a saved best lap from the game's own records, or null
  constructor(store, record, now = Date.now) {
    this.store = store;
    this.now = now;
    this.row = []; // clean laps in a row this session
    let o = null;
    try {
      o = JSON.parse(store.get(KEY));
    } catch (e) {}
    const p = (this.p = clean(o && typeof o === 'object' ? o : {}));
    // records from before there was any progress prove at least one clean lap each
    for (const t in TRACKS)
      for (const c in CARS) {
        const k = `${t}.${c}`,
          dry = num(record?.(`${k}.dry`)?.time),
          wet = num(record?.(`${k}.wet`)?.time);
        if (!dry && !wet) continue;
        const a = (p.laps[k] ||= [0, 0, 0, 0]);
        if (dry) p.best[k] = Math.min(dry, p.best[k] || Infinity);
        // A wet record and a dry one prove distinct laps. These are lower bounds, never additions on reload.
        if (wet) a[2] = Math.max(a[2], 1);
        a[1] = Math.max(a[1], a[2] + (p.best[k] ? 1 : 0));
        a[0] = Math.max(a[0], a[1]);
      }
    this.award();
  }
  save() {
    this.kept = this.store.set(KEY, JSON.stringify(this.p)) !== false; // false when the browser refuses
  }
  // give what has been earned; returns the new ones
  award() {
    const out = [];
    for (const id in RULES)
      if (!this.p.got[id] && RULES[id].have(this.p) >= RULES[id].need - 1e-9) {
        this.p.got[id] = this.now();
        out.push(id);
      }
    this.save();
    return out;
  }
  has(id) {
    return !RULES[id] || !!this.p.got[id];
  }
  // earned but not yet looked at in the garage
  fresh() {
    return Object.keys(this.p.got)
      .filter((id) => !this.p.seen.includes(id))
      .sort((a, b) => this.p.got[a] - this.p.got[b]);
  }
  see(ids) {
    const n = this.p.seen.length;
    for (const id of ids) if (this.p.got[id] && !this.p.seen.includes(id)) this.p.seen.push(id);
    if (this.p.seen.length > n) this.save();
  }
  // everything a card or a message needs to say about one design, or null when it is open to all
  state(id, mph) {
    const r = RULES[id];
    if (!r) return null;
    const have = Math.min(r.need, r.have(this.p)),
      done = this.has(id);
    return {
      done,
      part: done ? 1 : have / r.need,
      count: r.show ? r.show(have, mph) : r.need > 1 ? `${Math.floor(have)} of ${r.need}` : '',
      text: words(r.text, mph),
      why: words(r.why, mph),
    };
  }
  // a run starts: laps in a row are counted from here
  begin() {
    this.row.length = 0;
    this.stop = false;
  }
  // game events. Returns { earned: [ids], moved: id or null }, moved being the open goal that is now closest
  on(e, sel, length) {
    if (e.type === 'service') this.stop = e.times?.tyres > 0;
    else if (e.type === 'release' && this.stop) {
      this.stop = false;
      this.p.stops++;
      this.p.stop = num(e.t); // the last stop, in seconds, for the pencil note on Workshop
      return { earned: this.award(), moved: null };
    } else if (e.type === 'lap') {
      const l = e.lap,
        p = this.p,
        k = `${sel.track}.${sel.car}`,
        was = {},
        a = (p.laps[k] ||= [0, 0, 0, 0]);
      for (const id in RULES) if (!p.got[id]) was[id] = RULES[id].have(p);
      a[0]++;
      p.dist[sel.track] = num(p.dist[sel.track]) + num(length);
      if (l.valid) {
        a[1]++;
        if (l.wet) a[2]++;
        else p.best[k] = Math.min(l.time, p.best[k] || Infinity);
        if (sel.tod === 'night') a[3]++;
        const R = this.row;
        R.push(l.time);
        if (R.length > RUN.laps) R.shift();
        while (Math.max(...R) - Math.min(...R) > RUN.within) R.shift();
        p.run = Math.max(p.run, Math.min(RUN.laps, R.length));
      } else this.row.length = 0;
      const earned = this.award();
      let moved = null,
        near = 0;
      for (const id in was) {
        const r = RULES[id],
          h = r.have(p);
        if (p.got[id] || r.need < 2 || h <= was[id] + 1e-9) continue;
        if (h / r.need > near) {
          near = h / r.need;
          moved = id;
        }
      }
      return { earned, moved };
    }
    return null;
  }
}
