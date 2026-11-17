// Cast kit for the clean 2D look: posable stick characters (knees, elbows, leaning torso), faces, outfits.
// Units: origin = ground point under the hips; at s = 1 a standing figure is ~300 units tall; +x = the way they face.
// A pose gives: hip [x,y], lean (radians, + = forward), legs [[knee, foot], [knee, foot]] (back leg first),
// arms [[elbow, hand], [elbow, hand]] relative to each shoulder (back arm first), head offset, and optional extras.

const POSES = {
  stand:   { hip: [0, -130], lean: 0, legs: [[[-6, -66], [-12, -4]], [[8, -66], [14, -4]]], arms: [[[-4, 46], [-2, 94]], [[6, 46], [8, 94]]] },
  walk:    { hip: [0, -127], lean: 0.05, legs: [[[-14, -64], [-38, -4]], [[22, -66], [30, -4]]], arms: [[[14, 44], [30, 86]], [[-12, 44], [-26, 88]]] },
  run:     { hip: [0, -118], lean: 0.32, legs: [[[-26, -70], [-70, -40]], [[34, -66], [24, -4]]], arms: [[[-30, 30], [-14, 64]], [[34, 34], [58, 6]]] },
  crouch:  { hip: [-14, -78], lean: 0.45, legs: [[[16, -60], [4, -4]], [[34, -66], [30, -4]]], arms: [[[22, 46], [48, 70]], [[30, 44], [60, 60]]] },
  kneel:   { hip: [-6, -96], lean: 0.12, legs: [[[-10, -6], [-56, -4]], [[36, -70], [36, -4]]], arms: [[[18, 40], [40, 74]], [[22, 42], [50, 64]]] },
  sit:     { hip: [0, -96], lean: -0.05, legs: [[[52, -96], [50, -4]], [[60, -98], [62, -4]]], arms: [[[14, 44], [44, 74]], [[18, 46], [52, 70]]], seat: 1 },
  climb:   { hip: [0, -136], lean: 0.08, legs: [[[-4, -70], [-6, -8]], [[30, -108], [26, -56]]], arms: [[[-8, -36], [6, -86]], [[22, -30], [30, -64]]] },
  reach:   { hip: [0, -130], lean: -0.04, legs: [[[-8, -66], [-14, -4]], [[10, -66], [16, -4]]], arms: [[[-6, 46], [-4, 94]], [[24, -30], [36, -86]]] },
  carry:   { hip: [0, -127], lean: -0.06, legs: [[[-12, -64], [-26, -4]], [[16, -66], [22, -4]]], arms: [[[22, 34], [64, 40]], [[26, 36], [70, 34]]] },
  point:   { hip: [0, -130], lean: 0.02, legs: [[[-10, -66], [-18, -4]], [[10, -66], [18, -4]]], arms: [[[-6, 46], [-4, 94]], [[44, -4], [96, -16]]] },
  defend:  { hip: [-8, -126], lean: -0.18, legs: [[[-26, -64], [-40, -4]], [[14, -66], [22, -4]]], arms: [[[30, 6], [44, -40]], [[36, 14], [58, -30]]] },
  light:   { hip: [0, -130], lean: 0.04, legs: [[[-10, -66], [-20, -4]], [[12, -66], [20, -4]]], arms: [[[-4, 46], [-2, 94]], [[36, 22], [80, 10]]] },
  shamble: { hip: [0, -122], lean: 0.18, legs: [[[-18, -62], [-30, -4]], [[18, -64], [26, -4]]], arms: [[[34, 10], [80, 4]], [[30, 18], [76, 16]]] },
  lunge:   { hip: [0, -116], lean: 0.42, legs: [[[-30, -66], [-74, -20]], [[40, -64], [40, -4]]], arms: [[[40, -6], [96, -20]], [[36, 6], [92, 0]]] },
};

const FACES = ['calm', 'alert', 'scared', 'shocked', 'angry', 'tired', 'sad', 'determined'];

