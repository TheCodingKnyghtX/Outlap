// Frequency response of each voice's pipe and intake, dB, third octaves. node tools/listen/pipes.mjs
import { VOICES } from '../../src/audio/voices.js';
import { pipe, fft } from '../../src/audio/synth.js';
const F = [63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000];
console.log(' '.repeat(12) + F.map((f) => String(f >= 1000 ? f / 1000 + 'k' : f).padStart(5)).join(''));
for (const [id, v] of Object.entries(VOICES))
  for (const [n, p, s] of [
    ['pipe a', v.pipe, 0],
    ['pipe b', v.pipe, 1],
    ['intake', v.intake, 0],
  ]) {
    const N = 32768,
      re = new Float64Array(N),
      im = new Float64Array(N);
    re.set(pipe(p, s, 48000));
    fft(re, im);
    // finest detail counts: worst and best inside each third
    const m = F.map((f) => {
      let e = 0,
        k = 0;
      for (let i = Math.round((f * 0.89 * N) / 48000); i <= (f * 1.12 * N) / 48000; i++, k++) e += re[i] ** 2 + im[i] ** 2;
      return 10 * Math.log10(e / k);
    });
    console.log(`${id} ${n}`.padEnd(12) + m.map((x) => x.toFixed(0).padStart(5)).join(''));
  }
