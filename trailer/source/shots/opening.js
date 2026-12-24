// The old game on its flat board. Its edges are glued, and the board turns out to be a doughnut.
import { THREE, renderer, W, H, V, TAU, clamp, mix, ramp, smooth, smoother, easeOut, rad, keys, openWorld, createRunner, trackFrom, clockwork } from '../kit.js';
const R = 1.2, r = .5, COLUMNS = 48, ROWS = 20, PACE = 12, LU = TAU * R, LV = TAU * r;
export const TIMES = { right: 3, top: 5, roll: [5.9, 7.95], bend: [7.95, 10], run: 10, bite: 13, end: 14 };

/* ---------- The old snake: one step every twelfth of a second ---------- */
const WAY = 'R'.repeat(44) + 'U'.repeat(16 + 7) + 'L'.repeat(3) + 'U'.repeat(7) + 'R'.repeat(43), STEPS = { R: [1, 0], L: [-1, 0], U: [0, 1], D: [0, -1] };
const wrap = (x, n) => (x % n + n) % n;
export const path = [[12, 4]];
for (const c of WAY) { const [x, y] = path[path.length - 1]; path.push([wrap(x + STEPS[c][0], COLUMNS), wrap(y + STEPS[c][1], ROWS)]); }
const before = [[7, 4], [8, 4], [9, 4], [10, 4], [11, 4]]; // The body when the film begins.
const all = [...before, ...path], cellAt = k => all[k + before.length];
export const meals = [18, 73, 96], lengthAt = k => 5 + meals.filter(m => m <= k).length * 2;
// When each cell goes dark and light again.
const spells = new Map();
for (let k = -before.length; k < path.length; k++) {
  const [x, y] = cellAt(k), key = y * COLUMNS + x; let gone = k + 1;
  while (gone - k < lengthAt(gone)) gone++;
  if (!spells.has(key)) spells.set(key, []);
  spells.get(key).push([k / PACE, gone / PACE]);
}
const cells = new Float32Array(COLUMNS * ROWS * 4), cellMap = new THREE.DataTexture(cells, COLUMNS, ROWS, THREE.RGBAFormat, THREE.FloatType);
cellMap.minFilter = cellMap.magFilter = THREE.NearestFilter;
function lightCells(t) {
  cells.fill(0);
  for (const [key, list] of spells) {
    let on = 0;
    for (const [a, b] of list) if (t >= a) on = Math.max(on, t < b ? 1 - Math.exp(-(t - a) / .022) : Math.exp(-(t - b) / .055));
    cells[key * 4] = on;
  }
  meals.forEach((k, i) => { const [x, y] = cellAt(k), from = i ? meals[i - 1] / PACE + .3 : -1, key = (y * COLUMNS + x) * 4;
    if (t > from && t < k / PACE + .06) cells[key + 1] = Math.min(1, (t - from) * 8) * (t < k / PACE ? 1 : 0) * (.62 + .38 * Math.sign(Math.sin((t - from) * TAU * 2 + 1.4))); });
  cellMap.needsUpdate = true;
}