function rot(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }

function tube(pts, wOut, wIn, col) { line(pts, wOut, INK); line(pts, wIn, col); }

function boot(f, dir, col, sole) {
  // boot/shoe pointing the way the body faces (+x), heel at f
  const [x, y] = f;
  box(x - 12, y - 14, 30, 18, col, 2.2, 7);
  if (sole) line([[x - 12, y + 3], [x + 18, y + 3]], 2.6, sole);
}

function head(c, o) {
  const [hx, hy] = c, hr = 36;
  if (o.hairBack) o.hairBack(hx, hy, hr);
  circle(hx, hy, hr, o.skin || '#fbfbf8', 3);
  within(() => { g.beginPath(); g.arc(hx, hy, hr, 0, 7); }, () => {
    shadeGrad(hx - hr, 0, hx + hr, 0, [[0, 'rgba(0,0,0,0)'], [0.62, 'rgba(0,0,0,0)'], [1, o.skin ? 'rgba(20,30,10,.3)' : 'rgba(60,70,90,.2)']]);
    if (o.skin) speckle(hx - hr, hy - hr, hx + hr, hy + hr, 40, ['#5d6650', '#7a3a2a'], 1, 4, 0.5);
    if (o.stubble) speckle(hx - hr, hy + 4, hx + hr, hy + hr, 60, ['#555'], 0.6, 1.4, 0.6);
  });
  face(hx, hy, o.face || 'calm', o.look || [0, 0], o.blank);
  if (o.headTop) o.headTop(hx, hy, hr);
}

function face(x, y, f, look, blank) {
  const [lx, ly] = look, ex = [x - 11 + lx, x + 12 + lx], ey = y - 2 + ly;
  const brow = (pts, w = 2.8) => line(pts, w);
  let r = 4.2;
  if (blank) { for (const e of ex) circle(e, ey, 5, '#e9ecdf', 1.6); return; }
  if (f === 'shocked') { for (const e of ex) { circle(e, ey, 9, '#fff', 2.2); circle(e, ey, 2.6, INK, 0); } brow([[ex[0] - 9, ey - 15], [ex[0] + 5, ey - 18]]); brow([[ex[1] - 5, ey - 18], [ex[1] + 9, ey - 15]]); return; }
  if (f === 'tired') { for (const e of ex) { circle(e, ey, 4.2, INK, 0); g.save(); g.fillStyle = '#fbfbf8'; g.fillRect(e - 6, ey - 7, 12, 6); g.restore(); line([[e - 6, ey - 1], [e + 6, ey - 1]], 2.2); } return; }
  if (f === 'determined') { for (const e of ex) { circle(e, ey + 1, 4, INK, 0); } brow([[ex[0] - 8, ey - 10], [ex[0] + 7, ey - 7]], 3.4); brow([[ex[1] - 7, ey - 7], [ex[1] + 8, ey - 10]], 3.4); return; }
  for (const e of ex) circle(e, ey, r, INK, 0);
  if (f === 'alert') { brow([[ex[0] - 8, ey - 13], [ex[0] + 6, ey - 11]]); brow([[ex[1] - 6, ey - 11], [ex[1] + 8, ey - 13]]); }
  if (f === 'scared') { brow([[ex[0] - 8, ey - 9], [ex[0] + 6, ey - 15]]); brow([[ex[1] - 6, ey - 15], [ex[1] + 8, ey - 9]]);
    poly([[x + 30, y - 22], [x + 36, y - 10], [x + 24, y - 10]], '#bfe0f2', 1.6); circle(x + 30, y - 9, 6, '#bfe0f2', 1.6); }
  if (f === 'angry') { brow([[ex[0] - 8, ey - 15], [ex[0] + 7, ey - 8]], 3.4); brow([[ex[1] - 7, ey - 8], [ex[1] + 8, ey - 15]], 3.4); }
  if (f === 'sad') { brow([[ex[0] - 8, ey - 8], [ex[0] + 6, ey - 13]]); brow([[ex[1] - 6, ey - 13], [ex[1] + 8, ey - 8]]); g.save(); g.globalAlpha = 0.8; circle(ex[0] - 2, ey + 9, 2.4, '#9fd0ec', 1); g.restore(); }
}

