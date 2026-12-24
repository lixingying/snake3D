// The night sky of the title: the sign of the game and six small worlds around it.
import { meadow } from './worlds.js';
import { THREE, renderer, W, H, V, TAU, clamp, mix, ramp, smooth, smoother, easeOut, rad, keys, openWorld, createRunner, trackFrom, clockwork } from '../kit.js';
const { softPoints, number: N } = window.FILM, EYE = V(2.94, 2.352, 4.62).normalize(), FOV = 30;
// Everything is placed by what the camera sees: x to the right, y up, z towards the viewer.
const RIGHT = V(0, 1, 0).cross(EYE).normalize(), UP = EYE.clone().cross(RIGHT).normalize(), seen = (x, y, z = 0) => V(0, 0, 0).addScaledVector(RIGHT, x).addScaledVector(UP, y).addScaledVector(EYE, z);
export const PLACES = { sphere: [-2.85, 1.42, .5], klein: [-3.95, -.05, -.6], mobius: [-3.05, -1.52, .2], torus: [2.85, 1.42, -.2], projective: [3.80, -.05, .1], genus2: [3.05, -1.52, -.5] };
const SIZE = { sphere: .52, torus: .43, genus2: .40, mobius: .43, projective: .47, klein: .46 };

export function constellation({ worlds = Object.keys(PLACES), places = PLACES, size = 1, special = {} } = {}) {
  const back = new THREE.Scene();
  /* ---------- Sky ---------- */
  const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const sky = new THREE.Mesh(flat, new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, toneMapped: false, uniforms: { uTime: { value: 0 }, uAspect: { value: W / H }, uSlide: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `${WORLD_NOISE_GLSL} varying vec2 vUv; uniform float uTime, uAspect; uniform vec2 uSlide; void main() {
      vec2 q = (vUv - .5) * vec2(uAspect, 1.) + uSlide; float a = wFbm(vec3(q * 1.15 + 4., uTime * .012), 5).x, b = wFbm(vec3(q * 2.1 + a * 1.6 + 9., 2. + uTime * .016), 5).x;
      vec3 c = mix(vec3(.098, .125, .290), vec3(.040, .055, .150), smoothstep(0., .85, length((vUv - .5) * vec2(1.25, 1.))));
      c += vec3(.24, .13, .42) * smoothstep(.46, .78, a) * .55 + vec3(.05, .26, .36) * smoothstep(.52, .80, b) * .55 + vec3(.40, .16, .30) * smoothstep(.55, .8, a * b * 2.) * .30;
      gl_FragColor = vec4(c, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; back.add(sky);
  let seed = 4711; const random = () => ((seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
  const COUNT = 900, place = new Float32Array(COUNT * 3), look = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) { const p = seen((random() * 2 - 1) * 26, (random() * 2 - 1) * 15, -14 - random() * 22); place.set([p.x, p.y, p.z], i * 3); look.set([.7 + 2.8 * random() ** 6, random() * TAU, random(), .5 + random() * 1.8], i * 4); }
  const cloud = new THREE.BufferGeometry(); cloud.setAttribute('position', new THREE.BufferAttribute(place, 3)); cloud.setAttribute('look', new THREE.BufferAttribute(look, 4));
  const starTime = { value: 0 }, stars = new THREE.Points(cloud, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { uTime: starTime, uPixel: { value: H / 900 } },
    vertexShader: 'attribute vec4 look; uniform float uTime, uPixel; varying float vShine, vTint, vSize; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); vShine = .66 + .34 * sin(uTime * look.w + look.y); vTint = look.z; vSize = look.x; gl_PointSize = (look.x * 3.4 + 1.2) * uPixel; }',
    fragmentShader: 'varying float vShine, vTint, vSize; void main() { vec2 p = gl_PointCoord - .5; float d = length(p), c = exp(-d * d * 70.) + (exp(-abs(p.x) * 60.) * exp(-p.y * p.y * 26.) + exp(-abs(p.y) * 60.) * exp(-p.x * p.x * 26.)) * smoothstep(1.7, 3., vSize) * .55; gl_FragColor = vec4(mix(vec3(1.), mix(vec3(.62, .82, 1.), vec3(1., .82, .60), step(.5, vTint)), .75) * c * vShine, 1.); }' }));
  stars.frustumCulled = false; softPoints(stars.material, 9); back.add(stars);

  /* ---------- The sign of the game ---------- */
  const emblem = { scene: new THREE.Scene(), parent: new THREE.Group(), matrix: new THREE.Matrix4() };
  { const { scene, parent } = emblem, track = createSnakeTrack({ THREE, mapType: 'ring' });
    scene.add(parent, new THREE.HemisphereLight(0xffffff, 0x9a7fc0, 1.9)); const key = new THREE.DirectionalLight(0xfff0d8, 2.9); key.position.set(-2, 4, 3); const rim = new THREE.DirectionalLight(0xffb58a, 1.6); rim.position.set(3, 1, -3); scene.add(key, rim);
    const snake = createStrollingSnake({ track, length: track.length * .955, speed: .30, radius: .088, segmentLength: track.length / 13 }); snake.state.appetite = .8;
    const actors = createClayActors({ THREE, parent, getState: () => snake.state, frameAt: snake.frameAt, ground: false, slither: 0 });
    Object.assign(emblem, { track, snake, actors });
    // Seen from the main camera as from its own on the home page.
    const eye = V(0, 2.18, 1.38), at = V(0, .05, .03), basis = m => new THREE.Matrix4().makeBasis(...m), z = eye.clone().sub(at).normalize(), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
    emblem.turn = new THREE.Quaternion().setFromRotationMatrix(basis([RIGHT, UP, EYE]).multiply(basis([x, y, z]).transpose())); emblem.middle = at; emblem.far = eye.distanceTo(at); }

  /* ---------- Worlds ---------- */
  const shows = worlds.map((mapType, index) => {
    const scene = new THREE.Scene();
    if (special[mapType]) { const { world, advance } = special[mapType]({ scene, backdrop: false, shadowSize: 3072 }); world.update = advance; return { mapType, world, scene, index, matrix: new THREE.Matrix4(), centre: V(0, 0, 0), still: true }; }
    const world = openWorld(mapType, { scene, density: .85, backdrop: false, shadowSize: 2048 }), towards = EYE.clone().applyQuaternion(world.parent.quaternion.clone().invert());
    const base = createSnakeTrack({ THREE, mapType, towards }), track = trackFrom(t => base.frame(t * base.length), { count: 700 });
    world.snake(track, { length: Math.min(1.7, track.length * .62), speed: .55 });
    return { mapType, world, scene, index, matrix: new THREE.Matrix4(), centre: V(0, 0, 0) };
  });
  // The middle of each world as the camera sees it.
  for (const show of shows) { const box = new THREE.Box3(), p = V(0, 0, 0), P = show.world.ground.geometry.getAttribute('position'), low = [9, 9], high = [-9, -9];
    for (let i = 0; i < P.count; i += 7) { p.fromBufferAttribute(P, i).applyQuaternion(show.world.parent.quaternion); const a = [p.dot(RIGHT), p.dot(UP)]; for (const k of [0, 1]) { low[k] = Math.min(low[k], a[k]); high[k] = Math.max(high[k], a[k]); } }
    show.centre = seen((low[0] + high[0]) / 2, (low[1] + high[1]) / 2); }

  const sub = new THREE.PerspectiveCamera(); sub.matrixAutoUpdate = sub.matrixWorldAutoUpdate = false;
  function drawThrough(camera, scene, matrix) {
    sub.matrixWorld.copy(matrix).invert().multiply(camera.matrixWorld); sub.matrixWorldInverse.copy(sub.matrixWorld).invert(); sub.projectionMatrix.copy(camera.projectionMatrix); sub.projectionMatrixInverse.copy(camera.projectionMatrixInverse); sub.layers.mask = camera.layers.mask;
    sub.near = camera.near; sub.far = camera.far; renderer.render(scene, sub);
  }
  const identity = new THREE.Quaternion(), scale = V(1, 1, 1);
  return { shows, emblem, seen, stars, sky, FOV, scene: back,
    // Where a world hangs at the time t, and how large it is. Without a place it is not drawn.
    arrange(t, grow = () => 1) {
      for (const show of shows) { const [x, y, z] = places[show.mapType], k = SIZE[show.mapType] * size * Math.max(1e-3, grow(show, t)), float = Math.sin(t * .9 + show.index * 1.7) * (show.still ? 0 : .035);
        show.size = k; show.place = seen(x, y + float, z); show.matrix.compose(show.place.clone().addScaledVector(show.centre, -k), identity, scale.setScalar(k)); show.visible = grow(show, t) > .004; }
    },
    placeEmblem(x, y, z, k, roll = 0) { const turn = new THREE.Quaternion().setFromAxisAngle(EYE, roll).multiply(emblem.turn); emblem.matrix.compose(seen(x, y, z).addScaledVector(emblem.middle.clone().applyQuaternion(turn), -k), turn, scale.setScalar(k)); },
    update(t, dt) { starTime.value = sky.material.uniforms.uTime.value = t; for (const show of shows) if (show.visible) show.world.update(t); emblem.snake.stroll(dt); emblem.actors.update(t * 1000); },
    draw(camera) {
      const fresh = renderer.shadowMap.needsUpdate, auto = renderer.autoClear;
      renderer.autoClear = false; renderer.clear(); renderer.shadowMap.needsUpdate = false; renderer.render(back, camera);
      for (const show of shows) if (show.visible) { renderer.shadowMap.needsUpdate = fresh; drawThrough(camera, show.scene, show.matrix); }
      if (emblem.visible !== false) { renderer.shadowMap.needsUpdate = fresh; drawThrough(camera, emblem.scene, emblem.matrix); }
      renderer.autoClear = auto;
    } };
}

/* ---------- The title ---------- */
// The golden ring of the opening becomes the sign. The camera backs away, worlds appear, and it dives into the first one.
export function title() {
  const DIVE = 4, night = constellation({ special: { sphere: options => meadow({ ...options, offset: -DIVE }) } }), { seen, emblem } = night, D = 10, half = Math.tan(rad(FOV / 2));
  // As large as at the end of the opening: the ring fills .715 of the half picture.
  const K = 1.28, HIGH = 1.22, START = K * emblem.far * Math.tan(rad(14)) / half, sphere = night.shows.find(show => show.mapType === 'sphere');
  emblem.snake.stroll(N('head', 2.09) / .30); emblem.snake.state.running = false; emblem.snake.state.lastClosure = { nontrivial: true };
  for (let k = -80; k <= 0; k++) emblem.actors.update(k * 1000 / 60);
  let last = null;
  const advance = clockwork(t => {
    const dt = last === null ? 0 : t - last; last = t;
    if (t > .5) { emblem.snake.state.running = true; emblem.snake.state.lastClosure = null; }
    night.arrange(t); night.placeEmblem(0, HIGH, 0, K); night.update(t, dt * smooth(ramp(t, .5, 1.4)));
  });
  return { seconds: DIVE + .5, scene: night.scene, advance, draw: night.draw, look: t => { const flash = Math.exp(-t / .15); return { bloom: .13 + .4 * flash, exposure: 1 + 1.5 * flash, vignette: .20 }; },
    camera(t) {
      const away = smoother(ramp(t, .06, 1.75)), far = Math.exp(mix(Math.log(START), Math.log(D), away)), y = mix(HIGH, 0, smoother(ramp(t, .06, 1.7)));
      let at = seen(0, y, 0), eye = at.clone().addScaledVector(EYE, far + .25 * ramp(t, 1.5, 3.4)), shift = [0, 0], aperture = .010;
      // The first shot of the meadow begins where this dive ends, and goes on in the same way.
      const dive = smoother(ramp(t, 2.72, DIVE + .06)), goal = sphere.place.clone().addScaledVector(sphere.centre, -sphere.size), d1 = (6.6 - .35 * (t - DIVE)) * sphere.size;
      if (dive > 0) { const d0 = eye.distanceTo(at), d = Math.exp(mix(Math.log(d0), Math.log(d1), dive)), k = (1 - d / d0) / (1 - d1 / d0); at = at.lerp(goal, k); eye = at.clone().addScaledVector(EYE, d); shift = [.17 * k, 0]; aperture = mix(.010, .02 * sphere.size, k); }
      return { eye, at, up: V(0, 1, 0), fov: FOV, aperture, focus: at.clone().addScaledVector(EYE, 1.2 * sphere.size * dive), shift, far: 90 };
    } };
}

/* ---------- The end ---------- */
// The six worlds circle slowly around the sign, far enough out to leave room for the words.
export function finale() {
  const LAST = 11, places = {}, order = ['projective', 'torus', 'sphere', 'klein', 'mobius', 'genus2'], night = constellation({ places }), { seen, emblem } = night, half = Math.tan(rad(FOV / 2)), D = 10;
  const K = 1.36, HIGH = 1.10, START = K * emblem.far * Math.tan(rad(14)) / half * .92;
  emblem.snake.stroll(N('head', 1.2) / .30); emblem.snake.state.running = false; emblem.snake.state.lastClosure = { nontrivial: true };
  for (let k = -80; k <= 0; k++) emblem.actors.update(k * 1000 / 60);
  let last = null;
  const advance = clockwork(t => {
    const dt = last === null ? 0 : t - last; last = t;
    if (t > .9) { emblem.snake.state.running = true; emblem.snake.state.lastClosure = null; }
    order.forEach((mapType, i) => { const a = rad(i * 60 + 6 - 1.1 * t); places[mapType] = [3.95 * Math.cos(a), 1.86 * Math.sin(a) + .02, -1.3 * Math.sin(a)]; });
    night.arrange(t); night.placeEmblem(0, HIGH, 0, K); night.update(t, dt * smooth(ramp(t, .9, 1.8)));
  });
  return { seconds: LAST, scene: night.scene, advance, draw: night.draw, look: t => { const flash = Math.exp(-t / .16); return { bloom: .13 + .4 * flash, exposure: 1 + 1.6 * flash, vignette: .20, fade: smooth(ramp(t, LAST - 1.7, LAST - .15)) }; },
    camera(t) {
      const away = smoother(ramp(t, .10, 2.3)), far = Math.exp(mix(Math.log(START), Math.log(D), away)) + .06 * Math.max(0, t - 1.6), y = mix(HIGH, 0, smoother(ramp(t, .10, 2.25))), at = seen(0, y, 0);
      return { eye: at.clone().addScaledVector(EYE, far), at, up: V(0, 1, 0), fov: FOV, aperture: .010, focus: at.clone(), far: 90 };
    } };
}
