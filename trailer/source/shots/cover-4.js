// The fourth cover of the film: a solar system. The worlds go round the sun in the order of the game, every one on an
// orbit of its own, so far from the next that they can never touch. The snake has an orbit too, between the second and the third.
import { THREE, renderer, W, H, V, rad, clamp, openWorld } from '../kit.js';
import { light, layTrack, laySnake, dressHead, page, printed, loadFonts, write } from './cover-parts.js';
const { number } = window.FILM, F = x => x.toFixed(4);   // a number, written for a shader

/* ---------- Layout ---------- */
// The cover comes in two shapes, 16:9 and 4:3; the size it is rendered in decides which. For 4:3 we look from higher up and with a wider view, so that the
// orbits fill the height too, and the title stands further from the lower edge, where many sites write the length of the film over the picture. In both shapes
// the edges must not cut the orbit of the double torus; those further out may leave the picture.
// All worlds go round in one plane, which is seen at a slant, its right side a little higher. The sun is its middle; it stands at place in the picture. Lengths are
// given in the measure of a picture that is 1080 high; near: how many times larger we see them. Angles are in degrees, against the clock from the right, which is
// also the way the worlds go. sizes and angles: of the six worlds, from the inner one to the outer one. arc: from where to where the snake lies. Its head belongs
// between 205 and 230, where its way leads towards us; further on it would have to turn its neck back to look at us. inner: where the first orbit may begin.
// room: how much is free on both sides of the snake's ring, to the torus and to the double torus. lit: how strong the light behind a world is. clear: how far
// from the title a line begins to fade. sparks: the large stars.
const WIDE = 1080 * W / H, SHAPE = WIDE > 1700
  ? { fov: 41, tilt: 29, near: 1.2, place: [950, 400], inner: 118, room: [40.9, 110], sizes: [68.2, 62.1, 50, 102, 116, 162], angles: [209, 318, 289.5, 161.7, 26.9, 125.7], arc: [62, 228], lit: .62,
    title: { size: 62, x: 550, y: 1012, width: 820, clear: 90 }, sparks: [[61, 64, 15], [57, 895, 11], [1374, 69, 13], [1668, 456, 10], [1825, 803, 14], [656, 41, 12]] }
  : { fov: 50, tilt: 34.4, near: .923, place: [701, 443], inner: 114, room: [32, 100], sizes: [78.8, 73.8, 62.3, 129.9, 146.7, 200], angles: [208, 319, 298.5, 147.8, 36.4, 114.7], arc: [62, 218.5], lit: .46,
    title: { size: 51, x: 382, y: 882, width: 649, clear: 30 }, sparks: [[50, 56, 15], [574, 58, 11], [946, 40, 13], [1290, 452, 10], [92, 1032, 14], [1062, 1040, 12]] };
