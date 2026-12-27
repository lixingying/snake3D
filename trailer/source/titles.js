// The words of the film, drawn on a transparent picture that is laid over the shots. With lang=en they are the words of the English version.
// All sizes are for a picture of 1920 × 1080 and grow with it.
const Q = new URLSearchParams(location.search), W = Number(Q.get('width')), H = Number(Q.get('height')), FPS = Number(Q.get('fps') || 60), U = H / 1080, TOTAL = 76, EN = Q.get('lang') === 'en';
const page = document.createElement('canvas'); page.width = W; page.height = H;
const c = page.getContext('2d', { willReadFrequently: Q.get('soft') === '1' });
const post = (where, body) => fetch(where, { method: 'POST', body });
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ramp = (t, a, b) => clamp((t - a) / (b - a)), smooth = x => x * x * (3 - 2 * x), out = (x, p = 3) => 1 - (1 - x) ** p, mix = (a, b, k) => a + (b - a) * k;
const CREAM = [255, 243, 218], GOLD = [255, 211, 107], INK = '10, 14, 40', colour = (k, a) => `rgba(${k.map(v => Math.round(v)).join(',')},${a})`, blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const SERIF = EN ? '"Iowan Old Style", Palatino, serif' : '"Noto Serif CJK SC", "Songti SC", serif', LATIN = '"Avenir Next", sans-serif', TITLE = SERIF;

