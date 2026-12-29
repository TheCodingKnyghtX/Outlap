// The team's browsers: two lanes (one per core). Quick jobs go first, but nobody waits for ever.
import { createRequire } from 'module';
import http from 'http';
import { mkdirSync, rmSync, readdirSync } from 'fs';
import { execFileSync } from 'child_process';
import { pathToFileURL } from 'url';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--disable-component-update', '--disable-background-networking', '--disable-sync'];
const LANES = [{}, {}], queue = [], est = {}; let running = 0;
const browser = async (L) => { if (!L.br || !L.br.isConnected() || L.jobs % 30 === 29) { if (L.br) await L.br.close().catch(() => {}); L.br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args }); } L.jobs = (L.jobs || 0) + 1; return L.br; };
async function run({ dir, file, opts }, L) {
  const log = [], t0 = Date.now(), out = `${dir}/out/shots`; mkdirSync(out, { recursive: true });
  const base = file.split('/').pop().replace(/\.mjs$/, ''); for (const f of readdirSync(out)) if (f.startsWith(base + '__')) rmSync(`${out}/${f}`);
  const sc = (await import(pathToFileURL(file).href + '?v=' + Date.now())).default, imgs = []; let ctx;
  try {
    const b = await browser(L), [width, height] = sc.size || [1100, 620]; ctx = await b.newContext({ viewport: { width, height }, ...(sc.context || {}) }); const p = await ctx.newPage(); let errs = 0, boot = true, die; const dead = new Promise((_, j) => (die = j)); dead.catch(() => {});
    p.on('console', (m) => { const x = m.text(); if (!/GPU stall|swiftshader|Automatic fallback/i.test(x) && log.length < 80) log.push(`[${m.type()}] ${x.slice(0, 500)}`); }); p.on('pageerror', (e) => { if (errs++ < 4) log.push('[PAGE ERROR] ' + e.stack.slice(0, 700)); if (boot) die(new Error('the page broke while loading')); });
    const game = sc.page !== 'studio'; if (game) await p.addInitScript((c) => { try { if (!localStorage.getItem('outlap.cfg')) localStorage.setItem('outlap.cfg', JSON.stringify(c)); } catch (e) {} }, { quality: 1, adapt: false, volume: 0.3, ...(sc.cfg || {}) });
    await p.goto(`file://${dir}/out/${game ? 'outlap' : 'studio'}.html`); await Promise.race([dead, p.waitForFunction(game ? () => window.app?.game?.scene && document.getElementById('load').hidden : () => window.studioReady, null, { timeout: 150000 })]); boot = false;
    const shot = async (n) => { const f = `${out}/${base}__${n ?? imgs.length}.png`; await p.screenshot({ path: f }); imgs.push(f); return f; };
    const lim = (sc.timeout || 260) * 1000; await Promise.race([sc.run(p, shot, opts), new Promise((_, j) => setTimeout(() => j(new Error(`scenario ran past ${lim / 1000} s`)), lim))]);
  } catch (e) { log.push('[FAILED] ' + String(e.message).slice(0, 700)); }
  await ctx?.close().catch(() => {}); let sheet = null; if (imgs.length > 1) { sheet = `${out}/${base}__sheet.png`; const cols = opts.cols || Math.min(3, Math.ceil(Math.sqrt(imgs.length))); try { execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nims=[Image.open(x).convert('RGB') for x in sys.argv[4:]]\nc=int(sys.argv[2]);W=max(i.width for i in ims);H=max(i.height for i in ims);r=(len(ims)+c-1)//c\no=Image.new('RGB',(W*c,H*r))\nfor k,m in enumerate(ims): o.paste(m,((k%c)*W,(k//c)*H))\ns=min(1,float(sys.argv[3])/o.width);o.resize((int(o.width*s),int(o.height*s)),Image.LANCZOS).save(sys.argv[1])`, sheet, String(cols), String(opts.width || 1800), ...imgs]); } catch (e) { sheet = null; } }

// One careless scenario must not take the service down for everyone.
process.on('unhandledRejection', (e) => console.log('stray', e && e.message));
process.on('uncaughtException', (e) => console.log('stray', e && e.message));
  return { log, imgs, sheet, ms: Date.now() - t0 };
}
const cost = (j) => (est[j.file] || 25000) - (Date.now() - j.t) * 0.8; // waiting makes a job cheaper
function pump() {
  const L = LANES.find((l) => !l.busy);
  if (!L || !queue.length) return;
  queue.sort((a, b) => cost(a) - cost(b));
  const j = queue.shift(), who = j.file.split('/').slice(-5).join('/');
  L.busy = true; running++;
  const t = Date.now();
  run(j, L).catch((e) => ({ log: ['[FAILED] ' + e.message], imgs: [], ms: Date.now() - t })).then((r) => {
    L.busy = false; running--; est[j.file] = r.ms; r.wait = t - j.t;
    console.log(new Date().toTimeString().slice(0, 8), who, `ran ${(r.ms / 1000).toFixed(0)} s, waited ${(r.wait / 1000).toFixed(0)} s, ${queue.length} left`);
    j.s.end(JSON.stringify(r)); pump();
  });
  pump();
}
http.createServer((q, s) => {
  if (q.url === '/ping') return s.end(`${queue.length} waiting, ${running} running`);
  let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { queue.push({ ...JSON.parse(b), s, t: Date.now() }); pump(); });
}).listen(7707, '127.0.0.1', () => console.log('screenshot service ready, two lanes')).setTimeout(0);
