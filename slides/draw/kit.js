
// Detailed 2D look test: Scrapyard "magnet_swing" drawn entirely in code (canvas 2D).
// Units are a 1920x1080 design grid; the canvas is scaled to the output size (default 2560x1440).
const Q = new URLSearchParams(window.Q_FORCE || location.search);
// Vertical Shorts: a page that sets window.PORTRAIT = 1 before kit.js (or ?portrait=1) gets a 1080x1920 design grid.
const PORTRAIT = !!(window.PORTRAIT || Q.get('portrait'));
const OUT_W = +(Q.get('w') || window.OUT_W_FORCE || (PORTRAIT ? 1440 : 2560)), OUT_H = Math.round(OUT_W * (PORTRAIT ? 16 / 9 : 9 / 16));
const W = PORTRAIT ? 1080 : 1920, H = PORTRAIT ? 1920 : 1080, K = OUT_W / W;
const cv = document.getElementById('c'); cv.width = OUT_W; cv.height = OUT_H;
let g = cv.getContext('2d'); g.scale(K, K); g.lineJoin = 'round'; g.lineCap = 'round';

// ---------- helpers ----------
let seed = +(Q.get('seed') || 11);
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + (b - a) * R();
const pick = a => a[Math.floor(R() * a.length)];
const INK = '#1b1714';
const HORIZON = 470;

function poly(pts, fill, lw = 2.2, ink = INK) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.lineWidth = lw; g.strokeStyle = ink; g.stroke(); }
}
function rrect(x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function box(x, y, w, h, fill, lw = 2.2, r = 2) { rrect(x, y, w, h, r); g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } }
function line(pts, lw = 2, c = INK) { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.lineWidth = lw; g.strokeStyle = c; g.stroke(); }
function circle(x, y, r, fill, lw = 2, ink = INK) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = ink; g.stroke(); } }
function ellipse(x, y, rx, ry, fill, lw = 2, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } }
// clip to the current path while drawing fn
function within(pathFn, fn) { g.save(); pathFn(); g.clip(); fn(); g.restore(); }
// comic hatching inside the current clip
function hatch(x0, y0, x1, y1, gap = 7, ang = -0.9, alpha = 0.35, lw = 1.2) {
  g.save(); g.globalAlpha = alpha; g.strokeStyle = INK; g.lineWidth = lw;
  const d = Math.hypot(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const c = Math.cos(ang), s = Math.sin(ang);
  for (let t = -d; t < d; t += gap) {
    const j = rr(-1.2, 1.2);
    g.beginPath(); g.moveTo(cx + c * -d - s * (t + j), cy + s * -d + c * (t + j)); g.lineTo(cx + c * d - s * t, cy + s * d + c * t); g.stroke();
  }
  g.restore();
}
// speckle texture (dirt, rust) inside the current clip
function speckle(x0, y0, x1, y1, n, colors, smin = 0.6, smax = 2.4, alpha = 0.5) {
  g.save(); g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) { g.fillStyle = pick(colors); g.beginPath(); g.ellipse(rr(x0, x1), rr(y0, y1), rr(smin, smax), rr(smin, smax) * rr(0.5, 1), rr(0, 3), 0, 7); g.fill(); }
  g.restore();
}
// soft light/shadow gradient over the current clip
function shadeGrad(x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  g.fillStyle = gr; g.fillRect(Math.min(x0, x1) - 2000, -100, 6000, 2000);
}
function rustPatches(x0, y0, x1, y1, n) {
  speckle(x0, y0, x1, y1, n, ['#7a3a1c', '#8f4a22', '#5e2c16', '#a35d2c'], 2, 9, 0.55);
  speckle(x0, y0, x1, y1, n * 2, ['#3a2116', '#6b3519'], 0.5, 1.8, 0.6);
}

