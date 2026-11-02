// Biscuit: a German shepherd in the flat stickman style, drawn in profile on a 2D canvas.
// Space: metres, y up, ground at y = 0, the dog faces +x (f = -1 mirrors the whole drawing, never single points).
// Every pose is built from one skeleton (joint angles + fixed bone lengths), so shapes cannot tear apart.
//   p = { f: ±1, mode: 'stand'|'walk'|'run'|'creep'|'sit'|'lie'|'swim', step (gait phase, radians),
//         growl, tongue, hackles, ears (0 up .. 1 flat back), tail (-1 low .. 1 high wag), wag (radians),
//         head (-1 down .. 1 up), sleep (lie only: chin on paws, eyes shut), collar, tornEar (V notch in the near ear), dark (black silhouette with glowing eyes), col / saddle / light (colours) }

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ADD = (a, b) => [a[0] + b[0], a[1] + b[1]];
const POL = (a, len) => [Math.cos(a) * len, Math.sin(a) * len];
const MIX = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

export const SHEPHERD = { col: '#b97a3e', saddle: '#1e1813', light: '#dcae6e', muzzle: '#2a211b', ear: '#d98f86', line: '#16120f', collar: '#b02a20', tag: '#d8b13a' };

// leg = chain of 3 bones from a hip/shoulder joint. a0 = absolute angle of bone 1, then relative bends.
function chain(root, lens, a0, b1, b2) {
  const k = ADD(root, POL(a0, lens[0]));
  const a1 = a0 + b1, h = ADD(k, POL(a1, lens[1]));
  const a2 = a1 + b2, paw = ADD(h, POL(a2, lens[2]));
  return [root, k, h, paw];
}
const FRONT = [0.2, 0.2, 0.12], HIND = [0.24, 0.22, 0.14];
const DOWN = -Math.PI / 2;

// one leg's angles for the gait: phase ph in radians. returns [a0, b1, b2]
function frontLeg(mode, ph) {
  if (mode === 'walk' || mode === 'creep' || mode === 'run') {
    const amp = mode === 'run' ? 0.55 : 0.32, s = Math.sin(ph), lift = Math.max(0, Math.cos(ph));
    return [DOWN + amp * s, -0.15 - 0.9 * lift * (mode === 'run' ? 1.2 : 1), 0.25 + 0.7 * lift];
  }
  return [DOWN + 0.05, -0.08, 0.2];
}
function hindLeg(mode, ph) {
  if (mode === 'walk' || mode === 'creep' || mode === 'run') {
    const amp = mode === 'run' ? 0.5 : 0.3, s = Math.sin(ph), lift = Math.max(0, Math.cos(ph));
    return [DOWN - 0.35 + amp * s, 0.95 + 0.5 * lift, -0.75 - 0.3 * lift];
  }
  return [DOWN - 0.35, 0.95, -0.72];
}

