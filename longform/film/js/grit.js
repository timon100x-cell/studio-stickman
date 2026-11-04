// "Grit" 2D style (v3, Nov 3): hand-inked horror-comic look from
// /mnt/project-files/style-2d/style-reference-gritty-day1-day10.png
// Same rig as flat.js, plus: wobbly ink lines, paper grain, grime, cracks, debris, shading,
// big scared eyes with stubble, and one strong colour grade per scene (red, purple, teal...).
// Still pure SVG, no 3D.
import { el, g, rng, POSES } from './flat.js';
export { el, g, rng, POSES };

export const INK = '#17110d';
const SKIN = '#ece7dd', SKIN_SH = '#c9c1b2';
const ln = (d, w = 5, c = INK, a = {}) => el('path', { d, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...a });
export const shape = (d, fill, w = 6, a = {}) => el('path', { d, fill, stroke: INK, 'stroke-width': w, 'stroke-linejoin': 'round', ...a });
const P = (pts, close = true) => pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + (close ? ' Z' : '');
export const poly = (pts, fill, w = 5, a = {}) => shape(P(pts), fill, w, a);

export function defs(svg, W, H) {
  const d = el('defs');
  d.innerHTML = `
    <filter id="wobble" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="grime" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.009 0.016" numOctaves="5" seed="11"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0.05  0 0 0 0 0.03  0 0 0 0 0.02  0 0 0 -3.2 1.75"/>
    </filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="2"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 0.95"/>
    </filter>
    <pattern id="gown" width="46" height="46" patternUnits="userSpaceOnUse">
      <rect width="46" height="46" fill="#93b6d6"/>
      <path d="M 11 5 v 12 M 5 11 h 12 M 34 28 v 12 M 28 34 h 12" stroke="#3f6c9e" stroke-width="3.5" stroke-linecap="round"/>
    </pattern>
    <pattern id="plaid" width="40" height="40" patternUnits="userSpaceOnUse">
      <rect width="40" height="40" fill="#b8312b"/>
      <rect width="40" height="14" fill="#3b0f12" opacity=".8"/><rect width="14" height="40" fill="#3b0f12" opacity=".8"/>
      <rect y="25" width="40" height="2.5" fill="#2a0a0c" opacity=".8"/><rect x="25" width="2.5" height="40" fill="#2a0a0c" opacity=".8"/>
      <rect y="32" width="40" height="1.2" fill="#e06a5e" opacity=".6"/>
    </pattern>
    <pattern id="denim" width="18" height="18" patternUnits="userSpaceOnUse">
      <rect width="18" height="18" fill="#2f4f96"/><path d="M 0 18 L 18 0" stroke="#24407e" stroke-width="3"/>
    </pattern>
    <radialGradient id="vig" cx=".5" cy=".5" r=".72">
      <stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/>
    </radialGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="fireglow"><stop offset="0" stop-color="#ffb347" stop-opacity=".75"/><stop offset="1" stop-color="#ff6a00" stop-opacity="0"/></radialGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe066"/><stop offset=".6" stop-color="#ff8a1f"/><stop offset="1" stop-color="#e0301a"/></linearGradient>`;
  svg.appendChild(d);
}

// Background finish: colour grade (multiply) + grime. Characters go on top AFTER this, so Steff stays
// pale against a red/purple set, like the reference.
export function finish(W, H, grade, { grime = .45 } = {}) {
  return g({}, [
    grade ? el('rect', { width: W, height: H, fill: grade, style: 'mix-blend-mode:multiply' }) : null,
    el('rect', { width: W, height: H, filter: "url(#grime)", opacity: grime * .7, style: 'mix-blend-mode:multiply' }),
  ]);
}
// Whole-frame finish over everything: a light tint of the scene colour, paper grain, vignette.
export function post(W, H, tint, { grain = .18, vig = 1, tintAmt = .18 } = {}) {
  return g({}, [
    tint ? el('rect', { width: W, height: H, fill: tint, opacity: tintAmt, style: 'mix-blend-mode:multiply' }) : null,
    el('rect', { width: W, height: H, filter: 'url(#grain)', opacity: grain }),
    el('rect', { width: W, height: H, fill: 'url(#vig)', opacity: vig }),
  ]);
}

