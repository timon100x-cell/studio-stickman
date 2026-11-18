"""Batch 2: Days 2-11 (L026-L060): car wall, Dwayne, welder, rain collector, armouring the office."""

OFFICE = r"""
const OX = 260, OY = 900, OS = 0.9; // office front placement (single storey)
const oX = x => OX + x * OS, oY = y => OY + y * OS;
"""

SHOTS = {
"wall_stack": {"what": "the crane drops a rusty car onto the first row against the fence, the wall going two high (from behind the crane)", "js": r"""
let TIP = [0, 0];
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [1100, 600], P: [30, 0] }, layers: [
  { name: 'far', depth: 0.3, draw() { skyLight(); hills(); fence(-20, W + 20, 700, 300); carStack(380, 712, 7, 230, false); for (let k = 0; k < 2; k++) sedan(380 + k * 235 + 115, 712 - 81, 230, pick(CAR_COLS), { rust: 90 }); } },
  { name: 'ground', depth: 0.6, draw() { g.fillStyle = '#ad936c'; g.fillRect(0, 710, W, H); speckle(0, 710, W, H, 3000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5); } },
  { name: 'load', depth: 0.62, live: t => { const p = Math.min(1, t / (DUR * 0.6)), x = 960, y = 400 + 230 * p * p;
      chain([x, -40], [x, y - 120]); magnet(x, y - 120, 70); if (p < 1) sedan(x - 115, y, 230, '#7a3a2c', { rust: 120, hanging: 1 }); else sedan(x - 115, 712 - 81, 230, '#7a3a2c', { rust: 120 }); dustBurst(t, x, 640, DUR * 0.6, 0.8); } },
  { name: 'crane', depth: 1.1, draw() { crane(-60, 1180, 1.7); } },
], grade: t => motionPost() });"""},

"wall_corner": {"what": "close-up from the ground: two rusty car noses jammed tight together at a corner of the car wall, the fence right behind", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.11, F: [960, 640], P: [0, 6] }, layers: [
  { name: 'far', depth: 0.3, draw() { skyLight(); hills(); fence(-20, W + 20, 760, 600); } },
  { name: 'cars', depth: 0.75, draw() { g.fillStyle = '#ad936c'; g.fillRect(0, 760, W, H); speckle(0, 760, W, H, 2000, ['#7a6448', '#c8b08a'], 0.6, 3, 0.5);
      sedan(-560, 900, 1500, '#7a3a2c', { rust: 220, broken: 1, dent: 1 }); sedan(980, 905, 1500, '#5e6a72', { rust: 200, flip: 1, dent: 1 }); } },
  { name: 'front', depth: 1.25, seed: 4, draw() { looseScrap(40, 1000, 1090); } },
], grade: t => motionPost() });"""},

"fence_more": {"what": "from the road: behind the fence a car drops onto the stack with a burst of dust; on the road more infected walk toward the noise", "places": ["millroad"], "js": r"""
let TIP = [0, 0];
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [960, 600], P: [20, 0] }, layers: [
  { name: 'sky', depth: 0.1, draw() { skyLight(); hills(); } },
  { name: 'yard', depth: 0.4, draw() { scrapPile(400, 600, 800, 220, 900); scrapPile(1500, 590, 800, 240, 900); TIP = crane(1120, 640, 0.7).tip; } },
  { name: 'wall', depth: 0.5, draw() { carStack(-60, 680, 10, 220); fence(-20, W + 20, 690, 330); } },
  { name: 'drop', depth: 0.5, live: t => { const p = Math.min(1, t / 0.7), y = 400 + 200 * p * p; if (p < 1) sedan(840, y, 220, '#8e8a7c', { rust: 100, hanging: 1 }); else sedan(840, 600, 220, '#8e8a7c', { rust: 100 }); dustBurst(t, 950, 600, 0.7, 0.9); } },
  { name: 'road', depth: 0.7, draw() { g.fillStyle = '#8fa36a'; g.fillRect(0, 690, W, 40); box(-20, 730, W + 40, 360, '#6e6a62', 2.4, 0); speckle(0, 730, W, H, 2500, ['#5a5750', '#85817a'], 0.5, 2.2, 0.5); for (let x = 0; x < W; x += 160) box(x, 900, 90, 10, '#e2d9b4', 0, 2); } },
  { name: 'crowd', depth: 0.8, live: t => { [[-100, 990, 1.0, 0, 70], [140, 930, 0.85, 1, 60], [1990, 1000, 1.05, 2, -70], [1760, 940, 0.9, 3, -60], [1580, 900, 0.75, 4, -50]].forEach(([x0, y, s, i, v]) =>
      walker(t, (x, yy, ss, o) => infected(x, yy, ss, { ...INF[i], ...o }), x0, y, s, v, { rate: 2.2, p1: 'shamble', p2: 'walk', k: i, flip: v < 0 ? 1 : 0 })); } },
], grade: t => motionPost() });"""},

"storage_key": {"what": "the storage room door swung open, seen from the doorway: shelves, one bare bulb, a big shape under a green tarp", "places": ["storage"], "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.09, F: [960, 560], P: [0, 4] }, layers: [
  { name: 'bg', depth: 0.4, draw: STORAGE.bg }, { name: 'mid', depth: 0.7, draw: STORAGE.mid }, { name: 'fg', depth: 1.15, draw: STORAGE.fg },
  { name: 'dust', screen: true, live: t => dust(t, 500, 120, 1500, 900, 40, '#ffe9c0', 0.35) },
], grade: () => STORAGE.grade() });"""},

