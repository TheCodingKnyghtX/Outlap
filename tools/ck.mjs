// node tools/ck.mjs car=gt fov=50 w=1290 h=540 look=yaw,pitch(deg) steer=deg hide=1 out=/tmp/ck/x.png livery=petrol eye=x,y,z at=x,y,z
// draws a car's cockpit in Node (see raster.mjs): shapes only, no game light
import './dom_stub.mjs';
import * as THREE from 'three';
import { shot } from './raster.mjs';
const o = { car: 'gt', fov: 50, w: 1290, h: 540, look: '0,-2.5', steer: 0, livery: 'petrol', level: 2, hide: 0, driver: 0, ...Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))) };
const { buildCar } = await import('../src/render/carmesh.js'), { CARS } = await import('../src/sim/cars.js');
let t = performance.now(); const sp = CARS[o.car], m = buildCar(sp, { level: +o.level, livery: o.livery, number: '27' }); console.log(o.car, 'built in', (performance.now() - t).toFixed(0), 'ms');
m.driver.visible = !!+o.driver; m.ext.forEach((e) => (e.visible = !!+o.driver)); m.steer.rotation.z = (+o.steer * Math.PI) / 180; m.hands?.pose((+o.steer * Math.PI) / 180); if (+o.hide) m.steer.visible = false; if (m.hands) m.hands.g.visible = !+o.hide; m.wheels.forEach((w, k) => { w.position.set(((k % 2 ? -1 : 1) * (k < 2 ? sp.trackF : sp.trackR)) / 2, k < 2 ? sp.wheel.rF : sp.wheel.rR, k < 2 ? sp.a : -sp.b); }); m.pose?.({ steer: (+o.steer * Math.PI) / 180 });
m.root.updateMatrixWorld(true); const L = []; let nI = 0, tI = 0;
m.interior.traverse((k) => { if (k.isMesh) { nI++; tI += (k.geometry.index?.count || k.geometry.attributes.position.count) / 3; } });
const vis = (k) => { for (; k; k = k.parent) if (!k.visible) return false; return true; };
m.root.traverse((k) => { if (!k.isMesh || !vis(k)) return; const M = k.material; if (M.transparent) return; if (M.side === THREE.BackSide) { const g = k.geometry.clone(); const I = g.index.array.slice(); for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex([...I]); const N = g.attributes.normal.array; for (let i = 0; i < N.length; i++) N[i] *= -1; L.push({ g, m: k.matrixWorld, c: '#' + M.color.getHexString() }); return; } L.push({ g: M.vertexColors ? k.geometry : (() => { const g = k.geometry.clone(); g.deleteAttribute('color'); g.deleteAttribute('surf'); return g; })(), m: k.matrixWorld, c: M.map ? '#667' : '#' + (M.color?.getHexString() || '888'), two: M.side === THREE.DoubleSide }); });
const E = o.eye ? o.eye.split(',').map(Number) : m.eye, [yaw, pit] = o.look.split(',').map((x) => (+x * Math.PI) / 180), at = o.at ? o.at.split(',').map(Number) : [E[0] + Math.sin(-yaw) * Math.cos(pit), E[1] + Math.sin(pit), E[2] + Math.cos(-yaw) * Math.cos(pit)];
t = performance.now(); const n = shot(o.out || `/tmp/ck/${o.car}.png`, L, { eye: E, at, fov: +o.fov, w: +o.w, h: +o.h, sun: [0.4, 0.8, -0.35] }); console.log('interior', nI, 'meshes', tI | 0, 'tris; drawn', n, 'in', (performance.now() - t).toFixed(0), 'ms');
