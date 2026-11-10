// Scrapyard (story/scrapyard on the scrapyard branch): world-sheet props + test layouts.
// Every recurring place/prop is built ONCE here, so each shot shows the same yard, crane, office and truck.
import * as THREE from 'three';
import { V, add, box, cyl, ball, seg, toon, sky, canvasTex, gravelTex, stickman, rnd, reseed, INK } from './kit.js';

const cam = (fov, pos, at, near = 0.1) => { const c = new THREE.PerspectiveCamera(fov, 16 / 9, near, 6000); c.position.set(...pos); c.lookAt(...at); return c; };
const YEL = 0xe0a91f;

// ---------- textures ----------
const rustTex = (base) => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const s = rnd(); g.fillStyle = s < 0.5 ? '#7a3f1d' : s < 0.8 ? '#5a2e17' : '#a0582a';
    g.globalAlpha = 0.25 + rnd() * 0.45; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 3 + rnd() * 14, 2 + rnd() * 8, rnd() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 0.3; g.fillStyle = '#4a2a14';
  for (let i = 0; i < 10; i++) g.fillRect(rnd() * w, 0, 1.5, h * (0.3 + rnd() * 0.7));
});
const meshTex = () => canvasTex(64, 64, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = '#3c4044'; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h);
  g.moveTo(-w / 2, h / 2); g.lineTo(w / 2, -h / 2); g.moveTo(w / 2, h * 1.5); g.lineTo(w * 1.5, h / 2); g.stroke();
}, [1, 1]);
const plateTex = (base = '#5d6166') => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.globalAlpha = 0.15 + rnd() * 0.3; g.fillStyle = rnd() < 0.5 ? '#7a4a2a' : '#3e4246';
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 10, 2 + rnd() * 6, 0, 0, 7); g.fill(); }
  g.globalAlpha = 0.9; g.strokeStyle = '#2b2d30'; g.lineWidth = 3; g.setLineDash([3, 2]); g.strokeRect(3, 3, w - 6, h - 6);
});
const CAR_COLS = ['#8a3a2a', '#4d6070', '#5f6b4a', '#b7a98a', '#6a5a72', '#9a7b3a', '#3f4a52', '#7d2f2a'];

// ---------- props ----------
export function rustyCar(parent, pos, o = {}) {
  const c = new THREE.Group(); c.position.set(...pos); c.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); parent.add(c);
  const col = o.color ?? CAR_COLS[Math.floor(rnd() * CAR_COLS.length)];
  const body = toon(0xffffff, { map: rustTex(col) }), glass = toon(o.broken ? 0x1d2024 : 0x3a4552), tyre = toon(0x1c1c1e);
  add(c, box(1.75, 0.6, 4.4, 0.18), body, { pos: [0, 0.6, 0] });
  add(c, box(1.55, 0.55, 2.2, 0.2), body, { pos: [0, 1.15, -0.2] });
  add(c, box(1.58, 0.4, 1.9, 0.08), glass, { pos: [0, 1.17, -0.2], ink: 1 });
  if (!o.noWheels) for (const [x, z] of [[0.8, 1.35], [-0.8, 1.35], [0.8, -1.35], [-0.8, -1.35]])
    add(c, cyl(0.32, 0.32, 0.22, 20), tyre, { pos: [x, 0.32, z], rot: [0, 0, Math.PI / 2], ink: 2 });
  return c;
}
export function scrapPile(parent, pos, r = 3) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const mats = ['#6d4a32', '#5a5d60', '#7a5236', '#4b4f52'].map(c => toon(0xffffff, { map: rustTex(c) }));
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.28, d = rnd() * r, y = (1 - d / r) * r * 0.55 + rnd() * 0.3;
    const geo = rnd() < 0.6 ? box(0.4 + rnd() * 1.4, 0.15 + rnd() * 0.4, 0.3 + rnd() * 1.2, 0.04) : cyl(0.1 + rnd() * 0.3, 0.1 + rnd() * 0.3, 0.6 + rnd() * 1.2, 12);
    add(g, geo, mats[i % 4], { pos: [Math.cos(a) * d, y, Math.sin(a) * d], rot: [rnd() * 3, rnd() * 3, rnd() * 3], ink: 2 });
  }
  return g;
}
// fence along a line from a to b (2.5 m), posts every 3 m, see-through mesh
export function fence(parent, a, b, h = 2.5) {
  const A = V(...a), B = V(...b), d = new THREE.Vector3().subVectors(B, A), L = d.length();
  const post = toon(0x6a6e72);
  for (let t = 0; t <= L; t += 3) { const p = A.clone().addScaledVector(d, t / L); seg(parent, p, p.clone().setY(h), 0.05, post, 2); }
  seg(parent, A.clone().setY(h), B.clone().setY(h), 0.035, post, 2);
  const tex = meshTex(); tex.repeat.set(L / 0.12, h / 0.12);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(L, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  m.position.copy(A).addScaledVector(d, 0.5).setY(h / 2); m.rotation.y = Math.atan2(d.x, d.z) - Math.PI / 2; parent.add(m);
}
export function pineHills(parent, cx = 0, cz = -400, span = 1600) {
  const dark = toon(0x334a3a), mid = toon(0x40584a), far = toon(0x55695c);
  for (let i = 0; i < 9; i++) {
    const h = add(parent, ball(1, 24), [far, mid][i % 2], { pos: [cx + (i - 4) * span / 8 + (rnd() - 0.5) * 80, -10, cz - rnd() * 200], scale: [140 + rnd() * 90, 50 + rnd() * 40, 100], ink: 0 });
    h.castShadow = false;
  }
  for (let i = 0; i < 160; i++) {
    const x = cx + (rnd() - 0.5) * span, z = cz + 40 + rnd() * 120, s = 6 + rnd() * 8;
    add(parent, new THREE.ConeGeometry(s * 0.35, s, 7), dark, { pos: [x, s / 2 - 1, z], ink: 0 }).castShadow = false;
  }
}
export function yardGround(parent) {
  add(parent, new THREE.PlaneGeometry(2000, 2000), toon(0x6f8a4e), { rot: [-Math.PI / 2, 0, 0], ink: 0 }).castShadow = false; // grass outside
  const g = add(parent, new THREE.PlaneGeometry(90, 70), toon(0xffffff, { map: gravelTex([30, 24]) }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.03, 0], ink: 0 });
  g.material.polygonOffset = true; g.material.polygonOffsetFactor = -2; g.castShadow = false;
}

