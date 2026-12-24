// The rule of the game on the Lagoon: a loop that shrinks to a point costs the tail, a loop that cannot shrink wins.
import { THREE, V, TAU, W, H, clamp, mix, ramp, smooth, smoother, easeOut, rad, keys, openWorld, createRunner, trackFrom, clockwork, between, orbit, clearView, lightLine } from '../kit.js';
const R = 1.2, r = .5, near = [];
// Flat coordinates: x to the right along the tube, y up around it, both in units of length.
const flatPlace = (a0, b0) => (x, y) => { const b = b0 + y / r, a = a0 + x / (R + r * Math.cos(b0 + .5)), k = R + r * Math.cos(b); return { position: V(k * Math.cos(a), k * Math.sin(a), r * Math.sin(b)), normal: V(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)) }; };
function runWorld(world, runner, update) {
  let last = null;
  return clockwork(t => { const dt = last === null ? 0 : Math.max(0, t - last); last = t; update(t, dt); runner.draw(t); near.length = 0; runner.near(near); world.stage.update(t, dt); world.ground.update(t); world.scenery.update({ time: t, dt, near }); });
}

/* ---------- This one shrinks to a point ---------- */
export function small() {
  const world = openWorld('torus', { turn: [-90, 0, 0], density: 1.2 }), RADIUS = .34, LINE = 3, BITE = 2, POP = 4;
  const at = flatPlace(-Math.PI / 2 + .12, rad(-4)), ARC = 1.5 * Math.PI * RADIUS, total = LINE + ARC + RADIUS + .5;
  // Along a line, around a loop, and down onto its own back.
  const flat = q => q < LINE ? [q - LINE, -.10 * Math.sin((LINE - q) * 2.1) * smooth((LINE - q) / .9)] : q < LINE + ARC ? [RADIUS * Math.sin((q - LINE) / RADIUS), RADIUS - RADIUS * Math.cos((q - LINE) / RADIUS)] : [-RADIUS, RADIUS - (q - LINE - ARC)];
  const track = trackFrom(p => at(...flat(p * total)), { closed: false, count: 1400 }), sAt = q => { let lo = 0, hi = track.length; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (track.when(mid) * total < q) lo = mid; else hi = mid; } return lo; };
  const from = sAt(LINE - RADIUS), bite = sAt(LINE + ARC + RADIUS - .075), runner = createRunner(world, track), LONG = bite - from + .86;
  const headAt = t => t < BITE ? bite - 1.34 * (BITE - t) : bite + .015 * smooth(ramp(t, BITE, BITE + .6));
  const line = lightLine(world, { reach: .09, lift: .02 }), middle = [-.03, RADIUS + .01];
  let cut = false, popped = false;
  const advance = runWorld(world, runner, t => {
    const head = headAt(t); if (t >= BITE && !cut) { cut = true; const f = track.frame(bite); world.stage.burst({ position: f.position.clone().addScaledVector(f.normal, .07), normal: f.normal, colors: ['#ffffff', '#ffd36b'], count: 16, speed: .7, size: .06, spread: 1.3, life: .5 }); }
    runner.place(cut ? from : head - LONG, head);
    runner.state.appetite = smooth(ramp(t, BITE - .45, BITE - .1)) * (1 - smooth(ramp(t, BITE + .15, BITE + .4)));
    const x = ramp(t, BITE + .45, POP), size = 1 - .62 * smooth(x) - .38 * x ** 4;
    line.draw(k => { const [a, b] = flat(LINE - RADIUS + k * (ARC + 2 * RADIUS)); return at(middle[0] + (a - middle[0]) * size, middle[1] + (b - middle[1]) * size); }, 1.15 * smooth(ramp(t, BITE + .05, BITE + .4)) * (1 - smooth(ramp(t, POP - .02, POP + .12))), mix(.030, .09, smooth(size * 3)));
    if (t >= POP && !popped) { popped = true; const f = at(...middle); world.stage.burst({ position: f.position.clone().addScaledVector(f.normal, .03), normal: f.normal, colors: ['#fff4cf', '#ffd36b', '#ffffff'], count: 30, speed: .6, size: .05, spread: 1.2, life: .8 }); }
  });
  const spot = world.out(at(-.02, RADIUS).position), nose = world.out(track.frame(bite + .05).position);
  const shot = { seconds: 6, scene: world.scene, advance, look: t => { const dim = smooth(ramp(t, BITE + .15, BITE + .6)) * (1 - smooth(ramp(t, POP - .05, POP + .45))); return { bloom: .13 + .05 * dim, exposure: 1 - .52 * dim, vignette: .22 + .16 * dim }; },
    camera(t) {
      const wide = { eye: spot.clone().add(orbit(V(0, 0, 0), -26, 26, 4.6)), at: spot.clone().add(V(-.35, -.10, 0)), up: V(0, 1, 0), fov: 30, aperture: .02, focus: spot, shift: [.10, .04] };
      const slow = ramp(t, 1.5, 6), close = { eye: spot.clone().add(orbit(V(0, 0, 0), mix(-14, 12, smooth(slow)), mix(40, 34, slow), mix(2.75, 2.35, slow))), at: spot.clone().add(V(0, -.04, 0)), up: V(0, 1, 0), fov: 30, aperture: .013, focus: spot, shift: [.16, .06] };
      const face = { eye: nose.clone().add(orbit(V(0, 0, 0), mix(20, 12, ramp(t, 4, 6)), 0, mix(1.35, 1.15, ramp(t, 4.5, 6)))), at: nose.clone().add(V(.02, .07, 0)), up: V(0, 1, 0), fov: 30, aperture: .012, focus: nose, shift: [.24, .06] };
      return { ...between(between(wide, close, smoother(ramp(t, -.4, 2.3))), face, smoother(ramp(t, POP + .02, POP + 1.35))), xray: false };
    } };
  return clearView(world, shot, { cone: 10, around: .5 });
}

