// The camera of the film. Every frame is the average of many exposures: several
// moments while the shutter is open, and several points of the lens for each.
import * as THREE from 'three';
const Q = new URLSearchParams(location.search), number = (name, other) => Q.has(name) ? Number(Q.get(name)) : other;
const W = number('width', 1920), H = number('height', 1080), FPS = number('fps', 60);
const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, stencil: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.setClearColor(0x000000, 1);
document.body.appendChild(renderer.domElement);
const gl = renderer.getContext(); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');

/* ---------- Targets ---------- */
// The picture as the game shows it, tone mapped and in display values, but not cut off at white.
const sample = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
sample.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedInt248Type); sample.depthTexture.format = THREE.DepthStencilFormat; sample.isXRRenderTarget = true; sample.texture.colorSpace = THREE.SRGBColorSpace;
const plain = { depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
const sum = new THREE.WebGLRenderTarget(W, H, { ...plain, type: THREE.FloatType });
const result = new THREE.WebGLRenderTarget(W, H, { ...plain, type: THREE.UnsignedByteType });
const LEVELS = 7, down = [], up = [];
for (let i = 0, w = W, h = H; i < LEVELS; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); down.push(new THREE.WebGLRenderTarget(w, h, { ...plain, type: THREE.HalfFloatType })); up.push(new THREE.WebGLRenderTarget(w, h, { ...plain, type: THREE.HalfFloatType })); }

/* ---------- Full-screen passes ---------- */
const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const easel = new THREE.Scene(), flat = new THREE.Camera(), quad = new THREE.Mesh(sheet, null); quad.frustumCulled = false; easel.add(quad);
const LIGHT = `
  vec3 toLight(vec3 c) { return mix(c / 12.92, pow((max(c, 0.) + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
  vec3 toScreen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-7), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  float peak(vec3 c) { return max(c.r, max(c.g, c.b)); }
  // White on the screen stands for light of any strength. For the lens it is strong light again.
  vec3 stronger(vec3 c) { float p = peak(c); return c * (1. + 2.2 * pow(smoothstep(.72, 1., p), 2.)); }
  vec3 weaker(vec3 c) { float p = peak(c); if (p < .72) return c; float a = p - .72; return c / p * (.72 + .28 * (1. - exp(-a / .28 * 1.02))); }`;
