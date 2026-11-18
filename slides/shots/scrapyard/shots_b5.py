"""Batch 5: Days 25-30 (L106-L130): the spike-board accident, the siege, the roof, Reyes and the last lift."""

SHOTS = {
"trap_reset": {"what": "Day 25: Steff kneels on the gravel just outside the gate resetting a spike board; high above him a car hangs from the crane magnet", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [900, 640], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: outsideGateBg },
  { name: 'load', depth: 0.45, draw() { chain([1300, -60], [1300, 120]); magnet(1300, 120, 80); sedan(1300 - 260, 330, 520, '#7a3a2c', { rust: 120, hanging: 1 }); }, move: t => ({ px: 1300, py: 0, rot: swing(t, 0.02, 1.1) }) },
  { name: 'board', depth: 0.6, draw() { spikeBoard(700, 1010, 0.9); } },
  { name: 'steff', depth: 0.7, draw() { steff(1010, 1030, 1.5, { flip: 1, pose: 'kneel', poseOver: { arms: [[[24, 34], [60, 50]], [[30, 30], [80, 60]]] }, face: 'determined', look: [-6, 6] }); }, live: t => steffEyes(t, [1.9], () => [-6, 6]) },
], grade: overcast });"""},

"spike_boot": {"what": "close-up, low: Steff's brown work boot on the board of rebar spikes; one spike has gone straight through the sole and sticks out of the top by the toes", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.11, F: [960, 620], P: [0, 0] }, layers: [
  { name: 'ground', depth: 0.3, draw() { g.fillStyle = '#a28a66'; g.fillRect(0, 0, W, H); speckle(0, 0, W, H, 5000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 4, 0.5); } },
  { name: 'board', depth: 0.5, draw() { poly([[0, 1080], [1920, 1080], [1920, 760], [0, 820]], '#a3825a', 4); within(() => { g.beginPath(); g.moveTo(0, 1080); g.lineTo(1920, 1080); g.lineTo(1920, 760); g.lineTo(0, 820); g.closePath(); }, () => { for (let k = 0; k < 12; k++) line([[0, 840 + k * 22], [1920, 780 + k * 26]], 2, 'rgba(60,40,20,.35)'); });
      for (const x of [140, 380, 1540, 1780]) { line([[x, 900], [x + 10, 600]], 22, INK); line([[x, 900], [x + 10, 600]], 14, '#7a4a2a'); } } },
  { name: 'boot', depth: 0.7, live: t => { const q = Math.sin(t * 14) * 2 * Math.max(0, 1 - t / 2);
      g.save(); g.translate(q, 0);
      box(700, -40, 300, 700, '#3e5d8a', 5, 20); for (let k = 0; k < 8; k++) line([[710, k * 80], [990, k * 80 + 10]], 2, 'rgba(0,0,0,.15)'); // jeans
      poly([[640, 640], [1020, 640], [1040, 820], [1500, 840], [1560, 900], [1540, 960], [640, 960]], '#6b4426', 5); // boot
      within(() => { g.beginPath(); g.moveTo(640, 640); g.lineTo(1020, 640); g.lineTo(1040, 820); g.lineTo(1500, 840); g.lineTo(1560, 900); g.lineTo(1540, 960); g.lineTo(640, 960); g.closePath(); }, () => { shadeGrad(0, 640, 0, 960, [[0, 'rgba(255,240,210,.18)'], [1, 'rgba(0,0,0,.3)']]); speckle(640, 640, 1560, 960, 300, ['#4a2e1a', '#8a6040'], 0.6, 3, 0.5); });
      box(630, 950, 940, 40, '#3a2516', 4, 10); for (let k = 0; k < 4; k++) line([[760 + k * 50, 700], [780 + k * 50, 820]], 4, '#3a2516');
      line([[1305, 838], [1310, 690]], 26, INK); line([[1305, 838], [1310, 690]], 16, '#7a4a2a'); poly([[1290, 700], [1310, 650], [1330, 700]], '#7a4a2a', 4); g.save(); g.globalAlpha = 0.5; ellipse(1306, 842, 22, 8, '#2a1a10', 0); g.restore(); // the spike through the toes
      g.restore(); } },
], grade: overcast });"""},