// skeleton for a mode. Returns body anchor points + legs, all in dog space.
function skeleton(p) {
  const mode = p.mode || 'stand', ph = p.step || 0;
  const bob = mode === 'walk' ? 0.012 * Math.cos(ph * 2) : mode === 'run' ? 0.04 * Math.cos(ph * 2) : 0;
  let low = mode === 'creep' ? 0.14 : 0;
  const sk = { mode };
  if (mode === 'sit') {
    sk.withers = [0.22, 0.74]; sk.hip = [-0.2, 0.3]; sk.chest = [0.3, 0.42]; sk.rump = [-0.32, 0.16];
    sk.neck = [0.36, 0.92]; sk.head = [0.42 + 0.02 * (p.head || 0), 1.08 + 0.04 * (p.head || 0)];
    sk.legsFar = [chain([0.26, 0.52], FRONT, DOWN + 0.06, -0.05, 0.25), null];
    sk.legsNear = [chain([0.31, 0.5], FRONT, DOWN - 0.02, -0.05, 0.3), null];
    sk.thigh = [-0.16, 0.2]; // folded hind leg: big thigh oval on the ground + paw forward
    sk.hindPaw = [[0.02, 0.02], [0.08, 0.02]];
    sk.tailRoot = [-0.36, 0.14]; sk.tailDir = Math.PI + 0.1;
    return sk;
  }
  if (mode === 'lie') {
    sk.withers = [0.24, 0.42]; sk.hip = [-0.34, 0.36]; sk.chest = [0.3, 0.12]; sk.rump = [-0.48, 0.24];
    sk.neck = [0.4, 0.56]; sk.head = [0.56, 0.6 + 0.05 * (p.head || 0)];
    if (p.sleep) { sk.neck = [0.38, 0.44]; sk.head = [0.6, 0.21]; } // asleep: chin resting on the front paws
    sk.legsFar = []; sk.legsNear = [];
    sk.paws = [[[0.36, 0.1], [0.74, 0.05]], [[0.32, 0.08], [0.68, 0.03]]];
    sk.thigh = [-0.3, 0.2]; sk.hindPaw = [[-0.08, 0.04], [-0.02, 0.03]];
    sk.tailRoot = [-0.5, 0.26]; sk.tailDir = Math.PI + 0.05;
    return sk;
  }
  const y = bob - low;
  sk.withers = [0.3, 0.7 + y]; sk.hip = [-0.34, 0.63 + y]; sk.chest = [0.3, 0.36 + y]; sk.rump = [-0.47, 0.56 + y];
  sk.neck = [0.44, 0.82 + y - low * 0.4]; sk.head = [0.6 + low * 0.3, 0.92 + y - low * 0.9 + 0.06 * (p.head || 0)];
  const sh = [0.3, 0.5 + y], hp = [-0.33, 0.5 + y];
  const sF = frontLeg(mode, ph), sF2 = frontLeg(mode, ph + Math.PI), sH = hindLeg(mode, ph + Math.PI * 0.5), sH2 = hindLeg(mode, ph + Math.PI * 1.5);
  // creeping: legs bent more so the body sits lower but paws still reach the ground
  const crouch = (a, k) => [a[0], a[1] - k, a[2] + k];
  sk.legsFar = [chain([sh[0] - 0.04, sh[1]], FRONT, ...crouch(sF2, low * 2.2)), chain([hp[0] - 0.04, hp[1]], HIND, ...crouch(sH2, -low * 1.6))];
  sk.legsNear = [chain(sh, FRONT, ...crouch(sF, low * 2.2)), chain(hp, HIND, ...crouch(sH, -low * 1.6))];
  // keep every paw on or above the ground: lift the whole dog if a planted paw would sink
  const minY = Math.min(...[...sk.legsFar, ...sk.legsNear].map(c => c[3][1]));
  if (minY < 0.02 && mode !== 'swim') { const d = 0.02 - minY; for (const k of ['withers', 'hip', 'chest', 'rump', 'neck', 'head']) sk[k] = [sk[k][0], sk[k][1] + d]; [...sk.legsFar, ...sk.legsNear].forEach(c => c.forEach(q => (q[1] += d))); }
  sk.tailRoot = [sk.rump[0] + 0.02, sk.rump[1] + 0.03]; sk.tailDir = Math.PI + 0.75 - 0.35 * (p.tail || 0);
  return sk;
}

function strokeFill(g, C, fill, w) { g.lineWidth = w; g.strokeStyle = C.line; g.stroke(); if (fill) { g.fillStyle = fill; g.fill(); } }
function leg(g, C, c, col, wTop) {
  // tapered limb: draw outline then fill, segment by segment, plus a paw
  const ws = [wTop, wTop * 0.7, wTop * 0.55];
  for (const pass of [0, 1]) {
    for (let i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo(...c[i]); g.lineTo(...c[i + 1]);
      g.lineCap = 'round'; g.lineWidth = ws[i] + (pass ? 0 : 0.03); g.strokeStyle = pass ? col : C.line; g.stroke();
    }
  }
  const paw = c[3];
  g.beginPath(); g.ellipse(paw[0] + 0.03, Math.max(paw[1], 0.025), 0.05, 0.028, 0, 0, TAU); strokeFill(g, C, col, 0.02);
}

