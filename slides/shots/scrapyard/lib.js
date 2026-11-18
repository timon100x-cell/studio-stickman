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
  withSeed(81, () => { // front gardens: picket bits, mailboxes, bins, a car in a drive, a bike on the grass
    for (const [x0, x1] of [[60, 420], [560, 820], [1250, 1560], [1660, 1900]]) for (let x = x0; x < x1; x += 22) { line([[x, 766], [x, 744]], 4, INK); line([[x, 766], [x, 744]], 2.4, '#ece6d6'); }
    for (const [x0, x1] of [[60, 420], [560, 820], [1250, 1560], [1660, 1900]]) { line([[x0, 750], [x1, 750]], 2.6, '#ece6d6'); line([[x0, 760], [x1, 760]], 2.6, '#ece6d6'); }
    for (const x of [430, 830, 1570, 1640]) mailbox(x, 772, 0.6);
    sedan(880, 770, 200, '#7a2f2a', { rust: 10 }); trashBin(1235, 770, 0.6); trashBin(1215, 770, 0.6, false, '#4a4f55');
    weedTuft(980, 772, 0.6); weedTuft(1700, 772, 0.6); for (let x = 20; x < W; x += 60) weedTuft(x + rr(0, 30), 772, 0.4);
  });
}
function roadSideRoad() {
  g.fillStyle = '#8fa36a'; g.fillRect(0, RS.top - 20, W, 30);
  box(-20, RS.top, W + 40, RS.bot - RS.top, '#6e6a62', 2.4, 0);
  within(() => rrect(-20, RS.top, W + 40, RS.bot - RS.top, 0), () => speckle(0, RS.top, W, RS.bot, 2500, ['#5a5750', '#85817a', '#4a4741'], 0.5, 2.2, 0.5));
  for (let x = 0; x < W; x += 140) box(x, (RS.top + RS.bot) / 2 - 4, 80, 9, '#e2d9b4', 0, 2);
  g.fillStyle = '#8fa36a'; g.fillRect(0, RS.bot, W, H - RS.bot);
  speckle(0, RS.bot, W, H, 1500, ['#5f7a44', '#a6b97e', '#4f6638'], 0.6, 3, 0.5);
  withSeed(82, () => { // worn tarmac: cracks, patches, a pothole, a kerb line, verge weeds
    for (let i = 0; i < 14; i++) roadCrack(rr(0, W - 60), rr(RS.top + 14, RS.bot - 14), rr(0.8, 1.4));
    for (const [x, y] of [[300, 905], [1460, 812]]) { g.save(); g.globalAlpha = 0.35; box(x, y, 120, 34, '#4f4c46', 0, 3); g.restore(); }
    pothole(980, 920, 1.2); pothole(1780, 800, 0.8);
    line([[0, RS.bot + 2], [W, RS.bot + 2]], 5, '#b9b5ab'); line([[0, RS.top - 2], [W, RS.top - 2]], 4, '#b9b5ab');
    for (let x = 10; x < W; x += 70) weedTuft(x + rr(0, 40), RS.bot + 14, 0.7);
  });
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
  withSeed(83, () => { mailbox(430, 600, 0.45); mailbox(1590, 598, 0.45); sedan(1600, 592, 110, '#3c5a7a', { rust: 10 }); trashBin(410, 600, 0.4); for (let i = 0; i < 6; i++) roadCrack(rr(0, W), rr(GATE.y - 40, GATE.y - 8), 0.6); });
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
  withSeed(85, () => { for (const [x, t] of [[360, 'NO TRESPASSING'], [1460, 'KEEP OUT']]) { box(x, GATE.y - 130, 150, 44, '#e9e2cc', 2, 2); g.fillStyle = '#9a2a22'; g.font = '800 15px Inter'; g.fillText(t, x + 10, GATE.y - 102); }
    for (let x = 10; x < W; x += 55) if (x < GATE.x0 - 20 || x > GATE.x1 + 20) weedTuft(x + rr(0, 30), GATE.y + 4, 0.6);
    junk(86, 16, 0, W, GATE.y + 30, 930, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'rebar', 'pallet', 'tyreUp', 'oil', 'bucket'], [[600, 1360, GATE.y, 1080]], 1.4); });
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
  sedan(1330, HORIZON + 160, 190, '#a99f82', { rust: 60, flip: 1, broken: 1 }); sedan(1560, HORIZON + 150, 170, '#56656e', { rust: 40 });
  junk(84, 22, 0, W, HORIZON + 130, HORIZON + 330, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'rebar', 'pallet', 'tyreUp', 'oil', 'bucket'], [[1300, 1760, HORIZON + 100, HORIZON + 175]], 1.6); }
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
  if (o.junk !== false) { for (let x = 30; x < W; x += 95) weedTuft(x + (x * 37) % 40, 656, 0.55); junk(71, 18, 0, W, 668, 790, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'can', 'weed', 'rebar', 'oil', 'pallet', 'tyreUp', 'jerry', 'bucket'], [], 1.9); }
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

