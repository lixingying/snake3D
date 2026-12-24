// Films the real game page. Its clock is stepped by hand, and a pilot presses the real keys.
//   node play.mjs NAME --map torus --seed 5 [--warm 12] [--seconds 3] [--every 1] [--scale 2] [--lang zh] [--pilot food|FILE.js] [--stills 0,1,2]
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
const HERE = import.meta.dirname, GAME = process.env.GAME || path.resolve(HERE, '../..'), argv = process.argv.slice(2), options = {}, names = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) options[argv[i].slice(2)] = argv[++i]; else names.push(argv[i]);
const name = names[0], W = 1920, H = 1080, scale = Number(options.scale || 2), FPS = 60, warm = Number(options.warm ?? 8), seconds = Number(options.seconds || 3), sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const file = path.normalize(path.join(GAME, decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (!file.startsWith(GAME) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); if (file.endsWith('snake3d.html') && scale > 2) return r.end(fs.readFileSync(file, 'utf8').replace('Math.min(window.devicePixelRatio || 1, 2)', `Math.min(window.devicePixelRatio || 1, ${scale})`)); fs.createReadStream(file).pipe(r); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
let lock = 0; const base = path.join(HERE, 'cache'); for (let i = 0; i < 9; i++) { const file = path.join(base, i + '.lock'); try { process.kill(Number(fs.readFileSync(file, 'utf8')), 0); } catch { fs.writeFileSync(file, String(process.pid)); lock = i; break; } }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--use-angle=metal', '--enable-gpu', '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--window-size=${W},${H}`, '--remote-debugging-port=0', '--disk-cache-dir=' + path.join(base, String(lock)), '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const stop = async code => { const over = new Promise(r => chrome.on('exit', r)); chrome.kill(); await Promise.race([over, sleep(2500)]); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} process.exit(code); };
process.on('SIGTERM', () => stop(1)); process.on('SIGINT', () => stop(1));
const limit = setTimeout(() => { console.log('FAILED to start'); stop(1); }, 40000);
let port = null, tab = null; for (let i = 0; i < 200 && !port; i++) { try { port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await sleep(50); } }
for (let i = 0; i < 100 && !tab; i++) { try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { await sleep(50); } }
const socket = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map(); let id = 0; await new Promise(r => socket.addEventListener('open', r));
const call = (method, params = {}) => new Promise((resolve, reject) => { waiting.set(++id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
socket.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(JSON.stringify(m.error))) : w.resolve(m.result); } else if (m.method === 'Runtime.exceptionThrown') console.log('[page]', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
const run = async expression => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
await call('Page.enable'); await call('Runtime.enable'); await call('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: scale, mobile: false });
await call('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  let now = 0, id = 1, seed = ${Number(options.seed || 1)}; const frames = new Map(), timers = new Map(), seen = new Map();
  performance.now = () => now; Date.now = () => 1766000000000 + now;
  window.requestAnimationFrame = f => { frames.set(++id, f); return id; }; window.cancelAnimationFrame = i => frames.delete(i);
  window.setTimeout = (f, ms = 0, ...a) => { timers.set(++id, { at: now + Math.max(0, ms || 0), f, a }); return id; }; window.setInterval = (f, ms, ...a) => { timers.set(++id, { at: now + ms, every: Math.max(1, ms), f, a }); return id; };
  window.clearTimeout = window.clearInterval = i => timers.delete(i);
  Math.random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  window.__now = () => now; window.__seed = n => { seed = n; };
  window.__step = ms => { now += ms;
    for (const [i, t] of [...timers]) while (timers.has(i) && t.at <= now) { if (t.every) t.at += t.every; else timers.delete(i); if (typeof t.f === 'function') t.f(...t.a); }
    const list = [...frames.values()]; frames.clear(); for (const f of list) f(now);
    for (const a of document.getAnimations()) { if (!seen.has(a)) { seen.set(a, now); a.pause(); } try { a.currentTime = now - seen.get(a); const end = a.effect?.getComputedTiming().endTime; if (Number.isFinite(end) && a.currentTime >= end) a.finish(); } catch {} } };
  const held = { ArrowLeft: false, ArrowRight: false };
  window.__press = turn => { for (const [key, on] of [['ArrowLeft', turn < 0], ['ArrowRight', turn > 0]]) if (held[key] !== on) { held[key] = on; document.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key, bubbles: true, cancelable: true })); } };
})()` });
await call('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/snake3d.html?map=${options.map || 'torus'}&lang=${options.lang || 'zh'}&debug=1` });
for (let i = 0; i < 600; i++) { if (await run('window.__step && window.__step(1), !!window.snakeDebug')) break; await sleep(50); }
clearTimeout(limit);
await run('document.fonts.ready.then(() => 1)');
// The page may take longer or shorter to load. From here on everything is the same each time.
await run(`window.__step(Math.max(0, 5000 - window.__now())), window.__seed(${Number(options.seed || 1)}), document.getElementById('restart').click(), 1`);
await run(fs.readFileSync(path.join(HERE, options.pilot && options.pilot !== 'food' ? options.pilot : 'pilot.js'), 'utf8') + ';1');
const shot = async (file, quality = 96) => { const { data } = await call('Page.captureScreenshot', { format: 'jpeg', quality, fromSurface: true, optimizeForSpeed: true }); const buffer = Buffer.from(data, 'base64'); if (file) fs.writeFileSync(file, buffer); return buffer; };
const step = () => run(`window.__pilot(), window.__step(${1000 / FPS}), 1`);
await run('window.__draw = snakeDebug.renderer.render; snakeDebug.renderer.render = () => {}; 1');
for (let i = 0; i < Math.round(warm * FPS); i += 10) await run(`for (let k = 0; k < Math.min(10, ${Math.round(warm * FPS)} - ${i}); k++) { window.__pilot(); window.__step(${1000 / FPS}); } 1`);
await run('snakeDebug.renderer.render = window.__draw; 1');
if (options.survey) { console.log(await run('JSON.stringify(window.__survey())')); await stop(0); }
if (options.stills) {
  let n = 0; for (const [i, s] of options.stills.split(',').entries()) { while (n < Number(s) * FPS) { await step(); n++; } await shot(path.join(HERE, 'stills', `${name}-${String(i).padStart(2, '0')}.jpg`), 90); }
  console.log(JSON.stringify(await run('window.__report?.()')));
} else {
  const out = path.join(HERE, 'out', name + '.mp4'), encoder = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv444p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const began = Date.now(), total = Math.round(seconds * FPS), log = [];
  for (let n = 0; n < total; n++) { await step(); const picture = await shot(null); if (!encoder.stdin.write(picture)) await new Promise(r => encoder.stdin.once('drain', r)); log.push(await run('window.__report?.()')); }
  encoder.stdin.end(); await new Promise(r => encoder.on('close', r)); fs.writeFileSync(path.join(HERE, 'out', name + '.json'), JSON.stringify(log)); console.log('wrote', out, total, 'frames in', ((Date.now() - began) / 1000).toFixed(0), 's');
}
await stop(0);
