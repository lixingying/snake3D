// The sixth cover of the film: the start page of the game with no other words than the title, and everything on it larger. Three worlds stand above the title and
// three below it, and on each of them lies its snake, just where it is in the picture of the start page in the README.
import { THREE, renderer, W, H, V, rad, openWorld, createRunner, trackFrom } from '../kit.js';
import { screen, sheet, page, printed } from './cover-parts.js';

/* ---------- Layout ---------- */
// The cover comes in two shapes, 16:9 and 4:3; the size it is rendered in decides which. SHAPE: the middles of the columns and rows of worlds, how many times larger
// the worlds are than in SIZES, and the line under the title with the size of its type. Places are measured in a picture that is 1920 wide.
const HIGH = 1920 * H / W, SHAPE = HIGH < 1200
  ? { columns: [420, 960, 1500], rows: [242, 838], scale: .98, title: { y: 580, size: 120 } }
  : { columns: [366, 960, 1554], rows: [330, 1118], scale: 1.176, title: { y: 768, size: 144 } };
// SIZES: the box every world has to fit in, without its plants. The worlds stand in the order of the start page.
const SIZES = { sphere: [340, 340], torus: [372, 372], genus2: [398, 300], mobius: [396, 330], projective: [350, 330], klein: [350, 404] };
const PLACES = Object.fromEntries(Object.entries(SIZES).map(([type, size], i) => [type, [SHAPE.columns[i % 3], SHAPE.rows[i / 3 | 0], ...size.map(s => s * SHAPE.scale)]]));