// ---------- Steff ----------
// face: {eyes:'scared'|'worried'|'tired'|'focus'|'shut', mouth:'scream'|'frown'|'open'|'line'|'grit', look:dx, sweat}
export function steff(o = {}) {
  const { x = 0, y = 0, s = 1, flip = false, outfit = 'flannel', pose = 'stand', face = {}, cap, pack = outfit === 'flannel', hideLegs = false } = o;
  const J = typeof pose === 'string' ? POSES[pose] : pose;
  const wantCap = cap ?? outfit === 'flannel';
  const root = g({ transform: `translate(${x} ${y}) scale(${flip ? -s : s} ${s})`, filter: 'url(#wobble)' });
  const stick = (a, b, c, w = 9) => ln(`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} L ${c[0]} ${c[1]}`, w);
  const tube = (a, b, c, fill, w) => g({}, [stick(a, b, c, w + 12), ln(`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} L ${c[0]} ${c[1]}`, w, fill)]);

  if (pack) root.append( // backpack + rolled blue bedroll on top
    shape('M -128 160 Q -140 150 -120 136 L 120 136 Q 140 150 128 170 L 136 350 Q 0 372 -136 350 Z', '#3a4356', 7),
    ln('M -100 200 Q 0 214 100 200 M -96 280 L 96 280', 4, '#252b38'),
    shape('M -150 96 Q -170 120 -150 146 L 150 146 Q 170 120 150 96 Z', '#2f57b0', 7),
    ln('M -110 100 Q -100 120 -110 142 M 110 100 Q 100 120 110 142', 4, '#1d3a80'),
  );
  // legs
  if (!hideLegs) for (const i of [0, 1]) {
    if (outfit === 'gown') {
      root.append(stick(J.hip[i], J.kn[i], J.ft[i], 9));
      if (i === 0) {
        const [kx, ky] = J.kn[i], [fx, fy] = J.ft[i], t = (a) => [kx + (fx - kx) * a, ky + (fy - ky) * a];
        const [ax, ay] = t(.38), [bx, by] = t(.85);
        root.append(ln(`M ${ax} ${ay} L ${bx} ${by}`, 40, INK), ln(`M ${ax} ${ay} L ${bx} ${by}`, 30, '#f2efe6'));
        for (let k = .45; k < .85; k += .1) { const [cx, cy] = t(k); root.append(ln(`M ${cx - 15} ${cy - 3} L ${cx + 15} ${cy + 5}`, 3)); }
        const [rx, ry] = t(.6); root.append(el('circle', { cx: rx + 4, cy: ry, r: 6, fill: '#b5322a', opacity: .8 }));
      }
    } else {
      root.append(tube(J.hip[i], J.kn[i], J.ft[i], 'url(#denim)', 42));
      root.append(ln(`M ${J.kn[i][0] - 10} ${J.kn[i][1] - 14} q 10 8 22 0`, 3, '#1b2c5a'));
      const [fx, fy] = J.ft[i], dir = J.ft[i][0] >= J.kn[i][0] ? 1 : -1;
      root.append(shape(`M ${fx - 26 * dir} ${fy - 24} L ${fx + 8 * dir} ${fy - 26} Q ${fx + 50 * dir} ${fy - 16} ${fx + 54 * dir} ${fy + 8} L ${fx - 28 * dir} ${fy + 12} Z`, '#6b4224', 7),
        ln(`M ${fx - 28 * dir} ${fy + 4} L ${fx + 54 * dir} ${fy + 2}`, 6, '#2a1a0e'));
    }
  }
  // torso
  if (outfit === 'gown') {
    root.append(poly([[-60, 118], [60, 118], [98, 170], [74, 196], [62, 178], [96, 440], [-96, 440], [-62, 178], [-74, 196], [-98, 170]], 'url(#gown)', 7));
    root.append(ln('M -30 122 Q 0 150 30 122', 5), ln('M -40 250 Q -30 330 -50 430 M 30 210 Q 44 300 36 430 M 0 320 L 6 438', 3, '#3f6c9e'));
    root.append(poly([[20, 118], [60, 118], [98, 170], [74, 196], [62, 178], [96, 440], [40, 440]], '#000', 0, { opacity: .12, stroke: 'none' }));
  } else {
    root.append(poly([[-72, 116], [72, 116], [86, 345], [-86, 345]], 'url(#plaid)', 7));
    root.append(poly([[20, 116], [72, 116], [86, 345], [34, 345]], '#000', 0, { opacity: .2, stroke: 'none' }));
    root.append(poly([[-26, 116], [0, 150], [26, 116]], '#3b3f4a', 4));
    root.append(shape('M -32 116 L -6 162 L -48 152 Z M 32 116 L 6 162 L 48 152 Z', '#9a2a24', 4));
    root.append(ln('M 0 160 L 0 345', 3, '#2a0a0c'));
    if (pack) root.append(ln('M -54 120 Q -64 230 -58 340 M 54 120 Q 64 230 58 340', 18), ln('M -54 120 Q -64 230 -58 340 M 54 120 Q 64 230 58 340', 10, '#3a4356'));
  }
  root.append(ln('M 0 88 L 0 122', 10));
  root.append(g({ transform: 'translate(0 -20) scale(1.3)' }, [head(face, wantCap)]));
  for (const i of [0, 1]) {
    if (outfit === 'gown') root.append(stick(J.sh[i], J.el[i], J.ha[i], 9));
    else root.append(tube(J.sh[i], J.el[i], J.ha[i], 'url(#plaid)', 38));
    root.append(hand(J.ha[i], J.el[i]));
  }
  if (face.sweat) root.append(sweat());
  return root;
}

