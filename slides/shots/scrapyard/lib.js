// Scrapyard shot library: shared places and pieces for the shot pages in this folder (story/scrapyard).
// Load after kit.js, figures.js, cast.js, world.js, motion.js. Every function draws in the 1920x1080 design grid.
// timon's notes (Nov 17): real-looking objects, straight side/end views (no turned or sheared cars), the crane cab
// is a scrap material-handler cab (seat, armrest joysticks, guard bars, floor window, view DOWN on the yard).

const DUR = +(Q.get('dur') || 5);
const lerpP = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const stepPose = (t, rate, a, b, k = 0) => (Math.floor(t * rate + k) % 2 ? a : b);
const INF = [CHASER_BIG, CHASER_NURSE, CHASER_TIE, {}, { shirt: '#4a6a3a' }, { shirt: '#8a7a6a' }, { shirt: '#6a4a3a' }, { shirt: '#3f4a52' }, { shirt: '#8e8a7c' }, { shirt: '#7a3a2c' }];
const STEFF_SLEEVE = { shirt: '#232327', check: 'rgba(125,125,130,.55)' };

// ---------- light helpers ----------
function warmFlashback() { // faded warm "ten minutes earlier" look
  g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,190,110,.55)'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(255,236,205)'; g.fillRect(0, 0, W, H); g.restore(); motionPost();
}
function coldDawn() { motionPost(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(186,200,226)'; g.fillRect(0, 0, W, H); g.restore(); }
function overcast() { motionPost(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(214,216,220)'; g.fillRect(0, 0, W, H); g.restore(); }

// ---------- chain-link mesh right in front of the camera (shots "through the fence") ----------
function meshFront(a = 0.32, cell = 46, post = [160, 1700]) {
  g.save(); g.globalAlpha = a; g.strokeStyle = '#3e4043'; g.lineWidth = 2.4;
  for (let x = -H; x < W + H; x += cell) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H, H); g.moveTo(x + H, 0); g.lineTo(x, H); g.stroke(); }
  g.restore();
  for (const px of post) { box(px - 22, -20, 44, H + 40, '#8d9196', 3, 2); within(() => rrect(px - 22, -20, 44, H + 40, 2), () => shadeGrad(px - 22, 0, px + 22, 0, [[0, 'rgba(255,255,255,.25)'], [1, 'rgba(0,0,0,.3)']])); }
}

// ---------- Mill Road seen from the side (road runs left-right, parallel to the fence) ----------
const RS = { top: 770, bot: 950 }; // road band
function roadSideFar() {
  skyLight(); hills();
  g.fillStyle = '#7f9a62'; g.fillRect(0, HORIZON + 30, W, 400);
  speckle(0, HORIZON + 30, W, RS.top, 900, ['#6b8550', '#94ab70', '#5a7244'], 0.6, 2.4, 0.5);
  for (let x = -20; x < W + 20; x += rr(18, 34)) pine(x, HORIZON + 60 + rr(-4, 4), rr(60, 110), pick(['#3d5a45', '#35503d', '#466650']));
  house(110, 750, 250, 160, '#c9b48a', '#6b4a3a', { chimney: 1 }); house(600, 745, 190, 120, '#a8b0b0', '#5a4a3a', { door: 'left' });
  house(1300, 752, 230, 150, '#d8cfb8', '#7a3a2c', { door: 'left' }); house(1700, 745, 170, 110, '#8f6a4a', '#4a3a30');
  for (const px of [470, 1080, 1620]) pole(px, 780, 330);
}
function roadSideRoad() {
  g.fillStyle = '#8fa36a'; g.fillRect(0, RS.top - 20, W, 30);
  box(-20, RS.top, W + 40, RS.bot - RS.top, '#6e6a62', 2.4, 0);
  within(() => rrect(-20, RS.top, W + 40, RS.bot - RS.top, 0), () => speckle(0, RS.top, W, RS.bot, 2500, ['#5a5750', '#85817a', '#4a4741'], 0.5, 2.2, 0.5));
  for (let x = 0; x < W; x += 140) box(x, (RS.top + RS.bot) / 2 - 4, 80, 9, '#e2d9b4', 0, 2);
  g.fillStyle = '#8fa36a'; g.fillRect(0, RS.bot, W, H - RS.bot);
  speckle(0, RS.bot, W, H, 1500, ['#5f7a44', '#a6b97e', '#4f6638'], 0.6, 3, 0.5);
}
// the yard's own fence seen from inside, close: posts + mesh + barbed wire, standing on the gravel strip
function yardFenceNear(y = 1010, h = 760) { fence(-40, W + 40, y, h); g.fillStyle = '#a28a66'; g.fillRect(0, y, W, H - y); speckle(0, y, W, H, 600, ['#7a6448', '#c8b08a'], 0.6, 3, 0.5); }

// ---------- the gate seen from inside the yard (fence across, gate gap in the middle) ----------
const GATE = { x0: 780, x1: 1180, y: 640, h: 190 };
function gateFar() { // outside: road, houses, hills
  skyLight(); hills();
  g.fillStyle = '#7f9a62'; g.fillRect(0, HORIZON + 30, W, GATE.y - HORIZON);
  for (let x = -20; x < W + 20; x += rr(18, 34)) pine(x, HORIZON + 58 + rr(-4, 4), rr(50, 90), pick(['#3d5a45', '#35503d', '#466650']));
  house(260, 600, 150, 96, '#c9b48a', '#6b4a3a', { chimney: 1 }); house(1420, 596, 140, 90, '#d8cfb8', '#7a3a2c', { door: 'left' });
  box(-20, GATE.y - 44, W + 40, 40, '#6e6a62', 2, 0); for (let x = 0; x < W; x += 90) box(x, GATE.y - 26, 46, 4, '#e2d9b4', 0, 1);
}
function gateFence(closed) {
  g.fillStyle = '#ad936c'; g.fillRect(0, GATE.y - 4, W, H);
  within(() => { g.beginPath(); g.rect(0, GATE.y - 4, W, H); }, () => { shadeGrad(0, GATE.y, 0, H, [[0, '#ad936c'], [1, '#8f7652']]); speckle(0, GATE.y, W, H, 4000, ['#7a6448', '#c8b08a', '#6b5a40', '#9a8a6a'], 0.6, 3, 0.5); });
  fence(-20, GATE.x0, GATE.y, GATE.h); fence(GATE.x1, W + 20, GATE.y, GATE.h);
  for (const px of [GATE.x0, GATE.x1]) box(px - 9, GATE.y - GATE.h - 20, 18, GATE.h + 22, '#8d9196', 2.4, 2);
  const gx = closed ? GATE.x0 : GATE.x0 - (GATE.x1 - GATE.x0) + 40; // the sliding gate panel: across the gap, or slid open to the left
  box(gx, GATE.y - GATE.h + 6, GATE.x1 - GATE.x0, GATE.h - 10, 'rgba(0,0,0,0)', 3, 2);
  g.save(); g.globalAlpha = 0.6; g.strokeStyle = '#4f5155'; g.lineWidth = 1;
  for (let x = gx; x < gx + GATE.x1 - GATE.x0 - 10; x += 8) { g.beginPath(); g.moveTo(x, GATE.y - GATE.h + 6); g.lineTo(x + 10, GATE.y - 4); g.moveTo(x + 10, GATE.y - GATE.h + 6); g.lineTo(x, GATE.y - 4); g.stroke(); } g.restore();
  line([[gx, GATE.y - GATE.h + 6], [gx + GATE.x1 - GATE.x0, GATE.y - 4]], 4, '#6d7175'); line([[gx, GATE.y - 4], [gx + GATE.x1 - GATE.x0, GATE.y - GATE.h + 6]], 4, '#6d7175');
  box(gx, GATE.y - GATE.h + 6, GATE.x1 - GATE.x0, GATE.h - 10, null, 5, 2);
  for (let i = 0; i < 4; i++) { g.save(); g.globalAlpha = 0.25; g.beginPath(); g.ellipse(980, 1200, 500 - i * 50, 520 - i * 30, 0, Math.PI * 1.1, Math.PI * 1.9); g.lineWidth = 7; g.strokeStyle = '#6b5638'; g.stroke(); g.restore(); }
}

// ---------- the crane cab, inside (scrap material handler) ----------
const CAB = { WIN: [[560, 70], [1840, 40], [1880, 900], [520, 900]], SPLIT: 700, MAG: [1480, 318] };
function cabOutside() {
  g.save(); g.translate(0, -190); sky(); hills(); g.restore();
  fence(-20, W + 20, 330, 70);
  g.fillStyle = '#9c8466'; g.fillRect(0, 330, W, H);
  within(() => { g.beginPath(); g.rect(0, 330, W, H); }, () => { shadeGrad(0, 330, 0, H, [[0, '#a89070'], [1, '#86704f']]); speckle(0, 330, W, H, 5000, ['#5d4b38', '#7a6650', '#b2a08a'], 0.6, 3, 0.5); });
  scrapPile(1500, 400, 700, 120, 900); scrapPile(500, 395, 600, 90, 600);
  for (const [x, y, L, c, f] of [[700, 520, 200, '#7a3a2c', 0], [980, 560, 210, '#5e6a72', 1], [1300, 610, 230, '#8e8a7c', 0], [820, 690, 250, '#a9a290', 1], [1150, 790, 280, '#6b5a3a', 0]]) sedan(x, y, L, c, { rust: 90, flip: f, broken: 1 });
  scrapPile(900, 980, 900, 160, 900);
}
function cabBoom() { arm([1990, 1000], [1620, -60], 92, 70); arm([1585, -40], [1480, 300], 60, 46); circle(1480, 300, 24, '#56514a', 3); }
function cabMagnet() { const M = CAB.MAG; chain([M[0], M[1]], [M[0], M[1] + 60]); chain([M[0] - 30, M[1] + 60], [M[0] - 70, M[1] + 100]); chain([M[0] + 30, M[1] + 60], [M[0] + 70, M[1] + 100]); magnet(M[0], M[1] + 100, 110); }
function cabGlass() { const P = CAB.WIN; g.save(); g.globalAlpha = 0.14; poly(P, '#cfe2ea', 0); poly([[980, 60], [1120, 56], [880, 900], [740, 900]], '#ffffff', 0); poly([[1200, 54], [1250, 52], [1010, 900], [960, 900]], '#ffffff', 0); g.restore(); }
function cabPhoto(x, y, rot = -0.06) {
  g.save(); g.translate(x, y); g.rotate(rot); box(-60, -48, 120, 96, '#f4efe2', 2.6, 2);
  const kid = (px, py, s) => { circle(px, py, 12 * s, '#fff', 1.8); circle(px - 4 * s, py - 1, 1.6, INK, 0); circle(px + 4 * s, py - 1, 1.6, INK, 0); line([[px, py + 12 * s], [px, py + 36 * s]], 2); line([[px - 10 * s, py + 22 * s], [px + 10 * s, py + 22 * s]], 2); };
  kid(-22, -22, 1); line([[-34, -26], [-30, -6]], 5, '#7a4a28'); kid(24, -8, 0.75); box(14, -26, 22, 8, '#c0392b', 1.4, 2);
  g.save(); g.globalAlpha = 0.55; box(-70, -56, 36, 14, '#e8e2c0', 1, 1); box(36, 44, 36, 14, '#e8e2c0', 1, 1); g.restore(); g.restore();
}
function lunchBox(x, y, s = 1, open = false) {
  g.save(); g.translate(x, y); g.scale(s, s);
  box(0, 0, 190, 110, '#b8352c', 3, 8); line([[0, 30], [190, 30]], 2.4); box(80, 24, 30, 20, '#c9c3b5', 2, 3);
  if (open) { poly([[0, 0], [190, 0], [200, -70], [10, -64]], '#a32e26', 3); box(30, -18, 60, 30, '#e8c890', 2, 6); circle(140, -6, 18, '#c0392b', 2); }
  else line([[60, 0], [64, -20], [126, -20], [130, 0]], 6, '#2a2a2a');
  g.restore();
}
function cabRoomShell(o = {}) {
  const P = CAB.WIN;
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(...P[0]); for (const p of P.slice(1)) g.lineTo(...p); g.closePath(); g.fillStyle = '#3a3b3e'; g.fill('evenodd'); g.restore();
  within(() => { g.beginPath(); g.rect(0, 0, W, H); g.moveTo(...P[0]); for (const p of P.slice(1)) g.lineTo(...p); g.closePath(); g.clip('evenodd'); g.beginPath(); g.rect(0, 0, W, H); },
    () => { shadeGrad(0, 0, W, 0, [[0, 'rgba(0,0,0,.4)'], [0.3, 'rgba(0,0,0,.05)'], [1, 'rgba(0,0,0,.25)']]); speckle(0, 0, W, H, 900, ['#2a2b2c', '#55575a', '#6b4a2c'], 0.6, 3, 0.4); });
  for (let k = 1; k < 7; k++) { const u = k / 7, top = lerpP(P[0], P[1], u), bot = [P[3][0] + (P[2][0] - P[3][0]) * u, CAB.SPLIT]; line([top, bot], 12, INK); line([top, bot], 6, '#4a4c50'); }
  line([[P[3][0] + 10, CAB.SPLIT], [P[2][0] - 6, CAB.SPLIT]], 26, INK); line([[P[3][0] + 10, CAB.SPLIT], [P[2][0] - 6, CAB.SPLIT]], 18, '#45474b');
  poly(P, null, 5);
  line([[1120, 690], [900, 590]], 8, INK); line([[1120, 690], [900, 590]], 3, '#555');
  poly([[400, 0], [1900, 0], [1880, 30], [420, 48]], '#2b2c2e', 3);
  box(640, 6, 300, 72, '#1e1f21', 3, 6); box(660, 20, 120, 40, '#3c5a46', 2, 3); for (let k = 0; k < 4; k++) circle(810 + k * 30, 40, 9, '#555', 2);
  box(980, 10, 120, 60, '#222', 2.4, 6); for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) circle(992 + c * 13, 22 + r * 12, 2.6, '#444', 0);
  if (!o.noPhoto) cabPhoto(470, 330);
  box(1760, 380, 120, 96, '#1b1b1c', 3, 8); box(1772, 392, 96, 66, '#3a4a52', 2, 3);
  poly([[0, 1000], [520, 900], [1880, 900], [W, 1000], [W, H], [0, H]], '#2f3032', 3);
  within(() => { g.beginPath(); g.moveTo(0, 1000); g.lineTo(520, 900); g.lineTo(1880, 900); g.lineTo(W, 1000); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); }, () => speckle(0, 900, W, H, 900, ['#8a7a62', '#4a4b4d', '#1e1e1f'], 0.6, 3, 0.45));
  for (const px of [1000, 1110]) poly([[px, 990], [px + 70, 980], [px + 80, 1030], [px + 6, 1040]], '#1d1d1f', 2.6);
  if (!o.noLunch) lunchBox(250, 900);
  // the seat: high back + headrest, cushion, suspension post
  box(330, 500, 120, 420, '#26272a', 3, 30); box(340, 430, 100, 80, '#26272a', 3, 20);
  box(380, 840, 300, 70, '#26272a', 3, 20); box(470, 910, 60, 90, '#3a3b3e', 2.6, 4); box(470, 990, 200, 20, '#3a3b3e', 2.6, 4);
}
const cabConsole = (x, y, w) => { box(x, y, w, 46, '#1f2022', 3, 10); box(x + w - 70, y - 20, 50, 26, '#2a2b2d', 2.4, 6); };
const cabStick = ([kx, ky]) => { box(kx - 8, ky, 16, 70, '#2a2a2a', 2.6, 4); circle(kx, ky - 6, 22, '#1b1b1c', 3); g.save(); g.globalAlpha = 0.35; circle(kx - 7, ky - 13, 6, '#999', 0); g.restore(); circle(kx + 10, ky - 18, 5, '#c0392b', 1.4); };
const SEATED = { seat: 0, arms: [[[30, 40], [64, 60]], [[26, 42], [50, 74]]] };
function cabLayers(o = {}) { // outside, boom, magnet (swinging), glass, cab shell
  return [
    { name: 'outside', depth: 0.25, draw: cabOutside },
    { name: 'boom', depth: 0.45, draw: cabBoom },
    { name: 'magnet', depth: 0.45, draw: cabMagnet, move: t => ({ px: CAB.MAG[0], py: CAB.MAG[1], rot: swing(t, 0.05, 1.4) }) },
    { name: 'glass', depth: 0.9, draw: cabGlass, move: t => ({ dx: -t * 6 }) },
    { name: 'cab', depth: 1.0, draw() { cabRoomShell(o); cabConsole(700, 760, 200); cabStick([730, 776]); } },
  ];
}
function blinkingRadio(t) { const on = Math.floor(t * 2) % 2 === 0; circle(925, 22, 7, on ? '#ff4a3a' : '#5a1a16', 1.6); if (on) glow(925, 22, 40, 0.6, '255,80,60'); }
const steffEyes = (t, times = [1.2, 3.9], look) => { const f = FACES_SEEN.find(x => !x.blank); if (f) eyes(f.pts, f.r, look ? look(t) : [0, 0], blinkAt(t, times)); };

