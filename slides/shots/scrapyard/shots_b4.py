"""Batch 4: Days 18-25 (L083-L105): supermarket run, the convoy and the horn, the surge, traps and the killing zone."""

SHOTS = {
"store_inside": {"what": "a dim, half-looted supermarket: Steff fills a shopping cart from half-empty shelves; behind him Dwayne lays banknotes on the counter", "js": r"""
const shelf = (x, y, w, h, fill) => { box(x, y, w, h, '#c9c4b8', 3, 2); for (let r = 1; r < 5; r++) { const yy = y + r * h / 5; line([[x, yy], [x + w, yy]], 6, '#8d9196');
    for (let k = 0; k < 9; k++) if (R() < fill) box(x + 10 + k * (w - 20) / 9, yy - 50, (w - 20) / 9 - 8, 46, pick(['#c84a3a', '#d8c27a', '#4a7aa8', '#e8e2c8', '#6a8a4a', '#a8743a']), 1.8, 3); } };
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [900, 600], P: [14, 0] }, layers: [
  { name: 'store', depth: 0.4, draw() { g.fillStyle = '#9a968c'; g.fillRect(0, 0, W, 720); g.fillStyle = '#77736a'; g.fillRect(0, 720, W, H); speckle(0, 720, W, H, 1500, ['#5f5c55', '#8f8b82'], 0.6, 3, 0.5);
      for (let k = 0; k < 4; k++) box(200 + k * 420, 30, 220, 26, '#e8e6dc', 2, 4); for (let x = 0; x < W; x += 120) line([[x, 720], [x - 200, H]], 2, 'rgba(0,0,0,.12)');
      shelf(60, 220, 560, 500, 0.35); shelf(660, 220, 560, 500, 0.2); box(1300, 520, 560, 200, '#6a6a6a', 3, 4); box(1300, 500, 560, 30, '#8a8a8a', 3, 4); box(1700, 380, 120, 120, '#2a2a2c', 2.4, 4);
      for (let k = 0; k < 7; k++) box(rr(80, 1200), rr(740, 840), rr(30, 60), rr(18, 30), pick(['#c84a3a', '#e8e2c8', '#d8c27a']), 1.6, 3); } },
  { name: 'dwayne', depth: 0.5, draw() { dwayne(1560, 720, 1.05, { flip: 1, pose: 'point', poseOver: { arms: [[[-4, 46], [-2, 94]], [[34, 30], [70, 34]]] }, face: 'calm', healed: 1 }); box(1440, 488, 60, 30, '#8cb07a', 1.8, 2); box(1470, 494, 60, 30, '#8cb07a', 1.8, 2); } },
  { name: 'steff', depth: 0.7, draw() { steff(560, 1060, 1.65, { pose: 'reach', poseOver: { arms: [[[30, 40], [70, 60]], [[30, -10], [60, -60]]] }, face: 'determined', look: [-4, -4] });
      // shopping cart, side view, filled
      const cx = 760, cy = 1040; box(cx, cy - 300, 420, 200, 'rgba(0,0,0,0)', 4, 6); for (let k = 0; k < 9; k++) line([[cx + k * 50, cy - 300], [cx + k * 50, cy - 100]], 3, '#8d9196'); for (let k = 0; k < 4; k++) line([[cx, cy - 300 + k * 66], [cx + 420, cy - 300 + k * 66]], 3, '#8d9196');
      for (const [x, y, w, h, c] of [[cx + 20, cy - 360, 120, 90, '#e8e2c8'], [cx + 150, cy - 340, 100, 70, '#e8e2c8'], [cx + 260, cy - 350, 80, 90, '#c8913a'], [cx + 340, cy - 330, 70, 60, '#4a7aa8']]) box(x, y, w, h, c, 2.4, 6);
      g.fillStyle = '#7a3a1a'; g.font = '800 26px Inter'; g.fillText('RICE', cx + 50, cy - 306);
      line([[cx - 60, cy - 330], [cx, cy - 300]], 8, '#555'); line([[cx + 20, cy - 100], [cx + 400, cy - 100]], 6, '#555'); for (const wx of [cx + 50, cx + 380]) circle(wx, cy - 30, 26, '#222', 3); line([[cx + 50, cy - 100], [cx + 50, cy - 56]], 5, '#555'); line([[cx + 380, cy - 100], [cx + 380, cy - 56]], 5, '#555'); },
    live: t => steffEyes(t, [1.8], () => [-4, -4]) },
  { name: 'dust', screen: true, live: t => dust(t, 0, 0, W, H, 26, '#fff', 0.3) },
], grade: dimGrey });"""},

"checkout_grab": {"what": "Dutch tilt at the checkouts: Frank Hollis (infected boss, heavy, grey comb-over, white shirt and tie, orange vest with a blank name tag) lunges over the counter and grabs Steff's sleeve; Steff pulls away", "js": r"""
const comb = (hx, hy, hr) => { circle(hx, hy, hr, null, 3); for (let k = 0; k < 4; k++) line([[hx - hr * 0.8, hy - hr * 0.35 - k * 7], [hx + hr * 0.7, hy - hr * 0.7 - k * 4]], 4, '#9a9a94'); };
motionShot({ cam: { z0: 1.75, z1: 1.83, F: [1170, 650], P: [-6, 0] }, layers: [
  { name: 'store', depth: 0.4, draw: () => tilt(-0.07, () => { g.fillStyle = '#9a968c'; g.fillRect(-200, -200, W + 400, 920); g.fillStyle = '#77736a'; g.fillRect(-200, 720, W + 400, 600);
      for (let k = 0; k < 4; k++) box(100 + k * 460, 40, 240, 26, '#e8e6dc', 2, 4); box(0, 260, 1920, 120, '#c9c4b8', 2, 2); g.fillStyle = '#c84a3a'; g.fillRect(0, 300, 1920, 30); }) },
  { name: 'frank', depth: 0.6, live: t => tilt(-0.07, () => { const p = Math.sin(t * 4) * 6; infected(900 + p, 1040, 1.8, { ...CHASER_TIE, wide: 1.35, vest: '#ee7d22', headTop: comb, pose: 'lunge', poseOver: { arms: [[[40, -6], [100, -12]], [[44, 0], [112, -4]]] } }); }) },
  { name: 'counter', depth: 0.65, draw: () => tilt(-0.07, () => { box(-60, 860, 1100, 260, '#5a5e64', 4, 6); box(-60, 840, 1100, 40, '#8d9196', 3, 4); box(120, 760, 220, 90, '#2a2a2c', 3, 6); box(150, 776, 160, 50, '#3c5a46', 2, 3); }) },
  { name: 'steff', depth: 0.7, live: t => tilt(-0.07, () => { const pull = Math.min(1, t / 1.5); steff(1330 + 40 * pull, 1060, 1.6, { flip: 1, pose: 'run', poseOver: { arms: [[[-30, 30], [-14, 64]], [[30, 10], [70, 4]]] }, face: 'scared', look: [-8, 0] }); g.save(); g.globalAlpha = 0.9; line([[1190, 900], [1210, 880]], 5, '#232327'); g.restore(); }) },
], grade: dimGrey });"""},

"truck_cab": {"what": "inside the zombie mobile, from the dash: Dwayne in the passenger seat, arms crossed, staring ahead, unbothered; the slatted rear window behind him", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [1100, 520], P: [0, 0] }, layers: [
  { name: 'cab', depth: 0.5, draw() { g.fillStyle = '#3a3b3e'; g.fillRect(0, 0, W, H); speckle(0, 0, W, H, 600, ['#2a2b2c', '#55575a'], 0.6, 3, 0.4);
      box(560, 140, 1100, 300, '#5d6266', 4, 20); for (let k = 0; k < 3; k++) { box(620, 180 + k * 86, 980, 34, '#9bb4c0', 2.4, 4); within(() => rrect(620, 180 + k * 86, 980, 34, 4), () => { g.fillStyle = '#7f9a62'; g.fillRect(620, 200 + k * 86, 980, 20); }); }
      box(260, 380, 520, 760, '#26272a', 4, 60); box(1040, 380, 560, 760, '#26272a', 4, 60); box(1100, 300, 440, 140, '#26272a', 4, 40); } },
  { name: 'dwayne', depth: 0.7, draw() { dwayne(1320, 1300, 3.4, { pose: 'sit', poseOver: { seat: 0, arms: [[[14, 34], [50, 44]], [[-14, 34], [-50, 48]]] }, face: 'calm', healed: 1 }); },
    live: t => { const f = FACES_SEEN[FACES_SEEN.length - 1]; if (f) eyes(f.pts, f.r, [0, 0], blinkAt(t, [2.0, 4.4])); } },
], grade: t => motionPost() });"""},

"mirror_line": {"what": "close-up on the zombie mobile's side mirror: in it, a long line of infected following down the road", "js": r"""
const MI = [1100, 520, 560, 380]; // mirror glass x, y, w, h
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [1300, 540], P: [0, 0] }, layers: [
  { name: 'pass', depth: 0.3, live: t => { skyLight(); g.fillStyle = '#7f9a62'; g.fillRect(0, 520, W, 600); for (let x = -((t * 900) % 300) - 300; x < W + 300; x += 300) pine(x, 640, 220, '#3d5a45'); g.save(); g.globalAlpha = 0.25; for (let k = 0; k < 30; k++) line([[rr(0, W), rr(600, 1080)], [rr(0, W) + 200, rr(600, 1080)]], 3, '#fff'); g.restore(); } },
  { name: 'door', depth: 0.7, draw() { poly([[-40, 380], [760, 360], [820, H + 40], [-40, H + 40]], '#50565b', 4); plate([[60, 400], [700, 390], [690, 640], [70, 650]], '#5d6266', 30); for (let k = 0; k < 3; k++) box(110, 440 + k * 60, 520, 16, '#14181b', 2, 3);
      line([[760, 600], [1100, 700]], 30, INK); line([[760, 600], [1100, 700]], 20, '#2a2a2a'); } },
  { name: 'mirror', depth: 0.75, live: t => { const [x, y, w, h] = MI, sh = Math.sin(t * 14) * 2; g.save(); g.translate(0, sh);
      box(x - 26, y - 26, w + 52, h + 52, '#222', 4, 40);
      within(() => rrect(x, y, w, h, 26), () => { skyLight(); g.fillStyle = '#7f9a62'; g.fillRect(x, y + 150, w, h); poly([[x + w * 0.45, y + 150], [x + w * 0.55, y + 150], [x + w, y + h], [x, y + h]], '#6e6a62', 2);
        for (let k = 11; k >= 0; k--) { const u = k / 11, yy = y + 160 + (1 - u) * 0 + u * 0; const s = 0.12 + 0.5 * (1 - u), py = y + 170 + (1 - u) * 190, px = x + w * 0.5 + Math.sin(k * 1.7) * (30 + 120 * (1 - u)); infected(px + Math.sin(t * 2 + k) * 3, py, s, { ...INF[k % INF.length], pose: k % 2 ? 'shamble' : 'walk' }); }
        g.save(); g.globalAlpha = 0.18; poly([[x, y], [x + w * 0.4, y], [x, y + h * 0.6]], '#fff', 0); g.restore(); });
      g.fillStyle = '#ddd'; g.font = '600 18px Inter'; g.restore(); } },
], grade: t => motionPost() });"""},

"truck_gate": {"what": "Day 21, noon, from outside: the slatted plate over the zombie mobile's windshield; through the slots two dark shapes inside, a cowboy hat and an orange vest; engine running", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 500], P: [0, 0] }, layers: [
  { name: 'sky', depth: 0.2, draw() { skyLight(); fence(-20, W + 20, 260, 200); } },
  { name: 'truck', depth: 0.6, live: t => { const sh = Math.sin(t * 24) * 2; g.save(); g.translate(0, sh);
      poly([[160, 80], [1760, 80], [1860, 760], [60, 760]], '#50565b', 5);
      within(() => { g.beginPath(); g.rect(0, 0, W, H); }, () => {});
      const S = [[300, 220, 1320, 70], [300, 360, 1320, 70], [300, 500, 1320, 70]];
      within(() => { g.beginPath(); for (const [x, y, w, h] of S) g.rect(x, y, w, h); }, () => { g.fillStyle = '#2a2d30'; g.fillRect(0, 0, W, H);
        steff(700, 960, 2.4, { pose: 'sit', poseOver: SEATED, face: 'determined' }); dwayne(1260, 980, 2.3, { pose: 'sit', poseOver: { seat: 0, arms: [[[14, 34], [50, 44]], [[-14, 34], [-50, 48]]] }, face: 'calm', healed: 1 });
        g.save(); g.globalAlpha = 0.3; g.fillStyle = '#0c0d0e'; g.fillRect(0, 0, W, H); g.restore(); });
      g.save(); g.beginPath(); g.rect(200, 140, 1520, 520); for (const [x, y, w, h] of S) g.rect(x, y, w, h); g.fillStyle = '#5d6266'; g.fill('evenodd'); g.restore();
      within(() => { g.beginPath(); g.rect(200, 140, 1520, 520); for (const [x, y, w, h] of S) g.rect(x, y, w, h); g.clip('evenodd'); g.beginPath(); g.rect(200, 140, 1520, 520); }, () => rustPatches(200, 140, 1720, 660, 40));
      box(200, 140, 1520, 520, 'rgba(0,0,0,0)', 4, 6); welds([[200, 140], [1720, 140], [1720, 660], [200, 660], [200, 140]], 1.4); for (const [x, y, w, h] of S) box(x, y, w, h, 'rgba(0,0,0,0)', 3, 4);
      poly([[0, 760], [W, 760], [W, H + 40], [0, H + 40]], '#4a5054', 4); plate([[100, 860], [1820, 860], [1700, 1100], [220, 1100]], '#6b7075', 30);
      g.restore(); } },
  { name: 'heat', screen: true, live: t => { g.save(); g.globalAlpha = 0.12; for (let k = 0; k < 6; k++) circle(1700 + Math.sin(t * 3 + k) * 20, 900 - ((t * 120 + k * 60) % 360), 30 + k * 6, '#8a8680', 0); g.restore(); } },
], grade: t => motionPost() });"""},

