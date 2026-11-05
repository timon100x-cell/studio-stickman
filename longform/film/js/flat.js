// "Flat" 2D style, v2 (Nov 3): bold black outlines, white round-headed stickman Steff, flat single-hue sets,
// thick block text. Matches /mnt/project-files/style-2d/style-reference-day1-day10.jpg.
// Pure SVG. No 3D, no WebGL.

export const INK = '#111';
const NS = 'http://www.w3.org/2000/svg';
export function el(tag, a = {}, kids = []) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(a)) if (v !== undefined && v !== null) e.setAttribute(k, v);
  for (const k of kids) if (k) e.appendChild(k);
  return e;
}
export const g = (a, kids) => el('g', a, kids);
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const P = pts => pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ');
export const poly = (pts, fill, a = {}) => el('path', { d: P(pts) + ' Z', fill, stroke: INK, 'stroke-width': 6, 'stroke-linejoin': 'round', ...a });
export const rect = (x, y, w, h, fill, a = {}) => el('rect', { x, y, width: w, height: h, fill, stroke: INK, 'stroke-width': 6, 'stroke-linejoin': 'round', ...a });

export function defs(svg) {
  const d = el('defs');
  d.innerHTML = `
    <pattern id="plaid" width="44" height="44" patternUnits="userSpaceOnUse">
      <rect width="44" height="44" fill="#d42a26"/>
      <rect width="44" height="16" fill="#5a0d10" opacity=".75"/>
      <rect width="16" height="44" fill="#5a0d10" opacity=".75"/>
      <rect y="28" width="44" height="3" fill="#5a0d10" opacity=".8"/>
      <rect x="28" width="3" height="44" fill="#5a0d10" opacity=".8"/>
    </pattern>
    <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="fire" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#ffd23a"/><stop offset="1" stop-color="#ff5a1a"/>
    </linearGradient>`;
  svg.appendChild(d);
}

// ---------- Steff ----------
// Head centre (0,0), radius ~100. Body below. All joints are in the same local units.
// outfit: 'gown' (hospital, stick legs, bandaged leg) | 'flannel' (shirt, jeans, boots, cap)
// face: {eyes:'tired'|'wide'|'angry'|'shut'|'focus', mouth:'frown'|'open'|'line'|'grit'|'small'|'smile', look:dx, sweat}
// pose: one of POSES or an object of joints.
export const POSES = {
  stand:  { sh: [[-62, 150], [62, 150]], el: [[-92, 260], [92, 260]], ha: [[-100, 360], [100, 360]], hip: [[-34, 330], [34, 330]], kn: [[-40, 475], [40, 475]], ft: [[-44, 600], [44, 600]] },
  clutch: { sh: [[-62, 150], [62, 150]], el: [[-215, 140], [215, 140]], ha: [[-128, -26], [128, -26]], hip: [[-34, 330], [34, 330]], kn: [[-46, 475], [36, 480]], ft: [[-66, 600], [40, 604]] },
  kneel:  { sh: [[-62, 150], [62, 150]], el: [[-110, 250], [70, 260]], ha: [[-120, 345], [110, 340]], hip: [[-34, 330], [34, 330]], kn: [[-120, 420], [70, 470]], ft: [[-40, 470], [190, 470]] },
  crouch: { sh: [[-62, 150], [62, 150]], el: [[-120, 240], [120, 240]], ha: [[-60, 300], [60, 300]], hip: [[-34, 300], [34, 300]], kn: [[-110, 330], [110, 330]], ft: [[-70, 430], [70, 430]] },
  walk:   { sh: [[-62, 150], [62, 150]], el: [[-40, 255], [110, 245]], ha: [[10, 340], [130, 340]], hip: [[-34, 330], [34, 330]], kn: [[-80, 440], [60, 440]], ft: [[-150, 530], [80, 560]] },
  hold:   { sh: [[-62, 150], [62, 150]], el: [[-100, 250], [110, 230]], ha: [[-30, 270], [30, 270]], hip: [[-34, 330], [34, 330]], kn: [[-40, 450], [40, 450]], ft: [[-44, 560], [44, 560]] },
  sit:    { sh: [[-62, 150], [62, 150]], el: [[-100, 250], [100, 250]], ha: [[-40, 320], [60, 320]], hip: [[-34, 330], [34, 330]], kn: [[-80, 330], [110, 330]], ft: [[-90, 450], [120, 450]] },
  ledge:  { sh: [[-62, 150], [62, 150]], el: [[-170, 100], [170, 100]], ha: [[-250, 10], [250, 10]], hip: [[-34, 330], [34, 330]], kn: [[-40, 475], [40, 475]], ft: [[-50, 600], [50, 600]] },
  paddle: { sh: [[-62, 150], [62, 150]], el: [[-130, 200], [120, 230]], ha: [[-70, 230], [190, 300]], hip: [[-34, 300], [34, 300]], kn: [[-120, 360], [120, 360]], ft: [[-60, 400], [60, 400]] },
};

