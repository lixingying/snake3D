// Six worlds, four seconds each. Every shot moves in its own way.
import { THREE, V, TAU, W, H, clamp, mix, ramp, smooth, smoother, easeOut, easeIn, rad, keys, openWorld, createRunner, trackFrom, clockwork, rollingSky, beside, between, slerp, orbit, surfacePlace, torusPlace, clearView, lightLine, wobbly } from '../kit.js';
const EYE = V(2.94, 2.352, 4.62).normalize(), SHIFT = [.17, 0], N = window.FILM.number;
const near = [];
// Runs a world with one runner whose head and tail follow the given functions.
function play(world, runner, { tail, head, before = () => {}, after = () => {}, press = () => {}, offset = 0 }) {
  let last = null;
  return clockwork(t => {
    t += offset;
    const dt = last === null ? 0 : Math.max(0, t - last); last = t;
    before(t, dt); runner.place(tail(t), head(t)); runner.draw(t); near.length = 0; runner.near(near); press(near, t);
    world.stage.update(t, dt); world.ground.update(t); world.scenery?.update({ time: t, dt, near }); after(t, dt);
  });
}
// Foods lie on the track; the snake swallows them when it gets there.
function feed(runner, foods) { const list = foods.map(([s, type]) => ({ s, type, age: 2 })); return () => { runner.state.foods = list.filter(food => (runner.state.head?.s ?? -9) < food.s - .055); }; }

/* ---------- The Meadow: any loop shrinks to a point ---------- */
// The title dives into this very world, so it can also be built without its sky, some seconds earlier.
export function meadow({ offset = 0, ...rest } = {}) {
  const world = openWorld('sphere', { density: 1.15, ...rest }), inverse = world.parent.quaternion.clone().invert(), middle = EYE.clone().applyQuaternion(inverse), aside = V(0, 1, 0).cross(EYE).normalize().applyQuaternion(inverse);
  // The snake comes down into the middle of the picture, on a circle around a place further right.
  const axis = middle.clone().multiplyScalar(Math.cos(.62)).addScaledVector(aside, Math.sin(.62)), base = createSnakeTrack({ THREE, mapType: 'sphere', towards: axis }), track = trackFrom(t => base.frame(t * base.length)), runner = createRunner(world, track);
  let centre = 0, best = 9; for (let q = 0; q < track.length; q += .01) { const far = track.frame(q).normal.angleTo(middle); if (far < best) { best = far; centre = q; } }
  const CLOSE = 1.8, MEAL = 3.3, food = centre + track.length, headAt = t => food - .055 + .74 * (t - MEAL), apple = { s: food, type: 'grow', age: 0 }, eat = (t, dt) => { if (t >= -.03) apple.age += dt; runner.state.foods = t >= -.03 && headAt(t) < food - .055 ? [apple] : []; };
  const line = lightLine(world), ring = wobbly(track.frame(food).normal), angle = t => { const x = ramp(t, -.05, CLOSE); return rad(50) * (1 - .5 * smooth(x) - .5 * x ** 3); };
  let closed = false, fruit = null;
  const advance = play(world, runner, { offset, tail: t => headAt(t) - 1.75, head: headAt, before: eat,
    press(list, t) { if (t > .1 && t < CLOSE) for (let i = 0; i < line.spots.length; i += 7) list.push({ position: line.spots[i].position, reach: .02 }); },
    after(t) {
      line.draw(ring(Math.max(.004, angle(t)), .6 + t * 1.3), (.95 + .5 * smooth(ramp(t, 1.0, CLOSE))) * smooth(ramp(t, .05, .45)) * (1 - smooth(ramp(t, CLOSE - .02, CLOSE + .22))), mix(.034, .10, smooth(angle(t) / rad(24))));
      // The last tenth of a second before the bite: the apple is drawn into the mouth.
      const pull = ramp(t, MEAL - .15, MEAL + .005); if (pull > 0 && runner.state.foods.length) { if (!fruit) { fruit = world.parent.getObjectByName('food-beacon').parent; fruit.userData.home = fruit.position.clone(); } const f = track.frame(headAt(t) + .045); fruit.position.copy(fruit.userData.home).lerp(f.position.addScaledVector(f.normal, -.006), smooth(pull)); fruit.scale.setScalar(1 - .62 * pull ** 1.2); fruit.getObjectByName('food-beacon').scale.setScalar(Math.max(.01, 1 - 1.9 * pull)); }
      if (t >= CLOSE && !closed) { closed = true; const f = track.frame(food); world.stage.burst({ position: f.position.clone().addScaledVector(f.normal, .03), normal: f.normal, colors: ['#fff4cf', '#ffd36b', '#ffffff'], count: 30, speed: .8, size: .05, spread: 1.1, life: .8 }); }
    } });
  const shot = { seconds: 4, scene: world.scene, advance, look: { bloom: .13 },
    camera(t) {
      const wide = { eye: EYE.clone().multiplyScalar(6.6 - .35 * t), at: V(0, 0, 0), up: V(0, 1, 0), fov: 30, aperture: .02, focus: EYE.clone().multiplyScalar(1.2), shift: SHIFT };
      const f = track.calm(headAt(t) + .12, .35), turn = ramp(t, 1.8, 4), close = { ...beside(world, f, [mix(.74, .52, turn), mix(.24, .17, turn), mix(.34, .46, turn)], [.03, .055, 0]), fov: 34, aperture: .013, focus: world.out(track.frame(headAt(t) + .02).position), shift: [.16, .10] };
      const view = between(wide, close, smoother(ramp(t, 1.0, 3.05)), smoother(ramp(t, .8, 2.85)));
      return { ...view, xray: false };
    } };
  clearView(world, shot, { from: 2.0 });
  return { world, shot, advance };
}
export const sphere = () => meadow().shot;

