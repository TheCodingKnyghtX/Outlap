// The team's browsers: two lanes (one per core). Quick jobs go first, but nobody waits for ever.
import { createRequire } from 'module';
import http from 'http';
import { statSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = process.env.OUTLAP_PLAYWRIGHT_ROOT ? createRequire(process.env.OUTLAP_PLAYWRIGHT_ROOT + '/package.json')('playwright') : require('playwright');
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--disable-component-update', '--disable-background-networking', '--disable-sync'];
const LANES = process.env.CI ? [{}] : [{}, {}], queue = [], est = {}; let running = 0;
const browser = async (L) => { if (!L.br || !L.br.isConnected() || L.jobs % 30 === 29) { if (L.br) await L.br.close().catch(() => {}); L.br = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args }); } L.jobs = (L.jobs || 0) + 1; return L.br; };
const cost = (j) => (est[j.file] || 25000) - (Date.now() - j.t) * 0.8 - (/\/smoke\.mjs$/.test(j.file) ? 60000 : 0); // waiting makes a job cheaper; landings go first
function pump() {
  const L = LANES.find((l) => !l.busy);
  if (!L || !queue.length) return;
  queue.sort((a, b) => cost(a) - cost(b));
  const j = queue.shift(), who = j.file.split('/').slice(-5).join('/');
  L.busy = true; running++;
  const t = Date.now();
  import('./shotrun.mjs?v=' + statSync(new URL('./shotrun.mjs', import.meta.url)).mtimeMs).then((m) => m.run(j, L, browser)).catch((e) => ({ log: ['[FAILED] ' + e.message], imgs: [], ms: Date.now() - t })).then((r) => {
    L.busy = false; running--; est[j.file] = r.ms; r.wait = t - j.t;
    console.log(new Date().toTimeString().slice(0, 8), who, `ran ${(r.ms / 1000).toFixed(0)} s, waited ${(r.wait / 1000).toFixed(0)} s, ${queue.length} left`);
    j.s.end(JSON.stringify(r)); pump();
  });
  pump();
}
http.createServer((q, s) => {
  if (q.url === '/ping') return s.end(`${queue.length} waiting, ${running} running`);
  let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { queue.push({ ...JSON.parse(b), s, t: Date.now() }); pump(); });
}).listen(7707, '127.0.0.1', () => console.log('screenshot service ready')).setTimeout(0);
