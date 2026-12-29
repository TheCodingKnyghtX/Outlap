// builds the scenery in node with a dummy canvas, to time it and count what it makes
const ctx = () => new Proxy({ measureText: () => ({ width: 100 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createPattern: () => ({}) }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document = { createElement: () => ({ getContext: ctx, width: 0, height: 0, style: {} }), createElementNS: () => ({ getContext: ctx, style: {} }) };
const { buildTrack } = await import('../../src/sim/track.js'), { TRACKS } = await import('../../src/sim/trackdata.js'), { buildWorld } = await import('../../src/render/world.js'), THREE = await import('three');
const Q = [{ level: 0, step: 3, terrain: 18, trees: 520 }, { level: 1, step: 2, terrain: 12, trees: 1200 }, { level: 2, step: 2, terrain: 9, trees: 2200 }, { level: 3, step: 1, terrain: 8, trees: 3200 }];
const id = process.argv[2] || 'kestrel', lv = +(process.argv[3] ?? 2), t = buildTrack(TRACKS[id]);
const t0 = performance.now(), s = new THREE.Scene(), w = buildWorld(t, s, { ...Q[lv], night: false, msaa: true }, null), ms = performance.now() - t0;
let n = 0, tri = 0, paint = 0; w.root.traverse((o) => { if (o.isMesh) { n++; tri += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); if (o.geometry.type === 'PlaneGeometry' && o.material.polygonOffset) paint++; } });
console.log(id, 'level', lv, 'buildWorld', ms.toFixed(0), 'ms,', n, 'meshes,', (tri / 1000).toFixed(0) + 'k triangles,', paint, 'separate painted marks');