/* ---------- Tools ---------- */
let dry = false; const spans = [], told = new Set(), moves = (a, b) => { const key = a.toFixed(3) + ':' + b.toFixed(3); if (!told.has(key)) { told.add(key); spans.push([a, b]); } };
// Measures a line once, letter by letter, so that every letter can move on its own.
const lines = new Map();
function setType(text, { size, weight = 600, family = SERIF, track = 0 }) {
  const key = [text, size, weight, family, track].join('|'); if (lines.has(key)) return lines.get(key);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.font = `${weight} ${size}px ${family}`; c.fontKerning = 'normal';
  const letters = [...text], places = []; let x = 0;
  // Some Latin letters move closer to the one before, as in “To”. And f and i stay apart, because each letter is drawn on its own.
  const wide = text => c.measureText(EN ? text.replace(/f(?=[fil])/g, 'f\u200c') : text).width;
  for (let i = 0; i < letters.length; i++) { const end = wide(letters.slice(0, i + 1).join('')); places.push(EN ? end - wide(letters[i]) + track * size * i : x); x = end + track * size * (i + 1); }
  // A full stop fills a whole square but stands in its corner, and the space after the last letter is empty too.
  let width = x - track * size; if (/[。，！？）]$/.test(text)) width -= size * .56; if (/^（/.test(text)) { width -= size * .5; for (let i = 0; i < places.length; i++) places[i] -= size * .5; }
  c.restore(); const line = { letters, places, width, font: `${weight} ${size}px ${family}` }; lines.set(key, line); return line;
}
/* style: { size, weight, family, track, x, y, align, tint, alpha, glow } ; time: letters rise one after another, and leave together. */
function write(text, style, t, from, to, { step = .035, rise = .5, lift = 14, leave = .30, soft = 5, sweep = 0 } = {}) {
  if (t < from || t > to) return;
  const line = setType(text, style), { x, y, align = 'left', tint = CREAM, alpha = 1, glow = 0, shade = .55, size } = style, left = x - (align === 'center' ? line.width / 2 : align === 'right' ? line.width : 0), gone = smooth(ramp(t, to - leave, to));
  if (dry) { moves(from, from + line.letters.length * step + rise * 1.3 + sweep); moves(to - leave, to); return; }
  c.font = line.font; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  // Latin letters stand so close that the shadow of each would fall on the one before. So in English all shadows come first, thrown by letters far outside the picture.
  for (const pass of EN ? ['shadows', 'letters'] : ['both']) for (let i = 0; i < line.letters.length; i++) {
    const k = out(ramp(t, from + i * step, from + i * step + rise)), a = k * (1 - gone) * alpha; if (a <= .003 || line.letters[i] === ' ') continue;
    const fresh = sweep ? 1 - smooth(ramp(t, from + i * step + rise * .3, from + i * step + rise * .3 + sweep)) : 0, px = left + line.places[i], py = y + (1 - k) * lift - gone * lift * .35, blur = (1 - k) * soft;
    // A soft shadow holds the letters on bright ground.
    const dark = pass !== 'letters', away = pass === 'shadows' ? 6000 : 0;
    c.shadowColor = dark ? `rgba(${INK}, ${shade * a})` : 'transparent'; c.shadowBlur = dark ? size * .34 * U : 0; c.shadowOffsetX = away * U; c.shadowOffsetY = dark ? size * .03 * U : 0; c.filter = blur > .15 ? `blur(${(blur * U).toFixed(2)}px)` : 'none';
    c.fillStyle = colour(blend(tint, GOLD, fresh), a); c.fillText(line.letters[i], px - away, py);
    if (dark && (glow || fresh)) { c.shadowColor = colour(GOLD, (glow + fresh * .9) * a); c.shadowBlur = size * mix(.24, .5, fresh) * U; c.shadowOffsetY = 0; c.fillText(line.letters[i], px - away, py); }
  }
  c.filter = 'none'; c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetX = c.shadowOffsetY = 0;
}
// A soft dark ground behind the words, without any visible edge.
function ground(x, y, rx, ry, power, t, from, to) {
  if (dry) { moves(from, from + .45); moves(to - .4, to); return; }
  const a = power * smooth(ramp(t, from, from + .45)) * (1 - smooth(ramp(t, to - .4, to))); if (a < .004) return;
  c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (let i = 0; i <= 12; i++) { const r = i / 12; g.addColorStop(r, `rgba(${INK}, ${a * (1 - smooth(r)) ** 1.15})`); }
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
}
/* ---------- Kinds of text ---------- */
const caption = (from, to, text, english, { y = 962, x = 960, size = 50, dark = .55, wide = 760 } = {}) => t => {
  if (t < from || t > to) return;
  ground(x, 1130, wide * 1.35, 400, dark, t, from, to);
  write(text, { size, weight: 600, x, y, align: 'center', track: .05 }, t, from, to);
  write(english, { size: 25, weight: 500, family: LATIN, x, y: y + 47, align: 'center', track: .03, alpha: .88 }, t, from + .16, to, { step: .009, lift: 8, soft: 3 });
};
const world = (from, to, number, name, place, sentence, english, dark = .80, high = 1150) => t => {
  if (t < from || t > to) return;
  const x = 118, y = 846;
  ground(40, high, 1360, 800 + (1150 - high) * .75, dark, t, from, to);
  // Above the name: the little world, in gold, and both English names.
  write(place[0], { size: 33, weight: 700, x, y: y - 124, track: .10, tint: GOLD, shade: .75 }, t, from + .20, to, { step: .04, lift: 10 });
  write(place[1], { size: 22, weight: 600, family: LATIN, x: x + setType(place[0], { size: 33, weight: 700, track: .10 }).width + 24, y: y - 126, track: .10, alpha: .92, shade: .75 }, t, from + .28, to, { step: .012, lift: 8, soft: 3 });
  write(name, { size: 108, weight: 700, x: x - 5, y, track: .03, shade: .65 }, t, from + .02, to, { step: .05, lift: 26, rise: .6, soft: 9 });
  if (dry) { moves(from + .18, from + .95); moves(to - .3, to); }
  // A thin golden line opens between the name and the sentence.
  const k = out(ramp(t, from + .18, from + .95), 4) * (1 - smooth(ramp(t, to - .3, to))); c.fillStyle = colour(GOLD, .9 * k); c.fillRect(x, y + 33, 92 * k, 2.6);
  write(sentence, { size: 41, weight: 600, x, y: y + 96, track: .035, shade: .7 }, t, from + .42, to, { step: .032, lift: 12 });
  write(english, { size: 25, weight: 500, family: LATIN, x: x + 1, y: y + 140, track: .025, alpha: .92, shade: .75 }, t, from + .62, to, { step: .007, lift: 8, soft: 3 });
};
const title = (from, to, { y = 590, small = true } = {}) => t => {
  if (t < from || t > to) return;
  ground(960, y - 10, 900, 330, .30, t, from, to);
  write('蛇蛇教你学拓扑', { size: 122, weight: 700, family: TITLE, x: 960, y, align: 'center', track: .075, tint: [255, 240, 207], glow: .28 }, t, from, to, { step: .055, rise: .75, lift: 30, soft: 12, sweep: .8, leave: .4 });
  if (small) write('SNAKE ON SURFACES', { size: 30, weight: 500, family: LATIN, x: 960, y: y + 76, align: 'center', track: .40, alpha: .92 }, t, from + .45, to, { step: .02, lift: 10, soft: 4, leave: .4 });
};
/* ---------- The same in English ---------- */
// Latin letters are lower and narrower than Chinese ones: they stand larger and closer together, and follow each other faster. A list of words makes several rows.
const say = (from, to, text, { y = 984, x = 960, dark = .55 } = {}) => t => {
  if (t < from || t > to) return;
  const style = { size: 58, weight: 600, x, align: 'center', track: .004 }, rows = [].concat(text);
  ground(x, 1130, Math.max(1000, ...rows.map(row => setType(row, style).width * 1.75)), 400, dark, t, from, to);
  rows.forEach((row, i) => write(row, { ...style, y: y - (rows.length - 1 - i) * 68 }, t, from + i * .2, to, { step: .012 }));
};
const visit = (from, to, name, land, sentence, dark = .80, high = 1150) => t => {
  if (t < from || t > to) return;
  const x = 118, rows = [].concat(sentence), y = 860 - (rows.length - 1) * 55;
  ground(40, high, 1460, 800 + (1150 - high) * .75, dark, t, from, to);
  write(land, { size: 27, weight: 600, family: LATIN, x: x + 2, y: y - 113, track: .20, tint: GOLD, shade: .75 }, t, from + .20, to, { step: .02, lift: 10, soft: 3 });
  write(name, { size: 108, weight: 700, x: x - 4, y, shade: .65 }, t, from + .02, to, { step: .026, lift: 26, rise: .6, soft: 9 });
  if (dry) { moves(from + .18, from + .95); moves(to - .3, to); }
  const k = out(ramp(t, from + .18, from + .95), 4) * (1 - smooth(ramp(t, to - .3, to))); c.fillStyle = colour(GOLD, .9 * k); c.fillRect(x, y + 41, 92 * k, 2.6);
  rows.forEach((row, i) => write(row, { size: 46, weight: 600, x, y: y + 102 + i * 55, track: .004, shade: .7 }, t, from + .42 + i * .22, to, { step: .011, lift: 12 }));
};
const heading = (from, to, y) => t => {
  if (t < from || t > to) return;
  ground(960, y - 10, 1000, 330, .30, t, from, to);
  write('Snake on Surfaces', { size: 120, weight: 700, x: 960, y, align: 'center', track: .004, tint: [255, 240, 207], glow: .28 }, t, from, to, { step: .026, rise: .75, lift: 30, soft: 12, sweep: .8, leave: .4 });
  write('LEARN TOPOLOGY FROM A SNAKE', { size: 27, weight: 500, family: LATIN, x: 960, y: y + 70, align: 'center', track: .32, alpha: .92 }, t, from + .45, to, { step: .013, lift: 10, soft: 4, leave: .4 });
};
/* ---------- Keys of the player ---------- */
let keys = null;
function keycaps(from, to, x, y, wide) {
  return t => {
    if (t < from || t > to || !keys) return;
    if (dry) { moves(from, to); return; }
    const now = Math.round((t - 54) * 60), show = out(ramp(t, from, from + .5)) * (1 - smooth(ramp(t, to - .3, to)));
    for (const side of [-1, 1]) {
      // Light follows the real key: at once when it goes down, softly when it comes up.
      let on = 0; for (let n = 0; n < 12; n++) if (keys[now - n]?.turn === side) { on = Math.max(on, 1 - n / 12); }
      const s = 62, cx = x + side * wide, press = on * 3; c.save(); c.translate(cx, y + press + (1 - show) * 14); c.globalAlpha = show;
      c.shadowColor = `rgba(${INK}, .5)`; c.shadowBlur = 18 * U; c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, 15); c.fillStyle = colour(blend([19, 27, 70], GOLD, on), .92); c.fill(); c.shadowBlur = 0; c.shadowColor = 'transparent';
      c.lineWidth = 1.6; c.strokeStyle = colour(blend([255, 236, 203], [255, 246, 214], on), mix(.42, .9, on)); c.stroke();
      if (on > .02) { c.shadowColor = colour(GOLD, .75 * on); c.shadowBlur = 34 * U; c.fillStyle = colour(GOLD, on); c.fill(); c.shadowBlur = 0; c.shadowColor = 'transparent'; }
      c.beginPath(); c.lineWidth = 4.2; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = colour(blend(CREAM, [51, 32, 10], on), 1); c.moveTo(-side * 11, 0); c.lineTo(side * 11, 0); c.moveTo(side * 2, -9.5); c.lineTo(side * 11.5, 0); c.lineTo(side * 2, 9.5); c.stroke(); c.restore();
    }
  };
}
const tag = (from, to) => t => { if (t < from || t > to) return; if (dry) { moves(from, from + .4); moves(to - .25, to); return; } const show = smooth(ramp(t, from, from + .4)) * (1 - smooth(ramp(t, to - .25, to))), x = 960, y = 44; c.save(); c.globalAlpha = show;
  c.fillStyle = `rgba(${INK}, .58)`; c.beginPath(); c.roundRect(x - 122, y - 19, 244, 38, 19); c.fill(); c.fillStyle = colour(GOLD, 1); c.beginPath(); c.arc(x - 100, y, 4.5, 0, 7); c.fill();
  c.font = `600 19px ${SERIF}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = colour(CREAM, 1); c.letterSpacing = '2px'; c.fillText('实机画面', x - 84, y + .5); c.font = `600 13.5px ${LATIN}`; c.letterSpacing = '1.4px'; c.fillStyle = colour(CREAM, .8); c.fillText('REAL PLAY', x + 16, y + 1); c.letterSpacing = '0px'; c.restore(); };
const label = (from, to) => t => { if (t < from || t > to) return; if (dry) { moves(from, from + .4); moves(to - .25, to); return; } const show = smooth(ramp(t, from, from + .4)) * (1 - smooth(ramp(t, to - .25, to))), x = 960, y = 44; c.save(); c.globalAlpha = show;
  c.font = `600 15px ${LATIN}`; c.letterSpacing = '2.2px'; const words = c.measureText('ACTUAL GAMEPLAY').width - 2.2, wide = words + 56, left = x - wide / 2;
  c.fillStyle = `rgba(${INK}, .58)`; c.beginPath(); c.roundRect(left, y - 19, wide, 38, 19); c.fill(); c.fillStyle = colour(GOLD, 1); c.beginPath(); c.arc(left + 22, y, 4.5, 0, 7); c.fill();
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = colour(CREAM, 1); c.fillText('ACTUAL GAMEPLAY', left + 36, y + 1); c.letterSpacing = '0px'; c.restore(); };

/* ---------- The whole film ---------- */
const CHINESE = [
  caption(.75, 2.35, '你一定玩过贪吃蛇。', 'You have played Snake before.', { dark: .3 }),
  caption(2.5, 4.3, '从右边出去，从左边回来。', 'Leave on the right, come back on the left.', { dark: .2 }),
  caption(4.45, 5.95, '从上面出去，从下面回来。', 'Leave at the top, come back at the bottom.', { dark: .2 }),
  caption(6.1, 7.85, '上边和下边，其实连着。', 'Top and bottom are joined.', { dark: .2 }),
  caption(8.0, 9.85, '左边和右边，也连着。', 'So are left and right.', { dark: .3 }),
  caption(10.9, 13.85, '原来，你一直在甜甜圈上玩。', 'All along, you were playing on a doughnut.', { dark: .72, wide: 860 }),
  title(14.35, 17.15, { y: 600 }),
  world(18.12, 21.9, 1, '球面', ['草甸', 'SPHERE · THE MEADOW'], '随便哪个环，都能缩成一点。', 'Every loop shrinks to a point.'),
  world(22.08, 25.9, 2, '环面', ['环礁', 'TORUS · THE LAGOON'], '绕过洞的环，怎么也缩不掉。', 'A loop around the hole never does.'),
  world(26.08, 29.9, 3, '双孔曲面', ['雪原', 'DOUBLE TORUS · THE SNOWFIELD'], '多一个洞，多出许多绕法。', 'One more hole, many more ways around.', .98, 1000),
  world(30.08, 33.9, 4, '莫比乌斯带', ['沙丘', 'MÖBIUS STRIP · THE DUNES'], '走完一圈，到了背面。', 'Go round once, and you are on the back.'),
  world(34.08, 37.9, 5, '射影平面', ['晶洞', 'PROJECTIVE PLANE · THE CRYSTAL GROTTO'], '三维空间装不下它，只好穿过自己。', 'It does not fit into our space, so it passes through itself.'),
  world(38.08, 41.9, 6, '克莱因瓶', ['瓶中海', 'KLEIN BOTTLE · THE BOTTLED SEA'], '爬着爬着，外面就成了里面。', 'Keep crawling, and outside becomes inside.'),
  caption(42.35, 44.25, '绕一圈，咬住自己的尾巴。', 'Go around and bite your own tail.', { dark: .62 }),
  caption(44.5, 47.8, '能缩成一点的环，不算。', 'A loop that shrinks to a point does not count.', { y: 922, dark: .74, wide: 860 }),
  t => write('（球面上随便哪种环都算赢。）', { size: 28, weight: 500, x: 960, y: 1027, align: 'center', track: .03, alpha: .86 }, t, 46.05, 47.8, { step: .012, lift: 6 }),
  caption(50.35, 53.8, '缩不掉的环，就赢了。', 'A loop that cannot shrink wins.', { dark: .62 }),
  tag(54.15, 61.9),
  caption(54.3, 56.7, '按住左右键，转向。', 'Hold a key to steer.', { dark: .5 }),
  keycaps(54.3, 56.7, 960, 945, 330),
  caption(57.0, 59.4, '蛇头上方，有一台跟拍的镜头。', 'A camera flies above its head.', { x: 520, y: 925, dark: .62, wide: 640 }),
  caption(59.7, 61.9, '绕到背面，也看得见它。', 'Even behind the world, you can see it.', { dark: .5 }),
  title(66.0, 75.2, { y: 560 }),
  t => { write('六个曲面，六个小世界。', { size: 41, weight: 600, x: 960, y: 712, align: 'center', track: .06, alpha: .97 }, t, 67.6, 75.0, { step: .03, leave: .5 });
    write('用浏览器打开就能玩', { size: 30, weight: 500, x: 960, y: 780, align: 'center', track: .08, alpha: .92 }, t, 69.0, 74.9, { step: .025, leave: .5 });
    write('www.xingyingli.com/snake3D', { size: 33, weight: 600, family: LATIN, x: 960, y: 826, align: 'center', track: .035, tint: GOLD }, t, 69.3, 74.9, { step: .012, lift: 8, soft: 3, leave: .5 }); },
];
const ENGLISH = [
  say(.75, 2.35, 'You’ve played Snake before.', { dark: .3 }),
  say(2.5, 4.3, 'Out on the right, in on the left.', { dark: .2 }),
  say(4.45, 5.95, 'Out at the top, in at the bottom.', { dark: .2 }),
  say(6.1, 7.85, 'Top and bottom are joined.', { dark: .2 }),
  say(8.0, 9.5, 'So are left and right.', { dark: .3 }),
  say(10.9, 13.85, 'All along, you were playing on a doughnut.', { dark: .72 }),
  heading(14.35, 17.15, 600),
  visit(18.12, 21.9, 'Sphere', 'THE MEADOW', 'Every loop shrinks to a point.'),
  visit(22.08, 25.9, 'Torus', 'THE LAGOON', 'A loop around the hole never does.'),
  visit(26.08, 29.9, 'Double Torus', 'THE SNOWFIELD', 'One more hole, many more ways around.', .98, 1000),
  visit(30.08, 33.9, 'Möbius Strip', 'THE DUNES', 'One lap, and you’re on the other side.'),
  visit(34.08, 37.9, 'Projective Plane', 'THE CRYSTAL GROTTO', ['It won’t fit in 3D space,', 'so it passes through itself.']),
  visit(38.08, 41.9, 'Klein Bottle', 'THE BOTTLED SEA', ['Keep crawling,', 'and outside becomes inside.']),
  say(42.35, 44.25, 'Go around and bite your own tail.', { dark: .62 }),
  say(44.5, 47.8, 'A loop that shrinks to a point doesn’t count.', { y: 950, dark: .74 }),
  t => write('(On the sphere, any loop wins.)', { size: 32, weight: 400, x: 960, y: 1010, align: 'center', track: .006, alpha: .9 }, t, 46.05, 47.8, { step: .008, lift: 6 }),
  say(50.35, 53.8, 'A loop that cannot shrink wins.', { dark: .62 }),
  label(54.15, 61.9),
  say(54.3, 56.7, 'Hold left or right to steer.', { dark: .5 }),
  keycaps(54.3, 56.7, 960, 965, 450),
  say(57.0, 59.4, ['A camera flies', 'above the snake.'], { x: 520, y: 960, dark: .62 }),
  say(59.7, 61.9, 'You can see it even on the far side.', { dark: .62 }),
  heading(66.0, 75.2, 560),
  t => { write('Six surfaces, six small worlds.', { size: 44, weight: 600, x: 960, y: 716, align: 'center', track: .006, alpha: .97 }, t, 67.6, 75.0, { step: .012, leave: .5 });
    write('Play it in your browser', { size: 32, weight: 400, x: 960, y: 782, align: 'center', track: .01, alpha: .92 }, t, 69.0, 74.9, { step: .012, leave: .5 });
    write('www.xingyingli.com/snake3D', { size: 33, weight: 600, family: LATIN, x: 960, y: 828, align: 'center', track: .035, tint: GOLD }, t, 69.3, 74.9, { step: .012, lift: 8, soft: 3, leave: .5 }); },
];
const FILM = EN ? ENGLISH : CHINESE;
function draw(t) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(U, 0, 0, U, (W - 1920 * U) / 2, 0); for (const part of FILM) part(t); }
const read = () => c.getImageData(0, 0, W, H).data;

// Before the first picture the whole film is run through without drawing, and every text says when it moves.
function plan() { dry = true; for (let t = 0; t < TOTAL; t += .02) for (const part of FILM) part(t); dry = false; spans.sort((x, y) => x[0] - y[0]); }
function still(t) { const back = 1.5 / FPS; for (const [a, b] of spans) if (t > a - back && t < b + back) return false; return true; }
(async () => {
  try {
    for (const [weight, family] of [[400, SERIF], [500, SERIF], [600, SERIF], [700, SERIF], [500, LATIN], [600, LATIN]]) { c.font = `${weight} 40px ${family}`; c.fillText('蛇 Snake', 0, 50); }
    try { keys = await (await fetch(`/film/out/gameA${EN ? '-en' : ''}.json`)).json(); } catch {}
    plan(); await post('/ready', '');
    const name = Q.get('sheet') || 'titles';
    if (Q.get('stills')) { let i = 0; for (const s of Q.get('stills').split(',')) { draw(Number(s)); if (Q.get('ground')) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-over'; c.fillStyle = Q.get('ground') === '1' ? '#3d6d8c' : '#' + Q.get('ground'); c.fillRect(0, 0, W, H); c.restore(); } await post(`/still?name=${name}-${String(i++).padStart(2, '0')}.${Q.get('ground') ? 'jpg' : 'png'}&size=${W}x${H}`, read()); } }
    else { const from = Math.round(Number(Q.get('from') || 0) * FPS), to = Math.round(Number(Q.get('to') || TOTAL) * FPS); let sent = null, body = null, drawn = 0; for (let n = from; n < to; n++) { const t = (n + .5) / FPS; if (!body || !still(t)) { draw(t); body = read().slice(); drawn++; } await sent; sent = post('/frame', body); } await sent; await post('/log', 'drew ' + drawn + ' of ' + (to - from) + ' pictures'); }
    await post('/done', '');
  } catch (error) { await post('/failed', String(error.stack || error)); }
})();