// the crane: yellow scrap material handler on tracks, small glass cab low on the body, long arm, flat round magnet on chains
export function crane(parent, pos, o = {}) {
  const c = new THREE.Group(); c.position.set(...pos); c.rotation.y = o.yaw ?? 0; parent.add(c);
  const yel = toon(YEL), dark = toon(0x2a2a2c), steel = toon(0x55585c);
  for (const x of [1.25, -1.25]) {                                   // tracks
    add(c, box(0.8, 0.9, 4.6, 0.4), dark, { pos: [x, 0.45, 0] });
    for (let z = -1.8; z <= 1.8; z += 0.6) add(c, cyl(0.28, 0.28, 0.82, 16), steel, { pos: [x, 0.45, z], rot: [0, 0, Math.PI / 2], ink: 1 });
  }
  const top = new THREE.Group(); top.position.y = 1.1; top.rotation.y = o.swing ?? 0; c.add(top);
  add(top, cyl(1.1, 1.1, 0.3, 32), dark, { pos: [0, 0.05, 0] });
  add(top, box(2.3, 1.7, 3.8, 0.25), yel, { pos: [-0.45, 1.05, -0.6] });                       // body / engine house
  add(top, box(3.1, 0.25, 1.0, 0.1), toon(0x3a3a3a), { pos: [0, 0.35, -2.55] });           // counterweight stripe
  for (let i = 0; i < 6; i++) add(top, box(0.05, 0.6, 0.6, 0.01), toon(0x3d3a33), { pos: [-1.62, 1.25, -1.6 + i * 0.25], ink: 0 }); // grille
  add(top, cyl(0.09, 0.09, 0.8, 12), dark, { pos: [0.9, 2.2, -1.6] });                     // exhaust
  // cab: front-left, low
  const cab = new THREE.Group(); cab.position.set(0.95, 1.25, 1.35); top.add(cab); c.userData.cab = cab;
  add(cab, box(1.15, 0.12, 1.3, 0.04), yel, { pos: [0, -0.45, 0] });
  add(cab, box(1.15, 0.1, 1.3, 0.04), yel, { pos: [0, 1.2, 0] });
  for (const [x, z] of [[0.55, 0.62], [-0.55, 0.62], [0.55, -0.62], [-0.55, -0.62]]) seg(cab, V(x, -0.45, z), V(x, 1.2, z), 0.04, yel, 2);
  const glass = new THREE.MeshToonMaterial({ color: o.glassColor ?? 0x9fb4c4, transparent: true, opacity: o.glassOpacity ?? 0.28, gradientMap: null, depthWrite: false });
  for (const [p, r] of [[[0, 0.38, 0.63], 0], [[0.56, 0.38, 0], Math.PI / 2], [[-0.56, 0.38, 0], Math.PI / 2], [[0, 0.38, -0.63], 0]])
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(r ? 1.2 : 1.05, 1.5), glass); m.position.set(...p); m.rotation.y = r; cab.add(m); }
  add(cab, box(0.5, 0.45, 0.5, 0.08), toon(0x2c2c2e), { pos: [0, -0.2, -0.2] });           // seat
  add(cab, box(0.5, 0.6, 0.12, 0.05), toon(0x2c2c2e), { pos: [0, 0.2, -0.45] });
  for (const x of [0.32, -0.32]) { seg(cab, V(x, -0.2, 0.2), V(x, 0.12, 0.28), 0.025, toon(0x161616), 1); add(cab, ball(0.045), toon(0x161616), { pos: [x, 0.14, 0.29], ink: 1 }); }
  add(cab, box(1.0, 0.25, 0.25, 0.05), toon(0x4a4a48), { pos: [0, -0.15, 0.48] });         // dash
  // arm: boom up from the body, stick down to the magnet
  const boomBase = V(-0.3, 1.9, 0.3), elbow = V(-0.3, o.elbowY ?? 9.5, o.reach ?? 7.5);
  seg(top, boomBase, elbow, 0.32, yel, 3);
  seg(top, V(-0.3, 1.4, 0.9), boomBase.clone().lerp(elbow, 0.4), 0.13, steel, 2);           // ram
  const tip = elbow.clone().add(V(0, -(o.stickDrop ?? 2.5), o.stickOut ?? 3.5));
  seg(top, elbow, tip, 0.24, yel, 3);
  // chains + magnet disc, hanging level
  const mY = tip.y - (o.chain ?? 2.2), mp = V(tip.x, mY, tip.z);
  for (const a of [0, 2.1, 4.2]) seg(top, tip, mp.clone().add(V(Math.cos(a) * 0.7, 0.35, Math.sin(a) * 0.7)), 0.035, toon(0x3a3a3c), 1);
  add(top, cyl(1.0, 1.0, 0.38, 40), toon(0x1e1e20), { pos: [mp.x, mp.y, mp.z] });
  add(top, cyl(0.35, 0.45, 0.25, 20), toon(0x2e2e30), { pos: [mp.x, mp.y + 0.3, mp.z] });
  c.userData.magnet = top.localToWorld ? mp : mp; c.userData.top = top;
  return c;
}