function person(x, y, s, o) {
  const P = { ...POSES[o.pose || 'stand'], ...(o.poseOver || {}) };
  g.save(); g.translate(x, y); g.scale(o.flip ? -s : s, s);
  const hip = P.hip, lean = P.lean || 0, tw = 30 * (o.wide || 1), th = 84;
  const shL = add(hip, rot([-tw * 0.78, -th], lean)), shR = add(hip, rot([tw * 0.78, -th], lean));
  const neck = add(hip, rot([0, -th], lean)), hc = add(add(hip, rot([0, -th - 40], lean)), o.headOff || [0, 0]);
  // ground shadow
  if (!o.noShadow) { g.save(); g.globalAlpha = 0.28; ellipse(0, 0, 62, 9, '#1d140c', 0); g.restore(); }
  if (P.seat) { box(-40, -96, 104, 16, '#6b5134', 2.2, 2); line([[-30, -80], [-30, 0]], 6); line([[54, -80], [54, 0]], 6); }
  // legs (back leg first)
  for (let i = 0; i < 2; i++) {
    const [k, f] = P.legs[i], hp = add(hip, rot([i ? 8 : -8, 4], lean));
    tube([hp, k, f], 22, 14.5, i ? o.pants : shade(o.pants));
    boot([f[0], f[1]], 1, o.shoes, o.sole);
  }
  // back arm
  const arm = (i, sh) => {
    if (o.noArm === i) { tube([sh, add(sh, [0, 34])], 20, 13, o.shirt); return; } // empty sleeve
    const [e, h] = P.arms[i], el = add(sh, e), ha = add(sh, h);
    tube([sh, el], 22, 15, i ? o.sleeve || o.shirt : shade(o.sleeve || o.shirt));
    if (o.armBand && o.armBand[0] === i) { const m = [(sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2]; tube([add(m, [-3, -3]), add(m, [3, 3])], 24, 17, o.armBand[1]); }
    line([el, ha], 8.5, INK);
    if (o.wrap && o.wrap === i + 1) { const a = [el[0] * 0.75 + ha[0] * 0.25, el[1] * 0.75 + ha[1] * 0.25], b = [el[0] * 0.2 + ha[0] * 0.8, el[1] * 0.2 + ha[1] * 0.8]; tube([a, b], 19, 13, '#f2efe6'); circle((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 5, '#b8352c', 0); }
    circle(ha[0], ha[1], 8.5, o.skin || '#fbfbf8', 2.2);
    if (o.holds && o.holds[i]) o.holds[i](ha, el);
  };
  arm(0, shL);
  // torso
  const T = [add(hip, rot([-tw * 0.9, 4], lean)), shL.map((v, j) => v + (j ? 0 : -6)), shR.map((v, j) => v + (j ? 0 : 6)), add(hip, rot([tw * 0.9, 4], lean))];
  const T2 = [add(hip, rot([-tw * 0.9, 4], lean)), add(hip, rot([-tw, -th], lean)), add(hip, rot([tw, -th], lean)), add(hip, rot([tw * 0.9, 4], lean))];
  poly(T2, o.shirt, 2.6);
  within(() => { g.beginPath(); g.moveTo(...T2[0]); for (const p of T2) g.lineTo(...p); g.closePath(); }, () => {
    g.save(); g.translate(...hip); g.rotate(lean);
    if (o.check) for (let k = -36; k < 40; k += 10) { line([[k, -th - 4], [k, 8]], 2.6, o.check); line([[-36, k - 44], [36, k - 44]], 2.6, o.check); }
    if (o.plaid) for (let k = -36; k < 40; k += 14) { line([[k, -th - 4], [k, 8]], 4, o.plaid); line([[-36, k - 44], [36, k - 44]], 4, o.plaid); }
    if (o.vest) { g.fillStyle = o.vest; g.fillRect(-tw - 2, -th - 2, tw * 0.62, th + 10); g.fillRect(tw * 0.38 + 2, -th - 2, tw * 0.62, th + 10); line([[-tw, -24], [-tw * 0.38, -24]], 5, '#e8e6d8'); line([[tw * 0.38, -24], [tw, -24]], 5, '#e8e6d8'); line([[-tw, -50], [-tw * 0.38, -50]], 5, '#e8e6d8'); line([[tw * 0.38, -50], [tw, -50]], 5, '#e8e6d8'); line([[-tw * 0.38, -th], [-tw * 0.38, 6]], 2); line([[tw * 0.38, -th], [tw * 0.38, 6]], 2); }
    if (o.stripes) { line([[-tw + 4, -th], [-tw + 4, 6]], 4, o.stripes); line([[tw - 4, -th], [tw - 4, 6]], 4, o.stripes); line([[0, -th], [0, 6]], 1.6, 'rgba(0,0,0,.5)'); }
    if (o.tie) { poly([[-4, -th + 4], [4, -th + 4], [8, -30], [0, -18], [-6, -32]], o.tie, 1.6); }
    if (o.pockets) { box(-tw + 6, -th + 18, 20, 16, 'rgba(0,0,0,.12)', 1.4, 2); box(tw - 26, -th + 18, 20, 16, 'rgba(0,0,0,.12)', 1.4, 2); }
    if (o.torn) for (let i = 0; i < 7; i++) ellipse(rr(-24, 24), rr(-th + 8, 0), rr(3, 8), rr(2, 6), 'rgba(70,25,18,.5)', 0);
    g.restore();
    shadeGrad(-40, 0, 40, 0, [[0, 'rgba(255,240,220,.1)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.28)']]);
  });
  if (o.torn) { const a = T2[0], b = T2[3], pts = [a]; for (let k = 1; k < 7; k++) { const t = k / 7; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + (k % 2 ? 12 : 3)]); } pts.push(b); poly(pts, o.shirt, 2); }
  if (o.belt) { g.save(); g.translate(...hip); g.rotate(lean); box(-tw * 0.9, -8, tw * 1.8, 9, '#3a2516', 1.6, 1); box(-5, -9, 10, 11, '#c9b46a', 1.2, 1); g.restore(); }
  { g.save(); g.translate(...neck); g.rotate(lean); poly([[-12, 0], [0, 16], [12, 0]], o.collar || o.shirt, 2); g.restore(); }
  if (o.sling) { g.save(); g.translate(...hip); g.rotate(lean); line([[-tw, -th + 2], [tw, -6]], 4, '#3c3a2a'); g.restore(); }
  if (o.front) o.front(hip, lean, tw, th);
  arm(1, shR);
  head(hc, o);
  g.restore();
}
function shade(c) { // a slightly darker colour for the far limb
  const n = parseInt(c.slice(1), 16), k = 0.8; return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * k).toString(16).padStart(2, '0')).join('');
}

