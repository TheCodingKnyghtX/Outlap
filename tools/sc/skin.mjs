// gloves and helmet on their own, close up
export default {
  page: 'studio',
  size: [1000, 560],
  run: async (p, shot) => {
    console.log(
      await p.evaluate(() => {
        const S = studio,
          T = S.THREE,
          K = S.skin;
        S.garage([], { tod: 'midday', level: 2 });
        const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6 });
        m.onBeforeCompile = (s) => {
          s.vertexShader = 'attribute vec4 surf; varying vec4 vS;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=surf;');
          s.fragmentShader = 'varying vec4 vS;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vS.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vS.y;');
        };
        const glove = [['#1d2a33', 0.92], ['#2c3236', 0.7], ['#f2c11d', 0.6], ['#16202a', 0.9], ['#e9e7de', 0.8]];
        const hel = [['#e9e7de', 0.25], ['#123c4e', 0.3], ['#0b0d0f', 0.06, 0.7], ['#c12a1d', 0.35], ['#0c0d0e', 0.8], ['#9aa0a4', 0.35, 0.9]];
        const put = (g, l, x, y, z, ry = 0, s = 1) => {
          const o = new T.Mesh(K.dress(g, l), m);
          o.position.set(x, y, z);
          o.rotation.y = ry;
          o.scale.set(Math.abs(s), Math.abs(s), Math.abs(s));
          o.castShadow = o.receiveShadow = true;
          S.scene.add(o);
          return o;
        };
        const log = [];
        const t = performance.now();
        const rim = K.gloveGeo({ pose: 'rim' });
        log.push('rim ' + (performance.now() - t).toFixed(1) + ' ms ' + rim.index.count / 3);
        const t2 = performance.now(),
          knob = K.gloveGeo({ pose: 'knob', r: 0.024 }),
          open = K.gloveGeo({ pose: 'open' }),
          low = K.gloveGeo({ pose: 'rim', cell: 0.006, seams: false });
        log.push('three ' + (performance.now() - t2).toFixed(1) + ' ms ' + [knob, open, low].map((g) => g.index.count / 3));
        // seen as the driver sees the left hand
        const bar = (x, y) => {
          const b = new T.Mesh(new T.CylinderGeometry(0.0165, 0.0165, 0.3, 24), new T.MeshStandardMaterial({ color: '#33383b', roughness: 0.7 }));
          b.position.set(x, y, 0);
          S.scene.add(b);
        };
        bar(0, 1);
        put(rim, glove, 0, 1, 0);
        bar(-0.2, 1);
        put(rim, glove, -0.2, 1, 0, Math.PI);
        const ball = new T.Mesh(new T.SphereGeometry(0.024, 24, 16), new T.MeshStandardMaterial({ color: '#888', roughness: 0.3, metalness: 1 }));
        ball.position.set(-0.4, 1, 0);
        S.scene.add(ball);
        put(knob, glove, -0.4, 1, 0);
        put(open, glove, 0.2, 0.94, 0);
        bar(0.36, 1);
        put(low, glove, 0.36, 1, 0);
        for (const [i, l] of [2, 1, 0].entries()) {
          const h = K.helmetGeo(l);
          log.push('helmet ' + l + ' ' + h.index.count / 3);
          put(h, hel, 3 + i * 0.4, 1, 0, Math.PI + 0.5);
          put(h, hel, 3 + i * 0.4, 1.36, 0, i === 1 ? 0.6 : Math.PI + Math.PI / 2);
        }
        S.look([-0.1, 1.12, -0.72], [-0.1, 0.98, 0], 34);
        return log.join('; ');
      }),
    );
    await shot('gloves');
    await p.evaluate(() => studio.look([0.05, 1.1, -0.36], [0.0, 0.99, 0], 30));
    await shot('glove_close');
    await p.evaluate(() => studio.look([3.4, 1.2, -1.6], [3.4, 1.17, 0], 34));
    await shot('helmets');
    await p.evaluate(() => studio.look([3.25, 1.08, -0.62], [3.0, 1.0, 0], 34));
    await shot('helmet_close');
  },
};
