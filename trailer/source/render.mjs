// Drives the film page in headless Chrome and feeds its frames to ffmpeg.
//   node render.mjs SHOT [--size 1920x1080] [--from 0] [--to END] [--fps 60] [--moments 8] [--lens 4] [--out out/SHOT.mp4]
//   node render.mjs SHOT --stills 0.5,1.2,3 [--sheet name]     single pictures
//   node render.mjs --eval FILE.js                             run a script in the page and print its value
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
const HERE = import.meta.dirname, GAME = process.env.GAME || path.resolve(HERE, '../..');
const argv = process.argv.slice(2), options = {}, names = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) options[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? 'yes' : argv[++i]; else names.push(argv[i]);
const [width, height] = (options.size || '1920x1080').split('x').map(Number), fps = Number(options.fps || 60), shot = names[0] || 'none';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.wav': 'audio/wav' };
let encoder = null, done = null, failed = null, count = 0, began = 0;
const finished = new Promise((resolve, reject) => { done = resolve; failed = reject; });

const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://x');
  if (request.method === 'POST') {
    const parts = [];
    request.on('data', part => parts.push(part));
    request.on('end', async () => {
      const body = Buffer.concat(parts);
      if (url.pathname === '/frame') {
        if (!count++) began = Date.now();
        if (!encoder.stdin.write(body)) await new Promise(resolve => encoder.stdin.once('drain', resolve));
        if (count % 60 === 0) console.log(`${shot} ${count} frames, ${((Date.now() - began) / (count - 1)).toFixed(0)} ms each`);
      } else if (url.pathname === '/still') {
        const file = path.join(HERE, 'stills', path.basename(url.searchParams.get('name')));
        const convert = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', url.searchParams.get('size'), '-i', '-', ...(options.page ? [] : ['-vf', 'vflip']), '-frames:v', '1', '-q:v', '2', '-update', '1', file]);
        convert.stdin.end(body); await new Promise(resolve => convert.on('close', resolve));
        console.log('still', file);
      } else if (url.pathname === '/log') console.log(body.toString());
      else if (url.pathname === '/ready') ready = true;
      else if (url.pathname === '/done') done(body.toString());
      else if (url.pathname === '/failed') failed(new Error(body.toString()));
      response.writeHead(204); response.end();
    });
    return;
  }
  const base = url.pathname.startsWith('/game/') ? GAME : HERE, file = path.normalize(path.join(base, decodeURIComponent(url.pathname.replace(/^\/(game|film)\//, ''))));
  if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { response.writeHead(404); return response.end(); }
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(response);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port, home = `http://127.0.0.1:${port}`;

// Libraries come from a cache that survives, one for each recorder running at the same time.
let lock = null;
function cacheFor(skip) { const base = path.join(HERE, 'cache'); fs.mkdirSync(base, { recursive: true });
  for (let i = 0; i < 9; i++) { if (skip.includes(i)) continue; const file = path.join(base, i + '.lock'); try { const pid = Number(fs.readFileSync(file, 'utf8')); process.kill(pid, 0); } catch { fs.writeFileSync(file, String(process.pid)); lock = i; return path.join(base, String(i)); } }
  return path.join(base, 'extra'); }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let chrome = null, profile = null, call = null;
// The cache belongs to one browser at a time, so wait until it is really gone.
async function close() {
  if (chrome && chrome.exitCode === null && chrome.signalCode === null) { const over = new Promise(resolve => chrome.on('exit', resolve)); chrome.kill(); await Promise.race([over, sleep(2500)]); if (chrome.exitCode === null && chrome.signalCode === null) { chrome.kill('SIGKILL'); await Promise.race([over, sleep(1500)]); } }
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
}
const stop = async code => { await close(); process.exit(code); };
process.on('SIGINT', () => stop(1)); process.on('SIGTERM', () => stop(1));
async function open(skip) {
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
  chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
    '--use-angle=metal', '--enable-gpu', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--force-color-profile=srgb', '--disable-gpu-watchdog',
    `--window-size=${Math.min(1920, width)},${Math.min(1080, height)}`, '--remote-debugging-port=0', '--disk-cache-dir=' + cacheFor(skip), '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  let debugging = null, tab = null;
  for (let i = 0; i < 200 && !debugging; i++) { try { debugging = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await sleep(50); } }
  for (let i = 0; i < 100 && !tab; i++) { try { tab = (await (await fetch(`http://127.0.0.1:${debugging}/json`)).json()).find(t => t.type === 'page'); } catch { await sleep(50); } }
  const socket = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map(); let id = 0;
  await new Promise(resolve => socket.addEventListener('open', resolve));
  call = (method, params = {}) => new Promise((resolve, reject) => { waiting.set(++id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) { const { resolve, reject } = waiting.get(message.id); waiting.delete(message.id); message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result); }
    else if (message.method === 'Inspector.targetCrashed') failed(new Error('The page crashed'));
    else if (message.method === 'Runtime.exceptionThrown') { const d = message.params.exceptionDetails; failed(new Error(d.exception?.description || d.text)); }
    else if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'log'].includes(message.params.type)) console.log('[page]', message.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 1800));
  });
  await call('Page.enable'); await call('Runtime.enable'); await call('Inspector.enable');
  return true;
}
// Now and then the browser hangs while it starts. Then try again with another cache.
for (let round = 0, skip = []; ; round++) {
  if (await Promise.race([open(skip), sleep(12000).then(() => false)])) break;
  console.log('The browser did not start, trying again'); skip.push(lock); await close();
  if (round === 3) { console.log('FAILED to start the browser'); process.exit(1); }
}

let ready = false;
setTimeout(() => { if (!ready) failed(new Error('The page did not start within 40 s')); }, 40000).unref();
const query = new URLSearchParams({ shot, width, height, fps });
for (const key of ['from', 'to', 'moments', 'lens', 'stills', 'sheet', 'plain', 'set']) if (options[key]) query.set(key, options[key]);
for (const pair of (options.try || '').split(',').filter(Boolean)) { const [key, value] = pair.split('='); query.set(key, value); }
if (options.eval) query.set('idle', '1');
if (!options.stills && !options.eval) {
  const out = path.resolve(HERE, options.out || `out/${shot}.mp4`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const alpha = options.alpha === 'yes';
  encoder = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(fps), '-i', '-',
    ...(alpha ? ['-c:v', 'qtrle'] : ['-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv444p', '-c:v', 'libx264', '-preset', options.preset || 'veryfast', '-crf', options.crf || '8', '-g', '30',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1']), out], { stdio: ['pipe', 'inherit', 'inherit'] });
}
await call('Page.navigate', { url: `${home}/film/${options.page || 'film.html'}?${query}` });
try {
  if (options.eval) {
    ready = true;
    for (let i = 0; i < 400; i++) { const r = await call('Runtime.evaluate', { expression: '!!window.FILM_READY', returnByValue: true }); if (r.result.value) break; await sleep(100); }
    const r = await call('Runtime.evaluate', { expression: `(async () => { ${fs.readFileSync(options.eval, 'utf8')} })()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    console.log(typeof r.result.value === 'string' ? r.result.value : JSON.stringify(r.result.value, null, 1));
  } else {
    const word = await finished; if (word) console.log(word);
    if (encoder) { encoder.stdin.end(); await new Promise(resolve => encoder.on('close', resolve)); console.log('wrote', options.out || `out/${shot}.mp4`, count, 'frames in', ((Date.now() - began) / 1000).toFixed(0), 's'); }
  }
  await stop(0);
} catch (error) { console.log('FAILED', error.stack || error); await stop(1); }
