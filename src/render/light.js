// Light values every shader can read. sky.js and post.js keep them up to date.
import { THREE, U } from './shared.js';

Object.assign(U, {
  uExposure: { value: 1.02 },
  // half-size scene depth in metres, only while the soft smoke is drawn
  uDepth: { value: null },
  uDepthOn: { value: 0 },
  uFxRes: { value: new THREE.Vector2(1, 1) },
  // 1 when the frame is blended in linear light (levels 1 to 3), 0 when it goes straight to the canvas
  uHdr: { value: 0 },
});
