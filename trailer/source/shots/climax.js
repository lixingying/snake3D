// Six golden loops, one on every world, one on every beat.
import { THREE, V, TAU, W, H, clamp, mix, ramp, smooth, smoother, easeOut, rad, openWorld, createRunner, trackFrom, clockwork, orbit, surfacePlace, torusPlace, wobbly, lightLine } from '../kit.js';
const EYE = V(2.94, 2.352, 4.62).normalize(), near = [], BITE = .085, FAST = 2.4;
function golden(mapType, { turn, density = 1.1, track, view, ground = true, extra = () => () => {}, bloom = .15, glow = true }) {
  const world = openWorld(mapType, { turn, density }), path = track(world), runner = createRunner(world, path, { ground }), more = extra(world, path, runner), LONG = path.length - .02;
  const line = glow && lightLine(world, { reach: .16, core: .10, lift: .05, count: 400 });
  // Some time before the shot, so that the skin and the plants are already in place.
  let last = -.5, won = false;
  const step = t => {
    const dt = t - last; last = t; if (t >= BITE && !won) { won = true; runner.state.running = false; runner.state.lastClosure = { nontrivial: true };
      for (let i = 0; i < 26; i++) { const f = path.frame(i / 26 * path.length); world.stage.burst({ position: f.position.clone().addScaledVector(f.normal, .08), normal: f.normal, colors: ['#ffd36b', '#fff4cf', '#ff9d6b', '#8fe9ff'], count: 4, speed: .95, size: .055, spread: 1, life: .7 }); } }
    const head = LONG * mix(.86, 1, easeOut(ramp(t, -.35, BITE), 1.4)); runner.state.appetite = won ? 0 : .8; runner.place(head - LONG * .985, head); runner.draw(500 + (t + .5) * 1000 * FAST);
    near.length = 0; runner.near(near); world.stage.update(t + 3, dt); world.ground.update(t + 3); world.scenery.update({ time: t + 3, dt, near }); more(t, dt);
    line?.draw(k => path.frame(k * path.length), .42 * smooth(ramp(t, BITE, BITE + .12)));
  };
  step(-.5); for (let k = -29; k < 0; k++) step(k / 60);
  let done = -1;
  return { seconds: .6, scene: world.scene, advance: t => { if (t > done) { done = t; step(t); } }, look: t => { const flash = Math.exp(-(((t - BITE - .02) / .07) ** 2)); return { bloom: bloom + .22 * flash, exposure: 1 + .42 * flash }; }, camera: t => ({ up: V(0, 1, 0), aperture: .018, ...view(easeOut(ramp(t, -.05, .62), 2.4), world, path) }) };
}
export const sphere = () => golden('sphere', { track: world => { const c = EYE.clone().applyQuaternion(world.parent.quaternion.clone().invert()), round = wobbly(c, 1.2, .55)(rad(31), 1); return trackFrom(k => round(k)); },
  view: k => ({ eye: EYE.clone().multiplyScalar(mix(6.4, 4.5, k)), at: V(0, 0, 0), fov: 34, focus: EYE.clone().multiplyScalar(1.1) }) });
export const torus = () => golden('torus', { turn: [0, 0, 0], track: () => trackFrom(p => torusPlace(-p * TAU, Math.PI - .85 + .05 * Math.sin(p * TAU * 3))),
  view: k => ({ eye: orbit(V(0, 0, 0), mix(-32, -14, k), 16, mix(6.6, 4.9, k)), at: V(0, 0, 0), fov: 34, focus: V(0, 0, .4) }) });
export const genus2 = () => golden('genus2', { turn: [-90, 0, 0], track: () => { const base = createSnakeTrack({ THREE, mapType: 'genus2', towards: V(0, 0, 1) }); return trackFrom(t => base.frame(t * base.length)); },
  view: k => ({ eye: orbit(V(0, 0, 0), mix(26, 6, k), 58, mix(6.4, 4.5, k)), at: V(0, -.05, 0), fov: 34, focus: V(0, .3, 0) }) });
export const mobius = () => golden('mobius', { turn: [0, 0, 0], track: () => trackFrom(t => surfacePlace((u, v) => mobiusPoint(THREE, u, v), .1 + 2 * t, .5 + .05 * Math.sin(t * TAU * 5), 1, MOBIUS_HALF_THICKNESS), { count: 1600 }),
  view: k => ({ eye: orbit(V(0, 0, 0), mix(150, 172, k), mix(50, 42, k), mix(6.4, 4.7, k)), at: V(0, 0, 0), fov: 34, focus: V(0, .1, -.9), xray: false }) });
export const projective = () => golden('projective', { bloom: .20, turn: [0, 0, 0], track: () => {
    const X = .72, low = V(X, Math.sqrt(1 - X * X), 0), pole = V(0, 0, 1), lift = a => low.clone().multiplyScalar(Math.cos(a)).addScaledVector(pole, Math.sin(a)).normalize();
    // From the portal on top down the outside, through the crease, and up again on the inside.
    return trackFrom(t => { const a = (.5 - t) * Math.PI * .9999, s = lift(a), f = crossCapFrame(THREE, s, lift(a - 1e-3).sub(s), 1.35); return { position: f.position, normal: f.normal }; }, { closed: false }); },
  extra(world, path, runner) {
    const pole = V(0, 0, 1), on = (s, forward) => { const f = crossCapFrame(THREE, s, forward, 1.35); return { position: f.position, normal: f.normal, forward: f.forward }; }, U = V(1, 0, 0), portal = { id: 1, radius: .13, age: 3, lifetime: 60, heldActive: true };
    const atlas = { createChart: () => ({ unproject: (x, y) => ({ lift: pole.clone().add(V(x / 1.35 * .5, y / 1.35 * .5, 0)).normalize() }) }) };
    const portals = createSurfacePortals({ THREE, parent: world.parent, atlas, frameAt: node => on(node.lift || pole, U), getState: () => runner.state }); runner.state.portals = [portal];
    return (t, dt) => { portal.age += dt; portals.update(); };
  },
  view: k => ({ eye: orbit(V(0, 0, 0), mix(-44, -26, k), mix(30, 24, k), mix(6.6, 4.8, k)), at: V(0, 0, 0), fov: 34, focus: V(.2, .4, .7) }) });
export const klein = () => golden('klein', { turn: [0, 0, 0], ground: false, track: () => { const base = createSnakeTrack({ THREE, mapType: 'klein', towards: V(.28, .20, 1).normalize() }); return trackFrom(t => base.frame(t * base.length), { count: 1600 }); },
  view: k => ({ eye: orbit(V(0, 0, 0), mix(-14, 12, k), mix(16, 11, k), mix(6.8, 4.9, k)), at: V(-.05, 0, 0), fov: 34, focus: V(-.1, 0, .5) }) });