const UNIT = 200, FOV = SHAPE.fov, TILT = rad(SHAPE.tilt), ROLL = rad(-7), NEAR = SHAPE.near, PLACE = SHAPE.place, FAR = 1080 / UNIT / 2 / Math.tan(rad(FOV / 2)), MIDDLE = V(0, 0, 0);
const BACK = V(0, -Math.cos(TILT), Math.sin(TILT)), HIGH = V(0, Math.sin(TILT), Math.cos(TILT)), SIDE = V(Math.cos(ROLL), 0, 0).addScaledVector(HIGH, Math.sin(ROLL)), RISE = V(-Math.sin(ROLL), 0, 0).addScaledVector(HIGH, Math.cos(ROLL));
const AIM = MIDDLE.clone().addScaledVector(SIDE, (WIDE / 2 - PLACE[0]) / UNIT / NEAR).addScaledVector(RISE, (PLACE[1] - 540) / UNIT / NEAR), EYE = AIM.clone().addScaledVector(BACK, FAR / NEAR);
const round = (r, angle) => V(r * Math.cos(rad(angle)) / UNIT, r * Math.sin(rad(angle)) / UNIT, 0);
const inPicture = p => { const q = p.clone().sub(EYE), k = FAR / -q.dot(BACK); return [WIDE / 2 + q.dot(SIDE) * k * UNIT, 540 - q.dot(RISE) * k * UNIT, k]; }, SIGHT = inPicture(MIDDLE);
const inPlane = (x, y) => { const d = V(0, 0, 0).addScaledVector(SIDE, (x - WIDE / 2) / UNIT).addScaledVector(RISE, (540 - y) / UNIT).addScaledVector(BACK, -FAR), p = EYE.clone().addScaledVector(d, -EYE.z / d.z); return [Math.hypot(p.x, p.y) * UNIT, Math.atan2(p.y, p.x) * 180 / Math.PI]; };
// trail: the colour of the light behind it. side: from where we see it, if not as on the start page. key, tint and front: how strong the sunlight is, its colour,
// and how far it comes at least from our side, so that no world only shows us its dark half. density: how many plants there are. ahead: how far the light reaches
// past the middle; the rim hides its end, but the bottle is made of glass.
const PLANETS = {
  sphere: { trail: '#9ce96b' },
  torus: { trail: '#46b4f0' },
  genus2: { trail: '#bdd2f2', key: .72, tint: '#fff2dc', front: 54, density: .3 },
  mobius: { trail: '#ffbd6b', side: [122, 46, 7], front: 42 },
  projective: { trail: '#bd86ff', side: [300, 5, -33], key: 1.25 },
  klein: { trail: '#5bf0dc', side: [14, 22, 20], ahead: .3 },
};
// The orbits follow from the balls: between two of them there is room for both worlds, for the plants on them (PLANT) and for some AIR. So no two worlds can
// ever touch, wherever they are. The sun fills the innermost part. The snake has a ring for itself between the torus and the double torus, with room for its head.
const SUNR = 75, PLANT = 1.06, AIR = 12; let edge = SHAPE.inner, RING = 0;
Object.entries(PLANETS).forEach(([name, p], i) => {
  p.radius = SHAPE.sizes[i]; p.angle = SHAPE.angles[i]; p.orbit = edge + AIR / 2 + PLANT * p.radius; edge = p.orbit + PLANT * p.radius + AIR / 2; p.place = round(p.orbit, p.angle); p.seen = inPicture(p.place);
  if (name === 'torus') { RING = edge + SHAPE.room[0]; edge = RING + SHAPE.room[1]; }
});
// The cover stands still. With --try speed=36,seconds=12 the worlds go round: the first one so many degrees a second, the others slower the further out they are.
const SPEED = number('speed', 0), whereAt = (p, time) => p.angle + SPEED * time * (PLANETS.sphere.orbit / p.orbit) ** 1.5;

// The snake lies on its ring from the tail to the place where the neck leaves. The neck: how far on along the ring, how far towards us, and how high.
const RADIUS = 14 / UNIT, [TAIL, LEAVE] = SHAPE.arc, PATH = Array.from({ length: 241 }, (_, i) => round(RING, TAIL + (LEAVE - TAIL) * i / 240));
const END = round(RING, LEAVE), ON = V(-Math.sin(rad(LEAVE)), Math.cos(rad(LEAVE)), 0), OUT = V(EYE.x - END.x, EYE.y - END.y, 0).normalize();
const NECK = [[34, 2, .08], [62, 8, .145], [82, 20, .20], [93, 37, .235], [97, 56, .255]].map(([on, out, high]) => END.clone().addScaledVector(ON, on / UNIT).addScaledVector(OUT, out / UNIT).setZ(high)), HEAD = inPicture(NECK.at(-1));