export function drawDog(g, p = {}) {
  const C = { ...SHEPHERD, ...(p.colors || {}) };
  if (p.col) C.col = p.col;
  const dark = !!p.dark;
  if (dark) { for (const k of ['col', 'saddle', 'light', 'muzzle', 'ear', 'collar']) C[k] = '#050608'; C.line = '#050608'; }
  if (p.plain) { C.saddle = C.col; C.muzzle = C.col; } // stray dogs: no shepherd markings
  const mode = p.mode || 'stand';
  g.save(); g.scale(p.f === -1 ? -1 : 1, 1); g.lineJoin = 'round'; g.lineCap = 'round';
  if (mode === 'swim') { drawSwim(g, C, p, dark); g.restore(); return; }
  const sk = skeleton(p);
  const farCol = dark ? C.col : shade(C.col, 0.78);
  // far legs (behind the body)
  sk.legsFar.forEach((c, i) => c && leg(g, C, c, farCol, i ? 0.085 : 0.07));
  if (sk.paws) sk.paws.forEach(([a, b], i) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineWidth = 0.1; g.strokeStyle = C.line; g.stroke(); g.lineWidth = 0.07; g.strokeStyle = i ? C.col : farCol; g.stroke(); });
  // tail (bushy, hangs low with a gentle curve, black on top)
  drawTail(g, C, sk, p);
  // body
  const { withers: W, hip: H, chest: Ch, rump: R, neck: N } = sk;
  const belly = MIX(Ch, R, 0.55), tuck = [belly[0], belly[1] + 0.07];
  const gy = v => Math.max(0.03, v); // nothing of the body goes below the ground
  const body = new Path2D();
  body.moveTo(N[0] - 0.04, N[1]);
  body.quadraticCurveTo(W[0], W[1] + 0.04, MIX(W, H, 0.5)[0], MIX(W, H, 0.5)[1] + 0.01);
  body.quadraticCurveTo(H[0], H[1] + 0.03, R[0], R[1]);
  body.quadraticCurveTo(R[0] - 0.05, gy(R[1] - 0.18), R[0] + 0.1, gy(R[1] - 0.26));
  body.quadraticCurveTo(tuck[0] - 0.05, gy(tuck[1] - 0.03), tuck[0] + 0.05, gy(tuck[1] - 0.04));
  body.quadraticCurveTo(Ch[0] - 0.08, gy(Ch[1] - 0.04), Ch[0] + 0.06, gy(Ch[1] + 0.02));
  body.quadraticCurveTo(Ch[0] + 0.2, Ch[1] + 0.12, N[0] + 0.1, N[1] - 0.06);
  body.closePath();
  g.fillStyle = C.col; g.fill(body);
  if (!dark) {
    g.save(); g.clip(body);
    // light chest/belly fur
    g.fillStyle = C.light; g.beginPath(); g.ellipse(Ch[0] + 0.05, Ch[1] + 0.05, 0.14, 0.11, 0.4, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(belly[0], tuck[1] - 0.05, 0.22, 0.05, 0, 0, TAU); g.fill();
    // black saddle over the back, from the withers to the rump
    g.fillStyle = C.saddle; g.beginPath();
    g.moveTo(W[0] + 0.08, W[1] + 0.2); g.lineTo(W[0] + 0.06, W[1] - 0.06);
    g.quadraticCurveTo(MIX(W, H, 0.5)[0], MIX(W, H, 0.5)[1] - 0.2, H[0] - 0.02, H[1] - 0.1);
    g.lineTo(R[0] - 0.1, R[1] + 0.02); g.lineTo(R[0] - 0.1, R[1] + 0.3); g.closePath(); g.fill();
    g.restore();
  }
  g.lineWidth = 0.024; g.strokeStyle = C.line; g.stroke(body);
  // hind thigh (big muscular oval) + near legs
  if (mode === 'sit' || mode === 'lie') {
    g.beginPath(); g.ellipse(sk.thigh[0], Math.max(sk.thigh[1], 0.15), 0.17, 0.13, mode === 'sit' ? 0.5 : 0.1, 0, TAU); strokeFill(g, C, C.col, 0.024);
    const [a, b] = sk.hindPaw; g.beginPath(); g.moveTo(sk.thigh[0], sk.thigh[1] - 0.08); g.lineTo(...b); g.lineWidth = 0.09; g.strokeStyle = C.line; g.stroke(); g.lineWidth = 0.06; g.strokeStyle = C.col; g.stroke();
    g.beginPath(); g.ellipse(b[0] + 0.03, 0.03, 0.055, 0.03, 0, 0, TAU); strokeFill(g, C, C.col, 0.02);
  } else {
    const hl = sk.legsNear[1];
    g.beginPath(); g.ellipse(hl[0][0] + 0.02, hl[0][1] - 0.02, 0.13, 0.15, -0.3, 0, TAU); strokeFill(g, C, C.col, 0.022);
    leg(g, C, hl, C.col, 0.085);
  }
  if (sk.legsNear[0]) leg(g, C, sk.legsNear[0], C.col, 0.075);
  if (sk.paws) { const [a, b] = sk.paws[1]; g.beginPath(); g.ellipse(b[0], b[1] + 0.01, 0.055, 0.03, 0, 0, TAU); strokeFill(g, C, C.col, 0.02); }
  if (p.hackles) { // raised fur along the back
    g.fillStyle = dark ? C.col : C.saddle; g.strokeStyle = C.line; g.lineWidth = 0.016;
    for (let i = 0; i < 8; i++) { const q = MIX(W, H, i / 7.5), n = [q[0] - 0.03, q[1] + 0.01]; g.beginPath(); g.moveTo(n[0] - 0.035, n[1]); g.lineTo(n[0] + 0.01, n[1] + 0.09); g.lineTo(n[0] + 0.04, n[1]); g.closePath(); g.fill(); g.stroke(); }
  }
  // neck ruff + head
  drawHead(g, C, sk, p, dark);
  g.restore();
}