"dwayne_arm": {"what": "close-up: Dwayne's forearm wrapped in a white towel soaked dark red, his orange hi-vis vest at the edge (dim)", "places": ["storage"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 560], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw() { STORAGE.bg(); g.save(); g.globalAlpha = 0.55; g.fillStyle = '#1a1612'; g.fillRect(0, 0, W, H); g.restore(); } },
  { name: 'body', depth: 0.8, draw() { box(-60, 120, 760, 1100, '#77797c', 5, 40); box(380, 120, 260, 1100, '#ee7d22', 5, 10); for (const y of [420, 640]) box(380, y, 260, 34, '#e8e4d6', 3, 2); } },
  { name: 'arm', depth: 0.85, live: t => { const b = Math.sin(t * 1.3) * 6; g.save(); g.translate(0, b);
      line([[620, 380], [1000, 620], [1650, 640]], 120, INK); line([[620, 380], [1000, 620], [1650, 640]], 102, '#77797c');
      box(1050, 540, 520, 200, '#f1efe8', 5, 40); within(() => rrect(1050, 540, 520, 200, 40), () => { for (let k = 0; k < 6; k++) line([[1080 + k * 85, 545], [1060 + k * 85, 735]], 4, 'rgba(0,0,0,.12)');
        g.globalAlpha = 0.9; ellipse(1280, 640, 170, 80, '#8a1a14', 0, 0.2); ellipse(1380, 600, 90, 50, '#a8231a', 0, 0.3); ellipse(1180, 690, 70, 40, '#6e140f', 0); });
      circle(1700, 640, 70, '#fbfbf8', 5); g.restore(); } },
], grade: () => STORAGE.grade() });"""},

"vending_glass": {"what": "in the small break room: the old vending machine, glass front smashed, shards hanging, a smear of red on one, candy bars inside", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [960, 520], P: [0, 0] }, layers: [
  { name: 'room', depth: 0.5, draw() { g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, W, 860); speckle(0, 0, W, 860, 900, ['#a39b8a', '#cfc8b8', '#8a8070'], 0.8, 4, 0.35);
      g.fillStyle = '#8e8a82'; g.fillRect(0, 860, W, H); speckle(0, 860, W, H, 1200, ['#6b675f', '#a9a59c'], 0.6, 4, 0.5);
      box(160, 300, 300, 200, '#e9e4d8', 3, 2); box(180, 320, 260, 160, '#c9d6dc', 2, 2); // a small window
      box(1380, 560, 380, 300, '#8a6a48', 3, 2); box(1420, 500, 120, 70, '#d8d2c2', 2.4, 6); /* table + coffee machine */ } },
  { name: 'machine', depth: 0.65, draw() { box(640, 140, 620, 740, '#9b2a26', 5, 10); within(() => rrect(640, 140, 620, 740, 10), () => { shadeGrad(640, 0, 1260, 0, [[0, 'rgba(255,255,255,.18)'], [1, 'rgba(0,0,0,.3)']]); rustPatches(640, 140, 1260, 880, 30); });
      box(690, 200, 400, 560, '#2a2a2c', 4, 6);
      for (let r = 0; r < 5; r++) { line([[690, 300 + r * 100], [1090, 300 + r * 100]], 5, '#777'); for (let c = 0; c < 5; c++) box(705 + c * 78, 248 + r * 100, 60, 46, pick(['#c84', '#48a', '#a33', '#6a4', '#dc4', '#e8e2c8']), 2, 3); }
      box(1120, 260, 100, 200, '#3a3a3c', 3, 6); for (let k = 0; k < 9; k++) box(1135 + (k % 3) * 28, 280 + Math.floor(k / 3) * 34, 20, 22, '#ccc', 1.4, 3); box(760, 790, 260, 60, '#1d1d1f', 3, 6);
      // smashed glass: jagged shards still in the frame, the rest gone
      g.save(); g.globalAlpha = 0.45; for (const P of [[[690, 200], [900, 200], [780, 330], [700, 420]], [[1090, 200], [1090, 520], [990, 380], [1010, 250]], [[690, 760], [690, 600], [790, 700], [900, 760]], [[1090, 760], [960, 760], [1040, 640]]]) poly(P, '#d8eaf2', 2.4); g.restore();
      g.save(); g.globalAlpha = 0.85; ellipse(1040, 330, 26, 60, '#7a1410', 0, 0.4); ellipse(1050, 390, 10, 22, '#8a1a14', 0, 0.4); g.restore();
      for (let k = 0; k < 14; k++) { const x = rr(660, 1240), y = rr(890, 990); poly([[x, y], [x + rr(10, 30), y + rr(-6, 6)], [x + rr(4, 16), y + rr(8, 16)]], 'rgba(216,234,242,.7)', 1.4); } } },
  { name: 'hum', depth: 0.65, live: t => { g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.18 + 0.05 * Math.sin(t * 9); box(690, 200, 400, 560, '#fff2c0', 0, 6); g.restore(); } },
], grade: overcast });"""},

