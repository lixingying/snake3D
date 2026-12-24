/* Snake on Surfaces · Copyright 2026 Xingying Li · Apache-2.0 */
'use strict';

// The atlas defines the charts. Around the head they all have a closed form,
// which places hundreds of points per frame without solving for each of them.
// "Anchors" are points prepared once: their place and their two directions.
function createChartProjector({ THREE, navigation: nav, mapType, implicitSurface = null }) {
  const RADIUS = { sphere: 1.2, projective: 1.35 }[mapType], strip = mapType === 'mobius', twisted = strip || mapType === 'klein';
  const LIMIT = Math.cos(Math.PI * (mapType === 'projective' ? .47 : .8)), period = twisted ? 2 : 1;
  const prepared = new WeakMap(), p = new THREE.Vector3(), right = new THREE.Vector3(), north = new THREE.Vector3();
  const wrap = (x, size) => x - size * Math.round(x / size);
  // On the two-sided cover a lap around the twisted surfaces changes sides.
  const cover = point => twisted && point.side < 0 ? { u: point.u + 1, v: (strip ? 1 : .5) - point.v, turn: -1 } : { u: point.u, v: point.v, turn: 1 };
  let chart = null, forward, up, origin, ax, ay, bx, by;

  function anchor(point) {
    let a = prepared.get(point);
    if (a) return a;
    const f = nav.frame(point), across = new THREE.Vector3().crossVectors(f.forward, f.normal).normalize();
    if (RADIUS) a = { place: f.position.normalize(), across, ahead: f.forward };
    else if (mapType === 'genus2') a = { place: f.position, across, ahead: f.forward };
    else {
      const { u, v, turn } = cover(point), aa = f.du.dot(f.du), ab = f.du.dot(f.dv), bb = f.dv.dot(f.dv), det = aa * bb - ab * ab;
      const solve = w => { const x = f.du.dot(w), y = f.dv.dot(w); return [(bb * x - ab * y) / det, (aa * y - ab * x) / det * turn]; };
      a = { u, v, across: solve(across), ahead: solve(f.forward) };
    }
    prepared.set(point, a);
    return a;
  }
  // A cheaper anchor for points that are looked up only once.
  function place(point) {
    if (RADIUS) return { place: nav.pointAt(point).normalize() };
    return mapType === 'genus2' ? { place: nav.pointAt(point) } : cover(point);
  }

  function use(next) {
    chart = next;
    const f = chart.frame;
    forward = f.forward; up = f.normal; right.crossVectors(forward, up).normalize(); north.copy(f.position).normalize();
    origin = cover(chart.origin);
    ax = f.du.dot(right); ay = f.du.dot(forward); bx = f.dv.dot(right) * origin.turn; by = f.dv.dot(forward) * origin.turn;
  }

  // Chart coordinates of an anchor, shifted by world lengths to its right and ahead.
  function at(a, side = 0, front = 0) {
    if (RADIUS) {
      p.copy(a.place);
      if (side || front) p.addScaledVector(a.across, side / RADIUS).addScaledVector(a.ahead, front / RADIUS).normalize();
      const cosine = Math.min(1, p.dot(north));
      if (cosine <= LIMIT) return null;
      const angle = Math.acos(cosine), scale = angle < 1e-6 ? RADIUS : RADIUS * angle / Math.sin(angle);
      return { x: p.dot(right) * scale, y: p.dot(forward) * scale };
    }
    if (mapType === 'genus2') {
      p.copy(a.place);
      if (side || front) p.addScaledVector(a.across, side).addScaledVector(a.ahead, front);
      const normal = implicitSurface.gradient(p).normalize(), cosine = Math.min(1, normal.dot(up));
      p.sub(chart.frame.position);
      if (cosine < -.65 || p.length() > chart.radius * 2) return null;
      const angle = Math.acos(cosine), scale = angle < 1e-5 ? 1 : angle / Math.max(1e-6, Math.sin(angle));
      return { x: p.dot(right) * scale, y: p.dot(forward) * scale };
    }
    let u = a.u - origin.u, v = a.v - origin.v;
    if (side || front) { u += a.across[0] * side + a.ahead[0] * front; v += a.across[1] * side + a.ahead[1] * front; }
    u = wrap(u, period); if (!strip) v = wrap(v, 1);
    if (Math.abs(u) >= .49 || !strip && Math.abs(v) >= .49) return null;
    return { x: ax * u + bx * v, y: ay * u + by * v };
  }

  // How far the chart reaches in a direction: its radius, a full lap around
  // a narrow tube, or the strip's physical edge.
  function reach(angle) {
    if (RADIUS) return chart.radius;
    if (mapType === 'genus2') { const q = chart.boundaryPoint(angle); return Math.hypot(q.x, q.y); }
    const x = Math.cos(angle), y = Math.sin(angle), det = ax * by - ay * bx, u = (by * x - bx * y) / det, v = (ax * y - ay * x) / det;
    const across = strip ? v > 0 ? (1 - origin.v) / v : v < 0 ? -origin.v / v : Infinity : .49 / Math.abs(v);
    return Math.max(0, Math.min(chart.radius, .49 / Math.abs(u), across));
  }
  return { anchor, place, use, at, reach };
}

