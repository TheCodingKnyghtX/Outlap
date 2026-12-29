// a wheel driver presses a keyboard key: how long until the wheel is listened to again?
const H = {}; globalThis.addEventListener = (n, f) => (H[n] ||= []).push(f);
const pad = { id: 'MOZA R3 Base (Vendor: 346e)', mapping: '', axes: [0, -1, -1, -1], buttons: Array.from({ length: 12 }, () => ({ value: 0, pressed: false })) };
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
const { Input } = await import('../../src/input.js');
const cfg = { wheel: { binds: { steer: { pad: pad.id, axis: 0, sign: -1, center: 0 }, throttle: { pad: pad.id, axis: 1, rest: -1, full: 1 }, brake: { pad: pad.id, axis: 2, rest: -1, full: 1 }, pause: { pad: pad.id, btn: 3 } } }, wheelRange: 540, brakeGamma: 1, deadzone: 0.08 };
for (const hz of [60, 144]) for (const key of ['KeyC', 'Escape']) {
  const I = new Input(cfg); I.driving = true; const dt = 1 / hz; let t = 0;
  const wheelDeg = (s) => 60 + 25 * Math.sin(s * 2 * Math.PI * 0.5); // a steady long corner: 60 deg of lock, corrections at 0.5 Hz, up to 79 deg/s
  const run = (sec, thr) => { let lost = 0; for (let k = 0; k < sec * hz; k++) { t += dt; pad.axes[0] = wheelDeg(t) / 270; pad.axes[1] = -1 + 2 * thr(k * dt); const s = I.poll(dt); if (s.mode !== 'wheel') lost += dt; I.endFrame(); } return lost; };
  run(1, () => 0.7); const m0 = I.mode; H.keydown.at(-1)({ code: key, repeat: false, target: {}, preventDefault() {} });
  let lost;
  if (key === 'KeyC') lost = run(10, () => 0.7); else { I.driving = false; run(1, (x) => Math.max(0, 0.7 * (1 - x / 0.25))); I.driving = true; lost = run(10, (x) => Math.min(1, x / 0.45)); }
  console.log(`${hz} Hz, ${key === 'KeyC' ? 'camera key in a long corner at 70% throttle' : 'Esc to pause, resume, press the throttle over 0.45 s while turning'}: mode was ${m0}, wheel and pedals ignored for ${lost.toFixed(2)} s of the next 10 s`);
}
