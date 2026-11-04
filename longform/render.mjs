// Long-form 2D renderer. Separate from the Shorts renderer (tools/render.mjs): own pages (longform/film/),
// own output folder (build-longform/). Flat SVG, no WebGL, so frames are quick.
//   node longform/render.mjs stills --film longform/film/style-test.html 0 4.5   -> build-longform/stills/*.png
//   add --size 1080x1920 for a vertical (Shorts) page, --name board-3 to prefix the file names
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [mode = 'stills', ...rest] = process.argv.slice(2);
const opt = k => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
const OUT = path.resolve(ROOT, opt('out') || 'build-longform');
const FILM = opt('film') || 'longform/film/style-test.html';
if (!FILM.startsWith('longform/')) throw new Error('long-form renderer only renders pages in longform/film/');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, r) => {
      const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(r);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}

const srv = await serve();
const browser = await chromium.launch();
const [VW, VH] = (opt('size') || '1920x1080').split('x').map(Number); // --size 1080x1920 for a vertical Shorts frame
const page = await browser.newPage({ viewport: { width: VW, height: VH } });
page.on('pageerror', e => console.log('[pageerror]', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('[page]', m.text()); });
await page.goto(`http://127.0.0.1:${srv.address().port}/${FILM}`);
await page.waitForFunction(() => window.filmReady === true);
if (mode === 'stills') {
  const dir = path.join(OUT, 'stills'); fs.mkdirSync(dir, { recursive: true });
  const times = rest.filter((a, i) => !a.startsWith('--') && !(rest[i - 1] || '').startsWith('--')).map(Number);
  for (const t of times.length ? times : [0]) {
    await page.evaluate(t => window.renderFrame(t), t);
    const f = path.join(dir, `${opt('name') ? opt('name') + '-' : ''}t${t.toFixed(2).padStart(6, '0')}.png`);
    await page.screenshot({ path: f });
    console.log('wrote', path.relative(ROOT, f));
  }
} else throw new Error(`unknown mode ${mode} (video mode comes after the style is approved)`);
await browser.close(); srv.close();
