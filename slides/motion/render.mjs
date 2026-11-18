#!/usr/bin/env node
// Render a moving shot page (slides/motion format) to MP4 with HyperFrames, or check stills.
//
//   node slides/motion/render.mjs <page.html> --out build/motion/yard.mp4 [--dur 7.5] [--w 2560] [--q "light=night"]
//   node slides/motion/render.mjs <page.html> --stills 0,3.5,7 [--w 1280]      # PNGs + one contact sheet, no video
//   node slides/motion/render.mjs <page.html> --stills 0,2 --w 480 --json        # numbers only (tools/harness.py)
//
// The page's <script src> files are inlined into one HyperFrames composition in build/motion/<name>/ (HyperFrames
// needs one self-contained folder). Telemetry is switched off. HyperFrames uses the Chromium that is already
// installed; it is about 5x faster than our old screenshot-per-frame loop (Nov 17 2026: 7.5 s at 1440p in ~1 min).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const page = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : d; };
if (!page || !fs.existsSync(page)) { console.error('usage: render.mjs <page.html> --out x.mp4 | --stills 0,1,2'); process.exit(2); }
// vertical pages (window.PORTRAIT = 1, for Shorts) render 9:16: default 1440x2560 video, 720x1280 stills
const PORTRAIT = /window\.PORTRAIT\s*=\s*1/.test(fs.readFileSync(page, 'utf8'));
const W = +opt('w', PORTRAIT ? (opt('stills') ? 720 : 1440) : (opt('stills') ? 1280 : 2560)), H = Math.round(W * (PORTRAIT ? 16 / 9 : 9 / 16));
const query = opt('q', '');
const name = path.basename(page, '.html') + (query ? '-' + query.replace(/[^a-z0-9]+/gi, '_') : '');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const work = path.join(ROOT, 'build/motion', name);
fs.mkdirSync(work, { recursive: true });

// 1) bundle: inline every <script src>, force size + query, wrap the canvas in a HyperFrames root
let html = fs.readFileSync(page, 'utf8');
const dir = path.dirname(path.resolve(page));
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => `<script>\n${fs.readFileSync(path.resolve(dir, src), 'utf8')}\n</script>`);
const durM = html.match(/motionReady\(([\d.]+)\)/);
const DUR = +opt('dur', durM ? durM[1] : 4);
if (opt('dur')) html = html.replace(/motionReady\(([\d.]+)\)/, `motionReady(${DUR})`);
const head = `<script>window.OUT_W_FORCE = ${W}; window.Q_FORCE = ${JSON.stringify(query)};</script>`;
html = html.replace('<canvas id="c"></canvas>',
  `${head}<div id="root" data-composition-id="root" data-width="${W}" data-height="${H}" data-duration="${DUR}" data-start="0" data-no-timeline><canvas id="c" style="width:${W}px;height:${H}px"></canvas></div>`);
const index = path.join(work, 'index.html');
fs.writeFileSync(index, html);

const require = createRequire(import.meta.url);
const stills = opt('stills');
if (stills) {
  // 2a) stills: open the bundled page in Playwright, draw each time, save PNGs + a contact sheet
  let pw; try { pw = require('playwright'); } catch { pw = require(path.join(spawnSync('npm', ['root', '-g']).stdout.toString().trim(), 'playwright')); }
  const b = await pw.chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: H } });
  const errs = []; p.on('pageerror', e => { errs.push(e.message); console.error('PAGE ERROR:', e.message); });
  await p.goto('file://' + index); await p.waitForFunction('window.done', null, { timeout: errs.length ? 1 : 120000 }).catch(e => { console.error(errs.join('\n') || e.message); process.exit(1); });
  const files = [];
  const stats = [];
  for (const t of stills.split(',').map(Number)) {
    // draw the frame, then sample it: mean brightness + a small grey thumbnail to compare frames (for the harness)
    stats.push(await p.evaluate(([t, T]) => { window.frame(t, T);
      const c = document.getElementById('c'), s = document.createElement('canvas'); s.width = 64; s.height = 36;
      const x = s.getContext('2d'); x.drawImage(c, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data, v = [];
      for (let i = 0; i < d.length; i += 4) v.push((d[i] + d[i + 1] + d[i + 2]) / 3);
      return { t, mean: v.reduce((a, b) => a + b, 0) / v.length, thumb: v }; }, [t, DUR]));
    const f = path.join(work, `still-${t}.png`); await p.locator('canvas').screenshot({ path: f }); files.push(f);
  }
  await b.close();
  if (errs.length) { console.error('PAGE ERRORS:\n' + errs.join('\n')); process.exit(1); }
  if (args.includes('--json')) { // harness mode: brightness of each still + how much each differs from the first
    const d0 = stats[0].thumb;
    console.log(JSON.stringify(stats.map(st => ({ t: st.t, mean: +st.mean.toFixed(1), diff: +(st.thumb.reduce((a, v, i) => a + Math.abs(v - d0[i]), 0) / d0.length).toFixed(2) }))));
    process.exit(0);
  }
  const sheet = path.join(work, 'stills.jpg');
  const inputs = files.flatMap(f => ['-i', f]);
  const cols = Math.min(3, files.length);
  const layout = files.map((_, i) => `${(i % cols) ? Array.from({ length: i % cols }, () => 'w0').join('+') : '0'}_${Math.floor(i / cols) ? Array.from({ length: Math.floor(i / cols) }, () => 'h0').join('+') : '0'}`).join('|');
  const sw = PORTRAIT ? 1080 * Math.min(3, files.length) : 1920;
  const fc = files.length > 1 ? `xstack=inputs=${files.length}:layout=${layout}:fill=black,scale=${Math.min(sw, 2400)}:-2` : `scale=${PORTRAIT ? 1080 : 1920}:-2`;
  spawnSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', fc, '-frames:v', '1', sheet], { stdio: 'inherit' });
  console.log(files.join('\n') + '\n' + sheet);
} else {
  // 2b) video: HyperFrames render (telemetry off), then add colour tags
  const out = path.resolve(opt('out', path.join(ROOT, 'build/motion', name + '.mp4')));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1' };
  const local = path.join(ROOT, 'node_modules/.bin/hyperframes');
  const cmd = fs.existsSync(local) ? [local, []] : ['npx', ['--yes', 'hyperframes@0.9.61']];
  const tmp = out.replace(/\.mp4$/, '.raw.mp4');
  const t0 = Date.now();
  const r = spawnSync(cmd[0], [...cmd[1], 'render', '-o', tmp, '-q', opt('quality', 'delivery'), '--fps', opt('fps', '30')], { cwd: work, env, encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(tmp)) { console.error(r.stdout.slice(-3000), r.stderr.slice(-3000)); process.exit(1); }
  // HyperFrames' delivery files are very large (~140 Mbps); re-encode once at high quality (<= 16 Mbps) with bt709 tags
  const e = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-c:v', 'libx264', '-crf', opt('crf', '18'), '-maxrate', opt('maxrate', '16M'), '-bufsize', '32M', '-preset', 'medium', '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', out], { stdio: 'inherit' });
  if (e.status !== 0) process.exit(1);
  fs.unlinkSync(tmp);
  console.log(`${out}  (${DUR}s at ${W}x${H}, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
