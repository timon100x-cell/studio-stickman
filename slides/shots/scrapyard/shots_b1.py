"""Batch 1: Day 1 (L001-L025). Bodies for make_pages.py."""

SHOTS = {
"fence_runner": {"what": "a man sprints along Mill Road outside the fence, seen from the side through the mesh", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.08, P: [40, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: roadSideFar },
  { name: 'road', depth: 0.6, draw: roadSideRoad },
  { name: 'runner', depth: 0.65, live: t => walker(t, (x, y, s, o) => person(x, y, s, { ...RUNNER, ...o, face: 'scared' }), 380, 880, 0.9, 260, { rate: 6, p1: 'run', p2: 'lunge' }) },
  { name: 'mesh', depth: 1.3, draw: () => meshFront(0.34, 44, [240, 1500]) },
] });"""},

"chasers_arm": {"what": "three infected run down the road after him, arms reaching, the one-armed man in front", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [900, 800], P: [60, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: roadSideFar },
  { name: 'road', depth: 0.6, draw: roadSideRoad },
  { name: 'chasers', depth: 0.8, live: t => { [[CHASER_TIE, 220, 860, 1.35], [CHASER_NURSE, 520, 900, 1.45], [CHASER_BIG, 860, 960, 1.65]].forEach(([o, x0, y, s], i) =>
      walker(t, (x, yy, ss, oo) => infected(x, yy, ss, { ...o, ...oo }), x0, y, s, 150, { rate: 5.5, p1: 'lunge', p2: 'run', k: i })); } },
] });"""},

"yard_sign_sunny": {"what": "ten minutes earlier: sunny and peaceful, the gate wide open, the crane working with a car on its magnet (warm flashback)", "places": ["millroad"], "js": r"""
let TIP = [0, 0];
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 600], P: [20, 0] }, layers: [
  { name: 'sky', depth: 0.08, draw() { skyLight(); hills(); } },
  { name: 'yard', depth: 0.45, draw() { g.fillStyle = '#ad936c'; g.fillRect(0, HORIZON + 40, W, H); speckle(0, HORIZON + 40, W, H, 3000, ['#7a6448', '#c8b08a'], 0.6, 3, 0.5);
      scrapPile(380, HORIZON + 110, 700, 180, 900); scrapPile(1600, HORIZON + 100, 700, 200, 900); office(100, HORIZON + 60, 380, 110); } },
  { name: 'crane', depth: 0.5, draw() { TIP = crane(1080, 700, 0.62).tip; } },
  { name: 'load', depth: 0.5, draw() { const [mx, my] = TIP; chain([mx, my + 8], [mx, my + 40]); sedan(mx - 110, my + 170, 220, '#a5302a', { rust: 90, hanging: 1 }); magnet(mx, my + 42, 54); },
    move: t => ({ px: TIP[0], py: TIP[1], rot: swing(t, 0.03, 1.2) }) },
  { name: 'fence', depth: 0.8, draw() {
      fence(-30, 690, 790, 330); fence(1300, W + 30, 790, 330);
      box(680, 450, 22, 342, '#8d9196', 3, 2); box(1290, 450, 22, 342, '#8d9196', 3, 2);
      // the sliding gate, wide open (slid to the left behind the fence)
      fence(100, 670, 780, 300); box(100, 476, 570, 304, 'rgba(0,0,0,0)', 5, 2);
      box(820, 380, 360, 66, '#e6dfcc', 3, 3); g.fillStyle = '#8a2a22'; g.font = '900 34px Inter'; g.fillText('HOLLIS SCRAP', 852, 424); line([[860, 446], [860, 470]], 5); line([[1140, 446], [1140, 470]], 5);
      g.fillStyle = '#6e6a62'; g.fillRect(0, 790, W, H); speckle(0, 790, W, H, 2000, ['#5a5750', '#85817a'], 0.5, 2.2, 0.5);
      for (let x = 0; x < W; x += 180) box(x, 960, 100, 12, '#e2d9b4', 0, 2); } },
], grade: () => warmFlashback() });"""},

