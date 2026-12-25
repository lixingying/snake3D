// The third cover of the film. All six worlds are on one unfolded map, each on a panel of its own
// colour, and the snake follows the folds between them.
import { THREE, renderer, W, H, V, rad, openWorld } from '../kit.js';
import { light, layTrack, laySnake, dressHead, screen, sheet, page, printed, write, loadFonts, SERIF, LATIN } from './cover-parts.js';

/* ---------- Layout ---------- */
// All places are measured in a picture of 1920 × 1080. The paper lies at z = 0, and 200 pixels on it are one unit.
const UNIT = 200, FOV = 20, FAR = 1080 / UNIT / 2 / Math.tan(rad(FOV / 2)), EYE = V(0, 0, FAR), WIDE = 480, TALL = 540;
const onPaper = (x, y) => V((x - 960) / UNIT, (540 - y) / UNIT, 0);
// The place z units above the paper that is seen at x, y, and back.
const above = (x, y, z) => onPaper(x, y).multiplyScalar((FAR - z) / FAR).setZ(z), inPicture = p => { const k = UNIT * FAR / (FAR - p.z); return [960 + p.x * k, 540 - p.y * k]; };
const NAVY = '#262b63', CREAM = '#fff3da', GOLD = '#ffd98a';
// at and size: the world in the picture. side: from where it is seen (azimuth, height, roll) if not as on the start page.
const PANELS = {
  sphere: { cell: [2, 0], paper: '#fdeac0', ink: NAVY, name: ['球面', 'SPHERE'], at: [1186, 278], size: [378, 378] },
  torus: { cell: [3, 0], paper: '#ff937b', ink: NAVY, name: ['环面', 'TORUS'], at: [1686, 270], size: [384, 384] },
  genus2: { cell: [0, 1], paper: '#6fa8f5', ink: NAVY, name: ['双孔曲面', 'DOUBLE TORUS'], at: [234, 814], size: [376, 380] },
  mobius: { cell: [1, 1], paper: '#1f9a94', ink: CREAM, name: ['莫比乌斯带', 'MÖBIUS STRIP'], at: [730, 812], size: [390, 380], side: [122, 46, -6] },
  projective: { cell: [2, 1], paper: '#ffd05c', ink: NAVY, name: ['射影平面', 'PROJECTIVE PLANE'], at: [1202, 812], size: [392, 372], side: [300, 5, -16] },
  klein: { cell: [3, 1], paper: '#533d9c', ink: CREAM, name: ['克莱因瓶', 'KLEIN BOTTLE'], at: [1660, 802], size: [390, 388], side: [14, 22, -4] },
};
// The snake in the picture: from the tail along the folds, and then the neck with its height above the paper.
const PATH = [[478, 1012], [466, 930], [488, 830], [468, 720], [490, 622], [562, 548], [680, 530], [820, 553], [960, 529], [1100, 553], [1240, 530], [1362, 540], [1430, 470], [1452, 382]];
const NECK = [[1436, 300, .08], [1450, 228, .30], [1452, 160, .62], [1434, 104, .95], [1392, 76, 1.22], [1352, 82, 1.36]], TONGUE = [1210, 106];
const LAMP = V(-.38, .40, 1), RADIUS = 17 / UNIT;

