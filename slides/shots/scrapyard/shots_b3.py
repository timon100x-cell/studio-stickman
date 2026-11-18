"""Batch 3: Days 11-18 (L063-L082): plates hold, Dwayne's scar, helicopter, convoy radio, building the zombie mobile, first run."""

SHOTS = {
"weld_sparks": {"what": "inside the yard by the blocked gate: Steff welds a plate on the office corner, sparks fly; through the gate mesh a line of infected stand still on the road, listening", "places": ["millroad"], "js": r"""
const LINE = Array.from({ length: 9 }, (_, i) => [300 + i * 165 + (i % 2) * 30, 628 + (i % 3) * 6, INF[(i + 2) % INF.length]]);
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [1000, 620], P: [10, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: gateFar },
  { name: 'crowd', depth: 0.5, live: t => LINE.forEach(([x, y, o], i) => infected(x, y, 0.42, { ...o, pose: 'stand', headOff: [Math.sin(t * 0.8 + i) * 2, 0] })) },
  { name: 'fence', depth: 0.55, draw() { gateFence(true); carStack(-60, 652, 5, 160); carStack(1200, 652, 5, 160); crushedBus(810, 652, 370); } },
  { name: 'office', depth: 1.0, draw() { box(-60, 120, 520, 1000, '#aaa79e', 4, 1); within(() => rrect(-60, 120, 520, 1000, 1), () => { for (let x = -60; x < 460; x += 20) line([[x, 120], [x, 1120]], 2.6, 'rgba(60,55,50,.28)'); }); plateOver(120, 380, 240, 200, '#7d6a58');
      steff(720, 1110, 1.6, { flip: 1, pose: 'reach', poseOver: { arms: [[[14, 30], [40, 40]], [[30, 6], [80, -6]]] } }); weldMask(FACES_SEEN[FACES_SEEN.length - 1]); },
    live: t => { weldFlash(t, 440, 560); sparks(t, 440, 560, 90, Math.PI * 0.15, 1.3); } },
], grade: t => motionPost() });"""},

"plates_done": {"what": "evening: the finished armoured office, plates over every window, barred door, spiked plate wall, ladder to the roof hatch", "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.08, F: [960, 640], P: [16, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.6, draw() { officeFront(200, 1000, 1.02, { armour: 1 }); welder(1780, 1010, 0.6); } },
  { name: 'dust', screen: true, live: t => dust(t, 0, 300, W, 1000, 30, '#ffe2b0', 0.45) },
], grade: evening });"""},

"wall_gap": {"what": "night, from OUTSIDE on Mill Road: a top car has slid off the car wall outward, flattened a section of the fence and lies on top of it; five infected climb over the car and squeeze through the gap", "js": r"""
const FIVE = [[1000, 770, 0.36, 'walk'], [1080, 772, 0.36, 'shamble'], [960, 800, 0.5, 'crouch'], [520, 1000, 0.6, 'walk'], [300, 1030, 0.62, 'shamble']];
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [980, 760], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw() { skyLight(); hills(); g.fillStyle = '#7a6a52'; g.fillRect(0, 640, W, 160); } },
  { name: 'wall', depth: 0.45, draw() { carStack(-120, 790, 4, 230); carStack(1190, 790, 4, 230); sedan(870, 790, 230, '#6b5a3a', { rust: 120, broken: 1 }); } },
  { name: 'fence', depth: 0.5, draw() { fence(-20, 790, 800, 330); fence(1210, W + 20, 800, 330);
      g.fillStyle = '#7f9a62'; g.fillRect(0, 800, W, 70); speckle(0, 800, W, 870, 700, ['#6b8550', '#94ab70'], 0.6, 2.4, 0.5);
      box(-20, 870, W + 40, 230, '#5e5a54', 2.4, 0); within(() => rrect(-20, 870, W + 40, 230, 0), () => speckle(0, 870, W, H, 2000, ['#4f4c46', '#77736b'], 0.5, 2.2, 0.5));
      for (let x = 0; x < W; x += 140) box(x, 975, 80, 9, '#cfc6a2', 0, 2);
      // the flattened fence section, lying on the verge, posts bent over
      const F = [[790, 800], [1210, 800], [1290, 905], [720, 905]];
      within(() => { g.beginPath(); g.moveTo(...F[0]); for (const q of F) g.lineTo(...q); g.closePath(); }, () => { g.fillStyle = 'rgba(40,50,40,.35)'; g.fillRect(600, 790, 760, 130); g.save(); g.globalAlpha = 0.95; g.strokeStyle = '#c9ccd0'; g.lineWidth = 1.6; for (let x = 640; x < 1320; x += 12) { g.beginPath(); g.moveTo(x, 800); g.lineTo(x + 60, 905); g.moveTo(x + 60, 800); g.lineTo(x, 905); g.stroke(); } g.restore(); });
      line([F[3], F[2]], 4, '#c9ccd0'); for (const [a, b] of [[[790, 800], [720, 905]], [[1000, 800], [1005, 905]], [[1210, 800], [1290, 905]]]) line([a, b], 7, '#8d9196');
      line([[792, 800], [792, 470]], 6, '#8d9196'); line([[1208, 800], [1208, 470]], 6, '#8d9196'); /* torn-off ends */ } },
  { name: 'fallen', depth: 0.55, draw() { sedan(770, 915, 340, '#5e6a72', { rust: 140, dent: 1, broken: 1, rot: -0.07 }); } },
  { name: 'five', depth: 0.6, live: t => FIVE.forEach(([x, y, s, p], i) => infected(x + (p === 'climb' ? Math.sin(t * 1.4) * 6 : t * 10), y, s, { ...INF[i], pose: p })) },
], grade: moonNight });"""},

"plates_hold": {"what": "night, inside the dark office: the steel plate over the window shakes under the blows, grey fingers poke through the look slot; Steff sits on the floor against the desk, awake", "places": ["office_room"], "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [700, 480], P: [0, 0] }, layers: [
  { name: 'room', depth: 0.8, draw() { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); room(); windowYard(470, 250, 360, 250); doorway(980, 300, 230, 400); steelDoor(1320, 330, 160, 370); corkboard(140, 270, 190, 210); filingCabinet(40, 520, 150, 380, 26); desk(500, 720, 620, 150, 210); crt(600, 560); } },
  { name: 'plate', depth: 0.8, live: t => { const hit = Math.max(0, Math.sin(t * 7)) ** 8 + Math.max(0, Math.sin(t * 5.3 + 1)) ** 8; g.save(); g.translate(rr(-1, 1) * hit * 6, hit * 4);
      plateOver(470, 250, 360, 250, '#5d6266');
      for (let k = 0; k < 3; k++) { const fx = 560 + k * 46, fy = 330 + 12 + Math.sin(t * 3 + k) * 3; box(fx, fy, 22, 30 + 10 * hit, '#9aa08e', 2, 8); }
      g.restore(); if (hit > 0.3) { g.save(); g.globalAlpha = 0.5 * hit; for (let k = 0; k < 14; k++) circle(480 + k * 26, 520 + (t * 140 + k * 37) % 180, 3, '#c8c0a8', 0); g.restore(); } } },
  { name: 'steff', depth: 0.95, draw() { steff(1380, 900, 1.25, { pose: 'sit', face: 'alert', look: [-8, -2] }); }, live: t => steffEyes(t, [2.2], () => [-8, -2]) },
], grade: () => { nightBlue(); g.save(); g.globalCompositeOperation = 'screen'; glow(650, 340, 300, 0.25, '190,205,255'); g.restore(); } });"""},