// the office: small one-storey grey flat-roofed building; armoured = plates with slots, barred door, ladder + hatch, spiked plate wall
export function office(parent, pos, o = {}) {
  const f = new THREE.Group(); f.position.set(...pos); f.rotation.y = o.yaw ?? 0; parent.add(f);
  const W = 8, D = 5, Hh = 3; const wall = toon(0x8d9194), trim = toon(0x5b5f63);
  add(f, box(W, Hh, D, 0.05), wall, { pos: [0, Hh / 2, 0] });
  add(f, box(W + 0.3, 0.2, D + 0.3, 0.04), trim, { pos: [0, Hh + 0.05, 0] });
  add(f, box(0.12, 0.12, 0.12, 0.02), trim, { pos: [W / 2 + 0.1, Hh - 0.1, D / 2] });
  seg(f, V(W / 2 + 0.15, Hh, D / 2 + 0.1), V(W / 2 + 0.15, 0.2, D / 2 + 0.1), 0.06, trim, 2); // downpipe
  const winX = [-2.6, 2.4], doorX = -0.2;
  if (!o.armour) {
    for (const x of winX) add(f, box(1.5, 1.0, 0.08, 0.02), toon(0x2f3a45), { pos: [x, 1.7, D / 2 + 0.01], ink: 2 });
    add(f, box(0.95, 2.05, 0.08, 0.02), toon(0x6c7176), { pos: [doorX, 1.03, D / 2 + 0.01], ink: 2 });
    return f;
  }
  const plate = toon(0xffffff, { map: plateTex() }), bars = toon(0x2e3134);
  for (const x of winX) {
    add(f, box(1.8, 1.3, 0.06, 0.02), plate, { pos: [x, 1.7, D / 2 + 0.05], ink: 3 });
    add(f, box(0.9, 0.08, 0.04, 0.01), toon(0x050505), { pos: [x, 1.85, D / 2 + 0.09], ink: 0 });   // look slot
  }
  for (const z of [-1.2, 1.2]) { add(f, box(0.06, 1.2, 1.4, 0.02), plate, { pos: [-W / 2 - 0.05, 1.7, z], ink: 3 });
    add(f, box(0.04, 0.08, 0.7, 0.01), toon(0x050505), { pos: [-W / 2 - 0.09, 1.85, z], ink: 0 }); }
  add(f, box(1.0, 2.1, 0.06, 0.02), toon(0x3a3e42), { pos: [doorX, 1.05, D / 2 + 0.02], ink: 2 });
  for (let x = -0.4; x <= 0.41; x += 0.16) seg(f, V(doorX + x, 0.05, D / 2 + 0.12), V(doorX + x, 2.1, D / 2 + 0.12), 0.022, bars, 1);
  for (const y of [0.3, 1.05, 1.85]) seg(f, V(doorX - 0.48, y, D / 2 + 0.12), V(doorX + 0.48, y, D / 2 + 0.12), 0.025, bars, 1);
  // ladder up the right side to the roof hatch
  const lx = W / 2 + 0.08;
  for (const z of [-0.95, -0.55]) seg(f, V(lx, 0, z), V(lx, Hh + 0.9, z), 0.025, toon(0x8e9398), 1);
  for (let y = 0.3; y < Hh + 0.8; y += 0.3) seg(f, V(lx, y, -0.95), V(lx, y, -0.55), 0.015, toon(0x8e9398), 1);
  add(f, box(0.9, 0.18, 0.9, 0.03), toon(0x4c5054), { pos: [W / 2 - 0.8, Hh + 0.2, -0.75] });
  // the 1 m spiked plate wall all around, mismatched plates leaning on the walls
  const ring = [];
  for (let x = -W / 2 + 0.6; x < W / 2; x += 1.2) { ring.push([x, D / 2 + 0.55, 0]); ring.push([x, -D / 2 - 0.55, Math.PI]); }
  for (let z = -D / 2 + 0.6; z < D / 2; z += 1.2) { ring.push([-W / 2 - 0.55, z, -Math.PI / 2]); ring.push([W / 2 + 0.55, z, Math.PI / 2]); }
  const cols = ['#5d6166', '#6b5a48', '#4f5459', '#6e6a60', '#5a4a3e'];
  for (const [x, z, r] of ring) {
    if (Math.abs(x - doorX) < 0.7 && z > 0) continue;              // gap in front of the door
    const pm = toon(0xffffff, { map: plateTex(cols[Math.floor(rnd() * cols.length)]) });
    const pl = add(f, box(1.15 + rnd() * 0.15, 0.95 + rnd() * 0.15, 0.06, 0.01), pm, { pos: [x, 0.5, z], ink: 2 });
    pl.rotation.set(-0.12, r, (rnd() - 0.5) * 0.06, 'YXZ');
    for (let k = -0.4; k <= 0.41; k += 0.2) add(pl, new THREE.ConeGeometry(0.03, 0.2, 6), toon(0x9a9ea2), { pos: [k, 0.56, 0], ink: 1 });
  }
  return f;
}

