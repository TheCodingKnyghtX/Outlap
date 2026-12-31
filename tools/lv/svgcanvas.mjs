// A 2D canvas that writes SVG, for looking at paint in Node without a browser (rsvg-convert turns it into pixels).
// Covers what the designs use. Lettering is Archivo Black, close to the game's font but not the same.
import { readFileSync } from 'fs';
const ADV = JSON.parse(readFileSync(new URL('./adv.json', import.meta.url), 'utf8')), n = (v) => +(+v).toFixed(4);
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
export function svgCanvas(w, h) {
  let out = [], defs = [], id = 0, st = { m: [1, 0, 0, 1, 0, 0], clip: null, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '10px x', textAlign: 'start', letterSpacing: '0px', dash: [], globalAlpha: 1 }, stack = [], d = [];
  // path points are stored in sheet space, as the canvas does
  const pt = (x, y) => { const m = st.m; return `${n(m[0] * x + m[2] * y + m[4])} ${n(m[1] * x + m[3] * y + m[5])}`; };
  const col = (c) => (typeof c === 'string' ? c : `url(#${c.id})`);
  const wrap = (s) => out.push(st.clip ? `<g clip-path="url(#${st.clip})">${s}</g>` : s);
  const inv = (m) => { const D = m[0] * m[3] - m[1] * m[2]; return [m[3] / D, -m[1] / D, -m[2] / D, m[0] / D, (m[2] * m[5] - m[3] * m[4]) / D, (m[1] * m[4] - m[0] * m[5]) / D]; };
  const grad = (kind, a) => { const g = { id: 'g' + id++, stops: [], m: st.m.slice(), addColorStop(o, c) { this.stops.push([o, c]); } }; g.text = () => `<${kind}Gradient id="${g.id}" gradientUnits="userSpaceOnUse" gradientTransform="matrix(${g.m.map(n)})" ${a}>${g.stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</${kind}Gradient>`; defs.push(g); return g; };
  const G = {
    canvas: { width: w, height: h },
    save() { stack.push({ ...st, m: st.m.slice(), dash: st.dash.slice() }); }, restore() { if (stack.length) st = stack.pop(); },
    transform(...a) { st.m = mul(st.m, a); }, setTransform(...a) { st.m = a.length ? a : [1, 0, 0, 1, 0, 0]; },
    translate(x, y) { G.transform(1, 0, 0, 1, x, y); }, scale(x, y) { G.transform(x, 0, 0, y, 0, 0); }, rotate(a) { const c = Math.cos(a), s = Math.sin(a); G.transform(c, s, -s, c, 0, 0); },
    beginPath() { d = []; }, closePath() { d.push('Z'); }, moveTo(x, y) { d.push('M' + pt(x, y)); }, lineTo(x, y) { d.push((d.length ? 'L' : 'M') + pt(x, y)); },
    quadraticCurveTo(a, b, x, y) { d.push(`Q${pt(a, b)} ${pt(x, y)}`); }, bezierCurveTo(a, b, c, e, x, y) { d.push(`C${pt(a, b)} ${pt(c, e)} ${pt(x, y)}`); },
    rect(x, y, a, b) { d.push(`M${pt(x, y)}L${pt(x + a, y)}L${pt(x + a, y + b)}L${pt(x, y + b)}Z`); },
    roundRect(x, y, a, b, r) { r = Math.min(r, a / 2, b / 2); G.moveTo(x + r, y); for (const [cx, cy, s] of [[x + a - r, y + r, -1], [x + a - r, y + b - r, 0], [x + r, y + b - r, 1], [x + r, y + r, 2]]) G.arc(cx, cy, r, (s * Math.PI) / 2, ((s + 1) * Math.PI) / 2); G.closePath(); },
    arc(x, y, r, a, b, ccw) { G.ellipse(x, y, r, r, 0, a, b, ccw); },
    ellipse(x, y, rx, ry, rot, a, b, ccw) { const T = Math.PI * 2; let s = b - a; if (!ccw && s < 0) s = ((s % T) + T) % T; if (ccw && s > 0) s = ((s % T) - T) % T; s = Math.max(-T, Math.min(T, s)); const k = Math.max(8, Math.ceil(Math.abs(s) * 14)), c = Math.cos(rot), q = Math.sin(rot); for (let i = 0; i <= k; i++) { const t = a + (s * i) / k, u = rx * Math.cos(t), v = ry * Math.sin(t); d.push((d.length ? 'L' : 'M') + pt(x + u * c - v * q, y + u * q + v * c)); } },
    clip() { const c = 'c' + id++; defs.push({ text: () => c2 }); const c2 = `<clipPath id="${c}"${st.clip ? ` clip-path="url(#${st.clip})"` : ''}><path d="${d.join('')}"/></clipPath>`; st.clip = c; },
    fill() { wrap(`<path d="${d.join('')}" fill="${col(st.fillStyle)}" opacity="${st.globalAlpha}"/>`); },
    // stroke in user space, so that widths follow the transform
    stroke() { const m = st.m, i = inv(m), back = d.join('').replace(/(-?[\d.e-]+) (-?[\d.e-]+)/g, (_, x, y) => `${(+(i[0] * x + i[2] * y + i[4])).toFixed(5)} ${(+(i[1] * x + i[3] * y + i[5])).toFixed(5)}`); wrap(`<path d="${back}" transform="matrix(${m.map((v) => +v.toFixed(5))})" fill="none" stroke="${col(st.strokeStyle)}" stroke-width="${st.lineWidth}" stroke-linecap="${st.lineCap}" stroke-linejoin="${st.lineJoin}"${st.dash.length ? ` stroke-dasharray="${st.dash}"` : ''}/>`); },
    fillRect(x, y, a, b) { const k = d; d = []; G.rect(x, y, a, b); G.fill(); d = k; }, strokeRect(x, y, a, b) { const k = d; d = []; G.rect(x, y, a, b); G.stroke(); d = k; }, clearRect() {},
    setLineDash(a) { st.dash = a; }, drawImage() {}, getImageData() { return { data: new Uint8ClampedArray(4) }; }, putImageData() {},
    createLinearGradient(a, b, c, e) { return grad('linear', `x1="${n(a)}" y1="${n(b)}" x2="${n(c)}" y2="${n(e)}"`); }, createRadialGradient(a, b, r0, c, e, r) { return grad('radial', `cx="${n(c)}" cy="${n(e)}" r="${n(r)}"`); },
    size: () => +/(\d+(\.\d+)?)px/.exec(st.font)[1],
    measureText(t) { return { width: [...String(t)].reduce((a, c) => a + (ADV[c] || 0.6), 0) * G.size() * 0.93 }; },
    text(t, x, y, paint) { const s = G.size(), W = G.measureText(t).width + parseFloat(st.letterSpacing) * t.length, x0 = x - (st.textAlign === 'center' ? W / 2 : st.textAlign === 'right' ? W : 0); wrap(`<text transform="matrix(${st.m.map(n)}) translate(${x0} ${y})" font-family="Archivo Black" font-size="${s}" textLength="${W}" lengthAdjust="spacingAndGlyphs" ${paint}>${String(t).replace(/&/g, '&amp;')}</text>`); },
    fillText(t, x, y) { G.text(t, x, y, `fill="${col(st.fillStyle)}"`); }, strokeText(t, x, y) { G.text(t, x, y, `fill="none" stroke="${col(st.strokeStyle)}" stroke-width="${st.lineWidth}" stroke-linejoin="round"`); },
    svg: () => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs.map((q) => q.text()).join('')}</defs>${out.join('')}</svg>`,
  };
  for (const k of ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'font', 'textAlign', 'textBaseline', 'letterSpacing', 'globalAlpha', 'globalCompositeOperation', 'imageSmoothingQuality']) Object.defineProperty(G, k, { get: () => st[k], set: (v) => (st[k] = v) });
  return G;
}
