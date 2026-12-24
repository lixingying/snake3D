// Worlds, snakes, paths and camera moves for the shots.
const { THREE, renderer, W, H, softPoints } = window.FILM;
export { THREE, renderer, W, H };
export const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
export const ramp = (t, a, b) => clamp((t - a) / (b - a)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, smoother = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const easeOut = (x, p = 3) => 1 - (1 - clamp(x)) ** p, easeIn = (x, p = 3) => clamp(x) ** p;
export const rad = THREE.MathUtils.degToRad;

// A path of places { position, normal } as a track that a snake can follow.
export function trackFrom(place, { closed = true, count = 900 } = {}) {
  const far = [0]; let last = place(0).position;
  const at = t => place(closed ? (t % 1 + 1) % 1 : clamp(t));
  for (let i = 1; i <= count; i++) { const { position } = at(closed ? i / count % 1 : i / count); far.push(far[i - 1] + position.distanceTo(last)); last = position; }
  const length = far[count];
  function when(s) {
    s = closed ? (s % length + length) % length : clamp(s, 0, length - 1e-6);
    let lo = 0, hi = count;
    while (hi - lo > 1) { const mid = lo + hi >> 1; if (far[mid] <= s) lo = mid; else hi = mid; }
    return (lo + (s - far[lo]) / Math.max(1e-9, far[hi] - far[lo])) / count;
  }
  function frame(s) {
    const here = at(when(s)), before = at(when(s - .012)).position, after = at(when(s + .012)).position;
    return { position: here.position.clone(), normal: here.normal.clone(), forward: after.clone().sub(before).normalize() };
  }
  // The frame averaged over a stretch of the track, for a calm camera.
  function calm(s, reach = .3, steps = 9) {
    const position = V(0, 0, 0), normal = V(0, 0, 0), forward = V(0, 0, 0); let total = 0;
    for (let i = 0; i < steps; i++) { const x = i / (steps - 1) * 2 - 1, w = Math.exp(-x * x * 3), f = frame(s + x * reach); position.addScaledVector(f.position, w); normal.addScaledVector(f.normal, w); forward.addScaledVector(f.forward, w); total += w; }
    position.divideScalar(total); normal.normalize(); forward.addScaledVector(normal, -forward.dot(normal)).normalize();
    return { position, normal, forward, right: V(0, 0, 0).crossVectors(forward, normal) };
  }
  return { length, frame, calm, when };
}

// One of the six worlds of the game with its own light, plants and sky.
export function openWorld(mapType, { turn, scene = new THREE.Scene(), density = 1.15, backdrop = true, shadowSize = 4096, centre = [.5, .5], geometry } = {}) {
  const parent = new THREE.Group();
  parent.quaternion.setFromEuler(new THREE.Euler(...(turn || WORLDS[mapType].view.turn).map(rad), 'YXZ')); scene.add(parent); parent.updateMatrixWorld(true);
  const looks = { THREE, renderer, scene, parent, mapType, reducedMotion: false, shadowSize, backdrop };
  const stage = createWorldStage(looks), ground = createWorldSurface({ ...looks, geometry: geometry || createSurfaceGeometry(THREE, mapType) }), scenery = density ? createWorldProps({ ...looks, geometry: ground.geometry, density }) : null;
  stage.resize(W, H, H / 900, centre);
  softPoints(stage.heavens.getObjectByName('stars').material, 9); softPoints(stage.dust.material, 40); softPoints(parent.getObjectByName('sparks').material, 30);
  const snakes = [];
  let last = null;
  const world = { mapType, scene, parent, stage, ground, scenery, snakes, clearings: () => [],
    out: p => p.clone().applyQuaternion(parent.quaternion).add(parent.position), way: d => d.clone().applyQuaternion(parent.quaternion),
    snake(track, { length = 1.7, speed = .8, start = 0, hurry = null, ...rest } = {}) {
      const stroller = createStrollingSnake({ track, length, speed: 1, ...rest }), actors = createClayActors({ THREE, parent, getState: () => stroller.state, frameAt: stroller.frameAt, burst: o => stage.burst(o), ground: !WORLDS[mapType].glass });
      if (start) stroller.stroll(start);
      const snake = { track, stroller, actors, state: stroller.state, speed, get s() { return stroller.state.head.s; }, move(dt, t) { stroller.stroll(dt * (hurry ? hurry(t) : speed)); actors.update(t * 1000); } };
      actors.update(0); snakes.push(snake);
      return snake;
    },
    update(t) {
      const dt = last === null ? 0 : Math.max(0, t - last); last = t;
      const near = world.clearings(t);
      for (const snake of snakes) {
        snake.move(dt, t);
        snake.actors.spine.forEach((ring, i) => { if (i % 4 === 0) near.push({ position: ring.position, reach: .085 }); });
        for (const ahead of [.08, .18]) { const f = snake.track.frame(snake.s + ahead); near.push({ position: f.position.addScaledVector(f.normal, .045), reach: .10 }); }
      }
      stage.update(t, dt); ground.update(t); scenery?.update({ time: t, dt, near });
      return dt;
    } };
  return world;
}
// A place on a parametric surface with its normal.
export const surfacePlace = (point, u, v, side = 1, half = 0) => { const normal = parametricNormal(THREE, point, u, v).multiplyScalar(side); return { position: point(u, v).addScaledVector(normal, half), normal }; };
export const torusPlace = (a, b, R = 1.2, r = .5) => { const k = R + r * Math.cos(b); return { position: V(k * Math.cos(a), k * Math.sin(a), r * Math.sin(b)), normal: V(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)) }; };
// Runs the clock of a shot in even steps, however far apart the frames are.
export function clockwork(update) { let last = -1; return t => { if (t <= last) return; if (last < 0) { update(0); last = 0; } while (t - last > 1 / 45) { last += 1 / 60; update(last); } update(t); last = t; }; }

