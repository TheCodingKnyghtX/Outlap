// Sample sightlines from every trackside camera to the centreline. Only test the town meshes.
export default {
  page: 'studio', size: [640, 360], timeout: 220,
  run: async (p, shot, o) => {
    for (const track of ['marrow', 'kestrel']) {
      const result = await p.evaluate(([track, level]) => {
        const S = studio, { THREE } = S;
        S.world({ track, level, tod: track === 'marrow' ? 'night' : 'midday' });
        const { track: t, w } = S, meshes = [], ray = new THREE.Raycaster();
        w.root.updateMatrixWorld(true);
        w.root.traverse(m => { if (m.geometry?.attributes.tile) meshes.push(m); });
        if (!meshes.length || !t.tvSpots.length) throw Error('Missing scene or cameras');
        const blocked = [];
        for (const c of t.tvSpots) {
          const lat = c.sg * (c.sg > 0 ? t.wallL[c.i] : t.wallR[c.i]);
          const y = Math.max(S.groundHeight(t, c.i, 0, lat), t.def.street ? -99 : w.T(c.x, c.z));
          const eye = new THREE.Vector3(c.x, y + (t.def.street ? 5.6 : 4), c.z);
          for (const offset of [-60, -30, 0, 30, 60]) {
            const target = w.wpos(t.mod(c.s + offset), 0, 0.8);
            ray.far = target.distanceTo(eye) - 0.5;
            ray.set(eye, target.sub(eye).normalize());
            if (ray.intersectObjects(meshes, false).length) blocked.push([Math.round(c.s), offset]);
          }
        }
        console.log(track, level, t.tvSpots.length, 'cameras, blocked', JSON.stringify(blocked));
        S.view(track === 'marrow' ? 2285 : 700, 0, 1.6, 60);
        return blocked;
      }, [track, o.level ?? 0]);
      await shot(track);
      if (result.length) throw Error('Obstructed town sightline ' + JSON.stringify(result));
    }
  },
};
