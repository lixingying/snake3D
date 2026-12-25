// The icon of the game: the snake on the lagoon, a world in the shape of a doughnut. For the smallest
// sizes there is a picture with only the most necessary things in it, and there is a second pose that was not chosen.
import { THREE, renderer, V, rad, clamp, openWorld, orbit, torusPlace } from '../kit.js';
import { light, layTrack, laySnake, dressHead, screen, sheet } from './cover-parts.js';

// A place on the doughnut has two angles. The first one goes round the ring as we see it: 0 is on the right, 90 behind and 270 in front.
// The second one goes round the tube: 0 is the outer edge, 90 the top and 180 the edge of the hole.
const RING = 1.2, TUBE = .5, SPIN = 348, F = x => x.toFixed(4), place = (angle, round) => torusPlace(rad(angle - SPIN), rad(round), RING, TUBE);
const steps = (n, place) => Array.from({ length: n + 1 }, (_, i) => place(i / n)), upright = p => { const k = RING / Math.hypot(p.x, p.y); return p.clone().sub(V(p.x * k, p.y * k, 0)).normalize(); };
// The evening sky: colours, and how far from the middle of the light each of them is reached, in a picture of 1080 × 1080.
const SKY = [['#b04fb0', 0], ['#8443ae', 260], ['#5a39a2', 460], ['#3a2f8c', 660], ['#27256c', 880]];
const COLORS = { deep: '#5fb06c', grass: '#72bd70', sun: '#88c975', sand: '#fbe7b9', shallow: '#6fe0d6', sea: '#1f8fc4' };
// Here the land goes under, so that three clear pieces are left and no crumbs: [x, y, z, how far around, how deep] in the world's own coordinates. Less than 0 lifts it.
const SUNK = [
  [.814, -.215, .349, .30, .30], [.736, .086, .199, .30, .30], [.662, .228, .014, .25, .30], [1.584, -.328, .275, .24, .25], [1.050, -.847, .477, .26, .25], [-.075, -1.693, -.072, .22, .22],
  [1.456, -.867, .071, .34, .25], [-.200, .720, .200, .34, .30], [.061, .877, .383, .20, .28], [1.407, .632, .365, .28, .14], [-.600, .390, .080, .24, .26], [-.630, .400, -.200, .22, .16],
  [-1.360, -1.000, .040, .22, .22], [-1.140, -1.260, -.010, .28, .28], [-.850, -1.460, -.070, .28, .22], [-.360, -.700, .280, .20, .18], [-1.450, -.530, .350, .24, -.20],
];

/* ---------- The poses ---------- */
// above, far, middle, roll: from where we look. sun: where the light comes from. glow: the middle of the light in the sky. body: the way of the snake from its tail to its neck.
// head: where its head is; as an offset it counts from the end of the body. plants: [type, angle, angle round the tube, scale, turn].
const POSES = {
  // The winning move: the snake lies all the way round the doughnut and has almost caught its tail.
  ring: { above: 54, far: 8, roll: -6, sun: [-4.2, 5.2, 4.6], glow: [540, 440], radius: .105, tail: 1.7, size: 2.15,
    body: steps(71, t => { const angle = -67 + 288 * t; return place(angle, 90 + 20 * Math.sin(rad(angle))); }), offset: [.2244, .4092, .396], bend: [.2772, .264],
    plants: [['lighthouse', 68, 72, 1.15, 0], ['palm', 56, 68, 1.4, 40], ['palm', 48, 66, 1.05, 170]] },
  // Not chosen. As in a swimming ring: the snake lies on the doughnut, goes over its edge, below it and up through the hole.
  pool: { above: 42, far: 8, roll: 0, sun: [-3.4, 6.2, 4], glow: [540, 420], radius: .105, tail: 1.6, size: 2.3, shadow: false,
    body: [...steps(60, t => -58 + 254 * t).slice(0, -1).map(angle => place(angle, 90 + 14 * Math.sin(rad(angle)))),
      ...steps(60, t => { const quarter = t * Math.PI / 2, start = 90 + 14 * Math.sin(rad(196)); return place(196 + 68 * Math.sin(quarter), start - (202 + start) * (1 - Math.cos(quarter))); })],
    head: [-.02, .98, .76], neck: [[-.02, .20, .66], [.12, .42, .64], [.15, .62, .62], [.06, .80, .60]],
    plants: [['lighthouse', 58, 62, 1.15, 0], ['palm', 46, 58, 1.4, 40], ['palm', 38, 56, 1.05, 170]] },
  // For 48 pixels and less: the first pose with nothing but the ring and the snake, both of them stronger.
  tiny: { above: 58, far: 7.2, roll: -6, sun: [-4.2, 5.2, 4.6], glow: [540, 440], radius: .17, tail: 1.3, size: 2.1, land: false,
    body: steps(71, t => { const angle = -58 + 277 * t; return place(angle, 90 + 12 * Math.sin(rad(angle))); }), offset: [.216, .4464, .4032], bend: [.3024, .288], plants: [] },
};