"cab_lunch": {"what": "the cab: Steff's red lunch box on the side console next to the photo of Jenna and Max taped to the window frame; the yard below", "js": r"""
motionShot({ cam: { z0: 1.5, z1: 1.56, F: [470, 640], P: [10, 0] }, layers: [
  ...cabLayers({ noLunch: true }),
  { name: 'ledge', depth: 1.0, draw() { box(330, 720, 340, 40, '#2b2c2e', 3, 6); lunchBox(380, 610, 0.95, true); } },
  { name: 'dust', screen: true, live: t => dust(t, 300, 300, 900, 900, 24, '#fff6e0', 0.5) },
] });"""},

"street_trip": {"what": "the runner trips and falls hard on the asphalt, the three infected right behind him (side view, low)", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.06, z1: 1.12, F: [1100, 860], P: [30, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: roadSideFar },
  { name: 'road', depth: 0.6, draw: roadSideRoad },
  { name: 'runner', depth: 0.7, live: t => { const u = Math.min(1, t / 0.8), x = 1150 + 120 * u;
      g.save(); g.translate(x, 905); g.rotate(u * 1.25); person(0, 0, 1.3, { ...RUNNER, pose: 'lunge', face: 'shocked', noShadow: 1 }); g.restore(); } },
  { name: 'chasers', depth: 0.72, live: t => { [[CHASER_BIG, 700, 1.4], [CHASER_NURSE, 470, 1.3], [CHASER_TIE, 260, 1.25]].forEach(([o, x0, s], i) =>
      walker(t, (x, y, ss, oo) => infected(x, y, ss, { ...o, ...oo }), x0, 905, s, 120, { rate: 5.5, p1: 'lunge', p2: 'run', k: i })); } },
] });"""},

"street_bite": {"what": "the three infected pile onto the fallen runner in the middle of Mill Road, only his white sneakers stick out (through the fence)", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [1000, 860], P: [16, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: roadSideFar },
  { name: 'road', depth: 0.6, draw: roadSideRoad },
  { name: 'shoes', depth: 0.65, draw() { for (const [x, r] of [[1110, 0.2], [1150, -0.1]]) { g.save(); g.translate(x, 878); g.rotate(r); box(-22, -12, 44, 22, '#f4f4f0', 2.4, 8); box(-22, 4, 44, 6, '#bbb', 1.6, 2); g.restore(); } } },
  { name: 'pile', depth: 0.66, live: t => { const b = k => Math.sin(t * 7 + k) * 4;
      g.save(); g.translate(990, 880 + b(0)); g.rotate(0.5); infected(0, 0, 1.25, { ...CHASER_TIE, pose: 'crouch', noShadow: 1 }); g.restore();
      g.save(); g.translate(1100, 885 + b(2)); g.rotate(-0.25); infected(0, 0, 1.3, { ...CHASER_NURSE, pose: 'crouch', flip: 1, noShadow: 1 }); g.restore();
      infected(930, 900 + b(4), 1.4, { ...CHASER_BIG, pose: 'crouch' }); } },
  { name: 'mesh', depth: 1.3, draw: () => meshFront(0.34, 44, [420, 1640]) },
] });"""},

