// Flat 2D stickmen drawn with canvas strokes onto a camera-facing plane in the 3D world.
// Figure space is metres: x right, y up, origin on the ground between the feet.
import * as THREE from 'three';

export const B = { thigh: 0.47, shin: 0.47, upper: 0.34, fore: 0.32, torso: 0.58, neck: 0.1, head: 0.21 };
const W_M = 2.2, H_M = 2.45, PAD = 0.06; // plane size in metres; feet sit PAD above the bottom edge

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// 2-bone IK: returns [joint, end] (end clamped to reach). bend=+1 bends counter-clockwise.
export function ik(root, target, l1, l2, bend) {
  let dx = target[0] - root[0], dy = target[1] - root[1];
  let d = Math.hypot(dx, dy) || 1e-6;
  const reach = l1 + l2 - 1e-4;
  if (d > reach) { dx *= reach / d; dy *= reach / d; d = reach; }
  const a = Math.atan2(dy, dx);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ang = a + bend * A;
  return [[root[0] + Math.cos(ang) * l1, root[1] + Math.sin(ang) * l1], [root[0] + dx, root[1] + dy]];
}

/* pose = {
     hip:[x,y], lean (rad, + leans toward +x), headTilt (rad), facing (-1 left, 0 front, 1 right),
     footL, footR:[x,y]   kneeL/kneeR optional explicit, legBend (+1 knees toward +x)
     handL, handR:[x,y]   armBendL/R (+1/-1)
     eyes: 'open'|'closed'|'wide'|'happy'|'half', look:[dx,dy]
   } */
export function solve(p) {
  const hip = p.hip;
  const lean = p.lean || 0;
  const neck = [hip[0] + Math.sin(lean) * B.torso, hip[1] + Math.cos(lean) * B.torso];
  const ht = lean + (p.headTilt || 0);
  const head = [neck[0] + Math.sin(ht) * (B.neck + B.head), neck[1] + Math.cos(ht) * (B.neck + B.head)];
  const sh = [neck[0] - Math.sin(lean) * 0.05, neck[1] - Math.cos(lean) * 0.05];
  const lb = p.legBend ?? (p.facing || 1);
  const leg = (foot, knee) => {
    if (knee) return [knee, foot];
    return ik(hip, foot, B.thigh, B.shin, lb);
  };
  const arm = (hand, bend) => ik(sh, hand, B.upper, B.fore, bend);
  const [kL, fL] = leg(p.footL, p.kneeL);
  const [kR, fR] = leg(p.footR, p.kneeR);
  const [eL, hL] = arm(p.handL, p.armBendL ?? -1);
  const [eR, hR] = arm(p.handR, p.armBendR ?? 1);
  return { hip, neck, head, sh, kL, fL, kR, fR, eL, hL, eR, hR };
}

export const STYLE = {
  // Steff, the series' main character: yellow beanie (see story/character.md)
  you: { body: '#efe7d4', line: '#141418', mark: 'beanie' },
  woman: { body: '#d7d5d0', line: '#141418', mark: 'hair' },
  shadow: { body: '#3a3d46', line: '#050506', mark: 'beanie', eyeColor: '#f4f1e8' },
  // farm-series Steff: same yellow, as a wide-brim straw hat, plus a red bandana
  farmer: { body: '#efe7d4', line: '#141418', mark: 'strawhat', bandana: true },
  // Wade, Steff's cousin (The Elk Hunt): blaze-orange hunter's cap
  wade: { body: '#e3dccb', line: '#141418', mark: 'cap' },
  // The Broadcast: the infected (grey skin, milky eyes) and the infected security guard (navy cap)
  infected: { body: '#8e958c', line: '#101112', mark: 'none', eyeColor: '#e6ece2', gown: '#7f9aa3' },
  guard: { body: '#8e958c', line: '#101112', mark: 'guardcap', eyeColor: '#e6ece2', gown: '#2b3445' },
  // Steff in a hospital gown (beanie stays: it's the character's mark)
  patient: { body: '#efe7d4', line: '#141418', mark: 'beanie', gown: '#9cc3c9' },
  // Ten Days Dark: Steff with no hat. Stubble, bedhead. Gown + bandaged leg (Days 1-5), then flannel + jeans, then a blue cap
  steffGown: { body: '#efe7d4', line: '#141418', mark: 'bedhead', stubble: true, gown: '#9cc3c9', bandage: true },
  steffFlannel: { body: '#efe7d4', line: '#141418', mark: 'bedhead', stubble: true, shirt: '#a8342c', plaid: '#5e1b17', pants: '#3f5f8a', bandage: false },
  steffCap: { body: '#efe7d4', line: '#141418', mark: 'bluecap', stubble: true, shirt: '#a8342c', plaid: '#5e1b17', pants: '#3f5f8a' },
  // raiders: scarf over the face; Wire: shaved head, dark vest, no scarf (we see who he is)
  raider: { body: '#ddd5c4', line: '#141418', mark: 'none', mask: '#3b3f45', shirt: '#4d5440', pants: '#2b2c2e' },
  wire: { body: '#ddd5c4', line: '#141418', mark: 'buzz', stubble: true, shirt: '#202124', pants: '#3a3326' },
  // Miller's Ford militia: olive helmet, olive shirt, tan pants (pair with p.rifle)
  militia: { body: '#e3dccb', line: '#141418', mark: 'helmet', shirt: '#56603f', pants: '#8a7b5c' },
};