// the zombie mobile: dark grey heavy-duty crew-cab pickup, plough, slatted plates, roof lamps, ladder, spare tyres
export function zombieMobile(parent, pos, yaw = 0) {
  const t = new THREE.Group(); t.position.set(...pos); t.rotation.y = yaw; parent.add(t);
  const body = toon(0x4d5157), plate = toon(0xffffff, { map: plateTex('#55595e') }), tyre = toon(0x19191b), steel = toon(0x6e7377), blk = toon(0x101012);
  add(t, box(2.15, 0.95, 6.3, 0.15), body, { pos: [0, 1.25, 0] });
  add(t, box(2.05, 0.95, 2.9, 0.18), body, { pos: [0, 2.15, 0.45] });
  add(t, box(2.1, 0.75, 0.6, 0.12), body, { pos: [0, 1.6, 2.6] });                // hood bump
  for (const [x, z] of [[1.0, 2.1], [-1.0, 2.1], [1.0, -2.0], [-1.0, -2.0]]) {
    add(t, cyl(0.62, 0.62, 0.45, 30), tyre, { pos: [x, 0.62, z], rot: [0, 0, Math.PI / 2] });
    add(t, cyl(0.3, 0.3, 0.47, 16), steel, { pos: [x, 0.62, z], rot: [0, 0, Math.PI / 2], ink: 1 });
    add(t, box(0.35, 0.08, 1.5, 0.02), plate, { pos: [x * 1.08, 1.35, z], ink: 2 });  // plates over the arches
  }
  // slatted plates over windows: windshield + sides
  const slats = (grp, w, h) => { add(grp, box(w, h, 0.05, 0.02), plate, { ink: 2 });
    for (let y = -h / 2 + 0.1; y < h / 2 - 0.05; y += 0.16) add(grp, box(w * 0.86, 0.035, 0.03, 0.005), blk, { pos: [0, y, 0.03], ink: 0 }); };
  const ws = new THREE.Group(); ws.position.set(0, 2.2, 1.92); ws.rotation.x = -0.32; t.add(ws); slats(ws, 1.85, 0.75);
  for (const s of [1, -1]) for (const z of [1.1, -0.15]) { const g = new THREE.Group(); g.position.set(s * 1.04, 2.2, z); g.rotation.y = s * Math.PI / 2; t.add(g); slats(g, 1.1, 0.62); }
  // dent in the driver door (left side)
  add(t, ball(0.35, 16), toon(0x3a3d42), { pos: [1.02, 1.35, 1.0], scale: [0.12, 0.6, 1], ink: 0 });
  // plough: wide angled blade on chains
  const pl = new THREE.Group(); pl.position.set(0, 0.85, 3.75); pl.rotation.x = 0.3; t.add(pl);
  add(pl, box(2.9, 1.0, 0.12, 0.03), toon(0xffffff, { map: plateTex('#6a6d70') }), { rot: [0, 0, 0] });
  add(pl, box(2.9, 0.12, 0.25, 0.02), toon(0x4a4d50), { pos: [0, -0.5, 0.06] });
  for (const x of [0.8, -0.8]) { seg(t, V(x, 1.55, 3.15), V(x, 1.15, 3.6), 0.04, toon(0x2b2b2d), 1); seg(t, V(x, 0.9, 3.15), V(x, 0.75, 3.62), 0.06, steel, 2); }
  // roof rack + lamps
  add(t, box(1.9, 0.08, 0.12, 0.02), steel, { pos: [0, 2.75, 1.55], ink: 2 });
  for (let x = -0.75; x <= 0.76; x += 0.3) add(t, cyl(0.1, 0.1, 0.12, 16), toon(0xf6f1dc, { emissive: 0x3a3424 }), { pos: [x, 2.82, 1.6], rot: [Math.PI / 2, 0, 0], ink: 2 });
  // bed: ladder on the side, spare tyres
  for (const z of [-0.9, -3.0]) seg(t, V(-1.12, 1.75, z), V(-1.12, 1.75, z), 0.01, steel, 0);
  for (const y of [1.55, 2.05]) seg(t, V(-1.13, y, -0.9), V(-1.13, y, -3.0), 0.03, steel, 1);
  for (let z = -1.1; z > -3.0; z -= 0.3) seg(t, V(-1.13, 1.55, z), V(-1.13, 2.05, z), 0.02, steel, 1);
  add(t, cyl(0.55, 0.55, 0.3, 26), tyre, { pos: [0.25, 1.9, -1.7], rot: [0.15, 0, 0.1] });
  add(t, cyl(0.55, 0.55, 0.3, 26), tyre, { pos: [-0.2, 2.2, -1.9], rot: [-0.1, 0, -0.08] });
  return t;
}