"gap_fix": {"what": "cold dawn inside the yard by the patched gap: the crane has dropped a rusty car flat on the five infected, legs and arms stick out from under it (cartoon, not gory), dust settling", "js": r"""
const T = DUR * 0.32, CX = 1000, CY = 930, CL = 360;
const FIVE5 = [[880, 0.5], [960, 0.5], [1050, 0.52], [1140, 0.5], [1230, 0.52]];
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [1100, 700], P: [30, 0] }, layers: [
  { name: 'far', depth: 0.3, draw() { skyLight(); hills(); fence(-20, W + 20, 700, 300); carStack(300, 712, 3, 230); carStack(1270, 712, 3, 230); sedan(1035, 712, 230, '#6b5a3a', { rust: 120, broken: 1 }); sedan(1035 + 117, 712 - 81, 230, '#4a5a4a', { rust: 120, hanging: 1 }); } },
  { name: 'ground', depth: 0.6, draw() { g.fillStyle = '#ad936c'; g.fillRect(0, 710, W, H); speckle(0, 710, W, H, 3000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5); } },
  { name: 'drop', depth: 0.65, live: t => { const p = Math.min(1, t / T), y = 260 + (CY - 260) * p * p;
      if (p < 1) { FIVE5.forEach(([x, sc], i) => infected(x, CY, sc, { ...INF[i], pose: 'stand', face: 'shocked' })); chain([CX, -40], [CX, y - 150]); magnet(CX, y - 150, 80); sedan(CX - CL / 2, y, CL, '#7a3a2c', { rust: 140, hanging: 1 }); return; }
      // flattened under the car: shoes and hands sticking out (cartoon)
      FIVE5.forEach(([x], i) => { const o = INF[i]; const lx = x - 40 + (i % 2) * 30, side = i % 2 ? 1 : -1;
        const L1 = [[lx, CY - 14], [lx + side * 80, CY + 34]], L2 = [[lx + 22, CY - 14], [lx + 22 + side * 64, CY + 44]];
        for (const Lg of [L1, L2]) { line(Lg, 20, INK); line(Lg, 13, o.pants || '#4a4a52'); ellipse(Lg[1][0] + side * 8, Lg[1][1] + 2, 22, 12, o.shoes || '#2a2624', 2.4); }
        if (i % 2 === 0) { const A = [[x + 10, CY - 10], [x + 30 - side * 50, CY + 50]]; line(A, 15, INK); line(A, 9, o.shirt || '#7b2f2a'); circle(A[1][0], A[1][1] + 4, 13, '#9aa58c', 2.4); } });
      sedan(CX - CL / 2, CY - 8, CL, '#7a3a2c', { rust: 140, dent: 1, broken: 1 });
      const a = t - T; if (a < 2.5) { dustBurst(t, CX, CY, T, 1.4); }
      for (let k = 0; k < 4; k++) { const b = t * 2 + k * Math.PI / 2, sx = CX + Math.cos(b) * 220, sy = CY - 150 + Math.sin(b) * 26;
        g.save(); g.translate(sx, sy); g.rotate(t * 3); poly([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const r = i % 2 ? 7 : 18, c = i * Math.PI / 5; return [Math.cos(c) * r, Math.sin(c) * r]; }), '#f2d45a', 2); g.restore(); }
      chain([CX, -40], [CX, 260 - 150 - (t - T) * 60]); magnet(CX, 260 - 150 - (t - T) * 60, 80); } },
  { name: 'crane', depth: 1.1, draw() { crane(-60, 1180, 1.7); } },
], grade: coldDawn });"""},
"dwayne_scar": {"what": "close-up: Dwayne's bare forearm, the towel unwrapped and hanging, a long straight healing scar, no bite marks; his orange vest at the edge", "places": ["office_room"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [1100, 560], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw() { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); room(); windowYard(470, 250, 360, 250); desk(500, 720, 620, 150, 210); crt(600, 560); g.save(); g.globalAlpha = 0.45; g.fillStyle = '#2a2622'; g.fillRect(0, 0, W, H); g.restore(); } },
  { name: 'body', depth: 0.8, draw() { box(-60, 120, 760, 1100, '#77797c', 5, 40); box(380, 120, 260, 1100, '#ee7d22', 5, 10); for (const y of [420, 640]) box(380, y, 260, 34, '#e8e4d6', 3, 2); } },
  { name: 'arm', depth: 0.85, live: t => { const b = Math.sin(t * 1.3) * 5; g.save(); g.translate(0, b);
      line([[620, 380], [940, 600]], 120, INK); line([[620, 380], [940, 600]], 102, '#77797c'); box(880, 548, 90, 112, '#6a6c6f', 4, 16); // rolled-up sleeve
      line([[960, 610], [1640, 640]], 96, INK); line([[960, 610], [1640, 640]], 84, '#f4f1e8'); // bare forearm (stickman skin = white)
      line([[1080, 616], [1520, 634]], 9, '#c46a5a'); for (let k = 0; k < 9; k++) { const x = 1100 + k * 50, y = 617 + k * 2; line([[x, y - 14], [x + 4, y + 14]], 3, '#9a4a3e'); }
      circle(1710, 646, 70, '#fbfbf8', 5);
      g.restore(); const sw = Math.sin(t * 1.6) * 0.05; g.save(); g.translate(1240, 690 + b); g.rotate(sw); poly([[-120, -20], [140, -20], [170, 300], [60, 330], [-90, 310]], '#f1efe8', 4);
      within(() => { g.beginPath(); g.moveTo(-120, -20); g.lineTo(140, -20); g.lineTo(170, 300); g.lineTo(60, 330); g.lineTo(-90, 310); g.closePath(); }, () => { for (let k = 0; k < 6; k++) line([[-110 + k * 50, -20], [-100 + k * 52, 320]], 4, 'rgba(0,0,0,.1)'); g.globalAlpha = 0.55; ellipse(10, 120, 90, 40, '#7a2a20', 0, 0.3); ellipse(60, 200, 50, 26, '#6e2a20', 0); });
      g.restore(); } },
], grade: overcast });"""},

"unlock_night": {"what": "morning in the break room: the smashed vending machine now has a cardboard sign taped over the glass, covered in scribbled handwriting", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [960, 520], P: [0, 0] }, layers: [
  { name: 'room', depth: 0.5, draw() { g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, W, 860); speckle(0, 0, W, 860, 900, ['#a39b8a', '#cfc8b8', '#8a8070'], 0.8, 4, 0.35);
      g.fillStyle = '#8e8a82'; g.fillRect(0, 860, W, H); speckle(0, 860, W, H, 1200, ['#6b675f', '#a9a59c'], 0.6, 4, 0.5);
      box(160, 300, 300, 200, '#e9e4d8', 3, 2); box(180, 320, 260, 160, '#dfe9ee', 2, 2);
      box(1380, 560, 380, 300, '#8a6a48', 3, 2); box(1420, 500, 120, 70, '#d8d2c2', 2.4, 6); } },
  { name: 'machine', depth: 0.65, draw() { box(640, 140, 620, 740, '#9b2a26', 5, 10); within(() => rrect(640, 140, 620, 740, 10), () => { shadeGrad(640, 0, 1260, 0, [[0, 'rgba(255,255,255,.18)'], [1, 'rgba(0,0,0,.3)']]); rustPatches(640, 140, 1260, 880, 30); });
      box(690, 200, 400, 560, '#2a2a2c', 4, 6); box(1120, 260, 100, 200, '#3a3a3c', 3, 6); for (let k = 0; k < 9; k++) box(1135 + (k % 3) * 28, 280 + Math.floor(k / 3) * 34, 20, 22, '#ccc', 1.4, 3); box(760, 790, 260, 60, '#1d1d1f', 3, 6);
      // cardboard taped over the broken glass, scribbled marks (no readable letters)
      g.save(); g.translate(890, 470); g.rotate(-0.03); box(-190, -250, 380, 500, '#c49a64', 3, 3); within(() => rrect(-190, -250, 380, 500, 3), () => { speckle(-190, -250, 190, 250, 300, ['#a87e4e', '#d8b07a'], 0.6, 3, 0.4); line([[-190, 60], [190, 70]], 2, 'rgba(0,0,0,.2)'); });
      for (let r = 0; r < 9; r++) { const y = -200 + r * 46; g.beginPath(); g.moveTo(-160, y); for (let x = -160; x < 140 - (r % 3) * 40; x += 12) g.lineTo(x, y + Math.sin(x * 0.5 + r) * 6 + rr(-2, 2)); g.lineWidth = 4; g.strokeStyle = r === 0 ? '#9b1d1a' : '#222'; g.stroke(); }
      line([[-140, -222], [120, -226]], 5, '#9b1d1a');
      for (const [x, y, a] of [[-190, -250, -0.6], [190, -250, 0.6], [-190, 250, 0.6], [190, 250, -0.6]]) { g.save(); g.translate(x, y); g.rotate(a); box(-50, -14, 100, 28, 'rgba(225,215,170,.8)', 1.4, 2); g.restore(); }
      g.restore(); } },
], grade: () => { motionPost(); g.save(); g.globalCompositeOperation = 'screen'; glow(300, 400, 600, 0.2, '255,235,200'); g.restore(); } });"""},