"night_lock": {"what": "night in the office: Steff turns a key in the storage room door, a handset in his other hand, one warm lamp against the blue dark", "places": ["office_room"], "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [1200, 560], P: [-16, 0] }, layers: [
  { name: 'room', depth: 0.8, draw() { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); room(); windowYard(470, 250, 360, 250); doorway(980, 300, 230, 400); steelDoor(1320, 330, 160, 370); corkboard(140, 270, 190, 210); filingCabinet(40, 520, 150, 380, 26); desk(500, 720, 620, 150, 210); crt(600, 560);
      g.save(); g.globalAlpha = 0.85; box(992, 310, 206, 390, '#15161a', 0, 0); box(482, 262, 336, 226, '#1a2236', 0, 0); g.restore(); } },
  { name: 'steff', depth: 0.9, draw() { steff(1235, 708, 1.15, { pose: 'reach', poseOver: { arms: [[[14, 44], [40, 80]], [[34, 20], [86, 30]]] }, face: 'tired', look: [6, 0] }); handset(1222, 640, 0.38); },
    live: t => steffEyes(t, [1.5, 4], () => [6, 0]) },
], grade: () => { nightBlue(); g.save(); g.globalCompositeOperation = 'screen'; glow(560, 600, 420, 0.5, '255,200,120'); glow(560, 600, 60, 0.7, '255,230,180'); g.restore(); } });"""},

"storage_room": {"what": "Day 4, storage room: Dwayne pulls the green tarp off something big at the back while Steff watches from the doorway", "places": ["storage"], "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.08, F: [1000, 600], P: [0, 4] }, layers: [
  { name: 'bg', depth: 0.4, draw: STORAGE.bg }, { name: 'mid', depth: 0.7, draw: STORAGE.mid },
  { name: 'dwayne', depth: 0.72, live: t => { const p = Math.min(1, t / 2); dwayne(700, 800, 0.95, { pose: 'carry', poseOver: { lean: -0.25 * p, arms: [[[34, 24], [78, 8]], [[30, 30], [74, 18]]] }, face: 'determined', look: [10, 0] });
      poly([[752, 606], [930, 540], [880, 700], [800, 790], [770, 690]], '#4f7044', 2.4); line([[760, 640], [880, 600]], 1.6, 'rgba(0,0,0,.35)'); line([[775, 690], [860, 660]], 1.6, 'rgba(0,0,0,.35)'); /* the tarp corner in his hands */ } },
  { name: 'steff', depth: 1.1, draw() { steff(230, 1150, 2.1, { pose: 'stand', face: 'alert', look: [10, -2] }); } },
  { name: 'fg', depth: 1.15, draw: STORAGE.fg },
], grade: () => STORAGE.grade() });"""},

"welder_find": {"what": "the old red welder, revealed under the pulled-back tarp, the brightest thing in the dim storage room", "places": ["storage"], "js": r"""
motionShot({ cam: { z0: 1.12, z1: 1.2, F: [1060, 640], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.4, draw: STORAGE.bg },
  { name: 'welder', depth: 0.6, draw() { box(700, 430, 760, 360, '#958d7d', 0, 0); welder(1060, 790, 1.45); // tarp pulled back in a heap
      poly([[1380, 790], [1440, 700], [1560, 690], [1640, 760], [1660, 792]], '#4f7044', 3); } },
  { name: 'mid', depth: 0.7, draw: STORAGE.mid },
  { name: 'dust', screen: true, live: t => dust(t, 700, 300, 1500, 820, 60, '#ffe9c0', 0.55) },
], grade: () => { STORAGE.grade(); g.save(); g.globalCompositeOperation = 'screen'; glow(1060, 640, 380, 0.25, '255,220,160'); g.restore(); } });"""},

"bottle_empty": {"what": "an empty crumpled plastic water bottle lying on the dusty cab ledge next to the red lunch box", "js": r"""
motionShot({ cam: { z0: 1.5, z1: 1.56, F: [470, 640], P: [10, 0] }, layers: [
  ...cabLayers({ noLunch: true }),
  { name: 'ledge', depth: 1.0, draw() { box(330, 720, 340, 40, '#2b2c2e', 3, 6); lunchBox(470, 610, 0.95);
      g.save(); g.translate(400, 700); g.rotate(-0.1); poly([[-60, -10], [20, -16], [40, -6], [56, -12], [64, 8], [40, 4], [20, 16], [-62, 14]], 'rgba(206,228,238,.8)', 2.4); box(64, -8, 16, 16, '#2f6ab0', 2, 2); line([[-30, -10], [-20, 12]], 2, 'rgba(255,255,255,.7)'); line([[0, -12], [6, 14]], 2, 'rgba(255,255,255,.7)'); g.restore(); } },
  { name: 'dust', screen: true, live: t => dust(t, 300, 300, 900, 900, 24, '#fff6e0', 0.5) },
] });"""},

