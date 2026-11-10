// Code-drawn shot layouts (slides/layout/): one 1920x1080 picture per shot, ready for one Grok edit pass.
//
//   node slides/layout.mjs --out build/layout dawn_truck lift_ride ...     (no names = every layout)
//
// Writes <out>/<shot>.png and <out>/sheet.jpg (all of them on one contact sheet).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const oi = args.indexOf('--out');
const out = resolve(oi >= 0 ? args.splice(oi, 2)[1] : 'build/layout');
mkdirSync(out, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = createServer((req, res) => {
  const p = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT + '/slides/layout/') && !p.startsWith(ROOT + '/node_modules/three/')) { res.writeHead(403); return res.end(); }
  try { res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p)); }
  catch { res.writeHead(404); res.end(); }
}).listen(0, '127.0.0.1');
await new Promise(ok => server.once('listening', ok));
const base = `http://127.0.0.1:${server.address().port}/slides/layout/layout.html`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.error('page error:', String(e)));
let names = args;
if (!names.length) {
  await page.goto(base + '?shot=');
  names = await page.evaluate(async () => [...Object.keys((await import('./scenes.js')).SHOTS), ...Object.keys((await import('./scrapyard.js')).SHOTS)]);
}
const done = [];
for (const name of names) {
  const t = Date.now();
  await page.goto(`${base}?shot=${name}`);
  await page.waitForFunction(() => window.done || window.failed, null, { timeout: 180000 });
  const fail = await page.evaluate(() => window.failed);
  if (fail) { console.error(`${name}: ${fail}`); continue; }
  const file = join(out, `${name}.png`);
  await page.locator('#shot').screenshot({ path: file });
  done.push(file);
  console.log(`${name}: ${file} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
}
await browser.close(); server.close();
if (done.length) {
  const cols = done.length > 4 ? 3 : 2;
  const inputs = done.flatMap(f => ['-i', f]);
  const n = done.length, rows = Math.ceil(n / cols);
  const layout = done.map((_, i) => `${(i % cols) * 960}_${Math.floor(i / cols) * 540}`).join('|');
  const scale = done.map((_, i) => `[${i}:v]scale=960:540[s${i}]`).join(';');
  const stack = n === 1 ? '[s0]null[o]' : `${done.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${n}:layout=${layout}:fill=black[o]`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', `${scale};${stack}`,
    '-map', '[o]', '-frames:v', '1', '-q:v', '3', join(out, 'sheet.jpg')]);
  console.log(`sheet: ${join(out, 'sheet.jpg')} (${cols}x${rows})`);
}
