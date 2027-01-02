#!/usr/bin/env node
// tools/check          lint and build (about a second)
// tools/check full     plus driving, crash and in-game smoke tests, with speed and size numbers
const { spawnSync } = require('child_process'), path = require('path'), fs = require('fs'), root = path.resolve(__dirname, '..'), full = process.argv[2] === 'full'; let bad = 0;
const run = (c, a) => spawnSync(c, a, { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }), say = (n, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${n}${d ? '  ' + d : ''}`); };
const l = run('node_modules/.bin/eslint', ['src', '--quiet']); say('lint', l.status === 0, l.status !== 0 ? '\n' + (l.stdout || l.error?.message || '').slice(0, 1800) : ''); const b = run('node', ['build.mjs']); say('build', b.status === 0, (b.status !== 0 ? (b.stderr || b.error?.message || '').slice(0, 1800) : b.stdout.trim()));
if (full && !bad) { const d = run('node', ['tools/quick.mjs']); console.log((d.stdout || '').trim()); if (d.status !== 0) { bad++; console.log((d.stderr || d.error?.message || '').slice(0, 1500)); } const s = run('node', ['tools/shoot.cjs', 'tools/sc/smoke.mjs']); console.log((s.stdout || '').trim()); if (s.status !== 0 || !/^OK/m.test(s.stdout) || /PROBLEMS|FAILED/.test(s.stdout)) bad++; }
if (process.env.OUTLAP_BOARD) spawnSync(process.env.OUTLAP_BOARD, ['nudge', path.basename(root)], { stdio: 'inherit' }); console.log(bad ? 'CHECK FAILED' : 'CHECK PASSED'); process.exit(bad ? 1 : 0);