"chopper_high": {"what": "looking up past the edge of the office roof: an army helicopter crosses the sky high and fast, small", "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.06, F: [960, 400], P: [0, 0] }, layers: [
  { name: 'sky', depth: 0.1, draw() { skyLight(); } },
  { name: 'heli', depth: 0.2, live: t => helicopter(200 + t * 330, 300 - t * 20, 0.55, t) },
  { name: 'roof', depth: 0.8, draw() { poly([[-40, 1100], [-40, 860], [W + 40, 780], [W + 40, 1100]], '#aaa79e', 4); poly([[-40, 860], [W + 40, 780], [W + 40, 820], [-40, 900]], '#7f7b74', 4);
      within(() => { g.beginPath(); g.moveTo(-40, 900); g.lineTo(W + 40, 820); g.lineTo(W + 40, 1100); g.lineTo(-40, 1100); g.closePath(); }, () => { for (let x = -40; x < W + 40; x += 22) line([[x, 700], [x, 1100]], 3, 'rgba(60,55,50,.28)'); });
      line([[1500, 800], [1500, 600]], 12, INK); line([[1500, 800], [1500, 600]], 7, '#8d9196'); line([[1560, 792], [1560, 600]], 12, INK); line([[1560, 792], [1560, 600]], 7, '#8d9196'); line([[1500, 610], [1560, 610]], 7, '#8d9196'); } },
], grade: t => motionPost() });"""},

"chopper_watch": {"what": "low angle from the yard: Steff and Dwayne stand on the flat roof of the armoured office, looking up at the sky; the helicopter tiny in the distance", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [960, 500], P: [0, -6] }, layers: [
  { name: 'sky', depth: 0.1, draw() { skyLight(); } },
  { name: 'heli', depth: 0.15, live: t => helicopter(1500 + t * 60, 170, 0.18, t) },
  { name: 'office', depth: 0.6, draw() { officeFront(-260, 1240, 1.6, { armour: 1 }); } },
  { name: 'two', depth: 0.62, draw() { steff(330, 488, 1.2, { pose: 'stand', face: 'alert', look: [4, -8], headOff: [0, -4] }); dwayne(1640, 488, 1.2, { flip: 1, pose: 'stand', face: 'tired', look: [6, -8], headOff: [0, -4], healed: 1 }); },
    live: t => { FACES_SEEN.forEach((f, i) => eyes(f.pts, f.r, [5, -8], blinkAt(t, [1.4 + i, 3.8]))); } },
], grade: t => motionPost() });"""},

