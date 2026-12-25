// The words of the cover. They are drawn on an empty page, the snake is cut out of them so that it stands in front, and the picture goes underneath.
// All sizes are for a picture of 1920 × 1080 and grow with it.
const Q = new URLSearchParams(location.search), W = Number(Q.get('width')), H = Number(Q.get('height')), U = H / 1080;
const sheet = () => { const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; return canvas.getContext('2d', { willReadFrequently: true }); };
const c = sheet(), post = (where, body) => fetch(where, { method: 'POST', body }), picture = async name => { const image = new Image(); image.src = '/film/stills/' + name; await image.decode(); return image; };
const FONT = '900 222px "Noto Serif CJK SC"', SIZE = 222, LINE = 220, TRACK = .012 * SIZE, GAP = .085 * SIZE, INK = '8, 11, 34';
// The first snake is a snake of the old screen.
const OLD = ['...##.......##...', '...##.......##...', '...##....########', '########.########', '########.##....##', '##.##.##.##....##', '##.##.##.........', '##.##.##..##...##', '########..##..###',
  '########..##.###.', '...##.....#####..', '...##.....####...', '...##.....##.....', '...##.#...##.....', '#######...##...##', '########..#######', '......##..#######'], REST = '蛇教你学拓扑', STEP = .90 * SIZE / OLD.length;

function squares(x, y) {
  const s = STEP * .93, light = c.createLinearGradient(0, y, 0, y + OLD.length * STEP); light.addColorStop(0, '#ecfabf'); light.addColorStop(1, '#c4e56c');
  for (const pass of ['shadow', 'side', 'top']) OLD.forEach((row, j) => [...row].forEach((sign, i) => {
    if (sign !== '#') return;
    c.shadowColor = pass === 'shadow' ? `rgba(${INK}, .85)` : 'transparent'; c.shadowBlur = pass === 'shadow' ? STEP * 1.6 * U : 0; c.fillStyle = pass === 'top' ? light : '#5f7d2b';
    c.beginPath(); c.roundRect(x + i * STEP, y + j * STEP, s, pass === 'side' ? s + STEP * .16 : s, STEP * .13); c.fill();
  }));
}
function line(places) {
  const paint = () => { for (const [letter, x] of places) c.fillText(letter, x, LINE); };
  c.shadowColor = `rgba(${INK}, .8)`; c.shadowOffsetY = SIZE * .035 * U; c.fillStyle = `rgb(${INK})`; for (const blur of [.22, .06]) { c.shadowBlur = SIZE * blur * U; paint(); }
  c.shadowColor = 'transparent'; c.shadowBlur = c.shadowOffsetY = 0;
  const gold = c.createLinearGradient(0, LINE - SIZE * .86, 0, LINE + SIZE * .10); gold.addColorStop(0, '#fffaf0'); gold.addColorStop(.45, '#fffaf0'); gold.addColorStop(1, '#ffd070'); c.fillStyle = gold; paint();
}
(async () => {
  try {
    const scene = await picture('cover-scene-00.jpg'), mask = await picture('cover-mask-00.jpg');
    c.font = FONT; c.fillText(REST, 0, 300); await post('/ready', ''); c.clearRect(0, 0, W, H); c.setTransform(U, 0, 0, U, 0, 0);
    // The sky is a little darker behind the title.
    const shade = c.createLinearGradient(0, 0, 0, 430); shade.addColorStop(0, `rgba(${INK}, .62)`); shade.addColorStop(1, `rgba(${INK}, 0)`); c.fillStyle = shade; c.fillRect(0, 0, 1920, 430);
    let wide = .90 * SIZE + GAP; const places = [...REST].map(letter => { const at = wide; wide += c.measureText(letter).width + TRACK; return [letter, at]; }), left = (1920 - wide + TRACK) / 2;
    squares(left, LINE - SIZE * .845); line(places.map(([letter, x]) => [letter, left + x]));
    // The snake throws a soft shadow on the words and covers them.
    const cut = sheet(); cut.drawImage(mask, 0, 0, W, H); const pixels = cut.getImageData(0, 0, W, H), d = pixels.data; let most = 1; for (let i = 0; i < d.length; i += 4) most = Math.max(most, d[i]);
    for (let i = 0; i < d.length; i += 4) { d[i + 3] = Math.min(255, d[i] / most * 255); [d[i], d[i + 1], d[i + 2]] = [8, 11, 34]; } cut.putImageData(pixels, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = .7; c.filter = `blur(${9 * U}px)`; c.drawImage(cut.canvas, 0, -4 * U);
    c.filter = 'none'; c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; c.drawImage(cut.canvas, 0, 0);
    c.globalCompositeOperation = 'destination-over'; c.drawImage(scene, 0, 0, W, H);
    await post(`/still?name=cover.jpg&size=${W}x${H}`, c.getImageData(0, 0, W, H).data); await post('/done', '');
  } catch (error) { await post('/failed', String(error.stack || error)); }
})();
