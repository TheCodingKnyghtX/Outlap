// tools/shoot tools/sc/fx_follow.mjs c=midday:clear:burn:chase,... the camera drives along with the car, as in the game. c=tod:weather:kind:view, level=0..3
const V = { chase: [[0, 2.1, -6.2], [0, 1, 3], 58], tv: [[-14, 3.2, 10], [0, 0.7, -8], 34], into: [[0.36, 1.12, 0.05], [0.36, 1.0, 10], 60], side: [[-7.5, 1.3, -2], [0, 0.8, -5], 48], rear: [[0.36, 1.15, -0.1], [0, 0.95, -10], 60] };
const K = { drift: { at: 700, v: 20, slip: 0.9, spin: 6, yaw: 0.4, only: [2, 3] }, burn: { at: 700, v: 0.6, slip: 1, spin: 16, only: [2, 3] }, spray: { at: 700, v: 46, film: 0.6 }, brake: { at: 700, v: 46, film: 0.6, brake: 1 }, gravel: { at: 700, lat: 9, v: 22, surf: 4, slide: 5 }, grass: { at: 700, lat: 9, v: 26, surf: 3, slide: 4 }, wall: { at: 700, v: 16, hit: 16, ago: 0.4 } };
export default { page: 'studio', size: [900, 500], run: async (p, shot, o) => {
  if (o.level === 0) { await p.goto(p.url().split('?')[0] + '?level=0'); await p.waitForFunction(() => window.studioReady); }
  let last = '', n = 0;
  for (const c of String(o.c).split(',')) {
    const [tod, weather, kind, view] = c.split(':'), g = tod + weather;
    if (g !== last) await p.evaluate(([tod, weather, l, tr]) => { studio.world({ track: tr, tod, weather, level: l }); studio.cars = [studio.putCar({ car: 'gt' }, { level: l })]; }, [tod, weather, o.level ?? 2, o.track || 'kestrel']); last = g;
    await p.evaluate(([s, e, v, k]) => {
      const S = studio; S.driverView?.(S.cars[0], v === 'into' || v === 'rear');
      const fx = S.fx, up = Object.getPrototypeOf(fx).update, C = S.cam, A = S.cam.position.clone(), B = A.clone();
      S.near(...e);
      const before = S.r.info.programs.length; let ld = 0, m = 0;
      fx.update = function (dt, x, z) { const r = S.cars[0].root; r.localToWorld(A.set(...e[0])); r.localToWorld(B.set(...e[1])); C.position.copy(A); C.lookAt(B); up.call(this, dt, x, z, C, v === 'into' || v === 'rear' ? 'cockpit' : v); ld += this.puffs.load; m++; };
      const r = S.stunt(s, 3); fx.update = up; const t = performance.now(); S.near(...e); S.r.getContext().finish(); console.log(k + ': ' + r + ' | mean load ' + (ld / m).toFixed(1) + ' | programs ' + before + ' -> ' + S.r.info.programs.length + ', frame ' + (performance.now() - t).toFixed(0) + ' ms');
      if (globalThis.zzT === undefined) globalThis.zzT = 1;
    }, [K[kind], V[view], view, c]);
    await shot(n++ + 'L' + (o.level ?? 2) + tod + kind + view);
  }
  if (o.mem) console.log(await p.evaluate(() => { const i = studio.r.info, out = []; for (let k = 0; k < 4; k++) { const f = studio.fx; f.dispose(); studio.scene.clear(); studio.garage([{ car: 'gt' }], { level: 2 }); studio.look([8, 2, -3], [0, 1, -4], 46); studio.stunt({ v: 20, slip: 0.9, spin: 6, only: [2, 3] }, 1); studio.look([8, 2, -3], [0, 1, -4], 46); out.push(i.memory.geometries + ' geo ' + i.memory.textures + ' tex ' + i.programs.length + ' prog'); } return out.join(' | '); }));
} };
