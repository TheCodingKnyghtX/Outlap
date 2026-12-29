import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');
writeFileSync(
  'out/frame.html',
  '<!doctype html><style>body,iframe{margin:0;border:0;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts" src="Outlap.html"></iframe>',
);
const b = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const p = await b.newPage({ viewport: { width: 900, height: 500 } });
let n = 0;
p.on('pageerror', (e) => {
  n++;
  console.log('[err]', e.message);
});
p.on('console', (m) => {
  if (m.type() === 'error') console.log('[console]', m.text().slice(0, 200));
});
await p.goto('file:///home/claude/outlap/out/frame.html');
await p.waitForTimeout(9000);
const f = p.frames()[1];
await f.click('.go', { timeout: 60000 });
await p.waitForTimeout(9000);
console.log(
  await f.evaluate(() => JSON.stringify([app.game.state, app.game.q.level, app.game.car.speed.toFixed(1), app.input.mode])),
  'page errors',
  n,
);
await p.keyboard.down('KeyW');
await p.waitForTimeout(2500);
console.log(await f.evaluate(() => app.game.car.speed.toFixed(1)));
await b.close();
