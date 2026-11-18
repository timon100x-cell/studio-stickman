// Motion kit: makes a code-drawn picture move (owner's OK Nov 17 2026).
// Load after slides/draw/kit.js (+ figures.js, cast.js, world.js). Full guide: slides/motion/README.md.
//
// A shot is drawn ONCE as depth layers (sky, far, mid, Steff, front...). Every video frame then:
//   1. moves a camera (slow push-in + pan); a layer with depth d moves d times as much -> real depth (parallax),
//   2. moves single layers (a swinging load, a swaying infected) with `move(t)`,
//   3. draws small live bits on top of a layer with `live(t)` (eyes, needles, smoke, dust, a beam),
//   4. lays the grade (light, vignette) and a fast film grain over the whole frame.
// A frame depends only on its time t, so HyperFrames (or any renderer) can ask for frames in any order.

const MAIN = g;
const MOTION = { E: 0, t: 0, T: 1, cam: { z0: 1.04, z1: 1.08, F: [W / 2, H / 2], P: [20, 5] } };

// draw fn once into its own transparent layer (same 1920x1080 design grid)
function layer(fn, s = 11) {
  const c = document.createElement('canvas'); c.width = OUT_W; c.height = OUT_H;
  const x = c.getContext('2d'); x.scale(K, K); x.lineJoin = 'round'; x.lineCap = 'round';
  const old = g; g = x; seed = s; fn(); g = old; return c;
}
const easeInOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
// camera for a layer of depth f: z0 -> z1 zoom around focus F, pan P (design px, end minus start)
function camOn(f) {
  const { z0, z1, F, P } = MOTION.cam, E = MOTION.E;
  const z = z0 + (z1 - z0) * E * f, dx = (E - 0.5) * -2 * P[0] * f, dy = (E - 0.5) * -2 * P[1] * f;
  // dutch angle: the whole picture tilts by rot0 -> rot1 (radians) around the screen centre, same for every depth
  const { rot0 = 0, rot1 = rot0 } = MOTION.cam, rot = rot0 + (rot1 - rot0) * E;
  g.save(); if (rot) { g.translate(W / 2, H / 2); g.rotate(rot); const a = Math.abs(rot), sc = Math.cos(a) + Math.max(W / H, H / W) * Math.sin(a); g.scale(sc, sc); g.translate(-W / 2, -H / 2); }
  g.translate(F[0] + dx, F[1] + dy); g.scale(z, z); g.translate(-F[0], -F[1]);
}
function cam(c, f) { camOn(f); g.drawImage(c, 0, 0, W, H); g.restore(); }
function startFrame(t, T) {
  MOTION.t = t; MOTION.T = T; MOTION.E = easeInOut(Math.min(1, Math.max(0, t / T)));
  g = MAIN; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, OUT_W, OUT_H); g.setTransform(K, 0, 0, K, 0, 0);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
// film grain: 4 pre-made tiles cycled per frame (per-pixel noise every frame is ~10x slower)
let GRAIN_TILES = null;
function motionGrain(k = 16) {
  if (!GRAIN_TILES) GRAIN_TILES = [0, 1, 2, 3].map(n => { const c = document.createElement('canvas'); c.width = OUT_W; c.height = OUT_H; const x = c.getContext('2d');
    const id = x.createImageData(OUT_W, OUT_H), d = id.data; let s = 1234 + n * 999;
    for (let i = 0; i < d.length; i += 4) { s = (s * 16807) % 2147483647; d[i] = d[i + 1] = d[i + 2] = 128 + (s / 2147483647 - 0.5) * 30; d[i + 3] = 255; }
    x.putImageData(id, 0, 0); return c; });
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'overlay'; g.globalAlpha = Math.min(1, k / 32);
  g.drawImage(GRAIN_TILES[Math.floor(MOTION.t * 30) % 4], 0, 0); g.restore();
}
// world.js / kit.js grade functions call grain(k) or do per-pixel noise in post(); in motion they use the fast tiles
if (typeof grain === 'function') grain = motionGrain;
if (typeof post === 'function') post = motionPost;
function motionPost() { // kit.js post() without the per-pixel grain
  g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,200,140,.18)'; g.fillRect(0, 0, W, H); g.restore();
  const hz = g.createLinearGradient(0, HORIZON - 160, 0, HORIZON + 90); hz.addColorStop(0, 'rgba(220,226,222,0)'); hz.addColorStop(0.6, 'rgba(220,226,222,.10)'); hz.addColorStop(1, 'rgba(220,226,222,0)');
  g.fillStyle = hz; g.fillRect(0, HORIZON - 160, W, 250);
  const vg = g.createRadialGradient(W / 2, H * 0.48, H * 0.45, W / 2, H * 0.5, H * 1.05); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(15,8,0,.42)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  motionGrain(16);
}

