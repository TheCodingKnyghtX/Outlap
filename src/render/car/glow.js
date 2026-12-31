// Light on the paint: windows that shine after dark, and the band of light that uncovers a new design in the garage.
// One small texture over the paint sheet, always bound, so that nothing is recompiled when it starts to glow.
import { THREE, canvasTex, clamp, smooth } from '../shared.js';
import { paintGlow } from './liveries.js';

const REVEAL = 1.05, // seconds
  // panels have no place along the car in the sheet, so here it is, from 1 at the nose to 0 at the tail
  WHERE = { nose: 1, noseL: 1, noseR: 1, flapL: 0.98, flapR: 0.98, mirrorL: 0.62, mirrorR: 0.62 };

export class Glow {
  constructor(mat, map) {
    Object.assign(this, { mat, map, lit: false, night: 0, t: -1 });
    this.tex = canvasTex(8, 8, (g) => g.fillRect(0, 0, 8, 8), { aniso: 2 });
    mat.emissiveMap = this.tex;
    mat.emissive = new THREE.Color('#ffffff');
    this.level();
  }
  size(w) {
    const c = this.tex.canvas,
      h = Math.round((w * this.map.h) / this.map.w);
    if (c.width === w && c.height === h) return;
    c.width = w;
    c.height = h;
    this.tex.dispose(); // a texture cannot change its size
  }
  level() {
    this.mat.emissiveIntensity = this.t >= 0 ? 1.5 : this.lit ? 0.12 + 1.05 * this.night : 0;
  }
  // called when the car is painted
  wear(L, id, num) {
    this.L = L;
    this.num = num;
    this.lit = !!L.glow;
    if (this.t < 0) this.draw(id);
  }
  draw(id = this.map.id) {
    if (this.lit) {
      this.size(1024);
      const g = this.tex.ctx,
        k = 1024 / this.map.w;
      g.setTransform(k, 0, 0, k, 0, 0);
      paintGlow(g, this.L, id, this.num, this.map);
      this.tex.needsUpdate = true;
    }
    this.level();
  }
  // k: 0 by day, 1 in the dark
  dark(k) {
    this.night = k;
    this.level();
  }
  // the car fills with light, change() swaps the paint underneath, then the light runs off from nose to tail
  reveal(change) {
    this.change?.(); // one at a time
    this.change = change;
    this.t = 0;
  }
  // at once: the car is going to the track
  end() {
    if (this.t < 0) return;
    this.change?.();
    this.change = null;
    this.t = -1;
    this.draw();
  }
  tick(dt) {
    if (this.t < 0) return;
    this.t += Math.min(dt, 0.05) / REVEAL;
    if (this.t > 0.2 && this.change) {
      this.change();
      this.change = null;
    }
    if (this.t >= 1) {
      this.t = -1;
      this.draw();
      return;
    }
    this.size(256);
    const { map, tex } = this,
      g = tex.ctx,
      k = 256 / map.w,
      f = smooth(0, 0.2, this.t),
      edge = 1.12 - 1.3 * clamp((this.t - 0.24) / 0.76, 0, 1), // where the band is, 1 nose to 0 tail
      at = (u) => {
        const d = edge - u; // over 0: still covered
        return clamp(d > 0 ? f * (0.62 + 0.38 * Math.exp(-d * 9)) : f * Math.exp(d * 26), 0, 1);
      },
      col = (v) => `rgb(${Math.round(255 * v)},${Math.round(244 * v)},${Math.round(222 * v)})`;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, map.w, map.h);
    for (const p of map.parts) {
      if (p.mw) {
        g.fillStyle = col(at(WHERE[p.name] ?? 0));
        g.fillRect(p.x - 6, p.y - 6, p.w + 12, p.h + 12);
        continue;
      }
      // Only sample inside the panel. The Formula sheet starts with a gap before the engine cover.
      const a = map.X(map.inverse(p.x + 1, p.y + p.h / 2).z) / map.w,
        b = map.X(map.inverse(p.x + p.w - 1, p.y + p.h / 2).z) / map.w,
        q = g.createLinearGradient(p.x, 0, p.x + p.w, 0);
      for (let i = 0; i <= 40; i++) q.addColorStop(i / 40, col(at(a + ((b - a) * i) / 40)));
      g.fillStyle = q;
      g.fillRect(p.x, p.y, p.w, p.h);
    }
    tex.needsUpdate = true;
    this.level();
  }
  dispose() {
    this.tex.dispose();
  }
}
