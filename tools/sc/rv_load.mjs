// loading time by stage, with readable names
import { pathToFileURL } from 'url';
export default { size: [500, 300], cfg: { quality: 2 }, timeout: 165, run: async (p) => {
  const L = (x) => p.evaluate((q) => console.log(q), x);
  const cdp = await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  const url = p.url().replace('outlap.html', 'dev.html');
  const top = (pr) => { const id = {}, par = {}; pr.nodes.forEach((n) => { id[n.id] = n; (n.children || []).forEach((c) => (par[c] = n.id)); }); const inc = {}, self = {}; let tot = 0; pr.samples.forEach((s, i) => { const d = pr.timeDeltas[i] / 1000; tot += d; const seen = new Set(); let q = s, first = true; while (q) { const f = id[q].callFrame, k = f.functionName || '(anon)'; if (first) { self[k] = (self[k] || 0) + d; first = false; } if (!seen.has(k)) { seen.add(k); inc[k] = (inc[k] || 0) + d; } q = par[q]; } }); return { tot, inc, self }; };
  for (const [name, cfg] of [['kestrel', { track: 'kestrel', quality: 2 }], ['marrow', { track: 'marrow', quality: 2 }]]) {
    await p.evaluate((c) => localStorage.setItem('outlap.cfg', JSON.stringify({ adapt: false, volume: 0.1, ...c })), cfg);
    await cdp.send('Profiler.start'); await p.goto(url); await p.waitForFunction(() => window.app?.game?.scene && document.getElementById('load').hidden, null, { timeout: 60000 }); await p.waitForTimeout(400);
    const { profile } = await cdp.send('Profiler.stop'), t = top(profile);
    await L(`${name}: page to menu ${(await p.evaluate(() => performance.now())).toFixed(0)} ms`);
    const want = ['buildTrack', 'solveLine', 'buildWorld', 'buildGround', 'mk', 'T', 'near', 'clear', 'blocks', 'keepOut', 'buildTrees', 'buildTown', 'paintTree', 'extrude', 'buildStands', 'buildPitsAndGantry', 'makeNoise', 'buildCar', 'liveryTex', 'load', 'merge', 'compileAsync', 'getProgramInfoLog', 'linkProgram', 'getProgramParameter', 'texImage2D', 'texSubImage2D', 'fromScene', 'Menu', 'open', '(garbage collector)', '(idle)', '(program)'];
    await L(name + ' inclusive ms: ' + want.filter((k) => t.inc[k] > 4).map((k) => `${k} ${t.inc[k].toFixed(0)}`).join(', ')); await L(name + ' self ms: ' + Object.entries(t.self).sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '));
  }
} };
