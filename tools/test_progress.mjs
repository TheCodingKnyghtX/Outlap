// Unlock rules, medals, old records and damaged storage. node tools/test_progress.mjs
import assert from 'assert/strict';
import { Progress, RULES, medalTimes, medalFor } from '../src/progress.js';
const shelf = (o = {}) => ({ d: { ...o }, get(k) { return this.d[k] ?? null; }, set(k, v) { this.d[k] = v; } }),
  L = { kestrel: 3877, marrow: 3122 };
let tests = 0;
const t = (name, f) => { f(); tests++; console.log('pass  ' + name); };
const lap = (time, o = {}) => ({ type: 'lap', lap: { time, valid: true, wet: false, ...o } });
const sel = (track = 'kestrel', car = 'gt', tod = 'midday') => ({ track, car, tod });
const drive = (p, e, s = sel()) => p.on(e, s, L[s.track]);

t('a new player owns every design without a rule, and nothing else', () => {
  const p = new Progress(shelf(), () => null);
  for (const id of ['petrol', 'chalk', 'papaya', 'racing', 'violet', 'waterline', 'signals', 'figure']) assert(p.has(id) && !RULES[id], id);
  for (const id in RULES) assert(!p.has(id), id);
  assert.deepEqual(p.fresh(), []);
});
t('a beginner gets three in a first session: one clean lap, a stop, three clean laps at Kestrel', () => {
  const p = new Progress(shelf(), () => null);
  assert.deepEqual(drive(p, lap(130, { valid: false })), { earned: [], moved: 'drawing' });
  assert.deepEqual(drive(p, lap(125)), { earned: ['lap'], moved: 'contour' });
  drive(p, { type: 'service', times: { tyres: 4 } });
  assert.deepEqual(drive(p, { type: 'release', t: 6 }).earned, ['workshop']);
  assert.equal(p.state('contour').count, '1 of 3');
  drive(p, lap(120));
  assert.deepEqual(drive(p, lap(118)).earned, ['contour']);
  assert.deepEqual(p.fresh().sort(), ['contour', 'lap', 'workshop']);
  p.see(['contour']);
  assert(!p.fresh().includes('contour'));
});
t('a stop without tyres does not count, nor does a release without a stop', () => {
  const p = new Progress(shelf(), () => null);
  drive(p, { type: 'service', times: { tyres: 0 } });
  drive(p, { type: 'release' });
  drive(p, { type: 'release' });
  assert(!p.has('workshop'));
});
t('ten miles at Marrow Bay count dirty laps, and only that circuit', () => {
  const p = new Progress(shelf(), () => null);
  for (let i = 0; i < 20; i++) drive(p, lap(120, { valid: false }));
  assert(!p.has('rope'));
  for (let i = 0; i < 5; i++) drive(p, lap(120, { valid: false }), sel('marrow'));
  assert(!p.has('rope'));
  assert.equal(p.state('rope', true).count, '9.7 of 10 miles');
  assert.equal(p.state('rope', false).count, '15.6 of 16 km');
  assert.deepEqual(drive(p, lap(120, { valid: false }), sel('marrow')).earned, ['rope']);
});
t('wet, night and three cars', () => {
  const p = new Progress(shelf(), () => null);
  drive(p, lap(140, { wet: true })), assert.deepEqual(drive(p, lap(140, { wet: true })).earned, ['downpour']);
  drive(p, lap(120), sel('marrow', 'gt', 'night')), assert(drive(p, lap(120), sel('marrow', 'gt', 'night')).earned.includes('lights'));
  drive(p, lap(120, { valid: false }), sel('marrow', 'club')), assert.deepEqual(drive(p, lap(120, { valid: false }), sel('kestrel', 'formula')).earned, ['drawing']);
});
t('three in a row within a second: a slow lap, a dirty lap or a new run starts again', () => {
  const p = new Progress(shelf(), () => null);
  drive(p, lap(120)), drive(p, lap(120.6)), drive(p, lap(121.3));
  assert.equal(p.p.run, 2);
  drive(p, lap(121.2, { valid: false })), drive(p, lap(121)), drive(p, lap(121));
  p.begin();
  drive(p, lap(121));
  assert(!p.has('cadence'));
  drive(p, lap(120.4)), assert.deepEqual(drive(p, lap(120.1)).earned, ['cadence']);
});
t('medals match the board, and a wet lap never wins one', () => {
  const m = medalTimes('kestrel', 'gt');
  assert(m.gold < m.silver && m.silver < m.bronze);
  assert.equal(medalFor('kestrel', 'gt', m.gold), 'gold');
  assert.equal(medalFor('kestrel', 'gt', m.silver), 'silver');
  assert.equal(medalFor('kestrel', 'gt', m.bronze), 'bronze');
  assert.equal(medalFor('kestrel', 'gt', m.bronze + 0.01), null);
  assert.equal(medalFor('nowhere', 'gt', 10), null);
  const p = new Progress(shelf(), () => null);
  drive(p, lap(m.gold, { wet: true }));
  assert(!p.has('wing') && !p.has('engraver'));
  assert(drive(p, lap(m.bronze)).earned.includes('wing'));
  drive(p, lap(medalTimes('marrow', 'club').bronze), sel('marrow', 'club')), assert(!p.has('launch'));
  drive(p, lap(medalTimes('marrow', 'club').silver), sel('marrow', 'club')), assert(p.has('launch') && !p.has('engraver'));
  assert(drive(p, lap(m.gold)).earned.includes('engraver'));
});
t('records from the first version carry over, are left alone, and earn their paint once', () => {
  const recs = { 'kestrel.gt.dry': { time: 98 }, 'marrow.formula.wet': { time: 90 }, 'marrow.club.dry': { time: 99999 } },
    s = shelf({ 'outlap.cfg': '{"car":"gt"}' }), copy = JSON.stringify(recs), p = new Progress(s, (k) => recs[k] || null);
  assert(p.has('lap') && p.has('wing') && p.has('drawing') && !p.has('downpour') && !p.has('contour'));
  assert.equal(p.p.laps['marrow.formula'][2], 1);
  assert.equal(JSON.stringify(recs), copy);
  assert.equal(s.d['outlap.cfg'], '{"car":"gt"}');
  assert.deepEqual(p.fresh().sort(), ['drawing', 'lap', 'wing']);
  const q = new Progress(s, (k) => recs[k] || null);
  assert.deepEqual(q.p, p.p);
});
t('one old Marrow gold earns exactly three designs and stays seen on reload', () => {
  const s = shelf(), record = (k) => k === 'marrow.club.dry' ? { time: 91.234 } : null;
  const p = new Progress(s, record);
  assert.deepEqual(p.fresh().sort(), ['engraver', 'lap', 'launch']);
  p.see(p.fresh());
  const q = new Progress(s, record);
  assert.deepEqual(q.fresh(), []);
  assert.deepEqual(q.p, p.p);
});
t('wet and dry bests prove two clean laps, even after repeated starts', () => {
  const s = shelf(), record = (k) => k.startsWith('kestrel.gt.') ? { time: 125 } : null;
  const p = new Progress(s, record);
  assert.deepEqual(p.p.laps['kestrel.gt'], [2, 2, 1, 0]);
  assert.deepEqual(p.fresh(), ['lap']);
  const q = new Progress(s, record);
  assert.deepEqual(q.p, p.p);
  assert.deepEqual(drive(q, lap(121, { wet: true })).earned, ['contour', 'downpour']);
  assert.deepEqual(new Progress(s, record).p, q.p);
});
t('a restart cancels an unfinished tyre change', () => {
  const p = new Progress(shelf());
  drive(p, { type: 'service', times: { tyres: 4 } });
  p.begin();
  drive(p, { type: 'release', t: 6 });
  assert(!p.has('workshop'));
});
t('earned stays earned after records are deleted, and is kept between visits', () => {
  const s = shelf(), p = new Progress(s, (k) => (k === 'kestrel.gt.dry' ? { time: 90 } : null));
  assert(p.has('engraver'));
  const q = new Progress(shelf(s.d), () => null);
  assert(q.has('engraver') && q.has('wing'));
  q.p.best = {};
  q.award();
  assert(q.has('engraver'));
});
t('damaged or foreign storage never throws and never unlocks', () => {
  for (const bad of ['', 'null', '[]', '7', '"x"', '{', '{"laps":7}', '{"laps":{"kestrel.gt":"x","zz":[9,9,9,9]},"stops":-4,"run":1e9,"got":{"nope":1},"seen":"a","best":{"kestrel.gt":-5},"dist":null}', '{"laps":{"kestrel.gt":[null,"5",{},1]}}']) {
    const p = new Progress(shelf({ 'outlap.prog': bad }), () => null);
    for (const id in RULES) if (id !== 'cadence') assert(!p.has(id), bad + ' ' + id);
    drive(p, lap(120));
    assert(p.has('lap'), bad);
  }
});
t('storage that throws is survivable when the shelf handles it, and nothing is lost in memory', () => {
  const p = new Progress({ get: () => null, set: () => {} }, null);
  drive(p, lap(120));
  assert(p.has('lap'));
});
t('every rule has words, and every state reads well', () => {
  const p = new Progress(shelf(), () => null);
  for (const id in RULES) for (const mph of [true, false]) { const s = p.state(id, mph); assert(s.text && s.why && !/undefined|NaN/.test(JSON.stringify(s)), id); }
  assert.equal(p.state('petrol'), null);
});
console.log(`${tests} tests passed`);