"convoy_bridge": {"what": "extreme wide: three green army trucks with canvas covers come over the low concrete bridge on Mill Road", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.03, z1: 1.07, F: [1300, 600], P: [20, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: bridgeRoad },
  { name: 'trucks', depth: 0.4, live: t => { for (let k = 2; k >= 0; k--) armyTruck(1300 + k * 300 - t * 50, BR.y + 40, 260, { flip: 1 }); } },
  { name: 'near', depth: 1.0, draw() { g.fillStyle = '#8fa36a'; g.fillRect(0, 960, W, H); speckle(0, 960, W, H, 900, ['#5f7a44', '#a6b97e', '#4f6638'], 0.6, 3, 0.5); for (let x = 10; x < W; x += 50) weedTuft(x + rr(0, 30), 960 + 8, 1.1, '#5f7a3a'); } },
], grade: t => motionPost() });"""},

"convoy_slow": {"what": "wide, out on Mill Road away from the yard: the army trucks slow down as Mill Road fills with infected", "places": ["millroad"], "js": r"""
const CR = Array.from({ length: 22 }, (_, i) => [80 + (i * 211) % 1500, BR.y + 30 + (i % 4) * 12, INF[i % INF.length]]);
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [900, 600], P: [10, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: bridgeRoad },
  { name: 'trucks', depth: 0.4, live: t => { const v = Math.max(0, 40 - t * 10); for (let k = 2; k >= 0; k--) armyTruck(700 + k * 290 - v * t * 0.5, BR.y + 40, 260, { flip: 1 }); } },
  { name: 'crowd', depth: 0.42, live: t => CR.slice().sort((a, b) => a[1] - b[1]).forEach(([x, y, o], i) => infected(x + t * (i % 2 ? 10 : -6), y + 20, 0.3, { ...o, pose: stepPose(t, 2, 'shamble', 'walk', i % 2), flip: x > 800 ? 1 : 0 })) },
  { name: 'near', depth: 1.2, draw() { g.fillStyle = '#8fa36a'; g.fillRect(0, 980, W, H); speckle(0, 980, W, H, 900, ['#5f7a44', '#a6b97e', '#4f6638'], 0.6, 3, 0.5); for (let x = 10; x < W; x += 50) weedTuft(x + rr(0, 30), 980 + 8, 1.1, '#5f7a3a'); } },
], grade: t => motionPost() });"""},

"convoy_overrun": {"what": "medium: infected swarm over the first army truck, hands all over its canvas cover", "js": r"""
const SW = Array.from({ length: 16 }, (_, i) => [180 + (i * 97) % 1300, i]);
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 600], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw() { skyLight(); hills(); g.fillStyle = '#7f9a62'; g.fillRect(0, HORIZON + 30, W, 400); for (let x = -20; x < W + 20; x += rr(18, 34)) pine(x, HORIZON + 60, rr(60, 110), '#3d5a45');
      box(-20, 900, W + 40, 200, '#6e6a62', 2.4, 0); } },
  { name: 'truck', depth: 0.5, draw() { armyTruck(260, 1000, 1250, { flip: 1 }); }, move: t => ({ dx: Math.sin(t * 6) * 3 }) },
  { name: 'on', depth: 0.52, live: t => { for (const [x, i] of [[770, 0], [980, 1], [1190, 2], [1400, 3]]) { const y = 1000 - 1250 * 0.5 + 10 + (i % 2) * 20; infected(x + Math.sin(t * 3 + i) * 10, y + Math.sin(t * 5 + i) * 6, 1.3, { ...INF[i % INF.length], pose: i % 2 ? 'crouch' : 'climb', flip: i % 2 }); }
      for (const [x, i] of SW.slice(7)) infected(x, 1030 + (i % 3) * 20, 1.4, { ...INF[i % INF.length], pose: 'climb', poseOver: { arms: [[[-8, -36], [6, -86 + Math.sin(t * 6 + i) * 10]], [[22, -30], [30, -64 + Math.cos(t * 6 + i) * 10]]] }, flip: i % 2 }); } },
], grade: t => motionPost() });"""},

"convoy_jump": {"what": "wide: one soldier (Reyes) jumps from the back of the overrun first truck and runs for the trees by the river", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [1300, 640], P: [24, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: bridgeRoad },
  { name: 'truck', depth: 0.4, draw() { armyTruck(560, BR.y + 40, 330, { flip: 1 }); for (let k = 0; k < 8; k++) infected(560 + k * 40, BR.y + 40 - (k % 3 ? 0 : 165), 0.38, { ...INF[k], pose: k % 3 ? 'shamble' : 'crouch' }); } },
  { name: 'reyes', depth: 0.5, live: t => { const x = 920 + t * 120, y = BR.y + 76; reyes(x, y, 0.42, { pose: stepPose(t, 4, 'run', 'walk'), face: 'scared' }); } },
  { name: 'trees', depth: 0.45, draw() { for (let k = 0; k < 7; k++) pine(1580 + k * 55, BR.y + 84 + (k % 2) * 6, 230, pick(['#2f4a35', '#35503d'])); } },
], grade: t => motionPost() });"""},

