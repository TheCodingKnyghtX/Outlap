// The faster circuit builder must give exactly the same numbers. node tools/test_track.mjs [git ref to compare with, default main]
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { buildTrack } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/trackdata.js';
const ref = process.argv[2] || 'main', dir = mkdtempSync(tmpdir() + '/trk'), show = (f) => execFileSync('git', ['show', ref + ':src/sim/' + f], { cwd: new URL('..', import.meta.url).pathname });
writeFileSync(dir + '/package.json', '{"type":"module"}'); for (const f of ['track.js', 'trackdata.js']) writeFileSync(dir + '/' + f, show(f));
const old = await import(dir + '/track.js'), od = await import(dir + '/trackdata.js');
let size = 0;
const hash = (t) => { const h = createHash('sha1'), seen = new Set(); size = 0; const go = (v, k) => { if (v && typeof v === 'object') { if (seen.has(v)) return; seen.add(v); h.update(k); if (ArrayBuffer.isView(v)) { size += v.byteLength; h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); } else for (const q in v) go(v[q], q); } else if (typeof v !== 'function') h.update(k + ':' + (typeof v === 'number' ? Buffer.from(new Float64Array([v]).buffer).toString('hex') : String(v))); }; go(t, ''); return h.digest('hex'); };
let bad = 0;
for (const id of Object.keys(TRACKS)) { const time = (f) => { let b = 1e9, r; for (let i = 0; i < 4; i++) { const t0 = performance.now(); r = f(); b = Math.min(b, performance.now() - t0); } return [r, b]; }; const [a, ta] = time(() => old.buildTrack(od.TRACKS[id])), [b, tb] = time(() => buildTrack(TRACKS[id])); const same = hash(a) === hash(b); if (!same) bad++; console.log(`${same ? 'pass' : 'FAILED'}  ${id} identical to ${ref}  ${ta.toFixed(0)} -> ${tb.toFixed(0)} ms, ${(size / 1e6).toFixed(1)} MB`); }
rmSync(dir, { recursive: true }); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