/* ---------- Space ---------- */
// The colours of the sky and how far from the sun each of them is reached.
const SPACE = [['#ab3560', 90], ['#6c2e7a', 330], ['#3f2b80', 560], ['#23276a', 830], ['#101446', 1240]], CREAM = '#fff3da';
const TITLE = { text: 'SNAKE ON SURFACES', font: '500 1px "Futura"', ...SHAPE.title }, SPARKS = SHAPE.sparks;
// The stars and the title, on a sheet as large as the picture.
async function print() {
  await loadFonts([TITLE]); const c = page(), tint = first => c.fillStyle = first ? '#fff1d0' : '#dfe6ff';
  SPARKS.forEach(([x, y, r], i) => { tint(i % 2); c.globalAlpha = .95; c.beginPath(); for (let k = 0; k <= 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? r * .20 : r; c[k ? 'lineTo' : 'moveTo'](x + q * Math.sin(a), y - q * Math.cos(a)); } c.fill(); });
  let seed = 33; const random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const body = PATH.filter((_, i) => i % 12 === 0).map(inPicture), placed = [...SPARKS, HEAD]; for (let i = 0; i < 20000 && placed.length < 110; i++) {
    const x = random() * WIDE, y = random() * 1080, r = .8 + 1.7 * random() ** 2, [far] = inPlane(x, y);
    if (random() > (Math.hypot(x - SIGHT[0], (y - SIGHT[1]) * 1.4) - 230 * NEAR) / 700) continue;   // the light of the sun outshines the stars near it
    if (Math.abs(x - TITLE.x - TITLE.width / 2) < TITLE.width / 2 + 30 && Math.abs(y - TITLE.y + 20) < 55 || body.some(([a, b, k]) => Math.hypot(x - a, y - b) < 40 * k) || placed.some(([a, b, s]) => Math.hypot(x - a, y - b) < 22 + r + s)) continue;
    if (Object.values(PLANETS).some(({ seen, radius, orbit }) => Math.hypot(x - seen[0], y - seen[1]) < radius * seen[2] + 18 + r || Math.abs(far - orbit) < r + 5)) continue;
    placed.push([x, y, r]); tint(random() < .5); c.globalAlpha = .35 + .6 * random(); c.beginPath(); c.arc(x, y, r, 0, 7); if (Math.hypot(x - HEAD[0], y - HEAD[1]) > 100) c.fill();   // none sits on the head
  }
  c.globalAlpha = 1; c.fillStyle = CREAM; write(c, TITLE); return printed(c);
}
// Where the light on every orbit begins.
const FRONT = [0, 0, 0, 0, 0, 0];
function turnTrails(time) { Object.values(PLANETS).forEach((p, i) => { FRONT[i] = whereAt(p, time) + Math.atan(p.radius * (p.ahead ?? .85) / p.orbit) * 180 / Math.PI; }); }
async function space() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uFront: { value: FRONT }, uPrint: { value: await print() }, uSize: { value: new THREE.Vector2(W, H) } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${WORLD_NOISE_GLSL} varying vec2 vAt; uniform sampler2D uPrint; uniform vec2 uSize; uniform float uFront[6]; vec3 c; float r, a, fine, deep, free;
      // A thin line all the way round, and the light that the world has left behind on it.
      void orbit(float R, float front, vec3 trail) {
        float d = abs(r - R) / fine, gone = mod(front - a, 360.), lit = pow(max(0., 1. - gone / 120.), 1.6) * smoothstep(0., 4., gone), wide = mix(.9, 2.1, lit) * deep;
        c = mix(c, mix(${light('#cfc4ff')}, trail, smoothstep(0., .12, lit)), free * smoothstep(wide + .55, wide - .55, d) * mix(.17, ${F(SHAPE.lit)}, pow(lit, .7)));
        c += trail * free * lit * ${F(SHAPE.lit / .62)} * (.13 * exp(-d / (6. * deep)) + .04 * exp(-d / (24. * deep)));
      }
      void main() {
        vec2 q = vAt * ${F(UNIT)}, uv = gl_FragCoord.xy / uSize, s = vec2(uv.x, 1. - uv.y) * vec2(${F(WIDE)}, 1080.), away = (s - vec2(${F(SIGHT[0])}, ${F(SIGHT[1])})) / ${F(SUNR * SIGHT[2])}; r = length(q); a = degrees(atan(q.y, q.x)); deep = ${F(FAR)} * gl_FragCoord.w;
        fine = max(1e-4, length(vec2(dFdx(r), dFdy(r))) * uSize.y / 1080.);   // how much of the plane one point of the picture covers
        c = ${light(SPACE[0][0])}; ${SPACE.slice(1).map(([tint, at], i) => `c = mix(c, ${light(tint)}, smoothstep(${F(SPACE[i][1])}, ${F(at)}, r));`).join(' ')}
        // Clouds, and dust that is drawn out along the way round.
        vec3 u = W_TURN * vec3(s / 430., 4.); float warp = wFbm(u * 1.4 + 9., 4).x, cloud = wFbm(u + vec3(warp * 1.3, warp * .8, 0.), 5).x, dust = wFbm(W_TURN * vec3(r / 62., q / max(r, 1.) * 1.5), 4).x - .5;
        c *= 1. + .7 * dust * smoothstep(1100., 500., r); c = mix(c, c * 1.5 + ${light('#3a2a8a')} * .10, .55 * smoothstep(.42, .72, cloud)); c *= 1. - .30 * smoothstep(.52, .28, cloud);
        free = smoothstep(14., ${F(TITLE.clear)}, length(max(vec2(0.), abs(s - vec2(${F(TITLE.x + TITLE.width / 2)}, ${F(TITLE.y - 22)})) - vec2(${F(TITLE.width / 2)}, 24.))));   // no line runs through the title
        ${Object.values(PLANETS).map((p, i) => `orbit(${F(p.orbit)}, uFront[${i}], ${light(p.trail)});`).join('\n        ')}
        orbit(${F(RING)}, ${F(TAIL + 5)}, ${light('#ff9a5c')});   // the light behind the snake begins just before the tip of its tail
        vec4 ink = texture2D(uPrint, uv); c = mix(c, ink.rgb * ink.rgb, ink.a);
        // The light round the sun, which turns from orange to rose on its way out.
        float d = max(0., length(away) - .92), wisp = wFbm(W_TURN * vec3(normalize(away) * 1.9, d * .35), 4).x, g = .85 * exp(-d * (1.9 - 1.1 * wisp)) + .16 * exp(-d * .55), cool = smoothstep(.35, 3.2, d); g *= smoothstep(4.8, 2., d);
        c = mix(c, mix(${light('#ff9436')}, ${light('#c83f86')}, cool) * 1.05, min(.92, g * .85)) + mix(${light('#ffa648')}, ${light('#c83f86')}, cool) * g * .30;
        // The snake has swept its way clean.
        float track = (r - ${F(RING)}) / 24.6; c *= 1. - .42 * exp(-track * track) * smoothstep(${F(TAIL - 6.5)}, ${F(TAIL + 8)}, mod(a, 360.)) * smoothstep(${F(LEAVE + 12)}, ${F(LEAVE)}, mod(a, 360.));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` }));
  mesh.frustumCulled = false; return mesh;
}

/* ---------- The worlds ---------- */
// The side from which the start page shows a world, and three axes that point right, up and towards the eye.
const LOOK = V(2.94, 2.352, 4.62).normalize(), RIGHT = V(0, 1, 0).cross(LOOK).normalize(), UP = LOOK.clone().cross(RIGHT), AXES = [RIGHT, UP, LOOK];
const along = (x, y, z) => V(0, 0, 0).addScaledVector(RIGHT, x).addScaledVector(UP, y).addScaledVector(LOOK, z), basis = m => new THREE.Matrix4().makeBasis(...m), move = p => new THREE.Matrix4().makeTranslation(p);
function facing([azimuth, height, roll]) {
  const [a, h] = [rad(azimuth), rad(height)], z = V(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), turned = [x, y].map(v => v.applyAxisAngle(z, -rad(roll)));
  const e = new THREE.Euler().setFromRotationMatrix(basis(AXES).multiply(basis([...turned, z]).transpose()), 'YXZ'); return [e.x, e.y, e.z].map(THREE.MathUtils.radToDeg);
}
function stand(type) {
  const planet = PLANETS[type], { side, key = 1, tint = '#ffe3b0', front = 22, density = .5 } = planet, world = openWorld(type, { scene: new THREE.Scene(), ...(side && { turn: facing(side) }), density, shadowSize: 2048 }), { scene, parent, stage, ground, scenery } = world;
  for (let i = 0; i < 40; i++) { const t = 5 + i / 60; stage.update(t, 1 / 60); ground.update(t); scenery.update({ time: t, dt: 1 / 60, near: [] }); }
  stage.sky.visible = stage.heavens.visible = stage.dust.visible = parent.getObjectByName('sparks').visible = false; scene.fog = null; scene.environmentIntensity *= type === 'klein' ? 2.2 : .58;
  parent.traverse(o => { if (o.material?.name === 'beam') o.visible = false; });   // this small, the beam of the lighthouse would only look like a smear
  const P = ground.geometry.getAttribute('position'), p = V(0, 0, 0), low = [9, 9, 9], high = [-9, -9, -9], middle = V(0, 0, 0); let reach = 0;
  const corner = i => p.fromBufferAttribute(P, i).applyQuaternion(parent.quaternion);
  for (let i = 0; i < P.count; i += 3) { corner(i); AXES.forEach((a, k) => { low[k] = Math.min(low[k], p.dot(a)); high[k] = Math.max(high[k], p.dot(a)); }); }
  AXES.forEach((a, k) => middle.addScaledVector(a, (low[k] + high[k]) / 2)); for (let i = 0; i < P.count; i += 3) reach = Math.max(reach, corner(i).distanceTo(middle));
  // No plant may stick out of the ball in which the world turns.
  for (const item of scenery.placed) { const tip = () => world.out(item.position.clone().addScaledVector(item.normal, item.tall * item.scale)).distanceTo(middle); for (let k = 0; k < 40 && tip() > PLANT * reach; k++) item.scale *= .94; item.speed = .0012; }
  scenery.update({ time: 7, dt: 1e-4 });
  const upright = basis(AXES).transpose().scale(V(1, 1, 1).multiplyScalar(planet.radius / UNIT / reach)).multiply(move(middle.negate())), matrix = new THREE.Matrix4(), [sky, sun, rim] = scene.children.filter(o => o.isLight);
  sky.color.set('#cfd0ff'); sky.groundColor.set('#4a3a96'); sky.intensity = .45; sun.color.set(tint); sun.intensity = 6 * key;
  function go(time) {
    const place = round(planet.orbit, whereAt(planet, time)), seen = inPicture(place), toward = EYE.clone().sub(place).normalize(), right = SIDE.clone().addScaledVector(toward, -toward.dot(SIDE)).normalize();
    matrix.copy(move(place)).multiply(basis([right, toward.clone().cross(right), toward])).multiply(upright);
    // The light comes from the sun. The edge of a world in front of it glows.
    const [x, y] = [SIGHT[0] - seen[0], seen[1] - SIGHT[1]], long = Math.max(1, Math.hypot(x, y)), depth = place.clone().negate().normalize().dot(BACK), deep = Math.max(Math.sin(rad(front)), depth), flat = Math.sqrt(1 - deep * deep), before = clamp((.125 - depth) * 4), turn = 2 * before - 1;
    sky.position.copy(along(x / long * .4, y / long * .4 + .3, 1)); sun.position.copy(along(x / long * flat, y / long * flat, deep).multiplyScalar(7.5));
    rim.color.set('#8f86ff').lerp(new THREE.Color('#ffb066'), before); rim.intensity = 1.8 + 1.4 * before; rim.position.copy(along(x / long * turn, y / long * turn, -.52)).multiplyScalar(5);
    return place.distanceTo(EYE);
  }
  return { scene, matrix, go };
}

/* ---------- The sun and the snake ---------- */
function sun() {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(SUNR / UNIT, 128, 96), new THREE.ShaderMaterial({ toneMapped: false, vertexShader: 'varying vec3 vN, vE, vP; void main() { vP = normalize(position); vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4(position, 1.); vE = -e.xyz; gl_Position = projectionMatrix * e; }',
    fragmentShader: `${WORLD_NOISE_GLSL} varying vec3 vN, vE, vP; void main() {
      float f = max(0., dot(normalize(vN), normalize(vE))); vec3 p = W_TURN * vP * 2.6 + 5., w = vec3(wFbm(p, 4).x, wFbm(p + 7.7, 4).x, wFbm(p + 12.3, 4).x) - .5; float t = wFbm(p * 1.2 + w * 3.0, 5).x;
      vec3 c = mix(${light('#ffab1f')}, ${light('#ffcf3d')}, smoothstep(.30, .50, t)); c = mix(c, ${light('#ffe873')}, smoothstep(.46, .68, t));
      c = mix(c, ${light('#fff4b4')}, .62 * pow(f, 1.6)); c = mix(c, ${light('#ff7414')}, .85 * pow(1. - f, 2.));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }` }));
  ball.rotation.x = rad(90); return ball;
}
function snake(environment) {
  const scene = new THREE.Scene(), parent = new THREE.Group(), nothing = { update() {}, burst() {}, placed: [] }, nest = { scene, parent, stage: nothing, ground: nothing, scenery: nothing }, up = V(0, 0, 1);
  const sky = new THREE.HemisphereLight('#fff6ff', '#8a5fa8', 1.1), front = new THREE.DirectionalLight('#fff2dc', 1.8), glow = new THREE.PointLight('#ffc27a', 2.6, 0, 0); sky.position.set(0, .3, 1); front.position.set(-3, -4, 8); glow.position.set(0, 0, .5);
  scene.add(parent, sky, front, glow, sun()); scene.environment = environment; scene.environmentIntensity = .35;
  const track = layTrack(PATH.map(position => ({ position, normal: up })), NECK, { radius: RADIUS, normalAt: () => up, upright: RISE.clone() });
  laySnake(nest, track, { radius: RADIUS, tail: 2.0 }); dressHead(nest, { size: 2.4, gaze: [0, .10, 1], tongue: [.9, 76, 9, .085, .42] }); parent.getObjectByName('snake-shade').visible = false;
  return { scene, matrix: new THREE.Matrix4(), go: () => EYE.length() };
}

/* ---------- The picture ---------- */
export default async function cover() {
  const shows = Object.keys(PLANETS).map(stand); shows.push(snake(shows[0].scene.environment));
  // Every world keeps its own scene and its own light. It comes to its place because the camera moves the opposite way.
  const back = new THREE.Scene(), sub = new THREE.PerspectiveCamera(); back.add(await space()); sub.matrixAutoUpdate = sub.matrixWorldAutoUpdate = false;
  function drawThrough(camera, { scene, matrix }) {
    sub.matrixWorld.copy(matrix).invert().multiply(camera.matrixWorld); sub.matrixWorldInverse.copy(sub.matrixWorld).invert(); sub.projectionMatrix.copy(camera.projectionMatrix); sub.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    sub.layers.mask = camera.layers.mask; sub.near = camera.near; sub.far = camera.far; renderer.render(scene, sub);
  }
  const view = { eye: EYE, at: AIM, fov: FOV, roll: ROLL, near: .3, xray: false };
  return { seconds: number('seconds', 1), scene: back, advance(time) { turnTrails(time); for (const show of shows) show.far = show.go(time); shows.sort((a, b) => b.far - a.far); }, look: { bloom: .10, vignette: .16, grain: .006 }, camera: () => view,
    draw(camera) {
      const fresh = renderer.shadowMap.needsUpdate; renderer.autoClear = false; renderer.shadowMap.needsUpdate = false; renderer.clear(); renderer.render(back, camera); renderer.clearDepth();
      for (const show of shows) { renderer.shadowMap.needsUpdate = fresh; drawThrough(camera, show); }
      renderer.autoClear = true;
    } };
}
