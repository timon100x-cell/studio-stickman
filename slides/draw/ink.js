// INK look (owner's OK Nov 18 2026): simple wobbly cartoon lines, THICK BLACK outlines, plain black-dot eyes,
// muted colour with one mood tint per scene, soft lamp glows, haze, vignette, light grain.
// Matched to the owner's supermarket reference video (style only; our own characters and places).
// Lines get thicker the closer the shot is: wrap close-up parts in Ink.close(() => ...) (3x, owner's pick).
//
// Needs kit.js first (it owns the canvas `g`, W, H, R/rr and the seed). Everything lives in the `Ink` object so
// nothing clashes with kit.js / world.js names. Works in still pages and in motion.js layers (motion.js swaps `g`).
const Ink = (() => {
  const INK = '#0d0b0a', LW = 4.2;
  let TH = 2.1;            // outline weight multiplier (1 = thin brown-ink v1, 2.1 = approved default)
  let ph = 0;              // wobble phase

  // ---------- wobbly ink paths ----------
  function wob(pts, closed, amp = 1.3) {
    const out = []; const segs = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < segs; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(d / 14)); const nx = -(b[1] - a[1]) / (d || 1), ny = (b[0] - a[0]) / (d || 1);
      for (let k = 0; k < n; k++) {
        const t = k / n; ph += 0.55; const o = amp * (Math.sin(ph) * 0.6 + Math.sin(ph * 2.3 + 1) * 0.4);
        out.push([a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]);
      }
    }
    if (!closed) out.push(pts[pts.length - 1]);
    return out;
  }
  function path(pts, closed) { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); if (closed) g.closePath(); }
  function bez(p0, c1, c2, p3, n = 14) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]]); } return o; }
  function shape(pts, fill, lw = LW, amp) { const w = wob(pts, true, amp); if (fill) { path(w, true); g.fillStyle = fill; g.fill(); } if (lw) { path(w, true); g.lineWidth = lw * TH; g.strokeStyle = INK; g.stroke(); } }
  function rect(x, y, w, h, fill, lw = LW) { shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, lw); }
  // ink lines get the thick outline; coloured lines (wires, planks) keep their own width
  function ln(pts, lw = LW, c = INK, amp = 1.1) { path(wob(pts, false, amp), false); g.lineWidth = c === INK ? Math.max(lw * 1.5, lw + 4) * (TH / 2.1) : lw; g.strokeStyle = c; g.stroke(); }
  function ring(x, y, r, rx) { const p = []; const n = Math.max(18, Math.round(r / 3)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push([x + Math.cos(a) * (rx || r), y + Math.sin(a) * r]); } return p; }
  function circ(x, y, r, fill, lw = LW, rx) { shape(ring(x, y, r, rx), fill, lw, 0.8); }
  function dot(x, y, r, c = INK) { g.beginPath(); g.ellipse(x, y, r, r * 1.15, 0, 0, 7); g.fillStyle = c; g.fill(); }
  function clipTo(pts, fn) { g.save(); path(pts, true); g.clip(); fn(); g.restore(); }
  function close(fn, k = 3) { const t0 = TH; TH = t0 * k; try { fn(); } finally { TH = t0; } }
  function weight(v) { TH = v; }

  // ---------- light ----------
  function vgrad(y0, y1, stops) { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; }
  function sky(y1, stops) { g.fillStyle = vgrad(0, y1, stops); g.fillRect(0, 0, W, H); }
  function glow(x, y, r, c, a = 0.55) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'screen'; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  function haze(y, h, c, a) { g.save(); g.globalAlpha = a; g.fillStyle = vgrad(y - h, y + h, [[0, 'rgba(0,0,0,0)'], [0.5, c], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, y - h, W, h * 2); g.restore(); }
  function beam(x0, x1, y0, xb0, xb1, c = '#fff2c0', a = 0.18) { g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.lineTo(xb1, H); g.lineTo(xb0, H); g.fill(); g.restore(); }
  function stars(n, y1 = 380) { for (let i = 0; i < n; i++) dot(rr(0, W), rr(0, y1), rr(1, 2.4), 'rgba(230,230,255,.6)'); }
  // one mood tint per scene + vignette + grain. In motion pages the fast grain tiles of motion.js are used.
  const MOODS = { dusk: '#b07a8a', night: '#3a4a8a', lamp: '#a0603a', card: '#d0a070', day: '#c8b090' };
  function grade(mood = 'dusk', tintA = 0.16, vig = 0.55) {
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = tintA; g.fillStyle = MOODS[mood] || mood; g.fillRect(0, 0, W, H); g.restore();
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(10,6,12,${vig})`); g.fillStyle = v; g.fillRect(0, 0, W, H);
    if (typeof motionGrain === 'function') return motionGrain(14);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const id = g.getImageData(0, 0, OUT_W, OUT_H), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0); g.restore();
  }

  // ---------- Steff: stick body, black flannel, jeans, boots, cowboy hat ----------
  const SKIN = '#f1ece2', SHADE = '#d6cfc2';
  function hat(x, y, r, dir) {
    const cy = y - r * 0.62;
    const crown = [...bez([x - r * 0.62, cy], [x - r * 0.7, cy - r * 0.5], [x - r * 0.5, cy - r * 0.78], [x - r * 0.18, cy - r * 0.72]),
      ...bez([x - r * 0.18, cy - r * 0.72], [x - r * 0.06, cy - r * 0.62], [x + r * 0.06, cy - r * 0.62], [x + r * 0.18, cy - r * 0.72]),
      ...bez([x + r * 0.18, cy - r * 0.72], [x + r * 0.5, cy - r * 0.78], [x + r * 0.7, cy - r * 0.5], [x + r * 0.62, cy])];
    shape(crown, '#8b5e36', LW, 0.5);
    clipTo(crown, () => { g.fillStyle = '#6e4628'; g.globalAlpha = .5; g.fillRect(x + dir * r * 0.15 - r * 0.5 * (dir < 0), cy - r, r * 0.6, r); g.globalAlpha = 1; });
    shape([[x - r * 0.64, cy - r * 0.2], [x + r * 0.64, cy - r * 0.2], [x + r * 0.63, cy - r * 0.02], [x - r * 0.63, cy - r * 0.02]], '#4a2e1c', 3, .4);
    const brim = [...bez([x - r * 1.4, cy - r * 0.32], [x - r * 1.15, cy + r * 0.05], [x + r * 1.15, cy + r * 0.05], [x + r * 1.4, cy - r * 0.32], 18),
      ...bez([x + r * 1.4, cy - r * 0.32], [x + r * 1.35, cy + r * 0.3], [x - r * 1.35, cy + r * 0.3], [x - r * 1.4, cy - r * 0.32], 18)];
    shape(brim, '#9c6a3e', LW, 0.5);
  }
  // o: dir (1 right, -1 left), look (0..0.45 how far the eyes sit to the side), scared, brow, mouth 'o', blink, hat:false
  function head(x, y, r, o = {}) {
    const dir = o.dir || 1, look = o.look ?? 0.35;
    circ(x, y, r, SKIN, LW);
    clipTo(ring(x, y, r), () => { g.fillStyle = SHADE; g.beginPath(); g.ellipse(x - dir * r * 0.25, y + r * 0.35, r * 0.95, r * 0.8, 0, 0, 7); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; });
    const ex = x + dir * r * look, ey = y - r * 0.05, dr = r * (o.scared ? 0.1 : 0.085), sp = r * 0.19;
    if (o.blink) { ln([[ex - sp - dr, ey], [ex - sp + dr, ey]], 3); ln([[ex + sp - dr, ey], [ex + sp + dr, ey]], 3); }
    else { dot(ex - sp, ey, dr); dot(ex + sp, ey, dr); }   // eyes = plain black dots (owner's pick)
    if (o.mouth === 'o') dot(ex, y + r * 0.42, r * 0.08); else ln([[ex - r * 0.13, y + r * 0.42], [ex + r * 0.12, y + r * 0.4]], 3.2);
    if (o.brow) { ln([[ex - r * 0.32, ey - r * 0.32], [ex - r * 0.08, ey - r * 0.25]], 3.2); ln([[ex + r * 0.08, ey - r * 0.25], [ex + r * 0.32, ey - r * 0.32]], 3.2); }
    if (o.hat !== false) hat(x, y, r, dir);
  }
  // blink on a live() layer: paint the eyes shut over a head drawn with the same x, y, r and options
  function blink(x, y, r, o = {}) {
    const dir = o.dir || 1, ex = x + dir * r * (o.look ?? 0.35), ey = y - r * 0.05, dr = r * (o.scared ? 0.1 : 0.085), sp = r * 0.19;
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(ex + k * sp, ey, dr * 1.5, dr * 1.7, 0, 0, 7); g.fillStyle = SKIN; g.fill(); ln([[ex + k * sp - dr * 1.1, ey], [ex + k * sp + dr * 1.1, ey]], 3); }
  }
  function flannel(pts, bx, by, w, h) {
    shape(pts, '#26262b');
    clipTo(pts, () => { g.globalAlpha = .45; g.fillStyle = '#4b4b52'; for (let i = -2; i < 10; i++) { g.fillRect(bx + i * w / 5, by - 10, w / 12, h + 20); g.fillRect(bx - 10, by + i * h / 6, w + 20, h / 16); } g.globalAlpha = 1; });
    shape(pts, null, LW);
  }
  // feet at (x, y). o: dir, legs [[dx],[dx]], armF/armB [elbow dx,dy, hand dx,dy] from the shoulder, hold(hx,hy,bx,by),
  // plus the head options. Returns the head centre + radius (for eyes on their own layer).
  function steff(x, y, s, o = {}) {
    const dir = o.dir || 1, r = 40 * s, hipY = y - 118 * s, shY = hipY - 92 * s, hy = shY - 18 * s - r;
    for (const [dx] of (o.legs || [[-14], [16]])) {
      const kx = x + dx * s * 0.5, fx = x + dx * s;
      ln([[x, hipY], [kx, hipY + 58 * s], [fx, y - 6 * s]], 9.5 * s, INK);
      ln([[x, hipY], [kx, hipY + 58 * s], [fx, y - 14 * s]], 5 * s, '#4a6fa0', 0.6);
      shape([[fx - 5 * s, y - 16 * s], [fx + 4 * s, y - 16 * s], [fx + 4 * s + dir * 12 * s, y - 4 * s], [fx + dir * 16 * s, y], [fx - 7 * s, y]], '#5b3a22', 3);
    }
    const arm = a => { const e = [x + a[0] * s * dir, shY + 6 * s + a[1] * s], h = [x + a[2] * s * dir, shY + 6 * s + a[3] * s]; ln([[x, shY + 6 * s], e, h], 4.5 * s, INK); dot(h[0], h[1], 4.5 * s); return h; };
    const back = arm(o.armB || [-14, 46, -8, 92]);
    ln([[x, hy + r], [x, hipY]], 5 * s, INK);
    const sw = 21 * s; flannel([[x - sw, shY], [x + sw, shY], [x + sw * 1.08, hipY + 8 * s], [x - sw * 1.08, hipY + 8 * s]], x - sw, shY, sw * 2, 100 * s);
    ln([[x - 9 * s, shY + 2], [x, shY + 16 * s], [x + 9 * s, shY + 2]], 3, '#9a9aa2');
    const front = arm(o.armF || [16, 44, 26, 88]);
    if (o.hold) o.hold(front[0], front[1], back[0], back[1]);
    head(x + dir * 2 * s, hy, r, o);
    return { x: x + dir * 2 * s, y: hy, r };
  }
  // infected: pale green-grey head, black-dot eyes, torn shirt, arms reaching. o: dir, shirt, reach
  function infected(x, y, s, o = {}) {
    const dir = o.dir || -1, r = 34 * s, hipY = y - 110 * s, shY = hipY - 86 * s, hy = shY - 14 * s - r;
    ln([[x, hipY], [x - 12 * s, y]], 5 * s); ln([[x, hipY], [x + 14 * s, y]], 5 * s);
    ln([[x, shY + 8 * s], [x + dir * 30 * s, shY + 30 * s], [x + dir * 62 * s, shY + 26 * s + (o.reach || 0)]], 4.6 * s);
    ln([[x, hy + r], [x, hipY]], 5 * s);
    shape([[x - 19 * s, shY], [x + 19 * s, shY], [x + 23 * s, hipY + 10 * s], [x + 10 * s, hipY + 2 * s], [x, hipY + 14 * s], [x - 21 * s, hipY + 6 * s]], o.shirt || '#6d7a5c');
    ln([[x, shY + 8 * s], [x + dir * 26 * s, shY + 38 * s], [x + dir * 56 * s, shY + 44 * s]], 4.6 * s);
    circ(x + dir * 3 * s, hy + 4 * s, r, '#b7bfa4');
    const ex = x + dir * r * 0.3; dot(ex - r * 0.2, hy, r * 0.1); dot(ex + r * 0.2, hy + 2, r * 0.1);
    ln([[ex - r * 0.2, hy + r * 0.45], [ex + r * 0.05, hy + r * 0.4], [ex + r * 0.25, hy + r * 0.48]], 3);
  }

  // ---------- Scrapyard props ----------
  function car(x, y, w, h, c, crushed) {
    shape([[x, y], [x + w * 0.2, y - h * (crushed ? 0.25 : 0.55)], [x + w * 0.72, y - h * (crushed ? 0.3 : 0.55)], [x + w, y - h * 0.05], [x + w, y + h * 0.35], [x, y + h * 0.35]], c);
    if (!crushed) { rect(x + w * 0.25, y - h * 0.45, w * 0.2, h * 0.35, '#c9d3d6', 3); rect(x + w * 0.5, y - h * 0.45, w * 0.18, h * 0.35, '#c9d3d6', 3); }
    circ(x + w * 0.2, y + h * 0.36, h * 0.2, '#2e2a29', 3.5); circ(x + w * 0.8, y + h * 0.36, h * 0.2, '#2e2a29', 3.5);
  }
  function stackCars(x, y, cols) {
    let yy = y; cols.forEach((c, i) => {
      shape([[x + i * 6, yy], [x + 230 + i * 4, yy - 4], [x + 236, yy - 62], [x + 4 - i * 3, yy - 58]], c); ln([[x + 20, yy - 30], [x + 210, yy - 33]], 3);
      rect(x + 30 + i * 9, yy - 50, 40, 16, '#a7b2b5', 3); circ(x + 60, yy - 6, 16, '#2b2626', 3, 22); circ(x + 185, yy - 8, 16, '#2b2626', 3, 22); yy -= 62;
    });
  }
  // gantry crane; returns the hook point so the load can swing on its own layer
  function crane(x, y, c, hook = true) {
    shape([[x - 40, y], [x + 40, y], [x + 26, y - 380], [x - 26, y - 380]], c);
    for (let k = 0; k < 9; k++) ln([[x - 36 + k * 1.5, y - k * 42], [x + 34 - k * 1.5, y - (k + 1) * 42]], 3);
    shape([[x - 60, y - 380], [x + 520, y - 400], [x + 520, y - 372], [x - 60, y - 352]], c);
    for (let k = 0; k < 13; k++) ln([[x - 50 + k * 44, y - 356 - k * 1.5], [x - 28 + k * 44, y - 378 - k * 1.5]], 3);
    if (hook) load(x + 420, y - 375);
    return [x + 420, y - 375];
  }
  function load(px, py, len = 215, r = 36) { ln([[px, py], [px, py + len]], 3); circ(px, py + len + r - 16, r, '#3a3a3e'); }
  function fence(y0, y1, c = '#4a4a48', a = .55) {
    for (let x = 0; x <= W; x += 240) ln([[x, y0 - 10], [x, y1]], 6);
    g.save(); g.globalAlpha = a; for (let x = -400; x < W + 400; x += 26) { ln([[x, y0], [x + (y1 - y0), y1]], 1.8, c, .4); ln([[x + (y1 - y0), y0], [x, y1]], 1.8, c, .4); } g.restore();
    ln([[0, y0], [W, y0]], 4); ln([[0, y0 - 8], [W, y0 - 8]], 2.5); for (let x = 10; x < W; x += 34) ln([[x, y0 - 14], [x + 10, y0 - 2], [x + 20, y0 - 14]], 2);
  }
  function scrapPile(x, y, w, cols) {
    const top = [[x, y]]; for (let i = 1; i < 9; i++) top.push([x + w * i / 9, y - Math.sin(i / 9 * Math.PI) * w * 0.32 + rr(-10, 10)]); top.push([x + w, y]);
    shape(top, cols[0]);
    clipTo(top, () => { for (let i = 0; i < 22; i++) { const px = rr(x, x + w), py = rr(y - w * 0.3, y); const c = cols[i % cols.length]; i % 3 ? rect(px, py, rr(20, 60), rr(10, 26), c, 3) : circ(px, py, rr(8, 18), c, 3); } ln([[x + w * .2, y - w * .12], [x + w * .5, y - w * .26]], 4); });
    shape(top, null, LW);
  }
  function tyres(x, y, n, s = 1) {
    for (let i = 0; i < n; i++) { const yy = y - i * 30 * s; shape([[x, yy], [x + 110 * s, yy], [x + 110 * s, yy - 30 * s], [x, yy - 30 * s]], '#2f2b2b', 3.5); ln([[x + 10 * s, yy - 15 * s], [x + 100 * s, yy - 15 * s]], 2, '#55504e'); }
    circ(x + 55 * s, y - n * 30 * s, 34 * s, '#2f2b2b', 3.5, 55 * s); circ(x + 55 * s, y - n * 30 * s, 16 * s, '#151212', 3, 30 * s);
  }
  function floodlight(x, yBase, yTop) { ln([[x, yBase], [x, yTop]], 6); shape([[x - 40, yTop - 10], [x + 40, yTop - 10], [x + 32, yTop + 12], [x - 32, yTop + 12]], '#d8d0b8'); }

  // ---------- info card (cream, simple icons) ----------
  function card(title, draw, foot) {
    g.fillStyle = '#f6e3c6'; g.fillRect(0, 0, W, H);
    g.fillStyle = INK; g.font = '800 64px "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.fillText(title, W / 2, 200);
    if (draw) draw();
    if (foot) { g.font = '600 40px "DejaVu Sans", sans-serif'; g.fillStyle = '#6a5a4c'; g.fillText(foot, W / 2, 940); }
  }
  function jug(x, y, full) { shape([[x, y + 30], [x + 20, y], [x + 60, y], [x + 80, y + 30], [x + 80, y + 120], [x, y + 120]], full ? '#5fa3b8' : '#efe6d6', 3.5); rect(x + 26, y - 18, 28, 18, full ? '#2f6a7a' : '#d8ccb8', 3); }

  return { INK, LW, wob, path, bez, shape, rect, ln, circ, dot, clipTo, close, weight, vgrad, sky, glow, haze, beam, stars, grade, MOODS,
    hat, head, blink, steff, infected, car, stackCars, crane, load, fence, scrapPile, tyres, floodlight, card, jug };
})();
