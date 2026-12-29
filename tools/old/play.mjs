import { createRequire } from 'module';
import { readFileSync } from 'fs';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');
const script = (await import('./' + process.argv[2])).default;
const b = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const o = script.page || {};
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, ...o });
const p = await ctx.newPage();
let errs = 0;
p.on('console', (m) => {
  const x = m.text();
  if (!/GPU stall|swiftshader/i.test(x)) console.log('[' + m.type() + ']', x.slice(0, 600));
});
p.on('pageerror', (e) => {
  if (errs++ < 5) console.log('[err]', e.stack.slice(0, 900));
});
await p.addInitScript(
  (c) => {
    try {
      if (!localStorage.getItem('outlap.cfg')) localStorage.setItem('outlap.cfg', JSON.stringify(c));
    } catch (e) {}
  },
  { quality: 1, adapt: false, volume: 0.3, ...(script.cfg || {}) },
);
await p.goto('file:///home/claude/outlap/out/outlap.html');
await p.waitForFunction(() => window.app?.game && document.getElementById('load').hidden, null, { timeout: 60000 });
let k = 0;
const shot = async (n) => {
  const f = `out/p_${n ?? k++}.png`;
  await p.screenshot({ path: f });
  return f;
};
try {
  await script.run(p, shot);
} catch (e) {
  console.log('[err] script', e.message.slice(0, 700));
}
await b.close();