// The local chart: the world around the head laid flat, heading up. With the
// landscape loaded, a camera shows this neighbourhood instead (see world-chart.js).
// Then drawing is off, and the chart is only kept up to date.
function createChartView({ THREE, canvas, parent, atlas, navigation: nav, mapType, implicitSurface, colors, frameAt = nav.frame, radius, unfold = false,
  lines = () => [], drawing = true }) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flat = createChartProjector({ THREE, navigation: nav, mapType, implicitSurface });
  const RIM = 48;
  let line = null;
  if (drawing) {
    line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xfff1bd, transparent: true, opacity: .95, depthWrite: false }));
    line.name = 'local-chart-boundary'; line.frustumCulled = false;
    parent.add(line);
  }
  let chart = null, lastHead = null, snapshot = null, reaches = null;

  function rebuild(head) {
    chart = atlas.createChart(head, radius, { unfold }); flat.use(chart); reaches = null;
    if (line) {
      const points = chart.outline(32).flatMap(q => { const f = q.position ? q : frameAt(q.point); return f.position.clone().addScaledVector(f.normal, .014).toArray(); });
      line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    }
  }

  function update(state, now = 0) {
    if (!state.snake.length) return;
    const { head } = state;
    if (!chart || head !== lastHead) rebuild(head);
    lastHead = head;
    const cssSize = Math.max(150, Math.round(canvas.getBoundingClientRect().width)), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(cssSize * dpr)) canvas.width = canvas.height = Math.round(cssSize * dpr);
    const size = cssSize, view = size * .435, zoom = view / chart.radius, middle = size / 2;
    const screen = q => q && { x: middle + q.x * zoom, y: middle - q.y * zoom };
    const spot = (anchor, side, front) => screen(flat.at(anchor, side, front)), onChart = q => q && Math.hypot(q.x - middle, q.y - middle) < view + 14;
    const portals = [], foods = [], { snake } = state, turn = i => i / RIM * Math.PI * 2;
    // Portals are seen from either side.
    for (const portal of state.portals || []) {
      const p = [portal, nav.oppositeSide(portal)].map(item => spot(flat.place(item))).find(Boolean);
      if (p) portals.push({ portal, ...p });
    }
    for (const food of state.foods) { const p = spot(flat.anchor(food)); if (onChart(p)) foods.push({ food, ...p }); }
    // The state of the chart, for drawing and for inspection. What takes a while
    // is only worked out when asked for.
    let body = null;
    const edge = () => reaches ||= Array.from({ length: RIM + 1 }, (_, i) => flat.reach(turn(i % RIM)));
    snapshot = { chart, centre: { x: 0, y: 0 }, up: { x: 0, y: 1 }, handedness: 1, portals, foods, size, zoom,
      get boundary() { return Array.from({ length: RIM + 1 }, (_, i) => ({ x: middle + Math.cos(turn(i)) * view, y: middle + Math.sin(turn(i)) * view })); },
      get domainBoundary() { return edge().map((r, i) => screen({ x: Math.cos(turn(i)) * r, y: Math.sin(turn(i)) * r })); },
      get body() { return body ||= snake.map((point, i) => i ? spot(flat.place(point)) : { x: middle, y: middle }); } };
    if (!drawing) return;

    const { domainBoundary } = snapshot;
    const trace = points => { ctx.beginPath(); points.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); };
    const dot = (x, y, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath(); ctx.arc(middle, middle, view, 0, Math.PI * 2); ctx.clip();
    dot(middle, middle, view, '#141c3c'); trace(domainBoundary); ctx.fillStyle = '#6fae7f'; ctx.fill();

    /* ---------- Cuts, while the hints are shown ---------- */
    ctx.save();
    if (mapType !== 'mobius') { trace(domainBoundary); ctx.clip(); }
    for (const { label, color, runs } of lines()) for (const run of runs) {
      let last = null, best = null;
      ctx.beginPath();
      for (const anchor of run) {
        const q = flat.at(anchor), far = q && Math.hypot(q.x, q.y);
        if (!q || far > chart.radius * 1.3) { last = null; continue; }
        const p = screen(q);
        if (last && Math.hypot(q.x - last.x, q.y - last.y) < .3) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
        last = q;
        const off = Math.abs(far / chart.radius - .66);
        if (off < .2 && (!best || off < best.off)) best = { ...p, off };
      }
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0d1230a0'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.stroke();
      if (!best) continue;
      dot(best.x, best.y, 9.5, '#0d1230'); ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(best.x, best.y, 9.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fff8e6'; ctx.font = 'italic 700 13px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, best.x, best.y - .5);
    }

    /* ---------- Portals ---------- */
    for (const { portal, ...p } of portals) {
      const r = portal.radius * zoom, spin = reducedMotion ? .6 : portal.age * 1.5, left = Math.max(0, 1 - portal.age / portal.lifetime), ending = portal.lifetime - portal.age < 4;
      const light = ending ? '#ffb36b' : '#8ff4ff';
      dot(p.x, p.y, r, '#150a3ce8');
      ctx.lineCap = 'round';
      for (const [k, tint] of [[0, light], [1, ending ? '#ff7b5e' : '#ff96e4']]) {
        ctx.strokeStyle = tint; ctx.lineWidth = Math.max(1.4, r * .13); ctx.beginPath();
        for (let i = 0; i <= 16; i++) { const t = i / 16, a = spin + k * Math.PI + t * 4.2, d = r * (.12 + .70 * t); ctx.lineTo(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); }
        ctx.stroke();
      }
      ctx.lineWidth = 2.2; ctx.strokeStyle = light + '55'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#eaffff'; ctx.beginPath(); ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
    }

    /* ---------- Snake: the same skin as in 3D, laid flat ---------- */
    const { trail, segmentLength } = state, tail = trail[0].s, runs = [];
    let run = null, slot = null, last = null;
    for (const node of trail) {
      const here = Math.floor(node.s / .028);
      if (here === slot && node !== head) continue;
      slot = here;
      const anchor = flat.anchor(node), q = flat.at(anchor);
      if (!q || last && Math.hypot(q.x - last.x, q.y - last.y) > .16) { run = null; last = q; if (!q) continue; }
      last = q;
      if (!run) runs.push(run = []);
      const x = node.s - tail, d = head.s - node.s;
      run.push({ anchor, d, w: state.radius * 1.06 * (1 - (1 - Math.min(1, x / Math.min(.36, state.length * .55))) ** 1.75) ** .92 * (.84 + .16 * Math.min(1, d / .16)) });
    }
    const outline = (samples, grow) => {
      const left = [], right = [];
      for (const { anchor, w } of samples) { const a = spot(anchor, -w - grow), b = spot(anchor, w + grow); if (a && b) { left.push(a); right.push(b); } }
      return left.concat(right.reverse());
    };
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const samples of runs) {
      ctx.save(); ctx.shadowColor = '#0a0e24b0'; ctx.shadowBlur = 5 * dpr; ctx.shadowOffsetY = 2 * dpr;
      trace(outline(samples, 1.6 / zoom)); ctx.fillStyle = '#5e1a1c'; ctx.fill(); ctx.restore();
      trace(outline(samples, 0)); ctx.fillStyle = '#ff8a4c'; ctx.fill();
      for (let k = Math.floor(samples[samples.length - 1].d / segmentLength); (k + .5) * segmentLength < samples[0].d; k++) {
        const d = (k + .5) * segmentLength;
        const near = samples.reduce((best, sample) => Math.abs(sample.d - d) < Math.abs(best.d - d) ? sample : best), front = near.d - d;
        if (Math.abs(front) > .04) continue;
        for (const [long, wide, fill] of [[.074, .80, '#ffd08c'], [.056, .58, '#c5281f'], [.026, .28, '#f0532f']]) {
          const [n, e, s, w] = [[0, long], [wide * near.w, 0], [0, -long], [-wide * near.w, 0]].map(([across, ahead]) => spot(near.anchor, across, front + ahead));
          if (!n || !e || !s || !w) continue;
          ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo((n.x + w.x) / 2, (n.y + w.y) / 2);
          for (const [corner, next] of [[n, e], [e, s], [s, w], [w, n]]) ctx.quadraticCurveTo(corner.x, corner.y, (corner.x + next.x) / 2, (corner.y + next.y) / 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();

    /* ---------- Food ---------- */
    for (const { food, x, y } of foods) {
      const r = state.radius * zoom;
      dot(x, y, r * 1.9, colors[food.type] + '3d');
      ctx.strokeStyle = colors[food.type]; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, Math.PI * 2); ctx.stroke();
      dot(x, y, r, colors[food.type]);
    }

    /* ---------- Head ---------- */
    const k = state.radius * zoom, blink = Math.sin(now * .0021) > .996 ? .15 : 1;
    ctx.save(); ctx.translate(middle, middle); ctx.scale(k, -k);
    const skull = grow => { ctx.beginPath(); ctx.moveTo(0, 2.35 + grow); ctx.bezierCurveTo(.80 + grow, 2.35 + grow, 1.02 + grow, 1.55, 1.36 + grow, .75); ctx.bezierCurveTo(1.78 + grow, -.25, 1.15, -1.25 - grow, 0, -1.25 - grow);
      ctx.bezierCurveTo(-1.15, -1.25 - grow, -1.78 - grow, -.25, -1.36 - grow, .75); ctx.bezierCurveTo(-1.02 - grow, 1.55, -.80 - grow, 2.35 + grow, 0, 2.35 + grow); ctx.closePath(); };
    skull(1.6 / k); ctx.fillStyle = '#5e1a1c'; ctx.fill(); skull(0); ctx.fillStyle = '#ff8a54'; ctx.fill();
    ctx.fillStyle = '#ffb07a'; ctx.beginPath(); ctx.ellipse(0, 1.55, .55, .62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a2320'; for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * .26, 1.86, .085, .13, side * .4, 0, Math.PI * 2); ctx.fill(); }
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(side * 1.0, .42, .60, .66 * blink, side * -.22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#141633'; ctx.beginPath(); ctx.ellipse(side * 1.06, .62, .37, .40 * blink, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(side * 1.06 + .12, .78, .13 * blink, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore(); ctx.restore();
  }
  return { update, projector: flat, reset() { chart = null; lastHead = null; }, get chart() { return chart; }, get snapshot() { return snapshot; } };
}

if (typeof module !== 'undefined') module.exports = { createChartProjector, createChartView };
