import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
import { buildSync } from 'esbuild';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');
buildSync({ entryPoints: ['tools/preview.js'], bundle: true, outfile: 'out/preview.js', format: 'iife' });
writeFileSync(
  'out/preview.html',
  '<!doctype html><meta charset=utf8><style>body{margin:0;overflow:hidden}</style><script src="preview.js"></script>',
);
const b = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const p = await b.newPage({ viewport: { width: 1100, height: 520 } });
p.on('console', (m) => {
  const x = m.text();
  if (!/GPU stall|useProgram|valid shader/.test(x)) console.log('[page]', x.slice(0, 900));
});
p.on('pageerror', (e) => console.log('[err]', e.stack.slice(0, 900)));
await p.goto('file:///home/claude/outlap/out/preview.html');
const jobs = JSON.parse(process.argv[2]);
let k = 0;
for (const j of jobs) {
  if (j.go) console.log('build', await p.evaluate((o) => window.go(o), j.go));
  else if (j.garage) console.log(await p.evaluate((o) => window.garage(o[0], o[1]), j.garage));
  else {
    const i = await p.evaluate(
      (a) => {
        const x = window[a[0]](...a[1]);
        return x && { c: x.calls, t: x.triangles };
      },
      [j.f, j.a],
    );
    await p.screenshot({ path: `out/s${process.argv[3] || ''}${k++}.png` });
    console.log(j.f, j.a.join(','), JSON.stringify(i));
  }
}
await b.close();