"engine_cough": {"what": "low angle: black smoke coughs from the crane's exhaust; the car hanging from the magnet tilts", "js": r"""
let TIP = [0, 0];
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 500], P: [0, 8] }, layers: [
  { name: 'far', depth: 0.3, draw() { skyLight(); hills(); fence(-20, W + 20, 760, 300); g.fillStyle = '#a28a66'; g.fillRect(0, 760, W, H); } },
  { name: 'crane', depth: 0.7, draw() { TIP = crane(1150, 1120, 1.5, { empty: 1 }).tip; }, live: t => { const c = t > 0.8 && t < 3.4; smoke(t, 1150 + 160 * 1.5, 1120 - 250 * 1.5, c ? 14 : 5, c ? '#1c1c1c' : '#6f6a64', c ? 0.7 : 0.3, c ? 320 : 160, -120); } },
  { name: 'load', depth: 0.7, draw() { const [mx, my] = TIP; chain([mx, my + 12], [mx, my + 60]); magnet(mx, my + 64, 80); sedan(mx - 250, my + 300, 500, '#7a3a2c', { rust: 120, hanging: 1 }); },
    move: t => ({ px: TIP[0], py: TIP[1], rot: t < 1.2 ? 0.01 * Math.sin(t * 3) : -0.14 * Math.min(1, (t - 1.2) * 2) + 0.02 * Math.sin(t * 9), dy: t > 1.2 ? Math.min(30, (t - 1.2) * 40) : 0 }) },
], grade: overcast });"""},

"car_falls": {"what": "from the top of the car wall: the falling car hits the pen wall, the near stack tips over, and infected stumble through the gap toward the yard", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [700, 700], P: [0, -10] }, layers: [
  { name: 'far', depth: 0.25, draw: penFar },
  { name: 'pen', depth: 0.55, draw() { g.fillStyle = '#a28a66'; g.fillRect(0, PEN.ROAD + 20, W, H); speckle(0, PEN.ROAD + 20, W, H, 4000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5);
      poly([PEN.L[1], PEN.R[1], PEN.R[0], PEN.L[0]], '#8f7a5a', 0); penWall(PEN.R, 6); carEnd(PEN.ALARM[0], PEN.ALARM[1], 300, '#6b5a3a');
      const [a, b] = PEN.L; for (let k = 5; k >= 2; k--) { const p = lerpP(a, b, k / 5), s = penS(p[1]), w = 330 * s; carEnd(p[0], p[1], w, pick(CAR_COLS)); carEnd(p[0], p[1] - w * 0.6 + 4, w * 0.97, pick(CAR_COLS)); } } },
  { name: 'tip', depth: 0.58, live: t => { const p = Math.min(1, t / 0.8), q = lerpP(PEN.L[0], PEN.L[1], 0.25);
      g.save(); g.translate(q[0] - 60, q[1]); g.rotate(-1.1 * p); carEnd(0, 0, 300, '#5e6a72'); g.restore(); g.save(); g.translate(q[0] - 220 * p, q[1] - 260 + 240 * p * p); g.rotate(-0.6 * p); sedan(-200, 0, 400, '#7a3a2c', { rust: 120 }); g.restore(); dustBurst(t, q[0] - 120, q[1], 0.8, 1.6); } },
  { name: 'through', depth: 0.6, live: t => { for (let i = 0; i < 5; i++) { const u = Math.max(0, Math.min(1, (t - 1 - i * 0.25) / 3.5)), x = 500 - 300 * u + i * 40, y = 640 + 280 * u + i * 12; if (t > 1 + i * 0.25) infected(x, y, penS(Math.min(y, PEN.NEAR)) * 0.95, { ...INF[i + 2], pose: stepPose(t, 2.4, 'shamble', 'walk', i % 2), flip: 1 }); } } },
  { name: 'top', depth: 1.2, draw: penWallTop },
], grade: overcast });"""},

"run_crane": {"what": "low wide Dutch tilt: Steff runs across the gravel toward the crane in one boot and one grey sock, an infected right behind him; the armoured office and car wall behind", "js": r"""
const sock = (x, y, s) => { const f = [-70, -40]; ellipse(x + f[0] * s + 6 * s, y + f[1] * s, 20 * s, 11 * s, '#9a9a96', 2.4, 0.3); };
motionShot({ cam: { z0: 1.5, z1: 1.58, F: [1060, 690], P: [30, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => tilt(-0.06, () => { officeYardBg(); officeFront(-500, 860, 0.75, { armour: 1 }); }) },
  { name: 'crane', depth: 0.5, draw: () => tilt(-0.06, () => crane(1560, 930, 2.1, { empty: 1 })) },
  { name: 'chase', depth: 0.7, live: t => tilt(-0.06, () => { const x = 1000 + t * 40, run = Math.floor(t * 5) % 2;
      infected(x - 420, 1010, 1.4, { ...RUNNER, pose: run ? 'lunge' : 'run' });
      steff(x, 1010, 1.4, { pose: run ? 'run' : 'walk', face: 'scared', look: [8, 0] }); if (run) sock(x, 1010, 1.4); }) },
], grade: overcast });"""},

"filter_fix": {"what": "evening, long shadows: the crane's flat round magnet hanging still and empty on its chains, nothing under it", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [960, 560], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw() { skyLight(); hills(); fence(-20, W + 20, 760, 300); g.fillStyle = '#a28a66'; g.fillRect(0, 760, W, H); speckle(0, 760, W, H, 3000, ['#7a6448', '#c8b08a'], 0.6, 3, 0.5);
      g.save(); g.globalAlpha = 0.3; ellipse(1300, 980, 420, 46, '#2a1e12', 0); g.restore(); } },
  { name: 'mag', depth: 0.6, draw() { chain([960, -80], [960, 220]); chain([900, 220], [800, 330]); chain([1020, 220], [1120, 330]); magnet(960, 320, 240); }, move: t => ({ px: 960, py: -80, rot: 0.004 * Math.sin(t * 1.2) }) },
], grade: evening });"""},