const pass = (fragment, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms,
  vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vUv; ${LIGHT} ${fragment}`, ...extra });
// Few points of the lens would show as few separate ghosts. Each exposure is blurred
// by as much as neighbouring points lie apart, which closes the gaps.
const adder = pass(`uniform sampler2D uPicture; uniform highp sampler2D uDepth; uniform float uWeight, uGap, uFocus; uniform vec2 uRange, uTexel;
    float away(vec2 at) { float d = texture2D(uDepth, at).r * 2. - 1., z = 2. * uRange.x * uRange.y / (uRange.y + uRange.x - d * (uRange.y - uRange.x)); return abs(1. - uFocus / z); }
    vec3 at(vec2 where) { return stronger(toLight(min(texture2D(uPicture, where).rgb, vec3(3.)))); }
    void main() { vec3 c = at(vUv); float r = min(uGap * away(vUv), 14.);
      if (r > .6) { float total = 1.; for (int i = 0; i < 10; i++) { float k = (float(i) + .5) / 10., a = float(i) * 2.39996; vec2 way = vec2(cos(a), sin(a)) * sqrt(k) * r, there = vUv + way * uTexel;
        float w = smoothstep(length(way) * .5, length(way) + .5, uGap * away(there)); c += at(there) * w; total += w; } c /= total; }
      gl_FragColor = vec4(c * uWeight, uWeight); }`,
  { uPicture: { value: sample.texture }, uDepth: { value: sample.depthTexture }, uWeight: { value: 1 }, uGap: { value: 0 }, uFocus: { value: 1 }, uRange: { value: new THREE.Vector2(.02, 60) }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
const shrink = pass(`uniform sampler2D uPicture; uniform vec2 uTexel; void main() { vec3 c = texture2D(uPicture, vUv).rgb * .25;
    for (int i = 0; i < 4; i++) { vec2 d = vec2(i == 0 || i == 2 ? -1. : 1., i < 2 ? -1. : 1.); c += texture2D(uPicture, vUv + d * uTexel).rgb * .125 + texture2D(uPicture, vUv + d * uTexel * 2.).rgb * .0625; }
    gl_FragColor = vec4(min(c, vec3(12.)), 1.); }`, { uPicture: { value: null }, uTexel: { value: new THREE.Vector2() } });
const grow = pass(`uniform sampler2D uPicture, uCoarse; uniform vec2 uTexel; uniform float uSpread; void main() { vec3 c = vec3(0.);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(uCoarse, vUv + vec2(x, y) * uTexel).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16.;
    gl_FragColor = vec4(mix(texture2D(uPicture, vUv).rgb, c, uSpread), 1.); }`, { uPicture: { value: null }, uCoarse: { value: null }, uTexel: { value: new THREE.Vector2() }, uSpread: { value: .72 } });
const finish = pass(`uniform sampler2D uPicture, uHalo; uniform float uBloom, uVignette, uGrain, uSeed, uFade, uAspect, uLift, uExposure; uniform vec3 uFadeTo, uTint; uniform vec2 uCentre;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031 + uSeed); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec4 s = texture2D(uPicture, vUv); vec3 c = s.rgb / max(s.a, 1e-6), halo = texture2D(uHalo, vUv).rgb;
      c = mix(c, halo, uBloom * .5) + halo * uBloom * .5; c *= uTint * uExposure;
      vec2 q = (vUv - .5) * vec2(uAspect, 1.) / max(uAspect, 1.); c *= 1. - uVignette * smoothstep(.18, .62, length(q));
      c = toScreen(weaker(c)); c = mix(c, uFadeTo, uFade);
      float g = hash(gl_FragCoord.xy) + hash(gl_FragCoord.yx + 71.7) - 1.; c += g * uGrain * (.35 + .65 * (1. - abs(2. * dot(c, vec3(.333)) - 1.)));
      gl_FragColor = vec4(c, 1.); }`,
  { uPicture: { value: sum.texture }, uHalo: { value: up[0].texture }, uBloom: { value: .10 }, uVignette: { value: .22 }, uGrain: { value: .012 }, uSeed: { value: 0 }, uFade: { value: 0 }, uFadeTo: { value: new THREE.Vector3(0, 0, 0) },
    uAspect: { value: W / H }, uLift: { value: 0 }, uExposure: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uCentre: { value: new THREE.Vector2(.5, .5) } });
function paint(material, target) { quad.material = material; const tone = renderer.toneMapping, clear = renderer.autoClear; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.setRenderTarget(target); renderer.render(easel, flat); renderer.toneMapping = tone; renderer.autoClear = clear; }

/* ---------- One frame ---------- */
const camera = new THREE.PerspectiveCamera(30, W / H, .02, 60); camera.layers.enable(2);
const halton = (i, b) => { let f = 1, r = 0; for (i++; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
let points = null;
// Points on the lens and inside the pixel. Neighbours in time lie far apart on the lens.
function pointsFor(count) {
  if (points?.length === count) return points;
  points = Array.from({ length: count }, (_, i) => { const k = (i * 7 + 3) % count, unique = gcd(7, count) === 1 ? k : i, r = Math.sqrt((unique + .5) / count), a = unique * 2.39996323;
    return { x: r * Math.cos(a), y: r * Math.sin(a), px: halton(i, 2) - .5, py: halton(i, 3) - .5 }; });
  return points;
}
const gcd = (a, b) => b ? gcd(b, a % b) : a;
// Stars, dust and sparks are drawn as one soft disc each instead of many ghosts.
const lens = { shear: { value: new THREE.Vector2() }, focus: { value: 1 }, blur: { value: 0 } };
function softPoints(material, limit = 26) {
  Object.assign(material.uniforms, { uShear: lens.shear, uFocusAt: lens.focus, uBlur: lens.blur });
  material.vertexShader = material.vertexShader.replace('void main() {', 'uniform vec2 uShear; uniform float uFocusAt, uBlur; varying float vSpread; void main() {').replace(/}\s*$/, `
    float own = max(gl_PointSize, 1.), soft = min(uBlur * abs(1. - uFocusAt / gl_Position.w), ${limit.toFixed(1)} * ${(H / 1080).toFixed(3)});
    gl_Position.xy += uShear * (1. - gl_Position.w / uFocusAt); gl_PointSize = own + 2. * soft; vSpread = own / gl_PointSize; }`);
  // Light spreads over a larger disc, but never fades away altogether.
  material.fragmentShader = material.fragmentShader.replace('void main() {', 'varying float vSpread; void main() {').replace(/}\s*$/, ' gl_FragColor *= mix(1., pow(vSpread, 1.15), step(vSpread, .98)); }');
  material.needsUpdate = true;
}
const right = new THREE.Vector3(), upward = new THREE.Vector3(), eye = new THREE.Vector3(), target = new THREE.Vector3();
// view: { eye, at, up, fov, focus (a distance or a point), aperture (radius of the lens), shift: [x, y] in half pictures }
function aim(view, point) {
  camera.up.copy(view.up || THREE.Object3D.DEFAULT_UP); camera.fov = view.fov || 30; camera.position.copy(eye.copy(view.eye)); camera.near = view.near || .02; camera.far = view.far || 60; camera.lookAt(target.copy(view.at));
  if (view.roll) camera.rotateZ(view.roll);
  if (view.xray === false) camera.layers.disable(2); else camera.layers.enable(2);
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const e = camera.matrixWorld.elements, P = camera.projectionMatrix.elements;
  right.set(e[0], e[1], e[2]); upward.set(e[4], e[5], e[6]);
  const focus = typeof view.focus === 'number' ? view.focus : view.focus ? Math.max(.05, target.copy(view.focus).sub(eye).dot(right.clone().cross(upward).negate())) : eye.distanceTo(view.at);
  const aperture = view.aperture || 0, dx = point.x * aperture, dy = point.y * aperture;
  camera.position.addScaledVector(right, dx).addScaledVector(upward, dy); camera.updateMatrixWorld();
  if (view.shift) { P[8] -= view.shift[0]; P[9] -= view.shift[1]; }
  lens.shear.value.set(P[0] * dx, P[5] * dy); lens.focus.value = focus; lens.blur.value = P[5] * aperture / focus * H / 2;
  adder.uniforms.uGap.value = lens.blur.value * 1.25 / Math.sqrt(points.length); adder.uniforms.uFocus.value = focus; adder.uniforms.uRange.value.set(camera.near, camera.far);
  P[8] += -P[0] * dx / focus + point.px * 2 / W; P[9] += -P[5] * dy / focus + point.py * 2 / H;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
function halo() {
  let from = sum;
  for (let i = 0; i < LEVELS; i++) { shrink.uniforms.uPicture.value = from.texture; shrink.uniforms.uTexel.value.set(1 / from.width, 1 / from.height); paint(shrink, down[i]); from = down[i]; }
  let coarse = down[LEVELS - 1];
  for (let i = LEVELS - 2; i >= 0; i--) { grow.uniforms.uPicture.value = down[i].texture; grow.uniforms.uCoarse.value = coarse.texture; grow.uniforms.uTexel.value.set(1 / coarse.width, 1 / coarse.height); paint(grow, up[i]); coarse = up[i]; }
}
// shot.draw(view, target) may replace the plain drawing of one scene.
function expose(shot, n, { moments, lens, shutter = .85 }) {
  const all = pointsFor(moments * lens), look = shot.look || {};
  renderer.setRenderTarget(sum); renderer.setClearColor(0, 0); renderer.clear(true, false, false); renderer.setClearColor(0, 1);
  adder.uniforms.uWeight.value = 1 / all.length;
  for (let m = 0; m < moments; m++) {
    const t = (n + shutter * (m + .5) / moments) / FPS;
    shot.advance(t);
    const view = shot.camera(t);
    if (m === 0) renderer.shadowMap.needsUpdate = true;
    for (let l = 0; l < lens; l++) {
      aim(view, all[m * lens + l]);
      renderer.setRenderTarget(sample);
      if (shot.draw) shot.draw(camera, t, view); else { renderer.clear(); renderer.render(shot.scene, camera); }
      paint(adder, sum);
    }
  }
  halo();
  const u = finish.uniforms, look_ = typeof look === 'function' ? look(n / FPS) : look;
  u.uBloom.value = look_.bloom ?? .12; u.uVignette.value = look_.vignette ?? .22; u.uGrain.value = look_.grain ?? .014; u.uSeed.value = (n * .61803) % 1; u.uFade.value = look_.fade ?? 0; u.uExposure.value = look_.exposure ?? 1;
  u.uTint.value.set(...(look_.tint || [1, 1, 1])); u.uFadeTo.value.set(...(look_.fadeTo || [.051, .071, .188]));
  paint(finish, result);
}
const pixels = new Uint8Array(W * H * 4);
const read = () => { renderer.readRenderTargetPixels(result, 0, 0, W, H, pixels); renderer.setRenderTarget(null); return pixels; };
const post = (where, body) => fetch(where, { method: 'POST', body });

/* ---------- Work ---------- */
window.FILM = { softPoints, lens, THREE, renderer, W, H, FPS, camera, expose, read, post, Q, number };
const name = Q.get('shot');
window.FILM_READY = true;
if (!Q.has('idle')) (async () => {
  try {
    await post('/ready', ''); const shots = await import('/film/shots/index.js'), shot = await shots.open(name);
    const moments = number('moments', 8), lens = number('lens', 4), total = Math.round(shot.seconds * FPS);
    renderer.compile(shot.scene || new THREE.Scene(), camera);
    if (Q.has('stills')) {
      for (const [i, s] of Q.get('stills').split(',').entries()) {
        const n = Math.round(Number(s) * FPS);
        for (let k = shot.at ?? 0; k < n; k++) shot.advance(k / FPS); shot.at = n; expose(shot, n, { moments, lens, shutter: shot.shutter });
        await post(`/still?name=${Q.get('sheet') || name}-${String(i).padStart(2, '0')}.${Q.get('as') || 'jpg'}&size=${W}x${H}`, read().slice());
      }
    } else {
      const from = Math.round(number('from', 0) * FPS), to = Math.min(total, Math.round(number('to', 1e6) * FPS));
      for (let n = 0; n < from; n++) shot.advance(n / FPS);
      let sent = null;
      for (let n = from; n < to; n++) { expose(shot, n, { moments, lens, shutter: shot.shutter }); const body = read().slice(); await sent; sent = post('/frame', body); }
      await sent;
    }
    await post('/done', '');
  } catch (error) { await post('/failed', String(error.stack || error)); }
})();
