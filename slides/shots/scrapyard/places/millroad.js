// World base: Mill Road. A two-lane road from the scrapyard fence (front left) to a low concrete bridge
// over the river; small wooden houses and power poles along it; trees on the far bank.
const RL = [[420, 1080], [1150, 585]], RR = [[1000, 1080], [1235, 585]]; // road edges, near -> far
const lerp = (a, b, t) => a + (b - a) * t;
const roadX = (y, e) => { const t = (e[0][1] - y) / (e[0][1] - e[1][1]); return lerp(e[0][0], e[1][0], t); };
const RIV = [655, 735];
function house(x, base, w, h, col, roofCol, o = {}) {
  softShadow(x + w / 2 + 10, base + 3, w * 0.6, 8, 0.3);
  box(x, base - h, w, h, col, 2.4, 1);
  within(() => rrect(x, base - h, w, h, 1), () => { for (let y = base - h + 8; y < base; y += 9) line([[x, y], [x + w, y]], 1.2, 'rgba(0,0,0,.22)'); shadeGrad(x, 0, x + w, 0, [[0, 'rgba(255,240,210,.18)'], [1, 'rgba(0,0,0,.22)']]); speckle(x, base - h, x + w, base, w * h / 40, ['#5a4632', '#a08a6a'], 0.5, 1.8, 0.35); });
  poly([[x - w * 0.08, base - h], [x + w / 2, base - h - h * 0.62], [x + w * 1.08, base - h]], roofCol, 2.4);
  within(() => { g.beginPath(); g.moveTo(x - w * 0.08, base - h); g.lineTo(x + w / 2, base - h - h * 0.62); g.lineTo(x + w * 1.08, base - h); g.closePath(); }, () => { for (let k = 0; k < 6; k++) line([[x - w * 0.1, base - h - k * h * 0.1], [x + w * 1.1, base - h - k * h * 0.1]], 1, 'rgba(0,0,0,.3)'); shadeGrad(x + w / 2, 0, x + w * 1.1, 0, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.25)']]); });
  const ww = w * 0.2, wh = h * 0.32;
  for (const wx of o.door === 'left' ? [x + w * 0.62] : [x + w * 0.14]) { box(wx, base - h * 0.72, ww, wh, '#3c4a55', 1.8, 1); line([[wx + ww / 2, base - h * 0.72], [wx + ww / 2, base - h * 0.72 + wh]], 1.4, '#ddd'); line([[wx, base - h * 0.72 + wh / 2], [wx + ww, base - h * 0.72 + wh / 2]], 1.4, '#ddd'); }
  const dx = o.door === 'left' ? x + w * 0.16 : x + w * 0.62; box(dx, base - h * 0.62, w * 0.18, h * 0.62, '#6b4a30', 1.8, 1);
  if (o.boarded) { line([[x + w * 0.12, base - h * 0.74], [x + w * 0.38, base - h * 0.44]], 4, '#a3825a'); }
  if (o.chimney) box(x + w * 0.7, base - h - h * 0.5, w * 0.08, h * 0.3, '#7a4a3a', 1.8, 1);
}
function pole(x, base, h) {
  const s = h / 520;
  line([[x, base], [x, base - h]], 12 * s + 2, INK); line([[x, base], [x, base - h]], 8 * s + 1, '#6b5038');
  line([[x - 60 * s, base - h + 26 * s], [x + 60 * s, base - h + 26 * s]], 9 * s + 1.5, INK); line([[x - 60 * s, base - h + 26 * s], [x + 60 * s, base - h + 26 * s]], 5 * s + 1, '#6b5038');
  for (const k of [-50, 0, 50]) circle(x + k * s, base - h + 18 * s, 4 * s + 1, '#cfd6d8', 1);
  return [[x - 50 * s, base - h + 18 * s], [x, base - h + 18 * s], [x + 50 * s, base - h + 18 * s]];
}
function reeds(x0, x1, y, n, hmax) { for (let i = 0; i < n; i++) { const x = rr(x0, x1), h = rr(10, hmax); line([[x, y], [x + rr(-6, 6), y - h]], 1.6, pick(['#4f6b3a', '#6a7f45', '#3d5a35'])); } }
const MILLROAD = {
  bg: () => {
    skyLight(); hills();
    // far bank: field + tree line
    g.fillStyle = '#7f9a62'; g.fillRect(0, HORIZON + 30, W, RIV[0] - HORIZON);
    speckle(0, HORIZON + 30, W, RIV[0], 1600, ['#6b8550', '#94ab70', '#5a7244'], 0.6, 2.4, 0.5);
    for (let x = -20; x < W + 20; x += rr(18, 34)) { if (x > 1030 && x < 1225) continue; pine(x, RIV[0] - 4 + rr(-4, 4), rr(60, 110), pick(['#3d5a45', '#35503d', '#466650'])); }
    for (const [hx, hw] of [[1380, 70], [1480, 80], [1640, 66]]) house(hx, RIV[0] - 30, hw, hw * 0.7, pick(['#c9b48a', '#8f6a4a', '#a8b0b0']), '#5a4a3a');
    // river
    const rg = g.createLinearGradient(0, RIV[0], 0, RIV[1]); rg.addColorStop(0, '#6e93ad'); rg.addColorStop(1, '#4f7690'); g.fillStyle = rg; g.fillRect(0, RIV[0], W, RIV[1] - RIV[0]);
    line([[0, RIV[0]], [W, RIV[0]]], 2.4); line([[0, RIV[1]], [W, RIV[1]]], 2.4);
    g.save(); g.globalAlpha = 0.55; for (let i = 0; i < 70; i++) { const x = rr(0, W), y = rr(RIV[0] + 6, RIV[1] - 4); line([[x, y], [x + rr(20, 70), y]], 1.6, '#cfe0ea'); } g.restore();
    reeds(0, 1050, RIV[1] + 2, 220, 26); reeds(1300, W, RIV[1] + 2, 180, 26); reeds(0, W, RIV[0] + 2, 160, 14);
  },
  mid: () => {
    // near bank grass
    g.fillStyle = '#8fa36a'; g.fillRect(0, RIV[1] + 2, W, H);
    within(() => { g.beginPath(); g.rect(0, RIV[1] + 2, W, H); }, () => { shadeGrad(0, RIV[1], 0, H, [[0, '#8fa36a'], [1, '#6f8a4e']]); speckle(0, RIV[1], W, H, 4000, ['#5f7a44', '#a6b97e', '#4f6638', '#9a8a60'], 0.6, 3, 0.5); });
    // road: near part + far part (beyond the bridge)
    const road = (y0, y1) => { const p = [[roadX(y0, RL), y0], [roadX(y1, RL), y1], [roadX(y1, RR), y1], [roadX(y0, RR), y0]]; poly(p, '#6e6a62', 2.4);
      within(() => { g.beginPath(); g.moveTo(...p[0]); for (const q of p) g.lineTo(...q); g.closePath(); }, () => { speckle(0, y1, W, y0, (y0 - y1) * 8, ['#5a5750', '#85817a', '#4a4741'], 0.5, 2.2, 0.5); for (let i = 0; i < 6; i++) line([[rr(roadX(y0, RL), roadX(y0, RR)), y0 - rr(0, 200)], [rr(400, 1100), rr(y1, y0)]], 1.2, 'rgba(30,25,20,.4)'); });
      for (let t = 0; t < 1; t += 0.07) { const ya = lerp(y0, y1, t), yb = lerp(y0, y1, t + 0.035), xa = (roadX(ya, RL) + roadX(ya, RR)) / 2, xb = (roadX(yb, RL) + roadX(yb, RR)) / 2, wd = (roadX(ya, RR) - roadX(ya, RL)) / 90; line([[xa, ya], [xb, yb]], Math.max(1.5, wd * 3), '#e2d9b4'); }
    };
    road(RIV[0], 585); road(1080, RIV[1] + 4);
    // the low concrete bridge
    const bx0 = roadX(RIV[0], RL) - 40, bx1 = roadX(RIV[0], RR) + 40;
    poly([[roadX(RIV[1] + 4, RL), RIV[1] + 4], [roadX(RIV[0], RL), RIV[0]], [roadX(RIV[0], RR), RIV[0]], [roadX(RIV[1] + 4, RR), RIV[1] + 4]], '#a6a299', 2.4); // deck
    for (const px of [bx0 + 40, (bx0 + bx1) / 2, bx1 - 40]) box(px - 12, RIV[1] - 24, 24, 28, '#8e8a80', 2, 1); // piers in the water
    box(roadX(RIV[1] + 4, RL) - 30, RIV[1] - 14, roadX(RIV[1] + 4, RR) - roadX(RIV[1] + 4, RL) + 60, 22, '#b9b5ab', 2.4, 1); // near edge face
    within(() => rrect(roadX(RIV[1] + 4, RL) - 30, RIV[1] - 14, roadX(RIV[1] + 4, RR) - roadX(RIV[1] + 4, RL) + 60, 22, 1), () => speckle(0, RIV[1] - 14, W, RIV[1] + 8, 300, ['#7a766d', '#d0ccc2'], 0.5, 2, 0.5));
    for (const e of [RL, RR]) { const s = e === RL ? -1 : 1; line([[roadX(RIV[1] + 4, e) + s * 18, RIV[1] - 30], [roadX(RIV[0], e) + s * 12, RIV[0] - 18]], 5, INK); line([[roadX(RIV[1] + 4, e) + s * 18, RIV[1] - 30], [roadX(RIV[0], e) + s * 12, RIV[0] - 18]], 2.4, '#d6d2c8');
      for (let t = 0; t <= 1; t += 0.2) { const y = lerp(RIV[1] - 14, RIV[0], t), x = lerp(roadX(RIV[1] + 4, e) + s * 18, roadX(RIV[0], e) + s * 12, t); line([[x, y], [x, y - lerp(18, 14, t)]], 3, INK); } }
    // houses along the road (left side), power poles (right side)
    house(150, 845, 260, 170, '#c9b48a', '#6b4a3a', { chimney: 1 });
    house(470, 790, 190, 125, '#a8b0b0', '#5a4a3a', { door: 'left', boarded: 1 });
    house(730, 752, 140, 92, '#8f6a4a', '#4a3a30');
    house(1380, 820, 220, 140, '#d8cfb8', '#7a3a2c', { door: 'left' });
    const tops = [[1720, 1080, 560], [1490, 870, 330], [1365, 770, 215], [1300, 712, 150], [1268, 625, 100], [1255, 590, 70]].map(([x, b, h]) => pole(x, b, h));
    for (let k = 0; k < 3; k++) { const pts = tops.map(t => t[k]); g.save(); g.globalAlpha = 0.85; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 14 * (1 - i / 6)]; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...m, ...b); g.lineWidth = 1.4; g.strokeStyle = '#222'; g.stroke(); } g.restore(); }
    // a road sign
    line([[1150, 1010], [1150, 910]], 5); box(1100, 870, 100, 44, '#2f6b45', 2.4, 4); g.fillStyle = '#fff'; g.font = '800 20px Inter'; g.fillText('MILL RD', 1110, 900);
  },
  fg: () => {
    // the scrapyard fence and a car on the wall, front left
    g.save(); g.translate(0, 0);
    fence(-30, 300, 1070, 330);
    box(40, 860, 220, 70, '#e6dfcc', 2.4, 3); g.fillStyle = '#8a2a22'; g.font = '900 24px Inter'; g.fillText('HOLLIS SCRAP', 64, 893); g.font = '700 16px Inter'; g.fillText('& METAL  ·  KEEP OUT', 64, 916);
    g.restore();
    for (let i = 0; i < 120; i++) { const x = rr(300, W), y = rr(900, H); if (x > roadX(y, RL) - 10 && x < roadX(y, RR) + 10) continue; line([[x, y], [x + rr(-5, 5), y - rr(8, 22)]], 2, pick(['#4f6b3a', '#6a7f45', '#3d5a35'])); }
  },
};