/* ---------- The Lagoon: out through the hole ---------- */
export function torus() {
  const FROM = N('set', 1.15), world = openWorld('torus', { turn: [0, 0, 0], density: 1.25 }), place = p => torusPlace(FROM - p * TAU, Math.PI - .78 + .15 * Math.sin(p * TAU * 3));
  const track = trackFrom(place), runner = createRunner(world, track), headAt = t => .90 * t, LONG = track.length - .48;
  const advance = play(world, runner, { tail: t => headAt(t) - LONG, head: headAt });
  const shot = { seconds: 4, scene: world.scene, advance, look: { bloom: .12 },
    camera(t) {
      const f = track.calm(headAt(t) + .12, .4), inside = { ...beside(world, f, [.58, .19, -.20], [0, .06, 0]), fov: 40, aperture: .012, focus: world.out(track.frame(headAt(t)).position), shift: [.08, .04] };
      const out = { eye: orbit(V(0, 0, 0), mix(-6, 12, ramp(t, 1.4, 4)), mix(6, 13, ramp(t, 1.4, 4)), mix(6.3, 5.9, ramp(t, 2, 4))), at: V(0, 0, 0), up: V(0, 1, 0), fov: 32, aperture: .03, focus: V(0, 0, .35), shift: SHIFT };
      const k = smoother(ramp(t, .7, 3.0));
      return { ...between(inside, out, k), xray: k > .7 };
    } };
  return clearView(world, shot, { to: 2 });
}