"radio_convoy": {"what": "inside the crane cab: Steff in the seat and Dwayne squeezed in beside him, both leaning in to the radio on the roof console, its display lit", "js": r"""
motionShot({ cam: { z0: 1.06, z1: 1.12, F: [820, 360], P: [10, 0] }, layers: [
  ...cabLayers({}),
  { name: 'steff', depth: 1.0, draw() { steff(600, 1060, 2.4, { pose: 'sit', poseOver: SEATED, face: 'alert', look: [4, -8], headOff: [10, -4] }); cabConsole(560, 830, 260); cabStick([690, 800]); } },
  { name: 'dwayne', depth: 1.02, draw() { dwayne(1120, 1090, 2.1, { flip: 1, pose: 'stand', poseOver: { lean: 0.18 }, face: 'alert', look: [-6, -8], headOff: [-14, -4], healed: 1 }); } },
  { name: 'radio', depth: 1.0, live: t => { blinkingRadio(t); box(668, 28, 104, 24, '#e8f0c8', 0, 2); g.save(); g.globalCompositeOperation = 'screen'; glow(720, 40, 160, 0.5, '220,255,180'); g.restore();
      FACES_SEEN.forEach((f, i) => eyes(f.pts, f.r, i ? [-6, -8] : [4, -8], blinkAt(t, [1.6 + i * 1.3]))); } },
] });"""},

