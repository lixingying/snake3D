// Steers the real game with its real keys, the way a person does: it holds a key for a while, lets go, and waits a moment.
(() => {
  const { game, atlas } = window.snakeDebug, V = snakeDebug.THREE.Vector3, eye = new V(), at = new V(), up = new V(), log = [], keys = [], track = [];
  let turn = 0, since = -1e9, length = null, goal = null;
  const TURN = 4, press = (now, value) => { if (value === turn) return; turn = value; since = now; keys.push([Math.round(now), value]); window.__press(value); };
  // How near the head would come to its own body, or to a mushroom, if it held this key for a moment.
  function room(state, chart, value, far = .62) {
    let x = 0, y = 0, a = 0, best = 9; const bodies = [], v = state.speed || .9;
    for (const node of state.trail) { if (state.head.s - node.s < .42) continue; const p = chart.project(node); if (p && Math.hypot(p.x, p.y) < far + .2) bodies.push([p.x, p.y, .11]); }
    for (const food of state.foods) if (food.type === 'shrink' || food.type === 'speedUp') { const p = chart.project(food); if (p) bodies.push([p.x, p.y, food.type === 'shrink' ? .15 : .10]); }
    for (let s = 0; s < far; s += .03) { const dt = .03 / v; if (s < v * .42) a += value * TURN * dt; x += Math.sin(a) * .03; y += Math.cos(a) * .03; for (const [bx, by, r] of bodies) { const d = Math.hypot(bx - x, by - y) - r; if (d < best) best = d; } }
    return best;
  }
  window.__pilot = () => {
    const now = window.__now(), state = game.state(); if (state.length !== length) { log.push([Math.round(now), state.length.toFixed(2), state.score]); length = state.length; }
    if (!track.length || now - track[track.length - 1][0] >= 250) { const f = snakeDebug.surfaceFrame(state.head); snakeDebug.surfaceGroup.updateMatrixWorld(); at.copy(f.position).applyMatrix4(snakeDebug.surfaceGroup.matrixWorld); up.copy(f.normal).transformDirection(snakeDebug.surfaceGroup.matrixWorld); eye.copy(snakeDebug.camera.position).sub(at).normalize(); const screen = at.clone().project(snakeDebug.camera); track.push([Math.round(now), +up.dot(eye).toFixed(2), +screen.x.toFixed(2), +screen.y.toFixed(2), +state.length.toFixed(2), turn, state.score, state.running ? 1 : 0]); }
    const chart = atlas.createChart(state.head), good = { grow: 1, slow: 1.9 }, held = now - since;
    let best = null, value = 9;
    for (const food of state.foods) { if (!good[food.type]) continue; const p = chart.project(food); if (!p) continue; const far = Math.hypot(p.x, p.y), cost = far * good[food.type] + .22 * Math.abs(Math.atan2(p.x, p.y)) - (goal === food ? .25 : 0); if (cost < value) { value = cost; best = p; goal = food; } }
    // Without anything in sight it swings gently to and fro.
    let want = best ? Math.atan2(best.x, best.y) : .7 * Math.sin(now / 1500), near = best ? Math.hypot(best.x, best.y) : 9;
    if (near < .30 && Math.abs(want) > 1.2) want = 0;
    const ahead = room(state, chart, 0);
    if (ahead < 0) { const left = room(state, chart, -1), right = room(state, chart, 1); if (Math.max(left, right) > ahead + .02) { const side = left > right ? -1 : 1; if (turn !== side && (held > 160 || turn === 0)) press(now, side); return; } }
    if (turn) {
      const over = want * turn < .05; if (held > 190 && (over || room(state, chart, turn) < 0)) press(now, 0); return;
    }
    if (held < 230) return;
    const side = Math.sign(want), limit = near < .5 ? .16 : .34;
    if (Math.abs(want) > limit && room(state, chart, side) > 0) press(now, side);
  };
  window.__survey = () => ({ log, track, keys });
  window.__report = () => { const s = game.state(); return { t: Math.round(window.__now()), turn, length: +s.length.toFixed(3), score: s.score, running: s.running, foods: s.foods.length, log }; };
})();
