import { buildTrack } from '../../src/sim/track.js';
import { TRACKS } from '../../src/sim/trackdata.js';
import { CARS } from '../../src/sim/cars.js';
import { Session } from '../../src/sim/session.js';
import { LapTimer } from '../../src/sim/timing.js';
const A = { abs: 1, tc: 1, esc: 0, damage: 1, wear: 1, fuelUse: 1, autoGear: true, autoReverse: true, autoLimiter: true, steerHelp: 0.8, padCurve: 1.5, wheelRange: 540 };
const T = { kestrel: buildTrack(TRACKS.kestrel), marrow: buildTrack(TRACKS.marrow) };
// litres a lap, against the menu text "roughly two litres"; wet key by weather
for (const tid in T) for (const id in CARS) { const S = new Session({ track: T[tid], spec: CARS[id], weather: 'clear', tod: 'midday', compound: 'medium', fuel: 40, start: 'rolling', seed: 3, aids: A }); S.setAuto(true, 0.84); let f0 = null; for (let i = 0; i < 300000; i++) { S.update(0.001, null); let done = false; for (const e of S.events.splice(0)) if (e.type === 'lap') { if (f0 !== null) { console.log(tid, id, 'litres per lap', (f0 - S.car.fuel).toFixed(2), 'time', e.lap.time.toFixed(2)); done = true; } f0 = S.car.fuel; } if (done) break; } }
// which record a lap goes to, against which one the menu and ghost look at
for (const w of ['light', 'drying', 'change']) { const S = new Session({ track: T.kestrel, spec: CARS.gt, weather: w, tod: 'midday', compound: 'inter', fuel: 60, start: 'rolling', seed: 3, aids: A }); S.setAuto(true, 0.8); const o = []; for (let i = 0; i < 1300000 && o.length < 10; i++) { S.update(0.001, null); for (const e of S.events.splice(0)) if (e.type === 'lap') { const now = S.weather.B > 0.05 || ['light', 'heavy', 'drying'].includes(w) || w === 'change'; o.push(`${e.lap.wet ? 'wet' : 'dry'}(film ${S.timer.maxFilm.toFixed(2)}, B ${S.weather.B.toFixed(2)}${e.lap.valid ? '' : ' invalid'})`); } } console.log(w, 'laps saved under:', o.join(' '), '| ghost looked up under: wet'); }
// box arrival with no fuel ordered
{ const t = T.kestrel, S = new Session({ track: t, spec: CARS.gt, weather: 'clear', tod: 'midday', compound: 'medium', fuel: 0.0005, start: 'garage', seed: 3, aids: A }), c = S.car; S.pit.state = 'none'; for (let i = 0; i < 20000; i++) S.update(0.001, { mode: 'keys', steer: 0, throttle: 0, brake: 1 }); console.log('stopped in the box out of fuel, default order: state', S.pit.state, 'fuel', c.fuel, 'engine', c.engineOn); }
