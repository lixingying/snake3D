/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// A closed track on each surface for the snakes of the home page. They only
// stroll: no rules, no food. frame(s) is the place after a distance s.
function createSnakeTrack({ THREE, mapType, towards }) {
  const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const across = axis => { const e = V(Math.abs(axis.x) < .8 ? 1 : 0, Math.abs(axis.x) < .8 ? 0 : 1, 0); return e.addScaledVector(axis, -e.dot(axis)).normalize(); };
  // A small circle around an axis of the unit sphere, slightly wavy.
  const round = (axis, angle, wave) => { const a = across(axis), b = V(0, 0, 0).crossVectors(axis, a); return t => {
    const r = angle + wave * Math.sin(t * TAU * 3); return axis.clone().multiplyScalar(Math.cos(r)).addScaledVector(a, Math.cos(t * TAU) * Math.sin(r)).addScaledVector(b, Math.sin(t * TAU) * Math.sin(r)); }; };
  const parametric = (point, path, half = 0) => t => { const [u, v, side = 1] = path(t), normal = parametricNormal(THREE, point, u, v).multiplyScalar(side); return { position: point(u, v).addScaledVector(normal, half), normal }; };

  const place = {
    ring: () => t => ({ position: V(Math.cos(t * TAU) * .46, 0, -Math.sin(t * TAU) * .46), normal: V(0, 1, 0) }),
    sphere: () => { const at = round(towards, .62, .10); return t => { const normal = at(t); return { position: normal.clone().multiplyScalar(1.2), normal }; }; },
    torus: () => t => { const a = t * TAU, b = (.25 + .07 * Math.sin(a * 3)) * TAU, r = 1.2 + .5 * Math.cos(b);
      return { position: V(r * Math.cos(a), r * Math.sin(a), .5 * Math.sin(b)), normal: V(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)) }; },
    // Around one hole and then around the other.
    genus2: () => t => {
      const a = t * 2 * TAU, turn = t < .5 ? -1 : 1, p = V(turn * .58 * (1 - Math.cos(a)), .58 * Math.sin(a), .32);
      for (let i = 0; i < 6; i++) { const g = doubleTorus.gradient(THREE, p.x, p.y, p.z); p.addScaledVector(g, -doubleTorus.value(p.x, p.y, p.z) / g.lengthSq()); }
      return { position: p, normal: doubleTorus.gradient(THREE, p.x, p.y, p.z).normalize() };
    },
    // Both twisted surfaces need two laps to come home on the same side.
    mobius: () => parametric((u, v) => mobiusPoint(THREE, u, v), t => [2 * t, .5 + .13 * Math.sin(t * TAU * 5)], MOBIUS_HALF_THICKNESS),
    // One lap on the glass and one inside it, always with the back to the viewer.
    // At the rim the glass turns inside out, and with it the side that can be
    // seen: the snake winds half around the bottle to get there.
    klein: () => {
      const RIM = .75, BEND = .18, point = (u, v) => kleinPoint(THREE, u, v), inside = u => Math.min(1 - 2e-4, Math.max(2e-4, u));
      return parametric(point, t => {
        const lap = t < .5 ? 0 : 1, u = inside(2 * t - lap), past = u > RIM, near = past ? Math.max(u, RIM + .003) : Math.min(u, RIM - .003); // No side faces anyone on the rim itself.
        const facing = v => parametricNormal(THREE, point, near, v).dot(towards), seen = Math.atan2(facing(.25) - facing(.75), facing(0) - facing(.5)) / TAU + past * .5;
        return [u, (seen + .5 * THREE.MathUtils.smoothstep(u, RIM - BEND, RIM + BEND) + lap * .5 + 2) % 1, 1 - 2 * lap];
      });
    },
    projective: () => {
      const at = round(V(.59, .38, .71).normalize(), .36, .04); // In full view of the opening camera.
      return t => { const p = at(t), f = crossCapFrame(THREE, p, at(t + 1e-3).sub(p), 1.35); return { position: f.position, normal: f.normal }; };
    },
  }[mapType]();

  // Distances along the track, to move at an even pace.
  const COUNT = 480, far = [0];
  for (let i = 1, last = place(0).position; i <= COUNT; i++) { const { position } = place(i / COUNT % 1); far.push(far[i - 1] + position.distanceTo(last)); last = position; }
  const length = far[COUNT];
  function when(s) {
    s = (s % length + length) % length;
    let lo = 0, hi = COUNT;
    while (hi - lo > 1) { const mid = lo + hi >> 1; if (far[mid] <= s) lo = mid; else hi = mid; }
    return (lo + (s - far[lo]) / (far[hi] - far[lo])) / COUNT;
  }
  function frame(s) {
    const here = place(when(s)), before = place(when(s - .02)).position, after = place(when(s + .02)).position;
    return { ...here, forward: after.sub(before).normalize() };
  }
  return { length, frame };
}

