// The engine: dry pulse loops, kept in step with each other, played through fixed pipes.
import { engineLoop, pipe, clipCurve, fft } from './synth.js';
import { VOICES } from './voices.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, u) => a + (b - a) * u;
// steer a parameter, but leave it alone when nothing changed: every scheduled event costs time on the audio thread
export function steer(ctx, p, v, t = 0.02) {
  if (!Number.isFinite(v) || Math.abs(v - (p.aim ?? 1e9)) <= Math.abs(v) * 2e-4 + 1e-6) return;
  p.aim = v;
  p.setTargetAtTime(v, ctx.currentTime, t);
}
// how much a pipe lifts the sound where the engine's notes are, 100 to 1400 Hz, as one plain factor
function level(ir, sr) {
  const re = new Float64Array(32768),
    im = new Float64Array(32768);
  re.set(ir.subarray(0, 32768));
  fft(re, im);
  const a = Math.round((100 * 32768) / sr),
    b = Math.round((1400 * 32768) / sr);
  let p = 0;
  for (let i = a; i < b; i++) p += re[i] * re[i] + im[i] * im[i];
  return Math.sqrt(p / (b - a));
}
const cache = {}; // loops are kept per car, so going back to a car is instant
export class Engine {
  constructor(ctx, spec, level, out) {
    const E = spec.engine,
      V = VOICES[E.type],
      g = (v = 1) => {
        const n = ctx.createGain();
        n.gain.value = v;
        return n;
      };
    Object.assign(this, { ctx, E, V, spec });
    // Low (phones) keeps the same voices through a cheaper chain: one mono pipe, a plain filter for the intake, no
    // oversampling, and the coasting note taken from the power loops
    const lite = !(level > 0);
    const n = level > 0 ? 65536 : 32768,
      N = level > 0 ? V.layers : 4,
      key = spec.id + n + '@' + ctx.sampleRate;
    const set = (this.set = cache[key] ||= this.build(V, E, N, n, ctx.sampleRate));
    // power and coast, then ignition cuts, then the pipes
    this.on = g();
    this.off = g(0.4);
    this.cut = g();
    this.lim = g();
    this.pre = g(1);
    // the limiter (and traction control) switches the ignition on and off in a rhythm of its own: a rounded square wave
    this.beat = ctx.createOscillator();
    this.beat.type = 'square';
    this.beat.frequency.value = V.limiter[0];
    this.beatF = ctx.createBiquadFilter();
    this.beatF.type = 'lowpass';
    this.beatF.frequency.value = 260;
    this.beatG = g(0);
    this.beat.connect(this.beatF);
    this.beatF.connect(this.beatG);
    this.beatG.connect(this.lim.gain);
    this.beat.start();
    this.on.connect(this.cut);
    this.cut.connect(this.lim);
    this.lim.connect(this.pre);
    this.off.connect(this.pre);
    const conv = (irs) => {
      const c = ctx.createConvolver(),
        b = ctx.createBuffer(irs.length, irs[0].length, ctx.sampleRate);
      irs.forEach((x, i) => b.copyToChannel(x, i));
      c.normalize = false;
      c.buffer = b;
      return c;
    };
    const ex = conv(lite ? set.pipes.slice(0, 1) : set.pipes),
      clip = ctx.createWaveShaper();
    clip.curve = set.curve;
    clip.oversample = lite ? 'none' : '2x';
    this.post = g(0.5);
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.Q.value = 0.3;
    this.tone.frequency.value = V.tone[0];
    // clipCurve covers -3..3
    const sc = g(1 / 3);
    const oneIn = () => {
      const m = g(1);
      m.channelCount = 1;
      m.channelCountMode = 'explicit';
      return m;
    };
    const exIn = lite ? oneIn() : ex;
    if (lite) exIn.connect(ex);
    this.pre.connect(exIn);
    ex.connect(sc);
    sc.connect(clip);
    clip.connect(this.post);
    this.post.connect(this.tone);
    // each ear hears both pipes, one a little more
    const sp = ctx.createChannelSplitter(2),
      mg = ctx.createChannelMerger(2),
      a = 0.5 + V.width / 2,
      w = [g(a), g(1 - a), g(1 - a), g(a)];
    this.tone.connect(sp);
    for (let i = 0; i < 4; i++) {
      sp.connect(w[i], i >> 1);
      w[i].connect(mg, 0, i & 1);
    }
    this.exOut = g(0);
    mg.connect(this.exOut);
    this.exOut.connect(out.ex);
    // air going in: all cylinders share it, and the throttle plate opens and shuts it
    const mono = oneIn();
    this.plate = g(0);
    let ic, icOut;
    if (lite) {
      ic = ctx.createBiquadFilter();
      ic.type = 'lowpass';
      ic.Q.value = 0.8;
      ic.frequency.value = 1400;
      icOut = g(set.inGain);
      ic.connect(icOut);
    } else ic = icOut = conv([set.intake]);
    this.inOut = g(0);
    this.on.connect(mono);
    mono.connect(this.plate);
    this.plate.connect(ic);
    icOut.connect(this.inOut);
    this.inOut.connect(out.in);
    this.nodes = [
      this.on,
      this.off,
      this.cut,
      this.lim,
      this.pre,
      ex,
      sc,
      clip,
      this.post,
      this.tone,
      sp,
      mg,
      ...w,
      this.exOut,
      mono,
      this.plate,
      ic,
      icOut,
      exIn,
      this.inOut,
      this.beatF,
      this.beatG,
    ];
    // all loops start at the same moment at matching speeds, or they would be out of step for good
    const t0 = ctx.currentTime + 0.02;
    this.rate = 1;
    this.layers = set.loops.map((l) => {
      const mk = (b, to) => {
        const s = ctx.createBufferSource(),
          q = g(0);
        s.buffer = b.buf;
        s.loop = true;
        s.playbackRate.value = E.idle / b.rpm;
        s.connect(q);
        q.connect(to);
        s.start(t0);
        this.nodes.push(q);
        return { s, g: q.gain, rpm: b.rpm };
      };
      const on = mk(l.on, this.on);
      if (lite) this.nodes[this.nodes.length - 1].connect(this.off);
      return { rpm: l.on.rpm, on, off: lite ? null : mk(l.off, this.off) };
    });
    this.load = 0;
  }
  build(V, E, N, n, sr) {
    const buf = (l) => {
      const b = this.ctx.createBuffer(2, n, sr);
      b.copyToChannel(l.A, 0);
      b.copyToChannel(l.B, 1);
      return { buf: b, rpm: l.rpm };
    };
    const lo = E.idle * 0.92,
      hi = E.limit;
    return {
      pipes: [pipe(V.pipe, 0, sr), pipe(V.pipe, 1, sr)],
      intake: pipe(V.intake, 0, sr),
      curve: clipCurve(),
      // how much the intake's pipe lifts the sound: the plain filter on Low is given the same
      inGain: level(pipe(V.intake, 0, sr), sr),
      loops: Array.from({ length: N }, (_, i) => {
        const rpm = lo * Math.pow(hi / lo, i / (N - 1));
        const on = buf(engineLoop(V, rpm, true, n, sr, 100 + i));
        return { on, off: n > 32768 ? buf(engineLoop(V, rpm, false, n, sr, 200 + i)) : null };
      }),
    };
  }
  // s: {rpm, load 0..1 (what the cylinders really burn), plate 0..1 (throttle), alive 0..1, pitch, limit, slip, sick}
  update(s) {
    const c = this.ctx,
      V = this.V,
      E = this.E,
      L = this.layers,
      n = L.length,
      rpm = clamp(s.rpm, E.idle * 0.1, E.limit * 1.25),
      hi = clamp((rpm - E.idle) / (E.limit - E.idle), 0, 1),
      u = clamp((Math.log(rpm / L[0].rpm) / Math.log(L[n - 1].rpm / L[0].rpm)) * (n - 1), 0, n - 1),
      load = clamp(s.load, 0, 1);
    this.load = load;
    for (let i = 0; i < n; i++) {
      const l = L[i],
        w = Math.max(0, 1 - Math.abs(u - i));
      steer(c, l.on.g, w, 0.012);
      if (l.off) steer(c, l.off.g, w, 0.012);
      // every loop turns at the right speed all the time, heard or not: that keeps them in step
      l.on.s.playbackRate.setTargetAtTime((rpm / l.on.rpm) * s.pitch, c.currentTime, 0.011);
      l.off?.s.playbackRate.setTargetAtTime((rpm / l.off.rpm) * s.pitch, c.currentTime, 0.011);
    }
    const drive = lerp(V.drive[0], V.drive[1], Math.pow(load, 0.7) * (0.45 + 0.55 * hi));
    steer(c, this.on.gain, Math.pow(load, 0.8), 0.014);
    steer(c, this.off.gain, 0.16 + 0.42 * (1 - load), 0.02);
    steer(c, this.pre.gain, drive * 3, 0.03);
    // the harder it is driven the more it clips: take some of the level back
    steer(c, this.post.gain, 0.5 / Math.pow(drive, 0.55), 0.03);
    steer(c, this.tone.frequency, lerp(V.tone[0], V.tone[1], Math.pow(load, 0.8) * 0.75 + 0.25 * hi), 0.03);
    steer(c, this.plate.gain, Math.pow(clamp(s.plate, 0, 1), 1.4) * (0.4 + 0.6 * hi) * 2.4, 0.018);
    const deep = s.limit ? V.limiter[1] : s.slip ? 0.4 : s.sick || 0;
    steer(c, this.beat.frequency, s.limit ? V.limiter[0] : s.slip ? 27 : 11, 0.005);
    steer(c, this.beatG.gain, deep / 2, 0.006);
    steer(c, this.lim.gain, 1 - deep / 2, 0.006);
    // off the throttle an engine is clearly quieter, not only duller
    const loud = V.gain * s.alive * (0.42 + 0.58 * Math.pow(hi, 0.8)) * lerp(V.rest, 1, Math.pow(load, 0.5));
    steer(c, this.exOut.gain, loud, 0.02);
    steer(c, this.inOut.gain, loud * V.inhale, 0.02);
  }
  // no ignition from time t for dur seconds: down to `left`, back with a bang of its own accord
  hole(t, dur, left) {
    const p = this.cut.gain;
    p.setTargetAtTime(left, t, 0.0025);
    p.setTargetAtTime(1, t + dur, 0.0035);
  }
  stop() {
    this.beat.stop();
    for (const l of this.layers) {
      l.on.s.stop();
      l.off?.s.stop();
    }
    for (const n of this.nodes) n.disconnect();
  }
}