// Values that pass smoothly through [time, [numbers]] keys.
export function keys(list) {
  const slope = i => { const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)]; return b[0] === a[0] || i === 0 || i === list.length - 1 ? a[1].map(() => 0) : b[1].map((x, k) => (x - a[1][k]) / (b[0] - a[0])); };
  const slopes = list.map((key, i) => key[2] === 'still' ? key[1].map(() => 0) : slope(i));
  return t => {
    if (t <= list[0][0]) return list[0][1]; if (t >= list[list.length - 1][0]) return list[list.length - 1][1];
    let i = 0; while (list[i + 1][0] < t) i++;
    const [a, p] = list[i], [b, q] = list[i + 1], h = b - a, x = (t - a) / h, x2 = x * x, x3 = x2 * x;
    return p.map((_, k) => (2 * x3 - 3 * x2 + 1) * p[k] + (x3 - 2 * x2 + x) * h * slopes[i][k] + (3 * x2 - 2 * x3) * q[k] + (x3 - x2) * h * slopes[i + 1][k]);
  };
}
// A snake whose head and tail are placed by the shot. It is drawn by the game's own code.
export function createRunner(world, track, { radius = .052, segmentLength = .15, ground = true, slither = 1 } = {}) {
  const STEP = .018, nodes = new Map();
  const state = { snake: [], foods: [], portals: [], passages: [], trail: [], head: null, length: 1, segmentLength, radius, foodLifetime: 33, running: true, paused: false, lastClosure: null };
  const node = i => { let n = nodes.get(i); if (!n) nodes.set(i, n = { s: i * STEP }); return n; };
  const actors = createClayActors({ THREE, parent: world.parent, getState: () => state, frameAt: n => n.place || track.frame(n.s), burst: o => world.stage?.burst(o), ground, slither });
  const runner = { state, actors, track, get s() { return state.head.s; },
    place(tail, head) {
      const list = [{ s: tail }];
      for (let i = Math.ceil(tail / STEP + 1e-6); i * STEP < head - 1e-6; i++) list.push(node(i));
      state.head = { s: head }; list.push(state.head); state.trail = list; state.length = head - tail;
    },
    draw(t) { actors.update(t * 1000); },
    near(list, reach = .085) {
      actors.spine.forEach((ring, i) => { if (i % 4 === 0) list.push({ position: ring.position, reach }); });
      for (const ahead of [.08, .18]) { const f = track.frame(state.head.s + ahead); list.push({ position: f.position.addScaledVector(f.normal, .045), reach: .10 }); }
    } };
  return runner;
}