function head(f, cap) {
  const { eyes = 'scared', mouth = 'frown', look = 0 } = f;
  const h = g({}), r = rng(21);
  // messy hair behind (when no cap)
  const spikes = [];
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI * (1.0 + i / 18), rr = i % 2 ? 98 : 128 + r() * 34;
    spikes.push([Math.cos(a) * rr * 1.08 + (r() - .5) * 10, Math.sin(a) * rr - 4]);
  }
  if (!cap) h.append(poly(spikes, '#7a4a26', 6));
  // head: off-white with a grey shade crescent
  h.append(el('ellipse', { cx: 0, cy: 0, rx: 100, ry: 97, fill: SKIN, stroke: INK, 'stroke-width': 7 }));
  h.append(el('path', { d: 'M 40 -86 Q 112 -30 92 40 Q 70 90 0 96 Q 70 70 84 10 Q 92 -40 40 -86 Z', fill: SKIN_SH, opacity: .8 }));
  // stubble on the jaw
  for (let i = 0; i < 70; i++) {
    const a = Math.PI * (.12 + r() * .76), rr = 62 + r() * 30;
    h.append(el('circle', { cx: Math.cos(a) * rr + look * .3, cy: Math.sin(a) * rr * .9 + 8, r: .9 + r() * 1.3, fill: '#5e554a', opacity: .75 }));
  }
  if (!cap) { // fringe falling over the forehead, with strands
    h.append(poly([[-100, -20], [-92, -60], [-70, -30], [-60, -74], [-36, -40], [-24, -80], [-2, -46], [14, -84], [30, -48], [50, -82], [62, -44], [84, -70], [92, -36], [100, -24], [96, -70], [60, -98], [-20, -104], [-80, -84]], '#7a4a26', 6));
    h.append(ln('M -60 -86 L -46 -56 M -20 -94 L -12 -60 M 24 -96 L 22 -62 M 64 -86 L 56 -58', 3, '#4a2a14'));
  } else h.append(poly([[-96, -12], [-120, -2], [-104, -30], [-124, -42], [-98, -52]], '#7a4a26', 5));
  const fx = look;
  for (const s of [-1, 1]) {
    const cx = fx + s * 34, cy = 2;
    if (eyes === 'shut') { h.append(ln(`M ${cx - 18} ${cy + 2} Q ${cx} ${cy + 14} ${cx + 18} ${cy + 2}`, 6)); continue; }
    const big = eyes === 'scared' ? 1.15 : 1;
    h.append(el('ellipse', { cx, cy, rx: 24 * big, ry: 28 * big, fill: '#fbfaf6', stroke: INK, 'stroke-width': 5 }));
    const pr = eyes === 'scared' ? 8 : 11, px = cx + look * .12, py = cy + (eyes === 'tired' ? 8 : 2);
    h.append(el('circle', { cx: px, cy: py, r: pr, fill: INK }), el('circle', { cx: px + 3, cy: py - 4, r: 2.6, fill: '#fff' }));
    if (eyes === 'tired' || eyes === 'focus') h.append(el('path', { d: `M ${cx - 24} ${cy - 2} Q ${cx} ${cy - 30} ${cx + 24} ${cy - 2} L ${cx + 25} ${cy - 30} L ${cx - 25} ${cy - 30} Z`, fill: SKIN, stroke: 'none' }), ln(`M ${cx - 24} ${cy - 4} L ${cx + 24} ${cy - 4}`, 5));
    h.append(ln(`M ${cx - 16} ${cy + 34} Q ${cx} ${cy + 40} ${cx + 16} ${cy + 33}`, 3, '#6e6458')); // bags under the eyes
    // brows: thin, worried (inner ends up) unless focused
    const by = cy - 40 * big;
    h.append(eyes === 'focus' ? ln(`M ${cx - s * 4} ${by + 12} L ${cx + s * 24} ${by + 2}`, 6) : ln(`M ${cx - s * 4} ${by - 8} Q ${cx + s * 10} ${by - 2} ${cx + s * 26} ${by + 8}`, 6));
  }
  const mx = fx, my = 58;
  const M = {
    scream: g({}, [shape(`M ${mx - 28} ${my + 4} Q ${mx} ${my - 22} ${mx + 28} ${my + 4} Q ${mx + 20} ${my + 30} ${mx} ${my + 30} Q ${mx - 20} ${my + 30} ${mx - 28} ${my + 4} Z`, '#2a0d0b', 5),
      el('path', { d: `M ${mx - 20} ${my - 4} Q ${mx} ${my - 14} ${mx + 20} ${my - 4} L ${mx + 18} ${my + 2} Q ${mx} ${my - 6} ${mx - 18} ${my + 2} Z`, fill: '#f4f0e6' }),
      el('ellipse', { cx: mx + 4, cy: my + 20, rx: 12, ry: 6, fill: '#b2443c' })]),
    frown: g({}, [shape(`M ${mx - 20} ${my + 10} Q ${mx} ${my - 10} ${mx + 20} ${my + 10} Q ${mx} ${my + 4} ${mx - 20} ${my + 10} Z`, '#2a0d0b', 5)]),
    open: shape(`M ${mx - 10} ${my} Q ${mx} ${my - 12} ${mx + 10} ${my} Q ${mx + 10} ${my + 16} ${mx} ${my + 16} Q ${mx - 10} ${my + 16} ${mx - 10} ${my} Z`, '#2a0d0b', 4),
    line: ln(`M ${mx - 16} ${my + 4} Q ${mx} ${my} ${mx + 16} ${my + 6}`, 5),
    grit: g({}, [shape(`M ${mx - 26} ${my - 6} L ${mx + 26} ${my - 6} L ${mx + 22} ${my + 14} L ${mx - 22} ${my + 14} Z`, '#f4f0e6', 5), ln(`M ${mx - 24} ${my + 4} L ${mx + 24} ${my + 4} M ${mx - 9} ${my - 6} L ${mx - 9} ${my + 14} M ${mx + 9} ${my - 6} L ${mx + 9} ${my + 14}`, 2.5)]),
  };
  h.append(M[mouth]);
  if (cap) {
    const dir = look >= 0 ? 1 : -1;
    h.append(shape('M -98 -24 Q -104 -132 0 -138 Q 100 -132 100 -24 Z', '#2350c0', 7),
      el('path', { d: 'M -98 -24 Q -104 -132 0 -138 Q -50 -100 -60 -26 Z', fill: '#4a78e0', opacity: .7 }),
      ln('M 0 -138 Q -8 -80 -4 -28 M 0 -138 Q 50 -100 56 -26', 3, '#163a90'),
      shape(`M ${30 * dir} -32 Q ${150 * dir} -40 ${172 * dir} -6 Q ${100 * dir} 4 ${20 * dir} -12 Z`, '#1b42a6', 7),
      ln('M -98 -24 Q 0 -36 100 -24', 7));
  }
  return h;
}

