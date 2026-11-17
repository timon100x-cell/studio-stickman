// Characters for the clean 2D look: full-body Steff and the infected.
// Origin = the ground point between the feet; at s = 1 a figure is about 300 units tall.
// pose: arms as [[elbow, hand], [elbow, hand]] relative to the shoulders (left arm first, as seen on screen),
// legs: 'stand' | 'walk' | 'run', look: eye offset [dx, dy], face: 'calm' | 'alert' | 'scared'.

function limb(a, b, c, wOut, wIn, col) {
  line([a, b, c], wOut, INK);
  line([a, b, c], wIn, col);
}

function figure(x, y, s, o) {
  g.save(); g.translate(x, y); g.scale(o.flip ? -s : s, s);
  const hipY = -128, shY = -212, headY = -252, hr = 36;
  const legs = { stand: [[-14, -70, -18, -12], [14, -70, 18, -12]], walk: [[-10, -68, -34, -10], [10, -70, 26, -12]], run: [[-6, -72, -52, -30], [12, -60, 46, -8]] }[o.legs || 'stand'];
  // shadow on the ground
  g.save(); g.globalAlpha = 0.3; ellipse(0, 0, 58, 9, '#1d140c', 0); g.restore();
  // legs (trousers) + boots/shoes
  for (const [kx, ky, fx, fy] of legs) {
    limb([kx * 0.6, hipY + 6], [kx, ky], [fx, fy], 21, 14, o.pants);
    within(() => { g.beginPath(); g.moveTo(kx * 0.6 - 8, hipY); g.lineTo(fx - 12, fy); g.lineTo(fx + 12, fy); g.lineTo(kx * 0.6 + 8, hipY); g.closePath(); }, () => {});
    box(fx - 13 + (o.flip ? 0 : 3), fy - 8, 28, 16, o.shoes, 2.2, 6);
    line([[fx - 10, fy + 6], [fx + 16, fy + 6]], 1.4, 'rgba(0,0,0,.45)');
  }
  // back arm first (the one with index 1), then torso, then front arm
  const arm = (i) => {
    const sx = i ? 24 : -24, [e, h] = o.arms[i];
    const el = [sx + e[0], shY + 10 + e[1]], ha = [sx + h[0], shY + 10 + h[1]];
    limb([sx, shY + 10], el, el, 22, 15, o.shirt);           // sleeve to the elbow
    line([el, ha], 8.5, INK);                                 // stick forearm
    if (o.sleeveCheck) { g.save(); g.globalAlpha = 0.5; line([[sx, shY + 10], el], 2, o.sleeveCheck); g.restore(); }
    circle(ha[0], ha[1], 8.5, '#fbfbf8', 2.2);                // small round white hand
    if (o.holds && o.holds[i]) o.holds[i](ha);
  };
  arm(1);
  // torso (shirt)
  const torso = [[-30, shY], [30, shY], [27, hipY + 4], [-27, hipY + 4]];
  poly(torso, o.shirt, 2.6);
  within(() => { g.beginPath(); g.moveTo(...torso[0]); for (const p of torso) g.lineTo(...p); g.closePath(); }, () => {
    if (o.check) for (let k = -34; k < 36; k += 10) { line([[k, shY - 4], [k, hipY + 8]], 2.6, o.check); line([[-34, shY + 6 + (k + 34)], [34, shY + 6 + (k + 34)]], 2.6, o.check); }
    shadeGrad(-30, 0, 30, 0, [[0, 'rgba(255,240,220,.10)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.3)']]);
    if (o.torn) { g.fillStyle = 'rgba(60,30,20,.45)'; for (let i = 0; i < 6; i++) ellipse(rr(-24, 24), rr(shY + 10, hipY), rr(3, 8), rr(2, 6), 'rgba(80,30,20,.5)', 0); }
  });
  if (o.torn) { // ragged hem
    const pts = [[-27, hipY + 4]]; for (let k = -27; k <= 27; k += 9) pts.push([k + 4, hipY + 4 + (k / 9 % 2 ? 12 : 2)]);
    pts.push([27, hipY + 4]); poly(pts, o.shirt, 2);
  }
  if (o.belt) box(-27, hipY - 4, 54, 9, '#3a2516', 1.6, 1);
  poly([[-12, shY], [0, shY + 16], [12, shY]], o.collar || o.shirt, 2); // collar
  if (o.vest) { poly([[-30, shY], [-8, shY], [-12, hipY + 4], [-27, hipY + 4]], o.vest, 2.2); poly([[30, shY], [8, shY], [12, hipY + 4], [27, hipY + 4]], o.vest, 2.2);
    line([[-28, hipY - 24], [-10, hipY - 24]], 4, '#e8e6d8'); line([[10, hipY - 24], [28, hipY - 24]], 4, '#e8e6d8'); }
  arm(0);
  // head
  circle(0, headY, hr, o.skin || '#fbfbf8', 3);
  within(() => { g.beginPath(); g.arc(0, headY, hr, 0, 7); }, () => {
    shadeGrad(-hr, 0, hr, 0, [[0, 'rgba(0,0,0,0)'], [0.65, 'rgba(0,0,0,0)'], [1, o.skin ? 'rgba(20,30,10,.3)' : 'rgba(60,70,90,.18)']]);
    if (o.skin) speckle(-hr, headY - hr, hr, headY + hr, 40, ['#5d6650', '#7a3a2a'], 1, 4, 0.5);
  });
  const [lx, ly] = o.look || [0, 0];
  if (o.blank) { circle(-11 + lx, headY - 2 + ly, 5, '#e9ecdf', 1.6); circle(12 + lx, headY - 2 + ly, 5, '#e9ecdf', 1.6); }
  else { circle(-11 + lx, headY - 2 + ly, 4.2, INK, 0); circle(12 + lx, headY - 2 + ly, 4.2, INK, 0); }
  if (o.face === 'alert' || o.face === 'scared') { line([[-19, headY - 16], [-5, headY - 13]], 2.6); line([[5, headY - 13], [19, headY - 16]], 2.6); }
  if (o.face === 'scared') { // sweat drop
    poly([[hr - 4, headY - 20], [hr + 2, headY - 8], [hr - 10, headY - 8]], '#bfe0f2', 1.6); circle(hr - 4, headY - 7, 6, '#bfe0f2', 1.6);
  }
  if (o.hat) cowboyHat(0, headY - hr * 0.55, 1.5);
  if (o.hair) { const hp = []; for (let a = Math.PI * 1.05; a < Math.PI * 1.95; a += 0.18) hp.push([Math.cos(a) * (hr + 4), headY + Math.sin(a) * (hr + 4)]); for (let i = hp.length - 1; i >= 0; i--) hp.push([hp[i][0] * 0.8, headY + (hp[i][1] - headY) * 0.62]); poly(hp, o.hair, 2); }
  g.restore();
}