"toilet_tank": {"what": "in the office's small bathroom, Steff lifts the white lid off the toilet tank and looks in", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [900, 560], P: [0, 4] }, layers: [
  { name: 'room', depth: 0.5, draw() { g.fillStyle = '#d9d6cc'; g.fillRect(0, 0, W, 880); for (let y = 0; y < 880; y += 70) line([[0, y], [W, y]], 2, 'rgba(0,0,0,.15)'); for (let x = 0; x < W; x += 70) line([[x, 0], [x, 880]], 2, 'rgba(0,0,0,.15)');
      speckle(0, 0, W, 880, 600, ['#b8b4a8', '#9a9688'], 0.8, 3, 0.4); g.fillStyle = '#7d7a72'; g.fillRect(0, 880, W, H);
      box(1400, 200, 240, 300, '#c9d6dc', 3, 4); box(1420, 220, 200, 260, '#e8eef0', 2, 2); /* frosted window */
      box(1300, 380, 60, 500, '#b9b4a6', 3, 2); /* shower curtain rail edge */ } },
  { name: 'toilet', depth: 0.65, draw() {
      const C = '#f4f2ea', S = '#d8d5ca';
      box(1190, 600, 26, 120, '#9aa2a6', 3, 4); /* water pipe from the wall */
      box(1000, 420, 320, 210, C, 4, 10); within(() => rrect(1000, 420, 320, 210, 10), () => { shadeGrad(1000, 0, 1320, 0, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.12)']]); g.fillStyle = S; g.fillRect(1000, 600, 320, 30); });
      box(1012, 424, 296, 22, '#9fc0d0', 2, 4); /* the water you see, lid off */
      box(970, 470, 34, 14, '#b9bcbf', 2.4, 4); /* flush handle */
      // bowl, seen from the front: rounded body narrowing to the pedestal
      g.beginPath(); g.moveTo(985, 690); g.bezierCurveTo(985, 800, 1080, 820, 1100, 860); g.lineTo(1095, 900); g.lineTo(1225, 900); g.lineTo(1220, 860); g.bezierCurveTo(1240, 820, 1335, 800, 1335, 690); g.closePath();
      g.fillStyle = C; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
      within(() => { g.beginPath(); g.moveTo(985, 690); g.bezierCurveTo(985, 800, 1080, 820, 1100, 860); g.lineTo(1095, 900); g.lineTo(1225, 900); g.lineTo(1220, 860); g.bezierCurveTo(1240, 820, 1335, 800, 1335, 690); g.closePath(); }, () => shadeGrad(0, 690, 0, 900, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.18)']]));
      ellipse(1160, 900, 90, 14, S, 3);
      ellipse(1160, 680, 182, 44, C, 4); /* seat ring */ ellipse(1160, 684, 124, 26, '#cfd6d8', 3); ellipse(1160, 690, 90, 16, '#a9c3cf', 2);
      ellipse(1160, 668, 182, 14, 'rgba(0,0,0,0)', 0);
    } },
  { name: 'steff', depth: 0.75, draw() { steff(820, 1000, 1.7, { pose: 'reach', poseOver: { lean: 0.15, arms: [[[30, -10], [70, -50]], [[34, -16], [80, -60]]] }, face: 'alert', look: [8, 8] }); },
    live: t => steffEyes(t, [2.6], () => [8, 8]) },
  { name: 'lid', depth: 0.78, draw() { g.save(); g.translate(1000, 520); g.rotate(-0.5); box(-20, -30, 330, 34, '#f4f2ea', 4, 8); box(-20, 4, 330, 10, '#d8d5ca', 2, 3); g.restore(); circle(1025, 537, 13, '#f4f4f0', 3); } },
], grade: overcast });"""},

"power_out": {"what": "noon: the office lights die, the vending machine in the break-room doorway goes black and dead", "places": ["office_room"], "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.08, F: [960, 540], P: [10, 0] }, layers: [
  { name: 'room', depth: 0.8, draw() { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); room(); windowYard(470, 250, 360, 250); doorway(980, 300, 230, 400); steelDoor(1320, 330, 160, 370); corkboard(140, 270, 190, 210); filingCabinet(40, 520, 150, 380, 26); desk(500, 720, 620, 150, 210); crt(600, 560); } },
  { name: 'dead', depth: 0.8, live: t => { if (t < 1.2) { g.save(); g.globalCompositeOperation = 'screen'; glow(1080, 440, 160, 0.5, '255,240,190'); glow(770, 60, 300, 0.4, '255,250,225'); glow(1150, 60, 300, 0.4, '255,250,225'); g.restore(); }
      else { g.save(); g.globalAlpha = 0.85; box(1077, 354, 98, 266, '#121214', 0, 3); poly([[618, 574], [736, 570], [740, 658], [622, 662]], '#1c2220', 0); g.restore(); } } },
], grade: t => { motionPost(); if (t >= 1.2) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(140,146,160)'; g.fillRect(0, 0, W, H); g.restore(); } } });"""},

