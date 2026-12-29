// Soft layer test with a stand-in for smoke: grey sheets cutting through a car and the ground, faded by scene depth.
export default { page: 'studio', size: [900, 500], run: async (p, shot) => {
  const f = (o) => p.evaluate((o) => { const { THREE: T, U } = studio; studio.garage([{ car: 'gt' }], o);
    const sc = new T.Scene(), m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      vertexShader: 'varying float z; varying vec2 v; void main(){ v=uv; vec4 m=modelViewMatrix*vec4(position,1.); z=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying float z; varying vec2 v; uniform sampler2D uDepth; uniform float uDepthOn; uniform vec2 uFxRes; void main(){ float d=uDepthOn>0.?texture2D(uDepth,gl_FragCoord.xy/uFxRes).r:1e5; float a=clamp((d-z)/.35,0.,1.)*smoothstep(1.,.6,length(v*2.-1.))*.75; gl_FragColor=vec4(vec3(.8)*a,a); }' });
    for (const [x, z] of [[1.2, 1], [-1.2, -1.6], [0, -3]]) { const q = new T.Mesh(new T.PlaneGeometry(3.4, 3.4), m); q.position.set(x, 0.8, z); q.rotation.y = 0.6; sc.add(q); }
    studio.fx = { scene: sc, any: true }; studio.look([4.6, 1.5, -5], [0, 0.6, 0], 40); return studio.r.getContext().getError(); }, o);
  await p.evaluate((x) => console.log('gl', x), await f({ tod: 'midday' })); await shot('hdr');
} };