"herd_road": {"what": "Day 28, extreme wide: hundreds of infected come down Mill Road toward the scrapyard", "places": ["millroad"], "js": r"""
const HERD = Array.from({ length: 130 }, (_, i) => [rr(BR.x0 - 200, W + 200), BR.y + 10 + rr(0, 50), i]);
motionShot({ cam: { z0: 1.03, z1: 1.07, F: [1100, 600], P: [20, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: bridgeRoad },
  { name: 'herd', depth: 0.4, live: t => HERD.slice().sort((a, b) => a[1] - b[1]).forEach(([x, y, i]) => infected(x - t * 30 - (i % 9) * 120, y, 0.26 + (y - BR.y) / 400, { ...INF[i % INF.length], pose: stepPose(t, 2, 'shamble', 'walk', i % 2), flip: 1, noShadow: 1 })) },
  { name: 'near', depth: 1.0, draw() { g.fillStyle = '#8fa36a'; g.fillRect(0, 960, W, H); speckle(0, 960, W, H, 900, ['#5f7a44', '#a6b97e', '#4f6638'], 0.6, 3, 0.5); for (let x = 10; x < W; x += 50) weedTuft(x + rr(0, 30), 960 + 8, 1.1, '#5f7a3a'); } },
], grade: overcast });"""},

