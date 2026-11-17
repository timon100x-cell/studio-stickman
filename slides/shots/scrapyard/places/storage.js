function grimeStreaks(x0, y0, x1, y1, n) {
  for (let i = 0; i < n; i++) { const x = rr(x0, x1), y = rr(y0, y1 - 80), L = rr(20, 70); const gr = g.createLinearGradient(0, y, 0, y + L); gr.addColorStop(0, 'rgba(70,55,35,.25)'); gr.addColorStop(1, 'rgba(70,55,35,0)'); g.fillStyle = gr; g.fillRect(x, y, rr(2, 6), L); }
}
// World base: the storage room. Small and dim, grey metal shelves with boxes, tools, chains and paint cans,
// one bare bulb, a big shape under a green tarp at the back (the welder). Seen from the doorway.
const BW = [470, 210, 1450, 760];
const wallC = '#a9a294', wallS = '#958d7d';
const topY = (x, side) => side < 0 ? BW[1] * x / BW[0] : BW[1] * (W - x) / (W - BW[2]);
const botY = (x, side) => side < 0 ? H - (H - BW[3]) * x / BW[0] : H - (H - BW[3]) * (W - x) / (W - BW[2]);
const onWall = (x, f, side) => topY(x, side) + f * (botY(x, side) - topY(x, side));
const depth = (x, side) => (botY(x, side) - topY(x, side)) / H;
function shell() {
  poly([[0, 0], [W, 0], [BW[2], BW[1]], [BW[0], BW[1]]], '#8f897d', 2.4);
  poly([[0, 0], [BW[0], BW[1]], [BW[0], BW[3]], [0, H]], wallS, 2.4);
  poly([[W, 0], [BW[2], BW[1]], [BW[2], BW[3]], [W, H]], wallS, 2.4);
  box(BW[0], BW[1], BW[2] - BW[0], BW[3] - BW[1], wallC, 2.4, 0);
  // block wall on the back
  within(() => rrect(BW[0], BW[1], BW[2] - BW[0], BW[3] - BW[1], 0), () => {
    for (let y = BW[1], r = 0; y < BW[3]; y += 46, r++) { line([[BW[0], y], [BW[2], y]], 1.4, 'rgba(60,55,45,.4)'); for (let x = BW[0] + (r % 2) * 50; x < BW[2]; x += 100) line([[x, y], [x, y + 46]], 1.4, 'rgba(60,55,45,.4)'); }
    speckle(BW[0], BW[1], BW[2], BW[3], 900, ['#8e8574', '#6b5a40', '#c9c2b2'], 0.8, 4, 0.35);
    grimeStreaks(BW[0], BW[1], BW[2], BW[3], 40);
  });
  for (const side of [-1, 1]) within(() => { g.beginPath(); if (side < 0) { g.moveTo(0, 0); g.lineTo(BW[0], BW[1]); g.lineTo(BW[0], BW[3]); g.lineTo(0, H); } else { g.moveTo(W, 0); g.lineTo(BW[2], BW[1]); g.lineTo(BW[2], BW[3]); g.lineTo(W, H); } g.closePath(); }, () => {
    speckle(0, 0, W, H, 700, ['#8e8574', '#7a705e', '#c9c2b2', '#6b5a40'], 0.8, 4, 0.3); grimeStreaks(0, 0, W, H, 30);
  });
  poly([[0, H], [BW[0], BW[3]], [BW[2], BW[3]], [W, H]], '#7d7a72', 2.4);
  within(() => { g.beginPath(); g.moveTo(0, H); g.lineTo(BW[0], BW[3]); g.lineTo(BW[2], BW[3]); g.lineTo(W, H); g.closePath(); }, () => {
    shadeGrad(0, BW[3], 0, H, [[0, '#7a776f'], [1, '#5d5a54']]);
    speckle(0, BW[3], W, H, 2000, ['#5e5b55', '#a3a097', '#4d4a45', '#7a6a55'], 0.6, 3, 0.45);
    g.save(); for (let i = 0; i < 12; i++) { g.globalAlpha = rr(0.08, 0.18); ellipse(rr(400, 1500), rr(800, 1060), rr(40, 140), rr(8, 22), '#2a2018', 0); } g.restore();
  });
  line([[BW[0], BW[3]], [BW[2], BW[3]]], 3);
}
// a perspective shelf unit on a side wall: x0..x1 along the wall, n shelves
function sideShelves(x0, x1, side, n, fill) {
  const up = (x) => { const a = onWall(x, 0.08, side), b = onWall(x, 1.0, side); line([[x, a], [x, b]], 8 * depth(x, side), INK); line([[x, a], [x, b]], 5 * depth(x, side), '#8d9196'); };
  up(x0);
  for (let i = 0; i < n; i++) {
    const f = 0.12 + i * (0.86 / n);
    // items standing on this shelf (drawn before the board front so they sit on it)
    const steps = 5;
    for (let k = 0; k < steps; k++) {
      const xa = x0 + (x1 - x0) * (k + 0.1) / steps, xb = x0 + (x1 - x0) * (k + 0.85) / steps, d = depth((xa + xb) / 2, side);
      const yb = onWall((xa + xb) / 2, f + 0.86 / n - 0.02, side), hh = (0.86 / n) * (botY(xa, side) - topY(xa, side)) * rr(0.45, 0.8);
      fill(xa, xb, yb, hh, d, i, k);
    }
    const ya0 = onWall(x0, f + 0.86 / n, side), ya1 = onWall(x1, f + 0.86 / n, side), t = 14;
    poly([[x0, ya0], [x1, ya1], [x1, ya1 + t * depth(x1, side)], [x0, ya0 + t * depth(x0, side)]], '#7d8285', 2);
  }
  up(x1);
}
function shelfItem(xa, xb, yb, hh, d, i, k) {
  const w = Math.abs(xb - xa), x = Math.min(xa, xb), kind = (i * 7 + k * 3) % 6;
  if (kind === 0 || kind === 3) { box(x, yb - hh, w, hh, pick(['#b08a5a', '#a07a4c', '#c29a66']), 2 * d + 0.6, 1); line([[x, yb - hh * 0.6], [x + w, yb - hh * 0.6]], 1.2, 'rgba(0,0,0,.35)'); }
  else if (kind === 1) { for (let c = 0; c < 2; c++) { const cw = w * 0.42, cx = x + c * w * 0.5; box(cx, yb - hh * 0.8, cw, hh * 0.8, pick(['#c7c2b0', '#3b6a8a', '#b8352c', '#d9b43a']), 2 * d + 0.6, 2); ellipse(cx + cw / 2, yb - hh * 0.8, cw / 2, cw * 0.12, '#8d9196', 1.4 * d + 0.4); } }
  else if (kind === 2) { chain([x + w * 0.3, yb - hh * 1.1], [x + w * 0.35, yb]); chain([x + w * 0.6, yb - hh * 1.1], [x + w * 0.7, yb - hh * 0.1]); }
  else if (kind === 4) { box(x, yb - hh * 0.55, w, hh * 0.55, '#b33a2c', 2 * d + 0.6, 3); box(x + w * 0.35, yb - hh * 0.7, w * 0.3, hh * 0.15, '#333', 1.4, 2); } // red toolbox
  else { box(x + w * 0.1, yb - hh * 0.9, w * 0.35, hh * 0.9, '#6b8a4a', 2 * d + 0.6, 2); box(x + w * 0.5, yb - hh * 0.7, w * 0.4, hh * 0.7, '#e2dccb', 2 * d + 0.6, 2); }
}
function tarpShape(cx, by, w, h) {
  // big lumpy shape under a green tarp (the welder): two wheels and a handle poke out
  softShadow(cx, by + 4, w * 0.6, 18, 0.4);
  line([[cx + w * 0.45, by - h * 0.55], [cx + w * 0.62, by - h * 0.85]], 8, INK); line([[cx + w * 0.45, by - h * 0.55], [cx + w * 0.62, by - h * 0.85]], 4, '#555');
  const pts = []; const n = 16;
  for (let i = 0; i <= n; i++) { const t = i / n, x = cx - w / 2 + w * t, bump = Math.sin(t * Math.PI) * h * (0.86 + 0.14 * Math.sin(t * 9)); pts.push([x, by - bump * (t > 0.55 && t < 0.85 ? 0.9 : 1)]); }
  const tarp = [[cx - w / 2 - 20, by + 4], ...pts, [cx + w / 2 + 24, by + 4]];
  poly(tarp, '#4f7044', 2.8);
  within(() => { g.beginPath(); g.moveTo(...tarp[0]); for (const p of tarp) g.lineTo(...p); g.closePath(); }, () => {
    shadeGrad(cx - w / 2, 0, cx + w / 2, 0, [[0, 'rgba(255,250,210,.2)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.35)']]);
    for (let k = 0; k < 12; k++) { const x = cx - w / 2 + rr(0, w); line([[x, by - h], [x + rr(-30, 30), by]], rr(1.5, 3), 'rgba(20,35,15,.35)'); } // folds
    speckle(cx - w / 2, by - h, cx + w / 2, by, 300, ['#2f4528', '#7a8f5a'], 0.6, 3, 0.4);
  });
  circle(cx - w * 0.36, by - 30, 34, '#242221', 2.4); circle(cx - w * 0.36, by - 30, 15, '#8a8e91', 1.6); // a wheel pokes out
  poly([[cx - w * 0.5 - 20, by + 4], [cx - w * 0.3, by - 60], [cx - w * 0.22, by + 4]], '#4f7044', 2.4); // tarp edge over the wheel
  // tie-down rope
  line([[cx - w * 0.42, by - h * 0.2], [cx - w * 0.1, by - h * 0.82], [cx + w * 0.3, by - h * 0.7], [cx + w * 0.46, by - h * 0.15]], 3, '#c9b48a');
}
const STORAGE = {
  bg: () => {
    shell();
    // pegboard with tools on the back wall
    box(560, 300, 380, 230, '#b9935e', 2.4, 2);
    within(() => rrect(560, 300, 380, 230, 2), () => { for (let y = 312; y < 530; y += 18) for (let x = 572; x < 940; x += 18) circle(x, y, 1.6, '#6b4a2c', 0); });
    line([[600, 330], [600, 430]], 6, '#555'); circle(600, 322, 14, null, 5); // wrench
    box(650, 330, 18, 90, '#8a5a2e', 2, 2); box(632, 320, 54, 22, '#555', 2, 2); // hammer
    line([[720, 330], [740, 450]], 5, '#555'); line([[740, 330], [720, 450]], 5, '#555'); circle(730, 440, 10, '#b8352c', 2); // pliers
    for (let k = 0; k < 5; k++) box(790 + k * 26, 340, 12, 70 - k * 8, pick(['#d9b43a', '#b8352c', '#3b6a8a']), 1.6, 2); // screwdrivers
    chain([880, 320], [880, 480]); chain([900, 320], [920, 500]);
    // big red padlock-yellow shelf sign
    box(1180, 300, 150, 60, '#e2c24a', 2.2, 2); g.fillStyle = INK; g.font = '900 22px Inter'; g.fillText('NO SMOKING', 1190, 338);
    tarpShape(1080, 770, 600, 310);
    sideShelves(30, 400, -1, 4, shelfItem);
    sideShelves(1890, 1520, 1, 4, shelfItem);
  },
  mid: () => {
    // paint cans and a coiled hose on the floor
    for (const [x, y, c] of [[560, 860, '#3b6a8a'], [620, 875, '#c7c2b0'], [590, 905, '#b8352c']]) { box(x, y - 60, 50, 60, c, 2.2, 3); ellipse(x + 25, y - 60, 25, 7, '#8d9196', 1.8); }
    // stacked boxes + a bucket by the right shelf
    box(1280, 860, 170, 130, '#b08a5a', 2.6, 1); box(1300, 740, 140, 120, '#a07a4c', 2.6, 1); line([[1280, 900], [1450, 900]], 1.6, 'rgba(0,0,0,.4)'); line([[1300, 780], [1440, 780]], 1.6, 'rgba(0,0,0,.4)');
    box(420, 930, 90, 100, '#9aa2a6', 2.6, 6); ellipse(465, 930, 45, 10, '#5d6468', 2.2);
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(1620 - k * 3, 990 - k * 8, 90, 26, 0, 0, 7); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#2f7a3a'; g.stroke(); }
  },
  fg: () => {
    // doorframe we look through
    poly([[0, 0], [70, 0], [70, H], [0, H]], '#5f5c55', 3); poly([[W, 0], [W - 70, 0], [W - 70, H], [W, H]], '#5f5c55', 3);
    within(() => { g.beginPath(); g.rect(0, 0, 70, H); g.rect(W - 70, 0, 70, H); }, () => { speckle(0, 0, W, H, 600, ['#3a3835', '#7a776f'], 0.6, 3, 0.4); shadeGrad(0, 0, W, 0, [[0, 'rgba(0,0,0,.4)'], [0.08, 'rgba(0,0,0,.1)'], [0.92, 'rgba(0,0,0,.1)'], [1, 'rgba(0,0,0,.4)']]); });
    box(-10, -10, W + 20, 46, '#5f5c55', 3, 0);
  },
  grade: () => {
  // dim: one bare bulb
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(160,150,134)'; g.fillRect(0, 0, W, H);
  const dk = g.createRadialGradient(960, 260, 100, 960, 400, 1100); dk.addColorStop(0, 'rgba(255,255,255,1)'); dk.addColorStop(1, 'rgba(105,98,90,1)'); g.fillStyle = dk; g.fillRect(0, 0, W, H); g.restore();
  line([[960, 60], [960, 190]], 2.4); box(950, 186, 20, 18, '#555', 1.6, 2); circle(960, 216, 18, '#fff4c8', 2);
  glow(960, 216, 520, 0.42, '255,214,150'); glow(960, 216, 90, 0.8, '255,240,200');
  // light falling in through the door behind us
  g.save(); g.globalCompositeOperation = 'screen'; const dl = g.createLinearGradient(0, H, 0, 700); dl.addColorStop(0, 'rgba(255,240,210,.10)'); dl.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = dl; poly([[300, H], [1620, H], [1300, 760], [620, 760]], dl, 0); g.restore();
  const vg = g.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, H * 1.05); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,6,0,.5)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  grain(14);
}};