/* ---------- The paper ---------- */
// The fold runs through the gap between the two large letters.
const TITLE = [
  { text: '蛇蛇教你学', size: 110, x: 104, y: 150, width: 546, font: SERIF, tint: CREAM },
  { text: '拓扑', size: 342, x: 100, y: 470, width: 760, font: SERIF, tint: CREAM },
  { text: 'SNAKE ON', size: 35, x: 676, y: 103, width: 180, font: LATIN, tint: GOLD },
  { text: 'SURFACES', size: 35, x: 676, y: 146, width: 180, font: LATIN, tint: GOLD },
];
async function print() {
  await loadFonts(TITLE); const c = page(); c.fillStyle = NAVY; c.fillRect(0, 0, 1920, 1080);
  for (const { cell: [i, j], paper, ink, name } of Object.values(PANELS)) {
    c.fillStyle = paper; c.fillRect(i * WIDE, j * TALL, WIDE, TALL);
    // The names stand in the outer corners, away from the snake.
    const x = i * WIDE + 24, y = j ? 1052 : 46; c.fillStyle = ink; c.globalAlpha = .92;
    c.font = '600 25px "PingFang SC"'; c.fillText(name[0], x, y); const far = c.measureText(name[0]).width + 11;
    c.font = LATIN.replace('1px', '14px'); c.letterSpacing = '1.6px'; c.fillText(name[1], x + far, y - 1.5); c.letterSpacing = '0px'; c.globalAlpha = 1;
  }
  for (const line of TITLE) { c.fillStyle = line.tint; write(c, line); }
  const map = printed(c); map.colorSpace = THREE.SRGBColorSpace; return map;
}
// The sheet stands up along its folds, which are ridges and valleys in turns; the fold across is a valley.
const RISE = .22, rise = (x, y) => RISE * (Math.abs((x / WIDE / 2 + .5) % 1 * 2 - 1) + .6 * Math.abs(y / TALL - 1));
// uSun: what the lamp does not reach, and in green the light that comes through glass. uOpen: how much of the room is hidden.
const paper = uniforms => sheet(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `${WORLD_NOISE_GLSL} varying vec2 vUv; uniform sampler2D uPrint, uSun, uOpen; const vec2 PANEL = vec2(${WIDE}., ${TALL}.);
    void main() {
      vec2 p = vec2(vUv.x, 1. - vUv.y) * vec2(1920., 1080.), panel = p / PANEL, fold = abs(fract(panel + .5) - .5) * PANEL;   // fold: how far away the next one is
      if (abs(panel.x - 2.) > 1.5) fold.x = 240.; if (abs(panel.y - 1.) > .5) fold.y = 270.;   // the sheet goes on beyond the picture
      float lean = mod(floor(panel.x), 2.) < .5 ? 1. : -1., row = panel.y < 1. ? 1. : -1., valley = 1. - mod(floor(panel.x + .5), 2.);
      float broad = wFbm(vec3(p / 210., 3.), 4).x - .5, fine = wNoise(vec3(p / 2.1, 1.)).x - .5, fibre = wNoise(vec3(p * vec2(.10, .52), 4.)).x - .5;
      vec3 c = texture2D(uPrint, vUv).rgb;
      // Along the folds the ink is worn off a little, and less light falls into the valleys.
      float wear = .35 + .65 * smoothstep(-.42, .20, wNoise(vec3(p / 26., 7.)).x - .5 + broad); vec2 edge = exp(-fold * fold / 1.7), deep = exp(-fold / 26.);
      c = mix(c, vec3(.96, .90, .78), max(edge.x, edge.y) * wear * .48);
      c *= (1. - .22 * (deep.x * valley + .7 * deep.y)) * (1. + .132 * deep.x * (1. - valley));
      // The higher the paper, the shorter the way of a shadow.
      float height = ${RISE} * (abs(fract(panel.x * .5 + .5) * 2. - 1.) + .6 * abs(panel.y - 1.)); vec2 there = vUv + height * vec2(${-LAMP.x / LAMP.z}, ${-LAMP.y / LAMP.z}) * ${UNIT}. / vec2(1920., 1080.);
      vec2 sun = texture2D(uSun, there).rg; float open = texture2D(uOpen, there).r;
      c *= mix(vec3(1.), vec3(.75, 1.9, 1.55), sun.g) * mix(vec3(1.), ${light('#ab98b6')}, sun.r) * mix(vec3(1.), ${light('#bcb0c6')}, open);
      // Panels that lean towards the lamp are brighter.
      c *= 1. + lean * (.115 * smoothstep(0., 7., fold.x) + .15 * (.5 - fract(panel.x))) + row * .045 * smoothstep(0., 7., fold.y);
      c *= (1. + broad * .035 + fine * .020 + fibre * .018) * mix(1.05, .94, smoothstep(0., 1.9, vUv.x + 1. - vUv.y));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }` }));