// ---------- batch 4 helpers ----------
function dimGrey() { motionPost(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(176,180,186)'; g.fillRect(0, 0, W, H); g.restore(); }
function tilt(a, fn) { g.save(); g.translate(W / 2, H / 2); g.rotate(a); g.translate(-W / 2, -H / 2); fn(); g.restore(); }
// green army truck with a canvas-covered back, side view, front to the right; x,y = rear on the ground
function armyTruck(x, y, L, o = {}) {
  g.save(); g.translate(x, y); if (o.flip) { g.translate(L, 0); g.scale(-1, 1); }
  const r = L * 0.075, u = L / 600, col = '#4f5b33', can = '#6f774e';
  softShadow(L * 0.5, 2, L * 0.55, L * 0.02, 0.4);
  box(0, -L * 0.17, L, L * 0.06, '#2a2c26', 2.4 * u, 3); // chassis
  const cv = [[L * 0.02, -L * 0.17], [L * 0.02, -L * 0.46], [L * 0.06, -L * 0.5], [L * 0.6, -L * 0.5], [L * 0.64, -L * 0.46], [L * 0.64, -L * 0.17]];
  poly(cv, can, 3 * u);
  within(() => { g.beginPath(); g.moveTo(...cv[0]); for (const p of cv) g.lineTo(...p); g.closePath(); }, () => { shadeGrad(0, -L * 0.5, 0, -L * 0.17, [[0, 'rgba(255,250,220,.2)'], [1, 'rgba(0,0,0,.3)']]);
    for (let k = 1; k < 6; k++) line([[L * 0.02 + k * L * 0.104, -L * 0.5], [L * 0.02 + k * L * 0.104 + 3 * u, -L * 0.17]], 2 * u, 'rgba(0,0,0,.25)'); speckle(0, -L * 0.5, L * 0.64, -L * 0.17, 300, ['#5a6040', '#8a9068'], 0.6, 2.4, 0.4); });
  line([[L * 0.02, -L * 0.2], [L * 0.64, -L * 0.2]], 3 * u, '#3a3f28');
  const cab = [[L * 0.68, -L * 0.15], [L * 0.68, -L * 0.42], [L * 0.86, -L * 0.42], [L * 0.9, -L * 0.3], [L * 0.99, -L * 0.28], [L, -L * 0.15]];
  poly(cab, col, 3 * u); within(() => { g.beginPath(); g.moveTo(...cab[0]); for (const p of cab) g.lineTo(...p); g.closePath(); }, () => shadeGrad(0, -L * 0.42, 0, -L * 0.15, [[0, 'rgba(255,250,220,.2)'], [1, 'rgba(0,0,0,.3)']]));
  poly([[L * 0.74, -L * 0.3], [L * 0.74, -L * 0.39], [L * 0.845, -L * 0.39], [L * 0.875, -L * 0.3]], '#2f3a40', 2 * u);
  line([[L * 0.73, -L * 0.29], [L * 0.73, -L * 0.17]], 1.6 * u, 'rgba(0,0,0,.5)'); box(L * 0.97, -L * 0.25, L * 0.025, L * 0.03, '#efe6c0', 1.6 * u, 2);
  box(L * 0.92, -L * 0.17, L * 0.09, L * 0.04, '#2a2c26', 2 * u, 2);
  for (const w of [L * 0.16, L * 0.34, L * 0.85]) { circle(w, -r, r, '#222120', 2.6 * u); circle(w, -r, r * 0.5, '#5a5e48', 2 * u); circle(w, -r, r * 0.14, '#2a2a2a', 0); }
  g.restore();
}
// Mill Road with the low concrete bridge over the river (far right), seen from the scrapyard side
const BR = { x0: 1240, x1: 1760, y: 600 };
function bridgeRoad(o = {}) {
  skyLight(); hills(); g.fillStyle = '#7f9a62'; g.fillRect(0, HORIZON + 30, W, 400);
  for (let x = -20; x < W + 20; x += rr(16, 30)) pine(x, HORIZON + 60 + rr(-4, 4), rr(60, 110), pick(['#3d5a45', '#35503d', '#466650']));
  house(140, 560, 170, 110, '#c9b48a', '#6b4a3a', { chimney: 1 }); house(620, 556, 150, 100, '#d8cfb8', '#7a3a2c', { door: 'left' }); pole(420, 580, 200); pole(980, 580, 200);
  // the river runs the full width of the picture under the road (timon, Nov 18); grassy banks above and below
  g.fillStyle = '#8fa36a'; g.fillRect(0, BR.y + 56, W, H - BR.y);
  poly([[-20, BR.y + 84], [W + 20, BR.y + 80], [W + 20, BR.y + 200], [-20, BR.y + 206]], '#5c7a88', 2.4); // river
  within(() => { g.beginPath(); g.rect(-20, BR.y + 84, W + 40, 122); }, () => { shadeGrad(0, BR.y + 84, 0, BR.y + 206, [[0, 'rgba(0,0,0,.18)'], [1, 'rgba(255,255,255,.08)']]); for (let k = 0; k < 46; k++) { const x = rr(-20, W), y = BR.y + rr(98, 194); line([[x, y], [x + rr(30, 70), y]], 3, 'rgba(255,255,255,.35)'); } });
  for (let x = -10; x < W; x += rr(30, 70)) { ellipse(x, BR.y + 84, rr(10, 22), 5, '#7d8a5a', 1.2); ellipse(x + 20, BR.y + 204, rr(10, 22), 5, '#7d8a5a', 1.2); } // reeds/bank stones
  box(-20, BR.y, W + 40, 60, '#6e6a62', 2.4, 0); within(() => rrect(-20, BR.y, W + 40, 60, 0), () => speckle(0, BR.y, W, BR.y + 60, 900, ['#5a5750', '#85817a'], 0.5, 2, 0.5));
  for (let x = 0; x < W; x += 110) box(x, BR.y + 27, 54, 5, '#e2d9b4', 0, 2);
  box(BR.x0, BR.y + 56, BR.x1 - BR.x0, 40, '#b7b2a6', 2.6, 2); for (const px of [BR.x0 + 120, BR.x0 + 400]) box(px, BR.y + 90, 40, 90, '#a8a398', 2.4, 2);
  box(BR.x0, BR.y - 18, BR.x1 - BR.x0, 18, '#c9c4b8', 2.4, 2);
  withSeed(87, () => { // worn road, a warning sign, mailboxes, an abandoned car on the shoulder, field stones and weeds
    for (let i = 0; i < 10; i++) roadCrack(rr(0, W - 60), rr(BR.y + 8, BR.y + 52), 0.7);
    mailbox(330, 572, 0.45); mailbox(790, 568, 0.45); roadSign(1170, BR.y + 4, 0.7, 'warn');
    sedan(30, BR.y + 4, 150, '#7a6a52', { rust: 50, broken: 1 });
    for (let i = 0; i < 26; i++) { const x = rr(0, W), y = rr(BR.y + 220, BR.y + 320); if (R() < 0.7) weedTuft(x, y, perS(y) * 0.9, '#5f7a3a'); else { const k = perS(y); ellipse(x, y, 12 * k, 6 * k, '#9a968e', 1.2 * k); } }
  });
}
// outside the gate: the fence with the car wall behind it, gravel in front (for the trap shots)
function outsideGateBg() {
  skyLight(); hills(); carStack(-80, 640, 9, 230); fence(-20, W + 20, 660, 300); fence(-16, W + 20, 660, 300); // no scrap pile (timon, Nov 18); fence drawn twice so it reads clearly in FRONT of the car wall
  g.fillStyle = '#a28a66'; g.fillRect(0, 660, W, H); within(() => { g.beginPath(); g.rect(0, 660, W, H); }, () => { shadeGrad(0, 660, 0, H, [[0, '#a89070'], [1, '#86704f']]); speckle(0, 660, W, H, 3000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5); });
  withSeed(88, () => { for (let x = 10; x < W; x += 60) weedTuft(x + rr(0, 30), 668, 0.6); junk(89, 10, 0, W, 680, 780, ['oil', 'tyre', 'pipe', 'hubcap', 'sheet', 'weed', 'rebar', 'oil', 'tyreUp', 'cinder'], [], 1.6); });
}
// inside the zombie mobile, driver's view: the slatted plate over the windshield; outside() is drawn inside the slots
const SLOTS = [[260, 190, 1400, 46], [260, 300, 1400, 46], [260, 410, 1400, 46]];
function truckWindshield(outside) {
  within(() => { g.beginPath(); for (const [x, y, w, h] of SLOTS) g.rect(x, y, w, h); }, outside);
  g.save(); g.beginPath(); g.rect(0, 0, W, 640); for (const [x, y, w, h] of SLOTS) g.rect(x, y, w, h); g.fillStyle = '#5d6266'; g.fill('evenodd'); g.restore();
  within(() => { g.beginPath(); g.rect(0, 0, W, 640); for (const [x, y, w, h] of SLOTS) g.rect(x, y, w, h); g.clip('evenodd'); g.beginPath(); g.rect(0, 0, W, 640); }, () => { rustPatches(0, 0, W, 640, 40); shadeGrad(0, 0, 0, 640, [[0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,.1)']]); });
  for (const [x, y, w, h] of SLOTS) box(x, y, w, h, 'rgba(0,0,0,0)', 3, 3);
  poly([[0, 0], [180, 0], [120, 640], [0, 640]], '#2a2b2d', 3); poly([[W, 0], [W - 180, 0], [W - 120, 640], [W, 640]], '#2a2b2d', 3); // A-pillars
  poly([[-20, 600], [W + 20, 580], [W + 20, H + 20], [-20, H + 20]], '#2b2c2e', 4); // dash
  within(() => { g.beginPath(); g.rect(0, 580, W, 600); }, () => speckle(0, 580, W, H, 700, ['#3a3b3d', '#1e1f20'], 0.6, 3, 0.4));
}
function roadAhead(crowd = 0, t = 0) { // the view through the slots: road ahead, maybe infected
  skyLight(); g.fillStyle = '#7f9a62'; g.fillRect(0, 300, W, 400); for (let x = -20; x < W + 20; x += 40) pine(x, 320, 70, '#466650');
  poly([[860, 330], [1060, 330], [1700, 640], [220, 640]], '#6e6a62', 2);
  for (let k = 0; k < crowd; k++) infected(300 + (k * 173) % 1300 + Math.sin(t + k) * 4, 470 + (k % 4) * 40, 0.5 + (k % 4) * 0.08, { ...INF[k % INF.length], pose: k % 2 ? 'shamble' : 'walk' });
}
function steeringWheel(cx = 560, cy = 900, r = 300) {
  g.save(); g.lineWidth = 64; g.strokeStyle = INK; g.beginPath(); g.ellipse(cx, cy, r, r * 0.72, 0, 0, Math.PI * 2); g.stroke(); g.lineWidth = 50; g.strokeStyle = '#1f1f21'; g.stroke(); g.restore();
  line([[cx - r, cy], [cx - 70, cy + 20]], 34, '#1f1f21'); line([[cx + r, cy], [cx + 70, cy + 20]], 34, '#1f1f21'); line([[cx, cy + 40], [cx, cy + r * 0.72]], 34, '#1f1f21');
  ellipse(cx, cy + 20, 110, 80, '#2a2a2c', 4); ellipse(cx, cy + 20, 60, 40, '#3a3a3c', 2);
}
// the killing zone pen, seen from the top of the car wall by the gate (same layout as zone_alarm.html)
const PEN = { ROAD: 420, NEAR: 930 };
PEN.L = [[300, PEN.NEAR], [620, PEN.ROAD + 90]]; PEN.R = [[1620, PEN.NEAR], [1300, PEN.ROAD + 90]]; PEN.ALARM = [960, PEN.NEAR - 60];
const penS = y => 0.25 + (y - PEN.ROAD) / (PEN.NEAR - PEN.ROAD) * 0.55;
function penWall(e, n, upto = n) { const [a, b] = e; for (let k = n - 1; k >= 0; k--) { if (k >= upto) continue; const p = lerpP(a, b, k / (n - 1)), s = penS(p[1]), w = 330 * s;
  carEnd(p[0], p[1], w, pick(CAR_COLS)); if (k < upto - 1 || upto === n) carEnd(p[0] + rr(-6, 6) * s, p[1] - w * 0.6 + 4, w * 0.97, pick(CAR_COLS)); } }
function penFar() {
  g.fillStyle = '#b9c3c4'; g.fillRect(0, 0, W, 260); hills(); g.fillStyle = '#7f9a62'; g.fillRect(0, 230, W, 200);
  for (let x = -20; x < W + 20; x += rr(16, 30)) pine(x, 290 + rr(-4, 4), rr(50, 90), pick(['#3d5a45', '#35503d', '#466650']));
  house(140, 360, 180, 110, '#c9b48a', '#6b4a3a', { chimney: 1 }); house(1560, 350, 200, 120, '#d8cfb8', '#7a3a2c', { door: 'left' });
  box(-20, PEN.ROAD - 70, W + 40, 90, '#6e6a62', 2.4, 0); within(() => rrect(-20, PEN.ROAD - 70, W + 40, 90, 0), () => speckle(0, PEN.ROAD - 70, W, PEN.ROAD + 20, 900, ['#5a5750', '#85817a'], 0.5, 2, 0.5));
  for (let x = 0; x < W; x += 120) box(x, PEN.ROAD - 28, 60, 6, '#e2d9b4', 0, 2);
}
function penGround(o = {}) { g.fillStyle = '#a28a66'; g.fillRect(0, PEN.ROAD + 20, W, H); speckle(0, PEN.ROAD + 20, W, H, 4000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5);
  poly([PEN.L[1], PEN.R[1], PEN.R[0], PEN.L[0]], '#8f7a5a', 0);
  withSeed(90, () => { g.save(); g.globalAlpha = 0.3; for (const dx of [-40, 40]) { g.beginPath(); g.moveTo(960 + dx * 2.2, PEN.NEAR + 80); g.quadraticCurveTo(960 + dx * 1.2, (PEN.NEAR + PEN.ROAD) / 2, 960 + dx * 0.7, PEN.ROAD + 90); g.lineWidth = 14; g.strokeStyle = '#5a4632'; g.stroke(); } g.restore(); for (let i = 0; i < 7; i++) { const y = rr(PEN.ROAD + 120, PEN.NEAR - 40); oilStain(rr(760, 1160), y, penS(y) * 1.6); } for (let i = 0; i < 8; i++) { const y = rr(PEN.ROAD + 100, PEN.NEAR); weedTuft(rr(700, 1220), y, penS(y)); } }); penWall(PEN.L, 6, o.upto || 6); penWall(PEN.R, 6, o.upto || 6); if (!o.noAlarm) carEnd(PEN.ALARM[0], PEN.ALARM[1], 300, '#6b5a3a'); }
function penWallTop() { for (let k = 0; k < 5; k++) { const x = -160 + k * 450, c = pick(CAR_COLS); box(x, 960, 410, 180, c, 3, 26); within(() => rrect(x, 960, 410, 180, 26), () => { rustPatches(x, 1000, x + 410, 1140, 50); shadeGrad(0, 1000, 0, 1100, [[0, 'rgba(255,245,225,.25)'], [1, 'rgba(0,0,0,.2)']]); }); box(x + 40, 975, 90, 80, '#2b3036', 2.2, 10); box(x + 280, 975, 90, 80, '#2b3036', 2.2, 10); } box(1700, 760, 40, 340, '#8d9196', 3, 2); }
function penAlarm(t) { if (Math.floor(t * 2.5) % 2) return; for (const dx of [-126, 108]) glow(PEN.ALARM[0] + dx, PEN.ALARM[1] - 90, 80, 0.85, '255,150,40'); }
function penCrowd(t, n = 18, seed0 = 0) { const L = Array.from({ length: n }, (_, i) => { const u = ((i * 0.618 + seed0) % 1), y = PEN.ROAD + 120 + u * (PEN.NEAR - PEN.ROAD - 230), w = (PEN.R[1][0] - PEN.L[1][0]) * 0.75 + (y - PEN.ROAD) * 0.6; return [960 + ((i * 0.37) % 1 - 0.5) * w, y, i]; }).sort((a, b) => a[1] - b[1]);
  for (const [x, y, i] of L) infected(x + Math.sin(t * 2 + i) * 4, y, penS(y) * 0.9, { ...INF[i % INF.length], pose: i % 3 ? 'shamble' : 'stand', flip: i % 2 }); }
// screen position (1920 space) of a point given in the current transform: use inside person({holds}) callbacks
function at(x, y) { const p = new DOMPoint(x, y).matrixTransform(g.getTransform()), k = W / g.canvas.width; return [p.x * k, p.y * k]; }

// ---------- detail kit (Nov 18, timon: "add more detail, images feel empty") ----------
// Every helper keeps the page's random sequence intact (withSeed), so adding detail never moves
// the things that were already approved. y = ground contact point, s = size (1 = near ground at y~1000).
function withSeed(sd, fn) { const s0 = seed; seed = sd; try { fn(); } finally { seed = s0; } }
const perS = (y, near = 1000, far = HORIZON) => Math.max(0.18, (y - far) / (near - far));
function oilStain(x, y, s = 1) { g.save(); g.globalAlpha = 0.28; ellipse(x, y, 70 * s, 16 * s, '#2a2018', 0); g.globalAlpha = 0.22; ellipse(x + 20 * s, y + 3 * s, 34 * s, 8 * s, '#120d09', 0); g.globalAlpha = 0.18; ellipse(x - 10 * s, y - 2 * s, 30 * s, 5 * s, '#5a5e70', 0); g.restore(); }
function puddle(x, y, s = 1) { ellipse(x, y, 90 * s, 18 * s, '#8fa3ad', 1.6); g.save(); g.globalAlpha = 0.5; ellipse(x - 20 * s, y - 4 * s, 40 * s, 5 * s, '#cfe0e6', 0); g.restore(); }
function weedTuft(x, y, s = 1, col = '#6f7f3e') { for (let k = -3; k <= 3; k++) line([[x + k * 4 * s, y], [x + k * 9 * s + rr(-4, 4) * s, y - rr(18, 34) * s]], 2.6 * s, k % 2 ? col : '#57662f'); }
function tyreFlat(x, y, s = 1) { softShadow(x + 6 * s, y + 4 * s, 50 * s, 10 * s, 0.3); ellipse(x, y - 8 * s, 46 * s, 17 * s, '#232120', 2.2 * s); ellipse(x, y - 9 * s, 22 * s, 7 * s, '#4a4440', 1.4 * s); }
function tyreStand(x, y, s = 1) { softShadow(x, y + 2 * s, 40 * s, 7 * s, 0.3); circle(x, y - 36 * s, 36 * s, '#232120', 2.2 * s); circle(x, y - 36 * s, 17 * s, '#55504b', 1.6 * s); for (let a = 0; a < 6; a++) line([[x + Math.cos(a) * 26 * s, y - 36 * s + Math.sin(a) * 26 * s], [x + Math.cos(a) * 33 * s, y - 36 * s + Math.sin(a) * 33 * s]], 1.4 * s, '#3c3836'); }
function pallet(x, y, s = 1) { softShadow(x + 70 * s, y + 3 * s, 80 * s, 8 * s, 0.3); for (const dy of [0, -14]) box(x, y - 10 * s + dy * s, 140 * s, 9 * s, '#a07a4a', 1.6 * s, 1); for (const dx of [0, 64, 128]) box(x + dx * s, y - 14 * s, 12 * s, 14 * s, '#8a6438', 1.4 * s, 1); }
function pipeLying(x, y, s = 1, a = 0, col = '#6b6862') { const L = 130 * s, ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L * 0.3; line([[x, y], [ex, ey]], 15 * s, INK); line([[x, y], [ex, ey]], 11 * s, col); line([[x, y - 3 * s], [ex, ey - 3 * s]], 2 * s, 'rgba(255,255,255,.25)'); ellipse(ex, ey, 7 * s, 7 * s, '#2c2a28', 1.4 * s); }
function hubcap(x, y, s = 1) { ellipse(x, y, 22 * s, 8 * s, '#b8bcc0', 1.6 * s); ellipse(x, y, 8 * s, 3 * s, '#7a7e82', 1 * s); }
function cinder(x, y, s = 1) { softShadow(x + 30 * s, y + 2 * s, 40 * s, 6 * s, 0.3); box(x, y - 16 * s, 34 * s, 16 * s, '#9a4a32', 1.6 * s, 1); box(x + 32 * s, y - 16 * s, 34 * s, 16 * s, '#a85a3a', 1.6 * s, 1); box(x + 14 * s, y - 31 * s, 34 * s, 15 * s, '#8a3f2a', 1.6 * s, 1); }
function sheetScrap(x, y, s = 1, col = '#7d7a72') { poly([[x, y], [x + 30 * s, y - 26 * s], [x + 90 * s, y - 20 * s], [x + 110 * s, y - 4 * s], [x + 70 * s, y + 4 * s]], col, 1.8 * s); within(() => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 * s, y - 26 * s); g.lineTo(x + 90 * s, y - 20 * s); g.lineTo(x + 110 * s, y - 4 * s); g.lineTo(x + 70 * s, y + 4 * s); g.closePath(); }, () => rustPatches(x, y - 30 * s, x + 110 * s, y + 6 * s, 10)); }
function canLying(x, y, s = 1, col = '#b8432f') { box(x, y - 9 * s, 22 * s, 9 * s, col, 1.4 * s, 2 * s); line([[x + 4 * s, y - 5 * s], [x + 18 * s, y - 5 * s]], 1.4 * s, '#eee'); }
function bucket(x, y, s = 1, col = '#d8a03a') { poly([[x - 18 * s, y - 40 * s], [x + 18 * s, y - 40 * s], [x + 14 * s, y], [x - 14 * s, y]], col, 1.8 * s); ellipse(x, y - 40 * s, 18 * s, 5 * s, '#5a4a2a', 1.4 * s); g.beginPath(); g.arc(x, y - 40 * s, 17 * s, Math.PI, 0); g.lineWidth = 1.4 * s; g.strokeStyle = INK; g.stroke(); }
function jerrycan(x, y, s = 1, col = '#8a2f22') { box(x, y - 50 * s, 36 * s, 50 * s, col, 2 * s, 4 * s); box(x + 22 * s, y - 58 * s, 9 * s, 9 * s, '#2a2a2a', 1.4 * s, 1); line([[x + 6 * s, y - 44 * s], [x + 20 * s, y - 44 * s]], 4 * s, INK); line([[x + 4 * s, y - 30 * s], [x + 32 * s, y - 8 * s]], 1.6 * s, 'rgba(0,0,0,.4)'); }
function crate(x, y, s = 1) { box(x, y - 50 * s, 64 * s, 50 * s, '#a88452', 2 * s, 2); for (const dy of [16, 33]) line([[x, y - dy * s], [x + 64 * s, y - dy * s]], 1.2 * s, 'rgba(0,0,0,.35)'); line([[x + 3 * s, y - 3 * s], [x + 61 * s, y - 47 * s]], 3 * s, '#8a6438'); }
function cone(x, y, s = 1) { poly([[x - 14 * s, y - 2 * s], [x - 4 * s, y - 50 * s], [x + 4 * s, y - 50 * s], [x + 14 * s, y - 2 * s]], '#e2652a', 1.8 * s); box(x - 9 * s, y - 30 * s, 18 * s, 8 * s, '#f1efe6', 0, 1); box(x - 20 * s, y - 4 * s, 40 * s, 5 * s, '#c4521f', 1.4 * s, 1); }
function paper(x, y, s = 1, rot = 0) { g.save(); g.translate(x, y); g.rotate(rot); g.transform(1, 0, 0, 0.45, 0, 0); box(-14 * s, -18 * s, 28 * s, 36 * s, '#ece8dc', 1.2 * s, 1); for (let k = 0; k < 4; k++) line([[-9 * s, -10 * s + k * 7 * s], [9 * s, -10 * s + k * 7 * s]], 1 * s, 'rgba(0,0,0,.35)'); g.restore(); }
function rebar(x, y, s = 1, a = -0.1) { line([[x, y], [x + Math.cos(a) * 140 * s, y + Math.sin(a) * 40 * s]], 4 * s, '#6a3c22'); line([[x + 20 * s, y + 6 * s], [x + Math.cos(a) * 120 * s, y + 10 * s + Math.sin(a) * 30 * s]], 3 * s, '#7b4528'); }

const JUNK = { oil: oilStain, puddle, weed: weedTuft, tyre: tyreFlat, tyreUp: tyreStand, pallet, pipe: pipeLying, hubcap, cinder, sheet: sheetScrap, can: canLying, bucket, jerry: jerrycan, crate, cone, paper, rebar };
// scatter junk on the ground between y0..y1 (sizes follow the perspective), avoiding boxes [x0,x1,ya,yb]
function junk(sd, n, x0, x1, y0, y1, kinds = ['oil', 'weed', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'can', 'weed', 'rebar'], avoid = [], sz = 1) {
  withSeed(sd, () => { const L = [];
    for (let i = 0; i < n * 4 && L.length < n; i++) { const x = rr(x0, x1), y = rr(y0, y1); if (avoid.some(([a, b, c, d]) => x > a && x < b && y > c && y < d)) continue; L.push([x, y, pick(kinds), rr(-0.4, 0.4)]); }
    L.sort((a, b) => a[1] - b[1]).forEach(([x, y, k, a]) => { const s = perS(y) * sz; if (k === 'pipe') pipeLying(x, y, s, a); else if (k === 'rebar') rebar(x, y, s, a); else if (k === 'paper') paper(x, y, s, a); else JUNK[k](x, y, s); }); });
}
// birds flying slowly across the sky (live layer); flap = wing beat
function crows(t, sd = 3, n = 4, area = [200, 1700, 80, 300], col = '#2a2624') {
  withSeed(sd, () => { for (let i = 0; i < n; i++) { const x0 = rr(area[0], area[1]), y0 = rr(area[2], area[3]), v = rr(18, 40) * (R() < 0.5 ? 1 : -1), s = rr(1.1, 1.7), ph = rr(0, 6);
    const x = x0 + v * t, y = y0 + Math.sin(t * 0.8 + ph) * 8, f = Math.sin(t * 9 + ph) * 7 * s;
    g.beginPath(); g.moveTo(x - 14 * s, y - f); g.quadraticCurveTo(x - 6 * s, y - 4 * s - f * 0.4, x, y); g.quadraticCurveTo(x + 6 * s, y - 4 * s - f * 0.4, x + 14 * s, y - f); g.lineWidth = 3 * s; g.strokeStyle = col; g.stroke(); } });
}
// ---------- road detail ----------
function roadCrack(x, y, s = 1) { line([[x, y], [x + 20 * s, y - 4 * s], [x + 34 * s, y + 3 * s], [x + 58 * s, y - 2 * s]], 1.6 * s, 'rgba(20,18,16,.55)'); line([[x + 20 * s, y - 4 * s], [x + 26 * s, y - 14 * s]], 1.2 * s, 'rgba(20,18,16,.5)'); }
function pothole(x, y, s = 1) { ellipse(x, y, 34 * s, 9 * s, '#4c4a46', 1.4 * s); g.save(); g.globalAlpha = 0.4; ellipse(x + 4 * s, y + 2 * s, 24 * s, 5 * s, '#2a2826', 0); g.restore(); }
function mailbox(x, y, s = 1) { line([[x, y], [x, y - 70 * s]], 6 * s, '#5a4632'); box(x - 18 * s, y - 92 * s, 36 * s, 24 * s, '#3c5a7a', 1.8 * s, 9 * s); line([[x + 16 * s, y - 92 * s], [x + 16 * s, y - 104 * s], [x + 26 * s, y - 104 * s]], 2.4 * s, '#c84a3a'); }
function trashBin(x, y, s = 1, tipped = false, col = '#3d5a3f') { g.save(); g.translate(x, y); if (tipped) g.rotate(-1.45); box(-20 * s, -64 * s, 40 * s, 64 * s, col, 2 * s, 3 * s); box(-23 * s, -70 * s, 46 * s, 9 * s, '#2d4430', 1.8 * s, 2 * s); line([[-10 * s, -54 * s], [-10 * s, -8 * s]], 1.2 * s, 'rgba(0,0,0,.3)'); line([[10 * s, -54 * s], [10 * s, -8 * s]], 1.2 * s, 'rgba(0,0,0,.3)'); g.restore(); if (tipped) { for (let k = 0; k < 4; k++) paper(x + (40 + k * 22) * s, y - rr(0, 6) * s, s * 0.8, rr(-1, 1)); canLying(x + 70 * s, y, s); } }
function roadSign(x, y, s = 1, kind = 'stop') { line([[x, y], [x, y - 120 * s]], 4 * s, '#8a8f94'); if (kind === 'stop') { const P = []; for (let k = 0; k < 8; k++) P.push([x + Math.cos(k * Math.PI / 4 + Math.PI / 8) * 22 * s, y - 132 * s + Math.sin(k * Math.PI / 4 + Math.PI / 8) * 22 * s]); poly(P, '#c0392b', 1.8 * s); } else if (kind === 'warn') { poly([[x, y - 160 * s], [x + 24 * s, y - 120 * s], [x - 24 * s, y - 120 * s]], '#e8c13a', 1.8 * s); line([[x, y - 148 * s], [x, y - 132 * s]], 3 * s, INK); circle(x, y - 126 * s, 1.6 * s, INK, 0); } else box(x - 30 * s, y - 150 * s, 60 * s, 30 * s, '#2e6b45', 1.8 * s, 2); }
function suitcase(x, y, s = 1, col = '#6b3a2a') { box(x, y - 26 * s, 56 * s, 26 * s, col, 1.8 * s, 3 * s); box(x + 20 * s, y - 31 * s, 16 * s, 6 * s, '#222', 1.2 * s, 2); }
// ---------- indoor detail ----------
function wallClock(x, y, r = 34, t = 0) { circle(x, y, r, '#f4f1e8', 3); circle(x, y, r * 0.86, null, 1.2); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; line([[x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72], [x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82]], 2, INK); }
  const hand = (a, L, w, c = INK) => line([[x, y], [x + Math.sin(a) * L, y - Math.cos(a) * L]], w, c); hand(2.1, r * 0.45, 4); hand(5.2, r * 0.65, 3); hand(t * Math.PI * 2 / 60 * 6 + 1, r * 0.75, 1.4, '#c0392b'); circle(x, y, 3, INK, 0); }
function poster(x, y, w, h, kind = 'safety', rot = 0) { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.translate(-w / 2, -h / 2); box(0, 0, w, h, '#efe9d8', 2, 1);
  if (kind === 'safety') { box(w * 0.08, h * 0.06, w * 0.84, h * 0.2, '#2f7a4a', 0, 1); poly([[w / 2, h * 0.34], [w * 0.7, h * 0.66], [w * 0.3, h * 0.66]], '#e8c13a', 1.6); line([[w / 2, h * 0.43], [w / 2, h * 0.55]], 3, INK); for (let k = 0; k < 3; k++) line([[w * 0.15, h * (0.75 + k * 0.07)], [w * 0.85, h * (0.75 + k * 0.07)]], 1.2, 'rgba(0,0,0,.4)'); }
  else if (kind === 'calendar') { box(w * 0.08, h * 0.05, w * 0.84, h * 0.4, '#7a9ab0', 1.2, 1); poly([[w * 0.08, h * 0.45], [w * 0.4, h * 0.2], [w * 0.6, h * 0.35], [w * 0.92, h * 0.12], [w * 0.92, h * 0.45]], '#5a7a52', 0); for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) box(w * (0.1 + c * 0.14), h * (0.52 + r * 0.11), w * 0.1, h * 0.08, (r * 6 + c) < 17 ? '#e7dfcf' : '#fff', 0.8, 0); for (let k = 0; k < 17; k++) line([[w * (0.1 + (k % 6) * 0.14), h * (0.52 + Math.floor(k / 6) * 0.11)], [w * (0.2 + (k % 6) * 0.14), h * (0.6 + Math.floor(k / 6) * 0.11)]], 1.2, '#b03a2a'); }
  else if (kind === 'map') { box(w * 0.06, h * 0.06, w * 0.88, h * 0.88, '#e4dcc0', 1, 1); line([[w * 0.1, h * 0.7], [w * 0.4, h * 0.5], [w * 0.6, h * 0.55], [w * 0.9, h * 0.25]], 3, '#c84a3a'); line([[w * 0.2, h * 0.1], [w * 0.3, h * 0.9]], 2, '#7a9ab0'); circle(w * 0.6, h * 0.55, 5, '#c84a3a', 1); }
  else { for (let k = 0; k < 6; k++) line([[w * 0.12, h * (0.15 + k * 0.12)], [w * (0.5 + 0.35 * ((k * 7) % 3) / 2), h * (0.15 + k * 0.12)]], 1.6, 'rgba(0,0,0,.45)'); }
  circle(w / 2, 4, 3, '#c0392b', 1); g.restore(); }
function wallCrack(x, y, s = 1) { line([[x, y], [x + 14 * s, y + 22 * s], [x + 8 * s, y + 44 * s], [x + 20 * s, y + 70 * s]], 1.6 * s, 'rgba(30,26,22,.6)'); line([[x + 8 * s, y + 44 * s], [x - 8 * s, y + 58 * s]], 1.2 * s, 'rgba(30,26,22,.5)'); }
function wallStain(x, y, w, h) { g.save(); g.globalAlpha = 0.14; ellipse(x, y, w, h, '#5a4a32', 0); g.globalAlpha = 0.1; ellipse(x + w * 0.2, y + h * 0.5, w * 0.6, h * 0.9, '#3a2e20', 0); g.restore(); }
function extinguisher(x, y, s = 1) { box(x - 6 * s, y - 120 * s, 50 * s, 10 * s, '#7a7e82', 1.6 * s, 1); box(x, y - 104 * s, 38 * s, 96 * s, '#c0392b', 2.2 * s, 12 * s); box(x + 8 * s, y - 118 * s, 20 * s, 14 * s, '#2a2a2a', 1.6 * s, 2); box(x + 6 * s, y - 70 * s, 26 * s, 26 * s, '#efe9d8', 1.2 * s, 1); line([[x + 28 * s, y - 112 * s], [x + 50 * s, y - 96 * s], [x + 44 * s, y - 60 * s]], 3 * s, INK); }
function switchPlate(x, y, s = 1) { box(x, y, 22 * s, 34 * s, '#ece8dc', 1.6 * s, 2); box(x + 7 * s, y + 10 * s, 8 * s, 14 * s, '#d8d2c2', 1.2 * s, 1); }
function wallPipe(x0, x1, y, w = 10, col = '#8c9196') { line([[x0, y], [x1, y]], w + 3, INK); line([[x0, y], [x1, y]], w, col); for (let x = x0 + 60; x < x1; x += 180) box(x - 6, y - w / 2 - 4, 12, w + 8, '#6c7176', 1.4, 1); }
function floorBits(sd, n, x0, x1, y0, y1, kinds = ['paper', 'paper', 'can', 'oil'], avoid = []) { junk(sd, n, x0, x1, y0, y1, kinds, avoid, 0.9); }
function flies(t, x, y, n = 4) { for (let i = 0; i < n; i++) { const a = t * (3 + i) + i * 2, px = x + Math.cos(a) * (20 + i * 6), py = y + Math.sin(a * 1.3) * (12 + i * 3); circle(px, py, 2.2, '#1b1714', 0); } }
function dustMotes(t, x0, x1, y0, y1, n = 26, sd = 9) { withSeed(sd, () => { g.save(); g.globalCompositeOperation = 'screen'; for (let i = 0; i < n; i++) { const x = rr(x0, x1) + Math.sin(t * 0.6 + i) * 14, y = y0 + ((rr(0, 1) * (y1 - y0) - t * 8 * (0.5 + R())) % (y1 - y0) + (y1 - y0)) % (y1 - y0); g.globalAlpha = 0.35 + 0.3 * Math.sin(t * 2 + i); circle(x, y, rr(1.2, 2.6), '#fff4d8', 0); } g.restore(); }); }
// ---------- detail layers: DETAIL = [{after, draw|live, depth?}] from details.py ----------
if (typeof motionShot === 'function') { const _motionShot = motionShot; motionShot = function (spec) {
  spec.layers.forEach((l, i) => { if (!l.seed) l.seed = 11 + i; }); // keep each approved layer's random sequence
  if (typeof DETAIL !== 'undefined') DETAIL.forEach((d, k) => { const i = spec.layers.findIndex(l => l.name === d.after), at = i < 0 ? 0 : i + 1;
    spec.layers.splice(at, 0, { name: 'detail' + k, seed: 700 + k, depth: d.depth ?? (spec.layers[Math.max(0, i)] || {}).depth ?? 0.3, ...(d.draw ? { draw: d.draw } : {}), ...(d.live ? { live: d.live } : {}) }); });
  return _motionShot(spec); }; }
// a sheet of paper tumbling along the ground in the wind (live)
function blowingPaper(t, x0, y, vx = 90, s = 1, ph = 0) { const x = ((x0 + vx * t) % (W + 200) + W + 200) % (W + 200) - 100, hop = Math.abs(Math.sin(t * 2.4 + ph)) * 26 * s;
  g.save(); g.translate(x, y - hop); g.rotate(Math.sin(t * 3 + ph) * 0.8); g.transform(1, 0, 0, 0.35 + 0.65 * Math.abs(Math.cos(t * 2 + ph)), 0, 0); box(-14 * s, -18 * s, 28 * s, 36 * s, '#ece8dc', 1.2 * s, 1); for (let k = 0; k < 4; k++) line([[-9 * s, -10 * s + k * 7 * s], [9 * s, -10 * s + k * 7 * s]], 1 * s, 'rgba(0,0,0,.35)'); g.restore();
  g.save(); g.globalAlpha = 0.18; ellipse(x, y + 2, 14 * s, 3 * s, '#000', 0); g.restore(); }
function hazardStripe(x, y, w, h) { box(x, y, w, h, '#e8b923', 2, 2); within(() => rrect(x, y, w, h, 2), () => { for (let k = -h; k < w; k += 28) poly([[x + k, y + h], [x + k + 14, y + h], [x + k + 14 + h, y], [x + k + h, y]], '#1d1d1d', 0); }); box(x, y, w, h, 'rgba(0,0,0,0)', 2, 2); }
function label(x, y, w, h, txt, bg = '#efe9d8', fg = '#1d1d1d', size = 16) { box(x, y, w, h, bg, 1.8, 2); g.fillStyle = fg; g.font = `800 ${size}px Inter`; g.textAlign = 'center'; g.fillText(txt, x + w / 2, y + h / 2 + size * 0.36); g.textAlign = 'left'; }
function candle(t, x, y, s = 1) { box(x - 12 * s, y - 60 * s, 24 * s, 60 * s, '#efe6c8', 1.8 * s, 3 * s); ellipse(x, y, 30 * s, 8 * s, '#8a8f94', 1.6 * s); line([[x, y - 60 * s], [x, y - 68 * s]], 2 * s, INK);
  const f = 1 + 0.15 * Math.sin(t * 13) + 0.1 * Math.sin(t * 7.3); g.save(); g.translate(x, y - 70 * s); g.scale(1, f); g.beginPath(); g.moveTo(0, -22 * s); g.quadraticCurveTo(9 * s, -4 * s, 0, 4 * s); g.quadraticCurveTo(-9 * s, -4 * s, 0, -22 * s); g.fillStyle = '#ffcf5a'; g.fill(); g.restore(); glow(x, y - 76 * s, 160 * s * f, 0.45, '255,200,110'); }
function ventBox(x, y, s = 1) { box(x, y - 70 * s, 60 * s, 70 * s, '#8c9196', 2 * s, 2); for (let k = 1; k < 5; k++) line([[x + 6 * s, y - 70 * s + k * 13 * s], [x + 54 * s, y - 70 * s + k * 13 * s]], 1.6 * s, '#5a5e62'); box(x - 6 * s, y - 80 * s, 72 * s, 12 * s, '#7a7e82', 2 * s, 2); }
function aerial(x, y, s = 1) { line([[x, y], [x, y - 220 * s]], 4 * s, '#5a5e62'); for (const [h, w] of [[200, 70], [170, 55], [140, 40]]) line([[x - w * s, y - h * s], [x + w * s, y - h * s]], 3 * s, '#5a5e62'); }
function airFreshener(t, x, y, s = 1) { const a = Math.sin(t * 2.2) * 0.25; g.save(); g.translate(x, y); g.rotate(a); line([[0, 0], [0, 60 * s]], 1.6 * s, '#d8d2c2'); poly([[0, 58 * s], [26 * s, 100 * s], [12 * s, 100 * s], [30 * s, 132 * s], [-30 * s, 132 * s], [-12 * s, 100 * s], [-26 * s, 100 * s]], '#3f8a4a', 2 * s); g.restore(); }
function bolts(sd, n, x0, x1, y0, y1, s = 1) { withSeed(sd, () => { for (let i = 0; i < n; i++) { const x = rr(x0, x1), y = rr(y0, y1); circle(x, y, 6 * s, '#8c9196', 1.4 * s); circle(x, y, 2.4 * s, '#5a5e62', 0); } }); }
function toolbox(x, y, s = 1, col = '#c0392b') { box(x, y - 60 * s, 130 * s, 60 * s, col, 2.2 * s, 4 * s); box(x, y - 60 * s, 130 * s, 16 * s, '#a52f22', 2 * s, 4 * s); box(x + 45 * s, y - 76 * s, 40 * s, 12 * s, '#2a2a2a', 1.6 * s, 3 * s); box(x + 58 * s, y - 46 * s, 14 * s, 10 * s, '#d8d2c2', 1.2 * s, 2); }
