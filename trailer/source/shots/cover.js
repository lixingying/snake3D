// The cover of the film. Half of the doughnut is still the old screen with its square snake,
// the other half is already a world, and the snake is about to bite its own tail.
import { THREE, W, H, V, TAU, clamp, ramp, smooth, rad, openWorld, createRunner, trackFrom, orbit } from '../kit.js';
const R = 1.2, r = .5, COLUMNS = 24, ROWS = 10, FINE = 2, FC = COLUMNS * FINE, FR = ROWS * FINE;   // FC × FR small squares, FINE × FINE of them to a square
const SPIN = 270, START = -Math.PI / 2 + rad(13), SHIFT = rad(-10);   // which side of the world is in front, where the snake bites, and how far the rows lean to the viewer
const ROW = 7, CHANGE = .5;   // the row of the old snake, and how far round it reaches
const MATTE = window.FILM.number('matte', 0) > 0;   // the same picture in white on black, so that the title can stand behind the snake
const lapOf = x => (x % 1 + 1) % 1, turnOf = x => x - Math.round(x), noise = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
// p: laps from the bite, first to the left; b: the angle around the tube, 0 outside, a quarter turn on top.
const spot = (p, b, up = 0) => {
  const a = START - rad(SPIN) - p * TAU, k = R + r * Math.cos(b), normal = V(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b));
  return { position: V(k * Math.cos(a), k * Math.sin(a), r * Math.sin(b)).addScaledVector(normal, up), normal, along: V(Math.sin(a), -Math.cos(a), 0), across: V(-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)) };
};
const middle = (j, rows = ROWS) => ((j + .5) / rows - .5) * TAU + SHIFT;

/* ---------- Letters of the old screen ---------- */
const LETTERS = {
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'], N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'], A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'], O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'], C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'], ' ': Array(7).fill('.....'),
};
const WORDS = ['SNAKE ON', 'SURFACES'], TW = 47, TH = 16, DOT = .019, WORDS_AT = [.094, rad(43)];
function words() {
  const data = new Uint8Array(TW * TH * 4), map = new THREE.DataTexture(data, TW, TH, THREE.RGBAFormat); map.minFilter = map.magFilter = THREE.NearestFilter;
  WORDS.forEach((word, k) => [...word].forEach((letter, i) => LETTERS[letter].forEach((line, y) => [...line].forEach((sign, x) => { if (sign === '#') data[((TH - 1 - y - k * 9) * TW + i * 6 + x) * 4] = 255; }))));
  map.needsUpdate = true; return map;
}
// A square with round edges, fine enough to be bent.
function tile(width, depth, thick, edge) {
  const g = new THREE.BoxGeometry(1, 1, 1, 14, 14, 4), P = g.getAttribute('position'), M = g.getAttribute('normal'), e = [edge, edge, Math.min(edge, thick / 2)], half = [width / 2 - edge, depth / 2 - edge, Math.max(1e-4, thick / 2 - e[2])];
  for (let i = 0; i < P.count; i++) {
    const q = [P.getX(i), P.getY(i), P.getZ(i)].map((x, k) => { const out = x * 2 * (half[k] + e[k]); return [clamp(out, -half[k], half[k]), out]; }), d = V(...q.map(([a, b], k) => (b - a) / e[k]));
    if (d.lengthSq() < 1e-9) d.set(M.getX(i), M.getY(i), M.getZ(i)); d.normalize();
    P.setXYZ(i, ...q.map(([a], k) => a + d.getComponent(k) * e[k])); M.setXYZ(i, d.x, d.y, d.z);
  }
  return g;
}