/* ---------- The worlds ---------- */
// The start page looks at its worlds from here. Every world keeps its own scene and light, and is drawn to its place in the picture.
const LOOK = V(2.94, 2.352, 4.62).normalize(), RIGHT = V(0, 1, 0).cross(LOOK).normalize(), UP = LOOK.clone().cross(RIGHT), AXES = [RIGHT, UP, LOOK];
const seen = (x, y, z) => V(0, 0, 0).addScaledVector(RIGHT, x).addScaledVector(UP, y).addScaledVector(LOOK, z), basis = m => new THREE.Matrix4().makeBasis(...m), move = p => new THREE.Matrix4().makeTranslation(p);
// The turn that shows a world from the given side.
function facing([azimuth, height, roll]) {
  const [a, h] = [rad(azimuth), rad(height)], z = V(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), turned = [x, y].map(v => v.applyAxisAngle(z, -rad(roll)));
  const e = new THREE.Euler().setFromRotationMatrix(basis(AXES).multiply(basis([...turned, z]).transpose()), 'YXZ'); return [e.x, e.y, e.z].map(THREE.MathUtils.radToDeg);
}
// How far a place of the picture is from the snake.
function fromSnake(x, y) {
  const line = [...PATH, ...NECK, TONGUE]; let least = Infinity;
  for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i], k = THREE.MathUtils.clamp(((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1); least = Math.min(least, Math.hypot(a + (c - a) * k - x, b + (d - b) * k - y)); }
  return least;
}
function stand(type) {
  const { paper, at, size, side } = PANELS[type], world = openWorld(type, { scene: new THREE.Scene(), ...(side && { turn: facing(side) }), density: .95, shadowSize: 2048 }), { scene, parent, stage, ground, scenery } = world;
  for (let i = 0; i < 40; i++) { const t = 5 + i / 60; stage.update(t, 1 / 60); ground.update(t); scenery.update({ time: t, dt: 1 / 60, near: [] }); }
  stage.sky.visible = stage.heavens.visible = stage.dust.visible = parent.getObjectByName('sparks').visible = false; scene.fog = null; if (type === 'klein') scene.environmentIntensity *= 2.2;
  // The paper throws its colour back at the world above it.
  const [sky, sun, rim] = scene.children.filter(o => o.isLight);
  sky.color.set('#ffffff'); sky.groundColor.set(paper).multiplyScalar(.8); sky.intensity = 1.15; sky.position.copy(seen(-.2, .75, .8));
  sun.color.set('#fff2dc'); sun.intensity = 2.9; sun.position.copy(seen(...LAMP.clone().setLength(7.5))); rim.color.set(paper); rim.intensity = .9; rim.position.copy(seen(4, -1.5, -2.5));
  // It is made as large as its place allows, and turned to the eye.
  const P = ground.geometry.getAttribute('position'), p = V(0, 0, 0), low = [9, 9, 9], high = [-9, -9, -9];
  for (let i = 0; i < P.count; i += 3) { p.fromBufferAttribute(P, i).applyQuaternion(parent.quaternion); AXES.forEach((a, k) => { low[k] = Math.min(low[k], p.dot(a)); high[k] = Math.max(high[k], p.dot(a)); }); }
  const scale = Math.min(...size.map((s, k) => s / UNIT / (high[k] - low[k]))), z = .16 + scale * (high[2] - low[2]) / 2, place = above(...at, z), way = EYE.clone().sub(place).normalize(), x = V(0, 1, 0).cross(way).normalize();
  const matrix = move(place).multiply(basis([x, way.clone().cross(x), way])).multiply(basis(AXES).transpose()).scale(V(1, 1, 1).multiplyScalar(scale * (FAR - z) / FAR)).multiply(move(seen(...low.map((a, k) => -(a + high[k]) / 2))));
  // No plants next to the snake, and none that the edge of the picture would cut.
  for (const item of scenery.placed) {
    const [a, b] = inPicture(world.out(item.position.clone().addScaledVector(item.normal, item.tall * item.scale * .6)).applyMatrix4(matrix));
    if (fromSnake(a, b) < 48 || Math.min(a, 1920 - a, b, 1080 - b) < 16) item.scale = 0; item.speed = .0012;
  }
  scenery.update({ time: 7, dt: 1e-4 });
  return { type, scene, matrix };
}

/* ---------- The snake ---------- */
function snake(environment) {
  const scene = new THREE.Scene(), parent = new THREE.Group(), nothing = { update() {}, burst() {}, placed: [] }, nest = { scene, parent, stage: nothing, ground: nothing, scenery: nothing }; scene.add(parent);
  const sky = new THREE.HemisphereLight('#ffffff', '#c98f6a', 1.1), sun = new THREE.DirectionalLight('#fff2dc', 2.9); sky.position.set(-.2, .75, .8); sun.position.copy(LAMP).setLength(12); scene.add(sky, sun); scene.environment = environment; scene.environmentIntensity = .35;
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 4, far: 20 }); Object.assign(sun.shadow, { normalBias: .012, bias: -.0004, radius: 3 });
  const front = V(0, 0, 1), way = layTrack(PATH.map(([x, y]) => ({ position: onPaper(x, y).setZ(rise(x, y)), normal: front })), NECK.map(([x, y, z]) => above(x, y, z + rise(x, y))), { radius: RADIUS, normalAt: () => front, upright: V(0, 1, .5).normalize() });
  laySnake(nest, way, { radius: RADIUS, tail: 1.6 }); dressHead(nest, { size: 2.1, gaze: [0, .10, 1], tongue: [2.1, 10, 24] });
  return { type: 'snake', scene, matrix: new THREE.Matrix4() };
}