// ---------- sky ----------
function sky() {
  const gr = g.createLinearGradient(0, 0, 0, HORIZON + 80);
  gr.addColorStop(0, '#4f8fcf'); gr.addColorStop(0.55, '#86b7e0'); gr.addColorStop(1, '#d8e6ea');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const clouds = [[170, 120, 1.25], [560, 70, 0.8], [880, 150, 0.6], [1250, 95, 1.1], [1640, 60, 0.9], [1780, 190, 0.7], [380, 250, 0.55], [1460, 260, 0.5]];
  for (const [cx, cy, s] of clouds) cloud(cx, cy, s);
}
function cloud(cx, cy, s) {
  const puffs = [];
  const n = 8 + Math.floor(R() * 5);
  for (let i = 0; i < n; i++) { const t = i / (n - 1); puffs.push([cx + (t - 0.5) * 260 * s + rr(-12, 12) * s, cy - Math.sin(t * Math.PI) * 34 * s + rr(-10, 8) * s, rr(24, 44) * s * (0.7 + 0.5 * Math.sin(t * Math.PI))]); }
  const base = cy + 24 * s;
  const shape = () => { g.beginPath(); for (const [x, y, r] of puffs) { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); } };
  g.save(); g.beginPath(); g.rect(0, 0, W, base); g.clip();
  shape(); g.lineWidth = 4.2; g.strokeStyle = '#51657c'; g.stroke();
  shape(); g.fillStyle = '#fbfcfd'; g.fill();
  within(shape, () => {
    shadeGrad(0, cy - 70 * s, 0, base, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(225,233,240,.6)'], [1, 'rgba(150,172,195,.95)']]);
    for (const [x, y, r] of puffs) { g.save(); g.globalAlpha = 0.5; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.3, r * 0.55, 0, 7); g.fillStyle = '#fff'; g.fill(); g.restore(); }
  });
  g.restore();
}
// ---------- far landscape ----------
function hills() {
  // distant ridge
  const ridge = (y, amp, col, seedOff, trees, treeCol) => {
    const pts = [[0, H]]; const top = [];
    for (let x = 0; x <= W; x += 20) { const yy = y - amp * (0.5 + 0.5 * Math.sin(x / 260 + seedOff)) - amp * 0.4 * Math.sin(x / 97 + seedOff * 2); pts.push([x, yy]); top.push([x, yy]); }
    pts.push([W, H]);
    poly(pts, col, 0);
    g.save(); g.globalAlpha = 0.6; line(top, 1.3, '#4c6060'); g.restore();
    if (trees) for (let x = 0; x < W; x += rr(5, 11)) {
      const t = top[Math.min(top.length - 1, Math.round(x / 20))];
      const h = rr(10, 22) * trees; const yy = t[1] + rr(0, 10);
      poly([[x - h * 0.28, yy + 2], [x, yy - h], [x + h * 0.28, yy + 2]], treeCol, 0);
    }
  };
  ridge(HORIZON - 70, 60, '#9db3b0', 1.3, 0.8, '#86a09b');
  ridge(HORIZON - 20, 50, '#7f9a86', 4.1, 1.2, '#5f7d66');
  // chimneys of an old mill far right
  for (const [x, h, w] of [[1500, 200, 16], [1535, 165, 13]]) {
    box(x, HORIZON - h, w, h, '#8e8a80', 1.6, 1);
    within(() => { rrect(x, HORIZON - h, w, h, 1); }, () => { g.fillStyle = 'rgba(40,30,30,.25)'; g.fillRect(x + w * 0.55, HORIZON - h, w, h); });
    for (let k = 1; k < 4; k++) line([[x, HORIZON - h + k * 14], [x + w, HORIZON - h + k * 14]], 1, '#5d5148');
  }
  // forest band
  for (let row = 0; row < 3; row++) for (let x = -20; x < W + 20; x += rr(14, 26)) {
    const base = HORIZON + 6 + row * 9 + rr(-4, 4), h = rr(40, 85) * (1 - row * 0.12);
    pine(x, base, h, ['#3d5a45', '#35503d', '#466650'][row]);
  }
}
function pine(x, base, h, col) {
  const tiers = 4, w = h * 0.36;
  for (let i = 0; i < tiers; i++) {
    const ty = base - h * (i / tiers) * 0.85, tw = w * (1 - i / tiers * 0.7), th = h * 0.42;
    poly([[x - tw, ty], [x, ty - th], [x + tw, ty]], col, 1.1, '#1f2b22');
    g.save(); g.globalAlpha = 0.28; poly([[x, ty - th], [x + tw, ty], [x + tw * 0.15, ty]], '#0e1a12', 0); g.restore();
  }
  line([[x, base], [x, base + 6]], 2, '#3a2a1e');
}

// ---------- scrap piles ----------
const SCRAP = ['#6e4329', '#7d4d2f', '#5c3520', '#55504b', '#6c6861', '#87512b', '#463e3a', '#8f6038', '#625f55', '#4a5a63', '#9a9283', '#73382a', '#5a4a3c', '#3c3633'];
function scrapPile(cx, baseY, w, h, n) {
  // silhouette mound
  const mound = [];
  for (let i = 0; i <= 30; i++) { const t = i / 30; const x = cx - w / 2 + w * t; const y = baseY - h * Math.pow(Math.sin(Math.PI * t), 0.8) * rr(0.85, 1.05); mound.push([x, y]); }
  poly([[cx - w / 2, baseY], ...mound, [cx + w / 2, baseY]], '#4a3a30', 1.8);
  // shards, back to front, bigger toward bottom
  const pieces = [];
  for (let i = 0; i < n; i++) {
    const t = R(), x = cx - w / 2 + w * t;
    const top = baseY - h * Math.pow(Math.sin(Math.PI * t), 0.8);
    const y = rr(top + 4, baseY);
    pieces.push([x, y]);
  }
  pieces.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of pieces) {
    const k = 0.5 + (y - (baseY - h)) / h; // farther up = smaller
    const kind = R();
    if (kind < 0.55) { // bent sheet / plate
      const s = rr(8, 24) * k, a = rr(0, Math.PI);
      const pts = [];
      for (let j = 0; j < 4 + Math.floor(R() * 3); j++) { const an = a + j / 5 * Math.PI * 2 + rr(-0.4, 0.4); const rad = s * rr(0.5, 1.2); pts.push([x + Math.cos(an) * rad * 1.6, y + Math.sin(an) * rad * 0.7]); }
      const col = pick(SCRAP);
      poly(pts, col, 1.2 * Math.min(1.4, k));
      if (R() < 0.3) { g.save(); g.globalAlpha = 0.5; line([pts[0], pts[1]], 1, 'rgba(255,235,200,.7)'); g.restore(); }
      if (R() < 0.5) { g.save(); g.globalAlpha = 0.3; poly(pts.slice(0, 3), '#000', 0); g.restore(); }
    } else if (kind < 0.8) { // beam / pipe / rebar
      const L = rr(18, 60) * k, a = rr(-0.9, 0.9) + (R() < 0.5 ? 0 : Math.PI / 2), t2 = rr(2, 5) * k;
      const dx = Math.cos(a) * L / 2, dy = Math.sin(a) * L / 2, nx = -Math.sin(a) * t2, ny = Math.cos(a) * t2;
      poly([[x - dx - nx, y - dy - ny], [x + dx - nx, y + dy - ny], [x + dx + nx, y + dy + ny], [x - dx + nx, y - dy + ny]], pick(['#5b524c', '#7c5032', '#6b6862', '#8e8a82']), 1.1);
    } else if (kind < 0.92) { // tyre
      const r = rr(6, 13) * k;
      ellipse(x, y, r * 1.2, r, '#1f1d1c', 1.2); ellipse(x, y, r * 0.55, r * 0.45, '#3b3836', 1);
    } else { // crushed car door / panel with window hole
      const s = rr(14, 26) * k, col = pick(['#7a3027', '#3a4e60', '#a9a290', '#475a40', '#6b6a64']);
      poly([[x - s, y - s * 0.4], [x + s, y - s * 0.6], [x + s * 1.1, y + s * 0.5], [x - s * 0.9, y + s * 0.6]], col, 1.3);
      poly([[x - s * 0.6, y - s * 0.3], [x + s * 0.5, y - s * 0.4], [x + s * 0.4, y], [x - s * 0.55, y + s * 0.05]], '#2a2c30', 1);
    }
  }
  // rust grit + shade on the right side of the pile
  within(() => { g.beginPath(); g.moveTo(cx - w / 2, baseY); for (const p of mound) g.lineTo(...p); g.lineTo(cx + w / 2, baseY); g.closePath(); }, () => {
    speckle(cx - w / 2, baseY - h, cx + w / 2, baseY, w * h / 120, ['#3b2418', '#9c5a2c', '#2b2420', '#b07a45'], 0.6, 2, 0.45);
    shadeGrad(cx - w / 2, 0, cx + w / 2, 0, [[0, 'rgba(255,230,190,0.10)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(20,10,5,0.32)']]);
    shadeGrad(0, baseY - h, 0, baseY, [[0, 'rgba(0,0,0,0)'], [0.75, 'rgba(0,0,0,0)'], [1, 'rgba(20,12,8,0.35)']]);
    g.save(); g.beginPath(); g.rect(cx + w * 0.1, baseY - h, w, h); g.clip(); hatch(cx + w * 0.1, baseY - h, cx + w / 2, baseY, 8, -1.0, 0.18, 1); g.restore();
  });
}

