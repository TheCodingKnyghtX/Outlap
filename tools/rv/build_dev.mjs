// unminified copy of the whole game, for profiles with readable names
import { buildSync } from 'esbuild'; import { readFileSync, writeFileSync } from 'fs';
const r = new URL('../../', import.meta.url).pathname; const js = buildSync({ bundle: true, minify: false, format: 'iife', target: 'es2021', write: false, legalComments: 'none', entryPoints: [r + 'src/main.js'] }).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let h = readFileSync(r + 'src/index.html', 'utf8'); h = h.split('/*FONT*/').join('').split('/*CSS*/').join(readFileSync(r + 'src/ui/style.css', 'utf8')).split('/*JS*/').join(js); writeFileSync(r + 'out/dev.html', h); console.log('dev.html', (h.length / 1e6).toFixed(1), 'MB');