"sky_clouds": {"what": "Day 5: dark rain clouds building over the scrapyard and the pine hills (very wide)", "js": r"""
const CL = Array.from({ length: 9 }, (_, i) => [i * 240 - 100, 80 + (i % 3) * 70, 1.6 + (i % 2) * 0.5]);
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [960, 500], P: [20, 0] }, layers: [
  { name: 'sky', depth: 0.08, draw() { const sk = g.createLinearGradient(0, 0, 0, HORIZON + 80); sk.addColorStop(0, '#4a525c'); sk.addColorStop(1, '#9aa2a8'); g.fillStyle = sk; g.fillRect(0, 0, W, H); } },
  ...CL.map(([x, y, s], i) => ({ name: 'cloud' + i, depth: 0.12, draw() { g.save(); g.filter = 'brightness(0.55)'; cloud(x, y, s); g.restore(); }, move: t => ({ dx: t * (10 + i * 2) }) })),
  { name: 'land', depth: 0.4, draw() { hills(); fence(0, W, 740, 70); carStack(-60, 744, 18, 110); g.fillStyle = '#9c8466'; g.fillRect(0, 744, W, H); speckle(0, 744, W, H, 3000, ['#7a6448', '#b2a08a'], 0.6, 3, 0.5);
      office(240, 870, 300, 90); crane(1200, 930, 0.45); scrapPile(1650, 800, 400, 80, 300); } },
], grade: stormy });"""},

"rain_cut": {"what": "next to the plain grey office, Steff cuts an old blue oil drum in half with an angle grinder, sparks flying", "js": OFFICE + r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [1200, 760], P: [20, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.6, draw() { officeFront(-700, 900, 0.9); } },
  { name: 'drum', depth: 0.75, draw() { box(1100, 700, 200, 280, '#2f5a8a', 4, 8); within(() => rrect(1100, 700, 200, 280, 8), () => { for (const y of [780, 900]) line([[1100, y], [1300, y]], 6, 'rgba(0,0,0,.3)'); rustPatches(1100, 700, 1300, 980, 30); }); ellipse(1200, 700, 100, 22, '#24476e', 4); line([[1100, 840], [1300, 840]], 4, '#e8e2c8'); } },
  { name: 'steff', depth: 0.8, draw() { steff(1500, 1000, 1.5, { flip: 1, pose: 'kneel', face: 'determined' }); g.save(); g.translate(1330, 830); g.rotate(0.1); box(0, -14, 140, 30, '#2f6aa8', 2.6, 8); box(-34, -30, 40, 50, '#555', 2.2, 4); g.restore(); circle(1300, 840, 40, '#8d9196', 2.6); }, live: t => sparks(t, 1300, 846, 90, Math.PI * 0.9, 0.7) },
], grade: overcast });"""},

"rain_sand": {"what": "next to the grey office: Steff, whole body, tips a sack of washed sand into the cut blue drum under the gutter pipe; a sack of black charcoal waits at his feet", "js": OFFICE + r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [1150, 700], P: [20, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.6, draw() { officeFront(-700, 900, 0.9); } },
  { name: 'drum', depth: 0.75, draw() {
      const PIPE = [[610, 452], [700, 452], [800, 540], [800, 690]]; line(PIPE, 26, INK); line(PIPE, 18, '#8d9196'); /* downpipe from the gutter */
      box(700, 760, 230, 220, '#2f5a8a', 4, 8); within(() => rrect(700, 760, 230, 220, 8), () => { line([[700, 860], [930, 860]], 6, 'rgba(0,0,0,.3)'); rustPatches(700, 760, 930, 980, 24); });
      ellipse(815, 760, 115, 24, '#1d3a5a', 4); within(() => { g.beginPath(); g.ellipse(815, 762, 106, 19, 0, 0, 7); }, () => { g.fillStyle = '#d8c690'; g.fillRect(700, 740, 240, 50); speckle(700, 740, 930, 790, 120, ['#b8a670', '#2a2624'], 1, 4, 0.8); });
      g.save(); g.translate(1050, 990); box(-60, -110, 120, 110, '#2a2826', 3.4, 14); box(-40, -126, 80, 24, '#2a2826', 3, 8); g.fillStyle = '#d8d0b8'; g.font = '900 22px Inter'; g.fillText('CHAR', -30, -50); g.restore(); /* charcoal sack */ } },
  { name: 'steff', depth: 0.8, draw() { steff(1250, 1000, 1.5, { flip: 1, pose: 'reach', poseOver: { lean: 0.2, arms: [[[26, -24], [62, -56]], [[30, -10], [74, -20]]] }, face: 'determined', look: [-8, 6] }); } },
  { name: 'sack', depth: 0.81, draw() { g.save(); g.translate(1070, 640); g.rotate(-0.55); box(-150, -60, 230, 130, '#cdbf9a', 4, 22); line([[-120, -30], [40, -30]], 2, 'rgba(0,0,0,.25)'); g.fillStyle = '#7a6a48'; g.font = '900 26px Inter'; g.fillText('SAND', -70, 20); g.restore(); },
    live: t => { for (let k = 0; k < 50; k++) { const p = (t * 1.5 + k / 50) % 1; circle(905 + Math.sin(k * 3) * 10 - p * 30, 690 + p * 70, 3 + (k % 3), k % 5 ? '#c8b680' : '#9a8a60', 0); } } },
], grade: overcast });"""},

