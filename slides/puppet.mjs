// Renders the animated actors of ONE shot (slides/puppet.html) to a see-through video for slides/render.py.
//
//   node slides/puppet.mjs --spec shot-spec.json --out actors.mov
//
// spec: {"w":1080,"h":1920,"dur":4.2,"actors":[{"who":"steff","talk":[[0.5,2.1]],"keys":[{"t":0,"x":540,"y":1100,"s":1,
//        "pose":"stand","face":{"eyes":"wide","sweat":true},"act":"shake"}, ...]}]}
// Keys hold their pose, then blend into the next key over "move" seconds (default 0.6); "glide": true moves
// x/y evenly over the whole gap (for walking/running in). Acts: run, walk, pound, nod, shake, point, count, reach.
// Pages are served from a small local web server (ES modules don't load from file://).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const FPS = 30;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const spec = JSON.parse(readFileSync(arg('spec'), 'utf8'));
const out = resolve(arg('out', 'actors.mov'));
const frames = Math.max(1, Math.round(spec.dur * FPS));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const p = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT + '/slides/') && !p.startsWith(ROOT + '/longform/film/js/')) { res.writeHead(403); return res.end(); }
  try { res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p)); }
  catch { res.writeHead(404); res.end(); }
}).listen(0, '127.0.0.1');
await new Promise(ok => server.once('listening', ok));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: spec.w, height: spec.h } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/slides/puppet.html`);
await page.waitForFunction(() => window.ready === true || false, null, { timeout: 15000 }).catch(() => {});
if (errors.length) { console.error('puppet page error:', errors.join('\n')); process.exit(1); }
await page.evaluate(s => setup(s), spec);

const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-c:v', 'qtrle', '-pix_fmt', 'argb', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((ok, bad) => ff.on('close', c => (c === 0 ? ok() : bad(new Error('ffmpeg exit ' + c)))));
const write = buf => new Promise(ok => (ff.stdin.write(buf) ? ok() : ff.stdin.once('drain', ok)));
for (let f = 0; f < frames; f++) {
  await page.evaluate(t => frame(t), f / FPS);
  if (errors.length) { console.error('puppet page error:', errors.join('\n')); process.exit(1); }
  await write(await page.screenshot({ omitBackground: true, type: 'png' }));
}
ff.stdin.end();
await ffDone;
await browser.close();
server.close();
console.log(`puppet: ${frames} frames -> ${out}`);
