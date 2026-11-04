// Renders the GSAP word captions (slides/captions.html) to a see-through video for slides/render.py.
//
//   node slides/captions.mjs --timeline build/timeline.json --size 1080x1920 --out caps.mov [--from 0 --to 15]
//
// Every frame is a transparent PNG screenshot of the caption page at that moment, piped into ffmpeg
// (QuickTime Animation codec, keeps the see-through background). Frames where nothing moves are reused
// instead of re-shot, so a 60 s Short takes about a minute.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const FPS = 30;
const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };

const tl = JSON.parse(readFileSync(arg('timeline'), 'utf8'));
const [width, height] = arg('size', '1080x1920').split('x').map(Number);
const t0 = Number(arg('from', 0));
const t1 = arg('to') !== undefined ? Number(arg('to')) : tl.duration;
const out = resolve(arg('out', 'caps.mov'));
const frames = Math.max(1, Math.round((t1 - t0) * FPS));

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width, height } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(pathToFileURL(resolve(here, 'captions.html')).href);
await page.evaluate(cap => { window.CAP = cap; return build(); }, { timeline: tl, width, height, t0 });
if (errors.length) { console.error('caption page error:', errors.join('\n')); process.exit(1); }

const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-c:v', 'qtrle', '-pix_fmt', 'argb', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((ok, bad) => ff.on('close', c => (c === 0 ? ok() : bad(new Error('ffmpeg exit ' + c)))));
const write = buf => new Promise(ok => (ff.stdin.write(buf) ? ok() : ff.stdin.once('drain', ok)));

let prev = null, shot = 0;
const started = Date.now();
for (let f = 0; f < frames; f++) {
  const t = f / FPS;
  const moving = await page.evaluate(t => { CAPS.seek(t); return CAPS.moving(t); }, t);
  if (moving || prev === null || (await page.evaluate(() => window.__dirty))) {
    prev = await page.screenshot({ omitBackground: true, type: 'png' });
    shot++;
  }
  // a static frame after a moving one may still differ (the final resting pose): re-shoot once
  await page.evaluate(m => { window.__dirty = m; }, moving);
  await write(prev);
}
ff.stdin.end();
await ffDone;
await browser.close();
console.log(`captions: ${frames} frames (${shot} drawn) in ${((Date.now() - started) / 1000).toFixed(0)}s -> ${out}`);