const viewUp = V(0, 1, 0);
// The painted sky turns with the camera when it rolls. dim: 0 night, 1 full sky.
export function rollingSky(world) {
  const material = world.stage.sky.material, turn = { value: new THREE.Vector2(1, 0) };
  material.uniforms.uTurn = turn;
  material.fragmentShader = material.fragmentShader.replace('uniform sampler2D uSky;', 'uniform sampler2D uSky; uniform vec2 uTurn;')
    .replace('texture2D(uSky, uPart.xy + vUv * uPart.zw)', `texture2D(uSky, clamp(.5 + mat2(uTurn.x, uTurn.y, -uTurn.y, uTurn.x) * ((vUv - .5) * vec2(${(W / H).toFixed(4)}, 1.)) / vec2(${(W / H).toFixed(4)}, 1.), .002, .998))`);
  material.needsUpdate = true;
  return angle => turn.value.set(Math.cos(angle), Math.sin(angle));
}
// Eye and target given in the frame of the track, e.g. next to the snake's head.
export const beside = (world, f, [ahead, up, side], [ahead2, up2, side2] = [0, .05, 0]) => {
  const put = (a, u, s) => world.out(f.position.clone().addScaledVector(f.forward, a).addScaledVector(f.normal, u).addScaledVector(f.right, s));
  return { eye: put(ahead, up, side), at: put(ahead2, up2, side2), up: world.way(f.normal) };
};
export const slerp = (a, b, t) => { const p = a.clone().normalize(), q = b.clone().normalize(), angle = p.angleTo(q); if (angle < 1e-4) return p; return p.multiplyScalar(Math.sin((1 - t) * angle) / Math.sin(angle)).addScaledVector(q, Math.sin(t * angle) / Math.sin(angle)); };
// From one view to another. The way to the target shrinks or grows evenly to the eye.
export function between(a, b, k, kLook = k) {
  const at = a.at.clone().lerp(b.at, kLook), wayA = a.eye.clone().sub(a.at), wayB = b.eye.clone().sub(b.at), length = Math.exp(mix(Math.log(wayA.length()), Math.log(wayB.length()), k));
  return { eye: slerp(wayA, wayB, k).multiplyScalar(length).add(at), at, up: slerp(a.up || viewUp, b.up || viewUp, k), fov: mix(a.fov, b.fov, k), aperture: mix(a.aperture || 0, b.aperture || 0, k),
    focus: (a.focus?.isVector3 ? a.focus.clone() : a.at.clone()).lerp(b.focus?.isVector3 ? b.focus : b.at, k), shift: [0, 1].map(i => mix(a.shift?.[i] || 0, b.shift?.[i] || 0, k)) };
}
export const orbit = (at, azimuth, height, distance) => at.clone().add(V(Math.sin(rad(azimuth)) * Math.cos(rad(height)), Math.sin(rad(height)), Math.cos(rad(azimuth)) * Math.cos(rad(height))).multiplyScalar(distance));