"mont_rain_gutter": {"what": "Steff on a short ladder bolts a grey downpipe from the office gutter down into the cut blue drum", "js": OFFICE + r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [1100, 600], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.6, draw() { officeFront(-200, 1000, 1.1); line([[1360, 470], [1360, 760], [1500, 800], [1500, 830]], 26, INK); line([[1360, 470], [1360, 760], [1500, 800], [1500, 830]], 18, '#8d9196');
      box(1420, 830, 180, 200, '#2f5a8a', 4, 8); ellipse(1510, 830, 90, 18, '#1d3a5a', 3); } },
  { name: 'ladder', depth: 0.7, draw() { for (const x of [1180, 1260]) line([[x, 1040], [x + 30, 560]], 10, '#8d9196'); for (let k = 0; k < 7; k++) { const y = 1000 - k * 66; line([[1180 + k * 4, y], [1260 + k * 4, y]], 8, '#8d9196'); } } },
  { name: 'steff', depth: 0.72, draw() { steff(1240, 860, 1.35, { pose: 'climb', poseOver: { arms: [[[20, -20], [60, -40]], [[30, -30], [80, -60]]] }, face: 'determined' }); }, live: t => { const a = Math.sin(t * 6) * 0.5; g.save(); g.translate(1350, 540); g.rotate(a); box(-6, -40, 12, 60, '#777', 2, 3); g.restore(); } },
], grade: overcast });"""},

"mont_rain_hose": {"what": "close-up: Steff's hands tighten a hose clamp on the short black hose at the tap of the white 1000-litre tank in its cage", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [960, 560], P: [0, 0] }, layers: [
  { name: 'tank', depth: 0.5, draw() { box(-40, -40, 1400, 1200, '#e9e6da', 5, 20); within(() => rrect(-40, -40, 1400, 1200, 20), () => { g.fillStyle = 'rgba(70,110,140,.3)'; g.fillRect(-40, 400, 1400, 800); speckle(-40, -40, 1360, 1160, 600, ['#cfcab8', '#b8b4a4'], 0.8, 4, 0.4); });
      for (let x = 60; x < 1400; x += 300) { line([[x, -40], [x, 1160]], 24, INK); line([[x, -40], [x, 1160]], 16, '#9aa0a4'); } for (let y = 160; y < 1160; y += 300) { line([[-40, y], [1360, y]], 24, INK); line([[-40, y], [1360, y]], 16, '#9aa0a4'); }
      g.fillStyle = '#8f7652'; g.fillRect(1360, 0, 600, H); box(900, 700, 220, 120, '#2a2a2a', 4, 10); box(960, 640, 60, 60, '#c9a43a', 3, 6); } },
  { name: 'hose', depth: 0.6, draw() { line([[1120, 760], [1400, 760], [1700, 900], [2000, 860]], 70, INK); line([[1120, 760], [1400, 760], [1700, 900], [2000, 860]], 56, '#262626'); box(1150, 712, 60, 96, '#b8bcc0', 3, 6); } },
  { name: 'hands', depth: 0.8, live: t => { const a = Math.sin(t * 5) * 0.4; hands2(1180, 670, 1.2); g.save(); g.translate(1200, 860); g.rotate(a); box(-14, -6, 28, 140, '#c0392b', 3, 6); box(-8, -40, 16, 50, '#8d9196', 2.4, 3); g.restore(); hands2(1220, 980, 1.2); } },
], grade: overcast });"""},

"cutout_rain": {"what": "the finished rain collector as a cut-out on a plain neutral background (labels are added by the explain card)", "js": r"""
motionShot({ cam: { z0: 1.0, z1: 1.03, F: [960, 540], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.1, draw: cutoutBg },
  { name: 'item', depth: 0.3, draw() {
    g.save(); g.translate(560, 980);
    box(-400, -900, 400, 900, '#aaa79e', 3, 1); within(() => rrect(-400, -900, 400, 900, 1), () => { for (let i = -392; i < 0; i += 14) line([[i, -900], [i, 0]], 2, 'rgba(60,55,50,.28)'); shadeGrad(-400, 0, 0, 0, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.2)']]); });
    box(-420, -930, 460, 34, '#7f7b74', 3, 2); box(-420, -900, 500, 18, '#8d9196', 2.4, 4); g.restore();
    rainCollector(820, 980, 1.25, { level: 0.6 });
    line([[640, 98], [640, 180], [760, 240], [760, 270]], 22, INK); line([[640, 98], [640, 180], [760, 240], [760, 270]], 15, '#8d9196'); } },
], grade: () => cutoutPost() });"""},