// a car wall: rusty cars stacked two high along a line, staggered like bricks
export function carWall(parent, a, b) {
  const A = V(...a), B = V(...b), d = new THREE.Vector3().subVectors(B, A), L = d.length(), yaw = Math.atan2(d.x, d.z);
  for (let t = 2.3; t < L; t += 4.6) { const p = A.clone().addScaledVector(d, t / L); rustyCar(parent, [p.x, 0, p.z], { ry: yaw + (rnd() - 0.5) * 0.08 }); }
  for (let t = 4.6; t < L - 1.5; t += 4.6) { const p = A.clone().addScaledVector(d, t / L); rustyCar(parent, [p.x, 1.48, p.z], { ry: yaw + (rnd() - 0.5) * 0.15, rz: (rnd() - 0.5) * 0.08, noWheels: rnd() < 0.5 }); }
}

const dayYard = (scene, o = {}) => {
  scene.fog = new THREE.Fog(o.fog ?? 0xd2cdbd, 60, 900);
  sky(scene, { top: 0x7d9ab8, horizon: 0xd9d6c8, low: 0xbdb8a4, sun: [0.4, 0.8, 0.3], glow: 0.4, disc: 0 });
  scene.add(new THREE.HemisphereLight(0xcdd6e2, 0x7c6e58, 1.25));
  const s = new THREE.DirectionalLight(0xfff0d6, 2.4); s.position.set(30, 50, 25); s.castShadow = true;
  s.shadow.mapSize.set(4096, 4096); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.05;
  Object.assign(s.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 200 }); s.shadow.camera.updateProjectionMatrix();
  scene.add(s);
  yardGround(scene); pineHills(scene, 0, -260, 1400);
};
// the yard layout (shared by every yard shot): fence square 80 x 60, gate on the south (+z) side, office NW corner
const yardSet = (scene, o = {}) => {
  const X = 40, Z = 30;
  fence(scene, [-X, 0, -Z], [X, 0, -Z]); fence(scene, [-X, 0, -Z], [-X, 0, Z]); fence(scene, [X, 0, -Z], [X, 0, Z]);
  fence(scene, [-X, 0, Z], [-6, 0, Z]); fence(scene, [6, 0, Z], [X, 0, Z]);
  if (o.wall) { carWall(scene, [-X + 2, 0, -Z + 1.2], [X - 2, 0, -Z + 1.2]); carWall(scene, [-X + 1.2, 0, -Z + 2], [-X + 1.2, 0, Z - 2]); }
  else for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) rustyCar(scene, [-30 + k * 8.5 + (rnd() - 0.5), 0, -22 + i * 6], { ry: Math.PI / 2 + (rnd() - 0.5) * 0.3 });
  scrapPile(scene, [26, 0, -4], 4); if (!o.noPiles) scrapPile(scene, [-22, 0, 8], 3.5);
  office(scene, [-30, 0, 16], { armour: o.armour, yaw: Math.PI / 2 });
};