function hand([hx, hy], [ex, ey]) {
  const a = Math.atan2(hy - ey, hx - ex) * 180 / Math.PI - 90;
  return g({ transform: `translate(${hx} ${hy}) rotate(${a})` }, [
    shape('M -24 -6 Q -32 28 -20 44 Q 0 58 20 44 Q 32 28 24 -6 Z', SKIN, 6),
    ln('M -10 30 L -10 46 M 0 32 L 0 50 M 10 30 L 10 46', 2.5),
    shape('M 22 6 Q 40 4 38 22 Q 32 32 22 26', SKIN, 5),
  ]);
}

function sweat() {
  const d = (x, y, s) => shape('M 0 -18 Q 12 0 10 8 Q 6 18 0 18 Q -6 18 -10 8 Q -12 0 0 -18 Z', '#a8d4f2', 3.5, { transform: `translate(${x} ${y}) scale(${s})` });
  return g({}, [d(-150, -60, 1.2), d(150, -76, 1.1), d(64, -24, .9)]);
}

// ---------- people ----------
export function silhouette(x, y, s = 1, { bat = false, flashlight = null, color = '#0d0a10' } = {}) {
  const r = g({ transform: `translate(${x} ${y}) scale(${s})`, filter: 'url(#wobble)' }, [
    el('circle', { cx: 0, cy: 0, r: 32, fill: color }),
    el('path', { d: 'M -42 42 Q 0 28 42 42 L 50 200 L 30 200 L 26 340 L 4 340 L 0 220 L -4 340 L -26 340 L -30 200 L -50 200 Z', fill: color }),
  ]);
  if (bat) r.append(g({ transform: 'translate(46 160) rotate(-30)' }, [
    el('rect', { x: -8, y: -180, width: 16, height: 200, rx: 8, fill: '#2a1d14' }),
    ln('M -14 -170 L 14 -160 L -14 -150 L 14 -140 L -14 -130 L 14 -120 L -14 -110 L 14 -100', 4, '#8a929c'),
  ]));
  if (flashlight != null) r.append(el('path', { d: `M 40 130 L 900 ${130 + flashlight - 160} L 900 ${130 + flashlight + 160} Z`, fill: 'url(#beam)', opacity: .9 }));
  return r;
}