// fish-eye lens (barrel bulge): call first thing in a shot's grade, before the tint/vignette. k 0.2 mild .. 0.5 strong.
// Remaps the finished frame once per frame with a pre-built pixel map (fine for HyperFrames at 1440x2560).
let FISH = null;
function fisheye(k = 0.35) {
  if (!FISH || FISH.k !== k) {
    const cx = OUT_W / 2, cy = OUT_H / 2, rm = Math.hypot(cx, cy), map = new Int32Array(OUT_W * OUT_H);
    for (let y = 0; y < OUT_H; y++) for (let x = 0; x < OUT_W; x++) {
      const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) / rm, f = 1 + k * (r * r - 1);
      const sx = Math.round(cx + dx * f), sy = Math.round(cy + dy * f);
      map[y * OUT_W + x] = sx >= 0 && sy >= 0 && sx < OUT_W && sy < OUT_H ? sy * OUT_W + sx : -1;
    }
    FISH = { k, map };
  }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  const src = g.getImageData(0, 0, OUT_W, OUT_H), out = g.createImageData(OUT_W, OUT_H);
  const a = new Uint32Array(src.data.buffer), b = new Uint32Array(out.data.buffer), m = FISH.map;
  for (let i = 0; i < m.length; i++) b[i] = m[i] < 0 ? 0xff000000 : a[m[i]];
  g.putImageData(out, 0, 0); g.restore();
}

// ---------- small moving things ----------
// dust motes drifting inside a box (design units)
function dust(t, x0, y0, x1, y1, n, col = '#fff3d6', a = 0.45) {
  g.save(); for (let k = 0; k < n; k++) { const s = (k * 7919 % 1000) / 1000, u = (k * 104729 % 1000) / 1000;
    const x = x0 + ((s * (x1 - x0) + t * (6 + u * 14)) % (x1 - x0)), y = y0 + u * (y1 - y0) + Math.sin(t * 0.7 + k) * 14;
    g.globalAlpha = a * (0.5 + 0.5 * Math.sin(t * 1.6 + k * 2.1)); circle(x, y, 1 + u * 1.8, col, 0); } g.restore();
}
// smoke puffs rising from (x, y)
function smoke(t, x, y, n = 9, col = '#7d7b78', a = 0.3, rise = 170, drift = 90) {
  g.save(); for (let k = 0; k < n; k++) { const p = ((t * 0.45 + k / n) % 1); g.globalAlpha = a * (1 - p);
    circle(x + p * drift + Math.sin(p * 6 + k) * 8, y - p * rise, 8 + p * 34, col, 0); } g.restore();
}
// eyes: cover the drawn pupils with head colour, then draw them open at an offset, or closed (blink).
// pts = where the pupils are drawn in the still (design units), r = pupil radius there
function eyes(pts, r, look = [0, 0], closed = false, head = '#fbfbf8') {
  for (const [x, y] of pts) circle(x, y, r * 1.5, head, 0);
  for (const [x, y] of pts) { if (closed) line([[x - r * 1.1, y + r * 0.2], [x + r * 1.1, y + r * 0.2]], r * 0.55); else circle(x + look[0], y + look[1], r, INK, 0); }
}
// pupil positions of a figure() drawn at (x, y, s) with look [lx, ly] (figures.js / cast.js layout)
const figEyes = (x, y, s, look = [0, 0]) => [[x + (-11 + look[0]) * s, y + (-254 + look[1]) * s], [x + (12 + look[0]) * s, y + (-254 + look[1]) * s]];
// cast.js characters: every face() drawn while building layers is logged with its pupil positions on screen,
// so a shot can blink or move the eyes of the n-th face drawn: eyes(FACES_SEEN[n].pts, FACES_SEEN[n].r, ...)
const FACES_SEEN = [];
if (typeof face === 'function') { const drawFace = face; face = function (x, y, f, look, blank) {
  const M = g.getTransform(), [lx, ly] = look || [0, 0];
  const pts = [[x - 11 + lx, y - 2 + ly], [x + 12 + lx, y - 2 + ly]].map(([a, b]) => [(M.a * a + M.c * b + M.e) / K, (M.b * a + M.d * b + M.f) / K]);
  FACES_SEEN.push({ pts, r: 4.2 * Math.hypot(M.a, M.b) / K, face: f, blank });
  return drawFace(x, y, f, look, blank); }; }