function drawTail(g, C, sk, p) {
  const r = sk.tailRoot, a = sk.tailDir + (p.wag ? 0.18 * Math.sin(p.wag) : 0);
  const mid = ADD(r, POL(a - 0.25, 0.22)), tip = ADD(mid, POL(a + 0.35, 0.2));
  g.beginPath();
  g.moveTo(r[0] + 0.03, r[1] + 0.04);
  g.quadraticCurveTo(mid[0] + 0.02, mid[1] + 0.06, tip[0], tip[1]);
  g.quadraticCurveTo(mid[0] - 0.06, mid[1] - 0.07, r[0] - 0.01, r[1] - 0.06);
  g.closePath(); strokeFill(g, C, C.col, 0.022);
  g.beginPath(); g.moveTo(r[0] + 0.02, r[1] + 0.03); g.quadraticCurveTo(mid[0] + 0.01, mid[1] + 0.045, MIX(mid, tip, 0.7)[0], MIX(mid, tip, 0.7)[1] + 0.02);
  g.lineWidth = 0.04; g.strokeStyle = C.saddle; g.stroke();
}

function drawHead(g, C, sk, p, dark) {
  const N = sk.neck, Hd = sk.head;
  // thick neck joining body to head
  g.beginPath(); g.moveTo(N[0] - 0.08, N[1] - 0.02); g.lineTo(Hd[0] - 0.07, Hd[1] + 0.04); g.lineTo(Hd[0] + 0.04, Hd[1] - 0.1); g.lineTo(N[0] + 0.12, N[1] - 0.18); g.closePath();
  g.fillStyle = C.col; g.fill();
  if (!dark) { g.save(); g.clip(); g.fillStyle = C.saddle; g.beginPath(); g.moveTo(N[0] - 0.1, N[1]); g.lineTo(Hd[0] - 0.08, Hd[1] + 0.06); g.lineTo(Hd[0] - 0.12, Hd[1] - 0.02); g.lineTo(N[0] - 0.02, N[1] - 0.12); g.closePath(); g.fill(); g.restore(); }
  g.beginPath(); g.moveTo(N[0] - 0.08, N[1] - 0.02); g.lineTo(Hd[0] - 0.07, Hd[1] + 0.04); g.moveTo(Hd[0] + 0.04, Hd[1] - 0.1); g.lineTo(N[0] + 0.12, N[1] - 0.18); g.lineWidth = 0.024; g.strokeStyle = C.line; g.stroke();
  if (p.collar && !dark) { g.beginPath(); g.moveTo(MIX(N, Hd, 0.55)[0] - 0.08, MIX(N, Hd, 0.55)[1] + 0.03); g.lineTo(MIX(N, Hd, 0.55)[0] + 0.07, MIX(N, Hd, 0.55)[1] - 0.12); g.lineWidth = 0.05; g.strokeStyle = C.line; g.stroke(); g.lineWidth = 0.034; g.strokeStyle = C.collar; g.stroke();
    const t = [MIX(N, Hd, 0.55)[0] + 0.05, MIX(N, Hd, 0.55)[1] - 0.15]; g.beginPath(); g.arc(t[0], t[1], 0.028, 0, TAU); strokeFill(g, C, C.tag, 0.012); }
  g.save(); g.translate(Hd[0], Hd[1]);
  const tilt = clamp((p.head || 0) * 0.25, -0.35, 0.35) + (sk.mode === 'creep' ? -0.25 : 0); g.rotate(tilt);
  const earBack = clamp(p.growl ? 0.85 : (p.ears ?? (p.sleep ? 0.35 : 0)), 0, 1);
  // ears: tall triangles, rotate back toward the neck when flattened
  for (const [dx, sc, far] of [[-0.06, 0.95, true], [0.0, 1, false]]) {
    g.save(); g.translate(dx, 0.06); g.rotate(earBack * 1.0);
    g.beginPath(); g.moveTo(-0.045, 0); g.quadraticCurveTo(-0.04, 0.12 * sc, -0.005, 0.2 * sc);
    if (p.tornEar && !far) { g.lineTo(0.022, 0.15); g.lineTo(-0.02, 0.118); g.lineTo(0.034, 0.088); g.quadraticCurveTo(0.045, 0.05, 0.055, 0); } // a V-shaped tear in the front edge
    else g.quadraticCurveTo(0.04, 0.1 * sc, 0.055, 0);
    g.closePath();
    strokeFill(g, C, far && !dark ? shade(C.col, 0.8) : C.col, 0.02);
    if (!dark && !far) { const pt = p.tornEar ? 0.09 : 0.15; g.beginPath(); g.moveTo(-0.018, 0.02); g.quadraticCurveTo(-0.015, pt * 0.66, 0.0, pt); g.quadraticCurveTo(0.025, 0.08, 0.03, 0.02); g.closePath(); g.fillStyle = C.ear; g.fill(); }
    g.restore();
  }
  // skull
  g.beginPath(); g.ellipse(0, 0, 0.12, 0.1, 0, 0, TAU); strokeFill(g, C, C.col, 0.022);
  // muzzle: long wedge, dark
  const open = p.growl ? 0.05 : p.tongue ? 0.035 : 0;
  g.beginPath(); g.moveTo(0.04, 0.06); g.quadraticCurveTo(0.17, 0.05, 0.26, 0.0); g.lineTo(0.26, -0.035); g.quadraticCurveTo(0.16, -0.05, 0.05, -0.07); g.closePath();
  strokeFill(g, C, C.muzzle, 0.022);
  // lower jaw
  g.beginPath(); g.moveTo(0.05, -0.07); g.quadraticCurveTo(0.14, -0.08 - open, 0.22, -0.06 - open * 1.4); g.lineTo(0.2, -0.045 - open * 0.5); g.quadraticCurveTo(0.12, -0.05, 0.06, -0.045); g.closePath();
  strokeFill(g, C, C.muzzle, 0.018);
  if (!dark && (p.growl || p.tongue)) {
    g.fillStyle = '#5a1a1a'; g.beginPath(); g.moveTo(0.07, -0.05); g.quadraticCurveTo(0.15, -0.055, 0.23, -0.04); g.quadraticCurveTo(0.16, -0.06 - open, 0.07, -0.06); g.closePath(); g.fill();
    if (p.growl) { g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const x = 0.1 + i * 0.033; g.beginPath(); g.moveTo(x, -0.035); g.lineTo(x + 0.012, -0.06); g.lineTo(x + 0.024, -0.035); g.closePath(); g.fill(); } }
    if (p.tongue && !p.growl) { g.fillStyle = '#d97a86'; g.beginPath(); g.ellipse(0.13, -0.11, 0.035, 0.055, 0.2, 0, TAU); g.fill(); g.lineWidth = 0.012; g.strokeStyle = C.line; g.stroke(); }
  }
  if (p.growl && !dark) { g.strokeStyle = C.line; g.lineWidth = 0.01; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(0.1 + i * 0.03, 0.04); g.lineTo(0.12 + i * 0.03, 0.06); g.stroke(); } }
  // nose
  g.beginPath(); g.ellipse(0.262, -0.012, 0.025, 0.02, 0, 0, TAU); g.fillStyle = dark ? C.line : '#0b0908'; g.fill();
  // eye (with a tan brow mark) — glows yellow in the dark
  if (dark) { g.fillStyle = '#ffd23a'; g.beginPath(); g.ellipse(0.05, 0.02, 0.024, 0.013, -0.2, 0, TAU); g.fill(); }
  else if (p.sleep) { // closed eye: a soft downward curve under the tan brow mark
    g.fillStyle = C.light; g.beginPath(); g.ellipse(0.045, 0.045, 0.03, 0.014, -0.2, 0, TAU); g.fill();
    g.beginPath(); g.arc(0.05, 0.03, 0.026, Math.PI * 1.2, Math.PI * 1.85); g.lineWidth = 0.012; g.strokeStyle = C.line; g.stroke();
  }
  else {
    g.fillStyle = C.light; g.beginPath(); g.ellipse(0.045, 0.045, 0.03, 0.014, -0.2, 0, TAU); g.fill();
    g.fillStyle = '#3a2210'; g.beginPath(); g.ellipse(0.05, 0.015, 0.022, 0.018, 0, 0, TAU); g.fill();
    g.fillStyle = '#000'; g.beginPath(); g.arc(0.055, 0.015, 0.011, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0.06, 0.022, 0.005, 0, TAU); g.fill();
  }
  g.restore();
}

function drawSwim(g, C, p, dark) {
  // only the back and head above the waterline (y = 0), paddling ripples
  g.beginPath(); g.moveTo(-0.45, 0); g.quadraticCurveTo(-0.1, 0.12, 0.3, 0.06); g.lineTo(0.3, 0); g.closePath(); strokeFill(g, C, dark ? C.col : C.saddle, 0.022);
  const sk = { neck: [0.32, 0.08], head: [0.46, 0.2], mode: 'swim' };
  drawHead(g, C, sk, { ...p, head: 0.8 }, dark);
  g.strokeStyle = 'rgba(220,235,245,0.85)'; g.lineWidth = 0.02;
  for (const x of [-0.55, -0.25, 0.1, 0.62]) { const k = Math.sin((p.step || 0) + x * 5) * 0.03; g.beginPath(); g.moveTo(x - 0.12, 0.0); g.quadraticCurveTo(x, 0.04 + k, x + 0.12, 0.0); g.stroke(); }
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  const h = v => Math.round(clamp(v * k, 0, 255)).toString(16).padStart(2, '0');
  return '#' + h(r) + h(gg) + h(b);
}