// ---------- sets ----------
// One-point corridor with doors, ceiling tiles, wall lamp, cracks. Drawn in neutral tones; the scene's
// colour comes from finish(grade).
export function corridor(W, H, { vx = W * .42, vy = H * .44, seed = 1 } = {}) {
  const r = rng(seed), out = g({ filter: 'url(#wobble)' });
  const far = [[vx - 70, vy - 90], [vx + 70, vy - 90], [vx + 70, vy + 90], [vx - 70, vy + 90]];
  out.append(poly([[0, 0], [W, 0], far[1], far[0]], '#bfb6ad', 4));            // ceiling
  out.append(poly([[0, 0], far[0], far[3], [0, H]], '#d8cfc6', 4));            // left wall
  out.append(poly([[W, 0], far[1], far[2], [W, H]], '#cbc2b8', 4));            // right wall
  out.append(poly([[0, H], far[3], far[2], [W, H]], '#a39a90', 4));            // floor
  out.append(poly(far, '#3a3430', 4));
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  // ceiling tile lines + wall rail lines
  for (let t = .15; t < 1; t += .17) {
    const a = lerp([0, 0], far[0], t), b = lerp([W, 0], far[1], t);
    out.append(ln(`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`, 3, '#7d746b'));
  }
  for (const side of [0, 1]) {
    const top = side ? [W, H * .52] : [0, H * .52], tf = side ? [vx + 70, vy + 10] : [vx - 70, vy + 10];
    out.append(ln(`M ${top[0]} ${top[1]} L ${tf[0]} ${tf[1]}`, 5, '#6d645b'));
    // doors along the wall
    for (const t of [.25, .55, .75]) {
      const xA = lerp(side ? [W, 0] : [0, 0], side ? far[1] : far[0], t)[0], xB = lerp(side ? [W, 0] : [0, 0], side ? far[1] : far[0], t + .1)[0];
      const fy = (x) => vy + (H - vy) * Math.abs(x - vx) / Math.abs((side ? W : 0) - vx);
      const cy = (x) => vy - (vy - H * .18) * Math.abs(x - vx) / Math.abs((side ? W : 0) - vx);
      out.append(poly([[xA, cy(xA)], [xB, cy(xB)], [xB, fy(xB)], [xA, fy(xA)]], '#5a4d44', 4));
    }
  }
  // floor debris: papers, tiles, a board
  for (let i = 0; i < 34; i++) {
    const t = Math.pow(r(), .6), x = vx + (r() - .5) * (W * 1.1) * t, y = vy + 90 + (H - vy) * t * .95;
    const s = 10 + 40 * t, a = r() * Math.PI;
    const pts = [0, 1, 2, 3].map(k => [x + Math.cos(a + k * Math.PI / 2 + (k % 2) * .3) * s, y + Math.sin(a + k * Math.PI / 2) * s * .45]);
    out.append(poly(pts, r() > .5 ? '#ece5da' : '#8b8178', 2.5));
  }
  out.append(cracks(W, H, seed + 3, 9));
  return out;
}

