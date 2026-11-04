// Flat 2D drawing kit for the long-form style (no 3D, no WebGL).
// Everything is SVG built from plain shapes with a thick ink outline, like the style reference
// (/mnt/project-files/style-2d/reference-steff-panic-rooftop.png).
// Used only by pages in longform/film/. The Shorts pipeline (film/, tools/render.mjs) never loads this file.

export const INK = '#1d1a17';
export const SKIN = '#ebe2d2';
export const SKIN_SHADE = '#d6cab5';

const NS = 'http://www.w3.org/2000/svg';
export function el(tag, attrs = {}, kids = []) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) e.setAttribute(k, v);
  for (const k of kids) e.appendChild(k);
  return e;
}
export const g = (attrs, kids) => el('g', attrs, kids);

// Same random numbers every render, so a shot never changes between stills and the final video.
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- shared paint (gradients, patterns) ----------
export function defs(svg) {
  const d = el('defs');
  d.innerHTML = `
    <pattern id="plaid" width="56" height="56" patternUnits="userSpaceOnUse">
      <rect width="56" height="56" fill="#9a2b28"/>
      <rect y="0" width="56" height="22" fill="#2b1214" opacity=".55"/>
      <rect x="0" width="22" height="56" fill="#2b1214" opacity=".55"/>
      <rect y="34" width="56" height="3" fill="#2b1214" opacity=".6"/>
      <rect x="34" width="3" height="56" fill="#2b1214" opacity=".6"/>
      <rect y="44" width="56" height="1.5" fill="#d0574d" opacity=".5"/>
      <rect x="44" width="1.5" height="56" fill="#d0574d" opacity=".5"/>
    </pattern>
    <linearGradient id="sweat" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#cfe9fb"/><stop offset="1" stop-color="#6fb1e0"/>
    </linearGradient>
    <radialGradient id="vignette" cx=".5" cy=".5" r=".75">
      <stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/>
    </radialGradient>`;
  svg.appendChild(d);
  return d;
}