// ---------- buildings, fence ----------
function office(x, y, w, h) {
  // single-storey office block (ground floor only), corrugated grey siding, flat roof
  box(x, y, w, h, '#a9a69d', 2.4, 1);
  within(() => rrect(x, y, w, h, 1), () => {
    for (let i = x + 6; i < x + w; i += 7) line([[i, y + 10], [i, y + h]], 1, 'rgba(60,55,50,.35)');
    shadeGrad(x, 0, x + w, 0, [[0, 'rgba(255,240,210,.18)'], [1, 'rgba(0,0,0,.18)']]);
    speckle(x, y, x + w, y + h, 260, ['#6d6258', '#8b7f72', '#5a3f2a'], 0.5, 2.2, 0.35);
    shadeGrad(0, y + h - 30, 0, y + h, [[0, 'rgba(70,45,25,0)'], [1, 'rgba(70,45,25,.45)']]);
  });
  box(x - 6, y - 10, w + 12, 12, '#7f7b74', 2.2, 1); // roof edge
  for (const wx of [x + 34, x + 120, x + w - 82]) { // windows with blinds
    box(wx, y + 34, 50, 40, '#3c4a55', 2, 1);
    within(() => rrect(wx, y + 34, 50, 40, 1), () => { for (let k = 0; k < 40; k += 5) line([[wx, y + 34 + k], [wx + 50, y + 34 + k]], 1, 'rgba(210,205,190,.55)'); shadeGrad(wx, y + 34, wx + 50, y + 74, [[0, 'rgba(255,255,255,.25)'], [0.5, 'rgba(255,255,255,0)']]); });
    line([[wx + 25, y + 34], [wx + 25, y + 74]], 1.5);
  }
  box(x + w - 150, y + 30, 46, h - 30, '#6f726f', 2.2, 1); // door
  circle(x + w - 112, y + 30 + (h - 30) / 2 + 6, 2.5, '#c9b46a', 1);
  // AC unit + pipe
  box(x + w - 46, y + 18, 30, 24, '#8c8a83', 1.6, 2); line([[x + w - 31, y + 42], [x + w - 31, y + h]], 2.2, '#4a4844');
  // shadow cast on ground
  g.save(); g.globalAlpha = 0.28; poly([[x, y + h], [x + w, y + h], [x + w + 50, y + h + 14], [x + 40, y + h + 14]], '#1d140c', 0); g.restore();
}
function fence(x0, x1, y, h) {
  // chain-link fence with steel posts and barbed wire on top
  g.save(); g.globalAlpha = 0.5; g.strokeStyle = '#4f5155'; g.lineWidth = 0.8;
  for (let x = x0; x < x1; x += 7) { g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.5, y); g.moveTo(x + h * 0.5, y - h); g.lineTo(x, y); g.stroke(); }
  g.restore();
  for (let x = x0; x <= x1; x += 64) { box(x - 2.5, y - h - 8, 5, h + 8, '#8d9196', 1.3, 1); line([[x, y - h - 8], [x + 9, y - h - 16]], 1.6, '#55585c'); }
  line([[x0, y - h], [x1, y - h]], 1.6, '#55585c'); line([[x0, y - h - 13], [x1, y - h - 13]], 1, '#3e4043');
  for (let x = x0; x < x1; x += 11) line([[x - 2, y - h - 15], [x + 2, y - h - 11]], 1, '#3e4043');
}

