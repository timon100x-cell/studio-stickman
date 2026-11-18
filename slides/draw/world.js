// World kit for the Scrapyard (clean 2D look). Needs kit.js (+ cast.js for people).
// Every page builds its picture from LAYERS { bg, mid, fg } so a layer can be rendered alone
// (?layer=bg|mid|fg gives that layer on a transparent canvas, no grade) for later depth/motion work.

function compose(L, grade) {
  const only = Q.get('layer');
  if (only) {
    document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, OUT_W, OUT_H); g.restore();
    if (L[only]) L[only]();
  } else {
    for (const k of ['bg', 'mid', 'fg']) if (L[k]) L[k]();
    (grade || post)();
  }
  window.done = true;
}
// light: ?light=day|dusk|night|rain (default day)
const LIGHT = Q.get('light') || 'day';

function skyLight() {
  if (LIGHT === 'day') return sky();
  const st = { dusk: [['#3b3f6e', 0], ['#b8667a', 0.5], ['#f2b46a', 0.85], ['#f7d79a', 1]], night: [['#0d1424', 0], ['#22304a', 0.7], ['#3a4660', 1]], rain: [['#6f7880', 0], ['#8d969c', 0.6], ['#aab1b3', 1]] }[LIGHT];
  const gr = g.createLinearGradient(0, 0, 0, HORIZON + 80); for (const [c, o] of st) gr.addColorStop(o, c);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (LIGHT === 'night') { for (let i = 0; i < 160; i++) circle(rr(0, W), rr(0, HORIZON - 80), rr(0.6, 1.8), `rgba(235,240,255,${rr(0.3, 0.9)})`, 0); }
  if (LIGHT === 'dusk') { const sg = g.createRadialGradient(1500, HORIZON - 30, 10, 1500, HORIZON - 30, 600); sg.addColorStop(0, 'rgba(255,220,150,.9)'); sg.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = sg; g.fillRect(0, 0, W, H); circle(1500, HORIZON - 40, 44, '#fff1c8', 0); }
  const n = LIGHT === 'rain' ? 9 : 5;
  for (let i = 0; i < n; i++) { g.save(); g.globalAlpha = LIGHT === 'night' ? 0.35 : 0.9; if (LIGHT !== 'day') g.filter = LIGHT === 'rain' ? 'grayscale(1) brightness(.78)' : LIGHT === 'dusk' ? 'sepia(.6) saturate(1.6) hue-rotate(-20deg) brightness(.95)' : 'brightness(.5)'; cloud(rr(80, 1850), rr(40, 260), rr(0.6, 1.3) * (LIGHT === 'rain' ? 1.5 : 1)); g.restore(); }
}
function gradeLight() {
  if (LIGHT === 'day') return post();
  g.save();
  if (LIGHT === 'dusk') {
    g.globalCompositeOperation = 'multiply'; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgb(225,190,200)'); gr.addColorStop(1, 'rgb(205,150,125)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'screen'; const sg = g.createRadialGradient(1500, HORIZON, 50, 1500, HORIZON, 1300); sg.addColorStop(0, 'rgba(255,170,80,.28)'); sg.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = sg; g.fillRect(0, 0, W, H);
  } else if (LIGHT === 'night') {
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#5e6e96'; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgb(90,100,130)'); gr.addColorStop(1, 'rgb(160,170,195)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'screen'; const mg = g.createRadialGradient(1560, 150, 40, 1560, 150, 900); mg.addColorStop(0, 'rgba(170,190,230,.2)'); mg.addColorStop(1, 'rgba(170,190,230,0)'); g.fillStyle = mg; g.fillRect(0, 0, W, H);
  } else if (LIGHT === 'rain') {
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(170,180,188)'; g.fillRect(0, 0, W, H);
    const wet = g.createLinearGradient(0, HORIZON + 60, 0, H); wet.addColorStop(0, 'rgb(200,200,205)'); wet.addColorStop(1, 'rgb(150,152,160)'); g.fillStyle = wet; g.fillRect(0, HORIZON + 60, W, H);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(190,198,204,.16)'; g.fillRect(0, 0, W, H);
  }
  g.restore();
  for (const f of LIGHTS) f(); // lamps etc. drawn by the page, after the grade
  if (LIGHT === 'night') { circle(1600, 140, 46, '#e9e4cf', 2.2, '#6a6858'); glow(1600, 140, 220, 0.3, '220,225,240');
    for (let i = 0; i < 90; i++) circle(rr(0, W), rr(0, HORIZON - 160), rr(0.6, 1.5), `rgba(235,240,255,${rr(0.3, 0.8)})`, 0); }
  if (LIGHT === 'rain') rainStreaks();
  const vg = g.createRadialGradient(W / 2, H * 0.5, H * 0.42, W / 2, H * 0.5, H * 1.05);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, LIGHT === 'night' ? 'rgba(0,0,8,.55)' : 'rgba(15,8,0,.42)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  grain(LIGHT === 'night' ? 14 : 16);
}
const LIGHTS = [];
function glow(x, y, r, a, c = '255,200,120') { g.save(); g.globalCompositeOperation = 'screen'; const gr = g.createRadialGradient(x, y, 4, x, y, r); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); }
function rainStreaks() {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 1400; i++) { const x = rr(-100, W), y = rr(-50, H), L = rr(18, 46), a = 0.25; g.globalAlpha = rr(0.18, 0.45); line([[x, y], [x + L * Math.sin(a), y + L]], rr(0.8, 1.8), '#e4ecf2'); }
  g.globalAlpha = 0.5; for (let i = 0; i < 160; i++) { const x = rr(0, W), y = rr(HORIZON + 80, H); ellipse(x, y, rr(4, 10), rr(1.2, 2.6), null, 1.1); }
  g.restore();
}
function grain(k) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const id = g.getImageData(0, 0, OUT_W, OUT_H), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * k; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
}
// plain neutral background for build cutouts (BUILD CUTOUT RULE)
function cutoutBg() {
  const gr = g.createRadialGradient(W / 2, H * 0.45, 100, W / 2, H * 0.5, W * 0.7);
  gr.addColorStop(0, '#f1eee8'); gr.addColorStop(1, '#d9d5cc'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function cutoutPost() { grain(8); }
function softShadow(x, y, rx, ry, a = 0.3) { g.save(); g.globalAlpha = a; ellipse(x, y, rx, ry, '#2a2118', 0); g.restore(); }
function welds(pts, n = 1) { // weld bead dots along a polyline
  g.save(); for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < L; t += 5) { const x = a[0] + (b[0] - a[0]) * t / L, y = a[1] + (b[1] - a[1]) * t / L; circle(x, y, 2.2 * n, '#8b8f92', 0.8 * n, '#3a3a3a'); } } g.restore();
}
function plate(pts, col, rust = 10) { // a steel plate with rust, shade and rivets at the corners
  poly(pts, col, 2.4);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  within(() => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts) g.lineTo(...p); g.closePath(); }, () => {
    shadeGrad(x0, y0, x1, y1, [[0, 'rgba(255,245,225,.18)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.25)']]);
    if (rust) rustPatches(x0, y0, x1, y1, rust);
    speckle(x0, y0, x1, y1, (x1 - x0) * (y1 - y0) / 300, ['#2b2622', '#9a968e'], 0.4, 1.4, 0.35);
  });
  for (const p of pts) { const c = [xs.reduce((a, b) => a + b) / xs.length, ys.reduce((a, b) => a + b) / ys.length]; const q = [p[0] + (c[0] - p[0]) * 0.12 / Math.max(1, Math.hypot(c[0] - p[0], c[1] - p[1]) / 60), p[1] + (c[1] - p[1]) * 0.12 / Math.max(1, Math.hypot(c[0] - p[0], c[1] - p[1]) / 60)]; circle(q[0], q[1], 3, '#6b6f72', 1.2); }
}
const PLATE_COLS = ['#6f7478', '#7d6a58', '#5e6468', '#8a5a3c', '#73787b', '#6a4a36', '#808487', '#9a6a42'];

