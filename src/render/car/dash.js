// Live instruments: what the screens, lamps and needles show. Called once a frame through drawDash; screens are redrawn about
// 20 times a second in the cockpit view and 3 times a second otherwise, lamps every frame.
import { THREE, U, clamp } from '../shared.js';

const F = (w, s) => `${w} ${s}px Archivo, Arial`,
  WHITE = '#f4f6f2',
  DIM = '#8d9ca2',
  GREEN = '#25c764',
  RED = '#ff4a38',
  AMBER = '#ffb52e',
  BLUE = '#3f86ff';
export const clock = (t) => {
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`;
};
export function screenMesh(w, h, px, py) {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = py;
  const g = c.getContext('2d'),
    tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 4;
  g.fillStyle = '#05080a';
  g.fillRect(0, 0, px, py);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx }));
  m.material.color.setScalar(1.25);
  return { m, c, g, tx };
}

// what the car is doing, gathered in one reused object. c is null in a menu, a stand-in during replays
const S = { gear: 0, v: 0, f: 0, rpm: 0, warn: '', col: '' };
function read(G, gear, v, rpm, T) {
  const c = G.shown || G.car,
    s = G.spec;
  S.gear = gear;
  S.v = Math.max(0, Math.round(v * (G.cfg.mph ? 2.237 : 3.6)));
  S.unit = G.cfg.mph ? 'mph' : 'km/h';
  S.rpm = rpm;
  S.f = rpm / s.engine.red;
  S.T = T?.running ? T : null;
  S.fuel = c?.fuel ?? null;
  S.laps = c && c.fuel != null && G.track ? c.fuel / Math.max(0.2, G.fuelLap || (s.burn * G.track.length) / 1550) : null;
  S.W = c?.wheels;
  S.abs = !!c?.absOn || !!(c?.wheels && (c.input?.brake ?? 0) > 0.1 && c.wheels.some((w) => w.absF < 0.92));
  S.tc = !!c?.tcOn;
  S.pit = !!c?.pitLimiter;
  S.temp = c?.engHeat ?? 88;
  S.eng = (c?.engHealth ?? 1) < 0.85 || c?.engineOn === false;
  S.off = c?.engineOn === false;
  S.punct = !!c?.wheels?.some((w) => w.punct || w.off);
  S.low = S.laps !== null && S.laps < 1.5;
  S.wing = !!(c?.dmg && (c.dmg.wingF || c.dmg.wingR));
  S.warn = '';
  if (S.off) ((S.warn = 'ENGINE OFF'), (S.col = RED));
  else if (S.pit) ((S.warn = 'PIT LIMITER'), (S.col = BLUE));
  else if (S.punct) ((S.warn = 'PUNCTURE'), (S.col = RED));
  else if (S.temp > 122) ((S.warn = 'ENGINE HOT'), (S.col = RED));
  else if (S.eng) ((S.warn = 'ENGINE DAMAGE'), (S.col = AMBER));
  else if (S.wing) ((S.warn = 'WING DAMAGE'), (S.col = AMBER));
  else if (S.low) ((S.warn = 'LOW FUEL'), (S.col = AMBER));
  return S;
}
const tempCol = (t) => (t < 60 ? BLUE : t < 78 ? '#58b9c9' : t < 106 ? GREEN : t < 118 ? AMBER : RED);

// wide racing display: gear in the middle, speed left, time and gap right, tyres and fuel along the foot
export function racePage(D, S, name) {
  const g = D.g,
    W = D.c.width,
    H = D.c.height,
    u = H / 260;
  g.fillStyle = '#060a0c';
  g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  // foot
  const y0 = 196 * u;
  g.fillStyle = '#111a1f';
  g.fillRect(0, y0, W, H - y0);
  g.fillStyle = '#223038';
  g.fillRect(0, y0, W, 2 * u);
  for (const x of [W * 0.335, W * 0.665]) g.fillRect(x, 14 * u, 2 * u, 170 * u);
  // gear
  g.fillStyle = S.f > 0.985 ? BLUE : WHITE;
  g.font = F(800, 196 * u);
  g.fillText(S.gear === 0 ? 'N' : S.gear < 0 ? 'R' : S.gear, W / 2, 108 * u);
  // speed
  g.fillStyle = WHITE;
  g.font = F(700, 88 * u);
  g.fillText(S.v, W * 0.17, 72 * u);
  g.fillStyle = DIM;
  g.font = F(600, 24 * u);
  g.fillText(S.unit, W * 0.17, 124 * u);
  // revs as a bar under the speed
  g.fillStyle = '#1c272d';
  g.fillRect(W * 0.04, 150 * u, W * 0.26, 14 * u);
  g.fillStyle = S.f > 0.94 ? RED : '#e9e7de';
  g.fillRect(W * 0.04, 150 * u, W * 0.26 * clamp(S.f, 0, 1), 14 * u);
  if (S.T) {
    g.fillStyle = WHITE;
    g.font = F(700, 50 * u);
    g.fillText(clock(S.T.t), W * 0.835, 46 * u);
    if (S.T.delta != null) {
      const d = S.T.delta;
      g.fillStyle = d < 0 ? GREEN : RED;
      g.font = F(800, 66 * u);
      g.fillText((d < 0 ? '−' : '+') + Math.abs(d).toFixed(2), W * 0.835, 112 * u);
      g.fillStyle = '#1c272d';
      g.fillRect(W * 0.7, 154 * u, W * 0.27, 12 * u);
      g.fillStyle = d < 0 ? GREEN : RED;
      const k = clamp(Math.abs(d), 0, 1) * W * 0.135;
      g.fillRect(d < 0 ? W * 0.835 : W * 0.835 - k, 154 * u, k, 12 * u);
    } else {
      g.fillStyle = DIM;
      g.font = F(600, 28 * u);
      g.fillText('first lap', W * 0.835, 112 * u);
    }
  } else {
    g.fillStyle = DIM;
    g.font = F(700, 34 * u);
    g.fillText(name, W * 0.835, 84 * u);
  }
  if (S.warn && (U.uTime.value * 2.2) % 1 < 0.72) {
    g.fillStyle = S.col;
    g.fillRect(0, y0, W, H - y0);
    g.fillStyle = S.col === AMBER ? '#14181a' : '#ffffff';
    g.font = F(800, 44 * u);
    g.fillText(S.warn, W / 2, y0 + 34 * u);
    return;
  }
  // tyres
  if (S.W)
    for (let i = 0; i < 4; i++) {
      const w = S.W[i],
        t = Math.round(w.Ts * 0.6 + w.Tc * 0.4),
        x = W * (0.055 + i * 0.105);
      g.fillStyle = w.off || !Number.isFinite(t) ? '#555' : tempCol(t);
      g.fillRect(x - 24 * u, y0 + 9 * u, 48 * u, 7 * u);
      g.fillStyle = WHITE;
      g.font = F(700, 30 * u);
      g.fillText(w.off || !Number.isFinite(t) ? '-' : t, x, y0 + 40 * u);
    }
  if (S.fuel !== null) {
    g.textAlign = 'right';
    g.fillStyle = S.low ? AMBER : WHITE;
    g.font = F(700, 32 * u);
    g.fillText(S.fuel.toFixed(1) + ' L', W * 0.79, y0 + 34 * u);
    g.fillStyle = DIM;
    g.fillText(S.laps == null || S.laps > 99 ? '' : S.laps.toFixed(1) + ' laps', W * 0.975, y0 + 34 * u);
  }
}
// Tarn instruments. Five dials use a single canvas upload. The small centre dial reads
// remaining engine health, since the simulation does not supply an oil pressure.
export function roadPage(D, S, G) {
  const g = D.g,
    ink = U.uNight.value ? '#ffbd70' : '#f3f1ec',
    mph = G.cfg.mph;
  g.fillStyle = '#0d1013';
  g.fillRect(0, 0, 896, 286);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  function dial(x, y, r, label, value, max, step, red = Infinity) {
    const large = r > 85,
      start = 2.37,
      span = 4.68;
    g.save();
    g.translate(x, y);
    g.scale(r / 100, r / 100);
    const arc = (rad, a, b, c, w) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, rad, a, b);
      g.stroke();
    };
    arc(97, 0, Math.PI * 2, '#686e72', 4);
    arc(92, 0, Math.PI * 2, '#252a2e', 5);
    if (red < max) arc(84, start + (red / max) * span, start + span, RED, 10);
    for (let i = 0; i <= (max / step) * 4; i++) {
      const a = start + (span * i * step) / (max * 4),
        b = i % 4 === 0,
        c = Math.cos(a),
        s = Math.sin(a);
      g.strokeStyle = ink;
      g.lineWidth = b ? 2.7 : 1.2;
      g.beginPath();
      g.moveTo(c * 88, s * 88);
      g.lineTo(c * (b ? 77 : 84), s * (b ? 77 : 84));
      g.stroke();
      if (b && large) {
        g.fillStyle = ink;
        g.font = F(700, 16);
        g.fillText((i * step) / 4, c * 64, s * 64);
      }
    }
    g.fillStyle = ink;
    g.font = F(700, large ? 11 : 20);
    g.fillText(label, 0, -31);
    const a = start + span * clamp(value / max, 0, 1);
    g.save();
    g.rotate(a);
    g.fillStyle = '#ff4732';
    g.beginPath();
    g.moveTo(-18, -4);
    g.lineTo(86, -1);
    g.lineTo(86, 1);
    g.lineTo(-18, 4);
    g.fill();
    g.restore();
    arc(6, 0, Math.PI * 2, '#8b9399', 7);
    g.fillStyle = ink;
    g.font = F(700, large ? 26 : 29);
    g.fillText(large && max === 9 ? Math.round(value * 100) * 10 : Math.round(value), 0, 45);
    g.restore();
  }
  dial(61, 137, 57, 'L', S.fuel ?? 0, G.spec.fuelMax, G.spec.fuelMax / 4);
  dial(244, 134, 119, 'rpm × 1000', S.rpm / 1000, 9, 1, G.spec.engine.red / 1000);
  dial(448, 65, 57, 'ENG %', (G.shown || G.car)?.engHealth * 100 || 0, 100, 25);
  dial(652, 134, 119, S.unit, S.v, mph ? 180 : 280, mph ? 20 : 40);
  dial(835, 137, 57, '°C', S.temp, 150, 30, 118);
  g.fillStyle = S.f > 0.985 ? RED : ink;
  g.font = F(800, 78);
  g.fillText(S.gear === 0 ? 'N' : S.gear < 0 ? 'R' : S.gear, 448, 169);
  g.fillStyle = '#202824';
  g.fillRect(324, 217, 248, 66);
  g.font = F(700, 30);
  g.fillStyle = S.warn ? S.col : ink;
  if (S.warn) g.fillText(S.warn, 448, 251, 240);
  else if (S.T) {
    g.fillText(clock(S.T.t), 389, 251);
    const d = S.T.delta;
    if (d != null) {
      g.fillStyle = d < 0 ? GREEN : RED;
      g.fillText((d < 0 ? '−' : '+') + Math.abs(d).toFixed(2), 507, 251, 112);
    }
  } else g.fillText('TARN 32', 448, 251);
  if (S.abs || S.tc) {
    g.fillStyle = AMBER;
    g.font = F(700, 26);
    g.fillText(S.abs ? 'ABS' : 'TC', 60, 221);
  }
}

// G is the Game; T is the lap timer or null in a replay
export function drawDash(G, gear, v, rpm, T) {
  const m = G.model,
    D = m.dash;
  if (!D) return;
  const s = read(G, gear, v, rpm, T);
  m.cabin?.live?.(s, G);
  const now = performance.now(),
    inside = !m.driver.visible;
  if (now < (D.next || 0)) return;
  D.next = now + (inside ? 48 : 330);
  D.page(D, s, G);
  D.tx.needsUpdate = true;
}
// shift lights 0..n-1 on a lamp uniform: green, red, blue, all flashing at the limit
export function shiftLights(lamp, f, n = 14, bright = 3.6) {
  const fl = f > 0.985;
  for (let i = 0; i < n; i++) lamp[i] = fl ? ((U.uTime.value * 16) % 1 < 0.5 ? bright : 0.05) : f > 0.62 + (i / n) * 0.37 ? bright : 0.05;
}