"steff_reaction": {"what": "seen from outside the crane through the cab glass: Steff in the seat, both hands on the joysticks, looks up in surprise", "js": r"""
const GW = [[420, 150], [1500, 130], [1520, 980], [400, 990]]; // the cab's side glass, close
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 520], P: [-20, 6] }, layers: [
  { name: 'inside', depth: 0.7, draw() { g.fillStyle = '#2c2d30'; g.fillRect(0, 0, W, H);
      box(600, 300, 150, 520, '#1f2023', 3, 30); box(610, 230, 130, 90, '#1f2023', 3, 20); // seat back + headrest
      box(1250, 520, 230, 140, '#3a4a52', 3, 8); // the far window shows a bit of sky
      g.save(); g.globalAlpha = 0.5; box(1262, 532, 206, 116, '#9cc0d8', 0, 6); g.restore(); } },
  { name: 'steff', depth: 0.72, draw() {
      steff(880, 1080, 2.2, { pose: 'sit', poseOver: { seat: 0, arms: [[[24, 50], [70, 70]], [[30, 44], [84, 62]]] }, face: 'shocked', look: [4, -6] });
      cabConsole(820, 900, 300); cabStick([1060, 900]); cabStick([980, 930]); },
    live: t => steffEyes(t, [2.4], t => [4, -6]) },
  { name: 'body', depth: 0.8, draw() { // yellow cab body around the glass, guard bars, rivets
      g.save(); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(...GW[0]); for (const p of GW.slice(1)) g.lineTo(...p); g.closePath(); g.fillStyle = '#e2b030'; g.fill('evenodd'); g.restore();
      within(() => { g.beginPath(); g.rect(0, 0, W, H); g.moveTo(...GW[0]); for (const p of GW.slice(1)) g.lineTo(...p); g.closePath(); g.clip('evenodd'); g.beginPath(); g.rect(0, 0, W, H); },
        () => { shadeGrad(0, 0, 0, H, [[0, 'rgba(255,240,200,.25)'], [1, 'rgba(90,50,0,.35)']]); rustPatches(0, 0, W, H, 160); speckle(0, 0, W, H, 1200, ['#8a6a20', '#5a4a30'], 0.6, 3, 0.4); });
      poly(GW, null, 6);
      for (let k = 1; k < 6; k++) { const a = lerpP(GW[0], GW[1], k / 6), b = lerpP(GW[3], GW[2], k / 6); line([a, b], 14, INK); line([a, b], 7, '#4a4c50'); }
      for (const [x, y] of [[380, 120], [1540, 110], [380, 1010], [1550, 1000]]) circle(x, y, 9, '#c9a24a', 2);
      box(1600, 400, 70, 200, '#3a3b3e', 3, 10); /* door handle */ } },
  { name: 'glass', depth: 0.8, draw() { g.save(); g.globalAlpha = 0.2; poly(GW, '#d8eaf2', 0); poly([[700, 140], [860, 136], [640, 990], [480, 990]], '#ffffff', 0); g.restore(); },
    move: t => ({ dx: t * 8 }) },
] });"""},

"handset": {"what": "close-up: the yellow and black handset clipped on Steff's belt, his hand reaching for it (inside the cab)", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [960, 540], P: [0, 8] }, layers: [
  { name: 'cab', depth: 0.4, draw() { g.fillStyle = '#2c2d30'; g.fillRect(0, 0, W, H); box(-40, 140, 520, 900, '#1f2023', 3, 40); box(1500, 600, 500, 120, '#1f2023', 3, 10);
      g.save(); g.globalAlpha = 0.35; box(1250, 60, 700, 420, '#9cc0d8', 3, 6); g.restore(); } },
  { name: 'steff', depth: 0.8, draw() {
      // flannel shirt, belt and jeans, very close
      box(420, -40, 1000, 640, '#232327', 4, 30); within(() => rrect(420, -40, 1000, 640, 30), () => { for (let x = 430; x < 1420; x += 54) line([[x, -40], [x, 600]], 7, 'rgba(125,125,130,.55)'); for (let y = 0; y < 600; y += 54) line([[420, y], [1420, y]], 7, 'rgba(125,125,130,.55)'); });
      box(400, 560, 1040, 70, '#5a3a22', 4, 6); box(860, 556, 120, 78, '#c9b46a', 3, 6); box(884, 576, 72, 38, '#5a3a22', 2, 4);
      box(420, 628, 1000, 500, '#3e5d8a', 4, 10); within(() => rrect(420, 628, 1000, 500, 10), () => { line([[920, 628], [920, 1100]], 3, 'rgba(0,0,0,.35)'); speckle(420, 628, 1420, 1100, 600, ['#2f4a70', '#5a7aa8'], 0.6, 3, 0.5); });
      handset(1180, 600, 1.5); } },
  { name: 'hand', depth: 0.85, draw() { line([[700, 120], [900, 300], [1060, 470]], 54, INK); line([[700, 120], [900, 300], [1060, 470]], 42, '#232327'); circle(1080, 492, 46, '#fbfbf8', 4); },
    move: t => { const u = Math.min(1, t / (DUR * 0.8)); return { dx: 40 * u, dy: 40 * u }; } },
] });"""},

"pa_speaker": {"what": "a grey loudspeaker horn on a tall pole above the yard, sound rings in the air (Steff's voice booms out)", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 400], P: [0, -10] }, layers: [
  { name: 'sky', depth: 0.1, draw() { skyLight(); } },
  { name: 'pole', depth: 0.7, draw() { box(930, 380, 40, 760, '#8d9196', 3, 2); within(() => rrect(930, 380, 40, 760, 2), () => shadeGrad(930, 0, 970, 0, [[0, 'rgba(255,255,255,.3)'], [1, 'rgba(0,0,0,.3)']]));
      box(880, 360, 140, 30, '#6d7175', 3, 3);
      for (const [dx, d] of [[-1, -1], [1, 1]]) { g.save(); g.translate(950 + dx * 40, 330); g.scale(d, 1); poly([[0, -30], [220, -110], [220, 110], [0, 30]], '#9a9ea2', 3.4); ellipse(220, 0, 26, 110, '#5d6164', 3.4); line([[0, 0], [-30, 40]], 8); g.restore(); }
      line([[950, 380], [990, 1100]], 3, '#333'); } },
  { name: 'rings', depth: 0.7, live: t => { for (const d of [-1, 1]) for (let k = 0; k < 4; k++) { const p = (t * 0.9 + k / 4) % 1; g.save(); g.globalAlpha = 0.6 * (1 - p); g.beginPath(); g.ellipse(950 + d * (300 + p * 400), 330, 30 + p * 60, 120 + p * 200, 0, d > 0 ? -1.2 : Math.PI - 1.2, d > 0 ? 1.2 : Math.PI + 1.2); g.lineWidth = 6; g.strokeStyle = '#f4f0e6'; g.stroke(); g.restore(); } } },
] });"""},