export default function cover() {
  const world = openWorld('torus', { turn: [-90, 0, SPIN], density: 1.25 }), { scene, parent, stage, ground, scenery } = world;
  const height = p => { const x = ramp(lapOf(p), CHANGE, 1); return middle(ROW) + .22 * Math.sin(x * TAU * 1.5) * Math.sin(x * Math.PI); };
  const track = trackFrom(p => spot(p, height(p)), { count: 1600 }), lap = track.length;
  const at = p => { let lo = 0, hi = lap; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (track.when(mid) < p) lo = mid; else hi = mid; } return lo; };
  const runner = createRunner(world, track, { radius: .19, segmentLength: .42, slither: .5 });
  // The camera: above the tail, so that the hole of the doughnut and the whole ring of the snake are seen.
  const centre = V(0, 0, .2), viewpoint = orbit(centre, 0, 34, 3.2);

  /* ---------- The old screen ---------- */
  // It comes off in small squares. In front the edge is set by hand: for each row of small squares, counted from below, the first one that is still there.
  const EDGE = [2, 2, 2, 2, 2, 2, 2, 2, 3, 1, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0], isFront = c => { const p = lapOf((c + .5) / FC); return p < .25 || p > .75; };
  const away = (c, j) => isFront(c) ? EDGE[j] - (c > FC / 2 ? c - FC : c) : c - CHANGE * FC + 1 - Math.abs(turnOf((middle(j, FR) - height(lapOf((c + .5) / FC))) / TAU)) * FR * .32 + (noise(c + 3, j) - .5) * 2.6;
  const old = Array.from({ length: CHANGE * COLUMNS - 1 }, (_, i) => i + 1), owned = (c, j) => Math.floor(j / FINE) === ROW && old.includes(Math.floor(c / FINE));
  const cells = new Float32Array(FC * FR * 4), cellMap = new THREE.DataTexture(cells, FC, FR, THREE.RGBAFormat, THREE.FloatType); cellMap.minFilter = cellMap.magFilter = THREE.NearestFilter;
  for (let j = 0; j < FR; j++) for (let c = 0; c < FC; c++) cells.set([away(c, j) > 0 && !owned(c, j) ? 1 : 0, noise(j, c), 0, 1], (j * FC + c) * 4);
  cellMap.needsUpdate = true;
  const size = [TW * DOT / (TAU * (R + r * .97)), TH * DOT / (TAU * r)], skin = new THREE.PlaneGeometry(1, 1, 480, 200), P = skin.getAttribute('position'), M = skin.getAttribute('normal'), U = skin.getAttribute('uv');
  for (let i = 0; i < P.count; i++) { const { position, normal } = spot(U.getX(i), (U.getY(i) - .5) * TAU, .016); P.setXYZ(i, ...position); M.setXYZ(i, ...normal); }
  const glass = new THREE.MeshStandardMaterial({ color: '#b2d074', roughness: .62, side: THREE.DoubleSide, emissive: '#6e9a34', emissiveIntensity: .42 });
  glass.onBeforeCompile = shader => {
    shader.uniforms.uCells = { value: cellMap }; shader.uniforms.uWords = { value: words() };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vAt; uniform sampler2D uCells, uWords;
      float word(vec2 at) {
        vec2 t = vec2(${WORDS_AT[0].toFixed(5)} - at.x, at.y - ${(.5 + WORDS_AT[1] / TAU).toFixed(5)}) / vec2(${size[0].toFixed(5)}, ${size[1].toFixed(5)}) + .5; if (t.x < 0. || t.x > 1. || t.y < 0. || t.y > 1.) return 0.;
        vec2 g = t * vec2(${TW}., ${TH}.), f = abs(fract(g) - .5); float w = max(fwidth(g.x) * .7, .02); return texture2D(uWords, (floor(g) + .5) / vec2(${TW}., ${TH}.)).r * (1. - smoothstep(.465 - w, .465 + w, max(f.x, f.y)));
      }`)
      .replace('#include <color_fragment>', `
        const vec2 GRID = vec2(${FC}., ${FR}.); vec2 g = vec2(vAt.x, fract(vAt.y - ${(SHIFT / TAU).toFixed(5)} + 1.)) * GRID, inside = fract(g) - .5, wide = fwidth(g); vec4 cell = texture2D(uCells, (floor(g) + .5) / GRID); if (cell.r > .5) discard;
        float line = max(smoothstep(.48 - wide.x, .5 - wide.x * .3, abs(inside.x)), smoothstep(.48 - wide.y, .5 - wide.y * .3, abs(inside.y))); diffuseColor.rgb *= (1. - .16 * line) * (.975 + .05 * cell.g);
        float ink = word(vAt), under = word(vAt + vec2(-.0020, .0046)); diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .28 * under), vec3(.0105, .0165, .0080), ink * .96);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= (1. - .95 * ink) * (1. - .28 * under);');
  };
  const board = new THREE.Mesh(skin, glass); board.receiveShadow = true; board.frustumCulled = false; parent.add(board);

  // The squares of the old snake lie on the glass and bend with it.
  const CELL = [TAU * R / COLUMNS, TAU * r / ROWS], THICK = .026, dark = new THREE.MeshLambertMaterial({ color: '#27301f', toneMapped: false });
  for (const c of old) {
    const g = tile(CELL[0] * .82, CELL[1] * .82, THICK, .012), X = g.getAttribute('position'), K = g.getAttribute('normal');
    for (let i = 0; i < X.count; i++) {
      const s = spot((c + .5) / COLUMNS + X.getX(i) / (TAU * R), middle(ROW) + X.getY(i) / r, .022 + X.getZ(i) + THICK / 2); X.setXYZ(i, ...s.position);
      K.setXYZ(i, ...V(0, 0, 0).addScaledVector(s.along, K.getX(i)).addScaledVector(s.across, K.getY(i)).addScaledVector(s.normal, K.getZ(i)).normalize());
    }
    const mesh = new THREE.Mesh(g, dark); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; parent.add(mesh);
  }

  // What has come off floats over the world: the further from the edge, the higher, the smaller, and the fewer. In front it is placed by hand.
  const loose = [{ c: .1, j: 12, lift: .05, twist: .22, size: .98 }, { c: -2.3, j: 11.4, lift: .22, twist: 1, size: .78 }, { c: -4.9, j: 11.2, lift: .38, twist: .9, size: .58, facing: true }], FAR = 8;
  for (let j = 0; j < FR; j++) for (let c = 0; c < FC; c++) {
    const n = away(c, j), q = (n - .5) / FAR; if (isFront(c) || n <= 0 || n > FAR || owned(c, j) || Math.abs(j - ROW * FINE) < 4) continue;
    if (noise(c * 3 + 1, j * 5 + 2) < .8 * (1 - q) ** 2.4) loose.push({ c, j, lift: .03 + .55 * q ** 1.15, twist: q * 3.2 * (.4 + noise(c, j + 5)), size: 1 - .62 * q, blown: .6 * q ** 1.6 });
  }
  const flock = new THREE.InstancedMesh(tile(CELL[0] * .90 / FINE, CELL[1] * .90 / FINE, .030, .009), new THREE.MeshStandardMaterial({ color: '#9cae4c', roughness: .55, emissive: '#6e9a34', emissiveIntensity: .12 }), loose.length);
  const m = new THREE.Matrix4(), turn = new THREE.Quaternion(), more = new THREE.Quaternion(), home = parent.quaternion.clone().invert(), wind = V(.5, .35, .1).applyQuaternion(home);
  const viewer = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(viewpoint, centre, V(0, 1, 0))).premultiply(home);
  loose.forEach(({ c, j, lift, twist, size, blown = 0, facing }, i) => {
    const s = spot((c + .5) / FC, middle(j, FR), lift); turn.setFromRotationMatrix(m.makeBasis(s.along, s.across.clone().negate(), s.normal)); if (m.determinant() < 0) turn.setFromRotationMatrix(m.makeBasis(s.along, s.across, s.normal)); if (facing) turn.copy(viewer);
    more.setFromAxisAngle(V(noise(c, j) - .5, noise(j, c) - .5, noise(c + 9, j) - .5).normalize(), twist);
    flock.setMatrixAt(i, m.compose(s.position.addScaledVector(wind, blown), turn.multiply(more), V(1, 1, 1).multiplyScalar(size)));
  });
  flock.castShadow = flock.receiveShadow = true; flock.frustumCulled = false; parent.add(flock);

  // Plants only stand where the world is awake.
  for (const item of scenery.placed) {
    const { x, y, z } = item.position, p = lapOf((START - rad(SPIN) - Math.atan2(y, x)) / TAU), b = Math.atan2(z, Math.hypot(x, y) - R), c = p * FC, j = Math.floor(lapOf((b - SHIFT) / TAU + .5) * FR);
    const n = p < .25 || p > .75 ? EDGE[j] - (p > .75 ? c - FC : c) : c - CHANGE * FC - 1.5; item.scale = Math.max(1e-3, item.scale * 1.25 * smooth(ramp(n, .4, 1.2))); item.speed = .0012;
  }

  /* ---------- Sky: a glow behind the snake, and deep space in the hole ---------- */
  const sky = stage.sky.material; sky.uniforms.uAspect = { value: W / H }; stage.dust.visible = false;
  sky.fragmentShader = `${WORLD_NOISE_GLSL} varying vec2 vUv; uniform float uAspect; void main() {
    vec2 q = (vUv - .5) * vec2(uAspect, 1.), c = (vUv - vec2(.55, .45)) * vec2(uAspect, 1.), hole = (vUv - vec2(.475, .42)) * vec2(uAspect * .62, 1.);
    float a = wFbm(vec3(q * 1.15 + 4., 1.), 5).x, b = wFbm(vec3(q * 2.1 + a * 1.6 + 9., 2.), 5).x, far = length(c * vec2(.80, 1.15));
    vec3 s = mix(vec3(.150, .190, .460), vec3(.030, .042, .130), smoothstep(.0, .95, far));
    s += vec3(.26, .15, .50) * smoothstep(.42, .78, a) * .45 + vec3(.05, .28, .42) * smoothstep(.50, .80, b) * .45;
    s += vec3(.95, .42, .30) * .34 * exp(-pow(max(0., (vUv.y + .10) * 2.6), 2.));
    s += vec3(.30, .42, .95) * .42 * exp(-far * far * 6.);
    s *= 1. - .72 * (1. - smoothstep(.04, .22, length(hole)));
    gl_FragColor = vec4(s, 1.); gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.; }`; sky.needsUpdate = true;

  /* ---------- One moment, held still ---------- */
  const near = [], head = lap * .99, from = at(CHANGE - .02);
  for (let k = 0; k < 90; k++) {
    const t = 5 + k / 60; runner.state.appetite = .8; runner.place(from, head); runner.draw(t); near.length = 0; runner.near(near, .085 * .19 / .052);
    stage.update(t, 1 / 60); ground.update(t); scenery.update({ time: t, dt: 1 / 60, near });
  }
  // The snake lifts its head and looks at the viewer.
  const face = parent.getObjectByName('snake-head').children[0]; face.rotation.y += rad(20); face.rotation.x += rad(-17);
  // In the game the mouth is painted corner by corner. This close it is painted point by point, with the same colours.
  const hex = c => { const k = new THREE.Color(c); return `vec3(${[k.r, k.g, k.b].map(x => x.toFixed(4)).join(', ')})`; }, skull = face.children[0], jaw = face.children.find(o => o.isGroup).children[0];
  const repaint = (part, name, colour) => {
    const game = part.material, close = part.material = game.clone(); close.customProgramCacheKey = () => name;
    close.onBeforeCompile = shader => {
      game.onBeforeCompile(shader);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRise;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRise = normal.y;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRise;').replace('#include <color_fragment>', '#include <color_fragment>\n' + colour);
    };
  };
  repaint(skull, 'cover-skull', `if (vSkull.w > .5) {
    vec3 coat = mix(${hex('#ff8451')}, ${hex('#ffb07a')}, .55 * smoothstep(0., 1., (vSkull.z - .75) / .8)); float cheek = length(vec3((abs(vSkull.x) - 1.38) * .9, vSkull.y - .06, (vSkull.z - .70) * 1.05));
    coat = mix(coat, ${hex('#ff6f73')}, .85 * (1. - smoothstep(0., 1., cheek / .40))); diffuseColor.rgb = mix(coat, ${hex('#7c1f33')}, smoothstep(.30, .40, -vRise) * smoothstep(.06, .18, vSkull.z)); }`);
  repaint(jaw, 'cover-jaw', `{
    float wall = 1.14 - .44 * max(0., vSkull.z - .4), brim = pow(abs(vSkull.x) / wall, 3.) + pow(max(0., vSkull.z) / 1.60, 5.), inner = smoothstep(.46, .56, vRise) * (1. - smoothstep(.93, 1.05, brim));
    diffuseColor.rgb = mix(mix(${hex('#ffe3b4')}, ${hex('#ff6f73')}, .12), ${hex('#7c1f33')}, inner); }`);

  if (MATTE) { scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, side: THREE.DoubleSide }); stage.sky.visible = stage.heavens.visible = false; parent.traverse(o => { if (o.name === 'snake-shade' || o.name === 'sparks') o.visible = false; }); }
  const nose = world.out(track.frame(head).position);
  return { seconds: 1, scene, world, runner, advance() {}, look: MATTE ? { bloom: 0, vignette: 0, grain: 0 } : { bloom: .12, vignette: .20, grain: .006 },
    camera: () => ({ eye: viewpoint, at: centre, up: V(0, 1, 0), fov: 50, aperture: .012, focus: nose, shift: [0, -.215], xray: false }) };
}