"corner_over": {"what": "six infected climb over the corner of the car wall and run across the gravel at the armoured office; the spiked plate wall catches two", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 640], P: [20, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'office', depth: 0.5, draw() { officeFront(780, 900, 0.75, { armour: 1, ladderUp: 1 }); } },
  { name: 'six', depth: 0.6, live: t => {
      infected(220, 652 - 160, 0.5, { ...INF[0], pose: 'climb' }); infected(380, 652 - 160, 0.5, { ...INF[1], pose: 'crouch' });
      for (let i = 0; i < 2; i++) { const u = Math.min(1, t / 3 + i * 0.2); infected(300 + 420 * u + i * 80, 760 + i * 60, 0.75, { ...INF[i + 2], pose: stepPose(t, 4, 'run', 'lunge', i) }); }
      for (let i = 0; i < 2; i++) infected(880 + i * 340, 905, 0.72, { ...INF[i + 5], pose: 'lunge', poseOver: { lean: 0.5 + 0.05 * Math.sin(t * 6 + i) } }); } },
], grade: overcast });"""},

"traps_fire": {"what": "close-up outside the scrapyard fence, near the killing zone: infected fall into the pit as its false floor gives way; others stumble onto the rebar spike boards", "js": r"""
motionShot({ cam: { z0: 1.42, z1: 1.5, F: [1000, 860], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: outsideGateBg },
  { name: 'pit', depth: 0.6, draw() { pitTrap(620, 960, 1.2); spikeBoard(1400, 1000, 1.0); } },
  { name: 'fall', depth: 0.62, live: t => { const p = Math.min(1, t / 3.6);
      within(() => { g.beginPath(); g.rect(0, 0, W, 946); }, () => { g.save(); g.translate(700, 900 + 260 * p * p); g.rotate(0.5 * p); infected(0, 0, 1.0, { ...INF[3], pose: 'defend', noShadow: 1 }); g.restore(); });
      infected(1330, 990, 1.0, { ...INF[0], pose: 'lunge', poseOver: { lean: 0.7 } }); infected(1500, 1000, 0.95, { ...INF[4], pose: 'crouch' }); infected(440 + t * 12, 1000, 1.0, { ...INF[2], pose: stepPose(t, 3, 'shamble', 'walk') }); } },
], grade: overcast });"""},

"truck_plow2": {"what": "inside the yard, low wide: the zombie mobile ploughs through the last infected, Dwayne shouting behind the slatted windshield (shout marks)", "js": r"""
const TX0 = -200, TY = 1000, TL = 1200, SPEED = 120, nose = t => TX0 + SPEED * t + TL * 1.06;
const LAST = [[900, 0], [1050, 1], [1200, 0], [1340, 1], [1500, 0], [1650, 1]];
motionShot({ cam: { z0: 1.05, z1: 1.09, F: [1100, 700], P: [40, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: () => officeYardBg() },
  { name: 'last', depth: 0.6, live: t => LAST.forEach(([x, lane], i) => { const hit = nose(t) - x; if (hit < 0) { infected(x, TY - 20 + lane * 30, 1.4, { ...INF[i], flip: 1, pose: 'shamble' }); return; }
      const u = Math.min(hit / 160, 3); g.save(); g.translate(x + u * 120, TY - Math.sin(Math.min(u, 1.6) / 1.6 * Math.PI) * 260); g.rotate(u * 1.6 * (i % 2 ? 1 : -1)); infected(0, 0, 1.4, { ...INF[i], pose: 'lunge', noShadow: 1 }); g.restore(); }) },
  { name: 'truck', depth: 0.65,
    live: t => { pickup(TX0 + SPEED * t, TY + Math.sin(t * 9) * 2, TL, { armour: 1 }); const x = TX0 + SPEED * t + TL * 0.7, y = TY - TL * 0.42; g.save(); g.globalAlpha = 0.9; for (let k = 0; k < 5; k++) { const a = -1.2 + k * 0.3, r = 70 + 14 * Math.sin(t * 20 + k); line([[x + Math.cos(a) * 40, y + Math.sin(a) * 40], [x + Math.cos(a) * r, y + Math.sin(a) * r]], 7, '#1d1d1d'); } g.restore(); smoke(t, TX0 + SPEED * t + 20, TY - 70, 8, '#6f6a64', 0.25, 120, -160); } },
  { name: 'dust', depth: 0.7, live: t => { for (let k = 0; k < 10; k++) { const p = (t * 0.9 + k / 10) % 1; g.save(); g.globalAlpha = 0.25 * (1 - p); circle(nose(t) - 40 - p * 300, TY - 10 - p * 50, 20 + p * 50, '#b8a888', 0); g.restore(); } } },
], grade: overcast });"""},

"roof_rest": {"what": "sunset: Steff and Dwayne sit side by side on the flat office roof, two dark silhouettes (cowboy hat, bald head with mustache) against the orange sky", "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.07, F: [960, 600], P: [0, 0] }, layers: [
  { name: 'sky', depth: 0.1, draw() { shadeGrad(0, 0, 0, H, [[0, '#3a2a4a'], [0.45, '#d8643a'], [0.7, '#f4a94a'], [1, '#f6d08a']]); g.fillStyle = '#3a2a4a'; circle(1340, 700, 120, '#ffd27a', 0); g.save(); g.globalCompositeOperation = 'screen'; glow(1340, 700, 420, 0.5, '255,200,120'); g.restore(); } },
  { name: 'land', depth: 0.3, draw() { g.save(); hills(); for (let x = -20; x < W + 20; x += rr(16, 30)) pine(x, 790 + rr(-4, 4), rr(50, 90), '#000'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(40,20,30,.85)'; g.fillRect(0, 0, W, H); g.restore(); } },
  { name: 'roof', depth: 0.6, draw() { box(-40, 820, W + 80, 300, '#1e1418', 0, 0); box(-40, 810, W + 80, 24, '#2a1c20', 0, 0); } },
  { name: 'two', depth: 0.62, draw() { steff(820, 840, 1.25, { pose: 'sit', poseOver: { seat: 0 }, face: 'calm' }); dwayne(1060, 840, 1.25, { pose: 'sit', poseOver: { seat: 0 }, face: 'calm', healed: 1 });
      g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#1a1014'; g.fillRect(0, 0, W, H); g.restore(); } },
], grade: t => motionPost() });"""},

