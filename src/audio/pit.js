// The pit stop, one sound per thing that happens. Names and places come from the crew (render/crew.js, its cues).
import { hit, rub, wrench, toBuffer } from './strikes.js';
const N = {
  gun: (sr, i, d) => wrench(sr, d, 100 + i),
  nut: (sr) =>
    hit(
      sr,
      {
        len: 0.09,
        modes: [
          [1700, 0.012, 0.7],
          [3300, 0.008, 0.6],
          [5200, 0.004, 0.3],
        ],
        noise: [0.6, 0.003, 0.9],
        thump: [150, 0.012, 0.5],
      },
      110,
    ),
  jackAir: (sr) => rub(sr, 0.75, 5200, 1500, 0.8, 111),
  jackUp: (sr) =>
    hit(
      sr,
      {
        len: 0.12,
        modes: [
          [820, 0.012, 0.8],
          [1540, 0.008, 0.5],
        ],
        thump: [110, 0.016, 0.7],
        noise: [0.4, 0.004, 0.5],
        again: 0.045,
      },
      112,
    ),
  jackDrop: (sr) =>
    hit(
      sr,
      {
        len: 0.28,
        modes: [
          [205, 0.03, 0.5],
          [340, 0.02, 0.3],
          [930, 0.008, 0.15],
        ],
        thump: [58, 0.05, 1.2],
        noise: [0.5, 0.012, 0.25],
        again: 0.09,
      },
      113,
    ),
  fuelOn: (sr) =>
    hit(
      sr,
      {
        len: 0.12,
        modes: [
          [1240, 0.016, 0.8],
          [2480, 0.01, 0.4],
        ],
        thump: [140, 0.02, 0.8],
        noise: [0.6, 0.006, 0.6],
      },
      114,
    ),
  flow: (sr) => rub(sr, 1.2, 420, 760, 1.1, 115, 0.12),
  fuelOff: (sr) => rub(sr, 0.3, 4800, 2400, 0.9, 116),
  board: (sr) =>
    hit(
      sr,
      {
        len: 0.06,
        modes: [
          [480, 0.01, 0.8],
          [1130, 0.005, 0.4],
        ],
        soft: 0.001,
      },
      117,
    ),
};
const LEVEL = { gun: 0.5, nut: 0.5, jackAir: 0.4, jackUp: 0.4, jackDrop: 0.8, fuelOn: 0.5, flow: 0.2, fuelOff: 0.35, board: 0.2 };
export class Pit {
  constructor(ctx, out) {
    Object.assign(this, { ctx, out, b: {} });
  }
  // everything at once when the car turns into the pit lane, so nothing has to be made during the stop
  warm() {
    if (!this.ready) for (const k in N) if (k !== 'gun') this.get(k, 0, 0);
    this.ready = true;
  }
  get(name, i, d) {
    const len = Math.round(d * 5) / 5, // guns come in steps of 0.2 s, so a few buffers serve for all
      key = name === 'gun' ? 'gun' + len : name;
    return (this.b[key] ||= toBuffer(this.ctx, [N[name](this.ctx.sampleRate, i, Math.max(0.2, len))]));
  }
  // near: 0..1 loudness from distance, pan -1..1, d: how long it goes on
  play(name, i = 0, d = 0.5, near = 1, pan = 0, air = false) {
    if (name === 'jackUp' && air) name = 'jackAir';
    if (name === 'fuelOn') this.play('flow', 0, d, near, pan);
    if (!N[name]) return;
    const c = this.ctx,
      s = c.createBufferSource(),
      g = c.createGain(),
      t = c.currentTime;
    s.buffer = this.get(name, i, d);
    s.playbackRate.value = 1 + ((i * 37) % 7) * 0.012;
    g.gain.value = LEVEL[name] * near;
    s.connect(g);
    let end = g;
    if (c.createStereoPanner) {
      end = c.createStereoPanner();
      end.pan.value = clamp(pan);
      g.connect(end);
    }
    end.connect(this.out);
    s.onended = () => end.disconnect();
    s.start(t);
    if (name === 'flow') {
      // fuel runs for as long as the nozzle is in
      s.loop = true;
      g.gain.setTargetAtTime(0, t + d, 0.04);
      s.stop(t + d + 0.25);
    }
  }
}
const clamp = (v) => Math.max(-0.8, Math.min(0.8, v));
