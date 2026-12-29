import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync } from 'fs';
const r = buildSync({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2021',
  write: false,
  legalComments: 'none',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
  font = readFileSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2').toString('base64');
const css = buildSync({ entryPoints: ['src/ui/style.css'], minify: true, write: false }).outputFiles[0].text;
let h = readFileSync('src/index.html', 'utf8');
const put = (k, v) => {
  h = h.split(k).join(v);
};
put(
  '/*FONT*/',
  `@font-face{font-family:Archivo;font-style:normal;font-weight:100 900;font-stretch:62% 125%;font-display:block;src:url(data:font/woff2;base64,${font}) format("woff2")}`,
);
put('/*CSS*/', css);
put('/*JS*/', js);
const lic = '<!-- Uses three.js (MIT licence, threejs.org) and the Archivo typeface (SIL Open Font License 1.1). -->\n';
h = h.replace('<html', lic + '<html');
writeFileSync('out/outlap.html', h);
console.log('outlap.html', (h.length / 1024).toFixed(0) + ' KB');