"handset_dawn": {"what": "cold dawn: the yellow and black handset on the office desk, its little light blinking", "places": ["office_room"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 560], P: [0, 0] }, layers: [
  { name: 'room', depth: 0.4, draw() { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); room(); windowYard(470, 250, 360, 250); g.save(); g.globalAlpha = 0.4; g.fillStyle = '#1a1e26'; g.fillRect(0, 0, W, H); g.restore(); } },
  { name: 'desk', depth: 0.7, draw() { poly([[-40, 760], [W + 40, 720], [W + 40, H + 40], [-40, H + 40]], '#8a6a48', 4); within(() => { g.beginPath(); g.rect(0, 720, W, 400); }, () => { for (let k = 0; k < 8; k++) line([[0, 780 + k * 40], [W, 740 + k * 40]], 2, 'rgba(0,0,0,.12)'); });
      g.save(); g.translate(1000, 860); g.rotate(-0.18); handset(0, 0, 1.9); g.restore(); box(300, 700, 280, 60, '#e8e2c8', 2.4, 3); } },
  { name: 'led', depth: 0.7, live: t => { const on = Math.floor(t * 2) % 2 === 0; g.save(); g.translate(1000, 860); g.rotate(-0.18); circle(40, -300, 9, on ? '#ff4a3a' : '#5a1a16', 2); if (on) glow(40, -300, 60, 0.7, '255,80,60'); g.restore(); } },
], grade: coldDawn });"""},

"handset_talk": {"what": "cold dawn in the office: Steff and Dwayne lean over the handset on the desk, listening", "places": ["office_room"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [820, 600], P: [0, 0] }, layers: [
  { name: 'room', depth: 0.5, draw() { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); room(); windowYard(470, 250, 360, 250); doorway(980, 300, 230, 400); steelDoor(1320, 330, 160, 370); corkboard(140, 270, 190, 210); filingCabinet(40, 520, 150, 380, 26); } },
  { name: 'two', depth: 0.6, draw() { steff(680, 840, 1.2, { pose: 'stand', poseOver: { lean: 0.32, arms: [[[24, 40], [50, 78]], [[30, 40], [60, 80]]] }, face: 'alert', look: [6, 8] }); dwayne(1150, 840, 1.2, { flip: 1, pose: 'stand', poseOver: { lean: 0.32, arms: [[[24, 40], [50, 78]], [[30, 40], [60, 80]]] }, face: 'alert', look: [6, 8], healed: 1 }); },
    live: t => FACES_SEEN.forEach((f, i) => eyes(f.pts, f.r, [i ? -6 : 6, 8], blinkAt(t, [1.6 + i * 1.4]))) },
  { name: 'desk', depth: 0.65, draw() { desk(500, 720, 620, 150, 210); crt(600, 560); handset(850, 715, 0.42); } },
  { name: 'led', depth: 0.65, live: t => { if (Math.floor(t * 2) % 2) return; glow(853, 645, 26, 0.8, '255,80,60'); } },
], grade: coldDawn });"""},