"horn_press": {"what": "driver's view in the zombie mobile: Steff's round white hand slams down on the middle of the steering wheel; through the windshield slots a crowd of infected on the road", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [700, 760], P: [0, 0] }, layers: [
  { name: 'cab', depth: 0.6, live: t => truckWindshield(() => roadAhead(14, t)) },
  { name: 'wheel', depth: 0.8, draw() { steeringWheel(620, 900, 330); } },
  { name: 'hand', depth: 0.9, live: t => { const hit = t > 1 ? Math.min(1, (t - 1) * 8) : 0, y = 920 - 260 * (1 - hit); hands2(640, y, 2.2); if (hit >= 1 && t < 1.5) { g.save(); g.globalAlpha = 0.6; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.4; line([[640 + Math.cos(a) * 110, y + Math.sin(a) * 110], [640 + Math.cos(a) * 170, y + Math.sin(a) * 170]], 6, '#fff'); } g.restore(); } } },
], grade: t => motionPost() });"""},

"convoy_leave": {"what": "extreme wide on Mill Road (no fence, away from the yard): the first two army trucks stand dead in the road, soldiers lying on the ground beside them; half the crowd has turned toward us; behind the two, the last truck reverses back over the bridge", "places": ["millroad"], "js": r"""
const CR = Array.from({ length: 18 }, (_, i) => [i % 2 ? 1380 + (i * 97) % 520 : 20 + (i * 113) % 560, 860 + (i % 5) * 44, INF[i % INF.length]]);
const DOWN = [[880, 0.32, 0], [1000, 0.32, 1], [1200, 0.32, 0]]; // soldiers lying on the road by the two stopped trucks
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [1200, 640], P: [0, 0] }, layers: [
  { name: 'far', depth: 0.3, draw: bridgeRoad },
  { name: 'last', depth: 0.33, live: t => armyTruck(1500 + t * 40, BR.y + 40, 260, { flip: 1 }) },
  { name: 'stopped', depth: 0.36, draw() { armyTruck(720, BR.y + 46, 260, { flip: 1 }); armyTruck(1040, BR.y + 46, 260, { flip: 1 });
      DOWN.forEach(([x, sc, f]) => { g.save(); g.translate(x, BR.y + 56); g.rotate(f ? Math.PI / 2 : -Math.PI / 2); reyes(0, 0, sc, { pose: 'stand', face: 'calm', noShadow: 1, flip: f }); g.restore(); });
      for (let k = 0; k < 5; k++) infected(780 + k * 95, BR.y + 50, 0.3, { ...INF[k + 3], pose: k % 2 ? 'crouch' : 'shamble', flip: k % 2 }); } },
  { name: 'crowd', depth: 0.6, live: t => { CR.slice().sort((a, b) => a[1] - b[1]).forEach(([x, y, o], i) => { const turned = i % 3 !== 0, s = 0.42 + (y - 860) / 700; infected(x + (turned ? 0 : Math.sin(t + i) * 4), y + (turned ? t * 10 : 0), s, { ...o, pose: turned ? 'walk' : 'stand', flip: turned ? 0 : 1, headOff: turned ? [0, 0] : [8, 0] }); }); } },
], grade: t => motionPost() });"""},
"engine_off": {"what": "close-up on the dash: Steff's hand turns the ignition key off; the photo of Jenna and Max tucked into the dash in front; slats of the windshield plate above", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.08, F: [1100, 640], P: [0, 0] }, layers: [
  { name: 'cab', depth: 0.6, live: t => { truckWindshield(() => roadAhead(6, t)); g.save(); g.globalAlpha = 0.25; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore(); } },
  { name: 'dash', depth: 0.8, draw() { box(1200, 660, 360, 320, '#1f1f21', 4, 30); circle(1380, 820, 70, '#8d9196', 4); circle(1380, 820, 40, '#3a3a3c', 3); g.save(); g.translate(560, 760); g.scale(3.2, 3.2); cabPhoto(0, 0, 0.06); g.restore(); } },
  { name: 'key', depth: 0.85, live: t => { const a = t < 1.2 ? 0.5 : 0.5 - Math.min(1, (t - 1.2) * 4) * 0.9; g.save(); g.translate(1380, 820); g.rotate(a); box(-14, -70, 28, 90, '#c9ccd0', 3, 6); circle(0, -100, 46, '#c9ccd0', 3); circle(0, -100, 14, '#1f1f21', 2); g.restore();
      hands2(1380 + Math.sin(a) * 120, 720 + Math.cos(a) * 20, 1.2); } },
], grade: t => { motionPost(); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(220,214,206)'; g.fillRect(0, 0, W, H); g.restore(); } });"""},