export const SHOTS = {
  // the hook shot: low wide from the gravel, a red sedan swinging through the air on the magnet, Steff a silhouette in the cab
  magnet_swing() {
    reseed(21);
    const scene = new THREE.Scene(); dayYard(scene); yardSet(scene);
    const cr = crane(scene, [4, 0, 4], { yaw: -0.5, swing: 0.95, elbowY: 9, reach: 6.5, stickDrop: 1.5, stickOut: 3.2, chain: 2.0,
      glassColor: 0x6f8496, glassOpacity: 0.55 });
    const steff = stickman({ outfit: 'cowboy', pose: 'sit', joints: { lha: [0.3, 0.75, 0.42], rha: [-0.3, 0.75, 0.42] } });
    steff.position.set(0, -0.5, -0.15); steff.scale.setScalar(0.92); cr.userData.cab.add(steff);
    // red sedan stuck flat under the magnet, swinging (tilted)
    const top = cr.userData.top, m = new THREE.Vector3(-0.3, 9 - 1.5 - 2.0, 6.5 + 3.2);
    const car = rustyCar(top, [m.x, m.y - 1.62, m.z], { color: '#9a2f24', rz: 0.12, rx: 0.08 }); void car;
    const camera = cam(60, [-6, 0.8, 16.5], [4, 5.2, 4], 0.2);
    return { scene, camera, opts: { shadows: true, grade: '#d8b48a', gradeAlpha: 0.28, vig: '80,70,70' } };
  },

  // seen from outside through the cab glass: Steff at the joysticks, looking up surprised
  steff_reaction() {
    reseed(8);
    const scene = new THREE.Scene(); dayYard(scene); yardSet(scene);
    const cr = crane(scene, [0, 0, 0], { yaw: 0, glassColor: 0xbfd2e0, glassOpacity: 0.16 });
    const steff = stickman({ outfit: 'cowboy', pose: 'sit', face: 'surprised', look: [0.05, 0.22],
      joints: { lel: [0.22, 0.78, 0.18], lha: [0.3, 0.68, 0.42], rel: [-0.22, 0.78, 0.18], rha: [-0.3, 0.68, 0.42] } });
    steff.position.set(0, -0.5, -0.15); cr.userData.cab.add(steff);
    // cab is at top(0,1.1,0) + (0.85,1.25,1.35); look in from just in front of the glass
    const camera = cam(38, [1.1, 2.7, 5.0], [0.95, 2.5, 1.35], 0.2);
    return { scene, camera, opts: { shadows: true, grade: '#d8b48a', gradeAlpha: 0.25, vig: '70,60,64' } };
  },

  // the storage room: Dwayne on the floor behind the shelves, pipe wrench, towel on his left forearm; one bare bulb
  dwayne_found() {
    reseed(31);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x121212); scene.fog = new THREE.Fog(0x141414, 4, 12);
    scene.add(new THREE.HemisphereLight(0x5a5e66, 0x2a241e, 0.45));
    const bulb = new THREE.PointLight(0xffd59a, 9, 9, 1.6); bulb.position.set(0.3, 2.45, -0.4); scene.add(bulb);
    add(scene, ball(0.06), toon(0xfff3d0, { emissive: 0xffe2a0, emissiveIntensity: 2 }), { pos: [0.3, 2.5, -0.4], ink: 1 });
    seg(scene, V(0.3, 2.56, -0.4), V(0.3, 3.0, -0.4), 0.008, toon(INK), 0);
    const wallM = toon(0x7d8085, { side: THREE.BackSide });
    add(scene, box(5, 3, 5, 0.02), wallM, { pos: [0, 1.5, -0.5], ink: 0 });
    add(scene, new THREE.PlaneGeometry(5, 5), toon(0x6a6c6e), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.01, -0.5], ink: 0 });
    // shelves
    const shelf = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
      const st = toon(0x6e7378);
      for (const [px, pz] of [[-0.9, 0.25], [0.9, 0.25], [-0.9, -0.25], [0.9, -0.25]]) seg(g, V(px, 0, pz), V(px, 2.1, pz), 0.025, st, 2);
      for (const y of [0.15, 0.7, 1.25, 1.8]) {
        add(g, box(1.85, 0.04, 0.52, 0.01), st, { pos: [0, y, 0], ink: 2 });
        for (let k = -0.75; k < 0.8; k += 0.3 + rnd() * 0.15) {
          const r = rnd();
          if (r < 0.5) add(g, box(0.22 + rnd() * 0.1, 0.18 + rnd() * 0.15, 0.3, 0.02), toon([0xa2835a, 0x8c7350, 0xb39468][Math.floor(rnd() * 3)]), { pos: [k, y + 0.13, 0], ink: 2 });
          else if (r < 0.8) add(g, cyl(0.08, 0.08, 0.18, 14), toon([0x9a3a2a, 0x3b5a7a, 0xd0c8b0][Math.floor(rnd() * 3)]), { pos: [k, y + 0.11, 0.05], ink: 2 });
          else add(g, new THREE.TorusGeometry(0.1, 0.025, 6, 14), toon(0x55585c), { pos: [k, y + 0.12, 0], rot: [0.3, 0.5, 0], ink: 1 });
        } }
      return g; };
    shelf(-1.4, -1.6, 0.0); shelf(1.3, -2.0, 0.1); shelf(-1.6, 0.6, 1.45);
    // green tarp over the big shape at the back
    add(scene, ball(1, 20), toon(0x3d5a3a), { pos: [1.4, 0.35, -2.6], scale: [0.85, 0.75, 0.55] });
    // Dwayne on the floor, back to the wall, knees up; wrench in his right hand, towel on his left forearm
    const dw = stickman({ outfit: 'dwayne', pose: 'sit', skin: 0xcfd2cc, look: [0.15, -0.05],
      joints: { hip: [0, 0.18, 0], neck: [0, 0.68, -0.08], head: [0, 0.88, -0.06], lsh: [0.11, 0.62, -0.07], rsh: [-0.11, 0.62, -0.07],
        lkn: [0.14, 0.52, 0.32], rkn: [-0.14, 0.45, 0.36], lft: [0.14, 0.05, 0.6], rft: [-0.16, 0.05, 0.66],
        lel: [0.27, 0.44, 0.12], lha: [0.1, 0.62, 0.5], rel: [-0.26, 0.3, 0.06], rha: [-0.36, 0.1, 0.3] } });
    dw.position.set(-0.2, 0, -0.9); dw.rotation.y = 0.35; scene.add(dw);
    seg(dw, V(0.23, 0.48, 0.21), V(0.13, 0.59, 0.44), 0.062, toon(0xf2efe8), 3);                // white towel
    add(dw, ball(0.05, 12), toon(0x8a1d1d), { pos: [0.19, 0.555, 0.33], scale: [1.3, 0.7, 1.2], ink: 0 }); // soaked red
    add(dw, ball(0.04, 12), toon(0x8a1d1d), { pos: [0.15, 0.6, 0.41], scale: [1, 0.8, 1.2], ink: 0 });
    const wr = new THREE.Group(); wr.position.set(-0.36, 0.1, 0.3); wr.rotation.set(0.2, 0.4, -0.9); dw.add(wr);         // pipe wrench
    add(wr, cyl(0.022, 0.022, 0.55, 10), toon(0xa8302a), { pos: [0, 0.2, 0], ink: 2 });
    add(wr, box(0.06, 0.12, 0.05, 0.01), toon(0x6b6e72), { pos: [0, 0.5, 0], ink: 2 });
    add(wr, box(0.1, 0.03, 0.05, 0.01), toon(0x6b6e72), { pos: [0.03, 0.56, 0], ink: 1 });
    const camera = cam(52, [0.55, 0.75, 2.6], [-0.35, 0.65, -0.9], 0.05);
    return { scene, camera, opts: { grade: '#c09060', gradeAlpha: 0.22, vig: '30,28,30' } };
  },

  // night: five infected beat on the plates and the spiked plate wall of the armoured office
  plates_hold() {
    reseed(54);
    const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x141c2a, 25, 160);
    sky(scene, { top: 0x0b1222, horizon: 0x26324a, low: 0x111824, sun: [-0.5, 0.55, -0.6], sunColor: 0xdfe8ff, glow: 0.5, disc: 1 });
    scene.add(new THREE.HemisphereLight(0x50618a, 0x18160f, 0.75));
    const moon = new THREE.DirectionalLight(0xa9bce8, 1.8); moon.position.set(-25, 40, 30); moon.castShadow = true;
    moon.shadow.mapSize.set(4096, 4096); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.05;
    Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 150 }); moon.shadow.camera.updateProjectionMatrix(); scene.add(moon);
    yardGround(scene); pineHills(scene, 0, -260, 1400);
    fence(scene, [-40, 0, -30], [40, 0, -30]); carWall(scene, [-38, 0, -28.8], [38, 0, -28.8]);
    const off = office(scene, [0, 0, 0], { armour: true }); void off;
    // a sliver of warm light through a look slot
    add(scene, box(0.9, 0.05, 0.02, 0.01), toon(0xffc070, { emissive: 0xffa040, emissiveIntensity: 1.6 }), { pos: [2.4, 1.85, 2.6], ink: 0 });
    const poses = [
      { x: -2.8, z: 3.4, ry: Math.PI, j: { lha: [0.2, 1.75, 0.35], rha: [-0.25, 1.6, 0.3], lel: [0.22, 1.45, 0.15], rel: [-0.22, 1.35, 0.15] } },
      { x: -1.2, z: 3.25, ry: Math.PI + 0.15, j: { lha: [0.15, 1.15, 0.45], rha: [-0.18, 1.7, 0.3], rel: [-0.2, 1.4, 0.12] } },
      { x: 1.7, z: 3.3, ry: Math.PI - 0.2, j: { lha: [0.22, 1.9, 0.25], rha: [-0.2, 1.9, 0.25], lel: [0.2, 1.55, 0.1], rel: [-0.2, 1.55, 0.1] } },
      { x: 3.4, z: 3.5, ry: Math.PI + 0.3, j: { lha: [0.2, 1.3, 0.4], rha: [-0.2, 1.2, 0.42] } },
      { x: -4.7, z: 1.4, ry: Math.PI / 2 + 0.3, j: { lha: [0.2, 1.4, 0.4], rha: [-0.2, 1.6, 0.35], lel: [0.2, 1.2, 0.15] } },
    ];
    for (const p of poses) {
      const z = stickman({ outfit: 'infected', look: [0, -0.15], joints: { neck: [0, 1.32, 0.08], head: [0, 1.5, 0.12], ...p.j } });
      z.position.set(p.x, 0, p.z); z.rotation.y = p.ry; scene.add(z);
    }
    const camera = cam(48, [3.5, 1.7, 13.5], [-0.3, 1.6, 1.2], 0.2);
    return { scene, camera, opts: { shadows: true, grade: '#6a7fae', gradeAlpha: 0.35, vig: '20,24,40' } };
  },

  // Day 18: the finished zombie mobile in the yard, armoured office and car wall behind
  truck_done() {
    reseed(65);
    const scene = new THREE.Scene(); dayYard(scene); yardSet(scene, { armour: true, wall: true, noPiles: true });
    zombieMobile(scene, [-14, 0, 13], 0.6);
    const camera = cam(42, [-5.6, 1.6, 17.6], [-14.3, 1.4, 13.2], 0.2);
    return { scene, camera, opts: { shadows: true, grade: '#d8b48a', gradeAlpha: 0.28, vig: '80,70,70' } };
  },
};