// ---------- the yard (inside the fence), ground level ----------
function yardFar(o = {}) {
  skyLight(); hills(); fence(0, W, HORIZON + 58, 62);
  scrapPile(330, HORIZON + 90, 760, 210, 1100); scrapPile(1560, HORIZON + 80, 900, 230, 1200);
  if (o.office !== false) office(120, HORIZON - 10, 420, 120);
}
function yardMid() { ground(); crushedStack(560, HORIZON + 112, 4, 120); crushedStack(690, HORIZON + 112, 3, 115); scrapPile(1120, HORIZON + 100, 380, 80, 320);
  sedan(1330, HORIZON + 160, 190, '#a99f82', { rust: 60, flip: 1, broken: 1 }); sedan(1560, HORIZON + 150, 170, '#56656e', { rust: 40 }); }
function dustBurst(t, x, y, t0, size = 1) { if (t < t0) return; const p = Math.min(1, (t - t0) / 1.4); g.save();
  for (let k = 0; k < 12; k++) { const a = Math.PI * (k / 11), r = (60 + p * 260) * size; g.globalAlpha = 0.45 * (1 - p); circle(x + Math.cos(a) * r * (k % 2 ? 1 : -1), y - Math.sin(a) * r * 0.35, (30 + p * 60) * size, '#b9a684', 0); } g.restore(); }