"black_water": {"what": "next to the grey office, Dwayne holds a plastic cup under the tap of the big white tank; the water runs out pitch black; he sips with a straight face", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [1000, 620], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'wall', depth: 0.55, draw() { box(-40, 120, 760, 900, '#aaa79e', 4, 1); within(() => rrect(-40, 120, 760, 900, 1), () => { for (let x = -40; x < 720; x += 18) line([[x, 120], [x, 1020]], 2.4, 'rgba(60,55,50,.28)'); }); rainCollector(1000, 1000, 1.3, { level: 0.5 }); } },
  { name: 'water', depth: 0.6, live: t => { line([[1238, 976], [1238, 1008 + Math.sin(t * 20) * 2]], 9, '#121010'); } },
  { name: 'dwayne', depth: 0.7, draw() { dwayne(1400, 1060, 1.45, { flip: 1, pose: 'point', poseOver: { arms: [[[-10, 46], [-30, 60]], [[-40, 30], [-90, 40]]] }, face: 'calm' }); box(1212, 1002, 52, 66, 'rgba(240,240,240,.85)', 2.4, 4); box(1216, 1018, 44, 46, '#121010', 0, 2); } },
  { name: 'rain', screen: true, live: t => { seed = 500 + Math.floor(t * 14); g.save(); g.globalAlpha = 0.5; rainOn(); g.restore(); } },
], grade: overcast });"""},

"rain_drink": {"what": "pouring rain: Steff holds his face under the gutter pipe at the corner of the office and drinks, hat tipped back", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [900, 500], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw() { officeYardBg(); g.save(); g.globalAlpha = 0.4; g.fillStyle = '#8a96a2'; g.fillRect(0, 0, W, H); g.restore(); } },
  { name: 'wall', depth: 0.55, draw() { box(-40, -40, 820, 1200, '#aaa79e', 4, 1); within(() => rrect(-40, -40, 820, 1200, 1), () => { for (let x = -40; x < 780; x += 22) line([[x, -40], [x, 1160]], 3, 'rgba(60,55,50,.28)'); }); box(-60, 60, 900, 40, '#8d9196', 3, 4);
      line([[760, 80], [880, 80], [880, 300]], 40, INK); line([[760, 80], [880, 80], [880, 300]], 30, '#8d9196'); } },
  { name: 'steff', depth: 0.7, draw() { steff(880, 1560, 3.2, { pose: 'stand', face: 'calm', look: [0, -6], headOff: [-6, 4], headTop: (hx, hy, hr) => { circle(hx, hy, hr, null, 3); g.save(); g.translate(hx + hr * 0.22, hy - hr * 0.12); g.rotate(0.3); g.translate(-hx, -hy); cowboyTop(hx, hy, hr); g.restore(); } }); },
    live: t => steffEyes(t, [0.5, 0.62, 3.2], () => [0, -6]) },
  { name: 'stream', depth: 0.72, live: t => { g.save(); g.globalAlpha = 0.8; for (let k = 0; k < 5; k++) line([[870 + k * 5, 300], [870 + k * 5 + Math.sin(t * 9 + k) * 4, 820]], 5, '#c9dbe6'); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI + t * 3; line([[882, 820], [882 + Math.cos(a) * 50, 820 - Math.abs(Math.sin(a)) * 30]], 3, '#c9dbe6'); } g.restore(); } },
  { name: 'rain', screen: true, live: t => { seed = 300 + Math.floor(t * 14); rainOn(); } },
], grade: stormy });"""},

