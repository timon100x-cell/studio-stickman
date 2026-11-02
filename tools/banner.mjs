// Screenshot film/banner.html (YouTube channel banner, 2560x1440) to build/banner/:
//   banner.png (clean), banner_text.png (with channel name), banner_guides.png (crop boxes),
//   banner_crops.png (what desktop / tablet / phone show).  Usage: node tools/banner.mjs
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'build/banner'); fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.js': 'text/javascript', '.woff2': 'font/woff2', '.html': 'text/html' };
const srv = await new Promise(r => { const s = http.createServer((q, res) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); }).listen(0, '127.0.0.1', () => r(s)); });
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 2560, height: 1440 } });
let errors = 0; pg.on('pageerror', e => { errors++; console.log('[pageerror]', e.message); });
const shot = async (q, name) => {
  await pg.goto(`http://127.0.0.1:${srv.address().port}/film/banner.html${q}`); await pg.waitForFunction(() => window.ready, null, { timeout: 30000 });
  await pg.locator('#c').screenshot({ path: path.join(OUT, name) }); console.log(`build/banner/${name}`);
};
await shot('', 'banner.png'); await shot('?text=1', 'banner_text.png'); await shot('?guides=1', 'banner_guides.png'); await shot('?text=1&guides=1', 'banner_text_guides.png');
// crop preview: desktop strip, tablet strip, phone strip, stacked
for (const v of ['', '_text']) {
  await pg.setContent(`<canvas id="k" width="2560" height="1500"></canvas><script>{
    const k = document.getElementById('k').getContext('2d'); k.fillStyle = '#0f0f0f'; k.fillRect(0, 0, 2560, 1500);
    const im = new Image(); im.onload = () => { k.font = 'bold 34px sans-serif'; k.fillStyle = '#ddd';
      const rows = [['Desktop', 0, 2560], ['Tablet', 352, 1855], ['Phone', 507, 1546]]; let y = 50;
      for (const [n, x, w] of rows) { k.fillText(n, 20, y - 10); k.drawImage(im, x, 508, w, 423, (2560 - w) / 2, y, w, 423); y += 423 + 70; }
      window.ready = true; }; im.src = 'data:image/png;base64,${fs.readFileSync(path.join(OUT, `banner${v}.png`)).toString('base64')}';
  }</script>`);
  await pg.waitForFunction(() => window.ready); await pg.locator('#k').screenshot({ path: path.join(OUT, `banner${v}_crops.png`) }); console.log(`build/banner/banner${v}_crops.png`);
}
await b.close(); srv.close(); if (errors) process.exit(1);