// ---------- the pickup (zombie mobile) ----------
// dark grey heavy-duty four-door pickup, side view, front to the right; x,y = rear end on the ground; L = length. o.armour = full zombie mobile; o.parts = {cage, plough, lamps, extras} for build stages.
function pickup(x, y, L, o = {}) {
  g.save(); g.translate(x, y); if (o.flip) { g.translate(L, 0); g.scale(-1, 1); }
  const A = !!o.armour || !!o.parts, PT = o.parts || { cage: 1, plough: 1, lamps: 1, extras: 1 }, col = o.col || '#50565b', r = L * 0.092, wx = [L * 0.185, L * 0.815];
  const u = L / 600; // line weight unit
  softShadow(L * 0.5 + (A ? L * 0.06 : 0), 2, L * (A ? 0.64 : 0.56), L * 0.022, 0.4);
  const bodyB = -r * 0.95, bedT = -L * 0.262, roof = -L * 0.405;
  // spare tyres standing in the bed (behind the bed wall)
  if (A && PT.extras) for (const tx of [L * 0.13, L * 0.27]) { circle(tx, bedT - r * 0.35, r * 0.95, '#232120', 2.2 * u); circle(tx, bedT - r * 0.35, r * 0.5, '#5a5856', 1.6 * u); }
  // body
  const body = [[L * 0.005, bodyB], [0, -L * 0.13], [L * 0.004, bedT], [L * 0.405, bedT], [L * 0.415, -L * 0.272], [L * 0.44, roof], [L * 0.655, roof], [L * 0.755, -L * 0.278], [L * 0.975, -L * 0.262], [L, -L * 0.215], [L * 1.004, -L * 0.1], [L * 0.995, bodyB]];
  poly(body, col, 2.8 * u);
  within(() => { g.beginPath(); g.moveTo(...body[0]); for (const p of body) g.lineTo(...p); g.closePath(); }, () => {
    shadeGrad(0, roof, 0, 0, [[0, 'rgba(255,250,235,.22)'], [0.45, 'rgba(255,255,255,0)'], [0.75, 'rgba(0,0,0,.12)'], [1, 'rgba(0,0,0,.4)']]);
    speckle(0, -L * 0.16, L, 0, 500, ['#9b8a70', '#b2a08a', '#7a6650'], 0.6, 2.4, 0.5); // dust low on the body
    speckle(0, roof, L, 0, 300, ['#2b2622', '#8e9296'], 0.4, 1.4, 0.35);
    if (A) rustPatches(0, -L * 0.2, L, 0, 30);
    g.save(); g.globalAlpha = 0.25; for (let i = 0; i < 9; i++) ellipse(rr(0, L), rr(-L * 0.08, 0), rr(20, 60) * u, rr(6, 12) * u, '#b8a68a', 0); g.restore();
  });
  // bed rail + tailgate seam + tail light + fuel cap
  line([[L * 0.004, bedT + 6 * u], [L * 0.405, bedT + 6 * u]], 1.4 * u, 'rgba(0,0,0,.45)');
  line([[L * 0.02, bedT + 4 * u], [L * 0.02, bodyB]], 1.6 * u, 'rgba(0,0,0,.55)');
  box(-2 * u, bedT + 10 * u, L * 0.018, L * 0.07, '#9c2b23', 1.8 * u, 2);
  circle(L * 0.33, -L * 0.19, 9 * u, null, 1.6 * u);
  // body crease
  line([[L * 0.01, -L * 0.2], [L * 0.99, -L * 0.2]], 1.2 * u, 'rgba(255,255,255,.3)');
  line([[L * 0.01, -L * 0.205], [L * 0.99, -L * 0.205]], 1.2 * u, 'rgba(0,0,0,.3)');
  // windows
  const wins = [[[L * 0.428, -L * 0.278], [L * 0.448, -L * 0.385], [L * 0.54, -L * 0.385], [L * 0.54, -L * 0.278]], [[L * 0.556, -L * 0.278], [L * 0.556, -L * 0.385], [L * 0.648, -L * 0.385], [L * 0.735, -L * 0.278]]];
  for (const wp of wins) {
    poly(wp, '#3f4f5a', 2 * u);
    within(() => { g.beginPath(); g.moveTo(...wp[0]); for (const p of wp) g.lineTo(...p); g.closePath(); }, () => { g.save(); g.globalAlpha = 0.33; poly([[wp[0][0] + L * 0.03, wp[0][1]], [wp[1][0] + L * 0.05, wp[1][1]], [wp[1][0] + L * 0.075, wp[1][1]], [wp[0][0] + L * 0.055, wp[0][1]]], '#dce8ee', 0); g.restore(); });
  }
  // doors, handles, mirror, step bar
  for (const dx of [L * 0.42, L * 0.548, L * 0.74]) line([[dx, -L * 0.272], [dx + (dx > L * 0.7 ? L * 0.01 : 0), bodyB - 2 * u]], 1.6 * u, 'rgba(0,0,0,.6)');
  box(L * 0.505, -L * 0.24, L * 0.03, 5 * u, '#2a2c2e', 1.2 * u, 1); box(L * 0.69, -L * 0.24, L * 0.03, 5 * u, '#2a2c2e', 1.2 * u, 1);
  box(L * 0.722, -L * 0.33, L * 0.028, L * 0.04, '#2a2c2e', 1.8 * u, 3);
  box(L * 0.4, bodyB - 3 * u, L * 0.36, 9 * u, '#2a2a2a', 1.6 * u, 3);
  // dent in the driver door (only on the driver side, i.e. when the truck faces right)
  if (!o.flip) { g.save(); ellipse(L * 0.64, -L * 0.165, L * 0.04, L * 0.022, 'rgba(0,0,0,.28)', 0, -0.25); line([[L * 0.61, -L * 0.18], [L * 0.665, -L * 0.15]], 1.4 * u, 'rgba(255,255,255,.55)'); line([[L * 0.62, -L * 0.15], [L * 0.655, -L * 0.18]], 1 * u, 'rgba(0,0,0,.4)'); g.restore(); }
  // front: headlight, grille edge, bumper
  box(L * 0.965, -L * 0.248, L * 0.03, L * 0.03, '#efe6c0', 1.8 * u, 3);
  box(L * 0.955, -L * 0.15, L * 0.06, L * 0.045, '#2c2c2c', 2 * u, 3);
  box(-L * 0.012, -L * 0.13, L * 0.04, L * 0.035, '#2c2c2c', 2 * u, 2);
  // wheel arches + big off-road tyres
  for (const w of wx) {
    g.save(); g.beginPath(); g.arc(w, -r, r * 1.2, Math.PI, 0); g.lineTo(w + r * 1.2, bodyB + 2); g.lineTo(w - r * 1.2, bodyB + 2); g.closePath(); g.fillStyle = '#1b1a19'; g.fill(); g.lineWidth = 2.6 * u; g.strokeStyle = INK; g.stroke(); g.restore();
    circle(w, -r, r, '#242221', 2.6 * u);
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2; g.save(); g.translate(w + Math.cos(a) * r * 0.93, -r + Math.sin(a) * r * 0.93); g.rotate(a); box(-3 * u, -5 * u, 7 * u, 10 * u, '#1a1918', 0.8 * u, 1); g.restore(); }
    circle(w, -r, r * 0.56, '#8a8e91', 2 * u); circle(w, -r, r * 0.42, '#6f7376', 1.2 * u); circle(w, -r, r * 0.14, '#3a3a3a', 1.4 * u);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; circle(w + Math.cos(a) * r * 0.28, -r + Math.sin(a) * r * 0.28, 2.2 * u, '#2a2a2a', 0); }
    g.save(); g.globalAlpha = 0.35; g.beginPath(); g.arc(w, -r, r * 0.5, Math.PI * 1.1, Math.PI * 1.6); g.lineWidth = 3 * u; g.strokeStyle = '#fff'; g.stroke(); g.restore();
    speckle(w - r, -2 * r, w + r, 0, 60, ['#7a6650', '#9b8a70'], 0.8, 2.6, 0.5); // mud
  }
  if (A && PT.cage) {
    // slatted plates over the side windows + windshield
    for (const wp of wins) {
      const p = wp.map(([a, b], i) => [a + (i === 0 || i === 1 ? -5 : 5) * u, b + (i === 1 || i === 2 ? -5 : 5) * u]);
      plate(p, '#5d6266', 6);
      const y0 = Math.min(...p.map(q => q[1])), y1 = Math.max(...p.map(q => q[1])), x0 = Math.min(...p.map(q => q[0])), x1 = Math.max(...p.map(q => q[0]));
      for (let k = 0; k < 3; k++) { const yy = y0 + (y1 - y0) * (0.25 + k * 0.22); box(x0 + 10 * u, yy, (x1 - x0) * (yy < y0 + (y1 - y0) * 0.5 ? 0.62 : 0.72), 5 * u, '#14181b', 1 * u, 2); }
      welds([p[0], p[1], p[2], p[3], p[0]], u * 0.8);
    }
    const ws = [[L * 0.655, roof - 2 * u], [L * 0.672, roof - 2 * u], [L * 0.77, -L * 0.282], [L * 0.75, -L * 0.282]];
    plate(ws, '#5d6266', 4);
  }
  if (A && PT.lamps) {
    // roof rack with a row of round lamps
    line([[L * 0.46, roof], [L * 0.46, roof - L * 0.035]], 4 * u, '#222'); line([[L * 0.64, roof], [L * 0.64, roof - L * 0.035]], 4 * u, '#222');
    box(L * 0.44, roof - L * 0.045, L * 0.23, 9 * u, '#2a2a2a', 1.8 * u, 2);
    for (let k = 0; k < 6; k++) { const lx = L * 0.465 + k * L * 0.037; box(lx - 3 * u, roof - L * 0.07, 6 * u, L * 0.026, '#2a2a2a', 1.2 * u, 1); circle(lx, roof - L * 0.075, L * 0.016, '#3a3a3a', 2 * u); circle(lx + 2 * u, roof - L * 0.075, L * 0.009, '#efeedd', 1.2 * u); }
  }
  if (A && PT.extras) {
    // ladder on the side of the bed
    const lx0 = L * 0.345, lx1 = L * 0.385;
    line([[lx0, bodyB + 4 * u], [lx0, roof + L * 0.03]], 6 * u, '#2a2a2a'); line([[lx1, bodyB + 4 * u], [lx1, roof + L * 0.03]], 6 * u, '#2a2a2a');
    for (let yy = bodyB - 8 * u; yy > roof + L * 0.04; yy -= L * 0.035) line([[lx0, yy], [lx1, yy]], 4 * u, '#3a3a3a');
    // short steel plates over the wheel arches
    for (const w of wx) {
      const p = [[w - r * 1.3, -r * 2.3], [w + r * 1.3, -r * 2.3], [w + r * 1.36, -r * 1.25], [w - r * 1.36, -r * 1.25]];
      plate(p, pick(PLATE_COLS), 14); welds([[w - r * 1.3, -r * 2.3], [w + r * 1.3, -r * 2.3]], u * 0.8);
    }
    // patch plate on the door + bed
    plate([[L * 0.06, -L * 0.235], [L * 0.15, -L * 0.238], [L * 0.15, -L * 0.15], [L * 0.06, -L * 0.152]], '#7d6a58', 10);
  }
  if (A && PT.plough) {
    // the plough: a wide angled steel blade on the front, hung on chains
    const pl = [[L * 0.985, -L * 0.02], [L * 1.21, -L * 0.008], [L * 1.1, -L * 0.25], [L * 1.035, -L * 0.265], [L * 1.0, -L * 0.18]];
    poly([[L * 0.995, -L * 0.13], [L * 1.08, -L * 0.1], [L * 1.08, -L * 0.07], [L * 0.995, -L * 0.09]], '#3a3a3a', 2 * u); // push frame
    plate(pl, '#6b7075', 26);
    line([[L * 1.065, -L * 0.255], [L * 1.15, -L * 0.02]], 2.4 * u, 'rgba(0,0,0,.45)'); // the bend of the blade
    within(() => { g.beginPath(); g.moveTo(...pl[0]); for (const p of pl) g.lineTo(...p); g.closePath(); }, () => { g.save(); g.beginPath(); g.rect(L * 1.1, -L * 0.4, L, L); g.clip(); hatch(L * 1.06, -L * 0.3, L * 1.2, 0, 7 * u, -1, 0.25, 1.2 * u); g.restore(); });
    welds([pl[0], pl[1]], u); welds([pl[2], pl[3]], u * 0.9);
    chain([L * 0.95, -L * 0.262], [L * 1.06, -L * 0.285]); chain([L * 0.98, -L * 0.24], [L * 1.1, -L * 0.2]);
  }
  g.restore();
}