/* ---------- The Snowfield: up from the bridge until the eight is seen ---------- */
export function genus2() {
  const world = openWorld('genus2', { turn: [-90, 0, 0], density: 1.1 }), base = createSnakeTrack({ THREE, mapType: 'genus2', towards: V(0, 0, 1) }), track = trackFrom(t => base.frame(t * base.length));
  // It grows while it runs, so that its tail has left the bridge long before the head comes back.
  const runner = createRunner(world, track), lap = track.length / 2, headAt = t => lap + N('set', .32) + .76 * t, tailAt = t => .22 + .14 * t;
  const advance = play(world, runner, { tail: tailAt, head: headAt });
  const shot = { seconds: 4, scene: world.scene, advance, look: { bloom: .14 },
    camera(t) {
      const f = track.calm(headAt(t) + .1, .35), low = { ...beside(world, f, [.60, .20, -.42], [-.02, .06, 0]), up: V(0, 1, 0), fov: 34, aperture: .014, focus: world.out(track.frame(headAt(t)).position), shift: [.14, .02] };
      const high = { eye: orbit(V(0, -.05, 0), mix(-30, 6, smooth(ramp(t, 0, 4))), mix(42, 60, ramp(t, 1, 4)), 4.9), at: V(0, -.05, 0), up: V(0, 1, 0), fov: 30, aperture: .03, focus: V(0, .2, 0), shift: SHIFT };
      const k = smoother(ramp(t, .7, 2.9));
      return { ...between(low, high, k), xray: k > .7 };
    } };
  return clearView(world, shot, { to: 2.1, drop: item => /light|beacon|lamp/.test(item.type) });
}

/* ---------- The Dunes: one lap with the snake ---------- */
export function mobius() {
  const world = openWorld('mobius', { turn: [0, 0, 0], density: 1.1 }), roll = rollingSky(world), point = (u, v) => mobiusPoint(THREE, u, v), START = N('set', .60), OFF = .23;
  const track = trackFrom(t => surfacePlace(point, START + 2 * t, .5 + OFF * Math.cos(t * TAU) + .03 * Math.sin(t * TAU * 6), 1, MOBIUS_HALF_THICKNESS), { count: 1600 }), lap = track.length / 2;
  const runner = createRunner(world, track), run = keys([[0, [lap - 6.3]], [1.2, [lap - 3.9]], [2.5, [lap - 1.05]], [3.5, [lap + .16]], [4, [lap + .34]]]), headAt = t => run(t)[0];
  const advance = play(world, runner, { tail: () => 0, head: headAt });
  const shot = { seconds: 4, scene: world.scene, advance, look: { bloom: .12 },
    camera(t) {
      const f = track.calm(headAt(t) + .15, .6), ride = { ...beside(world, f, [-.95, .46, 0], [.35, .02, 0]), fov: 42, aperture: .010, focus: world.out(track.frame(headAt(t)).position), shift: [.10, .04] };
      const g = track.frame(lap + .10), u = START + track.when(lap + .10) * 2, side = world.way(point(u, 0).sub(point(u, 1)).normalize()), c = world.out(g.position.clone().addScaledVector(g.normal, -MOBIUS_HALF_THICKNESS)), up = world.way(g.normal), ahead = world.way(g.forward);
      const edge = { eye: c.clone().addScaledVector(side, 1.36).addScaledVector(ahead, .42).addScaledVector(up, -.05), at: c.clone().addScaledVector(ahead, .03), up, fov: 32, aperture: .008, focus: c.clone().addScaledVector(side, .02), shift: [.14, .04] };
      const view = between(ride, edge, smoother(ramp(t, 1.8, 3.45))); view.xray = false;
      const forward = view.at.clone().sub(view.eye).normalize(), right = V(0, 0, 0).crossVectors(forward, view.up).normalize(), upward = V(0, 0, 0).crossVectors(right, forward);
      roll(-Math.atan2(right.y, upward.y));
      return view;
    } };
  return clearView(world, shot, { cone: 7, drop: item => item.position.distanceTo(track.frame(lap + .1).position) < .42 });
}

