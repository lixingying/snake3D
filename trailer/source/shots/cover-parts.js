// What the second cover and those after it share: a snake that lies on something and raises its neck, and sheets as large as the picture.
import { THREE, W, H, V, clamp, smooth, rad, createRunner, trackFrom } from '../kit.js';
// A colour as light, written for a shader.
export const light = c => `vec3(${new THREE.Color(c).toArray().map(x => x.toFixed(4)).join(', ')})`;

/* ---------- The snake ---------- */
// The middle of the body follows one smooth curve: over the ground, a list of places { position, normal }, and then through the points of the neck.
// normalAt: the normal of the ground next to a point. upright: where the crown of the head points at the end.
export function layTrack(ground, neck, { radius, normalAt, upright, count = 1600 }) {
  const points = [...ground.map(({ position, normal }) => position.clone().addScaledVector(normal, radius * .80)), ...neck], curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'); curve.arcLengthDivisions = 4000;
  const p = curve.getSpacedPoints(count), up = [], last = points[ground.length - 1], along = i => p[Math.min(count, i + 1)].clone().sub(p[Math.max(0, i - 1)]).normalize(), across = (v, t) => v.clone().addScaledVector(t, -v.dot(t)).normalize();
  const lift = p.reduce((best, q, i) => q.distanceTo(last) < p[best].distanceTo(last) ? i : best, 0);   // where the neck leaves the ground
  for (let i = 0; i <= count; i++) up[i] = across(i <= lift ? normalAt(p[i]) : up[i - 1], along(i));
  // The neck turns on its way, so that the head is upright at the end.
  const end = along(count), wanted = across(upright, end), twist = Math.atan2(up[count].clone().cross(wanted).dot(end), up[count].dot(wanted));
  for (let i = lift; i <= count; i++) up[i].applyAxisAngle(along(i), twist * smooth((i - lift) / (count - lift)));
  const track = trackFrom(t => {
    const x = clamp(t) * count, i = Math.min(count - 1, Math.floor(x)), normal = up[i].clone().lerp(up[i + 1], x - i).normalize();
    return { position: p[i].clone().lerp(p[i + 1], x - i).addScaledVector(normal, -radius * .80), normal };
  }, { closed: false, count });
  return { track, lift: lift / count * track.length };
}
// Puts the snake on its track and waits until the plants under it have given way. tail: the length on which it grows thin.
export function laySnake(world, { track, lift }, { radius, tail }) {
  const runner = createRunner(world, track, { radius, segmentLength: .4, slither: 0 }); runner.state.appetite = .06;
  for (let i = 0; i < 90; i++) { const t = 5 + i / 60, near = []; runner.place(0, track.length); runner.draw(t); runner.near(near, .0863); world.stage.update(t, 1 / 60); world.ground.update(t); world.scenery.update({ time: t, dt: 1 / 60, near }); }
  shape(world, runner, { radius, tail, lift });
}
// Gives every ring of the body its own width, and the pattern of the skin the same measure everywhere.
function shape(world, runner, { radius, tail, lift }) {
  const thick = d => radius * (1 - (1 - clamp((runner.track.length - d) / tail)) ** 1.75) ** .92, front = runner.state.head.s, { spine } = runner.actors, get = name => world.parent.getObjectByName(name).geometry;
  const body = get('snake-body'), shade = get('snake-shade'), P = body.getAttribute('position'), M = body.getAttribute('normal'), S = body.getAttribute('skin'), G = shade.getAttribute('position'), K = shade.getAttribute('shade'), ROUND = 27, FLAT = 5, v = V(0, 0, 0), n = V(0, 0, 0);
  const phases = []; let phase = 0; for (let i = spine.length - 1; i >= 0; i--) { if (i < spine.length - 1) phase += (spine[i + 1].s - spine[i].s) / (2.7 * Math.max(radius * .35, thick(front - (spine[i].s + spine[i + 1].s) / 2))); phases[i] = phase; }
  spine.forEach((ring, i) => {
    const { position: foot, normal, forward } = runner.track.frame(ring.s), old = Math.max(1e-6, ring.position.clone().sub(foot).dot(normal)), d = front - ring.s, fresh = Math.max(1e-4, thick(d) * (.84 + .16 * smooth(d / (radius * 3))));
    const was = foot.clone().addScaledVector(normal, old * .80), now = foot.clone().addScaledVector(normal, fresh * .80), slope = (thick(d - .005) - thick(d + .005)) / .01;
    for (let j = 0; j < ROUND; j++) { const at = i * ROUND + j; v.fromBufferAttribute(P, at).sub(was).multiplyScalar(1 / old); if (old < 1e-5) v.copy(normal); n.copy(v).addScaledVector(forward, -slope).multiplyScalar(fresh); v.multiplyScalar(fresh).add(now); P.setXYZ(at, ...v); M.setXYZ(at, ...n); S.setX(at, phases[i]); }
    // The dark strip under the body ends where the neck rises.
    const low = foot.clone().addScaledVector(normal, .003), touch = 1 - smooth((ring.s - lift) / (radius * 2));
    for (let j = 0; j < FLAT; j++) { const at = i * FLAT + j; v.fromBufferAttribute(G, at).sub(low).multiplyScalar(fresh / Math.max(old, 1e-3)).add(low); G.setXYZ(at, ...v); K.setX(at, K.getX(at) * touch); }
  });
  for (const a of [P, M, S, G, K]) a.needsUpdate = true;
}
// The head is larger than in the game, so that the face is still seen when the cover is small. tongue: [length, down, turn, how much higher and how much
// further out it begins]; one that hangs down has to begin at the lips, or else it comes out of the chin.
export function dressHead({ parent }, { size, gaze, tongue: [long, down, turn, higher = 0, further = 0] }) {
  const head = parent.getObjectByName('snake-head'), face = head.children[0], tongue = face.children.find(o => Math.abs(o.position.z - 1.28) < 1e-3);
  head.scale.multiplyScalar(size); repaint(face);
  tongue.visible = true; tongue.scale.set(1.35, 1.35, long); tongue.position.z += .10 + further; tongue.position.y += higher - .03; tongue.rotation.set(rad(down), 0, rad(turn));
  parent.traverse(o => { if (o.material?.name !== 'snake-eyes') return; const probe = { uniforms: {}, vertexShader: '', fragmentShader: '' }; o.material.onBeforeCompile(probe); probe.uniforms.uLook.value.set(...gaze).normalize(); });
}
// In the game the mouth is painted corner by corner. This close it is painted point by point, in the same colours.
function repaint(face) {
  const put = (part, name, colour) => {
    const game = part.material, close = part.material = game.clone(); close.customProgramCacheKey = () => name;
    close.onBeforeCompile = shader => { game.onBeforeCompile(shader);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRise;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRise = normal.y;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRise;').replace('#include <color_fragment>', '#include <color_fragment>\n' + colour); };
  };
  put(face.children[0], 'cover-skull', `if (vSkull.w > .5) { vec3 coat = mix(${light('#ff8451')}, ${light('#ffb07a')}, .55 * smoothstep(0., 1., (vSkull.z - .75) / .8)); float cheek = length(vec3((abs(vSkull.x) - 1.38) * .9, vSkull.y - .06, (vSkull.z - .70) * 1.05));
    coat = mix(coat, ${light('#ff6f73')}, .85 * (1. - smoothstep(0., 1., cheek / .40))); diffuseColor.rgb = mix(coat, ${light('#7c1f33')}, smoothstep(.30, .40, -vRise) * smoothstep(.06, .18, vSkull.z)); }`);
  put(face.children.find(o => o.isGroup).children[0], 'cover-jaw', `{ float wall = 1.14 - .44 * max(0., vSkull.z - .4), brim = pow(abs(vSkull.x) / wall, 3.) + pow(max(0., vSkull.z) / 1.60, 5.), inner = smoothstep(.46, .56, vRise) * (1. - smoothstep(.93, 1.05, brim));
    diffuseColor.rgb = mix(mix(${light('#ffe3b4')}, ${light('#ff6f73')}, .12), ${light('#7c1f33')}, inner); }`);
}
// Takes away the plants that the snake has pressed flat and those for which spare is true. The small speed makes the scenery set each of them anew.
export function weed({ scenery }, spare) { for (const item of scenery.placed) { if (item.press > .12 || spare(item)) item.scale = 0; item.press = 0; item.speed = .0012; } }

/* ---------- Sheets as large as the picture ---------- */
export const screen = new THREE.Camera();
export function sheet(material) { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material); mesh.frustumCulled = false; return mesh; }
// A sheet to draw on, in the measure of a picture that is 1080 high. blur and shadows are not scaled by the browser, so they have to be multiplied by U.
export const U = H / 1080;
export function page() { const c = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d'); c.scale(U, U); return c; }
export function printed(c) { const map = new THREE.CanvasTexture(c.canvas); map.generateMipmaps = false; map.minFilter = THREE.LinearFilter; return map; }
export const SERIF = '900 1px "Noto Serif CJK SC"', LATIN = '600 1px "Avenir Next"';
// A line whose letters are spread evenly over the given width.
export function write(c, { text, size, x, y, width, font }) {
  c.font = font.replace('1px', `${size}px`); const letters = [...text], wide = letters.map(l => c.measureText(l).width), gap = (width - wide.reduce((a, b) => a + b)) / (letters.length - 1);
  letters.forEach((l, i) => { c.fillText(l, x, y); x += wide[i] + gap; });
}
// The first writing only makes the browser load the fonts.
export async function loadFonts(lines) { const c = page(); for (const line of lines) write(c, line); await new Promise(done => setTimeout(done, 120)); }