// ---------- Steff ----------
// Local units: head centre at (0,0), head radius 100. Torso below. Place with x, y, scale.
// pose: {arms:'clutch'|'down'|'point', eyes:'worried'|'wide'|'shut'|'calm', look:[dx,dy], sweat:bool,
//        cap:true, pack:true, tilt:deg}
export function steff(p = {}) {
  const { x = 0, y = 0, s = 1, flip = false, arms = 'down', eyes = 'calm', look = [0, 0],
    sweat = false, cap = true, pack = true, tilt = 0 } = p;
  const root = g({ transform: `translate(${x} ${y}) scale(${flip ? -s : s} ${s})` });
  const W = 7; // ink width

  // backpack + bedroll behind the body
  if (pack) {
    root.append(
      el('rect', { x: -150, y: 95, width: 300, height: 240, rx: 40, fill: '#6b4b2c', stroke: INK, 'stroke-width': W }),
      roll(-168, 150), roll(168, 150),
    );
  }

  // torso (flannel)
  const torso = 'M -118 120 Q -130 210 -128 360 L 128 360 Q 130 210 118 120 Q 60 92 0 95 Q -60 92 -118 120 Z';
  root.append(el('path', { d: torso, fill: 'url(#plaid)', stroke: INK, 'stroke-width': W, 'stroke-linejoin': 'round' }));
  // collar, placket, buttons
  root.append(
    el('path', { d: 'M -42 96 L 0 150 L 42 96', fill: SKIN, stroke: INK, 'stroke-width': W - 2, 'stroke-linejoin': 'round' }),
    el('path', { d: 'M -46 94 L -8 152 L -60 140 Z M 46 94 L 8 152 L 60 140 Z', fill: '#8a2624', stroke: INK, 'stroke-width': W - 2, 'stroke-linejoin': 'round' }),
    el('line', { x1: 0, y1: 152, x2: 0, y2: 360, stroke: INK, 'stroke-width': 3, opacity: .7 }),
    ...[200, 255, 310].map(by => el('circle', { cx: 9, cy: by, r: 5, fill: '#2a1a14', stroke: INK, 'stroke-width': 2 })),
  );
  // pack straps over the shoulders
  if (pack) root.append(
    el('path', { d: 'M -95 112 Q -88 220 -96 360', fill: 'none', stroke: INK, 'stroke-width': 30, 'stroke-linecap': 'round' }),
    el('path', { d: 'M -95 112 Q -88 220 -96 360', fill: 'none', stroke: '#7a5632', 'stroke-width': 20, 'stroke-linecap': 'round' }),
    el('path', { d: 'M 95 112 Q 88 220 96 360', fill: 'none', stroke: INK, 'stroke-width': 30, 'stroke-linecap': 'round' }),
    el('path', { d: 'M 95 112 Q 88 220 96 360', fill: 'none', stroke: '#7a5632', 'stroke-width': 20, 'stroke-linecap': 'round' }),
  );

  const head = g({ transform: `rotate(${tilt} 0 60) translate(0 -20) scale(1.32)` }); // big head, like the reference
  // neck
  head.append(el('path', { d: 'M -26 80 L -24 110 L 24 110 L 26 80 Z', fill: SKIN_SHADE, stroke: INK, 'stroke-width': W - 2 }));
  // head
  head.append(el('ellipse', { cx: 0, cy: 0, rx: 104, ry: 98, fill: SKIN, stroke: INK, 'stroke-width': W }));
  head.append(el('path', { d: 'M -70 70 Q 0 108 70 70 Q 0 92 -70 70 Z', fill: SKIN_SHADE, opacity: .8 }));
  // freckles / stubble dots
  const r = rng(7);
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1, a = r(), b = r();
    head.append(el('circle', { cx: side * (38 + a * 50), cy: 34 + b * 34 - a * 8, r: 1.2 + r() * 1.1, fill: '#9c8c76' }));
  }
  head.append(hair());
  head.append(face(eyes, look)); // face after hair so the brows always show
  if (cap) head.append(capShape());
  root.append(head);

  // arms in front
  root.append(armsShape(arms));
  if (sweat) root.append(drops());
  return root;
}

function roll(cx, cy) {
  return g({}, [
    el('rect', { x: cx - 38, y: cy - 60, width: 76, height: 150, rx: 34, fill: '#3e5687', stroke: INK, 'stroke-width': 7 }),
    el('ellipse', { cx, cy: cy - 30, rx: 34, ry: 26, fill: '#4f69a0', stroke: INK, 'stroke-width': 5 }),
    el('path', { d: `M ${cx - 16} ${cy - 30} a 16 12 0 1 1 16 12`, fill: 'none', stroke: INK, 'stroke-width': 3 }),
  ]);
}

