// The second cover of the film. Under northern lights the snake lies round both holes of the
// snow world, in the sign of infinity, and looks up at the title.
import { THREE, renderer, W, H, V, rad, openWorld, orbit } from '../kit.js';
import { layTrack, laySnake, dressHead, weed, screen, sheet, page, printed, write, loadFonts, SERIF, LATIN, U } from './cover-parts.js';
const RING = .58, RADIUS = .066;   // the two rings of the world, and the body of the snake

/* ---------- Way of the snake ---------- */
// The ground of the snow world at x, y, seen from above.
function groundAt(x, y) {
  let low = 0, high = .6; for (let i = 0; i < 40; i++) { const z = (low + high) / 2; if (doubleTorus.value(x, y, z) < 0) low = z; else high = z; }
  return { position: V(x, y, low), normal: doubleTorus.gradient(THREE, x, y, low).normalize() };
}
// side: -1 the left ring, 1 the right one. out: how far outside the crest of the ring.
const ringAt = (side, angle, out = 0) => groundAt(side * RING + (RING + out) * Math.cos(rad(angle)), (RING + out) * Math.sin(rad(angle)));
const arc = (side, from, to) => { const n = Math.ceil(Math.abs(to - from) / 12); return Array.from({ length: n + 1 }, (_, i) => ringAt(side, from + (to - from) * i / n)); };
const NECK = [[.31, .53, .36], [.18, .47, .44], [.09, .39, .57], [.01, .28, .68], [-.12, .19, .73]].map(q => V(...q));