/* ---------- The world ---------- */
// The land of the game with fewer strokes: the coast has only its large bends and one clean line of foam, there is no sand inland, and the water is dull and lies still.
function ground({ frequency, offset, level }) {
  return `
    { vec3 q = p * ${F(frequency)} + vec3(${offset.map(F)}); q += .16 * wNoise(q * 1.9 + 9.).yzw; vec4 n = wFbm(q, 2); relief = vec4(n.x, n.yzw * ${F(frequency)}); }
    ${SUNK.map(([x, y, z, far, deep]) => `{ vec3 d = p - vec3(${[x, y, z].map(F)}); float g = ${F(deep)} * exp(-dot(d, d) / ${F(far * far)}); relief += vec4(-g, 2. * g / ${F(far * far)} * d); }`).join('\n    ')}
    fall = relief.yzw - dot(relief.yzw, up) * up; height = relief.x - ${F(level)}; shore = height / max(length(fall), .28); land = wStep(0., shore);
    float tone = wFbm(p * 1.9 + 11., 2).x;
    vec3 grass = mix(mix(DEEP, GRASS, smoothstep(.34, .44, tone)), SUN, smoothstep(.56, .66, tone)), sea = mix(SHALLOW, SEA, smoothstep(.01, .12, -height + (wNoise(p * 3. + 4.).x - .5) * .03));
    g.color = mix(SAND, grass, smoothstep(.055, .067, shore)); g.color = mix(mix(sea, FOAM, smoothstep(-.022, -.016, shore) * .9), g.color, land);
    g.rough = mix(.62, .9, land); g.slope = vec3(0.);`;
}
function lagoon({ sun: from, land = true }) {
  const { torus } = WORLDS; Object.assign(torus.colors, COLORS); if (!land) torus.relief.level = 9; torus.ground = ground(torus.relief);
  const world = openWorld('torus', { scene: new THREE.Scene(), turn: [-90, 0, SPIN], density: 1 }), { scene, parent, stage } = world;
  for (const part of [stage.sky, stage.heavens, stage.dust, parent.getObjectByName('sparks')]) part.visible = false;
  parent.traverse(o => { if (o.material?.name === 'beam') o.visible = false; }); scene.fog = null; scene.environmentIntensity = .5;
  const [above, sun, rim] = scene.children.filter(o => o.isLight);
  above.intensity = .72; above.color.set('#d8dcff'); above.groundColor.set('#c07ab0'); sun.position.set(...from); sun.intensity = 3.7; sun.color.set('#fff0d8'); rim.position.set(3.6, 1.2, -4.6); rim.intensity = 1.5; rim.color.set('#a4b4ff');
  return world;
}
// Of all the plants only those stay that the pose names. The small speed makes the scenery set each of them anew.
function garden({ scenery }, plants) {
  for (const item of scenery.placed) { item.scale = item.press = 0; item.speed = .0012; }
  for (const [type, angle, round, scale, yaw] of plants) Object.assign(scenery.placed.find(item => item.type === type && !item.scale), place(angle, round), { scale, yaw: rad(yaw) });
  scenery.update({ time: 7, dt: 1e-4 });
}

/* ---------- The snake ---------- */
// Lays the snake on its way and turns the head towards us. Its axis stays 15 degrees lower than the way to the eye, or we would look at its chin.
function settle(world, eye, { body, radius, tail, size, head: at, offset, bend, neck, shadow = true }) {
  const end = body.at(-1), to = at ? V(...at) : world.out(end.position).add(V(...offset)), toward = eye.clone().sub(to).normalize(), rise = Math.asin(clamp(toward.y, -1, 1)) - rad(15);
  const into = V(toward.x, 0, toward.z).normalize().multiplyScalar(Math.cos(rise)).setY(Math.sin(rise)), home = world.parent.quaternion.clone().invert(), local = v => v.clone().applyQuaternion(home);
  let points;
  if (neck) points = [...neck.map(p => V(...p)), to.clone().addScaledVector(into, -radius * 2.2), to];
  else {
    const from = world.out(end.position.clone().addScaledVector(end.normal, radius * .8)), on = world.way(end.position.clone().sub(body.at(-2).position)).normalize();
    const curve = new THREE.CubicBezierCurve3(from, from.clone().addScaledVector(on, bend[0]), to.clone().addScaledVector(into, -bend[1]), to); points = steps(7, t => curve.getPoint(t)).slice(1);
  }
  laySnake(world, layTrack(body, points.map(local), { radius, normalAt: upright, upright: local(V(0, 1, 0)) }), { radius, tail });
  const head = world.parent.getObjectByName('snake-head'); world.parent.updateMatrixWorld(true);
  const gaze = eye.clone().sub(head.getWorldPosition(V(0, 0, 0))).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
  dressHead(world, { size, gaze: gaze.toArray(), tongue: [.9, 76, 9, .085, .42] });
  // In the eyes only the painted lights, no mirrored room. The face glows a little, because it is what one looks at.
  head.traverse(o => {
    if (!shadow) o.castShadow = false;
    if (o.material?.name === 'snake-eyes') o.material.roughness = .55;
    if (o.material?.name === 'snake-head') { o.material.emissive.set('#ff5a1c'); o.material.emissiveIntensity = .24; }
  });
}
function sky([x, y]) {
  return sheet(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; void main() { float r = distance(vec2(vUv.x, 1. - vUv.y) * 1080., vec2(${F(x)}, ${F(y)})); vec3 c = ${light(SKY[0][0])};
      ${SKY.slice(1).map(([tint, far], i) => `c = mix(c, ${light(tint)}, smoothstep(${F(SKY[i][1])}, ${F(far)}, r));`).join(' ')}
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }` }));
}

export default async function icon() {
  const pose = POSES[window.FILM.Q.get('pose') || 'ring'], at = V(0, .02, 0), eye = orbit(at, 0, pose.above, pose.far), world = lagoon(pose), behind = new THREE.Scene();
  settle(world, eye, pose); garden(world, pose.plants); behind.add(sky(pose.glow));
  return { seconds: 1, scene: world.scene, advance() {}, look: { bloom: .10, vignette: 0, grain: .004 }, camera: () => ({ eye, at, fov: 28, roll: rad(pose.roll), xray: false }),
    draw(camera) { renderer.autoClear = false; renderer.clear(); renderer.render(behind, screen); renderer.clearDepth(); renderer.render(world.scene, camera); renderer.autoClear = true; } };
}