function cowboyHat(x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  ellipse(0, 0, 34, 7, '#7a4b25', 2.4);
  const crown = [[-17, 0], [-15, -21], [-5, -25], [0, -20], [5, -25], [15, -21], [17, 0]];
  poly(crown, '#8a5a2e', 2.2);
  box(-17, -6, 34, 5, '#3a2516', 1.2, 1);
  within(() => { g.beginPath(); g.moveTo(...crown[0]); for (const p of crown) g.lineTo(...p); g.closePath(); }, () => shadeGrad(-17, 0, 17, 0, [[0, 'rgba(255,230,190,.25)'], [1, 'rgba(0,0,0,.3)']]));
  g.restore();
}

// Steff: cowboy hat, black flannel shirt with grey checks, blue jeans, brown work boots
function steff(x, y, s, o = {}) {
  figure(x, y, s, { hat: 1, shirt: '#1f1f22', check: 'rgba(125,125,130,.55)', sleeveCheck: '#77777c', pants: '#3e5d8a', shoes: '#6b4426', belt: 1,
    arms: o.arms || [[[-14, 44], [-10, 92]], [[14, 44], [10, 92]]], ...o });
}

// infected: grey-green bare heads, pale blank eyes, torn dirty clothes, arms reaching
function infected(x, y, s, o = {}) {
  figure(x, y, s, { skin: '#9aa58c', blank: 1, torn: 1, shirt: o.shirt || '#7b2f2a', pants: o.pants || '#4a4a52', shoes: '#2a2624',
    arms: o.arms || [[[-30, 18], [-62, 10]], [[-22, 24], [-56, 22]]], hair: o.hair, legs: o.legs || 'walk', flip: o.flip, ...o });
}

// flashlight held in a hand, with a soft beam toward angle `a` (radians)
function flashlight(a, len = 700, spread = 0.2) {
  return (h) => {
    g.save(); g.translate(h[0], h[1]); g.rotate(a);
    box(-6, -6, 28, 12, '#2a2a2c', 1.8, 3); box(20, -8, 8, 16, '#4a4a4c', 1.6, 2);
    g.restore();
    BEAMS.push({ x: h[0], y: h[1], a, len, spread, M: g.getTransform() });
  };
}
const BEAMS = [];
function drawBeams(alpha = 0.5) {
  for (const b of BEAMS) {
    g.save(); g.setTransform(b.M); g.globalCompositeOperation = 'screen';
    const gr = g.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.len);
    gr.addColorStop(0, `rgba(255,240,190,${alpha})`); gr.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(b.x, b.y);
    g.arc(b.x, b.y, b.len, b.a - b.spread, b.a + b.spread); g.closePath(); g.fill();
    g.restore();
  }
}