"photo_dash": {"what": "object close-up, cold dawn: the small square photo of Jenna and Max taped to the dusty crane dashboard, the brightest thing in frame", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.1, F: [960, 540], P: [0, 0] }, layers: [
  { name: 'dash', depth: 0.5, draw() { g.fillStyle = '#2b2c2e'; g.fillRect(0, 0, W, H); speckle(0, 0, W, H, 2500, ['#3a3b3d', '#1e1f20', '#6b5a48'], 0.6, 3, 0.45); for (let k = 0; k < 40; k++) circle(rr(0, W), rr(0, H), rr(2, 5), 'rgba(180,160,130,.25)', 0); } },
  { name: 'photo', depth: 0.7, draw() { g.save(); g.translate(960, 540); g.scale(5.2, 5.2); cabPhoto(0, 0, -0.04); g.restore(); } },
  { name: 'dust', screen: true, live: t => dust(t, 0, 0, W, H, 26, '#fff6e0', 0.4) },
], grade: () => { coldDawn(); g.save(); g.globalCompositeOperation = 'screen'; glow(960, 540, 520, 0.22, '255,245,220'); g.restore(); } });"""},

"zone_between": {"what": "cold dawn, from the gate looking out: the killing zone pen, spike boards on the ground, a thin trip wire, and beyond Mill Road the dark tree line", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 600], P: [0, -8] }, layers: [
  { name: 'far', depth: 0.25, draw: penFar },
  { name: 'pen', depth: 0.55, draw() { penGround(); spikeBoard(760, 820, 0.45); spikeBoard(1180, 760, 0.38); line([[PEN.ALARM[0] - 150, PEN.ALARM[1] - 40], [PEN.ALARM[0] - 520, PEN.ALARM[1] - 180]], 1.6, '#ddd'); } },
  { name: 'lights', depth: 0.55, live: t => { g.save(); g.globalAlpha = 0.5; penAlarm(t * 0.3); g.restore(); } },
  { name: 'top', depth: 1.2, draw() { penWallTop(); box(120, 0, 44, 1080, '#8d9196', 3, 2); } },
], grade: coldDawn });"""},

"dwayne_look": {"what": "close-up, cold dawn: Dwayne looks down at the long healed scar on his left forearm, quiet, mouth closed under his grey mustache", "places": ["office_room"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 500], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw() { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); room(); windowYard(470, 250, 360, 250); softBlur(8); g.save(); g.globalAlpha = 0.35; g.fillStyle = '#1a1e26'; g.fillRect(0, 0, W, H); g.restore(); } },
  { name: 'dwayne', depth: 0.7, draw() { dwayne(760, 1900, 4.6, { pose: 'stand', face: 'sad', look: [6, 8], headOff: [6, 8], healed: 1, poseOver: { arms: [[[-4, 46], [-2, 94]], [[6, 46], [8, 94]]] } }); },
    live: t => { const f = FACES_SEEN[FACES_SEEN.length - 1]; if (f) eyes(f.pts, f.r, [6, 8], blinkAt(t, [2.8])); } },
  { name: 'arm', depth: 0.8, draw() { g.save(); g.translate(0, 30); line([[1900, 1200], [1500, 960]], 140, INK); line([[1900, 1200], [1500, 960]], 120, '#77797c'); box(1440, 900, 120, 140, '#6a6c6f', 4, 18);
      line([[1480, 960], [1080, 940]], 112, INK); line([[1480, 960], [1080, 940]], 98, '#f4f1e8'); line([[1380, 954], [1120, 942]], 9, '#c48a7a'); for (let k = 0; k < 6; k++) { const x = 1360 - k * 46, y = 953 - k * 2; line([[x, y - 14], [x - 4, y + 14]], 3, '#a87068'); } circle(1020, 936, 80, '#fbfbf8', 5); g.restore(); } },
], grade: coldDawn });"""},

"alarm_trip": {"what": "close-up, cold dawn: a soldier's boot catches the thin trip wire on the gravel; behind, the old car's alarm lights flash", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.11, F: [900, 700], P: [0, 0] }, layers: [
  { name: 'back', depth: 0.3, draw() { g.fillStyle = '#a28a66'; g.fillRect(0, 0, W, H); carEnd(1300, 640, 1100, '#6b6a64'); speckle(0, 640, W, H, 3000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5); softBlur(8); } },
  { name: 'lights', depth: 0.3, live: t => { if (t < 1 || Math.floor(t * 3) % 2) return; g.save(); g.globalCompositeOperation = 'screen'; for (const dx of [-440, 400]) glow(1300 + dx, 360, 260, 0.9, '255,150,40'); g.restore(); } },
  { name: 'boot', depth: 0.7, live: t => { const p = Math.min(1, t / 1), x = 700 + 120 * p;
      box(x - 40, -40, 260, 760, '#56613a', 5, 20); box(x - 60, 560, 300, 60, '#4a5530', 4, 8);
      poly([[x - 70, 600], [x + 250, 600], [x + 260, 760], [x + 540, 780], [x + 560, 880], [x - 70, 880]], '#1f1d1b', 5); box(x - 80, 870, 650, 36, '#111', 4, 10); for (let k = 0; k < 5; k++) line([[x - 30 + k * 40, 640], [x - 10 + k * 40, 760]], 4, '#3a3a38');
      const wy = 860; g.beginPath(); g.moveTo(-40, 880); g.quadraticCurveTo(x + 400, wy + (p > 0.6 ? -40 : 10), W + 40, 860); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#e8e4d4'; g.stroke(); } },
], grade: coldDawn });"""},