/* ---------- In front of the world and behind it ---------- */
const HAZY = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false };
const painting = (code, extra = {}) => sheet(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, ...extra, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `${WORLD_NOISE_GLSL} varying vec2 vUv; const float ASPECT = ${(W / H).toFixed(6)}; ${code}` }));
// A clear night with northern lights. It is painted only once, because every exposure shows the same sky.
function night() {
  const sky = painting(`
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    // A long curtain that folds back on itself. It is brightest where a fold is seen from the side.
    vec3 curtain(vec2 q, float seed, vec2 left, vec2 right, float wave, float tall) {
      vec3 sum = vec3(0.); const int COUNT = 420; float w = 2.6 * 2.2 / float(COUNT);
      for (int i = 0; i < COUNT; i++) {
        float s = (float(i) + .5) / float(COUNT), ray = wNoise(vec3(s * 46., seed, 1.)).x * .6 + wNoise(vec3(s * 118., seed, 2.)).x * .4, broad = wNoise(vec3(s * 7., seed, 3.)).x;
        vec2 at = mix(left, right, s) + wave * vec2(sin(s * 11.3 + seed) + .45 * sin(s * 26.7 + seed * 2.3), .50 * sin(s * 7.1 + seed * 1.7) + .16 * sin(s * 19.3 + seed));
        float up = q.y - at.y, x = q.x - at.x - up * (at.x - .15) * .22; if (abs(x) > w * 3.) continue;
        float h = tall * (.35 + 1.3 * broad) * (.65 + .7 * ray);
        sum += exp(-x * x / (w * w)) * smoothstep(-.012, .016, up) * exp(-max(0., up) / h) * (.22 + 1.5 * ray * ray) * (.35 + 1.1 * broad)
          * mix(mix(vec3(.16, .98, .52), vec3(.08, .66, .72), smoothstep(.10, 1.1, up / h)), vec3(.44, .20, .86), smoothstep(.8, 2.6, up / h));
      }
      sum *= .21; return sum / (1. + .85 * max(sum.r, max(sum.g, sum.b)));
    }
    float stars(vec2 q, float n, float rare) {
      vec2 cell = floor(q * n), at = .25 + .5 * vec2(hash(cell + 1.7), hash(cell + 3.1)); float d = length(fract(q * n) - at) / n * 1080.;
      return step(rare, hash(cell + n)) * (.35 + .65 * hash(cell + 5.)) * exp(-d * d / (.55 + 3.2 * pow(hash(cell + 7.3), 6.)));
    }
    void main() {
      vec2 q = (vUv - .5) * vec2(ASPECT, 1.), c = (vUv - vec2(.62, .42)) * vec2(ASPECT, 1.);
      float h = vUv.y + (wFbm(vec3(q * vec2(1.3, 2.6) + 3., 1.7), 5).x - .5) * .20;
      vec3 sky = mix(mix(vec3(.014, .092, .190), vec3(.0065, .030, .110), smoothstep(-.10, .46, h)), vec3(.0024, .0052, .028), smoothstep(.34, 1., h));
      sky += vec3(.010, .120, .150) * exp(-dot(c, c) * 4.2);
      // Dark behind the title, bright behind the head of the snake.
      sky += mix(.20, 1., smoothstep(-.60, .06, q.x)) * (curtain(q, 8.8, vec2(-1.05, -.06), vec2(1.10, .20), .085, .17) + curtain(q, 12.9, vec2(-.90, .20), vec2(1.15, .34), .060, .12) * .45);
      sky += (stars(q, 26., .80) + stars(q, 47., .86) * .6) * vec3(.80, .92, 1.) * .8 * smoothstep(-.40, .10, q.y);
      sky += vec3(.030, .125, .175) * smoothstep(.44, .76, wFbm(vec3(q * vec2(1.6, 5.2) + 11., 4.), 5).x) * smoothstep(.36, 0., vUv.y);
      gl_FragColor = vec4(sky * (1. + (hash(gl_FragCoord.xy) - .5) * .05), 1.);
    }`);
  const easel = new THREE.Scene(), canvas = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  easel.add(sky); renderer.setRenderTarget(canvas); renderer.render(easel, screen); renderer.setRenderTarget(null);
  return sheet(new THREE.MeshBasicMaterial({ map: canvas.texture, depthTest: false, depthWrite: false, toneMapped: false }));
}
const INK = '5, 12, 38', GOLD = ['#fffdf6', '#fff4da', '#ffc861'], CREAM = ['#fffdf6', '#fffdf6', '#ffe9b8'];
const TITLE = [
  { text: '蛇蛇教你学', size: 134, x: 84, y: 186, width: 690, font: SERIF, tint: GOLD },
  { text: '拓扑', size: 345, x: 74, y: 506, width: 712, font: SERIF, tint: GOLD },
  { text: 'SNAKE ON SURFACES', size: 41, x: 88, y: 594, width: 600, font: LATIN, tint: CREAM },
];
async function title() {
  await loadFonts(TITLE); const c = page();
  for (const line of TITLE) {
    const { size, y, tint } = line, fill = c.createLinearGradient(0, y - size * .86, 0, y + size * .10); [0, .40, 1].forEach((at, i) => fill.addColorStop(at, tint[i]));
    c.shadowColor = `rgba(${INK}, .75)`; c.shadowOffsetY = size * .03 * U; c.fillStyle = `rgb(${INK})`; for (const blur of [.26, .07]) { c.shadowBlur = size * blur * U; write(c, line); }
    c.shadowColor = 'transparent'; c.fillStyle = fill; write(c, line);
  }
  const map = printed(c); map.colorSpace = THREE.SRGBColorSpace;
  return sheet(new THREE.MeshBasicMaterial({ map, ...HAZY }));
}
const mist = () => painting(`void main() { float n = wFbm(vec3(vUv.x * ASPECT * 1.9 + 3., vUv.y * 4.6, 6.), 5).x;
  gl_FragColor = vec4(mix(vec3(.10, .36, .50), vec3(.34, .66, .78), n), .62 * smoothstep(.30, -.02, vUv.y + (n - .5) * .26) * (.45 + .9 * n)); }`, HAZY);
// A few large, soft snowflakes close to the lens, none of them on the title.
function flakes() {
  let seed = 77; const random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const count = 46, place = new Float32Array(count * 3), look = new Float32Array(count * 2), g = new THREE.BufferGeometry();
  for (let i = 0; i < count; i++) { const near = random() ** 2.6; let x, y; do { x = random() * 2 - 1; y = random() * 2 - 1; } while (x < -.16 && y > -.16); place.set([x, y, 0], i * 3); look.set([7 + 46 * near, (.62 - .46 * near) * (.6 + .4 * random())], i * 2); }
  g.setAttribute('position', new THREE.BufferAttribute(place, 3)); g.setAttribute('look', new THREE.BufferAttribute(look, 2));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ ...HAZY, vertexShader: `attribute vec2 look; varying vec2 vLook; void main() { vLook = look; gl_Position = vec4(position.xy, 0., 1.); gl_PointSize = look.x * ${U.toFixed(4)}; }`,
    fragmentShader: 'varying vec2 vLook; void main() { gl_FragColor = vec4(.93, .97, 1., vLook.y * smoothstep(1., mix(.15, .55, smoothstep(10., 40., vLook.x)), length(gl_PointCoord - .5) * 2.)); }' }));
  points.frustumCulled = false; points.renderOrder = 1; return points;
}