"calendar": {"what": "close-up in the cab: the photo of Jenna and Max taped to the dash, sharp in front; behind it Steff's face, soft, looking at it", "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.08, F: [700, 560], P: [0, 0] }, layers: [
  { name: 'back', depth: 0.4, draw() { cabOutside(); g.fillStyle = 'rgba(40,40,44,.55)'; g.fillRect(0, 0, W, H); steff(1340, 1900, 4.6, { pose: 'stand', face: 'tired', look: [-8, 2] }); softBlur(10); },
    live: t => { const f = FACES_SEEN.find(x => !x.blank); if (f) { g.save(); g.globalAlpha = 0.7; eyes(f.pts, f.r, [-8, 2], blinkAt(t, [2.4])); g.restore(); } } },
  { name: 'dash', depth: 0.9, draw() { poly([[-40, 900], [W + 40, 820], [W + 40, H + 40], [-40, H + 40]], '#2b2c2e', 4); within(() => { g.beginPath(); g.rect(0, 820, W, 400); }, () => speckle(0, 820, W, H, 700, ['#3a3b3d', '#1e1f20'], 0.6, 3, 0.4));
      g.save(); g.translate(620, 560); g.scale(4.4, 4.4); cabPhoto(0, 0, -0.05); g.restore(); } },
  { name: 'dust', screen: true, live: t => dust(t, 0, 0, W, H, 20, '#fff6e0', 0.35) },
] });"""},

"mont_truck_cut": {"what": "montage: Dwayne in safety goggles kneels and cuts a wide grey bulldozer blade with a cutting torch held in both hands, hose to two gas bottles, orange sparks", "js": r"""
let TIP = [0, 0], BUTT = [0, 0];
// the cutting torch, drawn in Dwayne's hand space (local +x = the way he faces)
const torch = (ha) => { const b = [ha[0] - 46, ha[1] + 6], n = [ha[0] + 50, ha[1] + 16], tip = [n[0] + 20, n[1] + 22];
  line([b, n], 13, INK); line([b, n], 8, '#b08a3a'); box(ha[0] - 30, ha[1] - 4, 22, 14, '#8a2a20', 1.6, 3); // brass body + red valve
  line([n, tip], 8, INK); line([n, tip], 4, '#c9b46a'); TIP = at(...tip); BUTT = at(...b); };