/* ---------- The sky and the title ---------- */
// The night blue and the violet of the start page, straight from the top to the bottom. Nothing in the sky glows.
const TOP = '#0a1034', MIDDLE = '#1d2a66', BOTTOM = '#54439a', EDGE = [.10, .03, 0], WORDS = 'Snake on Surfaces';
const glsl = c => `vec3(${c.map(x => x.toFixed(4)).join(', ')})`, hex = c => glsl([1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255));
// A few small stars, none of them behind a world or the title, and the title in the type of the film.
async function print() {
  const c = page(), { y: line, size } = SHAPE.title, font = size => { c.font = `700 ${size}px "Iowan Old Style"`; }; c.scale(1080 / HIGH, 1080 / HIGH); font(100); c.fillText('S', -999, -999); await new Promise(done => setTimeout(done, 120));
  font(size); const taken = [...Object.values(PLACES).map(([x, y, w, h]) => [x, y, w / 2 + 40, h / 2 + 40]), [960, line - size * .32, c.measureText(WORDS).width / 2 + 28, size * .56]], placed = [];
  let seed = 71; const random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let i = 0; i < 9000 && placed.length < HIGH / 27; i++) {
    const x = random() * 1920, y = random() * HIGH, r = .7 + 1.3 * random() ** 3;
    if (taken.some(([a, b, w, h]) => Math.abs(x - a) < w && Math.abs(y - b) < h) || placed.some(([a, b]) => Math.hypot(x - a, y - b) < 90)) continue;
    placed.push([x, y]); c.globalAlpha = .4 + .55 * random(); c.fillStyle = random() < .5 ? '#fff0d2' : '#d9e2ff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.globalAlpha = 1; c.textAlign = 'center'; c.fillStyle = 'rgb(255, 240, 207)'; c.fillText(WORDS, 960, line);
  return printed(c);
}
async function sky() {
  return sheet(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uPrint: { value: await print() } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uPrint; void main() {
      float down = 1. - vUv.y; vec3 c = mix(${hex(TOP)}, ${hex(MIDDLE)}, smoothstep(0., 1., down / .62)); c = mix(c, ${hex(BOTTOM)}, pow(smoothstep(.30, 1.08, down), 1.25)); c += ${glsl(EDGE)} * pow(down, 8.);
      vec4 ink = texture2D(uPrint, vUv); gl_FragColor = vec4(mix(c, ink.rgb, ink.a), 1.); }` }));
}

/* ---------- The worlds ---------- */
// On the start page all snakes set off together, and the camera of each world swings a little to and fro, see world-gallery.js. The picture in the README shows one
// moment of it. COME: how far every snake has come by then. swing: how far the camera of a world is turned at that moment.
const COME = 14.96, swing = type => .30 * Math.sin(11.6 * .22 + type.length * 1.7), LOOK = V(2.94, 2.352, 4.62).normalize(), UP = V(0, 1, 0), FOV = 50;
// REACH: how much of its own picture a world fills there; it decides how near the camera is. THICK: how much thicker the snakes are than on the start page.
const REACH = { sphere: .68, torus: .74, genus2: .79, mobius: .83, projective: .80, klein: .81 }, THICK = 1.2;
// Nothing stands in the holes of the two rings, so that they stay open when the cover is small. One fir that reached far out to the left is gone too.
const BARE = { torus: p => Math.hypot(p.x, p.y) < .92, genus2: p => Math.hypot(Math.abs(p.x) - .58, p.y) < .545 || p.x < -1.40 };
// The distance and the shift that put a whole world in the middle of its own picture.
function framing(points, reach) {
  const eye = new THREE.PerspectiveCamera(); eye.position.copy(LOOK); eye.lookAt(0, 0, 0); const to = eye.quaternion.clone().invert(), list = points.map(p => p.clone().applyQuaternion(to)), tan = Math.tan(rad(FOV / 2));
  let distance = 4, x = 0, y = 0;
  for (let round = 0; round < 10; round++) {
    let far = 0, left = 9, right = -9, low = 9, high = -9;
    for (const p of list) { const half = (distance - p.z) * tan, a = (p.x - x) / half, b = (p.y - y) / half; far = Math.max(far, Math.hypot(a, b)); left = Math.min(left, a); right = Math.max(right, a); low = Math.min(low, b); high = Math.max(high, b); }
    x += (left + right) / 2 * distance * tan; y += (low + high) / 2 * distance * tan; distance *= far / reach;
  }
  return { distance, centre: V(x, y, 0).applyQuaternion(eye.quaternion) };
}
// Lays what a camera sees of these points into a box of the cover: how much smaller its picture is there, and where its middle comes to lie.
function fit(camera, points, [x, y, w, h]) {
  camera.updateMatrixWorld(); camera.updateProjectionMatrix(); const p = V(0, 0, 0), low = [9, 9], high = [-9, -9];
  for (const q of points) { p.copy(q).project(camera); [p.x, p.y].forEach((v, k) => { low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); }); }
  const side = 2 * Math.min(w / (high[0] - low[0]), h / (high[1] - low[1])), across = side / 1920, upward = side / HIGH;
  return { across, upward, x: x / 960 - 1 - (low[0] + high[0]) / 2 * across, y: 1 - y / HIGH * 2 - (low[1] + high[1]) / 2 * upward };
}
function stand(type) {
  const world = openWorld(type, { scene: new THREE.Scene(), density: .8, backdrop: false, shadowSize: 2048 }), { scene, parent, stage, ground, scenery } = world; stage.dust.visible = parent.getObjectByName('sparks').visible = false;
  parent.traverse(o => { if (o.material?.name === 'beam') o.visible = false; });   // this small, the beam of the lighthouse would only look like a smear
  for (const item of scenery.placed) if (BARE[type]?.(item.position)) { item.scale = 0; item.speed = .0012; }
  // The snake follows the same way as on the start page. The plants under it need a while to give way.
  const way = createSnakeTrack({ THREE, mapType: type, towards: LOOK.clone().applyQuaternion(parent.quaternion.clone().invert()) }), track = trackFrom(t => way.frame(t * way.length), { count: 900 });
  const runner = createRunner(world, track, { radius: .052 * THICK, segmentLength: .15 * THICK, ground: !WORLDS[type].glass }), long = Math.min(1.7, track.length * .62), tail = COME / way.length % 1 * track.length; runner.place(tail, tail + long);
  for (let i = 0; i < 90; i++) { const t = 5 + i / 60, near = []; runner.draw(t); runner.near(near); stage.update(t, 1 / 60); ground.update(t); scenery.update({ time: t, dt: 1 / 60, near }); }
  const P = ground.geometry.getAttribute('position'), points = Array.from({ length: P.count }, (_, i) => V(0, 0, 0).fromBufferAttribute(P, i).applyQuaternion(parent.quaternion)), { distance, centre } = framing(points, REACH[type]);
  const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 40); camera.position.copy(LOOK).applyAxisAngle(UP, swing(type)).multiplyScalar(distance).add(centre); camera.lookAt(centre);
  return { scene, camera, place: fit(camera, points, PLACES[type]) };
}

/* ---------- The picture ---------- */
export default async function cover() {
  const shows = Object.keys(PLACES).map(stand), back = new THREE.Scene(), sub = new THREE.PerspectiveCamera(); back.add(await sky()); sub.matrixAutoUpdate = sub.matrixWorldAutoUpdate = false;
  // No glow at all. The grain cannot be seen; it keeps the plain sky from showing bands.
  return { seconds: 1, scene: back, advance() {}, look: { bloom: 0, vignette: .04, grain: .024 }, camera: () => ({ eye: V(0, 0, 5), at: V(0, 0, 0), fov: 30, xray: false }),
    draw(camera) {
      const fresh = renderer.shadowMap.needsUpdate, shift = camera.projectionMatrix.elements; renderer.autoClear = false; renderer.shadowMap.needsUpdate = false; renderer.clear(); renderer.render(back, screen); renderer.clearDepth();
      // Every world has its own scene, its own light and its own camera. For each exposure the film shifts its camera by less than a pixel, and the others go with it.
      for (const { scene, camera: own, place } of shows) {
        const P = sub.projectionMatrix.copy(own.projectionMatrix).elements; P[0] *= place.across; P[5] *= place.upward; P[8] = shift[8] - place.x; P[9] = shift[9] - place.y; sub.projectionMatrixInverse.copy(sub.projectionMatrix).invert();
        sub.matrixWorld.copy(own.matrixWorld); sub.matrixWorldInverse.copy(sub.matrixWorld).invert(); sub.layers.mask = camera.layers.mask; sub.near = own.near; sub.far = own.far; renderer.shadowMap.needsUpdate = fresh; renderer.render(scene, sub);
      }
      renderer.autoClear = true;
    } };
}
