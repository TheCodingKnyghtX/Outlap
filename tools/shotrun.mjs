// Runs one scenario in a lane's browser. Loaded fresh for every job, so edits here need no restart.
import { mkdirSync, rmSync, readdirSync } from 'fs';
import { execFileSync } from 'child_process';
import { pathToFileURL } from 'url';
export async function run({ dir, file, opts }, L, browser) {
  const log = [], t0 = Date.now(), out = `${dir}/out/shots`; mkdirSync(out, { recursive: true });
  const base = file.split('/').pop().replace(/\.mjs$/, ''); for (const f of readdirSync(out)) if (f.startsWith(base + '__')) rmSync(`${out}/${f}`);
  const sc = (await import(pathToFileURL(file).href + '?v=' + Date.now())).default, imgs = []; let ctx;
  try {
    const b = await browser(L), [width, height] = sc.size || [1100, 620]; ctx = await b.newContext({ viewport: { width, height }, ...(sc.context || {}) }); const p = await ctx.newPage(); let errs = 0, boot = true, die; const dead = new Promise((_, j) => (die = j)); dead.catch(() => {});
    p.on('console', (m) => { const x = m.text(); if (!/GPU stall|swiftshader|Automatic fallback/i.test(x) && log.length < 80) log.push(`[${m.type()}] ${x.slice(0, 500)}`); }); p.on('pageerror', (e) => { if (errs++ < 4) log.push('[PAGE ERROR] ' + e.stack.slice(0, 700)); if (boot) die(new Error('the page broke while loading')); });
    const game = sc.page !== 'studio'; if (game) await p.addInitScript((c) => { try { if (!localStorage.getItem('outlap.cfg')) localStorage.setItem('outlap.cfg', JSON.stringify(c)); } catch (e) {} }, { quality: 1, adapt: false, volume: 0.3, ...(sc.cfg || {}) });
    await p.goto(`file://${dir}/out/${game ? 'outlap' : 'studio'}.html`, { timeout: 150000, waitUntil: 'commit' }); await Promise.race([dead, p.waitForFunction(game ? () => window.app?.game?.scene && document.getElementById('load').hidden : () => window.studioReady, null, { timeout: 150000 })]); boot = false;
    const shot = async (n) => { const f = `${out}/${base}__${n ?? imgs.length}.png`; await p.screenshot({ path: f }); imgs.push(f); return f; };
    const lim = (Math.min(sc.timeout || 150, 240)) * 1000; await Promise.race([sc.run(p, shot, opts), new Promise((_, j) => setTimeout(() => j(new Error(`scenario ran past ${lim / 1000} s`)), lim))]);
  } catch (e) { log.push('[FAILED] ' + String(e.message).slice(0, 700)); }
  await ctx?.close().catch(() => {}); let sheet = null; if (imgs.length > 1) { sheet = `${out}/${base}__sheet.png`; const cols = opts.cols || Math.min(3, Math.ceil(Math.sqrt(imgs.length))); try { execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nims=[Image.open(x).convert('RGB') for x in sys.argv[4:]]\nc=int(sys.argv[2]);W=max(i.width for i in ims);H=max(i.height for i in ims);r=(len(ims)+c-1)//c\no=Image.new('RGB',(W*c,H*r))\nfor k,m in enumerate(ims): o.paste(m,((k%c)*W,(k//c)*H))\ns=min(1,float(sys.argv[3])/o.width);o.resize((int(o.width*s),int(o.height*s)),Image.LANCZOS).save(sys.argv[1])`, sheet, String(cols), String(opts.width || 1800), ...imgs]); } catch (e) { sheet = null; } }

// One careless scenario must not take the service down for everyone.
process.on('unhandledRejection', (e) => console.log('stray', e && e.message));
process.on('uncaughtException', (e) => console.log('stray', e && e.message));
  return { log, imgs, sheet, ms: Date.now() - t0 };
}
