// Draws info cards and DAY cards (slides/cards.html) to PNG images for slides/render.py.
//
//   node slides/cards.mjs --size 1920x1080 --jobs jobs.json
//   jobs.json = [{"spec": {"card": "day", "text": "DAY 3"}, "out": "/abs/path/day3.png"}, ...]
//
// Card types and their fields are listed in cards.html. One browser for all cards (about 0.3 s each).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };

const [width, height] = arg('size', '1920x1080').split('x').map(Number);
const jobs = JSON.parse(readFileSync(arg('jobs'), 'utf8'));

const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width, height } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(pathToFileURL(resolve(here, 'cards.html')).href);
await page.evaluate(() => document.fonts.ready);
for (const j of jobs) {
  await page.evaluate(([c, w, h]) => window.draw(c, w, h), [j.spec, width, height]);
  // wait for pictures (bars cards draw over a bird's-eye image)
  await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => { throw new Error('image failed: ' + i.src); }))));
  if (errors.length) { console.error('card page error:', errors.join('\n')); process.exit(1); }
  await page.screenshot({ path: resolve(j.out), type: 'png' });
}
await browser.close();
console.log(`cards: ${jobs.length} drawn at ${width}x${height}`);