"heads_turn": {"what": "on Mill Road about ten infected stop and all turn their heads toward the yard at the same moment (through the fence)", "places": ["millroad"], "js": r"""
const CROWD = Array.from({ length: 10 }, (_, i) => [140 + i * 172 + (i % 3) * 20, 820 + (i % 2) * 70 + (i % 3) * 14, INF[i]]);
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 700], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: roadSideFar },
  { name: 'road', depth: 0.6, draw: roadSideRoad },
  { name: 'crowd', depth: 0.65, live: t => { const turned = t > 0.9; CROWD.slice().sort((a, b) => a[1] - b[1]).forEach(([x, y, o], i) =>
      infected(x + Math.sin(t * 1.5 + i) * 3, y, 0.62 + (y - 820) / 400, { ...o, flip: turned ? 0 : (i % 2), pose: turned ? 'stand' : 'walk', headOff: turned ? [0, -4] : [6, 0] })); } },
  { name: 'mesh', depth: 1.3, draw: () => meshFront(0.34, 44, [300, 1580]) },
] });"""},

"door_lock": {"what": "inside the cab, Steff leans over and pushes down the lock of the cab door", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [700, 600], P: [-20, 4] }, layers: [
  ...cabLayers(),
  { name: 'door', depth: 1.0, draw() { box(-20, 120, 300, 900, '#3a3b3e', 4, 10); box(30, 180, 200, 300, '#5d7d90', 3, 6); g.save(); g.globalAlpha = 0.4; box(40, 190, 180, 280, '#cfe2ea', 0, 6); g.restore();
      box(200, 560, 60, 40, '#1f2022', 3, 6); line([[60, 640], [220, 640]], 12, INK); line([[60, 640], [220, 640]], 6, '#777'); } },
  { name: 'steff', depth: 1.0, draw() { steff(600, 1060, 2.4, { flip: 1, pose: 'sit', poseOver: { seat: 0, lean: 0.25, arms: [[[30, 40], [64, 60]], [[60, -10], [140, 20]]] }, face: 'scared', look: [-4, 0] }); },
    live: t => steffEyes(t, [2.8], t => [-4, 0]) },
  { name: 'lock', depth: 1.0, live: t => { const d = Math.min(1, Math.max(0, (t - 1) / 0.4)); box(222, 520 + 30 * d, 18, 50, '#c9b46a', 2.4, 4); } },
] });"""},

"gate_open": {"what": "one infected walks in through the open sliding gate into the empty yard", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [980, 640], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: gateFar },
  { name: 'fence', depth: 0.6, draw: () => gateFence(false) },
  { name: 'walker', depth: 0.62, live: t => { const u = t / DUR, y = 650 + 140 * u; infected(980 - 40 * u, y, 0.45 + 0.35 * u, { ...CHASER_TIE, pose: stepPose(t, 2.2, 'shamble', 'walk') }); } },
  { name: 'near', depth: 1.2, seed: 7, draw() { looseScrap(60, 980, 1090); sedan(-120, 1110, 500, '#8d6a4a', { rust: 160, broken: 1 }); sedan(1560, 1120, 480, '#b8b3a6', { rust: 140, flip: 1 }); } },
] });"""},

