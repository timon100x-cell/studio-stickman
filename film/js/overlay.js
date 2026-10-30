// 2D overlay drawn on top of the 3D frame: HUD, captions, rule stickers, phone, choice + end card.
const W = 1080, H = 1920;
const YELLOW = '#ffd23a', GREEN = '#9cf04a', RED = '#ff3b30', CREAM = '#efe7d4', INK = '#141418';
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const back = x => { x = Math.min(1, Math.max(0, x)); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

export function hud(ctx, day, clock, line) {
  const [hh, mm] = clock.split(':');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(66, 84, 8, 0, 7); ctx.fill();
  ctx.font = '700 26px "JetBrains Mono"'; ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${day}`, 84, 85);
  ctx.fillStyle = '#fff'; ctx.font = '800 76px "JetBrains Mono"'; ctx.textBaseline = 'alphabetic';
  const txt = `${+hh}:${mm}`;
  ctx.fillText(txt, 56, 172);
  const w = ctx.measureText(txt).width;
  ctx.font = '700 28px "JetBrains Mono"'; ctx.fillText('PM', 64 + w, 170);
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '500 22px "JetBrains Mono"';
  ctx.fillText(line, 58, 210);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(58, 224, 300, 2);
  ctx.restore();
}

// captions: 1-3 words per chunk, words pop in on their real start time
export function chunks(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => {
    cur.push({ ...w, i });
    if (cur.length === 3 || /[.,?!]$/.test(w.text) || (cur.length === 2 && w.text.length > 7)) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  return out;
}

export function caption(ctx, line, t, y = 1330) {
  const cs = chunks(line.words);
  let idx = -1;
  for (let i = 0; i < cs.length; i++) if (t >= cs[i][0].start - 0.03) idx = i;
  if (idx < 0) return;
  const c = cs[idx];
  const last = c[c.length - 1];
  if (idx === cs.length - 1 && t > last.end + 0.35) return;
  ctx.save();
  ctx.font = '900 84px Montserrat'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const words = c.map(w => w.text.toUpperCase().replace(/[.,!]$/, ''));
  const widths = words.map(s => ctx.measureText(s).width);
  const gap = 24, total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  let scale = Math.min(1, 960 / total);
  let x = W / 2 - total * scale / 2;
  let keyN = 0;
  c.forEach((w, k) => {
    const shown = t >= w.start - 0.03;
    const s = scale * (shown ? back((t - w.start + 0.03) / 0.16) : 0);
    const col = w.key ? (keyN++ % 2 ? GREEN : YELLOW) : '#ffffff';
    if (s > 0.01) {
      ctx.save(); ctx.translate(x + widths[k] * scale / 2, y); ctx.scale(s, s);
      ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.strokeText(words[k], -widths[k] / 2, 4);
      ctx.fillStyle = col; ctx.fillText(words[k], -widths[k] / 2, 4);
      ctx.restore();
    }
    x += (widths[k] + gap) * scale;
  });
  ctx.restore();
}

// tilted rule sticker: red tag + big condensed title + red underline
export function ruleSticker(ctx, n, title, u, y = 360) {
  const s = back(u / 0.25);
  if (s <= 0) return;
  ctx.save();
  ctx.translate(W / 2, y); ctx.rotate(-0.045); ctx.scale(s, s);
  let size = 118; ctx.font = `${size}px Anton`;
  while (ctx.measureText(title).width > 960 && size > 60) { size -= 4; ctx.font = `${size}px Anton`; }
  const tw = ctx.measureText(title).width;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  // tag
  ctx.fillStyle = RED; rr(ctx, -95, -size - 52, 190, 50, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 30px "JetBrains Mono"'; ctx.fillText(`RULE #${n}`, 0, -size - 17);
  // title
  ctx.font = `${size}px Anton`;
  ctx.lineWidth = 14; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeText(title, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillText(title, 0, 0);
  ctx.fillStyle = RED; ctx.fillRect(-tw / 2, 16, tw * ease((u - 0.1) / 0.3), 12);
  ctx.restore();
}

// stick thumbs holding the phone
function thumbs(ctx, px, py, pw, ph) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const arms = [[[px - 60, H + 40], [px - 30, py + ph * 0.8], [px + 40, py + ph * 0.62]], [[px + pw + 60, H + 40], [px + pw + 30, py + ph * 0.8], [px + pw - 40, py + ph * 0.62]]];
  for (const [w, c] of [[64, INK], [38, CREAM]]) {
    ctx.lineWidth = w; ctx.strokeStyle = c;
    for (const a of arms) { ctx.beginPath(); ctx.moveTo(...a[0]); ctx.lineTo(...a[1]); ctx.lineTo(...a[2]); ctx.stroke(); }
  }
  ctx.restore();
}

function phoneFrame(ctx, shake, draw) {
  const pw = 600, ph = 1180, px = (W - pw) / 2 + shake[0], py = 380 + shake[1];
  ctx.save();
  ctx.translate(px + pw / 2, py + ph / 2); ctx.rotate(shake[2] || 0); ctx.translate(-(px + pw / 2), -(py + ph / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 60;
  ctx.fillStyle = '#0b0b0d'; rr(ctx, px, py, pw, ph, 80); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 6; ctx.strokeStyle = '#3a3b40'; ctx.stroke();
  ctx.save(); rr(ctx, px + 18, py + 18, pw - 36, ph - 36, 64); ctx.clip();
  draw(px + 18, py + 18, pw - 36, ph - 36);
  ctx.restore();
  ctx.fillStyle = '#000'; rr(ctx, px + pw / 2 - 80, py + 36, 160, 44, 22); ctx.fill();
  thumbs(ctx, px, py, pw, ph);
  ctx.restore();
}

export function phoneLock(ctx, u, shake) {
  phoneFrame(ctx, shake, (x, y, w, h) => {
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#1b2140'); g.addColorStop(1, '#0a0c18');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.textAlign = 'center';
    ctx.font = '600 30px Montserrat'; ctx.fillText('Thursday, November 12', x + w / 2, y + 170);
    ctx.fillStyle = '#fff'; ctx.font = '800 170px Montserrat'; ctx.fillText('11:47', x + w / 2, y + 340);
    // notification slides in
    const k = ease((u - 0.25) / 0.2);
    if (k > 0) {
      ctx.globalAlpha = k;
      const ny = y + 420 + (1 - k) * 40;
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, x + 24, ny, w - 48, 170, 30); ctx.fill();
      ctx.fillStyle = RED; rr(ctx, x + 48, ny + 26, 54, 54, 12); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '800 34px Montserrat'; ctx.fillText('M', x + 75, ny + 66);
      ctx.textAlign = 'left'; ctx.font = '700 26px Montserrat'; ctx.fillText('METRO', x + 120, ny + 50);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '500 22px Montserrat'; ctx.fillText('now', x + w - 100, ny + 50);
      ctx.fillStyle = '#fff'; ctx.font = '600 25px Montserrat';
      ctx.fillText('Final service ended at 11:30 PM.', x + 48, ny + 112);
      ctx.fillText('All stations are closed.', x + 48, ny + 146);
      ctx.globalAlpha = 1; ctx.textAlign = 'center';
    }
  });
}

export function phoneMap(ctx, u, t, shake) {
  phoneFrame(ctx, shake, (x, y, w, h) => {
    ctx.fillStyle = '#0d0f14'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = '800 36px Montserrat'; ctx.fillText('Line 4', x + 48, y + 150);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '600 24px Montserrat'; ctx.fillText('Northbound · live', x + 48, y + 188);
    const lx = x + 110;
    const st = [['Pier 9', 270], ['Harbor St', 400], ['Ashgrove', 530]];
    ctx.strokeStyle = YELLOW; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(lx, y + 240); ctx.lineTo(lx, y + 560); ctx.stroke();
    // dashed line off the map
    const k = ease((u - 0.35) / 0.35);
    ctx.setLineDash([18, 16]); ctx.strokeStyle = 'rgba(255,210,58,0.55)';
    ctx.beginPath(); ctx.moveTo(lx, y + 560); ctx.lineTo(lx, y + 560 + 340 * k); ctx.stroke(); ctx.setLineDash([]);
    for (const [name, sy] of st) {
      ctx.fillStyle = '#0d0f14'; ctx.strokeStyle = YELLOW; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(lx, y + sy, 20, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '700 32px Montserrat'; ctx.fillText(name, lx + 50, y + sy + 11);
    }
    // you: pulsing dot below the last station
    const yy = y + 560 + 200 * k;
    const p = 0.5 + 0.5 * Math.sin(t * 8);
    ctx.fillStyle = `rgba(74,160,255,${0.25 + 0.25 * p})`; ctx.beginPath(); ctx.arc(lx, yy, 34 + 10 * p, 0, 7); ctx.fill();
    ctx.fillStyle = '#4aa0ff'; ctx.beginPath(); ctx.arc(lx, yy, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#4aa0ff'; ctx.font = '800 28px Montserrat'; ctx.fillText('YOU', lx + 50, yy + 10);
    if (u > 0.55) {
      const sy = y + 900;
      ctx.strokeStyle = RED; ctx.lineWidth = 8; ctx.fillStyle = '#0d0f14';
      ctx.beginPath(); ctx.arc(lx, sy, 20, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = RED; ctx.font = '800 32px Montserrat'; ctx.fillText('???', lx + 50, sy + 11);
      ctx.fillStyle = 'rgba(255,59,48,0.16)'; rr(ctx, x + 24, y + h - 190, w - 48, 120, 26); ctx.fill();
      ctx.fillStyle = RED; ctx.font = '800 28px Montserrat'; ctx.fillText('NEXT STATION', x + 54, y + h - 140);
      ctx.fillStyle = '#fff'; ctx.font = '600 26px Montserrat'; ctx.fillText('Not found on this map', x + 54, y + h - 100);
    }
    ctx.textAlign = 'center';
  });
}

export function choice(ctx, u, t) {
  ctx.save();
  ctx.textAlign = 'center';
  const k = back(u / 0.2);
  ctx.translate(W / 2, 470); ctx.scale(k, k);
  ctx.font = '150px Anton'; ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  ctx.strokeText('DO YOU', 0, -110); ctx.fillStyle = '#fff'; ctx.fillText('DO YOU', 0, -110);
  ctx.strokeText('GET OFF?', 0, 50); ctx.fillStyle = YELLOW; ctx.fillText('GET OFF?', 0, 50);
  ctx.restore();
  const pill = (x, y, label, col, d) => {
    const s = back((u - d) / 0.2); if (s <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = col; rr(ctx, -200, -62, 400, 124, 62); ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 54px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 4); ctx.restore();
  };
  pill(W / 2, 1420, 'GET OFF', '#22b04b', 0.15);
  pill(W / 2, 1580, 'STAY ON', '#e0302a', 0.25);
  if (u > 0.35) {
    ctx.fillStyle = `rgba(255,255,255,${0.75 + 0.25 * Math.sin(t * 6)})`;
    ctx.font = '700 36px "JetBrains Mono"'; ctx.textAlign = 'center';
    ctx.fillText('COMMENT BELOW ↓', W / 2, 1730);
  }
}

export function endCard(ctx, u, title) {
  ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.textAlign = 'center';
  ctx.globalAlpha = ease(u / 0.15);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '700 34px "JetBrains Mono"';
  ctx.fillText(title.split('').join(' '), W / 2, 780);
  ctx.fillStyle = '#fff'; ctx.font = '260px Anton'; ctx.fillText('DAY 1', W / 2, 1050);
  ctx.fillStyle = RED; ctx.font = '700 40px "JetBrains Mono"'; ctx.fillText('11:59 PM', W / 2, 1130);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; rr(ctx, W / 2 - 230, 1200, 460, 84, 42); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '800 34px Montserrat'; ctx.fillText('FOLLOW FOR DAY 2', W / 2, 1254);
  ctx.restore();
}