export function cracks(W, H, seed, n = 8) {
  const r = rng(seed), out = g({});
  for (let i = 0; i < n; i++) {
    let x = r() * W, y = r() * H * .8; const pts = [[x, y]];
    for (let k = 0; k < 7; k++) { x += (r() - .5) * 60; y += 10 + r() * 40; pts.push([x, y]); }
    out.append(ln(P(pts, false), 2.5, '#2a211b', { opacity: .8 }));
    const [bx, by] = pts[3]; out.append(ln(`M ${bx} ${by} l ${(r() - .5) * 60} ${20 + r() * 30}`, 2, '#2a211b', { opacity: .7 }));
  }
  return out;
}

export function lamp(x, y, s = 1, color = '#ff3b2f') {
  return g({ transform: `translate(${x} ${y}) scale(${s})` }, [
    el('circle', { r: 140, fill: 'url(#glow)', opacity: .8 }),
    shape('M -24 -40 L 24 -40 L 30 30 L -30 30 Z', '#e8d7c0', 5), ln('M -28 -10 L 28 -10 M -29 10 L 29 10', 3),
    shape('M -10 -60 L 10 -60 L 10 -40 L -10 -40 Z', '#4a3a30', 4),
  ]);
}

export function hospitalBed(x, y, s = 1) {
  return g({ transform: `translate(${x} ${y}) scale(${s})`, filter: 'url(#wobble)' }, [
    ln('M 0 -40 L 0 170 M 0 -40 Q 30 -60 60 -40 L 60 120 M 15 -40 L 15 110 M 30 -44 L 30 110 M 45 -40 L 45 110', 6, '#3c3530'),
    poly([[20, 40], [400, 20], [500, 90], [110, 120]], '#d9d0c4', 5),
    el('path', { d: 'M 60 60 Q 200 30 300 70 Q 380 50 470 90 L 110 116 Z', fill: '#c4b8a8', stroke: INK, 'stroke-width': 4 }),
    poly([[110, 120], [500, 90], [500, 140], [110, 170]], '#8e8378', 5),
    ln('M 110 170 L 110 250 M 500 140 L 500 230 M 400 30 L 400 60', 7, '#3c3530'),
    ln('M 80 110 L 430 60 M 70 130 L 470 100', 2.5, '#5a5048'),
  ]);
}

