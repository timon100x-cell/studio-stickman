// Screenshot film/dogtest.html (every Biscuit pose) to build/dogsheet.png
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srv = await new Promise(r => { const s = http.createServer((q, res) => { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); fs.createReadStream(p).pipe(res); }).listen(0, '127.0.0.1', () => r(s)); });
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 2400, height: 2000 } });
pg.on('pageerror', e => console.log('[pageerror]', e.message));
await pg.goto(`http://127.0.0.1:${srv.address().port}/film/dogtest.html`); await pg.waitForFunction(() => window.ready, null, { timeout: 30000 });
await pg.locator('#c').screenshot({ path: path.join(ROOT, 'build/dogsheet.png') }); await b.close(); srv.close(); console.log('build/dogsheet.png');