"walker_turn": {"what": "the infected stands still on the gravel and lifts its head toward the crane, toward Steff", "js": r"""
motionShot({ cam: { z0: 1.06, z1: 1.14, F: [960, 520], P: [0, -8] }, layers: [
  { name: 'far', depth: 0.3, draw: () => yardFar({ office: false }) },
  { name: 'mid', depth: 0.6, draw: yardMid },
  { name: 'walker', depth: 0.8, live: t => { const u = Math.min(1, Math.max(0, (t - 0.8) / 1.2)); infected(960, 990, 1.6, { ...CHASER_TIE, pose: 'stand', headOff: [4 * (1 - u), -14 * u] }); } },
  { name: 'dust', screen: true, live: t => dust(t, 0, 200, W, 1000, 30) },
] });"""},

"boom_swing": {"what": "the crane arm swings hard to the side, the magnet flying out on its chains, dust kicking up", "js": r"""
let TIP = [0, 0];
motionShot({ cam: { z0: 1.06, z1: 1.1, P: [60, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: yardFar },
  { name: 'mid', depth: 0.7, draw: yardMid },
  { name: 'crane', depth: 0.85, draw() { TIP = crane(1060, 905, 1.18).tip; }, live: t => smoke(t, 1060 + 160 * 1.18, 905 - 250 * 1.18) },
  { name: 'load', depth: 0.85, draw() { const [mx, my] = TIP; chain([mx, my + 12], [mx, my + 66]); chain([mx - 70, my + 128], [mx - 128, my + 168]); chain([mx + 70, my + 128], [mx + 122, my + 168]); magnet(mx, my + 70, 96); },
    move: t => ({ px: TIP[0], py: TIP[1] + 12, rot: 0.55 * Math.sin(Math.min(1, t / 1.2) * Math.PI / 2) - 0.1 * Math.sin(t * 2.4) * Math.min(1, t / 1.2) }) },
  { name: 'dust', depth: 0.9, live: t => { dustBurst(t, 800, 940, 0.2, 1.2); dust(t, 0, 200, W, 1000, 40); } },
] });"""},

"magnet_drop": {"what": "the big magnet slams flat onto the gravel like a hammer, dust bursting up (low, close to the ground)", "js": r"""
const MX = 960, GY = 900;
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 800], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw() { yardFar({ office: false }); } },
  { name: 'mid', depth: 0.6, draw() { ground(); sedan(200, 850, 420, '#7a3a2c', { rust: 140, broken: 1 }); sedan(1380, 860, 420, '#5e6a72', { rust: 120, flip: 1, dent: 1 }); } },
  { name: 'magnet', depth: 0.75, live: t => { const p = Math.min(1, t / 0.45), y = GY - 200 - 700 * (1 - p * p);
      chain([MX, -40], [MX, y - 20]); magnet(MX, y - 20, 230); if (t > 0.45 && t < 0.6) { g.save(); g.globalAlpha = 0.5; for (const d of [-1, 1]) line([[MX + d * 260, GY - 20], [MX + d * 340, GY - 60]], 8); g.restore(); } } },
  { name: 'dust', depth: 0.8, live: t => dustBurst(t, MX, GY, 0.45, 1.8) },
  { name: 'front', depth: 1.25, seed: 3, draw() { looseScrap(70, 960, 1090); } },
] });"""},

