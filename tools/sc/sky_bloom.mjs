// A red brake light and a white sign on black. Test the gutter alongside each one, not its bright core.
export default {
  page: 'studio',
  size: [481, 271],
  run: async (p, shot) => {
    const check = async (low) => {
      await p.evaluate((low) => {
        const { THREE, U, r, post } = studio;
        const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-240.5, 240.5, 135.5, -135.5, .1, 10);
        const gl = r.getContext(), px = new Uint8Array(4);
        const panel = (x, color) => {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(32, 12), new THREE.MeshBasicMaterial({color}));
          m.position.set(x, 0, -1);
          scene.add(m);
        };
        panel(-100, new THREE.Color(5, 0, 0));
        panel(100, new THREE.Color(1.25, 1.25, 1.25));
        const draw = (level) => {
          post.set(level);
          post.render(scene, cam);
          const sample = (x) => {
            gl.readPixels(x, 135, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            return [...px].slice(0,3);
          };
          const red = sample(140), halo = sample(159), sign = sample(359);
          console.log('level',level, 'red',red.join(), 'halo',halo.join(), 'sign',sign.join());
          if (red[0]<210 || red[1]>160 || red[2]>160) throw Error('Brake light lost colour');
          if (Math.max(...sign)>2) throw Error('White sign bloomed');
          if (level && (halo[0]<5 || halo[1]>2 || halo[2]>2)) throw Error('Missing red halo');
          if (!level && (post.bloom || halo[0]>2)) throw Error('Bloom still active at Low');
          if (gl.getError()) throw Error('GL error');
        };
        U.uGrade.value.set(.072, 0, 0, .17);
        if (post.hdr === low) throw Error('Wrong rendering path');
        if (low) draw(0);
        else { draw(1); draw(0); draw(2); }
      }, low);
      await shot(low ? 'low' : 'hdr');
    };
    await check(false);
    await p.goto(p.url().split('?')[0]+'?level=0');
    await p.waitForFunction(() => window.studioReady);
    await check(true);
  },
};