"fence_crowd": {"what": "Day 22, straight down from high above: two hundred infected fill Mill Road outside the fence, people small as rice grains; the car wall and the yard on top", "js": r"""
const HEADS = Array.from({ length: 200 }, (_, i) => [rr(-20, W + 20), rr(560, 860), i]);
motionShot({ cam: { z0: 1.03, z1: 1.07, F: [960, 600], P: [0, 0] }, layers: [
  { name: 'ground', depth: 0.5, draw() { g.fillStyle = '#ad936c'; g.fillRect(0, 0, W, 470); speckle(0, 0, W, 470, 3000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5);
      for (let k = 0; k < 7; k++) { const x = 120 + k * 260; box(x, 120, 120, 200, pick(CAR_COLS), 2.4, 16); box(x + 70, 140, 60, 110, pick(CAR_COLS), 0, 0); } // scrap
      for (let x = -40; x < W + 40; x += 128) { box(x, 400, 120, 60, pick(CAR_COLS), 2.4, 12); box(x + 30, 410, 40, 40, '#2b3036', 1.6, 4); } // car wall roofs
      line([[0, 476], [W, 476]], 6, '#55585c'); for (let x = 0; x < W; x += 140) circle(x, 476, 6, '#8d9196', 1.6);
      g.fillStyle = '#7f9a62'; g.fillRect(0, 480, W, 60); box(-20, 540, W + 40, 340, '#6e6a62', 2.4, 0); speckle(0, 540, W, 880, 1500, ['#5a5750', '#85817a'], 0.5, 2, 0.5); for (let x = 0; x < W; x += 160) box(x, 706, 80, 8, '#e2d9b4', 0, 2);
      g.fillStyle = '#7f9a62'; g.fillRect(0, 880, W, 300); for (let k = 0; k < 3; k++) { const x = 200 + k * 620; poly([[x, 940], [x + 220, 940], [x + 220, 1060], [x, 1060]], '#7a3a2c', 2.4); line([[x, 1000], [x + 220, 1000]], 2.4); }
      for (let k = 0; k < 40; k++) circle(rr(0, W), rr(900, 1080), rr(20, 40), pick(['#3d5a45', '#35503d']), 2); } },
  { name: 'crowd', depth: 0.52, live: t => { for (const [x, y, i] of HEADS) { const dx = Math.sin(t * 1.3 + i) * 3, dy = (i % 3 - 1) * t * 2; ellipse(x + dx, y + dy + 6, 16, 9, (INF[i % INF.length].shirt || '#6a6a5a'), 1.6); circle(x + dx, y + dy, 8, '#9aa58a', 1.6); } } },
], grade: overcast });"""},