const SKIN = '#fff';
export function steff(o = {}) {
  const { x = 0, y = 0, s = 1, flip = false, outfit = 'flannel', pose = 'stand', face = {}, cap, pack = outfit === 'flannel', hideLegs = false,
    shirt = 'url(#plaid)', pants = '#2552b8', hair = '#8a5426', beard = null } = o; // shirt/pants/hair/beard: other people (e.g. Hale)
  const J = typeof pose === 'string' ? POSES[pose] : pose;
  const root = g({ transform: `translate(${x} ${y}) scale(${flip ? -s : s} ${s})` });
  const wantCap = cap ?? outfit === 'flannel';
  const limb = (a, b, c, fill, w) => {
    const d = `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} L ${c[0]} ${c[1]}`;
    if (!fill) return el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    return g({}, [
      el('path', { d, fill: 'none', stroke: INK, 'stroke-width': w + 12, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      el('path', { d, fill: 'none', stroke: fill, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    ]);
  };
  // backpack behind
  if (pack) root.append(
    rect(-120, 150, 240, 200, '#3a3f48', { rx: 34, 'stroke-width': 8 }),
    rect(-60, 128, 120, 34, 'none', { rx: 14, 'stroke-width': 8 }),
  );
  // legs
  if (!hideLegs) for (const i of [0, 1]) {
    if (outfit === 'gown') {
      root.append(limb(J.hip[i], J.kn[i], J.ft[i]));
      if (i === 0) { // bandaged left shin, like the reference
        const [kx, ky] = J.kn[i], [fx, fy] = J.ft[i];
        const mx = kx + (fx - kx) * .35, my = ky + (fy - ky) * .35;
        root.append(el('path', { d: `M ${mx} ${my} L ${fx + (kx - fx) * .12} ${fy + (ky - fy) * .12}`, stroke: INK, 'stroke-width': 46, 'stroke-linecap': 'butt' }),
          el('path', { d: `M ${mx} ${my} L ${fx + (kx - fx) * .12} ${fy + (ky - fy) * .12}`, stroke: '#fff', 'stroke-width': 34, 'stroke-linecap': 'butt' }));
      }
    } else {
      root.append(limb(J.hip[i], J.kn[i], J.ft[i], pants, 40));
      const [fx, fy] = J.ft[i], dir = J.ft[i][0] >= J.kn[i][0] ? 1 : -1;
      root.append(el('path', { d: `M ${fx - 24 * dir} ${fy - 20} L ${fx + 8 * dir} ${fy - 22} Q ${fx + 46 * dir} ${fy - 14} ${fx + 50 * dir} ${fy + 10} L ${fx - 26 * dir} ${fy + 10} Z`, fill: '#7a4a22', stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round' }));
    }
  }
  // torso
  if (outfit === 'gown') {
    root.append(poly([[-62, 120], [62, 120], [92, 175], [70, 190], [64, 170], [100, 430], [-100, 430], [-64, 170], [-70, 190], [-92, 175]], '#4f9be0', { 'stroke-width': 8 }));
    root.append(el('path', { d: 'M -26 122 Q 0 150 26 122', fill: 'none', stroke: INK, 'stroke-width': 6 }));
  } else {
    root.append(poly([[-70, 118], [70, 118], [84, 340], [-84, 340]], shirt, { 'stroke-width': 8 }));
    root.append(poly([[-24, 118], [0, 150], [24, 118]], '#fff', { 'stroke-width': 5 }));
    root.append(el('path', { d: 'M -30 118 L -6 160 L -44 150 Z M 30 118 L 6 160 L 44 150 Z', fill: '#b31f1c', stroke: INK, 'stroke-width': 5, 'stroke-linejoin': 'round' }));
    if (pack) root.append(el('path', { d: 'M -52 122 L -60 330 M 52 122 L 60 330', stroke: INK, 'stroke-width': 18, 'stroke-linecap': 'round' }));
  }
  // neck
  root.append(el('path', { d: 'M 0 90 L 0 122', stroke: INK, 'stroke-width': 11, 'stroke-linecap': 'round' }));
  // head
  root.append(g({ transform: 'translate(0 -18) scale(1.25)' }, [head(face, wantCap, outfit, hair, beard)])); // big head, like the reference
  // arms in front
  for (const i of [0, 1]) {
    const sleeve = outfit === 'flannel' ? shirt : null;
    if (outfit === 'gown') { // short gown sleeve + stick arm
      root.append(limb(J.sh[i], J.el[i], J.ha[i]));
    } else root.append(limb(J.sh[i], J.el[i], J.ha[i], sleeve, 36));
    root.append(handShape(J.ha[i], J.el[i]));
  }
  if (face.sweat) root.append(sweat());
  return root;
}

function head(f, cap, outfit, hair = '#8a5426', beard = null) {
  const { eyes = 'tired', mouth = 'line', look = 0, brows } = f;
  const h = g({});
  // hair (brown spikes) behind the head
  const spikes = [];
  const n = 15, r = rng(9);
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1.02 + i / n * .96), rr = i % 2 ? 106 : 132 + r() * 14;
    spikes.push([Math.cos(a) * rr * 1.05, Math.sin(a) * rr - 6]);
  }
  if (!cap) h.append(poly(spikes, hair, { 'stroke-width': 7 }));
  h.append(el('ellipse', { cx: 0, cy: 0, rx: 100, ry: 96, fill: SKIN, stroke: INK, 'stroke-width': 9 }));
  if (beard) h.append(el('path', { d: 'M -94 30 Q -90 116 0 122 Q 90 116 94 30 Q 70 58 40 70 Q 20 46 0 44 Q -20 46 -40 70 Q -70 58 -94 30 Z', fill: beard, stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round' }));
  if (!cap) { // fringe over the forehead
    h.append(poly([[-98, -30], [-80, -62], [-56, -36], [-40, -70], [-14, -40], [6, -74], [28, -42], [52, -72], [66, -40], [88, -60], [98, -26], [92, -64], [40, -96], [-40, -96], [-90, -66]], hair, { 'stroke-width': 7 }));
  } else {
    // a few hair tufts under the cap at the side
    h.append(poly([[-98, -14], [-118, -6], [-104, -34], [-122, -40], [-96, -54]], hair, { 'stroke-width': 6 }));
  }
  const fx = look;
  // eyes
  for (const s of [-1, 1]) {
    const cx = fx + s * 34, cy = 6;
    if (eyes === 'shut') { h.append(el('path', { d: `M ${cx - 14} ${cy} Q ${cx} ${cy + 10} ${cx + 14} ${cy}`, fill: 'none', stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round' })); continue; }
    if (eyes === 'wide') {
      h.append(el('ellipse', { cx, cy, rx: 20, ry: 24, fill: '#fff', stroke: INK, 'stroke-width': 5 }));
      h.append(el('ellipse', { cx: cx + look * .08, cy: cy + 4, rx: 9, ry: 11, fill: INK }));
      continue;
    }
    // half-lidded pupil: lower half of an oval under a flat lid line (the reference's "tired" look)
    const lid = eyes === 'tired' ? -2 : eyes === 'focus' ? -6 : 0;
    h.append(el('path', { d: `M ${cx - 14} ${cy + lid} A 14 16 0 0 0 ${cx + 14} ${cy + lid} Z`, fill: INK }));
    if (eyes === 'angry') h.append(el('path', { d: `M ${cx - 20} ${cy - 12 * -s - 6} L ${cx + 20} ${cy + 12 * -s - 6}`, stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round' }));
    else h.append(el('path', { d: `M ${cx - 20} ${cy + lid} L ${cx + 20} ${cy + lid}`, stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round' }));
  }
  // brows
  const bw = brows ?? { tired: 'flat', wide: 'up', angry: 'down', shut: 'flat', focus: 'down' }[eyes];
  for (const s of [-1, 1]) {
    const cx = fx + s * 34;
    const dy = bw === 'up' ? [-44, -36] : bw === 'down' ? [-40, -26] : bw === 'worried' ? [-26, -40] : [-30, -30];
    h.append(el('path', { d: `M ${cx - s * 18} ${dy[1]} L ${cx + s * 18} ${dy[0]}`, stroke: INK, 'stroke-width': 9, 'stroke-linecap': 'round' }));
  }
  // mouth
  const mx = fx, my = 52;
  const M = {
    frown: el('path', { d: `M ${mx - 26} ${my + 14} Q ${mx} ${my - 18} ${mx + 26} ${my + 14} Q ${mx} ${my + 4} ${mx - 26} ${my + 14} Z`, fill: INK, stroke: INK, 'stroke-width': 6, 'stroke-linejoin': 'round' }),
    open: el('ellipse', { cx: mx, cy: my + 4, rx: 15, ry: 19, fill: INK }),
    line: el('path', { d: `M ${mx - 16} ${my} L ${mx + 16} ${my}`, stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round' }),
    small: el('path', { d: `M ${mx - 12} ${my + 4} Q ${mx} ${my - 4} ${mx + 12} ${my + 4}`, fill: 'none', stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round' }),
    smile: el('path', { d: `M ${mx - 20} ${my - 4} Q ${mx} ${my + 16} ${mx + 20} ${my - 4}`, fill: 'none', stroke: INK, 'stroke-width': 7, 'stroke-linecap': 'round' }),
    grit: g({}, [el('rect', { x: mx - 26, y: my - 8, width: 52, height: 24, rx: 8, fill: '#fff', stroke: INK, 'stroke-width': 6 }),
      el('path', { d: `M ${mx - 24} ${my + 4} L ${mx + 24} ${my + 4} M ${mx - 9} ${my - 7} L ${mx - 9} ${my + 15} M ${mx + 9} ${my - 7} L ${mx + 9} ${my + 15}`, stroke: INK, 'stroke-width': 3 })]),
  };
  h.append(M[mouth]);
  if (cap) h.append(g({}, [
    el('path', { d: 'M -96 -30 Q -100 -128 0 -132 Q 96 -128 98 -30 Z', fill: '#1f4fc4', stroke: INK, 'stroke-width': 9, 'stroke-linejoin': 'round' }),
    el('path', { d: `M ${look >= 0 ? 40 : -40} -36 Q ${look >= 0 ? 150 : -150} -40 ${look >= 0 ? 168 : -168} -10 Q ${look >= 0 ? 100 : -100} -6 ${look >= 0 ? 30 : -30} -20 Z`, fill: '#1a43a8', stroke: INK, 'stroke-width': 9, 'stroke-linejoin': 'round' }),
    el('path', { d: 'M -96 -30 L 98 -30', stroke: INK, 'stroke-width': 9, 'stroke-linecap': 'round' }),
  ]));
  return h;
}

function handShape([hx, hy], [ex, ey]) {
  const a = Math.atan2(hy - ey, hx - ex) * 180 / Math.PI - 90;
  return g({ transform: `translate(${hx} ${hy}) rotate(${a})` }, [
    el('path', { d: 'M -22 -6 Q -30 26 -18 40 Q 0 54 18 40 Q 30 26 22 -6 Z', fill: '#fff', stroke: INK, 'stroke-width': 7, 'stroke-linejoin': 'round' }),
    el('path', { d: 'M 20 6 Q 38 4 36 20 Q 30 30 20 24', fill: '#fff', stroke: INK, 'stroke-width': 6, 'stroke-linejoin': 'round' }),
  ]);
}

function sweat() {
  const d = (x, y, s) => el('path', { d: 'M 0 -18 Q 12 0 10 8 Q 6 18 0 18 Q -6 18 -10 8 Q -12 0 0 -18 Z', transform: `translate(${x} ${y}) scale(${s})`, fill: '#7cc4ff', stroke: INK, 'stroke-width': 4 });
  return g({}, [d(-160, -70, 1.4), d(160, -86, 1.2), d(140, -20, 1)]);
}

// ---------- other people ----------
export function silhouette(x, y, s = 1, { color = INK, bat = false, flashlight = null, flip = false } = {}) {
  const r = g({ transform: `translate(${x} ${y}) scale(${flip ? -s : s} ${s})` }, [
    el('circle', { cx: 0, cy: 0, r: 34, fill: color }),
    el('path', { d: 'M -40 44 Q 0 30 40 44 L 46 190 L 26 190 L 22 330 L -2 330 L 0 210 L -2 330 L -26 330 L -26 190 L -46 190 Z', fill: color }),
  ]);
  if (bat) r.append(g({ transform: 'translate(40 150) rotate(-35)' }, [
    el('rect', { x: -8, y: -170, width: 16, height: 190, rx: 8, fill: '#3a2a1c', stroke: INK, 'stroke-width': 4 }),
    el('path', { d: 'M -12 -160 L 12 -150 L -12 -140 L 12 -130 L -12 -120 L 12 -110 L -12 -100 L 12 -90', fill: 'none', stroke: '#9aa3ad', 'stroke-width': 4 }),
  ]));
  if (flashlight != null) r.append(el('path', { d: `M 40 120 L ${40 + 900} ${120 - flashlight} L ${40 + 900} ${120 - flashlight + 260} Z`, fill: 'url(#beam)', opacity: .9 }));
  return r;
}

// ---------- sets ----------
// A flat room in one hue: back wall, two side walls, floor, door shapes, all tones of the same colour.
export function room(w, h, c, { door = true } = {}) {
  const bx = w * .2, by = h * .12, bw = w * .6, bh = h * .58;
  return g({}, [
    el('rect', { width: w, height: h, fill: c[1] }),
    poly([[0, 0], [bx, by], [bx, by + bh], [0, h]], c[2], { stroke: 'none' }),
    poly([[w, 0], [bx + bw, by], [bx + bw, by + bh], [w, h]], c[2], { stroke: 'none' }),
    poly([[0, h], [bx, by + bh], [bx + bw, by + bh], [w, h]], c[0], { stroke: 'none' }),
    door ? poly([[bx + bw * .66, by + bh * .25], [bx + bw * .9, by + bh * .25], [bx + bw * .9, by + bh], [bx + bw * .66, by + bh]], c[3], { stroke: 'none' }) : null,
    poly([[w * .05, h * .18], [w * .14, h * .21], [w * .14, h * .82], [w * .05, h * .93]], c[3], { stroke: 'none' }),
  ]);
}

export function skyline(w, base, c, seed = 1, minH = 160, maxH = 520) {
  const r = rng(seed), out = g({});
  let x = -20;
  while (x < w + 20) {
    const bw = 60 + r() * 120, bh = minH + r() * (maxH - minH), top = base - bh;
    out.append(el('rect', { x, y: top, width: bw, height: bh + 4, fill: c }));
    if (r() > .7) out.append(el('rect', { x: x + bw * .35, y: top - 60, width: bw * .3, height: 60, fill: c }));
    if (r() > .85) out.append(el('rect', { x: x + bw * .48, y: top - 140, width: 6, height: 80, fill: c }));
    x += bw + r() * 8;
  }
  return out;
}

export function bed(x, y, s, c) {
  return g({ transform: `translate(${x} ${y}) scale(${s})` }, [
    poly([[0, 0], [360, 0], [460, 70], [100, 70]], c[0]),
    poly([[100, 70], [460, 70], [460, 130], [100, 130]], c[1]),
    poly([[0, 0], [100, 70], [100, 130], [0, 60]], c[2]),
    poly([[20, -14], [100, -14], [150, 24], [70, 24]], c[0]),
    el('path', { d: 'M 0 -60 L 0 150 M 100 70 L 100 200 M 460 70 L 460 200 M 0 -60 L 30 -60 L 30 40', fill: 'none', stroke: c[3], 'stroke-width': 14 }),
  ]);
}

// Thick block text: white (or coloured) fill with a heavy black outline, like the reference thumbnail.
export function title(txt, x, y, size, fill = '#fff', a = {}) {
  const base = { x, y, 'font-family': 'Inter Display Black, Inter, sans-serif', 'font-weight': 900, 'font-size': size, 'text-anchor': 'middle', 'letter-spacing': 0, 'word-spacing': size * .1, ...a };
  return g({}, [
    el('text', { ...base, fill: INK, stroke: INK, 'stroke-width': size * .16, 'stroke-linejoin': 'round' }, [document.createTextNode(txt)]),
    el('text', { ...base, fill }, [document.createTextNode(txt)]),
  ]);
}

export function caption(txt, x, y, size = 64, hl = null) {
  // Shorts-style caption: white block words, the key word in yellow
  const words = txt.split(' '), out = g({});
  const base = { x, y, 'font-family': 'Inter Display Black, Inter, sans-serif', 'font-weight': 900, 'font-size': size, 'text-anchor': 'middle' };
  const mk = (fillFn, stroke) => {
    const t = el('text', { ...base, ...(stroke ? { stroke: INK, 'stroke-width': size * .2, 'stroke-linejoin': 'round', fill: INK } : {}) });
    words.forEach((w, i) => t.appendChild(el('tspan', { fill: stroke ? INK : fillFn(w) }, [document.createTextNode(w + (i < words.length - 1 ? ' ' : ''))])));
    return t;
  };
  out.append(mk(null, true), mk(w => (hl && w.replace(/\W/g, '').toUpperCase() === hl) ? '#ffd21f' : '#fff'));
  return out;
}

export function zigzag(x, h, amp = 22, step = 60, color = '#ffc21a') {
  let d = `M ${x} 0`;
  for (let y = 0, i = 0; y <= h; y += step / 2, i++) d += ` L ${x + (i % 2 ? amp : -amp)} ${y}`;
  return el('path', { d, fill: 'none', stroke: color, 'stroke-width': 14, 'stroke-linejoin': 'miter' });
}