motionShot({ cam: { z0: 1.06, z1: 1.12, F: [900, 700], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'blade', depth: 0.6, draw() { bladeLying(200, 1010, 900, 300); for (const [x, c] of [[1720, '#2d5a3a'], [1790, '#c0392b']]) { box(x, 700, 60, 300, c, 3, 26); box(x + 18, 676, 24, 28, '#555', 2, 4); } } },
  { name: 'dwayne', depth: 0.7, draw() { dwayne(1400, 1030, 1.5, { flip: 1, pose: 'kneel', poseOver: { lean: 0.22, arms: [[[24, 40], [44, 66]], [[30, 34], [62, 58]]] }, face: 'determined', healed: 1, holds: [null, torch] });
      goggles(FACES_SEEN[FACES_SEEN.length - 1]);
      g.save(); g.lineCap = 'round'; g.beginPath(); g.moveTo(...BUTT); g.bezierCurveTo(BUTT[0] + 120, BUTT[1] + 160, 1650, 1060, 1750, 990); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#3a6a4a'; g.stroke(); g.restore(); },
    live: t => { torchFlame(t, TIP[0], TIP[1], Math.PI * 0.75); sparks(t, TIP[0] - 30, TIP[1] + 30, 110, Math.PI * 0.6, 1.4); } },
], grade: t => motionPost() });"""},

"truck_cage": {"what": "montage: in the yard Steff, in a black welding mask, welds slatted steel plates over the pickup's windows, sparks flying; no plough yet", "js": r"""
motionShot({ cam: { z0: 1.06, z1: 1.12, F: [1000, 640], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'truck', depth: 0.6, draw() { pickup(276, 930, 1230, { parts: { cage: 1 } }); welder(1820, 1030, 0.7); } },
  { name: 'steff', depth: 0.7, draw() { steff(1330, 1040, 1.45, { flip: 1, pose: 'reach', poseOver: { arms: [[[-14, 30], [-40, 40]], [[-30, 0], [-80, -20]]] } }); weldMask(FACES_SEEN[FACES_SEEN.length - 1]); line([[1800, 960], [1500, 1030], [1420, 730]], 3, '#222'); },
    live: t => { weldFlash(t, 1420, 700); sparks(t, 1420, 700, 90, Math.PI * 0.5, 1.4); } },
], grade: t => motionPost() });"""},

"truck_blade": {"what": "montage: Dwayne holds the wide grey blade steady at the front of the caged pickup while Steff, kneeling, bolts it on with a wrench", "js": r"""
const TX = -110, TL = 1275; // truck: front end at TX + TL
motionShot({ cam: { z0: 1.06, z1: 1.12, F: [1200, 760], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'truck', depth: 0.6, draw() { pickup(TX, 1030, TL, { parts: { cage: 1 } }); } },
  { name: 'blade', depth: 0.62, live: t => { const wob = Math.sin(t * 3) * 3; g.save(); g.translate(0, wob); plate([[TX + TL * 0.99, 1000], [TX + TL * 1.2, 1010], [TX + TL * 1.1, 640], [TX + TL * 1.03, 630]], '#6b7075', 26); g.restore(); } },
  { name: 'dwayne', depth: 0.7, draw() { dwayne(1560, 1050, 1.5, { flip: 1, pose: 'carry', poseOver: { lean: -0.12, arms: [[[-30, 20], [-80, 0]], [[-34, 40], [-84, 40]]] }, face: 'determined', healed: 1 }); } },
  { name: 'steff', depth: 0.75, draw() { steff(1040, 1060, 1.5, { pose: 'kneel', poseOver: { arms: [[[30, 10], [70, -10]], [[34, 20], [80, 10]]] }, face: 'determined', look: [6, -2] }); },
    live: t => { const a = Math.sin(t * 5) * 0.4; g.save(); g.translate(1160, 955); g.rotate(-0.8 + a); box(-8, -70, 16, 80, '#9aa0a6', 2.4, 4); box(-20, -86, 40, 22, '#9aa0a6', 2.4, 6); g.restore(); steffEyes(t, [2.8], () => [6, -2]); } },
], grade: t => motionPost() });"""},

"mont_truck_lamps": {"what": "montage, low golden light: Steff stands on the pickup roof bolting a row of round lamps to the roof rack, wrench in hand", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [700, 420], P: [0, -6] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'truck', depth: 0.6, draw() { pickup(21, 839, 1060, { armour: 1 }); } },
  { name: 'steff', depth: 0.65, draw() { steff(620, 410, 1.25, { pose: 'crouch', poseOver: { arms: [[[30, 20], [60, 50]], [[30, 30], [70, 60]]] }, face: 'determined', look: [6, 6] }); },
    live: t => { const a = Math.sin(t * 6) * 0.5; g.save(); g.translate(700, 370); g.rotate(0.6 + a); box(-6, -60, 12, 70, '#9aa0a6', 2, 4); box(-16, -74, 32, 18, '#9aa0a6', 2, 5); g.restore(); steffEyes(t, [2.1], () => [6, 6]); } },
], grade: golden });"""},

