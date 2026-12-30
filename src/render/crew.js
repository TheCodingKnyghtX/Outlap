// Pit crew and the equipment around your box.
import { THREE, clamp, mix, merge, tint, box, cyl } from './shared.js';

// crew who wait at the box and work on the car
export class PitCrew {
  constructor(world, track, livery) {
    const t = track,
      p = t.pit,
      g = (this.g = new THREE.Group()),
      B = p.side * p.boxD;
    const pos = world.wpos(p.boxS, B, 0);
    g.position.copy(pos);
    g.rotation.y = world.yawAt(p.boxS);
    this.men = [];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.sd = p.side;
    const man = (suit, hat) => {
      const G = new THREE.Group(),
        parts = [
          box(0.34, 0.52, 0.22, 0, 1.12, 0, suit),
          box(0.14, 0.82, 0.17, 0.09, 0.42, 0, suit),
          box(0.14, 0.82, 0.17, -0.09, 0.42, 0, suit),
          tint(new THREE.SphereGeometry(0.135, 12, 9).translate(0, 1.56, 0), hat),
          box(0.2, 0.06, 0.05, 0, 1.55, 0.12, '#101316'),
        ];
      const b = new THREE.Mesh(merge(parts), mat);
      b.castShadow = true;
      G.add(b);
      const ar = new THREE.Mesh(merge([box(0.09, 0.09, 0.5, 0.2, 1.28, 0.22, suit), box(0.09, 0.09, 0.5, -0.2, 1.28, 0.22, suit)]), mat);
      G.add(ar);
      G.userData = { b, ar };
      g.add(G);
      return G;
    };
    const S = -p.side; // open side of the lane
    for (const [z, x] of [
      [1.42, 1],
      [1.42, -1],
      [-1.28, 1],
      [-1.28, -1],
    ]) {
      const m = man(livery.base, livery.a);
      m.userData.work = [x * 1.45, z];
      m.userData.idle = [p.side * 2.6, z * 1.5 + x * 0.5];
      this.men.push(m);
      const w = new THREE.Mesh(cyl(0.34, 0.34, 0.3, 18, 0, 0, 0, '#17181a'), mat);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.36, 0.42);
      m.add(w);
      m.userData.wheel = w;
    }
    {
      const m = man('#24303a', livery.a);
      m.userData.work = [0, 3.0];
      m.userData.idle = [p.side * 2.4, 3.6];
      m.userData.face = Math.PI;
      m.userData.board = new THREE.Mesh(
        merge([cyl(0.02, 0.02, 1.5, 6, 0, 1.4, 0.45, '#cfd3d5'), box(0.55, 0.42, 0.03, 0, 2.2, 0.45, '#c12a1d')]),
        mat,
      );
      m.add(m.userData.board);
      this.lolly = m;
      this.men.push(m);
    }
    {
      const m = man(livery.base, '#101316');
      m.userData.work = [p.side * 1.35, -1.75];
      m.userData.idle = [p.side * 3.0, -2.6];
      const h = new THREE.Mesh(merge([cyl(0.05, 0.05, 0.9, 8, 0, 0, 0, '#a8231a')]), mat);
      h.rotation.x = Math.PI / 2;
      h.position.set(0, 0.95, 0.5);
      m.add(h);
      this.fuel = m;
      this.men.push(m);
    }
    g.userData.live = true; // people move: sky.js draws their shadows every frame
    world.root.add(g);
    this.k = 0;
    this.update(0, null);
  }
  update(dt, P) {
    const on = P && P.state === 'service',
      near = P && P.inLane && P.state === 'none',
      want = on ? 1 : near ? 0.35 : 0;
    this.k += clamp(want - this.k, -dt * 1.6, dt * 2.4);
    const t = on ? P.t - P.penalty : 0;
    this.men.forEach((m, i) => {
      const u = m.userData,
        k = i === 4 ? (near || on ? 1 : 0) : on ? this.k : 0;
      u.c = u.c === undefined ? 0 : u.c + clamp(k - u.c, -dt * 1.8, dt * 2.6);
      const [ax, az] = u.idle,
        [bx, bz] = u.work;
      m.position.set(mix(ax, bx, u.c), 0, mix(az, bz, u.c));
      m.rotation.y = i === 4 ? Math.PI : Math.atan2((i < 4 ? -Math.sign(bx) : -this.sd) * (0.2 + u.c), 0.35 * (1 - u.c));
      const busy = i < 4 && on && t < P.times.tyres;
      u.b.scale.y = u.ar.scale.y = busy ? 0.62 : 1;
      u.ar.position.y = busy ? Math.sin(performance.now() * 0.03 + i) * 0.03 : 0;
      if (u.wheel) u.wheel.visible = !on || t < P.times.tyres * 0.45 + 0.2 || t > P.times.tyres * 0.7;
    });
    this.fuel.visible = true;
  }
}
