// Render film/film.html frame by frame with Playwright, piping JPEGs into ffmpeg.
//   node tools/render.mjs stills 1.2 8.5 ...      -> build/stills/*.png  (+ contact sheet)
//   node tools/render.mjs video [--workers 2]     -> build/picture.mp4
//   add --film film/elk.html to render another film page (default film/film.html)
//   add --from 10 --to 14 to render only that stretch of the film (seconds), e.g. to benchmark
//   add --gl swiftshader|llvmpipe to pick the software WebGL renderer (default: llvmpipe when available)
//   add --out build/harness to write the picture/stills somewhere else (default build/), e.g. for a test clip
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [mode = 'stills', ...rest] = process.argv.slice(2);
const opt = k => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
const BUILD = path.resolve(ROOT, opt('out') || 'build');
fs.mkdirSync(BUILD, { recursive: true });
const SCALE = opt('scale') || '0.6667';
const FILM = opt('film') || 'film/film.html'; // another film page, e.g. --film film/elk.html
// --landscape: 16:9 long-form (1920x1080) instead of the 9:16 Shorts frame (1080x1920)
const LAND = rest.includes('--landscape');
const [VW, VH, OW, OH] = LAND ? [960, 540, 1920, 1080] : [540, 960, 1080, 1920];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, r) => {
      const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
        if (!req.url.startsWith('/favicon')) console.log(`[server] 404 ${req.url}`);
        r.writeHead(404); return r.end();
      }
      r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(r);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}