const LIMB = 0.062, OUT = 0.03;

export function drawFigure(ctx, s, p, st) {
  const limbs = [[s.hip, s.kL, s.fL], [s.hip, s.kR, s.fR], [s.sh, s.eL, s.hL], [s.sh, s.eR, s.hR], [s.hip, s.neck]];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const path = pts => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
  // slung rifle (p.rifle) sits behind the body: shoulder to opposite hip, barrel past the shoulder
  if (p.rifle) {
    const f = p.facing || 1, a = [s.sh[0] + 0.12 * f, s.sh[1] + 0.22], b = [s.hip[0] - 0.2 * f, s.hip[1] - 0.12];
    ctx.lineCap = 'round';
    ctx.strokeStyle = st.line; ctx.lineWidth = 0.075; path([a, b]);
    ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 0.04; path([lerp2(a, b, 0.55), b]); // wooden stock
  }
  // long hair falls behind everything
  if (st.mark === 'hair') {
    ctx.strokeStyle = '#26262b'; ctx.lineWidth = 0.05;
    for (let i = -3; i <= 3; i++) {
      const x0 = s.head[0] + i * 0.055, y0 = s.head[1] + 0.05;
      path([[x0, y0], [x0 + i * 0.02, s.head[1] - 0.2], [x0 + i * 0.028, s.neck[1] - 0.24]]);
    }
  }
  if (p.backpack) { // backpack behind the body (seen from the front: top and sides peek out), straps drawn over the shirt below
    const ln = s.neck, hp = s.hip;
    ctx.beginPath(); ctx.roundRect(ln[0] - 0.23, hp[1] + 0.08, 0.46, ln[1] - hp[1] + 0.12, 0.08);
    ctx.fillStyle = p.backpack; ctx.fill(); ctx.lineWidth = OUT * 1.2; ctx.strokeStyle = st.line; ctx.stroke();
    // rolled sleeping mat strapped across the top, poking out both sides behind the head
    ctx.beginPath(); ctx.roundRect(ln[0] - 0.34, ln[1] + 0.07, 0.68, 0.13, 0.065); ctx.fillStyle = '#3d6b8a'; ctx.fill(); ctx.stroke();
    ctx.lineWidth = 0.012; for (const sx of [-0.2, 0.2]) { ctx.beginPath(); ctx.moveTo(ln[0] + sx, ln[1] + 0.07); ctx.lineTo(ln[0] + sx, ln[1] + 0.2); ctx.stroke(); }
  }
  ctx.strokeStyle = st.line; ctx.lineWidth = LIMB + 2 * OUT; limbs.forEach(path);
  ctx.strokeStyle = st.body; ctx.lineWidth = LIMB; limbs.forEach(path);
  if (st.pants) { // trouser legs over the leg strokes, down to just above the feet
    ctx.strokeStyle = st.pants; ctx.lineWidth = LIMB * 1.05;
    for (const [k, f] of [[s.kL, s.fL], [s.kR, s.fR]]) path([s.hip, k, lerp2(k, f, 0.82)]);
    ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = LIMB * 1.3; // boots
    for (const [k, f] of [[s.kL, s.fL], [s.kR, s.fR]]) path([lerp2(k, f, 0.84), f]);
  }
  if (st.bandage) { // bandage around the left shin, with the red line creeping up the thigh (p.redLine 0..1)
    const a = lerp2(s.kL, s.fL, 0.25), b = lerp2(s.kL, s.fL, 0.62);
    ctx.strokeStyle = '#f4f1e8'; ctx.lineWidth = LIMB * 1.7; path([a, b]);
    ctx.strokeStyle = 'rgba(120,110,95,0.6)'; ctx.lineWidth = 0.006;
    for (let i = 1; i < 5; i++) { const m = lerp2(a, b, i / 5); path([[m[0] - 0.05, m[1] - 0.012], [m[0] + 0.05, m[1] + 0.012]]); }
    const rl = p.redLine ?? 0.5;
    if (rl > 0) { ctx.strokeStyle = '#d0281c'; ctx.lineWidth = 0.014; const top = rl < 0.5 ? lerp2(a, s.kL, rl * 2) : lerp2(s.kL, s.hip, (rl - 0.5) * 1.4); path(rl < 0.5 ? [a, top] : [a, s.kL, top]); }
  }
  // hospital gown / uniform: tunic from the shoulders to just below the hips
  if (st.gown) {
    const ln = s.neck, hp = s.hip, w0 = 0.16, w1 = 0.24;
    ctx.beginPath(); ctx.moveTo(ln[0] - w0, ln[1] - 0.02); ctx.lineTo(ln[0] + w0, ln[1] - 0.02);
    ctx.lineTo(hp[0] + w1, hp[1] - 0.24); ctx.lineTo(hp[0] - w1, hp[1] - 0.24); ctx.closePath();
    ctx.fillStyle = st.gown; ctx.fill(); ctx.lineWidth = OUT * 1.2; ctx.strokeStyle = st.line; ctx.stroke();
  }
  if (st.shirt) { // short shirt / vest from the shoulders to the hips, flannel gets a plaid
    const ln = s.neck, hp = s.hip, w0 = 0.15, w1 = 0.19;
    ctx.beginPath(); ctx.moveTo(ln[0] - w0, ln[1] - 0.02); ctx.lineTo(ln[0] + w0, ln[1] - 0.02);
    ctx.lineTo(hp[0] + w1, hp[1] - 0.06); ctx.lineTo(hp[0] - w1, hp[1] - 0.06); ctx.closePath();
    const shirtPath = () => { ctx.beginPath(); ctx.moveTo(ln[0] - w0, ln[1] - 0.02); ctx.lineTo(ln[0] + w0, ln[1] - 0.02); ctx.lineTo(hp[0] + w1, hp[1] - 0.06); ctx.lineTo(hp[0] - w1, hp[1] - 0.06); ctx.closePath(); };
    ctx.fillStyle = st.shirt; ctx.fill();
    if (st.plaid) { ctx.save(); shirtPath(); ctx.clip(); ctx.strokeStyle = st.plaid; ctx.lineWidth = 0.02;
      for (let i = -3; i <= 3; i++) { path([[ln[0] + i * 0.09, ln[1] + 0.1], [hp[0] + i * 0.09, hp[1] - 0.2]]); path([[hp[0] - 0.4, hp[1] + i * 0.1 + 0.25], [hp[0] + 0.4, hp[1] + i * 0.1 + 0.25]]); }
      ctx.restore(); }
    shirtPath(); ctx.lineWidth = OUT * 1.2; ctx.strokeStyle = st.line; ctx.stroke();
  }
  if (p.backpack) { // shoulder straps
    const ln = s.neck, hp = s.hip;
    for (const sx of [-1, 1]) {
      const a = [ln[0] + sx * 0.1, ln[1] - 0.02], b = [hp[0] + sx * 0.13, hp[1] + 0.12];
      ctx.strokeStyle = st.line; ctx.lineWidth = 0.06; path([a, b]);
      ctx.strokeStyle = '#c9a66b'; ctx.lineWidth = 0.035; path([a, b]);
    }
  }
  // props held in the right hand: p.bat (barbed-wire bat), p.stick (crutch / broom handle, ground to hand)
  if (p.bat) {
    const h = s.hR, f = p.facing || 1, tip = [h[0] + 0.25 * f, h[1] + 0.62];
    ctx.strokeStyle = st.line; ctx.lineWidth = 0.09; path([h, tip]);
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 0.06; path([h, tip]);
    ctx.strokeStyle = '#b8bcc0'; ctx.lineWidth = 0.007;
    for (let i = 0; i < 9; i++) { const m = lerp2(h, tip, 0.45 + i * 0.06); path([[m[0] - 0.05, m[1] - 0.03], [m[0] + 0.05, m[1] + 0.03]]); path([[m[0] - 0.05, m[1] + 0.03], [m[0] + 0.05, m[1] - 0.03]]); }
  }
  if (p.rifle) { // rifle held across the body: stock behind the right hand, barrel past the left
    const a = s.hR, b = s.hL, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const st0 = [a[0] - ux * 0.22, a[1] - uy * 0.22], tip = [b[0] + ux * 0.38, b[1] + uy * 0.38];
    ctx.strokeStyle = st.line; ctx.lineWidth = 0.085; path([st0, tip]);
    ctx.strokeStyle = '#2f3132'; ctx.lineWidth = 0.055; path([st0, tip]);
    const m = [a[0] + ux * 0.18, a[1] + uy * 0.18]; ctx.strokeStyle = st.line; ctx.lineWidth = 0.05; path([m, [m[0] + uy * 0.13, m[1] - ux * 0.13]]);
  }
  if (p.stick) {
    const h = s.hR, g = [h[0] + 0.06 * (p.facing || 1), 0.0];
    ctx.strokeStyle = st.line; ctx.lineWidth = 0.05; path([[h[0], h[1] + 0.12], g]);
    ctx.strokeStyle = p.stick === 'pole' ? '#c9cdd0' : '#a07a4c'; ctx.lineWidth = 0.028; path([[h[0], h[1] + 0.12], g]);
  }
  // head
  const [hx, hy] = s.head, r = B.head;
  ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2);
  ctx.fillStyle = st.body; ctx.fill(); ctx.lineWidth = OUT * 1.6; ctx.strokeStyle = st.line; ctx.stroke();
  // eyes (no mouth, ever)
  const f = p.facing || 0, lk = p.look || [0, 0];
  const ex = hx + f * 0.075 + lk[0] * 0.04, ey = hy - 0.035 + lk[1] * 0.03;
  const sep = f ? 0.06 : 0.075;
  ctx.fillStyle = st.eyeColor || st.line;
  ctx.strokeStyle = st.eyeColor || st.line;
  for (const dx of [-sep, sep]) {
    if (p.eyes === 'closed') { ctx.lineWidth = 0.016; path([[ex + dx - 0.03, ey - 0.005], [ex + dx + 0.03, ey - 0.005]]); }
    else if (p.eyes === 'happy') { ctx.lineWidth = 0.018; ctx.beginPath(); ctx.arc(ex + dx, ey - 0.018, 0.028, 0.35, Math.PI - 0.35); ctx.stroke(); }
    else if (p.eyes === 'half') { // heavy-lidded: dot with a flat lid across the top
      ctx.save(); ctx.beginPath(); ctx.rect(ex + dx - 0.04, ey - 0.04, 0.08, 0.045); ctx.clip();
      ctx.beginPath(); ctx.arc(ex + dx, ey, 0.03, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.lineWidth = 0.014; path([[ex + dx - 0.036, ey + 0.006], [ex + dx + 0.036, ey + 0.006]]);
    }
    else { ctx.beginPath(); ctx.arc(ex + dx, ey, p.eyes === 'wide' ? 0.034 : 0.027, 0, Math.PI * 2); ctx.fill(); }
  }
  if (p.mouth && st !== STYLE.you && st !== STYLE.patient) { // dark open mouth (infected speaking)
    ctx.fillStyle = '#1a0d0d'; ctx.beginPath(); ctx.ellipse(hx + f * 0.06, hy - 0.11, 0.045, 0.03 + 0.05 * p.mouth, 0, 0, 7); ctx.fill();
  }
  if (p.eyes === 'wide') { // tiny pupils' glint
    ctx.fillStyle = st.body;
    for (const dx of [-sep, sep]) { ctx.beginPath(); ctx.arc(ex + dx + 0.01, ey + 0.012, 0.008, 0, 7); ctx.fill(); }
  }
  if (p.brows) { // eyebrows (thumbnails): 'panic' = inner ends raised, 'determined' = inner ends pulled down
    ctx.strokeStyle = st.line; ctx.lineWidth = 0.026;
    const up = p.brows === 'panic' ? 1 : -1;
    for (const dx of [-sep, sep]) {
      const inner = dx < 0 ? 1 : -1, bx = ex + dx, by = ey + (p.brows === 'panic' ? 0.068 : 0.055);
      path([[bx - inner * 0.04, by - up * 0.01], [bx + inner * 0.035, by + up * 0.022]]);
    }
  }
  if (p.sweat) { // sweat drops beside the head
    for (const [ox, oy, k] of [[r * 1.05, 0.06, 1], [-r * 1.12, 0.0, 0.8], [r * 1.25, -0.06, 0.65]]) {
      const x = hx + ox, y = hy + oy, d = 0.032 * k;
      ctx.beginPath(); ctx.moveTo(x, y + d * 1.9); ctx.quadraticCurveTo(x + d, y, x, y - d); ctx.quadraticCurveTo(x - d, y, x, y + d * 1.9); ctx.closePath();
      ctx.fillStyle = '#bfe6ff'; ctx.fill(); ctx.lineWidth = 0.009; ctx.strokeStyle = st.line; ctx.stroke();
    }
  }
  if (st.stubble) { // unshaven: stipple on the lower face
    ctx.fillStyle = 'rgba(40,36,32,0.4)';
    for (let i = 0; i < 46; i++) { const a = Math.PI * (1.08 + 0.84 * ((i * 0.618) % 1)), d = r * (0.8 + 0.17 * ((i * 0.37) % 1)); ctx.beginPath(); ctx.arc(hx + f * 0.03 + Math.cos(a) * d, hy + Math.sin(a) * d, 0.0075, 0, 7); ctx.fill(); }
  }
  if (st.mask || p.mask) { // scarf over nose and mouth
    ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, r + 0.004, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = p.mask || st.mask; ctx.fillRect(hx - r - 0.01, hy - r - 0.01, 2 * r + 0.02, r * 0.95);
    ctx.restore();
    ctx.beginPath(); ctx.arc(hx, hy, r, Math.PI * 1.08, Math.PI * 1.92); ctx.lineWidth = OUT * 1.6; ctx.strokeStyle = st.line; ctx.stroke();
    ctx.fillStyle = p.mask || st.mask; ctx.beginPath(); ctx.moveTo(hx - f * 0.15, hy - 0.12); ctx.lineTo(hx - f * 0.3, hy - 0.26); ctx.lineTo(hx - f * 0.2, hy - 0.28); ctx.closePath(); ctx.fill();
  }
  // the mark
  if (st.bandana) { // knotted neckerchief, drawn under the chin
    const tilt = p.lean || 0;
    ctx.save(); ctx.translate(s.neck[0], s.neck[1]); ctx.rotate(-tilt);
    ctx.beginPath(); ctx.moveTo(-0.11, 0.07); ctx.quadraticCurveTo(0, 0.02, 0.11, 0.07); ctx.lineTo(0, -0.1); ctx.closePath();
    ctx.fillStyle = '#c8322b'; ctx.fill(); ctx.lineWidth = OUT * 1.1; ctx.strokeStyle = st.line; ctx.stroke();
    ctx.fillStyle = '#f4f1e8'; for (const [x, y] of [[-0.05, 0.04], [0.04, 0.03], [0, -0.03]]) { ctx.beginPath(); ctx.arc(x, y, 0.009, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  if (st.mark === 'strawhat') {
    const tilt = (p.headTilt || 0) + (p.lean || 0);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-tilt);
    ctx.lineWidth = OUT * 1.4; ctx.strokeStyle = st.line;
    // brim: a wide flat ellipse resting on the head
    ctx.beginPath(); ctx.ellipse(0, 0.085, r * 1.95, 0.055, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f2bd1d'; ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip(); ctx.lineWidth = 0.008; ctx.strokeStyle = 'rgba(150,100,10,0.55)';
    for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(i * 0.07, 0.03); ctx.lineTo(i * 0.085, 0.14); ctx.stroke(); }
    ctx.restore();
    // crown: rounded block with a pinched top
    ctx.beginPath(); ctx.moveTo(-r * 0.78, 0.095);
    ctx.lineTo(-r * 0.7, 0.29); ctx.quadraticCurveTo(-r * 0.35, 0.335, 0, 0.3); ctx.quadraticCurveTo(r * 0.35, 0.335, r * 0.7, 0.29);
    ctx.lineTo(r * 0.78, 0.095); ctx.closePath();
    ctx.fillStyle = '#f2bd1d'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.rect(-r * 0.76, 0.1, r * 1.52, 0.05); ctx.fillStyle = '#d49b10'; ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (st.mark === 'beanie') {
    const tilt = (p.headTilt || 0) + (p.lean || 0);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-tilt);
    ctx.beginPath(); ctx.arc(0, 0.05, r * 1.02, 0.1, Math.PI - 0.1); ctx.closePath();
    ctx.fillStyle = st === STYLE.shadow ? '#6b5a1c' : '#f2bd1d'; ctx.fill();
    ctx.lineWidth = OUT * 1.5; ctx.strokeStyle = st.line; ctx.stroke();
    ctx.fillStyle = st === STYLE.shadow ? '#5a4b16' : '#d49b10';
    ctx.beginPath(); ctx.rect(-r * 0.98, 0.06, r * 1.96, 0.065); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, r + 0.05, 0.045, 0, 7); ctx.fillStyle = st === STYLE.shadow ? '#6b5a1c' : '#f2bd1d'; ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (st.mark === 'cap') {
    // hunter's cap: dome + bill pointing the way he faces (front view: short bill straight down)
    const tilt = (p.headTilt || 0) + (p.lean || 0), f = p.facing || 0;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-tilt);
    ctx.lineWidth = OUT * 1.4; ctx.strokeStyle = st.line;
    ctx.beginPath(); ctx.arc(0, 0.04, r * 1.03, 0.05, Math.PI - 0.05); ctx.closePath();
    ctx.fillStyle = '#ff8c1a'; ctx.fill(); ctx.stroke();
    ctx.beginPath();
    if (f) ctx.ellipse(f * r * 1.05, 0.055, r * 0.62, 0.035, 0, 0, Math.PI * 2);
    else ctx.ellipse(0, 0.035, r * 0.95, 0.04, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e8670c'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, r * 1.03 + 0.035, 0.022, 0, 7); ctx.fillStyle = '#ff8c1a'; ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (st.mark === 'guardcap') { // security guard's peaked cap, dark navy
    const tilt = (p.headTilt || 0) + (p.lean || 0), f = p.facing || 0;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-tilt);
    ctx.lineWidth = OUT * 1.4; ctx.strokeStyle = st.line;
    ctx.beginPath(); ctx.moveTo(-r * 1.0, 0.07); ctx.lineTo(-r * 1.1, 0.2); ctx.lineTo(r * 1.1, 0.2); ctx.lineTo(r * 1.0, 0.07); ctx.closePath();
    ctx.fillStyle = '#1f2838'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.rect(-r * 0.25, 0.1, r * 0.5, 0.06); ctx.fillStyle = '#c9a23a'; ctx.fill();
    ctx.beginPath();
    if (f) ctx.ellipse(f * r * 0.95, 0.07, r * 0.55, 0.03, 0, 0, Math.PI * 2); else ctx.ellipse(0, 0.06, r * 0.9, 0.035, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#121822'; ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (st.mark === 'bedhead' || st.mark === 'bluecap') { // messy just-woke-up hair: uneven tufts
    const tilt = (p.headTilt || 0) + (p.lean || 0), f = p.facing || 0;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-tilt);
    ctx.fillStyle = '#3b2a1e'; ctx.strokeStyle = st.line; ctx.lineWidth = OUT * 1.2;
    ctx.beginPath(); ctx.arc(0, 0.02, r * 1.04, 0.15, Math.PI - 0.15); ctx.closePath(); ctx.fill();
    const tufts = [[-0.19, 0.09, -0.32, 0.2], [-0.12, 0.17, -0.18, 0.31], [-0.03, 0.2, 0.02, 0.33], [0.07, 0.19, 0.17, 0.3], [0.16, 0.12, 0.3, 0.17], [0.2, 0.04, 0.29, 0.0]];
    for (const [x, y, tx, ty] of tufts) { ctx.beginPath(); ctx.moveTo(x - 0.05, y - 0.04); ctx.lineTo(tx, ty); ctx.lineTo(x + 0.05, y - 0.02); ctx.closePath(); ctx.fill(); }
    if (st.mark === 'bluecap') { // blue baseball cap over it, bill toward the facing side
      ctx.beginPath(); ctx.arc(0, 0.05, r * 1.04, 0.05, Math.PI - 0.05); ctx.closePath(); ctx.fillStyle = '#1f5fbf'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); if (f) ctx.ellipse(f * r * 1.1, 0.06, r * 0.65, 0.035, 0, 0, Math.PI * 2); else ctx.ellipse(0, 0.04, r * 0.95, 0.04, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#17478f'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, r * 1.04 + 0.05, 0.02, 0, 7); ctx.fillStyle = '#1f5fbf'; ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  } else if (st.mark === 'helmet') { // olive combat helmet with a rim
    ctx.beginPath(); ctx.arc(hx, hy + 0.03, r * 1.12, 0.05, Math.PI - 0.05); ctx.closePath(); ctx.fillStyle = '#4b5a3a'; ctx.fill(); ctx.lineWidth = OUT * 1.2; ctx.strokeStyle = st.line; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx, hy + 0.04, r * 1.28, 0.03, 0, 0, Math.PI * 2); ctx.fillStyle = '#3f4c31'; ctx.fill(); ctx.stroke();
  } else if (st.mark === 'buzz') { // shaved head: dark shadow on the crown
    ctx.beginPath(); ctx.arc(hx, hy + 0.02, r * 1.0, 0.3, Math.PI - 0.3); ctx.closePath(); ctx.fillStyle = 'rgba(40,36,32,0.55)'; ctx.fill();
  } else if (st.mark === 'hair') {
    ctx.beginPath(); ctx.arc(hx, hy + 0.02, r * 1.05, 0.25, Math.PI - 0.25); ctx.closePath();
    ctx.fillStyle = '#26262b'; ctx.fill();
  }
}

// A figure = canvas + texture + camera-facing plane that casts a real (alpha-tested) shadow.
export class Figure {
  constructor(style) {
    this.style = style;
    this.lo = this._tex(512);
    this.hi = this._tex(1600);
    const geo = new THREE.PlaneGeometry(W_M, H_M);
    geo.translate(0, H_M / 2 - PAD, 0);
    this.mat = new THREE.MeshStandardMaterial({
      map: this.lo.tex, alphaTest: 0.5, side: THREE.DoubleSide, transparent: false,
      emissive: new THREE.Color('#ffffff'), emissiveMap: this.lo.tex, emissiveIntensity: 0.07, roughness: 0.9,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.lo.tex, alphaTest: 0.5 });
    this.mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map: this.lo.tex, alphaTest: 0.5 });
  }
  _tex(w) {
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.round(w * H_M / W_M);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    return { c, ctx: c.getContext('2d'), tex };
  }
  // pose in figure space; at = world [x,y,z]; cam = THREE.Camera (plane yaws to face it)
  set(pose, at, cam, hires = false) {
    const t = hires ? this.hi : this.lo;
    if (this.mat.map !== t.tex) {
      this.mat.map = this.mat.emissiveMap = t.tex;
      this.mesh.customDepthMaterial.map = t.tex; this.mesh.customDistanceMaterial.map = t.tex;
      this.mat.needsUpdate = true; this.mesh.customDepthMaterial.needsUpdate = true; this.mesh.customDistanceMaterial.needsUpdate = true;
    }
    const { c, ctx } = t;
    const k = c.width / W_M;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(k, 0, 0, -k, c.width / 2, c.height - PAD * k);
    drawFigure(ctx, solve(pose), pose, this.style);
    t.tex.needsUpdate = true;
    this.mesh.position.set(at[0], at[1], at[2]);
    const dx = cam.position.x - at[0], dz = cam.position.z - at[2];
    this.mesh.rotation.set(0, Math.atan2(dx, dz), 0);
    this.mesh.visible = true;
  }
  hide() { this.mesh.visible = false; }
}

