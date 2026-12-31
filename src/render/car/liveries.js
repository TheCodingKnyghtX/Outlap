// The paint a car can wear: names, colours, stories, and the calls that put it on a sheet or on a card.
// base, a, b dress the crew too; suit, glove, trim, rim and cal override colours elsewhere; sill colours the plain lower
// parts of the coupe; finish is the paint's surface.
import { DRAW } from './designs.js';
import { Painter } from './painter.js';
import { lapData } from './lapdata.js';
export { drawCard as cardPicture } from './card.js';

export const LIVERIES = [
  { id: 'petrol', name: 'Petrol and yellow', base: '#123c4e', a: '#f2c11d', b: '#eef0ea', num: '#eef0ea', draw: 'sash', about: 'The house colours.' },
  { id: 'chalk', name: 'Chalk and red', base: '#e9e7de', a: '#c12a1d', b: '#1d2a33', num: '#1d2a33', draw: 'sash', about: 'Bright and tidy, easy to spot.', glove: '#1d2a33', open: { a: '#1d2a33' } },
  { id: 'papaya', name: 'Tangerine and slate', base: '#e8651a', a: '#22303a', b: '#f1efe6', num: '#f1efe6', draw: 'sash', about: 'Warm paint for grey days.', open: { base: '#22303a', a: '#e8651a', num: '#f1efe6' } },
  { id: 'racing', name: 'Dark green and cream', base: '#143d2b', a: '#e9dfc0', b: '#b98a2e', num: '#e9dfc0', draw: 'sash', about: 'Quiet colours, with a brass line.' },
  { id: 'violet', name: 'Plum and mint', base: '#3a1f4d', a: '#8fd9c0', b: '#f0eff3', num: '#f0eff3', draw: 'sash', about: 'Looks its best at dusk.' },
  { id: 'waterline', sill: '#8d3b2b', name: 'Waterline', base: '#cfd4c8', a: '#8d3b2b', b: '#16262c', num: '#16262c', about: 'Painted like a hull, with one dead level line all the way round.', glove: '#16262c' },
  { id: 'signals', name: 'Signals', base: '#26323a', a: '#dcae1c', b: '#1d5fa8', num: '#26323a', about: 'A flag on every panel. Nobody knows what they spell.' },
  { id: 'figure', name: 'Big Figure', base: '#3a777e', a: '#d9d2bd', b: '#16292d', num: '#d9d2bd', about: 'Your race number, as large as the car allows.' },
  { id: 'lap', sill: '#5b2a4a', name: 'Your Lap', base: '#1b2329', a: '#ea6644', b: '#5b2a4a', num: '#d9d6ca', about: 'The speed graph of your own best lap. It is redrawn when you go faster.', stamp: (car) => lapData(car).stamp },
  { id: 'workshop', name: 'Workshop', base: '#878d8e', a: '#c49a45', b: '#23292c', num: '#dcdad0', about: 'Primer, tape and pencil. It will be painted next week.', finish: { rough: 0.72, metal: 0, coat: 0 }, stamp: (car) => 's' + lapData(car).stop },
  { id: 'contour', name: 'Contour', base: '#cdc6b2', a: '#4f6a4a', b: '#a8481f', num: '#2a3a2e', about: 'The hills of Kestrel Ridge, one line for every few metres.', glove: '#2a3a2e' },
  { id: 'rope', name: 'Rope Walk', base: '#4a1c22', a: '#c9a66b', b: '#d8d0bd', num: '#d8d0bd', about: 'One long rope from the Marrow Bay ropewalk, tied off at the tail.' },
  { id: 'drawing', name: 'Works Drawing', base: '#234a68', a: '#36617f', b: '#d3dcdd', num: '#d3dcdd', about: 'The car drawn on itself. Every figure is the true size.', finish: { rough: 0.6, metal: 0, coat: 0.35 } },
  { id: 'downpour', name: 'Downpour', base: '#35454d', a: '#b9cdc4', b: '#6f8a8c', num: '#d6ddd4', about: 'Rain blown back over the bodywork, heaviest at the tail.' },
  { id: 'lights', sill: '#121530', name: 'Harbour Lights', base: '#1c2140', a: '#f0b35c', b: '#5fb5a5', num: '#f0d9ae', about: 'The waterfront after dark. The windows glow at night.', glow: true },
  { id: 'cadence', sill: '#8e3324', name: 'Cadence', base: '#cbb893', a: '#8e3324', b: '#1c2226', num: '#cbb893', about: 'Bars that widen by the same step, nose to tail, like a steady run of laps.', glove: '#1c2226' },
  { id: 'wing', sill: '#33221c', name: 'Barred Wing', base: '#a75d33', a: '#dccfae', b: '#33221c', num: '#dccfae', about: 'Feathers in the colours of the birds over the ridge.' },
  { id: 'launch', sill: '#1d4636', name: 'Launch', base: '#7a3a1c', a: '#d9d0b4', b: '#1d4636', num: '#2a120a', about: 'Planked and varnished like the boats at the slipway.', finish: { rough: 0.3, metal: 0, coat: 1 } },
  { id: 'engraver', name: 'Engraver', base: '#8f979b', a: '#cdbb92', b: '#3b3a38', num: '#3b3a38', about: 'Worked like a trophy, because you earned one.', finish: { rough: 0.3, metal: 0.72, coat: 1 }, glove: '#3b3a38' },
]; // prettier-ignore

// the design as one car wears it; the open car changes a few colours of the originals
const worn = {};
export function liveryOf(id, car) {
  const L = LIVERIES.find((l) => l.id === id) || LIVERIES[0];
  if (car !== 'formula' || !L.open) return L;
  return (worn[L.id] ||= { ...L, ...L.open });
}
// Draw one car's paint. g is in sheet pixels, map comes from paintMap(id); shut lines are added afterwards.
export function paintCar(g, L, id, num, map) {
  const D = liveryOf(L.id, id);
  g.save();
  DRAW[D.draw || D.id](new Painter(g, D, id, num, map, lapData(id)));
  g.restore();
}
// the lit parts alone, on black
export function paintGlow(g, L, id, num, map) {
  g.save();
  const D = liveryOf(L.id, id);
  DRAW[D.draw || D.id](new Painter(g, D, id, num, map, lapData(id)), true);
  g.restore();
}