export default function opening() {
  const world = openWorld('torus', { turn: [-90, 0, 0], density: 1.25 }), { scene, parent, stage, ground, scenery } = world;
  /* ---------- The run around the doughnut ---------- */
  const v0 = 14.5 / ROWS, up0 = (v0 - .5) * TAU, wave = p => up0 + .34 * Math.sin(p * TAU * 3) * Math.sin(p * Math.PI) ** 2 + .10 * Math.sin(p * TAU) ** 2;
  // p: laps from the front, against the direction in which the game counts.
  const spot = (p, b) => { const a = -Math.PI / 2 - p * TAU, k = R + r * Math.cos(b); return { position: V(k * Math.cos(a), k * Math.sin(a), r * Math.sin(b)), normal: V(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)) }; };
  const track = trackFrom(p => spot(p, wave((p % 1 + 1) % 1)), { count: 1600 }), lap = track.length, TAIL = 1.0;
  const runner = createRunner(world, track), T = TIMES, span = T.bite - T.run;
  const headAt = t => { const x = clamp((t - T.run) / span), x2 = x * x, x3 = x2 * x; return (x3 - 2 * x2 + x) * span * 2.0 + (3 * x2 - 2 * x3) * (lap - TAIL) + (x3 - x2) * span * 1.5; };
  // When the head passes each place, for the wake that wakes the world.
  const COUNT = 512, passing = new Float32Array(COUNT * 4), wake = new THREE.DataTexture(passing, COUNT, 1, THREE.RGBAFormat, THREE.FloatType);
  wake.minFilter = wake.magFilter = THREE.LinearFilter; wake.wrapS = THREE.RepeatWrapping;
  { let t = T.run - .02; for (let i = 0; i < COUNT; i++) { const p = (i + .5) / COUNT; while (t < T.end && track.when(headAt(t) + 1e-6) < p && headAt(t) < lap - TAIL - 1e-4) t += .002; const tail = track.when(lap - TAIL), behind = T.run + .02 + Math.max(0, tail - p) * lap / 1.5; passing.set([Math.min(behind, t), wave(p), 0, 1], i * 4); } wake.needsUpdate = true; }
  const SPREAD = 1.75;
  const arrival = (p, b) => { const x = ((p % 1 + 1) % 1) * COUNT - .5, i = wrap(Math.floor(x), COUNT), f = x - Math.floor(x), j = (i + 1) % COUNT, at = mix(passing[i * 4], passing[j * 4], Math.abs(passing[i * 4] - passing[j * 4]) > .5 ? Math.round(f) : f), way = passing[i * 4 + 1];
    let d = b - way; d = Math.abs(d - TAU * Math.round(d / TAU)); return at + d * r / SPREAD; };

  /* ---------- The board ---------- */
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 480, 200), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, toneMapped: false, uniforms: { uCells: { value: cellMap }, uWake: { value: wake }, uRoll: { value: 0 }, uBend: { value: 0 }, uTime: { value: 0 }, uOut: { value: 0 }, uSides: { value: 0 }, uEnds: { value: 0 }, uShow: { value: 0 }, uSun: { value: V(-3.2, 5.6, 4.6).normalize() }, uFlash: { value: 0 } },
    vertexShader: `uniform float uRoll, uBend, uOut; varying vec2 vUv; varying vec3 vN, vP; const float R = ${R.toFixed(3)}, r = ${r.toFixed(3)}, PI = 3.14159265;
      void main() { vUv = uv; float X = (uv.x - .5) * 2. * PI * R, Y = (uv.y - .5) * 2. * PI * r;
        float k = max(uRoll, 1e-4) / r, q = max(uBend, 1e-4) / R, th = Y * k, ph = X * q;
        // Rolled up towards the viewer, then bent the same way, until the ends meet in front.
        float y = sin(th) / k, z = (1. - cos(th)) / k - r; vec3 n = vec3(0., sin(th), -cos(th));
        vec3 centre = vec3(sin(ph) / q, 0., (1. - cos(ph)) / q), inward = vec3(-sin(ph), 0., cos(ph));
        vec3 p = centre + inward * z + vec3(0., y, 0.); n = vec3(0., n.y, 0.) + inward * n.z;
        p.z -= R; p += n * uOut; vN = n; vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform sampler2D uCells, uWake; uniform float uTime, uSides, uEnds, uShow, uRoll, uFlash; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN, vP;
      const vec2 GRID = vec2(${COLUMNS}., ${ROWS}.); const float TAU = 6.2831853;
      vec2 lit(vec2 g) { vec2 c = floor(g), f = abs(fract(g) - .5); vec4 s = texture2D(uCells, (mod(c, GRID) + .5) / GRID); float w = max(fwidth(g.x), .004);
        float block = 1. - smoothstep(-w, w, length(max(f - .37, 0.)) - .075), d = length(fract(g) - .5), dot_ = (1. - smoothstep(.36 - w, .36 + w, d)) * smoothstep(.12 - w, .12 + w, d);
        return vec2(block * s.r, max(dot_, 0.) * s.g); }
      void main() {
        vec2 g = vUv * GRID, inside = fract(g) - .5; vec2 cell = (floor(g) + .5) / GRID;
        // Woken cell by cell: each opens from its middle once the snake's wake arrives.
        vec4 w = texture2D(uWake, vec2(cell.x, .5)); float around = (cell.y - .5) * TAU - w.y; around = abs(around - TAU * floor(around / TAU + .5));
        float age = uTime - (w.x + around * ${r.toFixed(3)} / ${SPREAD.toFixed(3)}) - .07 * fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453), hole = clamp(age / .20, 0., 1.);
        float rim = max(abs(inside.x), abs(inside.y)); if (rim < hole * .53) discard;
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : 1.); vec3 toEye = normalize(cameraPosition - vP); if (dot(n, toEye) < 0.) n = -n;
        vec2 on = lit(g), fall = lit(g + vec2(-.16, .20));
        float ink = max(on.x, on.y), shade = max(fall.x, fall.y) * (1. - ink);
        vec3 glass = mix(vec3(.665, .735, .505), vec3(.545, .630, .430), smoothstep(0., 1., length((vUv - vec2(.40, .62)) * vec2(1.1, .8))));
        float lines = smoothstep(.40, .47, max(abs(inside.x), abs(inside.y))); glass *= 1. - .035 * (1. - lines);
        vec3 c = mix(glass, glass * .72, shade * .85); c = mix(c, vec3(.135, .165, .115), ink * .94);
        float day = .5 + .5 * dot(n, uSun); c *= mix(1., .52 + .56 * day, smoothstep(0., .35, uRoll));
        c += vec3(.9, 1., .85) * .16 * pow(max(0., dot(reflect(-uSun, n), toEye)), 22.) * smoothstep(0., .3, uRoll);
        // The two pairs of edges that belong together, each in its own colour, as in the drawings of topologists.
        vec2 off = min(vUv, 1. - vUv) * vec2(${LU.toFixed(3)}, ${LV.toFixed(3)}); vec3 aqua = vec3(.30, .95, 1.), coral = vec3(1., .47, .26);
        c = mix(c, aqua, clamp(uSides * (smoothstep(.040, .026, off.x) + .55 * exp(-off.x * 9.)), 0., 1.));
        c = mix(c, coral, clamp(uEnds * (smoothstep(.040, .026, off.y) + .55 * exp(-off.y * 9.)), 0., 1.));
        c += aqua * uSides * .8 * smoothstep(.040, .0, off.x) + coral * uEnds * .8 * smoothstep(.040, .0, off.y);
        c += vec3(1., .86, .50) * smoothstep(.09, .0, abs(age)) * .75 + uFlash * vec3(1., .95, .8);
        gl_FragColor = vec4(mix(vec3(.051, .071, .188), c, uShow), 1.); }`,
  }));
  board.frustumCulled = false; scene.add(board);

  /* ---------- Night first, then the sky of the lagoon ---------- */
  const dawn = { value: 0 }, skyMaterial = stage.sky.material; skyMaterial.uniforms.uDawn = dawn;
  skyMaterial.fragmentShader = skyMaterial.fragmentShader.replace('uniform sampler2D uSky;', 'uniform sampler2D uSky; uniform float uDawn;').replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
    vec2 q = vUv - vec2(.5, .52); vec3 night = mix(vec3(.098, .125, .290), vec3(.040, .055, .150), smoothstep(.0, .75, length(q * vec2(1.25, 1.)))); gl_FragColor.rgb = mix(night, gl_FragColor.rgb, uDawn);`);
  const starDim = { value: 0 }, stars = stage.heavens.getObjectByName('stars').material; stars.uniforms.uDim = starDim; stars.fragmentShader = stars.fragmentShader.replace('void main() {', 'uniform float uDim; void main() {').replace(/}\s*$/, ' gl_FragColor *= uDim; }');
  const dustDim = { value: 0 }, dust = stage.dust.material; dust.uniforms.uDim = dustDim; dust.fragmentShader = dust.fragmentShader.replace('void main() {', 'uniform float uDim; void main() {').replace(/}\s*$/, ' gl_FragColor *= uDim; }');

  for (const item of scenery.placed) { const { x, y, z } = item.position, a = Math.atan2(y, x), b = Math.atan2(z, Math.hypot(x, y) - R); item.full = item.scale; item.wakes = arrival((-Math.PI / 2 - a) / TAU, b) + .04 + .16 * item.wait; item.scale = 1e-3; item.speed = .002; }
  const pop = x => x <= 0 ? 0 : 1 - Math.exp(-7.5 * x) * Math.cos(15 * x);
  parent.visible = false;

  const orbit = keys([ // azimuth, height of the eye, distance, where it looks (x, y, z), lens
    [0, [-30, -38, 2.5, -1.75, -.80, -1.7, 30]], [1.0, [-22, -30, 3.6, -.30, -.70, -1.7, 30]], [2.45, [0, 0, 10.2, 0, -.42, -1.7, 30], 'still'], [5.7, [0, 0, 10.0, 0, -.42, -1.7, 30], 'still'], [7.9, [0, 27, 9.5, 0, -.30, -1.25, 30]], [10, [6, 33, 6.0, 0, -.18, .10, 30]],
    [10.6, [-14, 27, 3.7, -.30, .06, .45, 32]], [11.3, [-88, 25, 3.45, -.42, .10, -.05, 33]], [12.1, [-190, 30, 4.3, .10, .02, -.10, 32]], [12.9, [-262, 46, 5.9, 0, -.03, 0, 30]], [13.5, [-290, 55, 6.6, 0, 0, 0, 28.5]], [14.1, [-300, 57.7, 6.73, 0, 0, 0, 28]]]);
  let last = null, burstDone = false, bitten = false;
  const near = [];
  const advance = clockwork(t => {
    const dt = last === null ? 0 : Math.max(0, t - last); last = t;
    lightCells(t);
    const u = board.material.uniforms; u.uTime.value = t; u.uShow.value = smooth(ramp(t, .15, 1.1));
    u.uRoll.value = smoother(ramp(t, ...T.roll)); u.uBend.value = smoother(ramp(t, ...T.bend));
    const beat = (at, width) => Math.exp(-(((t - at) / width) ** 2));
    u.uSides.value = clamp(.95 * smooth(ramp(t, T.right - .55, T.right - .05)) * (1 - smooth(ramp(t, T.right + .5, T.right + 1.2))) + .95 * smooth(ramp(t, 8.0, 8.5)) * (1 - smooth(ramp(t, 10.0, 10.25))));
    u.uEnds.value = clamp(.95 * smooth(ramp(t, T.top - .55, T.top - .05)) * (1 - smooth(ramp(t, T.top + .35, T.top + .75))) + .95 * smooth(ramp(t, 5.9, 6.3)) * (1 - smooth(ramp(t, 8.0, 8.35))));
    u.uFlash.value = .20 * beat(T.run, .07); u.uOut.value = .012 * ramp(t, 9.9, 10);
    if (t >= T.run - .001) {
      parent.visible = true; const head = headAt(t);
      if (t >= T.bite && !bitten) { bitten = true; runner.state.running = false; runner.state.lastClosure = { nontrivial: true }; }
      runner.place(-TAIL, Math.min(lap - TAIL, head)); runner.state.appetite = .9 * smooth(ramp(t, T.bite - .5, T.bite - .1)); runner.draw(t);
      if (!burstDone) { burstDone = true; for (let i = 0; i < 6; i++) { const f = track.frame(-TAIL * i / 5); stage.burst({ position: f.position, normal: f.normal, colors: ['#fff4cf', '#c9e08a', '#7df0e0', '#ff8451'], count: 12, speed: .9, size: .085, spread: 1.2, life: .8 }); } }
      near.length = 0; runner.near(near);
      for (const item of scenery.placed) if (t > item.wakes - .02 && t < item.wakes + 1.4) { item.scale = Math.max(1e-3, item.full * pop(t - item.wakes)); if (Math.abs(item.speed) < .0011) item.speed = .0012; }
      dawn.value = smooth(ramp(t, 10, 11.9)); starDim.value = dustDim.value = dawn.value;
      stage.update(t, dt); ground.update(t); scenery.update({ time: t, dt, near });
    }
    board.visible = t < 13.2;
  });
  return { seconds: T.end, scene, advance, look: t => ({ bloom: mix(.10, .13, ramp(t, 10, 11)), vignette: .24, grain: .014, fade: 1 - smooth(ramp(t, 0, .5)) }),
    camera(t) {
      const [az, height, distance, x, y, z, fov] = orbit(t), a = rad(az), e = rad(height), at = V(x, y, z);
      const eye = at.clone().add(V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(distance));
      const close = smooth(ramp(t, 10, 10.7)) * (1 - smooth(ramp(t, 11.6, 12.8))), focus = t > T.run ? world.out(track.frame(headAt(t)).position) : at;
      return { eye, at, fov, aperture: .012 + .030 * close + .030 * (1 - smooth(ramp(t, .6, 2.2))), focus: at.clone().lerp(focus, close), xray: false };
    } };
}
