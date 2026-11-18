// Scrapyard office, inside (single storey). Steff by the desk, looking at the grey storage door at the back.
// Room box in simple one-point perspective: back wall rectangle, side walls, ceiling and floor as trapezoids.
const BW = [380, 150, 1540, 700]; // back wall x0,y0,x1,y1
const wall = '#b9b2a2', wallD = '#a39b8a', floor = '#8e8a82';

function room() {
  // ceiling
  poly([[0, 0], [W, 0], [BW[2], BW[1]], [BW[0], BW[1]]], '#9c968a', 2.4);
  within(() => { g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(BW[2], BW[1]); g.lineTo(BW[0], BW[1]); g.closePath(); }, () => {
    for (let i = 0; i <= 8; i++) { const t = i / 8; line([[BW[0] + (BW[2] - BW[0]) * t, BW[1]], [W * t, 0]], 1.4, 'rgba(60,55,45,.45)'); } // ceiling tile rows
    for (let i = 1; i < 4; i++) { const t = i / 4, y = BW[1] * t; line([[BW[0] * (1 - t), BW[1] * (1 - t)], [W - (W - BW[2]) * (1 - t), BW[1] * (1 - t)]], 1.4, 'rgba(60,55,45,.45)'); }
    speckle(0, 0, W, BW[1], 300, ['#6d6556', '#8a6a3a'], 1, 5, 0.25);
  });
  // fluorescent tube lights
  for (const [x0, y0, x1, y1] of [[640, 70, 900, 70], [1020, 70, 1280, 70]]) { box(x0, y0 - 9, x1 - x0, 18, '#e9e6da', 2, 3); box(x0 + 8, y0 - 4, x1 - x0 - 16, 8, '#fffbe6', 1, 3); }
  // left wall
  poly([[0, 0], [BW[0], BW[1]], [BW[0], BW[3]], [0, H]], wallD, 2.4);
  // right wall
  poly([[W, 0], [BW[2], BW[1]], [BW[2], BW[3]], [W, H]], wallD, 2.4);
  // back wall
  box(BW[0], BW[1], BW[2] - BW[0], BW[3] - BW[1], wall, 2.4, 0);
  for (const [clip, gx] of [[() => { g.beginPath(); g.moveTo(0, 0); g.lineTo(BW[0], BW[1]); g.lineTo(BW[0], BW[3]); g.lineTo(0, H); g.closePath(); }, 1], [() => { g.beginPath(); g.moveTo(W, 0); g.lineTo(BW[2], BW[1]); g.lineTo(BW[2], BW[3]); g.lineTo(W, H); g.closePath(); }, -1], [() => rrect(BW[0], BW[1], BW[2] - BW[0], BW[3] - BW[1], 0), 0]])
    within(clip, () => {
      speckle(0, 0, W, H, 900, ['#8e8574', '#7a705e', '#c9c2b2', '#6b5a40'], 0.8, 4, 0.35);
      grimeStreaks(0, BW[1], W, BW[3], 60);
      shadeGrad(0, BW[3] - 90, 0, BW[3] + 300, [[0, 'rgba(60,45,30,0)'], [1, 'rgba(60,45,30,.35)']]); // dirty lower wall
      if (gx === -1) shadeGrad(BW[2], 0, W, 0, [[0, 'rgba(0,0,0,.05)'], [1, 'rgba(0,0,0,.22)']]);
    });
  // floor
  poly([[0, H], [BW[0], BW[3]], [BW[2], BW[3]], [W, H]], floor, 2.4);
  within(() => { g.beginPath(); g.moveTo(0, H); g.lineTo(BW[0], BW[3]); g.lineTo(BW[2], BW[3]); g.lineTo(W, H); g.closePath(); }, () => {
    shadeGrad(0, BW[3], 0, H, [[0, '#8f8b82'], [1, '#6d6a63']]);
    speckle(0, BW[3], W, H, 2500, ['#5e5b55', '#a3a097', '#4d4a45', '#7a6a55'], 0.6, 3, 0.45);
    g.save(); for (let i = 0; i < 18; i++) { g.globalAlpha = rr(0.06, 0.16); ellipse(rr(200, 1700), rr(740, 1060), rr(40, 160), rr(8, 26), '#3a3026', 0); } g.restore();
    line([[520, 1080], [610, 960], [590, 900], [660, 820]], 1.5, 'rgba(30,25,20,.6)'); // cracks
    line([[1380, 1080], [1330, 990], [1360, 930]], 1.5, 'rgba(30,25,20,.6)');
    for (let i = 0; i <= 6; i++) { const t = i / 6; line([[BW[0] + (BW[2] - BW[0]) * t, BW[3]], [W * t, H]], 1, 'rgba(40,35,30,.18)'); } // slab joints
  });
  // skirting line
  line([[BW[0], BW[3]], [BW[2], BW[3]]], 3);
  // lived-in detail (Nov 18): clock, calendar, switch, extinguisher, a plant and a bin
  if (typeof withSeed === 'function') withSeed(61, () => { // lib.js detail kit (the older office_inside page has its own clock)
    wallClock(905, 300, 36, 0); poster(392, 300, 66, 100, 'calendar'); switchPlate(1236, 470, 1.2);
    extinguisher(1650, 860, 1.5); label(1615, 560, 110, 40, 'EXIT  →', '#2f7a4a', '#fff', 15);
    // plant in the corner
    poly([[1490, 760], [1550, 760], [1540, 700], [1500, 700]], '#8a4a2a', 2); for (let k = 0; k < 9; k++) { const a = -2.6 + k * 0.33; ellipse(1520 + Math.cos(a) * 34, 680 + Math.sin(a) * 40, 22, 9, k % 2 ? '#4f7a3a' : '#5f8a44', 1.6, a); }
    paper(1180, 1000, 2, 0.4); paper(300, 960, 1.8, -0.7);
  });
}
function grimeStreaks(x0, y0, x1, y1, n) {
  for (let i = 0; i < n; i++) { const x = rr(x0, x1), y = rr(y0, y1 - 80), L = rr(20, 70); const gr = g.createLinearGradient(0, y, 0, y + L); gr.addColorStop(0, 'rgba(70,55,35,.25)'); gr.addColorStop(1, 'rgba(70,55,35,0)'); g.fillStyle = gr; g.fillRect(x, y, rr(2, 6), L); }
}
function windowYard(x, y, w, h) {
  box(x - 10, y - 10, w + 20, h + 20, '#7d786c', 2.4, 2);
  // the yard outside: sky, scrap piles, crane arm
  within(() => rrect(x, y, w, h, 1), () => {
    shadeGrad(0, y, 0, y + h, [[0, '#7fb0dc'], [1, '#d6e4e8']]);
    g.save(); g.translate(x, y + h * 0.15); g.scale(0.32, 0.32);
    pine(200, 520, 70, '#3d5a45'); pine(260, 520, 80, '#35503d'); pine(900, 520, 80, '#3d5a45');
    scrapPile(300, 640, 760, 260, 500); scrapPile(1100, 660, 900, 300, 600);
    arm([700, 700], [500, 200], 30, 24);
    g.restore();
    g.fillStyle = '#8b7b62'; g.fillRect(x, y + h * 0.82, w, h);
    // dusty glass
    shadeGrad(x, y, x + w, y + h, [[0, 'rgba(255,255,255,.25)'], [0.4, 'rgba(255,255,255,0)'], [1, 'rgba(120,100,70,.25)']]);
    speckle(x, y, x + w, y + h, 260, ['#a49a86', '#d6cfbf'], 0.6, 2, 0.4);
    // blinds, half up, a few bent slats
    for (let k = 0; k < 9; k++) { const yy = y + k * 13, bent = k === 6 ? 8 : 0; poly([[x, yy], [x + w, yy + bent], [x + w, yy + 9 + bent], [x, yy + 9]], '#ddd8c8', 1.4); }
  });
  line([[x + w / 2, y], [x + w / 2, y + h]], 3, '#5d594f');
  line([[x - 14, y + h + 10], [x + w + 14, y + h + 10]], 5, '#6b665a'); // sill
}
function doorway(x, y, w, h) {
  // opening to the small break room: dim, vending machine glowing
  box(x - 12, y - 12, w + 24, h + 12, '#8c8576', 2.4, 1);
  box(x, y, w, h, '#5a554c', 2.2, 0);
  within(() => rrect(x, y, w, h, 0), () => {
    g.fillStyle = '#4a463f'; g.fillRect(x, y + h * 0.78, w, h);
    box(x + w * 0.42, y + h * 0.18, w * 0.42, h * 0.66, '#9b2a26', 2, 3); // vending machine
    box(x + w * 0.47, y + h * 0.24, w * 0.24, h * 0.42, '#f2e6b4', 1.6, 2);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) box(x + w * 0.49 + c * w * 0.07, y + h * 0.27 + r * h * 0.09, w * 0.05, h * 0.06, pick(['#c84', '#48a', '#a33', '#6a4', '#dc4']), 0.8, 1);
    box(x + w * 0.74, y + h * 0.3, w * 0.06, h * 0.12, '#333', 1.2, 1);
    g.save(); g.globalCompositeOperation = 'screen'; const gl = g.createRadialGradient(x + w * 0.6, y + h * 0.45, 5, x + w * 0.6, y + h * 0.45, w * 0.9); gl.addColorStop(0, 'rgba(255,230,170,.35)'); gl.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = gl; g.fillRect(x, y, w, h); g.restore();
    box(x + 6, y + h * 0.5, w * 0.3, h * 0.08, '#6b5134', 1.6, 1); line([[x + 14, y + h * 0.58], [x + 14, y + h * 0.78]], 3); // small table
    shadeGrad(x, 0, x + w, 0, [[0, 'rgba(0,0,0,.35)'], [0.3, 'rgba(0,0,0,0)']]);
  });
}
function steelDoor(x, y, w, h) {
  box(x - 10, y - 10, w + 20, h + 10, '#6d6a62', 2.4, 1);
  box(x, y, w, h, '#7d8285', 2.4, 1);
  within(() => rrect(x, y, w, h, 1), () => { shadeGrad(x, 0, x + w, 0, [[0, 'rgba(255,255,255,.15)'], [1, 'rgba(0,0,0,.25)']]); speckle(x, y, x + w, y + h, 200, ['#5a5e60', '#8a5a30'], 0.6, 3, 0.4); });
  box(x + w * 0.3, y + h * 0.12, w * 0.4, h * 0.18, '#3c474e', 2, 1); // wired glass
  within(() => rrect(x + w * 0.3, y + h * 0.12, w * 0.4, h * 0.18, 1), () => { for (let k = -60; k < 120; k += 9) { line([[x + w * 0.3 + k, y + h * 0.12], [x + w * 0.3 + k + 40, y + h * 0.3]], 1, 'rgba(200,200,200,.5)'); line([[x + w * 0.3 + k + 40, y + h * 0.12], [x + w * 0.3 + k, y + h * 0.3]], 1, 'rgba(200,200,200,.5)'); } });
  box(x + w * 0.8, y + h * 0.5, 12, 30, '#c9b46a', 1.6, 2); // handle
  box(x + 6, y + h * 0.7, w - 12, 4, '#5d6164', 1, 0); box(x + 6, y + h * 0.85, w - 12, 4, '#5d6164', 1, 0);
  g.save(); g.globalAlpha = 0.25; box(x - 6, y + h, w + 20, 8, '#000', 0, 2); g.restore();
}
function filingCabinet(x, y, w, h, skew) {
  // on the left wall: front face + a slim side
  poly([[x, y], [x + w, y + skew], [x + w, y + h + skew * 0.4], [x, y + h]], '#8a8f84', 2.4);
  for (let i = 0; i < 4; i++) { const yy = y + 14 + i * (h - 20) / 4, yy2 = yy + (h - 30) / 4 - 10; poly([[x + 10, yy + skew * 0.1], [x + w - 10, yy + skew * 0.8], [x + w - 10, yy2 + skew * 0.8], [x + 10, yy2 + skew * 0.1]], '#9aa094', 1.6); box(x + w / 2 - 14, (yy + yy2) / 2 + skew * 0.45 - 3, 28, 7, '#4a4c48', 1.2, 2); }
  within(() => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + skew); g.lineTo(x + w, y + h + skew * 0.4); g.lineTo(x, y + h); g.closePath(); }, () => { speckle(x, y, x + w, y + h + skew, 140, ['#5a5e55', '#8a5a30'], 0.6, 3, 0.4); shadeGrad(0, y, 0, y + h, [[0, 'rgba(255,255,255,.12)'], [1, 'rgba(0,0,0,.2)']]); });
  // papers + box on top
  poly([[x + 6, y - 2], [x + w - 4, y + skew - 4], [x + w + 20, y + skew + 2], [x + 30, y + 4]], '#efeadb', 1.4);
  box(x + 30, y - 46 + skew * 0.3, 90, 46, '#b08a5a', 2, 1); line([[x + 30, y - 30 + skew * 0.3], [x + 120, y - 30 + skew * 0.3]], 1.2, 'rgba(0,0,0,.4)');
}
function desk(x, y, w, d, h) {
  // desk top as a slanted plane (front edge at y, back edge higher), drawers on the right
  const top = [[x, y], [x + w, y], [x + w - 40, y - d], [x + 60, y - d]];
  // legs + drawer block
  box(x + 10, y, 18, h, '#5e4630', 2, 1);
  box(x + w - 190, y, 180, h, '#7a5b3c', 2.4, 1);
  for (let i = 0; i < 3; i++) { box(x + w - 180, y + 12 + i * (h - 20) / 3, 160, (h - 20) / 3 - 10, '#8a6a48', 1.6, 2); box(x + w - 120, y + 12 + i * (h - 20) / 3 + ((h - 20) / 3 - 10) / 2 - 3, 40, 6, '#3a2a1c', 1, 2); }
  within(() => rrect(x + w - 190, y, 180, h, 1), () => shadeGrad(0, y, 0, y + h, [[0, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,.05)']]));
  poly(top, '#9a7550', 2.6);
  within(() => { g.beginPath(); g.moveTo(...top[0]); for (const p of top) g.lineTo(...p); g.closePath(); }, () => { for (let k = 0; k < 9; k++) line([[x, y - k * d / 9], [x + w, y - k * d / 9 - 3]], 1, 'rgba(70,45,25,.35)'); speckle(x, y - d, x + w, y, 220, ['#6b4a2c', '#c9a77a'], 0.6, 2.4, 0.35); });
  box(x, y, w, 16, '#7d5c3c', 2.4, 1); // front edge
  g.save(); g.globalAlpha = 0.3; poly([[x + 20, y + h + 4], [x + w + 30, y + h + 4], [x + w + 60, y + h + 22], [x + 40, y + h + 22]], '#1d140c', 0); g.restore();
}
function crt(x, y) {
  // old beige computer monitor + keyboard
  poly([[x, y], [x + 150, y - 6], [x + 158, y + 118], [x + 6, y + 124]], '#d9d1b8', 2.6);
  poly([[x + 150, y - 6], [x + 200, y + 20], [x + 196, y + 104], [x + 158, y + 118]], '#b8af95', 2.4);
  poly([[x + 18, y + 14], [x + 136, y + 10], [x + 140, y + 98], [x + 22, y + 102]], '#2f4038', 2.2);
  within(() => { g.beginPath(); g.moveTo(x + 18, y + 14); g.lineTo(x + 136, y + 10); g.lineTo(x + 140, y + 98); g.lineTo(x + 22, y + 102); g.closePath(); }, () => {
    shadeGrad(x, y, x + 140, y + 100, [[0, 'rgba(160,230,180,.35)'], [0.5, 'rgba(160,230,180,.05)']]);
    for (let k = 0; k < 4; k++) line([[x + 34, y + 30 + k * 12], [x + 34 + rr(40, 90), y + 30 + k * 12]], 2.4, 'rgba(150,240,170,.75)');
  });
  box(x + 50, y + 122, 60, 14, '#c4bba2', 2, 2);
  poly([[x - 20, y + 158], [x + 150, y + 154], [x + 170, y + 176], [x - 30, y + 182]], '#d3cbb2', 2.2);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) box(x - 14 + c * 14 + r * 3, y + 160 + r * 6, 10, 4, '#b4ab92', 0.6, 1);
}
function corkboard(x, y, w, h) {
  poly([[x, y], [x + w, y + 20], [x + w, y + h + 10], [x, y + h]], '#b88d5c', 2.4);
  within(() => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + 20); g.lineTo(x + w, y + h + 10); g.lineTo(x, y + h); g.closePath(); }, () => {
    speckle(x, y, x + w, y + h + 20, 300, ['#8a6238', '#d4a874'], 0.6, 2, 0.5);
    for (let i = 0; i < 6; i++) { const px = x + 14 + (i % 3) * (w / 3.2), py = y + 16 + Math.floor(i / 3) * h / 2.1 + (i % 3) * 7; poly([[px, py], [px + 52, py + 4], [px + 50, py + 64], [px - 2, py + 60]], pick(['#f4f0e2', '#f2e79a', '#e8eef2']), 1.4); for (let k = 1; k < 5; k++) line([[px + 6, py + k * 12], [px + 42, py + k * 12 + 3]], 1, 'rgba(60,60,60,.45)'); circle(px + 26, py + 4, 3.5, '#c33', 1); }
  });
}