// a person who walks/runs across the frame: x at time t, poses alternate
function walker(t, fn, x0, y, s, vx, o = {}) { const x = x0 + vx * t; fn(x, y, s, { ...o, pose: stepPose(t, o.rate || 3, o.p1 || 'walk', o.p2 || 'stand', o.k || 0) }); return x; }

// ---------- batch 2 helpers ----------
function sparks(t, x, y, n = 110, dir = 0, spread = 0.5) {
  g.save(); g.globalCompositeOperation = 'screen';
  for (let k = 0; k < n; k++) { const p = (t * 2.2 + k * 0.137) % 1, a = dir - spread / 2 + ((k * 37) % 50) / 50 * spread, v = 260 + (k * 53) % 220;
    const px = x + Math.cos(a) * v * p, py = y + Math.sin(a) * v * p + 260 * p * p;
    g.globalAlpha = 1 - p; line([[px, py], [px - Math.cos(a) * 34, py - Math.sin(a) * 34 - 12 * p]], 5, k % 3 ? '#ffb347' : '#fff3b0'); }
  glow(x, y, 140, 0.75, '255,190,90'); g.restore();
}
function weldFlash(t, x, y) { g.save(); g.globalCompositeOperation = 'screen'; const f = 0.6 + 0.4 * Math.sin(t * 40) * Math.sin(t * 17); glow(x, y, 260, 0.55 * f, '220,235,255'); glow(x, y, 60, 0.9, '255,255,255'); g.restore(); }
function weldMask(f) { // a black welding mask over a cast.js face (use FACES_SEEN entry)
  const cx = (f.pts[0][0] + f.pts[1][0]) / 2, cy = f.pts[0][1] + f.r * 1.5, R = f.r * 9.5;
  box(cx - R * 0.95, cy - R * 0.95, R * 1.9, R * 1.95, '#1d1f22', 3, R * 0.5); box(cx - R * 0.6, cy - R * 0.45, R * 1.2, R * 0.42, '#2f5a46', 2.4, 4);
}
function officeYardBg(o = {}) { // behind the office: hills, fence, (car wall from Day 2), gravel
  skyLight(); hills(); scrapPile(1500, 640, 900, 230, 900); fence(-20, W + 20, 640, 230);
  if (o.wall !== false) { carStack(-80, 652, 9, 230); }
  g.fillStyle = '#ad936c'; g.fillRect(0, 650, W, H);
  within(() => { g.beginPath(); g.rect(0, 650, W, H); }, () => { shadeGrad(0, 650, 0, H, [[0, '#ad936c'], [1, '#8f7652']]); speckle(0, 650, W, H, 3000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5); });
}
function plateOver(wx, wy, ww, wh, col = '#6f7478') { const p = [[wx - 26, wy - 24], [wx + ww + 26, wy - 22], [wx + ww + 24, wy + wh + 26], [wx - 24, wy + wh + 24]]; plate(p, col, 40); box(wx + ww * 0.2, wy + wh * 0.32, ww * 0.6, 16, '#121517', 2, 3); welds([p[0], p[1], p[2], p[3], p[0]], 1.2); }
function hands2(x, y, s = 1, sleeve = true) { if (sleeve) { line([[x - 200 * s, y + 260 * s], [x - 40 * s, y + 30 * s]], 70 * s, INK); line([[x - 200 * s, y + 260 * s], [x - 40 * s, y + 30 * s]], 58 * s, '#232327'); } circle(x, y, 40 * s, '#fbfbf8', 3.6); }
function rainOn() { g.save(); g.globalAlpha = 0.5; g.strokeStyle = '#d6e2ea'; g.lineWidth = 2; for (let k = 0; k < 420; k++) { const x = rr(-100, W + 100), y = rr(-50, H), L = rr(30, 70); g.beginPath(); g.moveTo(x, y); g.lineTo(x - L * 0.18, y + L); g.stroke(); } g.restore(); }
function stormy() { motionPost(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(176,184,196)'; g.fillRect(0, 0, W, H); g.restore(); }
function nightBlue() { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(70,86,130)'; g.fillRect(0, 0, W, H); g.restore(); motionGrain(18); }

// ---------- batch 3 helpers ----------
function evening() { motionPost(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(255,206,160)'; g.fillRect(0, 0, W, H); g.restore(); }
function golden() { motionPost(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(255,228,186)'; g.fillRect(0, 0, W, H); g.restore(); }
function moonNight() { nightBlue(); g.save(); g.globalCompositeOperation = 'screen'; glow(1500, 120, 500, 0.25, '200,215,255'); g.restore(); }
function helicopter(x, y, s, t = 0, col = '#4b5a3a') { // army helicopter, side view, flying right
  g.save(); g.translate(x, y); g.scale(s, s);
  line([[-60, -6], [-250, -20]], 18, INK); line([[-60, -6], [-250, -20]], 11, col); poly([[-250, -20], [-280, -64], [-262, -66], [-232, -22]], col, 3);
  const tr = t * 40; line([[-262 + Math.cos(tr) * 26, -40 + Math.sin(tr) * 26], [-262 - Math.cos(tr) * 26, -40 - Math.sin(tr) * 26]], 4, '#222');
  ellipse(0, 0, 110, 52, col, 3.4); box(30, -40, 70, 44, '#2c3a40', 2.6, 18); line([[-60, 58], [80, 58]], 6, '#222'); line([[-40, 40], [-40, 58]], 4, '#222'); line([[50, 40], [50, 58]], 4, '#222');
  box(-30, -66, 60, 18, '#333', 2.4, 4); const rw = 300 * Math.abs(Math.cos(t * 30)) + 40; g.save(); g.globalAlpha = 0.55; line([[-rw, -70], [rw, -70]], 6, '#222'); g.restore(); g.save(); g.globalAlpha = 0.18; ellipse(0, -70, 320, 10, '#222', 0); g.restore();
  g.restore();
}
function goggles(f) { // safety goggles over a cast.js face
  const [a, b] = f.pts, R = f.r * 3.2; line([[a[0] - R * 2.2, a[1]], [b[0] + R * 2.2, b[1]]], 5, '#2a2a2a');
  for (const p of [a, b]) { circle(p[0], p[1], R, 'rgba(160,190,200,.55)', 3); }
  line([[a[0] + R, a[1]], [b[0] - R, b[1]]], 4, '#2a2a2a');
}
function bladeLying(x, y, w, h, col = '#6b7075') { // a bulldozer blade lying on two blocks, front face toward us
  box(x + w * 0.12, y - 30, 60, 30, '#7a5a3a', 2.4, 2); box(x + w * 0.78, y - 30, 60, 30, '#7a5a3a', 2.4, 2);
  const p = [[x, y - 30], [x + w, y - 30], [x + w - 20, y - 30 - h], [x + 20, y - 30 - h]]; plate(p, col, 30);
  line([[x + 10, y - 30 - h * 0.45], [x + w - 10, y - 30 - h * 0.45]], 3, 'rgba(0,0,0,.4)'); box(x - 6, y - 40, w + 12, 16, '#4e5256', 2.4, 3);
}
function torchFlame(t, x, y, dir = Math.PI) { g.save(); g.globalCompositeOperation = 'screen'; const l = 60 + 8 * Math.sin(t * 50);
  line([[x, y], [x + Math.cos(dir) * l, y + Math.sin(dir) * l]], 14, 'rgba(120,170,255,.8)'); line([[x, y], [x + Math.cos(dir) * l * 0.6, y + Math.sin(dir) * l * 0.6]], 6, '#eaf2ff'); glow(x + Math.cos(dir) * l, y + Math.sin(dir) * l, 120, 0.6, '255,170,80'); g.restore(); }
function softBlur(px) { // blur everything drawn so far on this layer (one pass, cheap)
  const c = g.canvas, tmp = document.createElement('canvas'); tmp.width = c.width; tmp.height = c.height; tmp.getContext('2d').drawImage(c, 0, 0);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.filter = `blur(${px * c.width / 1920}px)`; g.drawImage(tmp, 0, 0); g.restore();
}