"cab_think2": {"what": "close-up in the crane cab: Steff looks up out of the window, jaw set", "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [1000, 500], P: [0, 0] }, layers: [
  ...cabLayers({ noLunch: true }).slice(0, 4),
  { name: 'shell', depth: 1.0, draw() { cabRoomShell({ noLunch: true }); } },
  { name: 'steff', depth: 1.1, draw() { steff(1000, 2100, 5.2, { pose: 'stand', face: 'determined', look: [4, -8], headOff: [0, -6] }); }, live: t => steffEyes(t, [2.6], () => [4, -8]) },
], grade: overcast });"""},

"traps_rebar": {"what": "close-up: Steff's round white hands hammer rusty rebar spikes through a thick wooden board", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 640], P: [0, 0] }, layers: [
  { name: 'ground', depth: 0.4, draw() { g.fillStyle = '#a28a66'; g.fillRect(0, 0, W, H); speckle(0, 0, W, H, 4000, ['#7a6448', '#c8b08a', '#6b5a40'], 0.6, 3, 0.5); for (let k = 0; k < 6; k++) line([[rr(100, 1800), rr(80, 300)], [rr(100, 1800), rr(80, 300)]], 10, '#7a4a2a'); } },
  { name: 'board', depth: 0.6, draw() { poly([[160, 1000], [1760, 1000], [1700, 600], [220, 600]], '#a3825a', 4); within(() => { g.beginPath(); g.moveTo(160, 1000); g.lineTo(1760, 1000); g.lineTo(1700, 600); g.lineTo(220, 600); g.closePath(); }, () => { for (let k = 0; k < 14; k++) line([[160, 620 + k * 28], [1760, 625 + k * 28]], 2, 'rgba(60,40,20,.35)'); });
      for (let k = 0; k < 6; k++) { const x = 340 + k * 220; line([[x, 760], [x + 10, 520]], 18, INK); line([[x, 760], [x + 10, 520]], 11, '#7a4a2a'); for (let j = 0; j < 6; j++) line([[x - 5, 740 - j * 38], [x + 10, 730 - j * 38]], 2, 'rgba(0,0,0,.4)'); } } },
  { name: 'hands', depth: 0.8, live: t => { const sw = Math.abs(Math.sin(t * 4)), x = 1700, y = 560;
      hands2(1360, 700, 1.3); line([[1340, 600], [1340, 760]], 16, INK); line([[1340, 600], [1340, 760]], 10, '#7a4a2a');
      g.save(); g.translate(1480, 900); g.rotate(-1.4 + sw * 0.9); line([[0, 0], [0, -330]], 30, INK); line([[0, 0], [0, -330]], 22, '#a3825a'); box(-70, -380, 140, 70, '#55585c', 4, 8); g.restore();
      hands2(1480, 900, 1.4); if (sw < 0.15) { g.save(); g.globalAlpha = 0.7; for (let k = 0; k < 5; k++) line([[1340 + (k - 2) * 30, 580], [1340 + (k - 2) * 50, 540]], 5, '#fff'); g.restore(); } } },
], grade: overcast });"""},