// ---------- the office, front view, at figure scale (door ~1.3 x a standing person) ----------
// x = left edge, y = ground; s = scale (s = 1: wall 1500 wide, 470 high). o.armour adds the plates.
function officeFront(x, y, s, o = {}) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const Wd = 1500, Hh = 470, A = !!o.armour;
  softShadow(Wd / 2 + 40, 6, Wd * 0.56, 24, 0.33);
  // wall: corrugated grey siding
  box(0, -Hh, Wd, Hh, '#aaa79e', 3, 1);
  within(() => rrect(0, -Hh, Wd, Hh, 1), () => {
    for (let i = 8; i < Wd; i += 14) { line([[i, -Hh], [i, 0]], 2, 'rgba(60,55,50,.28)'); line([[i + 5, -Hh], [i + 5, 0]], 1.6, 'rgba(255,255,255,.18)'); }
    for (const sx of [300, 600, 900, 1200]) line([[sx, -Hh], [sx, 0]], 2.4, 'rgba(40,35,30,.45)');
    shadeGrad(0, 0, Wd, 0, [[0, 'rgba(255,240,210,.16)'], [1, 'rgba(0,0,0,.16)']]);
    speckle(0, -Hh, Wd, 0, 1600, ['#6d6258', '#8b7f72', '#5a3f2a'], 0.6, 3, 0.35);
    for (let i = 0; i < 40; i++) { const sx = rr(0, Wd), sy = rr(-Hh + 20, -200), L = rr(40, 140); const gr = g.createLinearGradient(0, sy, 0, sy + L); gr.addColorStop(0, 'rgba(110,70,35,.3)'); gr.addColorStop(1, 'rgba(110,70,35,0)'); g.fillStyle = gr; g.fillRect(sx, sy, rr(3, 8), L); }
    shadeGrad(0, -90, 0, 0, [[0, 'rgba(70,45,25,0)'], [1, 'rgba(70,45,25,.5)']]);
  });
  // flat roof edge + sign
  box(-20, -Hh - 34, Wd + 40, 36, '#7f7b74', 3, 2);
  within(() => rrect(-20, -Hh - 34, Wd + 40, 36, 2), () => { shadeGrad(0, -Hh - 34, 0, -Hh, [[0, 'rgba(255,255,255,.2)'], [1, 'rgba(0,0,0,.25)']]); rustPatches(-20, -Hh - 34, Wd + 20, -Hh, 30); });
  box(560, -Hh - 110, 520, 76, '#e6dfcc', 3, 3); line([[600, -Hh - 34], [600, -Hh - 6]], 5, '#555'); line([[1040, -Hh - 34], [1040, -Hh - 6]], 5, '#555');
  within(() => rrect(560, -Hh - 110, 520, 76, 3), () => { speckle(560, -Hh - 110, 1080, -Hh - 34, 400, ['#a08a6a', '#7a3a1c'], 0.6, 3, 0.4); });
  g.fillStyle = '#8a2a22'; g.font = '900 40px "Inter Display", Inter, sans-serif'; g.textAlign = 'center'; g.fillText('HOLLIS SCRAP & METAL', 820, -Hh - 56); g.textAlign = 'left';
  // gutter + downpipe at the right corner (the rain collector hangs on this later)
  box(-10, -Hh - 4, Wd + 30, 14, '#8d9196', 2, 4);
  box(Wd + 4, -Hh + 6, 18, Hh - 30, '#8d9196', 2, 4); box(Wd - 2, -30, 34, 16, '#8d9196', 2, 4);
  // windows with dusty blinds (left two) and the door
  const WIN = [[110, -340, 230, 170], [420, -340, 230, 170], [1150, -340, 230, 170]];
  for (const [wx, wy, ww, wh] of WIN) {
    box(wx - 12, wy - 12, ww + 24, wh + 24, '#7d786c', 2.6, 2);
    box(wx, wy, ww, wh, '#3c4a55', 2.4, 1);
    within(() => rrect(wx, wy, ww, wh, 1), () => {
      for (let k = 0; k < wh * 0.62; k += 12) poly([[wx, wy + k], [wx + ww, wy + k + (k === 72 ? 8 : 0)], [wx + ww, wy + k + 8], [wx, wy + k + 8]], '#d8d3c3', 1.2);
      shadeGrad(wx, wy, wx + ww, wy + wh, [[0, 'rgba(255,255,255,.28)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(120,100,70,.2)']]);
      speckle(wx, wy, wx + ww, wy + wh, 200, ['#a49a86', '#d6cfbf'], 0.6, 2, 0.4);
    });
    line([[wx + ww / 2, wy], [wx + ww / 2, wy + wh]], 3, '#5d594f');
    line([[wx - 18, wy + wh + 14], [wx + ww + 18, wy + wh + 14]], 7, '#6b665a');
  }
  // steel door + step + lamp
  box(780, -390, 200, 390, '#6d6a62', 3, 1);
  box(795, -378, 170, 378, '#71767a', 2.6, 1);
  within(() => rrect(795, -378, 170, 378, 1), () => { shadeGrad(795, 0, 965, 0, [[0, 'rgba(255,255,255,.14)'], [1, 'rgba(0,0,0,.25)']]); speckle(795, -378, 965, 0, 300, ['#5a5e60', '#8a5a30'], 0.6, 3, 0.4); });
  box(840, -330, 80, 70, '#3c474e', 2.4, 1); box(930, -190, 14, 40, '#c9b46a', 2, 2);
  box(760, -8, 240, 18, '#9a968c', 2.4, 2);
  box(860, -440, 40, 22, '#3a3a3a', 2, 3); poly([[852, -418], [908, -418], [896, -404], [864, -404]], '#e8dcb0', 2);
  // meter box, AC unit, hose, pallet
  box(1050, -260, 60, 80, '#8d9196', 2.4, 3); circle(1080, -230, 14, '#e8e4d6', 1.8);
  box(1400, -150, 90, 76, '#8c8a83', 2.4, 3); for (let k = 0; k < 6; k++) line([[1408, -140 + k * 11], [1482, -140 + k * 11]], 1.6, '#555');
  g.save(); g.translate(30, 0); for (let k = 0; k < 3; k++) box(0, -32 - k * 34, 150, 12, '#a3825a', 2, 1); for (const px of [6, 69, 132]) box(px, -132, 12, 132, '#8a6a48', 2, 1); g.restore();
  if (A) {
    // a steel plate with a narrow look slot over every window
    for (const [wx, wy, ww, wh] of WIN) {
      const p = [[wx - 26 + rr(-6, 6), wy - 24 + rr(-6, 6)], [wx + ww + 26 + rr(-6, 6), wy - 22 + rr(-6, 6)], [wx + ww + 24 + rr(-6, 6), wy + wh + 26], [wx - 24, wy + wh + 24]];
      plate(p, pick(PLATE_COLS), 40);
      box(wx + ww * 0.2, wy + wh * 0.32, ww * 0.6, 16, '#121517', 2, 3);
      welds([p[0], p[1], p[2], p[3], p[0]], 1.2);
    }
    // barred steel door
    box(788, -384, 184, 384, '#5d6266', 3, 1);
    within(() => rrect(788, -384, 184, 384, 1), () => { rustPatches(788, -384, 972, 0, 40); shadeGrad(788, 0, 972, 0, [[0, 'rgba(255,255,255,.12)'], [1, 'rgba(0,0,0,.3)']]); });
    for (let bx = 806; bx < 972; bx += 30) { line([[bx, -384], [bx, 0]], 9, INK); line([[bx, -384], [bx, 0]], 5, '#7a7e82'); }
    for (const by of [-330, -190, -50]) { box(784, by, 192, 18, '#4a4e52', 2.4, 2); welds([[784, by + 9], [976, by + 9]], 1); }
    box(930, -200, 22, 46, '#c9b46a', 2, 3);
    // ladder to a roof hatch (left end)
    // o.ladderUp: the retractable ladder is pulled up, its foot out of reach (timon, Nov 18)
    const lx = -60, lb = o.ladderUp ? -Hh * 0.82 : 10;
    line([[lx, lb], [lx, -Hh - 90]], 9, INK); line([[lx + 54, lb], [lx + 54, -Hh - 90]], 9, INK);
    line([[lx, lb], [lx, -Hh - 90]], 5, '#8d9196'); line([[lx + 54, lb], [lx + 54, -Hh - 90]], 5, '#8d9196');
    for (let yy = lb - 30; yy > -Hh - 80; yy -= 44) { line([[lx, yy], [lx + 54, yy]], 7, INK); line([[lx, yy], [lx + 54, yy]], 3.5, '#8d9196'); }
    box(40, -Hh - 66, 120, 32, '#5d6266', 2.6, 2); // hatch on the roof
    // waist-high wall of mismatched plates with short spikes, leaning against the walls
    const parts = [[-30, 760], [1000, 1530]];
    for (const [a, b] of parts) {
      for (let px = a; px < b; px += rr(80, 130)) {
        const w2 = rr(100, 150), h2 = rr(130, 160), lean = rr(4, 14);
        plate([[px, 4], [px + lean, -h2], [px + w2 + lean, -h2 + rr(-10, 10)], [px + w2, 4]], pick(PLATE_COLS), 30);
        welds([[px + 6, -h2 * 0.5], [px + w2 - 6, -h2 * 0.5]], 0.9);
        for (let k = 0; k < 2; k++) { const sx = px + rr(20, w2 - 20), sy = -h2 + rr(20, 60); poly([[sx - 5, sy], [sx + 5, sy], [sx + rr(-10, 10), sy - rr(50, 70)]], '#4a4a4a', 2); }
      }
    }
  }
  g.restore();
}

