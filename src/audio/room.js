// The surroundings answer: an echo from the wall on each side, as late as it is far away, and a short hard bloom under a bridge.
import { rng } from './synth.js';
import { toBuffer } from './strikes.js';
import { steer } from './engine.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Room {
  // from: the car as it is heard, to: the mixer
  constructor(ctx, from, to) {
    this.ctx = ctx;
    const f = (type, hz, q) => {
        const b = ctx.createBiquadFilter();
        b.type = type;
        b.frequency.value = hz;
        b.Q.value = q;
        return b;
      },
      gain = () => {
        const g = ctx.createGain();
        g.gain.value = 0;
        return g;
      };
    // low notes go round corners and plaster takes the top off
    const hp = f('highpass', 240, 0.5),
      mono = ctx.createGain(),
      both = ctx.createChannelMerger(2);
    mono.channelCount = 1;
    mono.channelCountMode = 'explicit';
    from.connect(mono);
    mono.connect(hp);
    this.side = [0, 1].map((i) => {
      const d = ctx.createDelay(0.3),
        lp = f('lowpass', 3000, 0.4),
        g = gain();
      hp.connect(d);
      d.connect(lp);
      lp.connect(g);
      g.connect(both, 0, i);
      return { d: d.delayTime, g: g.gain, lp: lp.frequency };
    });
    both.connect(to);
    // Release both returns on a switch to Low. Muting a connected
    // convolver still leaves its input processing audio every block.
    this.dispose = () => {
      from.disconnect(mono);
      both.disconnect();
      this.under.disconnect();
      this.vault.disconnect();
    };
    const n = Math.round(0.42 * ctx.sampleRate),
      ir = [0, 1].map((k) => {
        const R = rng(300 + k),
          x = new Float32Array(n);
        let lp = 0;
        for (let i = 0; i < n; i++) {
          const t = i / ctx.sampleRate;
          lp += (R() * 2 - 1 - lp) * (0.6 - 0.45 * Math.min(1, t / 0.3));
          x[i] = lp * Math.exp(-t / 0.075) * 0.05;
        }
        // first strong returns from the vault
        for (const [t, a] of [
          [0.0121 + k * 0.0017, 0.5],
          [0.0203 - k * 0.0011, -0.32],
          [0.0317 + k * 0.0023, 0.2],
        ])
          x[Math.round(t * ctx.sampleRate)] += a;
        return x;
      });
    this.vault = ctx.createConvolver();
    this.vault.normalize = false;
    this.vault.buffer = toBuffer(ctx, ir);
    this.under = gain();
    hp.connect(this.vault);
    this.vault.connect(this.under);
    this.under.connect(to);
  }
  // wet: how much of it this camera hears
  update(track, loc, wet) {
    const c = this.ctx,
      i = loc?.i;
    if (!track?.wallL || !(i >= 0)) {
      for (const s of this.side) steer(c, s.g, 0, 0.1);
      steer(c, this.under.gain, 0, 0.1);
      return;
    }
    const street = track.def.street ? 1 : 0.22; // houses against a low barrier
    for (let k = 0; k < 2; k++) {
      const d = clamp(k ? track.wallR[i] + loc.lat : track.wallL[i] - loc.lat, 1, 45),
        s = this.side[k];
      steer(c, s.d, 0.004 + (2 * d) / 343, 0.12);
      steer(c, s.g, (wet * street * 1.15) / (1 + d / 5), 0.08);
      steer(c, s.lp, 4200 - 60 * d, 0.2);
    }
    let in_ = 0;
    for (const o of track.over || []) {
      let a = Math.abs(loc.s - o.s);
      if (a > track.length / 2) a = track.length - a;
      in_ = Math.max(in_, clamp(1 - (a - o.len / 2) / 7, 0, 1));
    }
    steer(c, this.under.gain, in_ * wet * 0.9, 0.025);
  }
}