"mont_traps_dig": {"what": "montage: outside the gate Dwayne digs a square pit in the gravel with a shovel held in both hands, a pile of earth beside it", "js": r"""
let BLADE = [0, 0];
const shovel = (ha) => { const top = [ha[0] - 40, ha[1] - 50], bot = [ha[0] + 120, ha[1] + 90]; line([top, bot], 13, INK); line([top, bot], 8, '#a3825a'); box(top[0] - 12, top[1] - 8, 26, 14, '#2a2a2a', 2, 4);
  g.save(); g.translate(...bot); g.rotate(0.85); poly([[-26, 0], [26, 0], [30, 56], [0, 76], [-30, 56]], '#6f7478', 3); g.restore(); BLADE = at(...bot); };
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 700], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: outsideGateBg },
  { name: 'pit', depth: 0.6, draw() { poly([[460, 1000], [1140, 1000], [1060, 900], [540, 900]], '#3a2a1e', 3); within(() => { g.beginPath(); g.moveTo(460, 1000); g.lineTo(1140, 1000); g.lineTo(1060, 900); g.lineTo(540, 900); g.closePath(); }, () => shadeGrad(0, 900, 0, 1000, [[0, '#15100c'], [1, '#3a2a1e']]));
      poly([[120, 1000], [420, 1000], [330, 860], [230, 850]], '#6b5238', 3); speckle(120, 850, 420, 1000, 300, ['#4a3828', '#8a6a48'], 1, 4, 0.6); } },
  { name: 'dwayne', depth: 0.7, live: t => { const d = (t * 1.1) % 1, up = d < 0.5 ? d * 2 : 2 - d * 2;
      dwayne(1260, 1000, 1.5, { flip: 1, pose: 'stand', poseOver: { lean: 0.35 - up * 0.2, legs: [[[-14, -60], [-30, -4]], [[22, -60], [30, -4]]], arms: [[[24, 40], [70, 40 - up * 30]], [[30, 30], [76, 34 - up * 30]]] }, face: 'determined', healed: 1, holds: [null, shovel] });
      if (up > 0.7) { g.save(); g.globalAlpha = 0.6; for (let k = 0; k < 6; k++) circle(BLADE[0] - 20 - k * 26, BLADE[1] - 40 - k * 10 + up * 20, 9, '#6b5238', 0); g.restore(); } } },
], grade: overcast });"""},