export function cityNight(W, base, seed = 2, { rows = 3, lit = '#ffd27a' } = {}) {
  const r = rng(seed), out = g({});
  for (let row = 0; row < rows; row++) {
    const tone = ['#3b3266', '#2a2350', '#1c1838'][row], hScale = [1, .8, .6][row];
    let x = -30;
    while (x < W + 30) {
      const bw = 50 + r() * 110, bh = (160 + r() * 380) * hScale + row * 40, top = base - bh - (2 - row) * 40;
      const b = g({});
      b.append(el('rect', { x, y: top, width: bw, height: base - top + 4, fill: tone, stroke: '#0f0c1c', 'stroke-width': 2 }));
      if (r() > .8) b.append(el('rect', { x: x + bw * .4, y: top - 70, width: 6, height: 70, fill: tone }));
      for (let wy = top + 12; wy < base - 8; wy += 18) for (let wx = x + 8; wx < x + bw - 10; wx += 14)
        if (r() < .17) b.append(el('rect', { x: wx, y: wy, width: 6, height: 9, fill: lit, opacity: .55 + r() * .45 }));
      out.append(b);
      x += bw + r() * 6;
    }
  }
  return out;
}

export function waterTower(x, y, s = 1, c = '#141022') {
  return g({ transform: `translate(${x} ${y}) scale(${s})` }, [
    el('path', { d: 'M -70 -100 L 70 -100 L 70 40 L -70 40 Z M -80 -100 L 0 -160 L 80 -100 Z', fill: c }),
    ln('M -60 40 L -80 220 M 60 40 L 80 220 M -66 100 L 66 160 M 66 100 L -66 160 M 0 40 L 0 220', 8, c),
  ]);
}

export function parapet(x, y, w, h, c = '#4a4458') {
  const out = g({ filter: 'url(#wobble)' }, [
    poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], c, 6),
    poly([[x - 20, y - 30], [x + w, y - 30], [x + w, y], [x, y]], '#6a6380', 6),
  ]);
  for (let yy = y + 40; yy < y + h; yy += 50) out.append(ln(`M ${x} ${yy} L ${x + w} ${yy}`, 3, '#2a2638'));
  for (let xx = x + 60; xx < x + w; xx += 110) out.append(ln(`M ${xx} ${y - 30} L ${xx} ${y}`, 3, '#2a2638'));
  out.append(cracks(w, h * .6, 8, 4));
  return out;
}

// Block title like the thumbnails: wobbly white/red letters with a fat black edge.
export function title(txt, x, y, size, fill = '#fff', a = {}) {
  const base = { x, y, 'font-family': 'Inter Display Black, Inter, sans-serif', 'font-weight': 900, 'font-size': size, 'text-anchor': 'middle', 'word-spacing': size * .1, ...a };
  return g({ filter: 'url(#wobble)' }, [
    el('text', { ...base, fill: INK, stroke: INK, 'stroke-width': size * .18, 'stroke-linejoin': 'round' }, [document.createTextNode(txt)]),
    el('text', { ...base, fill }, [document.createTextNode(txt)]),
  ]);
}

export function caption(txt, x, y, size = 64, hl = null) {
  const words = txt.split(' '), base = { x, y, 'font-family': 'Inter Display Black, Inter, sans-serif', 'font-weight': 900, 'font-size': size, 'text-anchor': 'middle' };
  const mk = (stroke) => {
    const t = el('text', { ...base, ...(stroke ? { stroke: INK, 'stroke-width': size * .2, 'stroke-linejoin': 'round' } : {}) });
    words.forEach((w, i) => t.appendChild(el('tspan', { fill: stroke ? INK : (hl && w.replace(/\W/g, '').toUpperCase() === hl ? '#ffd21f' : '#fff') }, [document.createTextNode(w + (i < words.length - 1 ? ' ' : ''))])));
    return t;
  };
  return g({}, [mk(true), mk(false)]);
}

export function lightning(x, h, color = '#ffd21f') {
  let d = `M ${x} -10`; const r = rng(5);
  for (let y = 0, i = 0; y <= h + 40; y += 30 + r() * 40, i++) d += ` L ${x + (i % 2 ? 1 : -1) * (12 + r() * 18)} ${y}`;
  return g({}, [ln(d, 18, '#ff9a1a', { opacity: .6 }), ln(d, 9, color), ln(d, 3, '#fff8d0')]);
}