// ---- pose library ---------------------------------------------------------------
export function stand(o = {}) {
  const f = o.facing ?? 0;
  return {
    hip: [0, 0.93], lean: o.lean || 0, headTilt: o.headTilt || 0, facing: f,
    footL: [-0.16, 0.02], footR: [0.16, 0.02], legBend: f || 1,
    handL: o.handL || [-0.22, 0.42], handR: o.handR || [0.22, 0.42],
    armBendL: 1, armBendR: -1, eyes: o.eyes || 'open', look: o.look,
  };
}

// seated, seen from the front: thighs come at the camera so knees sit just below the hips
export function sit(o = {}) {
  const f = o.facing ?? 0;
  const hy = 0.5 + (o.slump || 0) * -0.04;
  return {
    hip: [0, hy], lean: o.lean || 0, headTilt: o.headTilt || 0, facing: f,
    kneeL: [-0.15, hy - 0.04], kneeR: [0.15, hy - 0.04], footL: [-0.17, 0.02], footR: [0.17, 0.02],
    handL: o.handL || [-0.16, hy + 0.04], handR: o.handR || [0.16, hy + 0.04],
    armBendL: 1, armBendR: -1, eyes: o.eyes || 'open', look: o.look,
  };
}

// profile walk with planted feet. d = metres travelled, dir = +1/-1 (walking toward +x/-x in canvas)
// returns {pose, x}: x is the figure origin offset to add to the world position (= d * dir)
export function walk(d, dir, o = {}) {
  const S = 0.72, h = S / 2;
  const i = Math.floor(d / h), f = d / h - i;
  const planted = (i + 0.5) * h, from = (i - 0.5) * h, to = (i + 1.5) * h;
  const e = f * f * (3 - 2 * f);
  const swing = from + (to - from) * e, lift = Math.sin(Math.PI * f) * 0.13;
  const even = i % 2 === 0;
  const footA = [(planted - d) * dir, 0.02], footB = [(swing - d) * dir, 0.02 + lift];
  const bob = 0.9 + 0.03 * Math.cos(2 * Math.PI * f);
  const arm = 0.32 * Math.sin(Math.PI * (even ? f : f + 1));
  const lean = (o.lean ?? 0.08) * dir;
  const shx = Math.sin(lean) * 0.53, shy = bob + Math.cos(lean) * 0.53;
  return {
    hip: [0, bob], lean, headTilt: (o.headTilt || 0) * dir, facing: dir,
    footL: even ? footA : footB, footR: even ? footB : footA, legBend: dir,
    handL: [shx + Math.sin(arm) * 0.6 * dir, shy - Math.cos(arm) * 0.6],
    handR: [shx - Math.sin(arm) * 0.6 * dir, shy - Math.cos(arm) * 0.6],
    armBendL: -dir, armBendR: -dir, eyes: o.eyes || 'open', look: o.look,
  };
}

// fast run cycle (no planting: used through a window at speed)
export function run(phase, dir) {
  const s = Math.sin(phase), c = Math.cos(phase);
  return {
    hip: [0, 0.92 + 0.05 * Math.abs(c)], lean: 0.32 * dir, headTilt: 0.1 * dir, facing: dir,
    footL: [0.38 * s * dir, 0.05 + Math.max(0, c) * 0.28], footR: [-0.38 * s * dir, 0.05 + Math.max(0, -c) * 0.28], legBend: dir,
    handL: [(-0.3 * s + 0.15) * dir, 1.18 - 0.12 * Math.abs(s)], handR: [(0.3 * s + 0.15) * dir, 1.18 - 0.12 * Math.abs(s)],
    armBendL: -dir, armBendR: -dir, eyes: 'wide',
  };
}
