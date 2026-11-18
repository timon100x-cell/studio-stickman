// Phone booth Short (Nov 18 2026): shared places, props and people in the INK look (needs kit.js + ink.js).
// Vertical 1080x1920 design grid (pages set window.PORTRAIT = 1 before kit.js).
const PB = (() => {
  const I = Ink;
  const GLASS = 'rgba(170,215,205,.16)', FRAME = '#2b3a3a', BOOTH_LIGHT = '#d8ffe8';

  // booth seen from the front: x = left edge, y = ground, w, h. o.inside(fn) draws what is inside (behind the glass).
  // Returns the payphone box position.
  function booth(x, y, w, h, o = {}) {
    const top = y - h;
    I.glow(x + w / 2, top + h * 0.35, w * 1.6, BOOTH_LIGHT, o.glowA ?? 0.38);
    I.rect(x, top + 70, w, h - 70, '#cfe8df');             // lit back wall
    g.save(); g.globalAlpha = .35; g.fillStyle = '#9fc8bc'; g.fillRect(x + 10, top + 80, w - 20, h - 90); g.restore();
    const phone = [x + w * (o.phoneX ?? 0.74), top + h * (o.phoneY ?? 0.36)];
    payphone(phone[0], phone[1], w / 330, o);
    if (o.inside) o.inside();
    // glass panes + frame
    g.save(); g.fillStyle = GLASS; g.fillRect(x, top + 70, w, h - 70); g.restore();
    for (let i = 0; i < 5; i++) { g.save(); g.globalAlpha = .22; I.ln([[x + 30 + i * 40, top + 120 + i * 14], [x + 90 + i * 40, top + 60 + i * 14 + 120]], 3, '#ffffff', .2); g.restore(); }
    I.rect(x - 14, top + 50, w + 28, 34, FRAME);
    I.rect(x - 22, top, w + 44, 56, '#203030');
    I.rect(x + 20, top + 10, w - 40, 36, '#e8f6c8', 3);       // lit PHONE sign
    g.fillStyle = '#1b2a22'; g.font = '800 30px "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.fillText('PHONE', x + w / 2, top + 40);
    for (const xx of [x - 8, x + w + 8]) I.rect(xx - 10, top + 50, 20, h - 50, FRAME);
    I.rect(x - 8, top + h * 0.55, w + 16, 16, FRAME);       // middle rail
    I.rect(x - 20, y - 14, w + 40, 22, '#1c2626');            // base
    return phone;
  }
  // wall payphone: box, keypad, receiver on the hook (unless o.offHook)
  function payphone(x, y, s, o = {}) {
    I.rect(x - 50 * s, y - 90 * s, 100 * s, 190 * s, '#8d9496');
    I.rect(x - 34 * s, y - 70 * s, 68 * s, 40 * s, '#c9d6c8', 3);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) I.rect(x - 26 * s + c * 20 * s, y - 16 * s + r * 20 * s, 13 * s, 13 * s, '#d8d2c0', 2);
    if (!o.offHook) receiver(x - 70 * s, y - 40 * s, s, 0);
    I.ln([[x - 54 * s, y + 70 * s], [x - 80 * s, y + 110 * s], [x - 60 * s, y + 130 * s]], 3);
  }
  // handset: centre (x, y), rotation a
  // cartoon ring marks around a ringing phone (live layer): arcs that pulse on/off with the bell
  function ringMarks(t, x, y, s = 1) {
    if (Math.sin(t * 2.4) <= 0) return;
    const k = (t * 8) % 1; g.save(); g.globalAlpha = 0.9 - k * 0.4;
    for (const [a0, a1] of [[Math.PI * 0.75, Math.PI * 1.25], [Math.PI * 1.32, Math.PI * 1.62]]) for (let i = 0; i < 3; i++) { const r = (60 + i * 30 + k * 12) * s; g.beginPath(); g.arc(x, y, r, a0, a1); g.lineWidth = 7 * s; g.lineCap = 'round'; g.strokeStyle = '#0d0b0a'; g.stroke(); }
    g.restore();
  }
  function receiver(x, y, s, a = 0) {
    g.save(); g.translate(x, y); g.rotate(a);
    I.shape([[-12 * s, -70 * s], [12 * s, -70 * s], [16 * s, -48 * s], [8 * s, -40 * s], [8 * s, 40 * s], [16 * s, 48 * s], [12 * s, 70 * s], [-12 * s, 70 * s], [-18 * s, 48 * s], [-8 * s, 40 * s], [-8 * s, -40 * s], [-18 * s, -48 * s]], '#26282a');
    g.restore();
  }
  // ground with concrete slabs and oil stains
  function lot(y, c0 = '#3a4258', c1 = '#232838') {
    g.fillStyle = I.vgrad(y, H, [[0, c0], [1, c1]]); g.fillRect(-200, y, W + 400, H - y + 200);
    I.ln([[-200, y], [W + 200, y]], 4);
    for (let i = 0; i < 26; i++) { const xx = rr(-100, W + 100), yy = rr(y + 20, H); g.save(); g.globalAlpha = .18; g.fillStyle = '#0c0e16'; g.beginPath(); g.ellipse(xx, yy, rr(30, 90), rr(8, 20), 0, 0, 7); g.fill(); g.restore(); }
    for (let i = 0; i < 6; i++) { const yy = y + 40 + i * i * 22; I.ln([[-100, yy], [W + 100, yy]], 2, 'rgba(10,12,20,.35)', .3); }
  }
  // gas station shop front: x, ground y, w, h; lit window; o.ray(x, y) draws inside the window
  function shop(x, y, w, h, o = {}) {
    const top = y - h;
    I.rect(x, top, w, h, '#6a5a4c');
    I.rect(x - 20, top - 40, w + 40, 54, '#b23a2c');        // red fascia
    g.fillStyle = '#f4e6c8'; g.font = `800 ${o.signSize || 34}px "DejaVu Sans", sans-serif`; g.textAlign = 'center'; g.fillText(o.sign || 'GAS · FOOD', x + w / 2, top - 2);
    const wx = x + w * 0.08, wy = top + h * 0.2, ww = w * 0.58, wh = h * 0.6;
    I.glow(wx + ww / 2, wy + wh / 2, ww, '#ffd890', .45);
    I.rect(wx, wy, ww, wh, '#f2d79a');
    if (o.inside) { g.save(); g.beginPath(); g.rect(wx, wy, ww, wh); g.clip(); o.inside(wx, wy, ww, wh); g.restore(); I.rect(wx, wy, ww, wh, null); }
    for (let i = 1; i < 3; i++) I.ln([[wx + ww * i / 3, wy], [wx + ww * i / 3, wy + wh]], 3);
    I.rect(x + w * 0.72, top + h * 0.25, w * 0.2, h * 0.75, '#e8c88a');   // front door (lit)
    I.ln([[x + w * 0.72 + w * 0.1, top + h * 0.25], [x + w * 0.72 + w * 0.1, y]], 3);
    return { wx, wy, ww, wh };
  }
  function pump(x, y, s = 1) {
    I.rect(x - 34 * s, y - 170 * s, 68 * s, 170 * s, '#c8c2b0');
    I.rect(x - 24 * s, y - 150 * s, 48 * s, 36 * s, '#2a3030', 3);
    I.rect(x - 40 * s, y - 186 * s, 80 * s, 22 * s, '#b23a2c', 3);
    I.ln([[x + 34 * s, y - 120 * s], [x + 54 * s, y - 80 * s], [x + 44 * s, y - 20 * s]], 3);
  }
  function truck(x, y, s = 1, dir = 1) { // Steff's pickup, side view (dead)
    const c = '#6d7a86';
    I.shape([[x, y - 40 * s], [x + dir * 120 * s, y - 40 * s], [x + dir * 150 * s, y - 120 * s], [x + dir * 290 * s, y - 124 * s], [x + dir * 320 * s, y - 60 * s], [x + dir * 380 * s, y - 55 * s], [x + dir * 384 * s, y], [x, y]], c);
    I.rect(Math.min(x + dir * 165 * s, x + dir * 230 * s), y - 112 * s, 65 * s, 50 * s, '#2b3448', 3);
    for (const k of [70, 320]) I.circ(x + dir * k * s, y + 4 * s, 34 * s, '#1e1e22', 3.5);
  }
  // Ray: older man, grey hair + moustache, red work shirt with name patch, brown jacket (alive, no hat)
  function rayHead(x, y, r, o = {}) {
    I.head(x, y, r, { ...o, hat: false });
    const dir = o.dir || 1;
    I.shape([[x - r * 0.95, y - r * 0.15], [x - r * 0.9, y - r * 0.75], [x - r * 0.4, y - r * 1.02], [x + r * 0.3, y - r * 1.0], [x + r * 0.85, y - r * 0.7], [x + r * 0.95, y - r * 0.2], [x + r * 0.6, y - r * 0.55], [x - r * 0.6, y - r * 0.6]], '#c8c6c0', 3);
    const mx = x + dir * r * (o.look ?? .35);
    I.shape([[mx - r * 0.3, y + r * 0.3], [mx + r * 0.3, y + r * 0.3], [mx + r * 0.2, y + r * 0.42], [mx - r * 0.2, y + r * 0.42]], '#d0cec8', 2.5);
    I.ln([[mx - r * 0.45, y - r * 0.32], [mx - r * 0.12, y - r * 0.28]], 3.2); I.ln([[mx + r * 0.12, y - r * 0.28], [mx + r * 0.45, y - r * 0.32]], 3.2);
  }
  function ray(x, y, s, o = {}) { // upper body (seen in a window): x, waist y
    const r = 40 * s, shY = y - 92 * s, hy = shY - 14 * s - r, dir = o.dir || 1;
    I.shape([[x - 30 * s, shY], [x + 30 * s, shY], [x + 36 * s, y], [x - 36 * s, y]], '#5a3a26');   // jacket
    I.shape([[x - 12 * s, shY], [x + 12 * s, shY], [x + 10 * s, y], [x - 10 * s, y]], '#a8392e');  // red shirt
    I.rect(x + 14 * s, shY + 22 * s, 18 * s, 10 * s, '#f0e6d0', 2);
    if (o.arm) o.arm(x, shY, s);
    rayHead(x, hy, r, o);
    return { x, y: hy, r };
  }
  // a closed hand in the ink style (round fist with three knuckle bumps), for close-ups
  function fist(x, y, r, c = '#f1ece2', a = 0) {
    g.save(); g.translate(x, y); g.rotate(a);
    I.circ(0, 0, r, c, undefined, r * 1.15);
    for (let i = 0; i < 3; i++) I.ln([[-r * 0.55 + i * r * 0.5, -r * 0.55], [-r * 0.45 + i * r * 0.5, -r * 0.2]], 3);
    g.restore();
  }
  function keys(x, y, s = 1) {
    I.circ(x, y, 14 * s, null, 3);
    for (const [dx, a] of [[-6, 0.3], [4, -0.2], [12, 0.6]]) { g.save(); g.translate(x + dx * s, y + 12 * s); g.rotate(a); I.rect(-5 * s, 0, 10 * s, 40 * s, '#c8b060', 2.5); g.restore(); }
    I.rect(x - 14 * s, y + 40 * s, 28 * s, 34 * s, '#2a2a2a', 2.5);   // tow truck fob
  }
  // a crowd of infected standing at feet line y, across [x0, x1], facing tx (x they look at)
  // SIZE RULE (timon, Nov 18 2026: "check the heights", zombies must not float). Everyone is about as tall as Steff.
  // Ink.infected at scale s stands ~278*s tall, Ink.steff ~308*s, so an infected next to Steff gets s * INF.
  // On a picture with horizon hz: a person whose feet are at y is (y - hz) * k tall, k = height / camera height
  // (k ~ 1.15 at eye level, ~4 for a knee-high low angle, ~0.28 for the high angle). sAt() turns that into a scale.
  const INF = 308 / 278;
  const sAt = (y, hz, k, base = 278) => Math.max(0.05, (y - hz) * k / base);
  function shadow(x, y, w) { g.save(); g.globalAlpha = .35; g.fillStyle = '#05060c'; g.beginPath(); g.ellipse(x, y + 2, w, w * 0.22, 0, 0, 7); g.fill(); g.restore(); }
  // crowd standing on ground with horizon hz and size factor k (sizes follow sAt); feet line y
  function crowdAt(n, x0, x1, y, hz, k, tx, seedShirt = 0) { return crowd(n, x0, x1, y, sAt(y, hz, k), tx, seedShirt); }
  function crowd(n, x0, x1, y, s, tx, seedShirt = 0) {
    const shirts = ['#6d7a5c', '#7a5c5c', '#5c6a7a', '#7a705a', '#5a5a66', '#8a6a4a'];
    for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n + rr(-20, 20), yy = y + rr(-6, 6), ss = s * rr(.95, 1.04); shadow(x, yy, 30 * ss); I.infected(x, yy, ss, { dir: x < tx ? 1 : -1, shirt: shirts[(i + seedShirt) % shirts.length], reach: rr(-10, 20) }); }
  }
  return { fist, INF, sAt, shadow, crowdAt, ringMarks, booth, payphone, receiver, lot, shop, pump, truck, ray, rayHead, keys, crowd, GLASS, FRAME, BOOTH_LIGHT };
})();