"cutout_truck": {"what": "cut-out: the finished zombie mobile, side view on a plain background (plough, slatted plates, roof lamps, ladder, spare tyres)", "js": r"""
motionShot({ cam: { z0: 1.0, z1: 1.03, F: [960, 540], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.1, draw: cutoutBg },
  { name: 'item', depth: 0.3, draw() { pickup(150, 900, 1300, { armour: 1 }); } },
], grade: () => cutoutPost() });"""},

"can_last": {"what": "close-up: an empty bean can on the break room table with a spoon in it", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [960, 560], P: [0, 0] }, layers: [
  { name: 'room', depth: 0.3, draw() { g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, W, 700); speckle(0, 0, W, 700, 800, ['#a39b8a', '#cfc8b8'], 0.8, 4, 0.35); box(1320, 120, 420, 320, '#9b2a26', 4, 8); box(1360, 160, 280, 240, '#2a2a2c', 3, 4); g.save(); g.globalAlpha = 0.5; g.fillStyle = '#2a2622'; g.fillRect(0, 0, W, 700); g.restore(); } },
  { name: 'table', depth: 0.6, draw() { poly([[-40, 640], [W + 40, 640], [W + 40, H + 40], [-40, H + 40]], '#8a6a48', 4); within(() => { g.beginPath(); g.rect(0, 640, W, 500); }, () => { for (let k = 0; k < 10; k++) line([[-40, 680 + k * 44], [W + 40, 690 + k * 44]], 2, 'rgba(0,0,0,.12)'); speckle(0, 640, W, H, 600, ['#6e5238', '#a8865e'], 0.6, 3, 0.4); });
      const cx = 960, top = 380, bot = 880, R = 210;
      softShadow(cx + 30, bot, R * 1.3, 30, 0.35);
      box(cx - R, top, R * 2, bot - top, '#b9bcc0', 4, 6); within(() => rrect(cx - R, top, R * 2, bot - top, 6), () => { shadeGrad(cx - R, 0, cx + R, 0, [[0, 'rgba(0,0,0,.3)'], [0.35, 'rgba(255,255,255,.35)'], [1, 'rgba(0,0,0,.35)']]); for (let k = 0; k < 6; k++) line([[cx - R, top + 60 + k * 70], [cx + R, top + 60 + k * 70]], 3, 'rgba(0,0,0,.12)'); });
      box(cx - R, top + 120, R * 2, 230, '#c8582c', 3, 2); within(() => rrect(cx - R, top + 120, R * 2, 230, 2), () => { ellipse(cx, top + 235, 110, 70, '#f1e2b0', 3); g.fillStyle = '#7a3a1a'; g.font = '900 54px Inter'; g.fillText('BEANS', cx - 82, top + 252); poly([[cx + 80, top + 120], [cx + R, top + 120], [cx + R, top + 300], [cx + 150, top + 220]], '#b9bcc0', 2); });
      ellipse(cx, top, R, 46, '#8a8d91', 4); ellipse(cx, top + 4, R - 18, 36, '#4a3020', 2); g.save(); g.globalAlpha = 0.6; ellipse(cx - 40, top + 10, 60, 14, '#7a4a2a', 0); g.restore();
      line([[cx + 40, top + 6], [cx + 210, top - 300]], 22, INK); line([[cx + 40, top + 6], [cx + 210, top - 300]], 14, '#c9ccd0'); } },
], grade: overcast });"""},

"truck_done": {"what": "Day 18: the finished zombie mobile parked in the yard, side view, the armoured office and the car wall behind it", "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.08, F: [1000, 700], P: [20, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.45, draw() { officeFront(-700, 820, 0.7, { armour: 1 }); } },
  { name: 'truck', depth: 0.65, draw() { pickup(300, 1010, 1250, { armour: 1 }); } },
  { name: 'dust', screen: true, live: t => dust(t, 0, 300, W, 1000, 30, '#fff2d0', 0.4) },
], grade: t => motionPost() });"""},

