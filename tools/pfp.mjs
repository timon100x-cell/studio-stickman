// Render Steff's channel avatars from film/pfp.html.
//   node tools/pfp.mjs   -> assets/pfp/steff_<expression>.png (800x800) + build/pfp_sheet.png (circle-crop preview)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'assets/pfp'), BUILD = path.join(ROOT, 'build');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = await new Promise(res => {
  const s = http.createServer((req, r) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(r);
  }).listen(0, () => res(s));
});
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${srv.address().port}/film/pfp.html`);
await page.waitForFunction(() => window.pfpReady === true);
const ids = await page.evaluate(() => window.ids);
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(BUILD, { recursive: true });
const buf = d => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');
for (let i = 0; i < ids.length; i++) {
  fs.writeFileSync(path.join(OUT, `steff_${ids[i]}.png`), buf(await page.evaluate(i => window.png(i), i)));
  console.log(`assets/pfp/steff_${ids[i]}.png`);
}
fs.writeFileSync(path.join(BUILD, 'pfp_sheet.png'), buf(await page.evaluate(() => window.sheet())));
console.log('preview: build/pfp_sheet.png');
await browser.close(); srv.close();