"mont_traps_floor": {"what": "montage: Steff kneels beside the pit and fits the thin rusty sheet-metal false floor on its hinge", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [900, 800], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: outsideGateBg },
  { name: 'pit', depth: 0.6, draw() { pitTrap(820, 980, 1.5); } },
  { name: 'steff', depth: 0.7, draw() { steff(1460, 1040, 1.5, { flip: 1, pose: 'kneel', poseOver: { arms: [[[24, 30], [56, 40]], [[30, 20], [80, 0]]] }, face: 'determined', look: [-6, 4] }); }, live: t => steffEyes(t, [2.2], () => [-6, 4]) },
], grade: overcast });"""},

"traps_wire": {"what": "low medium shot: Dwayne stretches a thin trip wire low across the gravel to an old car outside the gate", "js": r"""
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [960, 800], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: outsideGateBg },
  { name: 'car', depth: 0.6, draw() { sedan(980, 1000, 760, '#6b6a64', { rust: 90, dent: 1 }); box(1000, 900, 50, 40, '#2a2a2a', 2.4, 4); box(260, 900, 22, 100, '#7a4a2a', 2.4, 1); } },
  { name: 'dwayne', depth: 0.7, live: t => { const p = Math.min(1, t / 2.4), hx = 300 + 680 * p;
      dwayne(hx + 120, 1010, 1.5, { flip: 1, pose: 'crouch', poseOver: { arms: [[[24, 40], [50, 70]], [[30, 40], [64, 70]]] }, face: 'determined', healed: 1 });
      g.beginPath(); g.moveTo(272, 920); g.lineTo(hx + 50, 935); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = '#e8e4d4'; g.stroke(); } },
], grade: overcast });"""},

"cutout_traps": {"what": "cut-out: the three finished traps side by side on a plain background: the rebar spike board, the pit under its hinged false floor (cut open), and the trip wire to an old car's alarm", "js": r"""
motionShot({ cam: { z0: 1.0, z1: 1.03, F: [960, 540], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.1, draw: cutoutBg },
  { name: 'item', depth: 0.3, draw() { spikeBoard(330, 720, 1.25); pitTrap(930, 780, 1.05); tripWire(1460, 740, 0.95); } },
  { name: 'lights', depth: 0.3, live: t => { if (Math.floor(t * 2.5) % 2) return; for (const lx of [60, 440]) glow(1460 + lx * 0.95, 740 - 95, 90, 0.7, '255,170,60'); } },
], grade: () => cutoutPost() });"""},

"mont_zone_magnet": {"what": "montage close-up: the big black crane magnet comes down onto the roof of a rusty car and grabs it, dust rising", "js": r"""
motionShot({ cam: { z0: 1.06, z1: 1.12, F: [960, 600], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: outsideGateBg },
  { name: 'car', depth: 0.6, draw() { sedan(80, 1120, 1760, '#7a3a2c', { rust: 220, broken: 1, dent: 1 }); } },
  { name: 'magnet', depth: 0.7, live: t => { const p = Math.min(1, t / 1.0), y = -300 + 690 * p * p; chain([960, -200], [960, y]); magnet(960, y, 360); if (t > 1) { g.save(); g.globalCompositeOperation = 'screen'; glow(960, y + 120, 300, 0.12 + 0.05 * Math.sin(t * 20), '200,220,255'); g.restore(); } } },
  { name: 'dust', depth: 0.75, live: t => dustBurst(t, 960, 560, 1.0, 1.6) },
], grade: t => motionPost() });"""},

"zone_stack": {"what": "outside the gate, seen from the top of the car wall: the crane's magnet sets a rusty car onto a stack, the pen of car walls half built", "places": ["millroad"], "js": r"""
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 640], P: [0, -10] }, layers: [
  { name: 'far', depth: 0.25, draw: penFar },
  { name: 'pen', depth: 0.55, draw: () => penGround({ upto: 4, noAlarm: true }) },
  { name: 'load', depth: 0.58, live: t => { const p = Math.min(1, t / (DUR * 0.6)); const pt = lerpP(PEN.R[0], PEN.R[1], 3 / 5), s = penS(pt[1]), w = 330 * s * 0.97, y = pt[1] - w * 0.6 + 4 - 300 * (1 - p);
      chain([pt[0], -60], [pt[0], y - w * 0.62 - 30]); magnet(pt[0], y - w * 0.62 - 30, 70); carEnd(pt[0], y, w, '#7a3a2c'); dustBurst(t, pt[0], pt[1] - w * 0.6, DUR * 0.6, 0.6); } },
  { name: 'top', depth: 1.2, draw: penWallTop },
], grade: overcast });"""},

"mont_zone_alarm": {"what": "montage medium close-up: Dwayne kneels by the old car at the back of the pen and clips a red wire from the orange alarm box onto the car battery", "js": r"""
let CLIP = [0, 0];
const clip = (ha) => { box(ha[0] - 4, ha[1] - 10, 30, 18, '#c0392b', 2, 4); CLIP = at(ha[0] + 26, ha[1]); };
motionShot({ cam: { z0: 1.05, z1: 1.1, F: [1000, 760], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.3, draw: outsideGateBg },
  { name: 'car', depth: 0.6, draw() { carEnd(760, 1040, 520, '#6b5a3a'); box(900, 820, 90, 56, '#ee7d22', 2.6, 8); circle(945, 838, 10, '#ffcf6a', 1.6);
      box(1100, 950, 130, 90, '#2a2a2c', 3, 6); box(1110, 936, 26, 16, '#c0392b', 1.8, 2); box(1194, 936, 26, 16, '#333', 1.8, 2); line([[1207, 936], [1200, 900], [990, 860]], 4, '#222'); } },
  { name: 'dwayne', depth: 0.7, live: t => { const k = Math.min(1, t / 1.6); dwayne(1360, 1050, 1.5, { flip: 1, pose: 'kneel', poseOver: { arms: [[[24, 30], [56, 30]], [[30, 10], [70 - 6 * k, 24 + 26 * k]]] }, face: 'determined', healed: 1, holds: [null, clip] });
      g.beginPath(); g.moveTo(990, 850); g.quadraticCurveTo(1060, 980, CLIP[0], CLIP[1]); g.lineWidth = 5; g.strokeStyle = '#c0392b'; g.stroke();
      if (Math.floor(t * 2.5) % 2 === 0 && t > 1.6) { g.save(); g.globalCompositeOperation = 'screen'; glow(945, 838, 110, 0.8, '255,170,60'); g.restore(); } } },
], grade: t => motionPost() });"""},

"cutout_zone": {"what": "cut-out: the finished killing zone like a model on a plain background: a pen of car walls two high on three sides, open on the road side, the alarm car at the back", "js": r"""
motionShot({ cam: { z0: 1.0, z1: 1.03, F: [960, 540], P: [0, 0] }, layers: [
  { name: 'bg', depth: 0.1, draw: cutoutBg },
  { name: 'item', depth: 0.3, draw() { g.save(); g.translate(0, 40); softShadow(960, PEN.NEAR + 20, 760, 40, 0.3); poly([PEN.L[1], PEN.R[1], PEN.R[0], PEN.L[0]], '#a28a66', 3); speckle(PEN.L[0][0], PEN.ROAD + 90, PEN.R[0][0], PEN.NEAR, 600, ['#7a6448', '#c8b08a'], 0.6, 3, 0.5);
      penWall(PEN.L, 6); penWall(PEN.R, 6); carEnd(PEN.ALARM[0], PEN.ALARM[1], 300, '#6b5a3a'); g.restore(); } },
  { name: 'crowd', depth: 0.3, live: t => { g.save(); g.translate(0, 40); const cx = 680, cy = 640, w = 220, P = [[560, 560], [520, 780], [930, 590], [1250, 780], [1170, 850], [700, 860], [1080, 620], [1300, 660]];
      const person = ([x, y], i) => infected(x + Math.sin(t * 2 + i) * 4, y, penS(y) * 0.9, { ...INF[i % INF.length], pose: i % 3 ? 'shamble' : 'stand', flip: x > 960 ? 1 : 0 });
      P.filter(q => q[1] < cy).sort((a, b) => a[1] - b[1]).forEach(person);
      // the dropped car: flat on the ones under it, arms and legs sticking out from under it
      for (const [dx, a, c] of [[-128, -1.2, '#4a6a3a'], [-122, -0.5, '#9a2f28'], [122, 1.1, '#3f4a52'], [126, 0.5, '#8a7a6a'], [-30, 0.15, '#e6e2d6'], [40, -0.2, '#6a4a3a']]) { g.save(); g.translate(cx + dx, cy - 6); g.rotate(a); line([[0, 0], [0, 48]], 12, INK); line([[0, 0], [0, 46]], 7, c); circle(0, 52, 9, '#9aa08e', 2); g.restore(); }
      carEnd(cx, cy, w, '#5e6a72'); g.save(); g.globalAlpha = 0.35 + 0.1 * Math.sin(t * 2); for (let k = 0; k < 5; k++) circle(cx - 140 + k * 70, cy - 20 - (k % 2) * 16, 34, '#b9a684', 0); g.restore();
      P.filter(q => q[1] >= cy).sort((a, b) => a[1] - b[1]).forEach((q, i) => person(q, i + 5)); g.restore(); } },
  { name: 'lights', depth: 0.3, live: t => { g.save(); g.translate(0, 40); penAlarm(t); g.restore(); } },
], grade: () => cutoutPost() });"""},

"zone_drop": {"what": "the killing zone: the crane's magnet has dropped a car on top of the infected in the pen, arms and legs stick out under it; around it lie flattened infected from earlier drops (cartoon, not gory)", "places": ["millroad"], "js": r"""
const T = DUR * 0.3, CYL = 650;
// a flattened infected lying in a round dent (same cartoon as splashed_zombie)
const flat = (x, y, s, o) => { ellipse(x, y, 150 * s, 32 * s, '#8a7254', 2.4); ellipse(x, y + 3, 132 * s, 24 * s, '#7a6244', 0);
  g.save(); g.translate(x + 105 * s, y); g.scale(1, 0.34); g.rotate(-Math.PI / 2); infected(-30 * s, 0, 0.75 * s, { ...o, pose: 'stand', poseOver: { arms: [[[-40, 30], [-90, 50]], [[40, 30], [90, 50]]], legs: [[[-30, -60], [-60, -4]], [[30, -60], [60, -4]]] }, noShadow: 1 }); g.restore(); };