"welder_start": {"what": "outside the grey office, Steff pulls the cord of the old red welder; a puff of grey smoke; the car wall behind", "js": OFFICE + r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [1100, 700], P: [16, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.55, draw() { officeFront(-900, 880, 0.8); } },
  { name: 'welder', depth: 0.7, draw() { welder(1200, 980, 1.3); } },
  { name: 'steff', depth: 0.75, live: t => { const p = (t % 1.6) / 1.6, pull = p < 0.3 ? p / 0.3 : 1 - (p - 0.3) / 0.7;
      steff(1600, 1000, 1.5, { flip: 1, pose: 'stand', poseOver: { lean: 0.1 + 0.15 * pull, arms: [[[-14, 46], [-20, 92]], [[-30, 30 + 20 * pull], [-50 + 40 * pull, 40 + 20 * pull]]] }, face: 'determined' });
      line([[1340, 880], [1600 - 50 * 1.5 + 60 * pull, 870]], 2.4, '#222'); smoke(t, 1170, 820, 9, '#6f6a64', 0.4, 220, -60); } },
], grade: t => motionPost() });"""},

"mont_office_measure": {"what": "close-up from above: Steff's hands hold a yellow tape measure across a rusty steel plate on the gravel, a white chalk mark", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [960, 540], P: [0, 0] }, layers: [
  { name: 'gravel', depth: 0.3, draw() { g.fillStyle = '#a28a66'; g.fillRect(0, 0, W, H); speckle(0, 0, W, H, 5000, ['#7a6448', '#c8b08a', '#6b5a40', '#9a8a6a'], 0.8, 5, 0.6); } },
  { name: 'plate', depth: 0.55, draw() { plate([[160, 160], [1760, 120], [1800, 940], [120, 980]], '#7d6a58', 120); line([[900, 300], [900, 820]], 8, '#f2efe6'); line([[860, 300], [940, 300]], 8, '#f2efe6'); } },
  { name: 'tape', depth: 0.7, live: t => { const L = 300 + 900 * Math.min(1, t / 1.5); box(300, 540, L, 70, '#e8c64a', 3, 4); for (let x = 320; x < 300 + L; x += 30) line([[x, 540], [x, 560 + (x % 150 === 20 ? 20 : 0)]], 2.4, '#222'); box(140, 480, 220, 200, '#e2b030', 4, 30); circle(250, 580, 50, '#2a2a2a', 3); hands2(250, 520, 1.3); hands2(300 + L, 600, 1.2); } },
], grade: t => motionPost() });"""},

"office_weld": {"what": "Steff in a black welding mask welds a steel plate over a window of the grey office, bright white sparks; only this window is plated so far", "js": OFFICE + r"""
motionShot({ cam: { z0: 1.06, z1: 1.12, F: [700, 640], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.6, draw() { officeFront(OX, OY, OS); g.save(); g.translate(OX, OY); g.scale(OS, OS); plateOver(420, -340, 230, 170, '#7d6a58'); g.restore(); } },
  { name: 'steff', depth: 0.7, draw() { steff(900, 1000, 1.5, { flip: 1, pose: 'reach', poseOver: { arms: [[[-14, 30], [-40, 40]], [[-30, 6], [-80, -10]]] } }); weldMask(FACES_SEEN[FACES_SEEN.length - 1]); welder(1500, 1000, 0.9); line([[1480, 900], [1200, 980], [790, 860]], 3, '#222'); },
    live: t => { weldFlash(t, oX(660), oY(-250)); sparks(t, oX(660), oY(-250), 70, Math.PI * 0.6, 1.2); } },
], grade: t => motionPost() });"""},

"mont_office_spikes": {"what": "low: Steff in a welding mask welds short sharp spikes onto the waist-high plate wall along the office base, white sparks", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [900, 700], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.6, draw() { officeFront(-300, 1060, 1.35, { armour: 1 }); } },
  { name: 'steff', depth: 0.75, draw() { steff(1150, 1080, 1.6, { flip: 1, pose: 'kneel' }); weldMask(FACES_SEEN[FACES_SEEN.length - 1]); }, live: t => { weldFlash(t, 980, 860); sparks(t, 980, 860, 80, Math.PI * 0.4, 1.0); } },
], grade: t => motionPost() });"""},

"cutout_office": {"what": "the finished armoured office (single storey, ground floor only) as a cut-out on a plain neutral background", "js": r"""
motionShot({ cam: { z0: 1.0, z1: 1.03, F: [960, 540], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.1, draw: cutoutBg },
  { name: 'item', depth: 0.3, draw() { officeFront(170, 900, 1.05, { armour: 1 }); } },
], grade: () => cutoutPost() });"""},

"hatch_look": {"what": "from below: Dwayne's head and shoulders stick out of the open roof hatch, he looks straight down with a flat, unimpressed face", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 400], P: [0, -8] }, layers: [
  { name: 'sky', depth: 0.1, draw() { skyLight(); } },
  { name: 'dwayne', depth: 0.6, draw() { within(() => { g.beginPath(); g.rect(0, 0, W, 520); }, () => { dwayne(960, 900, 2.3, { pose: 'stand', face: 'tired', look: [0, 8] }); });
      box(680, 500, 560, 50, '#5d6266', 4, 4); /* hatch frame */ poly([[1200, 520], [1250, 520], [1330, 250], [1290, 240]], '#6f7478', 4); /* hatch lid standing open */ } ,
    live: t => { const f = FACES_SEEN[FACES_SEEN.length - 1]; if (f) eyes(f.pts, f.r, [0, 6], blinkAt(t, [2.5])); } },
  { name: 'wall', depth: 0.75, draw() { box(-40, 540, W + 80, 600, '#aaa79e', 5, 1); within(() => rrect(-40, 540, W + 80, 600, 1), () => { for (let x = -40; x < W + 40; x += 22) line([[x, 540], [x, 1140]], 3, 'rgba(60,55,50,.28)'); shadeGrad(0, 540, 0, 1140, [[0, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]); });
      box(-60, 520, W + 120, 40, '#7f7b74', 4, 2); plateOver(300, 760, 330, 240, '#6f7478'); } },
], grade: t => motionPost() });"""},
}