const blinkAt = (t, times) => times.some(b => t >= b && t < b + 0.12);
const glanceAt = (t, from, to, look) => (t >= from && t < to ? look : [0, 0]);
// pendulum sway for anything hanging (radians)
const swing = (t, amp = 0.045, sp = 1.9) => Math.sin(t * sp) * amp + Math.sin(t * sp * 0.37) * amp * 0.45;

// ---------- the shot format ----------
// motionShot({
//   cam: { z0, z1, F: [x, y], P: [dx, dy], rot0, rot1 }, // optional, default = slow 4% push-in; rot = dutch tilt (radians)
//   layers: [ { name, depth, draw() {...},            // drawn once
//               move: t => ({ dx, dy, rot, px, py, alpha }),   // optional: moves this layer (rot around px,py)
//               live: t => {...},                     // optional: per-frame drawing in this layer's space
//               screen: true }, ...],                 // optional: live() ignores the camera (dust in the air, lens dirt)
//   grade: t => {...},                                // screen-space look over the frame, default motionPost
// })
function motionShot(spec) {
  if (spec.cam) MOTION.cam = { ...MOTION.cam, ...spec.cam };
  const L = spec.layers.map((l, i) => ({ ...l, c: l.draw ? layer(l.draw, l.seed || 11 + i) : null }));
  window.frame = (t, T) => {
    startFrame(t, T);
    for (const l of L) {
      if (l.c) {
        camOn(l.depth);
        if (l.move) { const m = l.move(t), px = m.px || 0, py = m.py || 0;
          g.translate(px + (m.dx || 0), py + (m.dy || 0)); g.rotate(m.rot || 0); g.translate(-px, -py); if (m.alpha != null) g.globalAlpha = m.alpha; }
        g.drawImage(l.c, 0, 0, W, H); g.restore();
      }
      if (l.live) { if (l.screen) g.save(); else camOn(l.depth); seed = 500; l.live(t); g.restore(); }
    }
    seed = 777; (spec.grade || motionPost)(t);
  };
  return window.frame;
}
// any world-sheet style page (compose({bg, mid, fg}, grade)) moves with no extra work: bg/mid/fg get depths
function motionCompose(Ls, gradeFn, opts = {}) {
  const depth = { sky: 0.1, bg: 0.35, mid: 0.75, fg: 1.15, ...(opts.depth || {}) };
  const layers = Object.keys(Ls).map(k => ({ name: k, depth: depth[k] ?? 0.75, draw: Ls[k], live: opts.live && opts.live[k], move: opts.move && opts.move[k] }));
  // rain streaks are random: a new seed 12 times a second makes them fall; everything else in the grade stays put
  const rainy = typeof LIGHT !== 'undefined' && LIGHT === 'rain';
  return motionShot({ cam: opts.cam, layers, grade: gradeFn ? t => { if (rainy) seed = 777 + Math.floor(t * 12); gradeFn(); } : motionPost });
}
// renderers: HyperFrames seeks with hf-seek; our still checker calls window.frame(t, T) directly
function motionReady(T) {
  window.MOTION_T = T;
  window.addEventListener('hf-seek', e => window.frame(e.detail.time, T));
  window.frame(+(Q.get('t') || 0), T);
  window.done = true;
}