// ---------- vehicles ----------
function sedan(x, y, L, col, opts = {}) {
  // side view sedan, front to the right (flip with opts.flip). x,y = rear-bottom of the body; L = length
  g.save(); g.translate(x, y); if (opts.flip) { g.translate(L, 0); g.scale(-1, 1); }
  if (opts.rot) g.rotate(opts.rot);
  const h = L * 0.19, cab = L * 0.17;
  if (!opts.hanging) { g.save(); g.globalAlpha = 0.38; ellipse(L * 0.5, 2, L * 0.56, h * 0.16, '#20150c', 0); g.restore(); }
  const body = [[0, -h * 0.25], [L * 0.02, -h], [L * 0.27, -h * 1.02], [L * 0.36, -h - cab], [L * 0.67, -h - cab], [L * 0.79, -h * 1.05], [L * 0.98, -h * 0.9], [L, -h * 0.35], [L * 0.99, 0], [0.01 * L, 0]];
  poly(body, col, 2.4);
  within(() => { g.beginPath(); g.moveTo(...body[0]); for (const p of body) g.lineTo(...p); g.closePath(); }, () => {
    shadeGrad(0, -h - cab, 0, 0, [[0, 'rgba(255,245,225,.22)'], [0.45, 'rgba(255,255,255,0)'], [0.7, 'rgba(0,0,0,.12)'], [1, 'rgba(0,0,0,.38)']]);
    if (opts.rust) rustPatches(0, -h - cab, L, 0, opts.rust);
    speckle(0, -h - cab, L, 0, 120, ['#2b2622'], 0.4, 1.2, 0.35);
  });
  // windows
  const win = [[L * 0.3, -h * 1.04], [L * 0.38, -h - cab * 0.86], [L * 0.65, -h - cab * 0.86], [L * 0.75, -h * 1.06]];
  poly(win, opts.broken ? '#2b3036' : '#40525f', 1.8);
  within(() => { g.beginPath(); g.moveTo(...win[0]); for (const p of win) g.lineTo(...p); g.closePath(); }, () => {
    g.save(); g.globalAlpha = 0.35; poly([[L * 0.4, -h], [L * 0.48, -h - cab], [L * 0.53, -h - cab], [L * 0.45, -h]], '#d9e6ee', 0); g.restore();
    if (opts.broken) { for (let i = 0; i < 6; i++) line([[L * 0.55, -h - cab * 0.4], [L * rr(0.32, 0.74), -h - cab * rr(0, 0.9)]], 1, 'rgba(220,230,235,.6)'); }
  });
  line([[L * 0.52, -h * 1.05], [L * 0.52, -h - cab * 0.86]], 2.2);
  line([[L * 0.52, -h * 1.0], [L * 0.53, -h * 0.15]], 1.4, 'rgba(0,0,0,.6)'); // door seam
  line([[L * 0.3, -h * 0.98], [L * 0.3, -h * 0.15]], 1.2, 'rgba(0,0,0,.5)');
  line([[L * 0.03, -h * 0.55], [L * 0.97, -h * 0.55]], 1, 'rgba(255,255,255,.35)'); // body crease highlight
  box(L * 0.42, -h * 0.72, L * 0.04, 3.5, '#bfbfbf', 1, 1); box(L * 0.6, -h * 0.72, L * 0.04, 3.5, '#bfbfbf', 1, 1); // handles
  box(L * 0.955, -h * 0.82, L * 0.04, h * 0.2, '#f1e7b8', 1.6, 2); // headlight
  box(L * 0.0, -h * 0.82, L * 0.025, h * 0.22, '#9c2b23', 1.6, 1); // tail light
  box(L * 0.94, -h * 0.32, L * 0.065, h * 0.17, '#8c8c88', 1.6, 2); box(-L * 0.01, -h * 0.32, L * 0.05, h * 0.17, '#8c8c88', 1.6, 2); // bumpers
  // wheels
  for (const wx of [L * 0.19, L * 0.81]) {
    const r = h * 0.48;
    circle(wx, -h * 0.05, r * 1.12, '#1b1a19', 0);
    g.save(); g.beginPath(); g.arc(wx, -h * 0.05, r * 1.18, Math.PI, 0); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); g.restore();
    circle(wx, 0, r, opts.flat ? '#232120' : '#262423', 2);
    circle(wx, 0, r * 0.55, '#7e7c78', 1.6);
    circle(wx, 0, r * 0.18, '#4a4846', 1.2);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; circle(wx + Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, 1.3, '#3a3836', 0); }
  }
  if (opts.dent) { g.save(); g.globalAlpha = 0.45; ellipse(L * 0.62, -h * 0.5, L * 0.06, h * 0.22, 'rgba(0,0,0,.35)', 0, -0.3); line([[L * 0.57, -h * 0.66], [L * 0.66, -h * 0.4]], 1.2, 'rgba(255,255,255,.6)'); g.restore(); }
  g.restore();
}