/* ---------- The Crystal Grotto: the surface passes through itself ---------- */
export function projective() {
  const world = openWorld('projective', { turn: [0, 0, 0], density: 1.25 }), SCALE = 1.35;
  // A great circle of the smooth cover crosses the crease at a = 0.
  const X = N('level', .72), low = V(X, Math.sqrt(1 - X * X), 0), pole = V(0, 0, 1), wide = V(0, 0, 0).crossVectors(low, pole);
  const lift = a => low.clone().multiplyScalar(Math.cos(a)).addScaledVector(pole, Math.sin(a)).addScaledVector(wide, .07 * Math.sin(a * 6)).normalize();
  const place = t => { const a = (1 - t) * Math.PI - Math.PI * .5, s = lift(a), f = crossCapFrame(THREE, s, lift(a - 1e-3).sub(s), SCALE); return { position: f.position, normal: f.normal }; };
  const track = trackFrom(place, { closed: false }), crease = track.length * .5, runner = createRunner(world, track), CROSS = 1.75;
  const headAt = t => crease + .62 * (t - CROSS), spot = world.out(track.frame(crease).position);
  // The seam where the surface passes through itself.
  const seam = lightLine(world, { closed: false, count: 60, tint: '#7df0ff', reach: .10, lift: .03 }), passing = track.frame(crease).position.y;
  let burst = false;
  const advance = play(world, runner, { tail: t => headAt(t) - 1.6, head: headAt, after(t) {
    const near = Math.exp(-(((t - CROSS) / .55) ** 2));
    seam.draw(k => ({ position: V(0, -.78 * SCALE * mix(.02, .98, k), 0), normal: V(-.35, 0, 1).normalize() }), .22 + .75 * near, .075);
    if (t >= CROSS - .02 && !burst) { burst = true; const f = track.frame(crease); world.stage.burst({ position: f.position.clone().addScaledVector(f.normal, .06), normal: f.normal, colors: ['#7df0ff', '#ff9fe0', '#ffffff'], count: 30, speed: .7, size: .05, spread: 1.3, life: .9 }); }
  } });
  const shot = { seconds: 4, scene: world.scene, advance, look: { bloom: .18 },
    camera(t) {
      const far = { eye: orbit(V(0, -.05, 0), -34, 10, 5.6), at: V(0, -.05, 0), up: V(0, 1, 0), fov: 30, aperture: .02, focus: spot, shift: SHIFT };
      const late = smooth(ramp(t, 2, 4.6)), close = { eye: spot.clone().add(orbit(V(0, 0, 0), mix(-18, -34, late), mix(13, 9, late), 2.6)), at: spot.clone().add(V(mix(.06, -.16, late), mix(.09, .14, late), 0)), up: V(0, 1, 0), fov: 32, aperture: .014, focus: spot.clone().add(V(0, 0, .12)), shift: [.14, .02] };
      return { ...between(far, close, smoother(ramp(t, -.6, 2.8))), xray: true };
    } };
  return clearView(world, shot, { cone: 7 });
}

/* ---------- The Bottled Sea: from outside to inside ---------- */
export function klein() {
  const world = openWorld('klein', { turn: [0, 0, 0], density: 1.1 }), towards = V(.28, .20, 1).normalize();
  const base = createSnakeTrack({ THREE, mapType: 'klein', towards }), track = trackFrom(t => base.frame(t * base.length), { count: 1600 }), runner = createRunner(world, track, { ground: false });
  const headAt = t => track.length * N('set', .775) + .80 * t;
  const advance = play(world, runner, { tail: t => headAt(t) - 1.7, head: headAt });
  const shot = { seconds: 4, scene: world.scene, advance, look: { bloom: .14 },
    camera(t) {
      const f = track.calm(headAt(t) + .05, .5), head = world.out(f.position);
      const close = { eye: head.clone().add(V(-.30, -.52, 1.55)), at: head.clone().add(V(0, .02, 0)), up: V(0, 1, 0), fov: 34, aperture: .014, focus: head, shift: [.12, .06] };
      const wide = { eye: orbit(V(0, 0, 0), mix(-8, 10, ramp(t, 1.5, 4)), mix(-10, 4, ramp(t, 1.5, 4)), 5.7), at: V(0, 0, 0), up: V(0, 1, 0), fov: 30, aperture: .02, focus: V(0, 0, .3), shift: SHIFT };
      return { ...between(close, wide, smoother(ramp(t, 1.7, 3.7))), xray: true };
    } };
  return clearView(world, shot, { to: 2.4, cone: 6 });
}