/* ---------- This one cannot ---------- */
export function great() {
  const world = openWorld('torus', { turn: [-90, 0, 0], density: 1.2 }), RING = TAU * r, BITE = 2, WIN = 4;
  const at = flatPlace(-Math.PI / 2, rad(30)), LEAD = 1.6, total = LEAD + RING + .3;
  // Once around the tube. Before that the path comes in from the side.
  const flat = q => { const y = q - LEAD; return [.035 * Math.sin(2 * y / r) * smooth(ramp(y, -.2, .4)) - .75 * Math.max(0, -y) ** 1.8, y]; };
  const track = trackFrom(p => at(...flat(p * total)), { closed: false, count: 1400 }), sAt = q => { let lo = 0, hi = track.length; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (track.when(mid) * total < q) lo = mid; else hi = mid; } return lo; };
  const from = sAt(LEAD), bite = sAt(LEAD + RING - .045), runner = createRunner(world, track), LONG = bite - from + .72;
  const headAt = t => t < BITE ? bite - 1.25 * (BITE - t) : bite;
  // Light around the tube. It pulls together on every beat, but the tube is in its way.
  const line = lightLine(world, { reach: .10, lift: 0, core: .13 }), squeeze = [2.5, 3, 3.5];
  const wide = t => { let x = .36 * smooth(ramp(t, BITE + .05, BITE + .3)); if (t > BITE + .3) x = squeeze.reduce((low, beat, i) => { const d = t - beat; return d < -.12 ? low : d < 0 ? mix(low, .055, (1 + d / .12) ** 2) : Math.max(0, mix(.055, .27 - .06 * i, Math.sin(Math.min(1, d / .24) * Math.PI / 2))); }, x); return t > WIN - .12 ? mix(x, .02, ramp(t, WIN - .12, WIN) ** 2) : x; };
  let cut = false, won = false; const hits = new Set();
  const sparkle = (count, speed, colors) => { for (let i = 0; i < 18; i++) { const f = at(0, i / 18 * RING); world.stage.burst({ position: f.position.clone().addScaledVector(f.normal, .10), normal: f.normal, colors, count, speed, size: .06, spread: 1, life: .8 }); } };
  const advance = runWorld(world, runner, t => {
    if (t >= BITE && !cut) { cut = true; const f = track.frame(bite); world.stage.burst({ position: f.position.clone().addScaledVector(f.normal, .07), normal: f.normal, colors: ['#ffffff', '#ffd36b'], count: 16, speed: .7, size: .06, spread: 1.3, life: .5 }); }
    for (const beat of squeeze) if (t >= beat && !hits.has(beat)) { hits.add(beat); sparkle(1, .5, ['#fff4cf', '#8fe9ff']); }
    if (t >= WIN && !won) { won = true; runner.state.running = false; runner.state.lastClosure = { nontrivial: true }; sparkle(5, 1.1, ['#ffd36b', '#fff4cf', '#ff9d6b', '#8fe9ff']); }
    const head = headAt(t); runner.place(cut ? from : head - LONG, head);
    runner.state.appetite = smooth(ramp(t, BITE - .45, BITE - .1)) * (won ? 0 : 1) * (cut ? .35 : 1);
    const away = mix(.115, .075, smooth(ramp(t, WIN, WIN + .3))) + wide(t), pulse = Math.max(0, ...squeeze.map(beat => t < beat ? 0 : Math.exp(-(t - beat) / .13)));
    line.draw(k => { const f = at(0, k * RING); return { position: f.position.addScaledVector(f.normal, away), normal: f.normal }; }, (1 + .8 * pulse) * smooth(ramp(t, BITE + .05, BITE + .3)) * mix(1, .30 + .08 * Math.sin(t * 7), smooth(ramp(t, WIN, WIN + .6))), mix(.085, .17, smooth(ramp(t, WIN, WIN + .5))));
  });
  const middle = V(0, 0, R);
  const shot = { seconds: 6, scene: world.scene, advance, look: t => { const dim = smooth(ramp(t, BITE + .1, BITE + .5)) * (1 - smooth(ramp(t, WIN - .06, WIN + .10))), flash = Math.exp(-(((t - WIN - .04) / .30) ** 2)); return { bloom: .13 + .05 * dim + .14 * flash, exposure: 1 - .46 * dim + .22 * flash, vignette: .22 + .14 * dim }; },
    camera(t) {
      const turn = smooth(ramp(t, 0, 6)), push = smooth(ramp(t, 3.6, 4.4)), view = { eye: middle.clone().add(orbit(V(0, 0, 0), mix(28, 72, turn), mix(30, 17, turn), mix(mix(3.9, 3.35, smooth(ramp(t, 0, 3))), 3.9, smooth(ramp(t, 4.0, 6))) - .22 * push * (1 - smooth(ramp(t, 4.3, 6))))), at: middle.clone(), up: V(0, 1, 0), fov: 30, aperture: .015, focus: middle.clone().add(V(.35, .25, .30)), shift: [mix(.26, .16, turn), .05] };
      return { ...view, xray: true };
    } };
  return clearView(world, shot, { cone: 11, hold: .98 });
}