// ---------- the crane (scrap handler on tracks) ----------
const Y = '#e3a92b', YD = '#b77d17', YL = '#f4c95a';
function crane(x, y, s) {
  // x,y = ground point under the middle of the tracks; s = scale
  g.save(); g.translate(x, y); g.scale(s, s);
  // ground shadow
  g.save(); g.globalAlpha = 0.33; ellipse(10, 4, 230, 16, '#1d140c', 0); g.restore();
  // tracks
  const tw = 360, th = 66;
  box(-tw / 2, -th, tw, th, '#2a2826', 2.6, 30);
  within(() => rrect(-tw / 2, -th, tw, th, 30), () => {
    for (let i = -tw / 2; i < tw / 2; i += 13) { line([[i, -th], [i + 4, -th + 9]], 2, '#4a4642'); line([[i, -2], [i + 4, -10]], 2, '#4a4642'); }
    shadeGrad(0, -th, 0, 0, [[0, 'rgba(255,255,255,.12)'], [1, 'rgba(0,0,0,.25)']]);
  });
  box(-tw / 2 + 18, -th + 14, tw - 36, th - 28, '#3b3936', 2, 18);
  for (let i = 0; i < 6; i++) { const wx = -tw / 2 + 48 + i * ((tw - 96) / 5); circle(wx, -th / 2, 16, '#55524d', 1.8); circle(wx, -th / 2, 6, '#2a2826', 1.2); }
  speckle(-tw / 2, -th, tw / 2, 0, 160, ['#6b4a2c', '#4b3a2a'], 1, 4, 0.5); // dried mud
  // boom (drawn first so the house and cab sit in front of its foot)
  const hx = -150, hy = -th - 22 - 120;
  const piv = [hx + 150, hy + 30], elbow = [hx - 120, hy - 430], tip = [hx - 420, hy - 250];
  piston([hx + 100, hy + 60], [hx - 20, hy - 220], 13);
  arm(piv, elbow, 52, 38);
  piston([elbow[0] + 40, elbow[1] + 80], [elbow[0] - 70, elbow[1] + 40], 10);
  arm(elbow, tip, 34, 28);
  circle(...elbow, 19, '#56514a', 2.4); circle(...elbow, 7, '#2a2826', 1.4);
  circle(...tip, 14, '#56514a', 2.2); circle(...tip, 5, '#2a2826', 1.2);
  // undercarriage + turntable
  box(-70, -th - 22, 140, 24, '#3a3835', 2.2, 3);
  // upper house (engine), counterweight at the back (right)
  const hw = 330, hh = 120;
  const house = [[hx, hy + hh], [hx, hy + 30], [hx + 20, hy + 6], [hx + hw - 40, hy], [hx + hw, hy + 20], [hx + hw + 10, hy + hh]];
  poly(house, Y, 2.8);
  within(() => { g.beginPath(); g.moveTo(...house[0]); for (const p of house) g.lineTo(...p); g.closePath(); }, () => {
    shadeGrad(0, hy, 0, hy + hh, [[0, 'rgba(255,250,220,.35)'], [0.35, 'rgba(255,255,255,0)'], [1, 'rgba(90,40,0,.35)']]);
    g.fillStyle = YD; g.fillRect(hx, hy + hh - 22, hw + 20, 22);
    speckle(hx, hy, hx + hw + 10, hy + hh, 520, ['#7a5a20', '#5e4418', '#3a2a18', '#a07020'], 0.5, 2.4, 0.4);
    g.save(); g.beginPath(); g.rect(hx + hw * 0.6, hy, hw, hh); g.clip(); hatch(hx + hw * 0.6, hy, hx + hw + 10, hy + hh, 7, -1, 0.16); g.restore();
  });
  line([[hx + 6, hy + hh - 22], [hx + hw + 8, hy + hh - 22]], 2);
  for (const sx of [hx + 160, hx + 190, hx + hw - 30]) line([[sx, hy + 8], [sx, hy + hh - 22]], 1.4, 'rgba(60,30,0,.6)');
  for (let bx = hx + 12; bx < hx + hw; bx += 18) { circle(bx, hy + hh - 11, 1.8, '#5e4418', 0.8); }
  for (let k = 0; k < 4; k++) line([[hx + 142, hy + hh + 2 + k * 0], [hx + 142, hy + hh + 2]], 1);
  box(hx + 150, hy + hh - 4, 26, 6, '#2a2826', 1.2, 1);
  line([[hx + 128, hy + hh - 20], [hx + 128, hy + hh + 30]], 2.2, '#2a2826'); line([[hx + 146, hy + hh - 20], [hx + 146, hy + hh + 30]], 2.2, '#2a2826');
  for (let k = 0; k < 3; k++) line([[hx + 128, hy + hh - 8 + k * 14], [hx + 146, hy + hh - 8 + k * 14]], 2, '#2a2826');
  // engine grille + vents
  box(hx + 200, hy + 34, 100, 46, '#3d3a35', 2, 3);
  for (let k = 0; k < 7; k++) line([[hx + 206, hy + 40 + k * 6], [hx + 294, hy + 40 + k * 6]], 1.5, '#8a8478');
  box(hx + hw - 26, hy - 30, 12, 34, '#3a3836', 1.8, 2); // exhaust pipe
  g.save(); g.globalAlpha = 0.2; for (let k = 0; k < 5; k++) circle(hx + hw - 18 + k * 9, hy - 44 - k * 16, 8 + k * 4, '#6b6b6b', 0); g.restore();
  // handrail
  line([[hx + 140, hy - 2], [hx + 140, hy - 26], [hx + 300, hy - 30], [hx + 300, hy - 2]], 2.2, '#2a2826');
  // warning stripes on the counterweight
  within(() => rrect(hx + hw - 26, hy + 30, 36, hh - 52, 2), () => { g.fillStyle = '#f1d046'; g.fillRect(hx + hw - 30, hy + 20, 50, hh); for (let k = -4; k < 8; k++) poly([[hx + hw - 30, hy + 30 + k * 16], [hx + hw + 20, hy + 2 + k * 16], [hx + hw + 20, hy + 10 + k * 16], [hx + hw - 30, hy + 38 + k * 16]], INK, 0); });
  rrect(hx + hw - 26, hy + 30, 36, hh - 52, 2); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  // cab (front left), big windows, Steff inside
  const cx0 = hx - 10, cy0 = hy - 120, cw = 150, ch = 205;
  box(cx0, cy0, cw, ch, Y, 2.8, 6);
  within(() => rrect(cx0, cy0, cw, ch, 6), () => { shadeGrad(cx0, 0, cx0 + cw, 0, [[0, 'rgba(255,250,220,.3)'], [1, 'rgba(90,40,0,.25)']]); speckle(cx0, cy0, cx0 + cw, cy0 + ch, 200, ['#7a5a20', '#5e4418'], 0.5, 2, 0.4); });
  const wx0 = cx0 + 14, wy0 = cy0 + 14, ww = cw - 28, wh = 120;
  box(wx0, wy0, ww, wh, '#4c6676', 2.2, 4);
  within(() => rrect(wx0, wy0, ww, wh, 4), () => {
    // cab interior: seat back, Steff, joystick
    box(wx0 + 46, wy0 + 60, 70, 80, '#2b2b2b', 1.6, 6);
    steffBust(wx0 + 70, wy0 + 66, 0.95);
    shadeGrad(wx0, wy0, wx0 + ww, wy0 + wh, [[0, 'rgba(200,230,245,.30)'], [0.35, 'rgba(200,230,245,.0)'], [0.6, 'rgba(200,230,245,.0)'], [0.75, 'rgba(200,230,245,.22)'], [1, 'rgba(200,230,245,.05)']]);
    g.save(); g.globalAlpha = 0.25; poly([[wx0 + 10, wy0], [wx0 + 40, wy0], [wx0 + 4, wy0 + wh], [wx0 - 26, wy0 + wh]], '#eaf4fa', 0); g.restore();
  });
  line([[wx0 + 2, wy0 + 52], [wx0 + ww - 2, wy0 + 52]], 1.8, '#26303a'); // window frame bar
  // protective grille over the window
  g.save(); g.globalAlpha = 0.75; for (let k = 1; k < 5; k++) line([[wx0 + k * ww / 5, wy0 - 4], [wx0 + k * ww / 5, wy0 + wh + 4]], 2.2, '#2c2a28'); g.restore();
  box(cx0 + 20, cy0 + ch - 64, 50, 30, YD, 1.8, 3); // step plate
  box(cx0 + 96, cy0 + 150, 8, 30, '#2a2826', 1.4, 2); // door handle
  box(cx0 - 6, cy0 - 10, cw + 12, 14, '#2a2826', 2.2, 3); // cab roof
  circle(cx0 + cw - 18, cy0 - 18, 9, '#e8762a', 2); // beacon
  g.save(); g.globalAlpha = 0.25; circle(cx0 + cw - 18, cy0 - 18, 20, '#ffb060', 0); g.restore();
  g.restore();
  return { tip: [x + tip[0] * s, y + tip[1] * s], s };
}
function arm(a, b, w0, w1) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const pts = [[a[0] + nx * w0 / 2, a[1] + ny * w0 / 2], [b[0] + nx * w1 / 2, b[1] + ny * w1 / 2], [b[0] - nx * w1 / 2, b[1] - ny * w1 / 2], [a[0] - nx * w0 / 2, a[1] - ny * w0 / 2]];
  poly(pts, Y, 2.8);
  within(() => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts) g.lineTo(...p); g.closePath(); }, () => {
    const gr = g.createLinearGradient(a[0] + nx * w0 / 2, a[1] + ny * w0 / 2, a[0] - nx * w0 / 2, a[1] - ny * w0 / 2);
    gr.addColorStop(0, 'rgba(90,40,0,.4)'); gr.addColorStop(0.35, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,250,220,.35)'); gr.addColorStop(1, 'rgba(90,40,0,.2)');
    g.fillStyle = gr; g.fillRect(-3000, -3000, 6000, 6000);
    speckle(Math.min(a[0], b[0]) - 40, Math.min(a[1], b[1]) - 40, Math.max(a[0], b[0]) + 40, Math.max(a[1], b[1]) + 40, L * 1.2, ['#7a5a20', '#5e4418', '#3a2a18'], 0.5, 2.2, 0.45);
  });
  line([[a[0] + nx * w0 * 0.15, a[1] + ny * w0 * 0.15], [b[0] + nx * w1 * 0.15, b[1] + ny * w1 * 0.15]], 1.2, 'rgba(60,30,0,.5)');
}
function piston(a, b, w) {
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * w / 2, ny = dx / L * w / 2;
  poly([[a[0] + nx, a[1] + ny], [m[0] + nx, m[1] + ny], [m[0] - nx, m[1] - ny], [a[0] - nx, a[1] - ny]], '#4d4a45', 2);
  poly([[m[0] + nx * 0.55, m[1] + ny * 0.55], [b[0] + nx * 0.55, b[1] + ny * 0.55], [b[0] - nx * 0.55, b[1] - ny * 0.55], [m[0] - nx * 0.55, m[1] - ny * 0.55]], '#c9ccce', 1.8);
  line([[m[0] + nx * 0.2, m[1] + ny * 0.2], [b[0] + nx * 0.2, b[1] + ny * 0.2]], 1.2, 'rgba(255,255,255,.8)');
}
function chain(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 11), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    g.save(); g.translate(x, y); g.rotate(ang + (i % 2 ? Math.PI / 2 * 0.0 : 0));
    if (i % 2) ellipse(0, 0, 6.5, 2.2, '#3d3a36', 1.6); else ellipse(0, 0, 6.5, 4, null, 2.2);
    g.restore();
  }
}
function magnet(cx, top, r) {
  // flat round magnet disc, seen slightly from above
  const hgt = r * 0.42;
  g.save();
  box(cx - 10, top - 20, 20, 24, '#4a4642', 2, 3);
  poly([[cx - r, top + r * 0.18], [cx - r, top + r * 0.18 + hgt], [cx + r, top + r * 0.18 + hgt], [cx + r, top + r * 0.18]], '#2c2b2a', 0);
  ellipse(cx, top + r * 0.18 + hgt, r, r * 0.18, '#2c2b2a', 2.6);
  poly([[cx - r, top + r * 0.18], [cx - r, top + r * 0.18 + hgt], [cx + r, top + r * 0.18 + hgt], [cx + r, top + r * 0.18]], '#2c2b2a', 0);
  within(() => { g.beginPath(); g.rect(cx - r, top + r * 0.18, 2 * r, hgt); g.ellipse(cx, top + r * 0.18 + hgt, r, r * 0.18, 0, 0, Math.PI); }, () => {
    shadeGrad(cx - r, 0, cx + r, 0, [[0, 'rgba(255,255,255,.05)'], [0.3, 'rgba(255,255,255,.22)'], [0.45, 'rgba(255,255,255,.05)'], [1, 'rgba(0,0,0,.35)']]);
    speckle(cx - r, top, cx + r, top + r, 200, ['#6b3a1c', '#8a4a20', '#1a1918'], 0.6, 2.5, 0.5);
  });
  line([[cx - r, top + r * 0.18], [cx - r, top + r * 0.18 + hgt]], 2.6); line([[cx + r, top + r * 0.18], [cx + r, top + r * 0.18 + hgt]], 2.6);
  ellipse(cx, top + r * 0.18, r, r * 0.18, '#4a4845', 2.6);
  ellipse(cx, top + r * 0.18, r * 0.3, r * 0.06, '#33312f', 1.6);
  g.restore();
}