// ---------- the handset ----------
function handset(x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  box(-6, -170, 14, 70, '#1e1e1f', 2.6, 6); // antenna
  box(-40, -110, 90, 200, '#e6b52c', 3, 18);
  within(() => rrect(-40, -110, 90, 200, 18), () => { shadeGrad(-40, 0, 50, 0, [[0, 'rgba(255,255,255,.25)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(90,50,0,.35)']]); speckle(-40, -110, 50, 90, 60, ['#7a5a20', '#3a2a18'], 0.5, 2, 0.35); });
  box(-30, -90, 70, 44, '#222', 2.4, 6); // speaker grille block
  for (let k = 0; k < 4; k++) line([[-22, -80 + k * 9], [32, -80 + k * 9]], 2.4, '#555');
  box(-26, -36, 62, 30, '#9fb38c', 2.2, 4); line([[-18, -24], [20, -24]], 2, '#4a5a3c'); // screen
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) box(-24 + c * 22, 4 + r * 20, 16, 13, '#222', 1.6, 3);
  box(-52, -60, 14, 70, '#1e1e1f', 2.4, 5); // the big push-to-talk button on the side
  box(18, -126, 20, 18, '#1e1e1f', 2, 4); circle(28, -132, 5, '#c33', 1.4); // knob + red light
  g.restore();
}
// ---------- the welder: old red engine-driven welder on two wheels ----------
function welder(x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(0, 4, 240, 18);
  line([[-200, -120], [-260, -170]], 8, INK); line([[-200, -120], [-260, -170]], 4, '#555'); // tow handle
  box(-200, -260, 380, 190, '#b33a2c', 3, 8);
  within(() => rrect(-200, -260, 380, 190, 8), () => { shadeGrad(0, -260, 0, -70, [[0, 'rgba(255,230,200,.3)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(60,10,0,.35)']]); rustPatches(-200, -260, 180, -70, 50); speckle(-200, -260, 180, -70, 300, ['#3a2a20'], 0.5, 1.6, 0.4); });
  box(-180, -230, 120, 90, '#2a2a2a', 2.4, 4); for (let k = 0; k < 7; k++) line([[-172, -220 + k * 12], [-68, -220 + k * 12]], 2, '#666'); // engine vents
  box(-30, -230, 90, 60, '#d9d4c4', 2.2, 3); circle(15, -200, 20, '#f2efe4', 2); line([[15, -200], [28, -212]], 2.4, '#a22'); // dial
  for (const kx of [90, 130]) { circle(kx, -210, 12, '#222', 2); circle(kx, -160, 10, '#c9b46a', 1.8); }
  box(-120, -100, 60, 14, '#222', 2, 3); // pull-cord grip
  line([[-90, -100], [-90, -86], [-120, -86]], 2.4, '#222');
  // cables coiled on top + the welding mask
  for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(-40 + k * 4, -276 - k * 7, 120, 20, 0, 0, 7); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#2c2c2c'; g.stroke(); }
  poly([[90, -330], [170, -318], [176, -262], [96, -262]], '#1f1f20', 2.6); box(110, -312, 50, 18, '#3e5a2a', 2, 2);
  // axle, wheels, stand
  line([[-120, -70], [-120, -40]], 8); line([[140, -70], [160, 0]], 8);
  circle(-120, -45, 45, '#242221', 2.6); circle(-120, -45, 22, '#8a8e91', 2); circle(-120, -45, 6, '#333', 1.2);
  g.restore();
}

