// What reaches the ears from each camera. Levels are plain factors; lp is where the exhaust gets dull, in Hz.
//   ex exhaust, in intake, mech gearbox and axle, boom low cabin resonance in dB, air wind and rain, tyre road and tyres
const V = (ex, inn, mech, lp, boom, air, tyre) => ({ ex, in: inn, mech, lp, boom, air, tyre });
const outside = {
  chase: V(1, 0.45, 0.35, 18000, 0, 0.8, 0.9),
  far: V(1, 0.35, 0.25, 15000, 0, 0.7, 0.8),
  bonnet: V(0.62, 1, 0.55, 9000, 0, 1, 1),
  nose: V(0.5, 0.75, 0.4, 7000, 0, 1.25, 1.1),
  tcam: V(0.85, 0.9, 0.5, 14000, 0, 1.1, 0.8),
  tv: V(1, 0.5, 0.2, 18000, 0, 0.12, 0.6),
};
const cockpit = {
  // bare shell, engine in front, straight-cut gears under your elbow
  v8: V(0.62, 0.55, 1, 3400, 5, 0.55, 0.85),
  // helmet, airbox right behind the head
  v10: V(0.8, 0.95, 0.9, 7200, 2, 0.6, 0.55),
  // carpets and glass: the trumpets at the front lead, the exhaust hums from behind
  i6: V(0.55, 1.28, 0.75, 2100, 4, 0.22, 0.38),
};
export const viewOf = (name, type) => (name === 'cockpit' ? cockpit[type] : outside[name] || outside.chase);