// ---------- the cast ----------
const cowboyTop = (hx, hy, hr) => cowboyHat(hx, hy - hr * 0.86, 1.5);
function steff(x, y, s, o = {}) {
  person(x, y, s, { shirt: '#232327', check: 'rgba(125,125,130,.55)', pants: '#3e5d8a', shoes: '#6b4426', sole: '#3a2516', belt: 1, headTop: cowboyTop, ...o });
}
function dwayne(x, y, s, o = {}) {
  person(x, y, s, { shirt: '#77797c', vest: '#ee7d22', pants: '#3b3a38', shoes: '#4a3524', sole: '#241a12', wide: 1.15, wrap: o.healed ? 0 : 2,
    headTop: (hx, hy, hr) => { // grey horseshoe of hair on the sides, bald on top, thick grey mustache
      for (const [a0, a1] of [[Math.PI * 0.72, Math.PI * 1.12], [-Math.PI * 0.12, Math.PI * 0.28]]) { g.beginPath(); g.arc(hx, hy, hr - 3, a0, a1); g.lineWidth = 13; g.strokeStyle = '#8e8e88'; g.stroke(); }
      circle(hx, hy, hr, null, 3);
      poly([[hx - 15, hy + 13], [hx - 3, hy + 8], [hx + 3, hy + 8], [hx + 17, hy + 13], [hx + 14, hy + 19], [hx + 1, hy + 15], [hx - 1, hy + 15], [hx - 13, hy + 19]], '#b3b3ad', 2);
      g.save(); g.globalAlpha = 0.35; ellipse(hx - 6, hy - 22, 9, 4, '#fff', 0, -0.4); g.restore(); // shine on the bald top
      if (o.healed) { line([[hx - hr + 4, hy + 30], [hx - hr + 4, hy + 30]], 1); }
    }, ...o });
  if (o.healed) { /* the scar is on the forearm */ }
}
function reyes(x, y, s, o = {}) {
  person(x, y, s, { shirt: '#5f6b3e', pants: '#56613a', shoes: '#1f1d1b', sole: '#111', belt: 1, pockets: 1, armBand: [1, '#6b4426'], sling: 1,
    headTop: (hx, hy, hr) => { // helmet
      g.beginPath(); g.arc(hx, hy - 4, hr + 6, Math.PI, 0); g.closePath(); g.fillStyle = '#4f5a33'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      line([[hx - hr - 10, hy - 3], [hx + hr + 10, hy - 3]], 6, INK); line([[hx - hr - 9, hy - 3], [hx + hr + 9, hy - 3]], 3, '#5f6b3e');
      line([[hx - hr + 2, hy + 4], [hx - 8, hy + hr + 2]], 1.8, '#333'); // chin strap
      speckle(hx - hr, hy - hr - 6, hx + hr, hy - 6, 30, ['#3a4224', '#6a7448'], 1, 3, 0.6);
    },
    front: (hip, lean, tw, th) => { // rifle on the sling, across the chest
      g.save(); g.translate(hip[0], hip[1] - 40); g.rotate(lean - 0.95);
      box(-44, -6, 88, 9, '#2a2a2a', 2.2, 2); box(-58, -4, 20, 13, '#4a3a2a', 2, 3); box(6, 2, 8, 16, '#2a2a2a', 1.6, 1); box(40, -4, 22, 5, '#2a2a2a', 1.4, 1);
      g.restore();
    }, ...o });
}
function infected(x, y, s, o = {}) {
  person(x, y, s, { skin: '#9aa58c', blank: 1, torn: 1, shirt: '#7b2f2a', pants: '#4a4a52', shoes: '#2a2624', sole: '#151312', pose: 'shamble', ...o });
}
// the named infected from the Scrapyard script
const CHASER_BIG = { shirt: '#9a2f28', plaid: 'rgba(30,10,10,.45)', pants: '#3e4048', wide: 1.25, noArm: 0 };
const CHASER_NURSE = { shirt: '#5f8fb8', pants: '#5f8fb8', shoes: '#d8d8d0', hairBack: (hx, hy, hr) => { circle(hx - hr * 0.7, hy - hr * 0.5, 15, '#4a3222', 2.4); }, headTop: (hx, hy, hr) => { g.beginPath(); g.arc(hx, hy, hr + 2, Math.PI * 1.02, Math.PI * 1.98); g.lineWidth = 9; g.strokeStyle = '#4a3222'; g.stroke(); } };
const CHASER_TIE = { shirt: '#e6e2d6', tie: '#3b3f6a', pants: '#2f2f33', wide: 0.85 };
const RUNNER = { shirt: '#2f57a3', pants: '#2f57a3', stripes: '#f2f2f2', shoes: '#f4f4f0', sole: '#bbb', pose: 'lunge' };