"splashed_zombie": {"what": "the magnet hangs a little above the gravel again; under it a flattened infected pressed into a round dent, cartoon flat", "js": r"""
const MX = 960;
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 760], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw() { yardFar({ office: false }); } },
  { name: 'mid', depth: 0.6, draw() { ground(); sedan(150, 820, 380, '#7a3a2c', { rust: 140, broken: 1 }); sedan(1420, 830, 380, '#5e6a72', { rust: 120, flip: 1 }); } },
  { name: 'dent', depth: 0.7, draw() { ellipse(MX, 930, 330, 70, '#8a7254', 3); ellipse(MX, 936, 300, 56, '#7a6244', 0);
      g.save(); g.translate(MX + 230, 930); g.scale(1, 0.34); g.rotate(-Math.PI / 2); infected(-60, 0, 1.6, { ...CHASER_TIE, pose: 'stand', poseOver: { arms: [[[-40, 30], [-90, 50]], [[40, 30], [90, 50]]], legs: [[[-30, -60], [-60, -4]], [[30, -60], [60, -4]]] }, noShadow: 1 }); g.restore(); } },
  { name: 'stars', depth: 0.7, live: t => { for (let k = 0; k < 4; k++) { const a = t * 2 + k * Math.PI / 2, x = MX + Math.cos(a) * 160, y = 880 + Math.sin(a) * 26;
      g.save(); g.translate(x, y); g.rotate(t * 3); poly([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const r = i % 2 ? 7 : 18, b = i * Math.PI / 5; return [Math.cos(b) * r, Math.sin(b) * r]; }), '#f2d45a', 2); g.restore(); } } },
  { name: 'magnet', depth: 0.75, draw() { chain([MX, -40], [MX, 520]); magnet(MX, 520, 230); }, move: t => ({ px: MX, py: -40, rot: swing(t, 0.02, 1.2), dy: -t * 12 }) },
] });"""},

"yard_wide": {"what": "three more infected walk in through the open gate, above them the crane arm rises with its magnet (very wide)", "places": ["millroad"], "js": r"""
let TIP = [0, 0];
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [960, 600], P: [30, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: gateFar },
  { name: 'fence', depth: 0.55, draw: () => gateFence(false) },
  { name: 'three', depth: 0.57, live: t => { [[930, 0], [1010, 0.5], [1080, 1]].forEach(([x0, k], i) => { const u = Math.min(1, t / DUR + 0.1 * i); infected(x0 - 20 * u, 660 + 60 * u, 0.36 + 0.12 * u, { ...INF[i + 3], pose: stepPose(t, 2, 'shamble', 'walk', k) }); }); } },
  { name: 'crane', depth: 0.75, draw() { TIP = crane(480, 1010, 0.95).tip; } },
  { name: 'load', depth: 0.75, draw() { const [mx, my] = TIP; chain([mx, my + 12], [mx, my + 60]); magnet(mx, my + 64, 80); }, move: t => ({ px: TIP[0], py: TIP[1], rot: swing(t, 0.04, 1.4), dy: -t * 14 }) },
  { name: 'near', depth: 1.2, seed: 5, draw() { looseScrap(50, 1000, 1090); } },
] });"""},