"herd_turn": {"what": "cold dawn, extreme wide: far down Mill Road hundreds of infected turn their heads toward the camera", "places": ["millroad"], "js": r"""
const HERD = Array.from({ length: 110 }, (_, i) => [rr(BR.x0 - 300, W + 100), BR.y + 10 + rr(0, 50), i]);
motionShot({ cam: { z0: 1.03, z1: 1.1, F: [1400, 620], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: bridgeRoad },
  { name: 'herd', depth: 0.4, live: t => HERD.slice().sort((a, b) => a[1] - b[1]).forEach(([x, y, i]) => { const turned = t > 1 + (i % 7) * 0.12; infected(x, y, 0.26 + (y - BR.y) / 400, { ...INF[i % INF.length], pose: 'stand', flip: turned ? 0 : 1, headOff: turned ? [0, 0] : [6, 0], noShadow: 1 }); }) },
], grade: coldDawn });"""},

"crane_ready": {"what": "POV from the crane seat at dawn: Steff's round white hand on the black joystick; through the glass a car hangs from the magnet above the pen where a small soldier stands", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [900, 600], P: [0, 0] }, layers: [
  { name: 'outside', depth: 0.25, draw() { cabOutside(); box(1050, 640, 520, 220, '#8f7a5a', 0, 0); for (let k = 0; k < 4; k++) { carEnd(1080 + k * 10, 860 - k * 60, 120 - k * 12, pick(CAR_COLS)); carEnd(1540 - k * 10, 860 - k * 60, 120 - k * 12, pick(CAR_COLS)); }
      reyes(1300, 780, 0.28, { pose: 'stand', face: 'tired' }); } },
  { name: 'boom', depth: 0.45, draw: cabBoom },
  { name: 'load', depth: 0.45, draw() { cabMagnet(); sedan(CAB.MAG[0] - 150, CAB.MAG[1] + 230, 300, '#7a3a2c', { rust: 120, hanging: 1 }); }, move: t => ({ px: CAB.MAG[0], py: CAB.MAG[1], rot: swing(t, 0.02, 1.2) }) },
  { name: 'glass', depth: 0.9, draw: cabGlass, move: t => ({ dx: -t * 6 }) },
  { name: 'cab', depth: 1.0, draw() { cabRoomShell({ noLunch: true }); cabConsole(560, 830, 360); cabStick([760, 800]); } },
  { name: 'hand', depth: 1.05, live: t => hands2(762, 790 + Math.sin(t * 2) * 3, 1.0) },
], grade: coldDawn });"""},
}