"crane_gate": {"what": "from inside the yard: the crane lifts the crushed school bus out of the gate opening with its magnet; the zombie mobile waits in front, engine running", "places": ["millroad"], "js": r"""
let TIP = [0, 0];
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [980, 600], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: gateFar },
  { name: 'fence', depth: 0.55, draw() { gateFence(false); carStack(-60, 652, 5, 160, false); carStack(1200, 652, 5, 160, false); } },
  { name: 'crane', depth: 0.58, draw() { TIP = crane(1335, 760, 0.62).tip; } },
  { name: 'bus', depth: 0.58, live: t => { const up = Math.min(1, t / (DUR * 0.7)), L = 360, by = 650 - 90 * up, mx = TIP[0];
      chain([TIP[0], TIP[1] + 6], [mx, by - 43 - 52]); magnet(mx, by - 43 - 52, 60); crushedBus(mx - L / 2, by, L); } },
  { name: 'truck', depth: 0.9, draw() { pickup(-260, 1060, 1050, { armour: 1 }); }, live: t => smoke(t, -250, 990, 8, '#6f6a64', 0.3, 140, -160), move: t => ({ dy: Math.sin(t * 22) * 1.5 }) },
], grade: t => motionPost() });"""},

"plough_splat": {"what": "the zombie mobile drives down the road toward a small flat-roofed supermarket; one infected is stuck flat across the plough like a bug on a windshield (cartoon, not gory)", "places": ["millroad"], "js": r"""
const TX = 120, TY = 930, TL = 1000;
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [1200, 720], P: [20, 0] }, layers: [
  { name: 'sky', depth: 0.08, draw() { skyLight(); } },
  { name: 'far', depth: 0.3, live: t => { g.save(); g.translate(-t * 30, 0); hills(); g.fillStyle = '#7f9a62'; g.fillRect(0, HORIZON + 30, W * 2, 400);
      for (let x = -20; x < W * 2; x += rr(18, 34)) pine(x, HORIZON + 60 + rr(-4, 4), rr(60, 110), pick(['#3d5a45', '#35503d', '#466650']));
      house(200, 770, 220, 140, '#c9b48a', '#6b4a3a', { chimney: 1 });
      // the supermarket: one storey, flat roof, blank sign board, glass front
      box(1500, 560, 760, 220, '#d8d2c2', 4, 2); box(1500, 540, 760, 30, '#8d9196', 3, 2); box(1640, 470, 420, 80, '#e9e4d8', 3, 4); box(1660, 488, 380, 44, '#c84a3a', 2, 3);
      for (let k = 0; k < 5; k++) box(1540 + k * 140, 620, 110, 160, '#5a6e78', 2.6, 2); box(1860, 640, 120, 140, '#2a3236', 2.6, 2);
      for (const px of [900, 1420]) pole(px, 790, 330); g.restore(); } },
  { name: 'road', depth: 0.7, draw() { g.fillStyle = '#8fa36a'; g.fillRect(0, 780, W, 60); box(-20, 830, W + 40, 200, '#6e6a62', 2.4, 0);
      within(() => rrect(-20, 830, W + 40, 200, 0), () => speckle(0, 830, W, 1030, 2500, ['#5a5750', '#85817a', '#4a4741'], 0.5, 2.2, 0.5)); g.fillStyle = '#8fa36a'; g.fillRect(0, 1030, W, 60); },
    live: t => { for (let x = -((t * 400) % 140); x < W; x += 140) box(x, 922, 80, 9, '#e2d9b4', 0, 2); } },
  { name: 'truck', depth: 0.75, draw() { pickup(TX, TY, TL, { armour: 1 });
      // the flattened infected across the blade, arms and legs spread
      g.save(); g.translate(TX + TL * 1.12, TY - 20); g.rotate(-0.38); infected(0, 0, 1.18, { ...CHASER_TIE, pose: 'stand', poseOver: { arms: [[[40, -20], [96, -70]], [[40, -20], [96, -76]]] }, face: 'shocked', noShadow: 1 }); g.restore(); },
    move: t => ({ dy: Math.sin(t * 9) * 2 }), live: t => smoke(t, TX + 10, TY - 70, 8, '#6f6a64', 0.25, 120, -160) },
  { name: 'front', depth: 1.3, draw() { for (let i = 0; i < 160; i++) { const x = rr(-60, W + 60), y = rr(1040, H + 20); line([[x, y], [x + rr(-6, 6), y - rr(14, 40)]], 3, pick(['#4f6b3a', '#6a7f45', '#3d5a35'])); } } },
], grade: () => gradeLight() });"""},
}
