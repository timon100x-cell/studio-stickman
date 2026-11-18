"""Extra detail layers per Scrapyard shot (Nov 18 2026, timon: "add more detail, images feel a bit empty").

DETAILS[name] is JS: one or more objects {after: '<layer name>', draw() {...} | live: t => ..., depth?}.
lib.js inserts each one right after the named layer (same depth unless given), so foreground junk sits
behind the people and sky birds sit behind the hills. The shot bodies in shots_b*.py stay untouched.
Shared backgrounds got their own detail in lib.js (street gardens, worn road, gate yard, office yard).
"""
# common bits
CROWS = "{ after: '%s', depth: 0.12, live: t => crows(t, %d, %d) }"
STREET_PAPER = "{ after: 'road', live: t => { blowingPaper(t, 300, 900, 70, 1); blowingPaper(t, 1400, 830, 55, 0.8, 2); } }"

def crows(after, sd=3, n=4):
    return CROWS % (after, sd, n)

DETAILS = {
    # ---- batch 1 ----
    "fence_runner": ",\n".join([crows('far', 3, 3), STREET_PAPER]),
    "chasers_arm": ",\n".join([crows('far', 5, 3), STREET_PAPER, "{ after: 'road', draw() { suitcase(1700, 1000, 1.3); } }"]),
    "street_trip": ",\n".join([crows('far', 7, 3), STREET_PAPER, "{ after: 'road', draw() { suitcase(1750, 1000, 1.2); canLying(1000, 930, 1.2); } }"]),
    "street_bite": ",\n".join([crows('far', 9, 4), STREET_PAPER]),
    "heads_turn": ",\n".join([crows('far', 11, 4), STREET_PAPER]),
    "fence_dawn": crows('far', 13, 3),
    "yard_sign_sunny": ",\n".join([crows('sky', 15, 3),
        "{ after: 'yard', draw() { junk(91, 14, 0, W, 650, 790, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'pallet', 'tyreUp', 'oil'], [[880, 1260, 600, 800]], 1.3); tyreHeap(1700, 760, 6); drum(1540, 770, 22, '#3c5a7a'); drum(1590, 776, 22, '#8a2f22'); } }",
        "{ after: 'fence', draw() { withSeed(92, () => { for (let i = 0; i < 9; i++) roadCrack(rr(0, W - 80), rr(950, 1050), 1.3); for (let x = 0; x < W; x += 60) weedTuft(x + rr(0, 30), 905, 0.8); pothole(600, 1040, 1.4); }); } }"]),
    "steff_reaction": "{ after: 'body', draw() { hazardStripe(-10, 990, 1940, 44); label(1590, 130, 230, 60, 'HOLLIS  03', '#efe9d8', '#1d1d1d', 28); label(1590, 640, 230, 84, 'CAUTION', '#e8b923', '#1d1d1d', 32); label(1590, 750, 230, 56, 'KEEP CLEAR OF BOOM', '#efe9d8', '#8a2a22', 15); label(110, 420, 200, 80, '⚠  360°', '#e8b923', '#1d1d1d', 30); } }",
    "pa_speaker": ",\n".join([crows('sky', 17, 5),
        "{ after: 'sky', depth: 0.4, draw() { for (const [a, b, sag] of [[[960, 420], [-20, 520], 60], [[960, 420], [1940, 470], 50], [[960, 440], [1940, 560], 70]]) { g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, ...b); g.lineWidth = 2.4; g.strokeStyle = '#2a2624'; g.stroke(); } line([[1700, 1080], [1700, 560]], 10, '#6b5038'); line([[1650, 590], [1750, 590]], 7, '#6b5038'); for (const [x, h] of [[60, 260], [170, 340], [1840, 300], [1520, 200]]) pine(x, 1120, h, '#35503d'); } }"]),
    "walker_turn": crows('far', 19, 3),
    "boom_swing": crows('far', 21, 3),
    "magnet_drop": ",\n".join([crows('far', 23, 3),
        "{ after: 'mid', draw() { junk(93, 12, 0, W, 800, 900, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'pallet', 'tyreUp', 'jerry'], [[100, 620, 760, 920], [680, 1260, 760, 960], [1380, 1900, 760, 960]], 1.2); } }"]),
    "splashed_zombie": ",\n".join([crows('far', 25, 3),
        "{ after: 'mid', draw() { junk(94, 12, 0, W, 800, 900, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'pallet', 'tyreUp', 'jerry'], [[60, 520, 760, 940], [1260, 1580, 760, 900], [1340, 1900, 760, 960]], 1.2); } }"]),
    "yard_wide": crows('far', 27, 3),
    "gate_close": crows('far', 29, 3),
    "office_key": "{ after: 'door', draw() { label(1180, 90, 300, 70, 'OFFICE  ·  STAFF ONLY', '#e9e2cc', '#8a2a22', 22); switchPlate(1560, 520, 1.6); wallCrack(260, 640, 1.6); g.save(); g.globalAlpha = 0.4; for (let k = 0; k < 9; k++) line([[900 + k * 9, 560 + (k % 3) * 8], [960 + k * 11, 600 + (k % 4) * 10]], 1.4, '#3a3632'); g.restore(); poster(1340, 700, 220, 300, 'safety', 0.03); } }",
    "handset_floor": "{ after: 'floor', draw() { paper(560, 720, 2.4, 0.4); paper(760, 820, 2, -0.6); paper(1180, 860, 2.2, 0.9); g.save(); g.globalAlpha = 0.75; ellipse(420, 600, 220, 60, '#5a3a22', 0); g.restore(); g.save(); g.translate(330, 520); g.rotate(-1.4); box(-60, -50, 120, 100, '#f1efe6', 3, 14); box(56, -24, 34, 50, 'rgba(0,0,0,0)', 9, 14); ellipse(0, -50, 60, 14, '#5a3a22', 2.4); g.restore(); g.beginPath(); g.moveTo(-20, 980); g.bezierCurveTo(500, 900, 900, 1060, 1940, 930); g.lineWidth = 12; g.strokeStyle = '#1f1f20'; g.stroke(); line([[1600, 700], [1660, 640]], 6, '#2c5aa0'); } }",
    "blood_drops": "{ after: 'door', draw() { label(340, 260, 220, 56, 'STORAGE', '#e9e2cc', '#1d1d1d', 26); extinguisher(1650, 760, 1.6); poster(40, 220, 180, 250, 'safety', -0.03); switchPlate(1430, 420, 1.4); paper(1300, 960, 2, 0.3); paper(300, 1000, 1.8, -0.5); } }",
    # ---- batch 2 ----
    "wall_stack": ",\n".join([crows('far', 31, 3),
        "{ after: 'ground', draw() { junk(95, 16, 0, W, 760, 1060, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'pallet', 'tyreUp', 'rebar', 'oil'], [[0, 260, 760, 1080], [760, 1160, 700, 860]], 1.3); } }"]),
    "wall_corner": crows('far', 33, 3),
    "fence_more": ",\n".join([crows('sky', 35, 3),
        "{ after: 'road', live: t => { withSeed(96, () => { for (let i = 0; i < 10; i++) roadCrack(rr(0, W - 80), rr(930, 1060), 1.4); }); pothole(1300, 1040, 1.4); blowingPaper(t, 500, 1040, 80, 1.3); } }"]),
    "vending_glass": "{ after: 'room', live: t => { wallClock(270, 190, 50, t); } }, { after: 'room', draw() { poster(1660, 160, 190, 250, 'notice', 0.02); trashBin(1300, 1010, 1.5, false, '#4a4f55'); paper(380, 1000, 2.2, 0.3); canLying(1450, 1040, 1.6); line([[1270, 940], [1330, 960], [1340, 905]], 6, '#1f1f20'); switchPlate(1330, 870, 1.2); } }",
    "toilet_tank": "{ after: 'room', draw() { wallPipe(-20, 1940, 1010, 14); label(820, 220, 260, 60, 'WASH YOUR HANDS', '#efe9d8', '#2c5aa0', 20); circle(1500, 640, 26, '#f4f1e8', 2.4); box(1494, 640, 12, 44, '#ddd', 1.6, 2); bucket(260, 1060, 2.2, '#c8402f'); line([[300, 1000], [380, 560]], 9, '#8a6438'); box(340, 1040, 130, 18, '#6b6862', 2, 3); } }",
    "sky_clouds": ",\n".join([crows('sky', 37, 6),
        "{ after: 'land', draw() { junk(97, 14, 0, W, 760, 1000, ['oil', 'tyre', 'pipe', 'sheet', 'weed', 'pallet', 'tyreUp', 'rebar', 'oil', 'puddle'], [[160, 560, 840, 1000], [1060, 1360, 800, 1000]], 1.2); } }"]),
    "rain_cut": ",\n".join([crows('bg', 39, 3),
        "{ after: 'bg', draw() { junk(98, 9, 0, W, 930, 1070, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'can', 'bucket'], [[0, 680, 600, 1080], [940, 1720, 600, 1080]], 1); } }"]),
    "mont_rain_gutter": crows('bg', 41, 3),
    "black_water": "{ after: 'bg', draw() { puddle(1650, 1040, 1.6); puddle(900, 1060, 1.2); weedTuft(1820, 990, 1); } }",
    "welder_start": ",\n".join([crows('bg', 43, 3),
        "{ after: 'bg', draw() { junk(99, 9, 0, W, 930, 1070, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'can', 'jerry'], [[820, 1760, 600, 1080]], 1); } }"]),
    "mont_office_measure": "{ after: 'plate', draw() { line([[1300, 300], [1300, 980]], 3, 'rgba(255,255,255,.55)'); line([[330, 420], [1700, 400]], 3, 'rgba(255,255,255,.5)'); for (const [x, y] of [[260, 1040], [1820, 260], [1780, 1030], [140, 200]]) { circle(x, y, 9, '#8c9196', 2); circle(x + 26, y + 8, 6, '#8c9196', 1.6); } g.save(); g.translate(1480, 1020); g.rotate(-0.3); box(0, -8, 120, 16, '#efe9d8', 1.8, 3); g.restore(); g.save(); g.translate(1700, 120); g.rotate(0.4); box(-60, -40, 120, 80, '#a0662a', 2.4, 20); box(-90, -30, 40, 50, '#a0662a', 2.2, 14); g.restore(); } }",
    "office_weld": ",\n".join([crows('bg', 45, 3), "{ after: 'bg', draw() { weedTuft(60, 1060, 1.2); canLying(300, 1060, 1.4); oilStain(1500, 1050, 1.2); } }"]),
    "mont_office_spikes": crows('bg', 47, 3),
    "hatch_look": ",\n".join([crows('sky', 49, 4),
        "{ after: 'wall', draw() { g.save(); g.globalAlpha = 0.35; for (let k = 0; k < 7; k++) line([[480 + k * 26, 790 + (k % 3) * 6], [470 + k * 27, 1080]], 6, '#7a3a1c'); g.restore(); line([[1840, 330], [1840, 1080]], 18, INK); line([[1840, 330], [1840, 1080]], 13, '#8c9196'); label(1300, 700, 280, 70, 'NO ENTRY', '#efe9d8', '#9a2a22', 30); } }"]),
    # ---- batch 3 ----
    "weld_sparks": crows('far', 51, 3),
    "plates_done": crows('bg', 53, 3),
    "wall_gap": "{ after: 'far', draw() { junk(101, 14, 0, W, 900, 1060, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'pallet', 'rebar'], [[760, 1140, 760, 1080], [1180, 1620, 820, 1080]], 1.3); } }",
    "gap_fix": ",\n".join([crows('far', 55, 3),
        "{ after: 'ground', draw() { junk(102, 16, 0, W, 760, 1060, ['oil', 'tyre', 'pipe', 'hubcap', 'cinder', 'sheet', 'weed', 'pallet', 'tyreUp', 'rebar', 'oil'], [[0, 260, 760, 1080], [1460, 1920, 900, 1080]], 1.3); } }"]),
    "unlock_night": "{ after: 'room', live: t => { wallClock(270, 120, 50, t); } }, { after: 'room', draw() { trashBin(1300, 1010, 1.5, false, '#4a4f55'); paper(380, 1000, 2.2, 0.3); canLying(1450, 1040, 1.6); } }",
    "chopper_high": ",\n".join([crows('sky', 57, 3), "{ after: 'heli', depth: 0.8, draw() { ventBox(470, 860, 1.4); aerial(1100, 840, 1.3); ventBox(1500, 830, 1); } }"]),
    "chopper_watch": crows('sky', 59, 2),
    "truck_cage": "{ after: 'bg', draw() { junk(103, 8, 0, 1150, 960, 1075, ['oil', 'hubcap', 'can', 'pipe', 'weed', 'cinder', 'jerry'], [], 1); } }",
    "truck_blade": "{ after: 'bg', draw() { oilStain(500, 1060, 1.4); canLying(1750, 1060, 1.3); weedTuft(1880, 1040, 1); } }",
    "can_last": "{ after: 'room', draw() { poster(140, 90, 210, 270, 'calendar', -0.02); } }, { after: 'table', live: t => { candle(t, 260, 1010, 1.8); } }, { after: 'table', draw() { g.save(); g.translate(1450, 1000); g.rotate(-1.5); box(-40, -110, 80, 110, '#b8bcc0', 2.4, 4); g.restore(); box(1560, 860, 90, 120, '#b8bcc0', 2.4, 4); line([[1560, 900], [1650, 900]], 2, '#8c9196'); paper(800, 1040, 2.2, 0.4); } }",
    "truck_done": crows('bg', 61, 3),
    "plough_splat": crows('sky', 63, 3),
    "crane_gate": crows('far', 65, 3),
    # ---- batch 4 ----
    "store_inside": "{ after: 'store', draw() { for (const [x, t] of [[160, 'AISLE 3  ·  CANNED'], [720, 'AISLE 4  ·  RICE / PASTA']]) { line([[x + 60, 0], [x + 60, 80]], 2, '#5a5e62'); line([[x + 240, 0], [x + 240, 80]], 2, '#5a5e62'); label(x, 80, 300, 44, t, '#2c5aa0', '#fff', 17); } label(1360, 300, 160, 110, 'SALE', '#e8c13a', '#c0392b', 40); poster(1540, 280, 150, 190, 'notice', 0.03); junk(104, 12, 0, W, 800, 1070, ['can', 'can', 'paper', 'paper', 'oil'], [[400, 680, 600, 1080], [720, 1220, 640, 1080]], 2.4); } }",
    "checkout_grab": "{ after: 'store', draw() { poster(260, 330, 170, 220, 'notice', -0.08); label(560, 250, 240, 70, 'OPEN 7-22', '#c0392b', '#fff', 26); junk(105, 10, 0, W, 900, 1075, ['can', 'paper', 'paper', 'can'], [[1100, 1600, 800, 1080]], 2.4); } }",
    "truck_cab": "{ after: 'cab', draw() { g.save(); g.translate(260, 900); g.rotate(-0.2); box(0, 0, 180, 130, '#e8dfc0', 2, 2); line([[20, 40], [160, 30], [120, 100]], 3, '#c84a3a'); line([[60, 0], [70, 130]], 2, '#7a9ab0'); g.restore(); g.save(); g.translate(500, 1010); g.rotate(-1.4); box(-20, -80, 40, 80, '#a8d0e0', 2, 6); box(-10, -96, 20, 16, '#2c5aa0', 1.6, 2); g.restore(); } }",
    "convoy_bridge": crows('far', 67, 3),
    "convoy_slow": crows('far', 69, 3),
    "convoy_jump": crows('far', 71, 4),
    "convoy_leave": crows('far', 73, 3),
    "traps_rebar": "{ after: 'ground', draw() { toolbox(200, 470, 2); bucket(1650, 470, 2.4, '#8a8f94'); for (let k = 0; k < 5; k++) line([[1610 + k * 12, 380], [1620 + k * 14, 200]], 7, '#7b4528'); bolts(106, 9, 520, 1500, 180, 500, 1.6); g.save(); g.translate(1500, 1050); g.rotate(-0.2); box(-60, -30, 120, 40, '#a0662a', 2.4, 14); g.restore(); } }",
    "mont_traps_dig": "{ after: 'bg', draw() { junk(107, 8, 0, W, 900, 1070, ['oil', 'hubcap', 'pipe', 'weed', 'cinder', 'tyre'], [[0, 1200, 900, 1080], [1500, 1760, 820, 1080]], 1); g.save(); g.translate(1820, 1040); g.rotate(-0.4); line([[0, 0], [-160, -40]], 8, '#8a6438'); poly([[-160, -70], [-150, -10], [-175, -40]], '#6b6862', 2); g.restore(); } }",
    "mont_traps_floor": "{ after: 'bg', draw() { junk(108, 7, 0, W, 900, 1070, ['oil', 'hubcap', 'pipe', 'weed', 'cinder', 'tyre', 'can'], [[0, 1420, 880, 1080]], 1); bolts(109, 14, 1500, 1900, 980, 1070, 1.4); } }",
    "traps_wire": "{ after: 'bg', draw() { junk(110, 9, 0, 900, 880, 1070, ['oil', 'hubcap', 'pipe', 'weed', 'cinder', 'tyre', 'can'], [[60, 220, 900, 1080]], 1.1); } }",
    "mont_zone_alarm": "{ after: 'bg', draw() { junk(111, 8, 0, 450, 880, 1070, ['oil', 'hubcap', 'pipe', 'weed', 'cinder', 'tyre', 'can'], [], 1.1); toolbox(1560, 1065, 1.1); } }",
    # ---- batch 5 ----
    "trap_reset": crows('bg', 75, 3),
    "spike_boot": "{ after: 'ground', draw() { bolts(112, 10, 60, 1880, 40, 560, 1.8); withSeed(113, () => { for (let i = 0; i < 18; i++) { const x = rr(0, W), y = rr(30, 600); ellipse(x, y, rr(6, 14), rr(4, 8), pick(['#9a968e', '#7a7064', '#b8a888']), 1.4); } }); } }",
    "engine_cough": ",\n".join([crows('far', 77, 3), "{ after: 'far', draw() { junk(114, 9, 0, W, 930, 1070, ['oil', 'tyre', 'pipe', 'hubcap', 'weed', 'cinder', 'sheet'], [[0, 620, 860, 1080], [860, 1500, 860, 1080]], 1.1); } }"]),
    "filter_fix": ",\n".join([crows('far', 79, 4), "{ after: 'far', draw() { junk(115, 12, 0, W, 940, 1070, ['oil', 'tyre', 'pipe', 'hubcap', 'weed', 'cinder', 'sheet', 'rebar'], [[780, 1720, 1020, 1080]], 1.2); } }"]),
    "run_crane": crows('bg', 81, 3),
    "corner_over": crows('bg', 83, 3),
    "traps_fire": crows('bg', 85, 3),
    "truck_plow2": crows('bg', 87, 3),
    "roof_rest": "{ after: 'sky', depth: 0.12, live: t => crows(t, 89, 6, [200, 1700, 120, 420], '#1a1012') }",
    "alarm_trip": "{ after: 'back', draw() { bolts(116, 6, 60, 1880, 700, 1050, 1.6); withSeed(117, () => { for (let i = 0; i < 16; i++) { const x = rr(0, W), y = rr(600, 1070); ellipse(x, y, rr(6, 14), rr(4, 8), pick(['#9a968e', '#7a7064', '#b8a888']), 1.4); } }); } }",
    "herd_road": crows('far', 91, 3),
    "herd_turn": crows('far', 93, 3),
}
