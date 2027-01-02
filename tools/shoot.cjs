#!/usr/bin/env node
// tools/shoot tools/sc/name.mjs [cols=2] [width=1800]   build, run the scenario in the shared browser, print what happened
const { execFileSync, spawnSync } = require('child_process'), http = require('http'), path = require('path');
const root = path.resolve(__dirname, '..'), file = path.resolve(process.argv[2]), opts = Object.fromEntries(process.argv.slice(3).map((a) => { const [k, v] = a.split('='); return [k, isNaN(+v) ? v : +v]; }));
const b = spawnSync('node', ['build.mjs'], { cwd: root, encoding: 'utf8' }); if (b.status !== 0) { console.log('BUILD FAILED\n' + (b.stderr || b.stdout || b.error?.message || '').slice(0, 2500)); process.exit(1); }
const body = JSON.stringify({ dir: root, file, opts });
const go = (left) => {
  const q = http.request({ host: '127.0.0.1', port: 7707, method: 'POST', timeout: 0 }, (s) => {
    let d = '';
    s.on('data', (x) => (d += x));
    s.on('end', () => {
      const r = JSON.parse(d), bad = r.log.some((l) => /PAGE ERROR|FAILED|\[error\]/.test(l));
      if (r.log.length) console.log(r.log.join('\n'));
      console.log(`${bad ? 'PROBLEMS' : 'OK'}  ran ${(r.ms / 1000).toFixed(1)} s, queued ${((r.wait || 0) / 1000).toFixed(0)} s`);
      for (const i of r.imgs) console.log(i);
      if (r.sheet) console.log('sheet: ' + r.sheet);
      if (process.env.OUTLAP_BOARD) spawnSync(process.env.OUTLAP_BOARD, ['nudge', path.basename(root)], { stdio: 'inherit' });
      process.exitCode = bad ? 1 : 0;
    });
  });
  // the service restarts now and then: hand the job in again before giving up
  q.on('error', (e) => { if (left) return setTimeout(() => go(left - 1), 4000); console.log('FAILED  screenshot service is not answering (' + e.message + '). Tell sup.'); process.exit(1); });
  q.end(body);
};
go(6);