"gate_close": {"what": "the sliding gate shut, the crane parked right against it, a rusty car dropped in front of it; empty road outside", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [980, 640], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: gateFar },
  { name: 'fence', depth: 0.55, draw: () => gateFence(true) },
  { name: 'crane', depth: 0.6, draw() { crane(1300, 720, 0.55); } },
  { name: 'car', depth: 0.62, draw() { sedan(760, 770, 330, '#7a3a2c', { rust: 150, broken: 1, dent: 1, rot: 0.04 }); } },
  { name: 'dust', depth: 0.65, live: t => { g.save(); g.globalAlpha = 0.3 * Math.max(0, 1 - t / 3); for (let k = 0; k < 6; k++) circle(780 + k * 60, 770 - t * 20, 40 + t * 16, '#b9a684', 0); g.restore(); } },
  { name: 'near', depth: 1.2, seed: 9, draw() { looseScrap(60, 980, 1090); tyreHeap(260, 1050, 4); } },
] });"""},

"office_key": {"what": "close-up: Steff's hand turns a small brass key in the lock of the plain grey office door", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [1000, 540], P: [0, 0] }, layers: [
  { name: 'door', depth: 0.6, draw() { g.fillStyle = '#71767a'; g.fillRect(0, 0, W, H); within(() => { g.beginPath(); g.rect(0, 0, W, H); }, () => { shadeGrad(0, 0, W, 0, [[0, 'rgba(255,255,255,.12)'], [1, 'rgba(0,0,0,.3)']]); speckle(0, 0, W, H, 900, ['#5a5e60', '#8a5a30', '#9aa0a4'], 0.6, 4, 0.4); rustPatches(0, 0, W, H, 40); });
      box(-20, -20, 300, H + 40, '#aaa79e', 4, 0); line([[280, 0], [280, H]], 6); // the wall + door edge
      box(900, 380, 200, 330, '#b9b4a6', 4, 10); circle(1000, 470, 46, '#c9b46a', 4); box(988, 460, 24, 70, '#2a2a2a', 0, 2); } },
  { name: 'hand', depth: 0.8, live: t => { const a = Math.min(1, Math.max(0, (t - 0.6) / 0.8)) * 1.2;
      line([[1760, 1200], [1450, 860], [1060, 590]], 110, INK); line([[1760, 1200], [1450, 860], [1060, 590]], 94, '#232327');
      g.save(); for (let k = -2; k < 3; k++) line([[1760 + k * 30, 1200], [1450 + k * 26, 860], [1060 + k * 22, 590]], 6, 'rgba(125,125,130,.55)'); g.restore();
      g.save(); g.translate(1000, 500); g.rotate(a); box(-12, -10, 24, 70, '#c9a43a', 3, 6); g.translate(110, -10); circle(0, 0, 62, '#fbfbf8', 4.5); g.restore();
      g.save(); g.translate(1000, 500); g.rotate(a); circle(40, -14, 30, '#c9a43a', 3); circle(40, -14, 10, '#b9b4a6', 2); g.restore(); } },
] });"""},

"handset_floor": {"what": "Dwayne's yellow handset on the grey concrete office floor by the desk, his white hard hat beside it, nobody around", "places": ["office_room"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [960, 700], P: [20, 0] }, layers: [
  { name: 'floor', depth: 0.5, draw() { g.fillStyle = '#8e8a82'; g.fillRect(0, 0, W, H); within(() => { g.beginPath(); g.rect(0, 0, W, H); }, () => { shadeGrad(0, 0, 0, H, [[0, '#6e6a62'], [1, '#9a968e']]); speckle(0, 0, W, H, 3000, ['#6b675f', '#a9a59c', '#5a564f'], 0.6, 4, 0.5); });
      line([[0, 300], [W, 280]], 3, 'rgba(0,0,0,.25)'); line([[0, 760], [W, 740]], 3, 'rgba(0,0,0,.25)');
      box(1450, -40, 70, 640, '#6b4a30', 4, 4); box(1300, -40, 520, 120, '#7a5638', 4, 4); /* desk leg + drawer */ } },
  { name: 'props', depth: 0.6, draw() { g.save(); g.translate(820, 640); g.rotate(-1.35); handset(0, 0, 1.6); g.restore();
      g.save(); g.translate(1200, 640); ellipse(0, 40, 200, 40, 'rgba(0,0,0,.25)', 0); g.beginPath(); g.ellipse(0, 0, 170, 130, 0, Math.PI, 0); g.closePath(); g.fillStyle = '#f2efe6'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
      ellipse(0, 6, 210, 34, '#e6e2d8', 4); line([[0, -130], [0, 0]], 4, 'rgba(0,0,0,.25)'); g.restore(); } },
  { name: 'light', screen: true, live: t => dust(t, 300, 100, 1700, 900, 26, '#fff8e8', 0.4) },
], grade: overcast });"""},

"blood_drops": {"what": "three small dark red drops on the grey floor in front of the closed grey metal storage room door", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.12, F: [960, 760], P: [0, 6] }, layers: [
  { name: 'door', depth: 0.5, draw() { g.fillStyle = '#aaa79e'; g.fillRect(0, 0, W, 640); box(560, -40, 800, 680, '#6d7275', 4, 2); within(() => rrect(560, -40, 800, 680, 2), () => { shadeGrad(560, 0, 1360, 0, [[0, 'rgba(255,255,255,.12)'], [1, 'rgba(0,0,0,.3)']]); speckle(560, 0, 1360, 640, 400, ['#5a5e60', '#8a5a30'], 0.6, 3, 0.4); });
      box(1220, 280, 90, 30, '#c9c3b5', 3, 6); box(520, 620, 880, 30, '#5a5754', 3, 2);
      g.save(); g.globalAlpha = 0.6; box(560, 630, 800, 14, '#151310', 0, 0); g.restore(); // dark gap under the door
      g.fillStyle = '#8e8a82'; g.fillRect(0, 650, W, H); within(() => { g.beginPath(); g.rect(0, 650, W, H); }, () => { shadeGrad(0, 650, 0, H, [[0, '#7a766e'], [1, '#9a968e']]); speckle(0, 650, W, H, 2500, ['#6b675f', '#a9a59c'], 0.6, 4, 0.5); }); } },
  { name: 'drops', depth: 0.6, draw() { for (const [x, y, r] of [[860, 760, 20], [990, 820, 15], [1080, 760, 11]]) { ellipse(x, y, r * 1.5, r * 0.75, '#5e0f0c', 2.4); g.save(); g.globalAlpha = 0.5; ellipse(x - r * 0.4, y - r * 0.2, r * 0.4, r * 0.2, '#c04030', 0); g.restore(); } } },
], grade: overcast });"""},

