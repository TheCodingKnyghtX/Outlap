// what each driver sees, with the game's own eye point: 21:9 first. opts: only=gt mode=night|evening|...
export default {
  page: 'studio',
  size: [1290, 540],
  run: async (p, shot) => {
    const o = { cars: ['gt', 'club', 'formula'], tods: ['midday'], fov: 50, ...(globalThis.__ck || {}) };
    for (const tod of o.tods)
      for (const car of o.cars) {
        console.log(
          await p.evaluate(
            ({ car, tod, fov }) => {
              const S = studio;
              S.garage([{ car, livery: 'petrol' }], { tod, level: 2 });
              const m = S.cars[0];
              S.driverView(m);
              const e = m.eye;
              let n = 0,
                t = 0;
              m.interior.traverse((k) => k.isMesh && (n++, (t += (k.geometry.index?.count || k.geometry.attributes.position.count) / 3)));
              const r = S.look(e, [e[0], e[1] - 0.13, e[2] + 3], fov);
              return `${car} ${tod} calls ${r.calls} tris ${r.tris}, interior ${n} meshes ${t} tris`;
            },
            { car, tod, fov: o.fov },
          ),
        );
        await shot(`${car}_${tod}`);
      }
    await p.evaluate(() => {
      const S = studio;
      S.garage([{ car: 'formula', livery: 'petrol' }], { tod: 'midday', level: 2 });
      S.look([1.5, 1.5, 2.6], [0, 0.6, 0], 28);
    });
    await shot('driver_outside');
  },
};