// Takes away what would stand between the lens and the thing it looks at, for the whole shot.
export function clearView(world, shot, { from = 0, to = shot.seconds, step = 1 / 15, cone = 8, hold = .92, around = .34, spare = () => false, drop = () => false } = {}) {
  const views = [];
  for (let t = from; t <= to; t += step) { const v = shot.camera(t), focus = v.focus?.isVector3 ? v.focus : v.at; views.push({ eye: v.eye.clone(), way: focus.clone().sub(v.eye) }); }
  let gone = 0;
  for (const item of world.scenery.placed) {
    if (spare(item)) continue;
    const p = world.out(item.position.clone().addScaledVector(item.normal, .07));
    if (drop(item, p) || views.some(({ eye, way }) => { const to = p.clone().sub(eye), far = to.length(); return far < around || far < way.length() * hold && to.angleTo(way) < rad(cone) + Math.atan(.09 / far); })) { item.scale = 0; item.speed = .0012; gone++; }
  }
  shot.cleared = gone;
  return shot;
}
// A closed line of light lying on a world. draw(k => { position, normal }, power)
export function lightLine(world, { count = 260, reach = .085, lift = .016, tint = '#ffcf6e', core = .15, closed = true } = {}) {
  const geometry = new THREE.BufferGeometry(), place = new Float32Array(count * 6), edge = new Float32Array(count * 2), index = [];
  for (let i = 0; i < count; i++) { edge[i * 2] = -1; edge[i * 2 + 1] = 1; const j = (i + 1) % count; if (closed || j) index.push(i * 2, j * 2, i * 2 + 1, i * 2 + 1, j * 2, j * 2 + 1); }
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3)); geometry.setAttribute('edge', new THREE.BufferAttribute(edge, 1)); geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    uniforms: { uTint: { value: new THREE.Color(tint) }, uPower: { value: 0 }, uCore: { value: core } },
    vertexShader: 'attribute float edge; varying float vEdge; void main() { vEdge = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying float vEdge; uniform vec3 uTint; uniform float uPower, uCore; void main() { float d = abs(vEdge), w = fwidth(vEdge);
      gl_FragColor = vec4((mix(uTint, vec3(1.), .62) * smoothstep(uCore + w, uCore - w, d) * 1.25 + uTint * pow(max(0., 1. - d), 3.2) * .62) * uPower, 1.); }` });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; world.parent.add(mesh);
  const spots = [];
  return { mesh, material, spots, draw(at, power, wide = reach) {
    mesh.visible = power > .002; material.uniforms.uPower.value = power; if (!mesh.visible) return;
    for (let i = 0; i < count; i++) spots[i] = at(closed ? i / count : i / (count - 1));
    for (let i = 0; i < count; i++) {
      const { position, normal } = spots[i], way = spots[closed ? (i + 1) % count : Math.min(count - 1, i + 1)].position.clone().sub(spots[closed ? (i + count - 1) % count : Math.max(0, i - 1)].position), side = V(0, 0, 0).crossVectors(normal, way);
      if (side.lengthSq() < 1e-14) side.copy(way); side.normalize();
      const p = position.clone().addScaledVector(normal, lift);
      place.set([p.x - side.x * wide, p.y - side.y * wide, p.z - side.z * wide, p.x + side.x * wide, p.y + side.y * wide, p.z + side.z * wide], i * 6);
    }
    geometry.getAttribute('position').needsUpdate = true;
  } };
}
// A small circle around the unit vector c on a sphere, a little uneven.
export function wobbly(c, radius = 1.2, much = 1) { const a = V(Math.abs(c.x) < .8 ? 1 : 0, Math.abs(c.x) < .8 ? 0 : 1, 0); a.addScaledVector(c, -a.dot(c)).normalize(); const b = V(0, 0, 0).crossVectors(c, a);
  return (angle, turn) => k => { const phi = k * TAU, r = angle * (1 + much * (.13 * Math.sin(3 * phi + turn) + .07 * Math.sin(5 * phi - 1.6 * turn))), normal = c.clone().multiplyScalar(Math.cos(r)).addScaledVector(a, Math.cos(phi) * Math.sin(r)).addScaledVector(b, Math.sin(phi) * Math.sin(r)); return { position: normal.clone().multiplyScalar(radius), normal }; }; }