"fence_dawn": {"what": "Day 2, early morning: twelve infected push on the fence from the road side, the mesh bending inward; no car wall yet", "places": ["millroad"], "js": r"""
const PUSH = Array.from({ length: 12 }, (_, i) => [90 + i * 152, i % 3, INF[i % INF.length]]);
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 620], P: [20, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: roadSideFar },
  { name: 'road', depth: 0.55, draw: roadSideRoad },
  { name: 'crowd', depth: 0.75, live: t => { PUSH.forEach(([x, k, o], i) => { const lean = 0.2 + 0.08 * Math.sin(t * 2.4 + i); infected(x, 980 + k * 6, 1.05, { ...o, flip: 0, pose: 'stand', poseOver: { lean, arms: [[[30, 0], [70, -40]], [[34, 6], [76, -30]]] } }); }); } },
  { name: 'fence', depth: 0.8, live: t => { // the mesh bulges toward us where they push
      const b = 26 + 10 * Math.sin(t * 2.4);
      g.save(); g.globalAlpha = 0.55; g.strokeStyle = '#3e4043'; g.lineWidth = 2;
      for (let x = -200; x < W + 200; x += 26) { g.beginPath(); for (let y = 200; y <= 1010; y += 30) { const yy = y + b * Math.sin((y - 200) / 810 * Math.PI) * 0.3, xx = x + (y - 200) * 0.5; y === 200 ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke(); g.beginPath(); for (let y = 200; y <= 1010; y += 30) { const yy = y + b * Math.sin((y - 200) / 810 * Math.PI) * 0.3, xx = x - (y - 200) * 0.5 + 400; y === 200 ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke(); }
      g.restore();
      for (const px of [60, 700, 1340]) { box(px - 14, 180, 28, 840, '#8d9196', 3, 2); } line([[0, 200], [W, 200]], 6, '#55585c'); line([[0, 1010 + b * 0.2], [W, 1010 + b * 0.2]], 5, '#55585c'); } },
  { name: 'gravel', depth: 0.9, draw() { g.fillStyle = '#a28a66'; g.fillRect(0, 1010, W, 120); speckle(0, 1010, W, H, 600, ['#7a6448', '#c8b08a'], 0.6, 3, 0.5); } },
], grade: coldDawn });"""},
}