const star = (x, y, t) => { g.save(); g.translate(x, y); g.rotate(t * 3); poly([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const r = i % 2 ? 6 : 15, b = i * Math.PI / 5; return [Math.cos(b) * r, Math.sin(b) * r]; }), '#f2d45a', 2); g.restore(); };
motionShot({ cam: { z0: 1.04, z1: 1.09, F: [960, 680], P: [0, -10] }, layers: [
  { name: 'far', depth: 0.25, draw: penFar },
  { name: 'pen', depth: 0.55, draw() { penGround(); flat(560, 820, 1.1, INF[1]); flat(1330, 700, 0.9, INF[4]); flat(700, 610, 0.7, INF[6]); flat(1180, 880, 1.2, INF[2]); } },
  { name: 'crowd', depth: 0.6, live: t => { if (t < T) penCrowd(t, 14); } },
  { name: 'lights', depth: 0.55, live: penAlarm },
  { name: 'drop', depth: 0.62, live: t => { const p = Math.min(1, t / T), y = 120 + (CYL - 120) * p * p;
      if (t < T) { chain([960, -60], [960, -10 - 200 * (1 - p)]); magnet(960, -10 - 200 * (1 - p), 90); carEnd(960, y, 290, '#5e6a72'); return; }
      for (const [dx, side, o] of [[-125, -1, INF[0]], [-75, -1, INF[3]], [80, 1, INF[5]], [130, 1, INF[7]]]) { const a = [960 + dx, CYL - 6], b = [960 + dx + side * 70, CYL + 30];
        line([a, b], 18, INK); line([a, b], 11, o.pants || '#4a4a52'); ellipse(b[0] + side * 8, b[1] + 2, 20, 11, o.shoes || '#2a2624', 2.2); }
      for (const [dx, side] of [[-100, -1], [110, 1]]) { const a = [960 + dx, CYL - 20], b = [960 + dx + side * 60, CYL + 10]; line([a, b], 14, INK); line([a, b], 8, '#7b2f2a'); circle(b[0], b[1] + 3, 11, '#9aa58c', 2.2); }
      carEnd(960, CYL, 290, '#5e6a72'); dustBurst(t, 960, CYL - 20, T, 2.2);
      for (let k = 0; k < 4; k++) { const b = t * 2 + k * Math.PI / 2; star(960 + Math.cos(b) * 230, CYL - 260 + Math.sin(b) * 26, t); } } },
  { name: 'top', depth: 1.2, draw: penWallTop },
], grade: overcast });"""},
}