function face(kind, [lx, ly]) {
  const f = g({});
  const eye = (cx) => {
    if (kind === 'shut') return el('path', { d: `M ${cx - 14} 10 Q ${cx} 18 ${cx + 14} 10`, fill: 'none', stroke: INK, 'stroke-width': 5, 'stroke-linecap': 'round' });
    const big = kind === 'wide' ? 1.35 : 1;
    return g({}, [
      kind === 'wide' ? el('ellipse', { cx, cy: 8, rx: 19, ry: 22, fill: '#fff', stroke: INK, 'stroke-width': 4 }) : g({}),
      el('ellipse', { cx: cx + lx, cy: 8 + ly, rx: 12 * big * (kind === 'wide' ? .7 : 1), ry: 14 * big * (kind === 'wide' ? .7 : 1), fill: INK }),
      el('circle', { cx: cx + lx + 4, cy: 3 + ly, r: 4, fill: '#fff' }),
    ]);
  };
  f.append(eye(-36), eye(36));
  // brows: worried = inner ends raised
  const brow = {
    worried: ['M -64 -18 Q -48 -30 -22 -40', 'M 64 -18 Q 48 -30 22 -40'],
    wide: ['M -58 -34 Q -40 -48 -18 -42', 'M 58 -34 Q 40 -48 18 -42'],
    shut: ['M -58 -18 Q -40 -26 -20 -22', 'M 58 -18 Q 40 -26 20 -22'],
    calm: ['M -58 -24 Q -40 -30 -20 -26', 'M 58 -24 Q 40 -30 20 -26'],
  }[kind];
  for (const d of brow) f.append(el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 6, 'stroke-linecap': 'round' }));
  // mouth (timon, Nov 2: the long-form Steff has a mouth; the Shorts stickman still has none)
  const mouth = {
    worried: el('path', { d: 'M -22 66 Q -12 56 -2 62 Q 10 68 22 58', fill: 'none', stroke: INK, 'stroke-width': 5.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    wide: el('ellipse', { cx: 0, cy: 64, rx: 11, ry: 15, fill: '#4a2420', stroke: INK, 'stroke-width': 5 }),
    shut: el('path', { d: 'M -14 64 L 14 64', fill: 'none', stroke: INK, 'stroke-width': 5, 'stroke-linecap': 'round' }),
    calm: el('path', { d: 'M -18 60 Q 0 72 18 60', fill: 'none', stroke: INK, 'stroke-width': 5.5, 'stroke-linecap': 'round' }),
  }[kind];
  f.append(mouth);
  return f;
}

function hair() {
  // messy dark spikes poking out under the cap, mostly on the left like the reference
  const d = 'M -100 -24 L -150 -18 L -114 -46 L -156 -66 L -108 -76 L -140 -108 L -86 -96 L -88 -132 L -50 -104 ' +
    'L -40 -140 L -14 -104 L 10 -130 L 20 -100 L 60 -112 L 50 -86 L 96 -74 L 102 -50 L 72 -66 L 44 -58 L 22 -76 ' +
    'L -2 -62 L -26 -80 L -50 -62 L -72 -78 L -84 -50 Z';
  return el('path', { d, fill: '#3a2a20', stroke: INK, 'stroke-width': 6, 'stroke-linejoin': 'round' });
}

function capShape() {
  return g({ transform: 'rotate(9 0 -60)' }, [
    // crown
    el('path', { d: 'M -92 -58 Q -96 -150 0 -158 Q 92 -152 98 -60 Q 0 -78 -92 -58 Z', fill: '#405b8c', stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round' }),
    el('path', { d: 'M -92 -58 Q -96 -150 0 -158 Q -40 -120 -50 -64 Z', fill: '#344c78', opacity: .9 }),
    el('path', { d: 'M 0 -158 Q 10 -110 4 -70', fill: 'none', stroke: INK, 'stroke-width': 3 }),
    el('path', { d: 'M 0 -158 Q 52 -118 60 -66', fill: 'none', stroke: INK, 'stroke-width': 3 }),
    // brim
    el('path', { d: 'M 40 -70 Q 120 -82 170 -48 Q 120 -44 54 -56 Z', fill: '#344c78', stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round' }),
    el('circle', { cx: 0, cy: -158, r: 8, fill: '#344c78', stroke: INK, 'stroke-width': 4 }),
  ]);
}

function limb(d, w = 46) {
  return g({}, [
    el('path', { d, fill: 'none', stroke: INK, 'stroke-width': w + 12, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    el('path', { d, fill: 'none', stroke: SKIN, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
  ]);
}

function sleeve(d) { // rolled-up flannel cuff at the shoulder end of the arm
  return g({}, [
    el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 72, 'stroke-linecap': 'round' }),
    el('path', { d, fill: 'none', stroke: 'url(#plaid)', 'stroke-width': 60, 'stroke-linecap': 'round' }),
  ]);
}

function hand(x, y, rot, side) {
  // mitten-style hand with three finger lines and a thumb, outlined like the reference
  return g({ transform: `translate(${x} ${y}) rotate(${rot}) scale(${side} 1)` }, [
    el('path', { d: 'M -30 40 Q -44 -10 -26 -48 Q -6 -66 18 -54 Q 40 -36 34 6 Q 30 38 10 50 Z', fill: SKIN, stroke: INK, 'stroke-width': 6, 'stroke-linejoin': 'round' }),
    el('path', { d: 'M -14 -50 L -12 -14 M 2 -56 L 4 -12 M 18 -48 L 18 -8', fill: 'none', stroke: INK, 'stroke-width': 3.5, 'stroke-linecap': 'round' }),
    el('path', { d: 'M 30 10 Q 52 18 48 38 Q 36 44 24 30', fill: SKIN, stroke: INK, 'stroke-width': 5, 'stroke-linejoin': 'round' }),
  ]);
}

function armsShape(kind) {
  const a = g({});
  for (const side of [-1, 1]) {
    const sx = side * 112, sy = 150;
    if (kind === 'clutch') {
      // elbows out to the sides at chest height, forearms angled up to the temples (like the reference)
      const ex = side * 228, ey = 215, hx = side * 156, hy = -30;
      a.append(limb(`M ${ex} ${ey} L ${side * 168} ${hy + 50}`, 40));
      a.append(sleeve(`M ${sx} ${sy} L ${ex} ${ey}`));
      a.append(hand(hx, hy, side * 12, -side));
    } else if (kind === 'point') {
      a.append(limb(side < 0 ? `M ${sx} ${sy} Q -150 260 -128 330` : `M ${sx} ${sy} Q 200 140 280 70`));
      a.append(sleeve(`M ${sx} ${sy} L ${side * 135} ${sy + 40}`));
      a.append(side < 0 ? hand(-126, 350, 180, 1) : hand(300, 54, 60, -1));
    } else {
      a.append(limb(`M ${sx} ${sy} Q ${side * 150} 250 ${side * 134} 340`));
      a.append(sleeve(`M ${sx} ${sy} L ${side * 135} ${sy + 40}`));
      a.append(hand(side * 132, 366, 180, side));
    }
  }
  return a;
}

function drops() {
  const drop = (x, y, s, r) => el('path', {
    d: 'M 0 -18 Q 12 0 10 8 Q 6 18 0 18 Q -6 18 -10 8 Q -12 0 0 -18 Z',
    transform: `translate(${x} ${y}) rotate(${r}) scale(${s})`, fill: 'url(#sweat)', stroke: INK, 'stroke-width': 3,
  });
  return g({}, [drop(-236, -110, 1.3, -60), drop(-250, -40, 1.1, -40), drop(236, -116, 1.3, 60), drop(256, -50, 1.1, 40),
    drop(-104, -10, 1, 0), drop(96, -36, 1.1, 0), drop(116, 10, .9, 0)]);
}

// ---------- sets ----------
export function sunsetSky(w, h, horizon) {
  const id = 'sky' + Math.round(horizon);
  const gr = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 });
  gr.innerHTML = `<stop offset="0" stop-color="#2a2140"/><stop offset=".35" stop-color="#523055"/>
    <stop offset=".7" stop-color="#b9493c"/><stop offset=".9" stop-color="#ee8a3a"/><stop offset="1" stop-color="#f6b25a"/>`;
  const out = g({}, [gr, el('rect', { width: w, height: horizon, fill: `url(#${id})` })]);
  // painted cloud streaks: dark purple bodies with a warm lower rim
  const r = rng(3);
  for (let i = 0; i < 14; i++) {
    const cx = r() * w * 1.1 - w * .05, cy = horizon * (.08 + r() * .55), len = 180 + r() * 420, th = 14 + r() * 26;
    const d = `M ${cx - len / 2} ${cy} Q ${cx - len / 4} ${cy - th * 1.4} ${cx} ${cy - th} Q ${cx + len / 3} ${cy - th * 1.6} ${cx + len / 2} ${cy} Q ${cx} ${cy + th * .5} ${cx - len / 2} ${cy} Z`;
    const warm = cy > horizon * .4;
    out.append(el('path', { d, fill: warm ? '#7c3a4a' : '#3b2a4a', opacity: .85 }));
    out.append(el('path', { d: `M ${cx - len / 2.4} ${cy + 1} Q ${cx} ${cy + th * .45} ${cx + len / 2.2} ${cy}`, fill: 'none', stroke: warm ? '#f19a52' : '#a2506a', 'stroke-width': 4, opacity: .7 }));
  }
  return out;
}

export function skyline(w, base, { seed = 1, color = '#3b3548', lit = '#e6b45c', minH = 120, maxH = 420, gap = 4, litRate = .12 } = {}) {
  const r = rng(seed), out = g({});
  let x = -20;
  while (x < w + 20) {
    const bw = 50 + r() * 110, bh = minH + Math.pow(r(), 1.6) * (maxH - minH);
    const top = base - bh;
    const b = g({});
    let d = `M ${x} ${base} L ${x} ${top} L ${x + bw} ${top} L ${x + bw} ${base} Z`;
    const kind = r();
    if (kind > .82) { // stepped tower with a spire
      const sx = x + bw / 2;
      d += ` M ${x + bw * .2} ${top} L ${x + bw * .2} ${top - 40} L ${x + bw * .8} ${top - 40} L ${x + bw * .8} ${top} Z` +
        ` M ${sx - 6} ${top - 40} L ${sx} ${top - 120} L ${sx + 6} ${top - 40} Z`;
    } else if (kind > .66) { // pointed roof
      d += ` M ${x} ${top} L ${x + bw / 2} ${top - bw * .45} L ${x + bw} ${top} Z`;
    }
    b.append(el('path', { d, fill: color, stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
    for (let wy = top + 14; wy < base - 12; wy += 20)
      for (let wx = x + 10; wx < x + bw - 14; wx += 16)
        if (r() < litRate) b.append(el('rect', { x: wx, y: wy, width: 7, height: 10, fill: lit, opacity: .75 + r() * .25 }));
    out.append(b);
    x += bw + gap + r() * 10;
  }
  return out;
}

export function rooftop(w, h, top) {
  // flat roof: parapet edge, flat slab with a couple of simple shape blocks (no 3D facets)
  return g({}, [
    el('rect', { x: -10, y: top, width: w + 20, height: h - top + 10, fill: '#3b3236', stroke: INK, 'stroke-width': 5 }),
    el('rect', { x: -10, y: top, width: w + 20, height: 22, fill: '#54474a', stroke: INK, 'stroke-width': 5 }),
    el('path', { d: `M -10 ${top + 70} L ${w + 10} ${top + 60} L ${w + 10} ${h + 10} L -10 ${h + 10} Z`, fill: '#2f282c' }),
    el('path', { d: `M 0 ${top + 22} L ${w * .3} ${h} M ${w} ${top + 22} L ${w * .72} ${h}`, stroke: '#463b3f', 'stroke-width': 4 }),
  ]);
}

export function vent(x, y, s = 1) {
  return g({ transform: `translate(${x} ${y}) scale(${s})` }, [
    el('rect', { x: -70, y: -90, width: 140, height: 90, fill: '#5b5052', stroke: INK, 'stroke-width': 6 }),
    el('rect', { x: -60, y: -110, width: 120, height: 24, fill: '#6e6264', stroke: INK, 'stroke-width': 6 }),
    ...[-40, -15, 10, 35].map(vx => el('line', { x1: vx, y1: -78, x2: vx, y2: -12, stroke: INK, 'stroke-width': 4 })),
  ]);
}