async function openPage(browser, port) {
  const page = await browser.newPage({ viewport: { width: VW, height: VH } });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/${FILM}${FILM.includes('?') ? '&' : '?'}scale=${SCALE}`);
  await page.waitForFunction(() => window.filmReady === true, null, { timeout: 120000 });
  return page;
}

// ---------- software WebGL ----------
// There is no GPU, so WebGL runs on the CPU. Mesa's llvmpipe draws the same frames about 3x faster than
// Chromium's built-in SwiftShader (the picture matches; only the random film grain pattern differs).
// llvmpipe needs a real (headed) browser, so it runs inside a private Xvfb display.
const has = bin => { try { execFileSync('sh', ['-c', `command -v ${bin}`], { stdio: 'ignore' }); return true; } catch { return false; } };
const MESA = ['/usr/lib/x86_64-linux-gnu/dri/swrast_dri.so', '/usr/lib/aarch64-linux-gnu/dri/swrast_dri.so', '/usr/lib64/dri/swrast_dri.so', '/usr/lib/dri/swrast_dri.so'];
const GL = opt('gl') || (has('Xvfb') && MESA.some(f => fs.existsSync(f)) ? 'llvmpipe' : 'swiftshader');
let display;
function startXvfb() {
  if (display) return display;
  display = new Promise((res, rej) => {
    // -displayfd: Xvfb picks a free display number and writes it to fd 3 once it is ready
    const x = spawn('Xvfb', ['-displayfd', '3', '-screen', '0', '1280x1024x24', '-nolisten', 'tcp'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe'] });
    let buf = '';
    x.stdio[3].on('data', d => { buf += d; if (buf.includes('\n')) res({ proc: x, name: `:${buf.trim()}` }); });
    x.on('error', rej);
    x.on('exit', c => rej(new Error(`Xvfb exited (${c})`)));
  });
  return display;
}
async function launch() {
  if (GL === 'llvmpipe') {
    const x = await startXvfb();
    return chromium.launch({ headless: false, env: { ...process.env, DISPLAY: x.name },
      args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-webgl', LAND ? '--window-size=1000,600' : '--window-size=600,1000'] });
  }
  return chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
}
async function closeXvfb() { if (display) (await display).proc.kill(); }
async function checkRenderer(page) {
  const r = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2'), e = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
  console.log(`webgl: ${r}`);
  if (!r.toLowerCase().includes(GL)) throw new Error(`asked for --gl ${GL} but the browser gave "${r}"; try --gl swiftshader`);
}

const toBuf = d => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');

async function stills(times) {
  const srv = await serve(); const browser = await launch();
  const page = await openPage(browser, srv.address().port);
  await checkRenderer(page);
  const dir = path.join(BUILD, 'stills'); fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const t of times) {
    const t0 = Date.now();
    const d = await page.evaluate(t => window.grab(t, 0.95), +t);
    const f = path.join(dir, `t${(+t).toFixed(2).padStart(6, '0')}.jpg`);
    fs.writeFileSync(f, toBuf(d)); files.push(f);
    console.log(`still ${t}s  ${Date.now() - t0} ms`);
  }
  await browser.close(); srv.close(); await closeXvfb();
  if (files.length > 1) {
    const cols = Math.min(files.length, LAND ? 3 : 6), [tw, th] = LAND ? [480, 270] : [270, 480];
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...files.flatMap(f => ['-i', f]),
      '-filter_complex', files.map((_, i) => `[${i}]scale=${tw}:${th}[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${files.length}:layout=` +
        files.map((_, i) => `${(i % cols) * tw}_${Math.floor(i / cols) * th}`).join('|') + `:fill=black`,
      path.join(BUILD, 'sheet.jpg')]);
    console.log('contact sheet: build/sheet.jpg');
  }
}

async function renderRange(port, browser, f0, f1, file, fps) {
  const page = await openPage(browser, port);
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', `${fps}`, '-c:v', 'mjpeg', '-i', '-',
    '-vf', `scale=${OW}:${OH}:flags=lanczos`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  // ask for the next frame while the current one is still being written to ffmpeg
  let next = f0 < f1 ? page.evaluate(t => window.grab(t, 0.93), f0 / fps) : null;
  for (let f = f0; f < f1; f++) {
    const d = await next;
    next = f + 1 < f1 ? page.evaluate(t => window.grab(t, 0.93), (f + 1) / fps) : null;
    if (!ff.stdin.write(toBuf(d))) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - f0) % 60 === 0) console.log(`${path.basename(file)} ${f - f0}/${f1 - f0}  ${((Date.now() - t0) / Math.max(1, f - f0)).toFixed(0)} ms/frame`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await page.close();
}

async function video() {
  // one browser already keeps every core busy (the software renderer is multi-threaded), so extra workers
  // mostly fight over the CPU: on 4 cores, 2 workers is ~9% faster than 1, and 3-4 add nothing
  const workers = +(opt('workers') || 2);
  const started = Date.now();
  const srv = await serve(); const port = srv.address().port;
  const probe = await launch();
  const p = await openPage(probe, port);
  await checkRenderer(p);
  const { duration, fps } = await p.evaluate(() => window.FILM);
  await probe.close();
  const first = Math.round(+(opt('from') || 0) * fps);
  const last = Math.min(Math.round(duration * fps), Math.round(+(opt('to') || duration) * fps));
  const per = Math.ceil((last - first) / workers);
  const parts = [];
  await Promise.all([...Array(workers)].map(async (_, i) => {
    const file = path.join(BUILD, `part${i}.mp4`); parts[i] = file;
    const b = await launch();
    await renderRange(port, b, first + i * per, Math.min(last, first + (i + 1) * per), file, fps);
    await b.close();
  }));
  srv.close(); await closeXvfb();
  fs.writeFileSync(path.join(BUILD, 'parts.txt'), parts.map(f => `file '${f}'`).join('\n'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(BUILD, 'parts.txt'), '-c', 'copy', path.join(BUILD, 'picture.mp4')]);
  const secs = (Date.now() - started) / 1000;
  console.log(`picture done: ${last - first} frames in ${(secs / 60).toFixed(1)} min (${(secs * 1000 / (last - first)).toFixed(0)} ms/frame, ${GL}); run tools/mix.py to add the sound`);
}

if (mode === 'stills') await stills(rest.filter((x, i) => !x.startsWith('--') && !(rest[i - 1]?.startsWith('--') && rest[i - 1] !== '--landscape') && !isNaN(+x)));
else await video();