// The least a snake needs to be drawn by clay-actors.js.
function createStrollingSnake({ track, length, speed, radius = .052, segmentLength = .15 }) {
  const STEP = .018, nodes = Array.from({ length: Math.ceil(length / STEP) }, (_, i) => ({ s: i * STEP }));
  const state = { snake: [], foods: [], portals: [], passages: [], trail: nodes, head: null, length, segmentLength, radius, foodLifetime: 33, running: true, paused: false, lastClosure: null };
  let s = length;
  function stroll(dt, hurry = 1) {
    s += speed * hurry * dt;
    while (nodes[nodes.length - 1].s + STEP < s) nodes.push({ s: nodes[nodes.length - 1].s + STEP });
    while (nodes.length > 2 && nodes[1].s < s - length) nodes.shift();
    state.head = { s }; state.trail = [...nodes, state.head];
  }
  stroll(0);
  return { state, stroll, frameAt: node => track.frame(node.s) };
}

// Six worlds afloat in the sky of the home page. One renderer draws them in
// turns, and each picture is copied to the 2D canvas that belongs to the card.
function createWorldGallery({ THREE, holders, emblem = null, onIcons = () => {} }) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Finished pictures are handed over to the page. Copying them, as older browsers must, takes far longer.
  const handover = typeof OffscreenCanvas === 'function' && !!new OffscreenCanvas(1, 1).getContext('webgl2')?.canvas.transferToImageBitmap;
  const renderer = new THREE.WebGLRenderer({ canvas: handover ? new OffscreenCanvas(16, 16) : document.createElement('canvas'),
    antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.setClearColor(0x000000, 0);
  if (renderer.debug) renderer.debug.checkShaderErrors = false;
  const EYE = new THREE.Vector3(2.94, 2.352, 4.62).normalize(), UP = new THREE.Vector3(0, 1, 0), FOV = 50, shows = [];
  // How much of its picture a world fills. Slender shapes may reach further than the full round one,
  // as long as the trees at their rim stay in the picture too, wherever the camera swings.
  const REACH = { sphere: .68, torus: .74, genus2: .79, mobius: .83, projective: .80, klein: .81 };
  let opened = false, moving = false, start = 0;

  // The distance and the shift that put a whole world in the middle of its picture.
  function framing(geometry, turn, reach) {
    const eye = new THREE.PerspectiveCamera(); eye.position.copy(EYE); eye.lookAt(0, 0, 0);
    const P = geometry.getAttribute('position'), toEye = eye.quaternion.clone().invert().multiply(turn), points = [];
    for (let i = 0; i < P.count; i += Math.ceil(P.count / 1200)) points.push(new THREE.Vector3().fromBufferAttribute(P, i).applyQuaternion(toEye));
    let distance = 4, x = 0, y = 0;
    for (let round = 0; round < 10; round++) {
      let far = 0, left = 9, right = -9, low = 9, high = -9;
      for (const p of points) {
        const half = (distance - p.z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)), a = (p.x - x) / half, b = (p.y - y) / half;
        far = Math.max(far, Math.hypot(a, b)); left = Math.min(left, a); right = Math.max(right, a); low = Math.min(low, b); high = Math.max(high, b);
      }
      const half = distance * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      x += (left + right) / 2 * half; y += (low + high) / 2 * half; distance *= far / reach;
    }
    return { distance, centre: new THREE.Vector3(x, y, 0).applyQuaternion(eye.quaternion) };
  }

  // The canvases exist from the start; their pictures arrive one by one.
  function frameFor(holder) {
    const canvas = document.createElement('canvas');
    holder.appendChild(canvas);
    return { holder, canvas, ctx: canvas.getContext(handover ? 'bitmaprenderer' : '2d'), visible: true, hover: 0, focus: false, last: 0, sized: 0 };
  }
  // All pictures have the size of the largest one: a new drawing buffer for
  // every turn would stall the page.
  let size = 0, ratio = 1;
  function fit() {
    const wanted = Math.min(window.devicePixelRatio || 1, 2), largest = Math.max(16, ...shows.map(show => Math.round(show.holder.clientWidth * wanted)));
    if (size === largest && ratio === wanted) return;
    size = largest; ratio = wanted; renderer.setSize(size, size, false);
  }
  function present({ ctx, canvas }) {
    if (canvas.width !== size) canvas.width = canvas.height = size;
    if (handover) ctx.transferFromImageBitmap(renderer.domElement.transferToImageBitmap());
    else { ctx.clearRect(0, 0, size, size); ctx.drawImage(renderer.domElement, 0, 0); }
  }

  function buildWorld(show, mapType) {
    const { view } = WORLDS[mapType], scene = new THREE.Scene(), parent = new THREE.Group();
    parent.quaternion.setFromEuler(new THREE.Euler(...view.turn.map(THREE.MathUtils.degToRad), 'YXZ')); scene.add(parent);
    const looks = { THREE, renderer, scene, parent, mapType, reducedMotion, shadowSize: 1024, backdrop: false };
    show.stage = createWorldStage(looks);
    const ground = createWorldSurface(looks), scenery = createWorldProps({ ...looks, geometry: ground.geometry, density: .8 });
    const track = createSnakeTrack({ THREE, mapType, towards: EYE.clone().applyQuaternion(parent.quaternion.clone().invert()) });
    const snake = createStrollingSnake({ track, length: Math.min(1.7, track.length * .62), speed: .42 });
    const actors = createClayActors({ THREE, parent, getState: () => snake.state, frameAt: snake.frameAt, ground: !WORLDS[mapType].glass });
    // The world keeps still under its light, so its shadows are drawn once. The snake's own shade moves with it.
    actors.group.traverse(o => { o.castShadow = false; });
    const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 40), { distance, centre } = framing(ground.geometry, parent.quaternion, REACH[mapType]), near = [];
    camera.layers.enable(2); // The outline of a hidden snake, see world-chart.js.
    show.shadows = true; show.scene = scene; show.camera = camera;
    show.move = (now, dt) => {
      show.hover += ((show.focus ? 1 : 0) - show.hover) * Math.min(1, dt * 6);
      const swing = reducedMotion ? 0 : .30 * Math.sin(now * .22 + mapType.length * 1.7);
      camera.position.copy(EYE).applyAxisAngle(UP, swing).multiplyScalar(distance).add(centre); camera.lookAt(centre);
      if (!reducedMotion) snake.stroll(dt * start, 1 + 1.4 * show.hover);
      actors.update(now * 1000);
      near.length = 0; actors.spine.forEach((ring, i) => { if (i % 5 === 0) near.push({ position: ring.position, reach: .085 }); });
      const front = track.frame(snake.state.head.s + .12); near.push({ position: front.position.addScaledVector(front.normal, .045), reach: .10 });
      show.stage.update(now, dt); ground.update(reducedMotion ? 0 : now); scenery.update({ time: now, dt, near });
    };
  }

  // The sign of the game: a snake forever after its own tail.
  function buildEmblem(show) {
    const scene = new THREE.Scene(), parent = new THREE.Group(), track = createSnakeTrack({ THREE, mapType: 'ring' });
    scene.add(parent, new THREE.HemisphereLight(0xffffff, 0x9a7fc0, 1.9));
    const key = new THREE.DirectionalLight(0xfff0d8, 2.9); key.position.set(-2, 4, 3); scene.add(key);
    const rim = new THREE.DirectionalLight(0xffb58a, 1.6); rim.position.set(3, 1, -3); scene.add(rim);
    const snake = createStrollingSnake({ track, length: track.length * .955, speed: .30, radius: .088, segmentLength: track.length / 13 });
    snake.state.appetite = .8; // For its own tail.
    const actors = createClayActors({ THREE, parent, getState: () => snake.state, frameAt: snake.frameAt, ground: false, slither: 0 });
    const camera = new THREE.PerspectiveCamera(28, 1, .1, 10); camera.position.set(0, 2.18, 1.38); camera.lookAt(0, .05, .03); camera.layers.enable(2);
    show.scene = scene; show.camera = camera;
    show.move = (now, dt) => {
      if (!reducedMotion) snake.stroll(dt * start);
      actors.update(now * 1000);
    };
  }

  function draw(show, now) {
    if (show.stage && show.sized !== size) { show.sized = size; show.stage.resize(size, size, ratio); }
    show.move(now, Math.min(.12, Math.max(0, now - show.last))); show.last = now;
    if (show.shadows) { renderer.shadowMap.needsUpdate = true; show.shadows = false; }
    renderer.render(show.scene, show.camera);
    present(show);
  }

  // Worlds are built between frames. A picture that cannot be made leaves its card working.
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function open(show, build) {
    await pause();
    try {
      build(); show.move(performance.now() / 1000, 0);
      await Promise.race([renderer.compileAsync?.(show.scene, show.camera), pause(3000)]); // Some drivers never report.
      show.last = performance.now() / 1000; draw(show, show.last);
      show.ready = true; show.holder.classList.add('ready');
    } catch (error) { console.warn('Preview of', show.holder.parentElement?.dataset.map || 'the emblem', 'is not available:', error); }
  }
  const cards = holders.map(({ holder, mapType }) => ({ ...frameFor(holder), mapType }));
  shows.push(...cards);
  const sign = emblem && frameFor(emblem);
  if (sign) shows.push(sign);
  for (const show of cards) {
    const card = show.holder.closest('a') || show.holder, focus = value => () => { show.focus = value; };
    card.addEventListener('pointerenter', focus(true)); card.addEventListener('pointerleave', focus(false));
    card.addEventListener('focus', focus(true)); card.addEventListener('blur', focus(false));
  }
  if (window.IntersectionObserver) {
    const watcher = new IntersectionObserver(entries => { for (const entry of entries) shows.find(show => show.holder === entry.target).visible = entry.isIntersecting; }, { rootMargin: '60px' });
    for (const show of shows) watcher.observe(show.holder);
  }

  (async () => {
    if (sign) await open(sign, () => buildEmblem(sign));
    onIcons(types => createWorldIcons({ THREE, renderer, models: createFoodModels(THREE), types }));
    // Whatever is on the screen comes first. Building a world holds up the page for
    // a moment, so the snakes set off together when the screen is complete.
    for (const show of [...cards].sort((a, b) => b.visible - a.visible)) { moving ||= !show.visible; await open(show, () => buildWorld(show, show.mapType)); }
    opened = moving = true;
  })();

  /* ---------- Turns ---------- */
  // Pictures a second: of each world, and of the emblem and the world under the pointer.
  const PACES = [[30, 60], [20, 30], [15, 30], [10, 20]];
  let level = 0, last = null, usual = 1 / 60, span = 0, wanted = 0, drawn = 0, calm = 0, patience = 3, trying = false;
  // A device that cannot keep up gets fewer pictures, and more again after a calm
  // while. It is judged by what it missed in two seconds, never by one late frame.
  function watchPace(elapsed) {
    if ((span += elapsed) < 2) return;
    const kept = drawn >= wanted * .8, before = level;
    span = wanted = drawn = 0;
    if (kept && trying) { trying = false; patience = 3; }
    else if (kept && level && ++calm >= patience) { trying = true; level--; }
    else if (!kept && level < PACES.length - 1) { if (trying) patience = Math.min(16, patience * 2); trying = false; level++; }
    if (level !== before) { calm = 0; usual = 1 / 60; }
  }
  function animate(time) {
    requestAnimationFrame(animate);
    const now = time / 1000, elapsed = last === null ? 0 : now - last;
    last = now;
    const ready = shows.filter(show => show.ready && show.visible);
    if (!ready.length || elapsed <= 0) return;
    if (reducedMotion) { for (const show of ready) if (now - show.last > 1) draw(show, now); return; }
    if (moving) start = Math.min(1, start + elapsed);
    usual += (Math.min(1 / 30, elapsed) - usual) * .05;
    // From one picture to the next it is always the same number of frames, or the snakes would jerk.
    const [calmly, lively] = PACES[level], due = rate => show => now - show.last > 1 / rate - usual * .6;
    const near = ready.filter(show => show.focus || show === sign), worlds = ready.filter(show => !near.includes(show));
    // The worlds share the frames: half of them in this one, half in the next.
    const share = Math.max(1, Math.ceil(worlds.length * usual * calmly - .3));
    const turn = worlds.filter(due(calmly)).sort((a, b) => a.last - b.last).slice(0, share);
    for (const show of [...near.filter(due(lively)), ...turn]) draw(show, now);
    if (opened && elapsed < .4) { wanted += worlds.length * calmly * elapsed; drawn += turn.length; watchPace(elapsed); }
  }
  fit(); window.addEventListener('resize', fit);
  requestAnimationFrame(animate);
  return { renderer, shows };
}

if (typeof module !== 'undefined') module.exports = { createSnakeTrack, createStrollingSnake, createWorldGallery };