/* ---------- The picture ---------- */
// Trees and lanterns on the horizon behind the snake: which ring, the angle on it, how far outside its crest, size, turn.
const HORIZON = [
  ['lantern', -1, 101, .125, 1.75, 0], ['snowPine', -1, 92, .185, .80, 80], ['snowPine', -1, 109, .175, .62, 10],
  ['lantern', 1, 74, .120, 1.7, 0], ['snowPine', 1, 66, .150, .86, 0], ['snowPine', 1, 58, .185, 1.10, 50], ['lantern', 1, 45, .125, 1.6, 0], ['snowPine', 1, 36, .165, .92, 20], ['snowPine', 1, 28, .200, .70, 70],
];
export default async function cover() {
  // The game's snow world with a few more lanterns, and with snow that is a little darker than the title.
  WORLDS.genus2.props = [['snowPine', 46, { near: 'grove' }], ['snowRock', 14], ['iceShard', 12, { on: 'shore' }], ['snowTuft', 20], ['snowman', 3], ['cabin', 3], ['lantern', 12]];
  Object.assign(WORLDS.genus2.colors, { snow: '#dde8f9', shade: '#cbdcf4', dusk: '#b2c8ec' });
  const world = openWorld('genus2', { turn: [-90, 0, 0], density: 1.1 }), { scene, stage, scenery } = world;
  // Round the left hole, over the middle, round the right hole and back to the middle.
  const way = layTrack([...arc(-1, -62, -348), ringAt(1, 180), ...arc(1, 192, 462)], NECK, { radius: RADIUS, normalAt: p => groundAt(p.x, p.y).normal, upright: V(0, 0, 1) });
  laySnake(world, way, { radius: RADIUS, tail: 1.1 }); dressHead(world, { size: 1.70, gaze: [0, .30, .95], tongue: [1.3, -4, -65] });

  /* ---------- Plants ---------- */
  // Trees that would hang under the world only spoil its outline.
  weed(world, item => world.way(item.normal).y < -.12);
  for (const [type, side, angle, out, scale, yaw] of HORIZON) {
    const spot = ringAt(side, angle, out), item = scenery.placed.filter(q => q.type === type && !q.set).sort((a, b) => a.scale - b.scale)[0];
    for (const q of scenery.placed) if (!q.set && q.position.distanceTo(spot.position) < .085 * scale) q.scale = 0;
    Object.assign(item, spot, { scale, yaw: rad(yaw), set: true });
  }
  scenery.update({ time: 7, dt: 1e-4 });

  /* ---------- Light ---------- */
  const [sky, sun, rim] = scene.children.filter(o => o.isLight), violet = new THREE.DirectionalLight('#8f7bff', 1.5); violet.position.set(5, .4, 1.5); scene.add(violet);
  sky.color.set('#a9ccff'); sky.groundColor.set('#3f51a6'); sky.intensity = .62; sun.color.set('#ffecd2'); sun.intensity = 2.45; sun.position.set(-4.2, 4.8, 1.6); rim.color.set('#57f0c4'); rim.intensity = 2.2; rim.position.set(3.2, 1.5, -5);
  scene.environmentIntensity = .42; scene.fog = null; stage.sky.visible = stage.heavens.visible = false;

  const back = new THREE.Scene(), front = new THREE.Scene(), at = V(0, .10, 0), view = { eye: orbit(at, -26, 38, 3.95), at, fov: 38, shift: [.262, -.165], xray: false };
  back.add(night(), await title()); front.add(mist(), flakes());
  return { seconds: 1, scene, advance() {}, look: { bloom: .13, vignette: .20, grain: .006 }, camera: () => view,
    draw(camera) { renderer.autoClear = false; renderer.clear(); renderer.render(back, screen); renderer.clearDepth(); renderer.render(scene, camera); renderer.render(front, screen); renderer.autoClear = true; } };
}
