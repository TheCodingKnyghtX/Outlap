// just enough of a page for the car builders to run in Node
const ctx = () => new Proxy({ canvas: null }, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? (a, b, w, h) => ({ data: new Uint8ClampedArray((w || a) * (h || b) * 4), width: w || a, height: h || b }) : /^create/.test(k) ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ||= { createElement: () => { const c = { width: 1, height: 1, style: {}, addEventListener() {} }; c.getContext = () => (c._g ||= ctx()); return c; }, createElementNS: () => ({ style: {} }) };
globalThis.Path2D ||= class { constructor() { return new Proxy({}, { get: () => () => {} }); } };