/* ---------- The picture ---------- */
export default async function cover() {
  const shows = Object.keys(PANELS).map(stand); shows.push(snake(shows[0].scene.environment));

  // Shadows on the paper: every point is moved down along the light. Glass lets most of it through.
  const target = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, depthBuffer: false }), sun = target(), open = target(), slip = { value: new THREE.Vector2() }, place = { value: null }, dark = { value: null };
  const flat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uSlip: slip, uPlace: place, uDark: dark },
    transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `uniform mat4 uPlace; uniform vec2 uSlip; void main() { vec4 p = vec4(position, 1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      vec4 w = uPlace * modelMatrix * p; gl_Position = projectionMatrix * viewMatrix * vec4(w.xy + max(0., w.z) * uSlip, 0., 1.); }`,
    fragmentShader: 'uniform vec2 uDark; void main() { gl_FragColor = vec4(uDark, 0., 1.); }' });
  const solid = new THREE.Vector2(1, 0), glass = new THREE.Vector2(.15, 1);
  for (const show of shows) { show.weightless = []; show.scene.traverse(o => { if (o.visible && (o.isPoints || o.name === 'snake-shade')) show.weightless.push(o); }); }
  function shadows(camera, where, x, y) {
    slip.value.set(x, y); renderer.setRenderTarget(where); renderer.clear();
    for (const { type, scene, matrix, weightless } of shows) {
      for (const o of weightless) o.visible = false;
      place.value = matrix; dark.value = type === 'klein' ? glass : solid; scene.overrideMaterial = flat; renderer.render(scene, camera); scene.overrideMaterial = null;
      for (const o of weightless) o.visible = true;
    }
  }
  // Instead of moving a world to its place, the camera is moved the other way.
  const sub = new THREE.PerspectiveCamera(); sub.matrixAutoUpdate = sub.matrixWorldAutoUpdate = false;
  function drawThrough(camera, { scene, matrix }) {
    sub.matrixWorld.copy(matrix).invert().multiply(camera.matrixWorld); sub.matrixWorldInverse.copy(sub.matrixWorld).invert(); sub.projectionMatrix.copy(camera.projectionMatrix); sub.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    sub.layers.mask = camera.layers.mask; sub.near = camera.near; sub.far = camera.far; renderer.render(scene, sub);
  }

  const back = new THREE.Scene(); back.add(paper({ uPrint: { value: await print() }, uSun: { value: sun.texture }, uOpen: { value: open.texture } }));
  const view = { eye: EYE, at: V(0, 0, 0), fov: FOV, xray: false }, COUNT = window.FILM.number('lens', 4); let n = 0;
  return { seconds: 1, scene: back, advance() {}, look: { bloom: .04, vignette: .10, grain: .006 }, camera: () => view,
    draw(camera) {
      // Every exposure has the lamp and the light of the room a little elsewhere, which makes the shadows soft.
      const i = n++ % COUNT, reach = Math.sqrt((i + .5) / COUNT), x = reach * Math.cos(i * 2.39996), y = reach * Math.sin(i * 2.39996), fresh = renderer.shadowMap.needsUpdate, picture = renderer.getRenderTarget();
      renderer.autoClear = false; renderer.shadowMap.needsUpdate = false;
      shadows(camera, sun, -LAMP.x / LAMP.z + x * .10, -LAMP.y / LAMP.z + y * .10); shadows(camera, open, .12 + x * .95, -.16 + y * .95);
      renderer.setRenderTarget(picture); renderer.clear(); renderer.render(back, screen); renderer.clearDepth();
      for (const show of shows) { renderer.shadowMap.needsUpdate = fresh; drawThrough(camera, show); }
      renderer.autoClear = true;
    } };
}
