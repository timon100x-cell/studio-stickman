// Render film/film.html frame by frame with Playwright, piping JPEGs into ffmpeg.
//   node tools/render.mjs stills 1.2 8.5 ...      -> build/stills/*.png  (+ contact sheet)
//   node tools/render.mjs video [--workers 3]     -> build/master.mp4 + build/phone.mp4
//   add --film film/elk.html to render another film page (default film/film.html)
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const BUILD = path.join(ROOT, 'build');
const [mode = 'stills', ...rest] = process.argv.slice(2);
const opt = k => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
const SCALE = opt('scale') || '0.6667';
const FILM = opt('film') || 'film/film.html'; // another film page, e.g. --film film/elk.html

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, r) => {
      const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(r);
    }).listen(0, () => res(srv));
  });
}

async function openPage(browser, port) {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/${FILM}?scale=${SCALE}`);
  await page.waitForFunction(() => window.filmReady === true, null, { timeout: 120000 });
  return page;
}

const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const toBuf = d => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');

async function stills(times) {
  const srv = await serve(); const browser = await launch();
  const page = await openPage(browser, srv.address().port);
  const dir = path.join(BUILD, 'stills'); fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const t of times) {
    const t0 = Date.now();
    const d = await page.evaluate(t => window.grab(t, 0.95), +t);
    const f = path.join(dir, `t${(+t).toFixed(2).padStart(6, '0')}.jpg`);
    fs.writeFileSync(f, toBuf(d)); files.push(f);
    console.log(`still ${t}s  ${Date.now() - t0} ms`);
  }
  await browser.close(); srv.close();
  if (files.length > 1) {
    const cols = Math.min(files.length, 6);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...files.flatMap(f => ['-i', f]),
      '-filter_complex', files.map((_, i) => `[${i}]scale=270:480[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${files.length}:layout=` +
        files.map((_, i) => `${(i % cols) * 270}_${Math.floor(i / cols) * 480}`).join('|') + `:fill=black`,
      path.join(BUILD, 'sheet.jpg')]);
    console.log('contact sheet: build/sheet.jpg');
  }
}

async function renderRange(port, browser, f0, f1, file, fps) {
  const page = await openPage(browser, port);
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', `${fps}`, '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const d = await page.evaluate(t => window.grab(t, 0.93), f / fps);
    if (!ff.stdin.write(toBuf(d))) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - f0) % 60 === 0) console.log(`${path.basename(file)} ${f - f0}/${f1 - f0}  ${((Date.now() - t0) / Math.max(1, f - f0)).toFixed(0)} ms/frame`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await page.close();
}

async function video() {
  const workers = +(opt('workers') || 3);
  const srv = await serve(); const port = srv.address().port;
  const probe = await launch();
  const p = await openPage(probe, port);
  const { duration, fps } = await p.evaluate(() => window.FILM);
  await probe.close();
  const total = Math.round(duration * fps);
  const per = Math.ceil(total / workers);
  const parts = [];
  await Promise.all([...Array(workers)].map(async (_, i) => {
    const file = path.join(BUILD, `part${i}.mp4`); parts[i] = file;
    const b = await launch();
    await renderRange(port, b, i * per, Math.min(total, (i + 1) * per), file, fps);
    await b.close();
  }));
  srv.close();
  fs.writeFileSync(path.join(BUILD, 'parts.txt'), parts.map(f => `file '${f}'`).join('\n'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(BUILD, 'parts.txt'), '-c', 'copy', path.join(BUILD, 'picture.mp4')]);
  console.log('picture done; run tools/mix.sh to add the voice');
}

if (mode === 'stills') await stills(rest.filter(x => !x.startsWith('--') && !isNaN(+x)));
else await video();