// ---------- builds ----------
// rain collector: gutter -> downpipe -> cut oil drum (sand + charcoal filter) -> 1000 L tank on a pallet with a tap
function rainCollector(x, y, s, o = {}) {
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(40, 6, 330, 20);
  // 1000 L tank (white plastic in a steel cage) on a pallet
  box(-200, -36, 360, 36, '#a3825a', 2.6, 2); for (const px of [-190, -30, 130]) box(px, -36, 22, 36, '#8a6a48', 2, 1);
  box(-190, -380, 340, 344, '#e9e6da', 3, 14);
  within(() => rrect(-190, -380, 340, 344, 14), () => { shadeGrad(-190, 0, 150, 0, [[0, 'rgba(255,255,255,.3)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(60,60,40,.25)']]);
    if (o.level != null) { g.fillStyle = 'rgba(70,110,140,.35)'; g.fillRect(-190, -36 - 344 * o.level, 340, 344 * o.level); line([[-190, -36 - 344 * o.level], [150, -36 - 344 * o.level]], 2, 'rgba(40,70,90,.6)'); }
    speckle(-190, -380, 150, -36, 300, ['#b5ab92', '#8a8070'], 0.6, 2.4, 0.4); });
  for (let k = -190; k <= 150; k += 68) { line([[k, -384], [k, -36]], 9, INK); line([[k, -384], [k, -36]], 5, '#8d9196'); }
  for (let k = -380; k <= -36; k += 86) { line([[-194, k], [154, k]], 9, INK); line([[-194, k], [154, k]], 5, '#8d9196'); }
  box(-60, -404, 80, 26, '#444', 2.4, 4); // filler cap
  for (let k = 1; k < 10; k++) { line([[-170, -36 - k * 34], [-150, -36 - k * 34]], 2, '#555'); } g.fillStyle = '#555'; g.font = '700 16px Inter'; g.fillText('1000 L', -170, -350);
  // tap
  box(130, -70, 50, 22, '#3a3a3a', 2.2, 3); box(172, -86, 16, 48, '#c9b46a', 2, 3); box(178, -40, 10, 20, '#3a3a3a', 1.6, 2);
  // filter drum on top: cut oil drum, sand and charcoal layers visible through a cut window
  const dx = -150, dw = 170, dt = -560;
  box(dx, dt, dw, 170, '#3b5566', 3, 4);
  within(() => rrect(dx, dt, dw, 170, 4), () => { shadeGrad(dx, 0, dx + dw, 0, [[0, 'rgba(0,0,0,.25)'], [0.35, 'rgba(255,240,210,.25)'], [1, 'rgba(0,0,0,.4)']]); rustPatches(dx, dt, dx + dw, dt + 170, 20); });
  line([[dx, dt + 56], [dx + dw, dt + 56]], 2); line([[dx, dt + 112], [dx + dw, dt + 112]], 2);
  box(dx + 30, dt + 34, 110, 120, '#c9b48a', 2.4, 3); // cut window: layers
  within(() => rrect(dx + 30, dt + 34, 110, 120, 3), () => { g.fillStyle = '#d8c79c'; g.fillRect(dx + 30, dt + 34, 110, 40); g.fillStyle = '#2a2826'; g.fillRect(dx + 30, dt + 74, 110, 40); g.fillStyle = '#9a8f80'; g.fillRect(dx + 30, dt + 114, 110, 40);
    speckle(dx + 30, dt + 34, dx + 140, dt + 74, 120, ['#a8946a', '#efe0b8'], 0.6, 2, 0.7); speckle(dx + 30, dt + 74, dx + 140, dt + 114, 120, ['#555', '#111'], 1, 3, 0.8); speckle(dx + 30, dt + 114, dx + 140, dt + 154, 60, ['#6b6560', '#c0b8aa'], 2, 5, 0.8); });
  ellipse(dx + dw / 2, dt, dw / 2, 14, '#2a3a44', 2.6);
  line([[dx + dw / 2, dt + 170], [dx + dw / 2, -380]], 14, INK); line([[dx + dw / 2, dt + 170], [dx + dw / 2, -380]], 9, '#8d9196');
  // downpipe from the gutter
  if (!o.noPipe) { line([[dx + dw / 2 + 40, dt - 300], [dx + dw / 2 + 40, dt - 40], [dx + dw / 2, dt - 10]], 18, INK); line([[dx + dw / 2 + 40, dt - 300], [dx + dw / 2 + 40, dt - 40], [dx + dw / 2, dt - 10]], 12, '#8d9196'); }
  g.restore();
}
// rebar spike board (trap)
function spikeBoard(x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  softShadow(0, 4, 260, 14);
  poly([[-240, 0], [240, 0], [220, -30], [-220, -30]], '#a3825a', 2.6);
  within(() => { g.beginPath(); g.moveTo(-240, 0); g.lineTo(240, 0); g.lineTo(220, -30); g.lineTo(-220, -30); g.closePath(); }, () => { for (let k = -30; k < 0; k += 8) line([[-240, k], [240, k]], 1, 'rgba(60,40,20,.4)'); speckle(-240, -30, 240, 0, 200, ['#6b4a2c', '#3a2a18'], 0.5, 2, 0.4); });
  for (let r = 0; r < 2; r++) for (let k = -200; k <= 200; k += 40) { const sx = k + r * 20, sy = -24 + r * 10, ang = rr(-0.25, 0.25); line([[sx, sy], [sx + Math.sin(ang) * 90, sy - 90]], 7, INK); line([[sx, sy], [sx + Math.sin(ang) * 90, sy - 90]], 4, '#7a4a2a'); }
  g.restore();
}
// the pit under a false metal floor, shown half open
function pitTrap(x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  poly([[-280, -40], [280, -40], [320, 60], [-320, 60]], '#3a2a1e', 3); // the hole
  within(() => { g.beginPath(); g.moveTo(-280, -40); g.lineTo(280, -40); g.lineTo(320, 60); g.lineTo(-320, 60); g.closePath(); }, () => { shadeGrad(0, -40, 0, 60, [[0, '#15100c'], [1, '#3a2a1e']]); for (let k = -260; k < 280; k += 40) line([[k, 60], [k + 6, 10]], 5, '#6b4a2c'); });
  plate([[-330, 56], [0, 56], [-40, -44], [-290, -44]], '#6f7478', 30); // closed half of the floor
  for (let k = -300; k < -20; k += 22) line([[k, 50], [k + 8, -38]], 1.6, 'rgba(0,0,0,.35)'); // tread plate
  plate([[0, -40], [270, -40], [300, -150], [30, -170]], '#73787b', 24); // tipped-open half
  line([[0, -40], [270, -40]], 4);
  softShadow(0, 64, 330, 12, 0.25);
  g.restore();
}
// trip wire on a car alarm: a wire across the ground to an old car with flashing lights
function tripWire(x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  sedan(40, 0, 420, '#6b6a64', { rust: 70, dent: 1 });
  for (const [lx, ly] of [[60, -100], [440, -100]]) { circle(lx, ly, 14, '#ff9a2a', 2.4); glow(lx, ly, 70, 0.6, '255,170,60'); }
  box(-330, -60, 14, 62, '#7a4a2a', 2.2, 1); g.beginPath(); g.moveTo(-323, -44); g.lineTo(46, -40); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = '#e8e4d4'; g.stroke(); box(30, -50, 26, 20, '#2a2a2a', 1.8, 3); // wire to the alarm box
  g.restore();
}
// a wall of junk cars stacked two high, staggered like bricks: nL cars on the ground, nL-1 on top
const CAR_COLS = ['#7a3a2c', '#5e6a72', '#8e8a7c', '#6b5a3a', '#3f4a52', '#94664a', '#4a5a3a', '#a9a290'];
function carStack(x, y, nL, L, top = true) {
  for (let k = 0; k < nL; k++) sedan(x + k * L * 1.02, y, L, pick(CAR_COLS), { rust: 90, broken: R() < 0.4, dent: R() < 0.5, flip: R() < 0.5 ? 1 : 0 });
  if (top) for (let k = 0; k < nL - 1; k++) sedan(x + k * L * 1.02 + L * 0.51, y - L * 0.352, L, pick(CAR_COLS), { rust: 90, broken: R() < 0.5, dent: R() < 0.5, flip: R() < 0.5 ? 1 : 0, rot: rr(-0.025, 0.025), hanging: 1 });
}
// rear end of a car (for pen side walls seen end-on); x = centre, y = ground, w = width
function carEnd(x, y, w, col) {
  const h = w * 0.62;
  for (const dx of [-0.36, 0.36]) box(x + dx * w - w * 0.1, y - w * 0.16, w * 0.2, w * 0.16, '#1d1c1b', 2, 4);
  poly([[x - w / 2, y - w * 0.1], [x - w / 2, y - h * 0.62], [x - w * 0.36, y - h], [x + w * 0.36, y - h], [x + w / 2, y - h * 0.62], [x + w / 2, y - w * 0.1]], col, 2.4);
  within(() => { const P = [[x - w / 2, y - w * 0.1], [x - w / 2, y - h * 0.62], [x - w * 0.36, y - h], [x + w * 0.36, y - h], [x + w / 2, y - h * 0.62], [x + w / 2, y - w * 0.1]]; g.beginPath(); g.moveTo(...P[0]); for (const q of P) g.lineTo(...q); g.closePath(); }, () => { shadeGrad(0, y - h, 0, y, [[0, 'rgba(255,245,225,.2)'], [1, 'rgba(0,0,0,.35)']]); rustPatches(x - w / 2, y - h, x + w / 2, y, 30); });
  poly([[x - w * 0.4, y - h * 0.64], [x - w * 0.3, y - h * 0.94], [x + w * 0.3, y - h * 0.94], [x + w * 0.4, y - h * 0.64]], '#2b3036', 1.8);
  for (const dx of [-0.42, 0.32]) box(x + dx * w, y - h * 0.5, w * 0.1, h * 0.1, '#9c2b23', 1.6, 1);
  box(x - w * 0.12, y - h * 0.45, w * 0.24, h * 0.1, '#e8e2c8', 1.4, 1);
  box(x - w / 2 - 2, y - h * 0.3, w + 4, h * 0.1, '#5c5c58', 1.8, 2);
}
function crushedBus(x, y, L) {
  // a wrecked yellow school bus, side view, full height (timon Nov 18: a bus is ~2 cars high), roof dented, windows smashed
  const h = L * 0.26, wr = L * 0.05, b = y - wr * 0.9; // body bottom sits on the wheels
  softShadow(x + L / 2, y + 2, L * 0.54, 14, 0.35);
  const P = [[x, b], [x + 4, b - h], [x + L * 0.35, b - h * 1.0], [x + L * 0.5, b - h * 0.9], [x + L * 0.62, b - h * 0.98], [x + L * 0.86, b - h * 0.98], [x + L * 0.9, b - h * 0.62], [x + L, b - h * 0.55], [x + L, b]];
  const path = () => { g.beginPath(); g.moveTo(...P[0]); for (const q of P) g.lineTo(...q); g.closePath(); };
  poly(P, '#e2b030', 3);
  within(path, () => {
    shadeGrad(0, b - h, 0, b, [[0, 'rgba(255,245,200,.3)'], [1, 'rgba(90,50,0,.35)']]); rustPatches(x, b - h, x + L, b, 90);
    g.fillStyle = INK; g.fillRect(x, b - h * 0.4, L, Math.max(3, L * 0.012)); g.fillRect(x, b - h * 0.18, L, Math.max(2, L * 0.008));
    const ww = L * 0.085, gap = L * 0.025;
    for (let wx = x + L * 0.04; wx < x + L * 0.82; wx += ww + gap) { const sag = wx > x + L * 0.38 && wx < x + L * 0.6 ? h * 0.08 : 0; box(wx, b - h * 0.88 + sag, ww, h * 0.36 - sag, '#2b3036', 1.6, 2); }
    box(x + L * 0.88, b - h * 0.9, L * 0.06, h * 0.75, '#2b3036', 1.6, 2); // door
  });
  for (const wx of [x + L * 0.17, x + L * 0.8]) { circle(wx, y - wr, wr, '#242221', 2.4); circle(wx, y - wr, wr * 0.45, '#6b6a66', 1.6); }
  g.fillStyle = '#1b1714'; g.font = `900 ${Math.round(L * 0.05)}px Inter`; g.fillText('SCHOOL BUS', x + L * 0.3, b - h * 0.23);
}
