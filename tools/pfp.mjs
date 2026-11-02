// Screenshot the profile picture concepts in film/pfp.html to build/pfp/pfp_<n>.png (800x800).
// Usage: node tools/pfp.mjs [1 2 3]
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'build/pfp'); fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.js': 'text/javascript', '.woff2': 'font/woff2', '.html': 'text/html' };
const srv = await new Promise(r => { const s = http.createServer((q, res) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); }).listen(0, '127.0.0.1', () => r(s)); });
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 800, height: 800 } });
let errors = 0; pg.on('pageerror', e => { errors++; console.log('[pageerror]', e.message); });
for (const v of (process.argv.length > 2 ? process.argv.slice(2) : ['1', '2', '3'])) {
  await pg.goto(`http://127.0.0.1:${srv.address().port}/film/pfp.html?v=${v}`); await pg.waitForFunction(() => window.ready, null, { timeout: 30000 });
  await pg.locator('#c').screenshot({ path: path.join(OUT, `pfp_${v}.png`) }); console.log(`build/pfp/pfp_${v}.png`);
}
await b.close(); srv.close(); if (errors) process.exit(1);