// ---------- Steff (bust in the cab) ----------
function steffBust(x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  // shoulders: black flannel with grey checks
  const torso = [[-30, 70], [-26, 30], [-10, 22], [10, 22], [26, 30], [30, 70]];
  poly(torso, '#1f1f22', 2.4);
  within(() => { g.beginPath(); g.moveTo(...torso[0]); for (const p of torso) g.lineTo(...p); g.closePath(); }, () => {
    for (let k = -30; k < 34; k += 9) { line([[k, 20], [k, 72]], 2.2, 'rgba(120,120,125,.55)'); line([[-32, 26 + (k + 30) * 0.8], [32, 26 + (k + 30) * 0.8]], 2.2, 'rgba(120,120,125,.55)'); }
  });
  poly([[-8, 22], [0, 34], [8, 22]], '#2c2c30', 1.6); // collar
  // arm to the joystick
  line([[22, 38], [40, 58], [52, 52]], 6, INK); circle(54, 51, 6, '#fafafa', 2);
  box(50, 52, 6, 30, '#1d1c1b', 1.2, 2); circle(53, 50, 5, '#c33', 1.2);
  // head
  circle(0, 0, 22, '#fbfbf8', 2.8);
  within(() => { g.beginPath(); g.arc(0, 0, 22, 0, 7); }, () => { shadeGrad(-22, 0, 22, 0, [[0, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(60,70,90,.18)']]); });
  circle(-6, -1, 2.6, INK, 0); circle(7, -1, 2.6, INK, 0);
  // cowboy hat
  ellipse(0, -15, 34, 7, '#7a4b25', 2.4);
  const crown = [[-17, -15], [-15, -36], [-5, -40], [0, -35], [5, -40], [15, -36], [17, -15]];
  poly(crown, '#8a5a2e', 2.4);
  box(-17, -21, 34, 5, '#3a2516', 1.4, 1);
  within(() => { g.beginPath(); g.moveTo(...crown[0]); for (const p of crown) g.lineTo(...p); g.closePath(); }, () => shadeGrad(-17, 0, 17, 0, [[0, 'rgba(255,230,190,.25)'], [1, 'rgba(0,0,0,.3)']]));
  g.restore();
}

// ---------- ground ----------
function ground() {
  const gr = g.createLinearGradient(0, HORIZON, 0, H);
  gr.addColorStop(0, '#9b8a70'); gr.addColorStop(0.35, '#8a7458'); gr.addColorStop(1, '#6e5a44');
  g.fillStyle = gr; g.fillRect(0, HORIZON + 30, W, H);
  // big soft mottling (dry and damp patches)
  g.save(); for (let i = 0; i < 260; i++) { const y = rr(HORIZON + 30, H), k = (y - HORIZON) / (H - HORIZON); g.globalAlpha = rr(0.05, 0.14); ellipse(rr(-50, W + 50), y, rr(60, 220) * (0.4 + k), rr(10, 30) * (0.4 + k), pick(['#5b4632', '#b09c80', '#6e5841', '#a08a6c']), 0); } g.restore();
  // tyre ruts
  g.save(); g.globalAlpha = 0.35;
  for (const [x0, x1, y0, y1] of [[200, 1180, 1080, 640], [260, 1260, 1080, 640], [1500, 1150, 1080, 650], [1560, 1200, 1080, 650]]) {
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + 100, y0 - 200, x1 - 80, y1 + 80, x1, y1); g.lineWidth = 16; g.strokeStyle = '#5a4632'; g.stroke();
    g.lineWidth = 2; g.strokeStyle = '#3a2a1c'; g.stroke();
  }
  g.restore();
  // puddle reflecting the sky
  ellipse(1430, 905, 150, 26, '#8fb3cf', 2);
  within(() => { g.beginPath(); g.ellipse(1430, 905, 150, 26, 0, 0, 7); }, () => { shadeGrad(0, 880, 0, 930, [[0, '#a9c7de'], [1, '#6f93b1']]); line([[1340, 900], [1400, 900]], 1.6, 'rgba(255,255,255,.7)'); line([[1450, 912], [1520, 912]], 1.6, 'rgba(255,255,255,.6)'); });
  // pebbles, grit, oil stains
  speckle(0, HORIZON + 30, W, H, 5200, ['#5d4b38', '#7a6650', '#b2a08a', '#4a3a2b', '#9f8c74'], 0.6, 3.2, 0.55);
  g.save(); g.globalAlpha = 0.25; for (let i = 0; i < 9; i++) ellipse(rr(100, 1800), rr(650, 1040), rr(30, 70), rr(8, 14), '#2a2018', 0); g.restore();
  for (let i = 0; i < 160; i++) { const x = rr(0, W), y = rr(620, H), r = rr(2, 6) * (y / H); ellipse(x, y, r * 1.4, r, pick(['#8e8070', '#a99a86', '#6b5c4c']), 1); }
}
function looseScrap(n, y0, y1) {
  for (let i = 0; i < n; i++) {
    const x = rr(0, W), y = rr(y0, y1), k = y / H * 1.6;
    if (R() < 0.6) { const L = rr(18, 50) * k, a = rr(-0.5, 0.5); line([[x, y], [x + Math.cos(a) * L, y + Math.sin(a) * L]], rr(2.5, 5) * k, pick(['#5b3a24', '#6b6862', '#7c4a2a'])); }
    else { const s = rr(6, 16) * k; poly([[x - s, y], [x - s * 0.4, y - s * 0.7], [x + s, y - s * 0.4], [x + s * 0.7, y + s * 0.2]], pick(['#5c3520', '#55504b', '#463e3a', '#6e4329', '#3c3633']), 1.2); }
  }
}

// ---------- yard props ----------
function crushedStack(x, y, n, w) {
  for (let i = 0; i < n; i++) {
    const hh = rr(16, 22), yy = y - i * hh - 2, ww = w * rr(0.92, 1.04), xx = x + rr(-10, 10);
    const col = pick(['#7a3a2c', '#5e6a72', '#8e8a7c', '#6b5a3a', '#3f4a52', '#94664a']);
    box(xx, yy - hh, ww, hh, col, 2, 2);
    within(() => rrect(xx, yy - hh, ww, hh, 2), () => { rustPatches(xx, yy - hh, xx + ww, yy, 14); shadeGrad(0, yy - hh, 0, yy, [[0, 'rgba(255,240,210,.18)'], [1, 'rgba(0,0,0,.35)']]); line([[xx + ww * 0.3, yy - hh * 0.5], [xx + ww * 0.7, yy - hh * 0.45]], 1.2, 'rgba(0,0,0,.5)'); box(xx + ww * 0.08, yy - hh * 0.7, ww * 0.12, hh * 0.35, '#2a2c30', 1, 1); });
    circle(xx + ww * 0.2, yy - 2, 5, '#1d1c1b', 1.2);
  }
}
function drum(x, y, r, col) {
  const h = r * 2.4;
  box(x - r, y - h, 2 * r, h, col, 2.2, 3);
  within(() => rrect(x - r, y - h, 2 * r, h, 3), () => { shadeGrad(x - r, 0, x + r, 0, [[0, 'rgba(0,0,0,.25)'], [0.35, 'rgba(255,240,210,.25)'], [1, 'rgba(0,0,0,.4)']]); rustPatches(x - r, y - h, x + r, y, 12); });
  line([[x - r, y - h * 0.33], [x + r, y - h * 0.33]], 1.6); line([[x - r, y - h * 0.66], [x + r, y - h * 0.66]], 1.6);
  ellipse(x, y - h, r, r * 0.25, '#3a3633', 2);
  g.save(); g.globalAlpha = 0.35; ellipse(x + r * 0.4, y + 2, r * 1.4, r * 0.25, '#20150c', 0); g.restore();
}
function tyreHeap(x, y, n) {
  for (let i = 0; i < n; i++) { const r = rr(30, 40), xx = x + rr(-60, 60), yy = y - rr(0, 50) * (1 - Math.abs(xx - x) / 80); ellipse(xx, yy, r * 1.25, r * 0.55, '#232120', 2.2); ellipse(xx, yy - 2, r * 0.6, r * 0.24, '#3e3a37', 1.4); }
}

// ---------- post: grade, grain, vignette ----------
function post() {
  // warm late-morning grade
  g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,200,140,.18)'; g.fillRect(0, 0, W, H); g.restore();
  // haze toward the horizon
  const hz = g.createLinearGradient(0, HORIZON - 160, 0, HORIZON + 90);
  hz.addColorStop(0, 'rgba(220,226,222,0)'); hz.addColorStop(0.6, 'rgba(220,226,222,.10)'); hz.addColorStop(1, 'rgba(220,226,222,0)');
  g.fillStyle = hz; g.fillRect(0, HORIZON - 160, W, 250);
  // vignette
  const vg = g.createRadialGradient(W / 2, H * 0.48, H * 0.45, W / 2, H * 0.5, H * 1.05);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(15,8,0,.42)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  // paper grain at output resolution
  g.setTransform(1, 0, 0, 1, 0, 0);
  const id = g.getImageData(0, 0, OUT_W, OUT_H), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
}

