// Low-poly 3D sets: the subway car, the tunnel it runs through, and the platform.
// Car runs along x (-8..8), floor at y=0, aisle along z=0. The train travels toward +x.
import * as THREE from 'three';

const L = 16, W = 2.8, H = 2.3, WALL = 0.08;
export const CAR = { L, W, H };
export const WINDOWS = [-6.5, -4.0, -1.5, 4.5, 6.6]; // window centres on both sides
export const DOOR_X = 2.5;                            // door on the -z side
const WIN_W = 1.5, WIN_Y0 = 0.95, WIN_Y1 = 1.75, DOOR_W = 1.3, DOOR_H = 1.98;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 4;
  return t;
}

// deterministic noise for textures
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function speckle(base, dots, n, seed, size = 256) {
  return (ctx, w, h) => {
    const r = rng(seed); ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { ctx.fillStyle = dots[i % dots.length]; ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  };
}

const box = (w, h, d, mat, x, y, z, parent, shadow = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
};

export function buildWorld(scene) {
  const W_ = {};
  const M = {
    floor: new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, speckle('#3a3e45', ['#444952', '#30343a', '#4d525c'], 2600, 7), [6, 1.2]), roughness: 0.85 }),
    wall: new THREE.MeshStandardMaterial({ color: '#c3cbbd', roughness: 0.7 }),
    wallLow: new THREE.MeshStandardMaterial({ color: '#8f9c93', roughness: 0.8 }),
    ceil: new THREE.MeshStandardMaterial({ color: '#d7dccf', roughness: 0.6 }),
    seat: new THREE.MeshStandardMaterial({ color: '#2c6b74', roughness: 0.55 }),
    seatDark: new THREE.MeshStandardMaterial({ color: '#1f4c53', roughness: 0.6 }),
    pole: new THREE.MeshStandardMaterial({ color: '#e1ae35', roughness: 0.3, metalness: 0.6 }),
    frame: new THREE.MeshStandardMaterial({ color: '#5d665f', roughness: 0.4, metalness: 0.4 }),
    door: new THREE.MeshStandardMaterial({ color: '#a7b0a6', roughness: 0.5, metalness: 0.2 }),
    tube: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#e9f6dc', emissiveIntensity: 1.3 }),
    tunnel: new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, speckle('#26292c', ['#2e3236', '#1d1f22', '#34383c'], 3000, 3), [20, 2]), roughness: 0.95 }),
    rib: new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 1 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb25a', emissiveIntensity: 6 }),
    bag: new THREE.MeshStandardMaterial({ color: '#7a3b2c', roughness: 0.8 }),
    dark: new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 1 }),
  };
  W_.M = M;

  // ---------------- car ----------------
  const car = new THREE.Group(); scene.add(car); W_.car = car;
  box(L, 0.1, W, M.floor, 0, -0.05, 0, car, false);
  box(L, 0.08, W, M.ceil, 0, H + 0.04, 0, car, false);
  // end walls with a dark connecting-door window
  for (const sx of [-1, 1]) {
    const x = sx * L / 2;
    box(WALL, H, W, M.wall, x, H / 2, 0, car);
    const g = box(0.02, 1.0, 0.6, M.dark, x - sx * 0.05, 1.4, 0, car, false);
    g.material = new THREE.MeshStandardMaterial({ color: '#06070a', roughness: 0.2, metalness: 0.8 });
  }
  // side walls built as strips around real holes (windows / door)
  for (const side of [-1, 1]) {
    const z = side * W / 2;
    const holes = WINDOWS.map(x => ({ x0: x - WIN_W / 2, x1: x + WIN_W / 2, y0: WIN_Y0, y1: WIN_Y1 }));
    if (side < 0) holes.push({ x0: DOOR_X - DOOR_W / 2, x1: DOOR_X + DOOR_W / 2, y0: 0, y1: DOOR_H });
    holes.sort((a, b) => a.x0 - b.x0);
    let x = -L / 2;
    for (const h of [...holes, { x0: L / 2, x1: L / 2 }]) {
      if (h.x0 > x) {
        const w = h.x0 - x;
        box(w, 0.95, WALL, M.wallLow, x + w / 2, 0.475, z, car);
        box(w, H - 0.95, WALL, M.wall, x + w / 2, 0.95 + (H - 0.95) / 2, z, car);
      }
      if (h.x1 > h.x0) {
        const w = h.x1 - h.x0, cx = (h.x0 + h.x1) / 2;
        if (h.y0 > 0) box(w, h.y0, WALL, M.wallLow, cx, h.y0 / 2, z, car);
        box(w, H - h.y1, WALL, M.wall, cx, h.y1 + (H - h.y1) / 2, z, car);
        // frame around the hole (no glass: a frame around a real hole reads as a window)
        const fz = z - side * 0.05;
        box(w + 0.08, 0.05, 0.06, M.frame, cx, h.y1, fz, car, false);
        if (h.y0 > 0) box(w + 0.08, 0.05, 0.12, M.frame, cx, h.y0, fz, car, false);
        box(0.05, h.y1 - h.y0, 0.06, M.frame, h.x0, (h.y0 + h.y1) / 2, fz, car, false);
        box(0.05, h.y1 - h.y0, 0.06, M.frame, h.x1, (h.y0 + h.y1) / 2, fz, car, false);
      }
      x = Math.max(x, h.x1);
    }
  }
  // door leaves (slide open along x)
  W_.doorL = box(DOOR_W / 2, DOOR_H, 0.05, M.door, DOOR_X - DOOR_W / 4, DOOR_H / 2, -W / 2 + 0.02, car);
  W_.doorR = box(DOOR_W / 2, DOOR_H, 0.05, M.door, DOOR_X + DOOR_W / 4, DOOR_H / 2, -W / 2 + 0.02, car);
  for (const d of [W_.doorL, W_.doorR]) box(0.4, 0.75, 0.06, M.dark, 0, 0.3, 0, d, false);
  // benches along both walls, gap at the door
  for (const side of [-1, 1]) {
    const segs = side < 0 ? [[-7.85, DOOR_X - 0.8], [DOOR_X + 0.8, 7.85]] : [[-7.85, 7.85]];
    for (const [a, b] of segs) {
      const w = b - a, cx = (a + b) / 2, z = side * (W / 2 - 0.26);
      box(w, 0.1, 0.46, M.seat, cx, 0.42, z, car);
      box(w, 0.37, 0.36, M.seatDark, cx, 0.185, side * (W / 2 - 0.22), car);
      box(w, 0.48, 0.08, M.seat, cx, 0.72, side * (W / 2 - 0.06), car);
      for (let k = Math.ceil((a + 0.2) / 2.2); k * 2.2 < b - 0.2; k++) box(0.04, 0.3, 0.42, M.seatDark, k * 2.2 - 0.3, 0.6, z, car, false);
    }
  }
  // poles and grab rails
  const poleGeo = new THREE.CylinderGeometry(0.025, 0.025, H, 10);
  for (const [x, z] of [[DOOR_X - 0.75, -0.75], [DOOR_X + 0.75, -0.75], [-2.75, 0.7], [0.4, -0.7], [5.3, 0.7], [-7.0, -0.7]]) {
    const p = new THREE.Mesh(poleGeo, M.pole); p.position.set(x, H / 2, z); p.castShadow = true; car.add(p);
  }
  for (const z of [-0.78, 0.78]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, L - 0.4, 8), M.pole);
    r.rotation.z = Math.PI / 2; r.position.set(0, 2.0, z); car.add(r);
  }
  // ceiling light tubes: segments so they can flicker one by one
  W_.tubes = [];
  for (const z of [-0.6, 0.6]) for (let x = -7.2; x <= 7.2; x += 1.6) {
    const t = box(1.3, 0.04, 0.14, M.tube.clone(), x, H - 0.02, z, car, false);
    W_.tubes.push(t);
  }
  // ad panels above the windows (flat colour cards)
  const adCols = ['#d35c45', '#3f6fb0', '#e2c25a', '#5d9a6a', '#8a5aa8'];
  WINDOWS.forEach((x, i) => {
    for (const side of [-1, 1]) {
      if (side < 0 && Math.abs(x - -4.0) < 0.1) continue; // intercom goes here
      box(1.2, 0.3, 0.02, new THREE.MeshStandardMaterial({ color: adCols[(i + (side > 0 ? 2 : 0)) % 5], roughness: 0.6 }), x, 2.0, side * (W / 2 - 0.05), car, false);
    }
  });

  // intercom: LED ticker + speaker grille on the -z wall facing your seat
  const led = document.createElement('canvas'); led.width = 512; led.height = 64;
  W_.ledCtx = led.getContext('2d');
  W_.ledTex = new THREE.CanvasTexture(led); W_.ledTex.colorSpace = THREE.SRGBColorSpace;
  const ledMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: W_.ledTex, emissiveIntensity: 2.2 });
  box(1.24, 0.24, 0.05, M.frame, -4.0, 2.0, -W / 2 + 0.07, car, false);
  W_.led = box(1.12, 0.14, 0.02, ledMat, -4.0, 2.0, -W / 2 + 0.1, car, false);
  const grilleTex = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9aa39b'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#161718';
    for (let y = 30; y < h - 20; y += 20) for (let x = 30; x < w - 20; x += 20) if (Math.hypot(x - 128, y - 128) < 100) { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
  });
  const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 24), new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.5, metalness: 0.3 }));
  grille.rotation.x = Math.PI / 2; grille.position.set(-5.2, 2.0, -W / 2 + 0.08); car.add(grille);
  W_.grille = grille;
  W_.speakerLed = box(0.04, 0.04, 0.02, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff2a1a', emissiveIntensity: 4 }), -4.95, 2.13, -W / 2 + 0.09, car, false);

  // the bag (physics drives it in the blackout)
  W_.bag = box(0.4, 0.28, 0.17, M.bag, -5.5, 0.62, 0.85, scene);
  box(0.3, 0.03, 0.02, M.dark, 0, 0.17, 0, W_.bag, false);

  // ---------------- tunnel (moves past the car) ----------------
  const tunnel = new THREE.Group(); scene.add(tunnel); W_.tunnel = tunnel;
  const movers = new THREE.Group(); tunnel.add(movers); W_.movers = movers;
  W_.tunnelSide = {};
  for (const side of [-1, 1]) {
    const g = new THREE.Group(); tunnel.add(g); W_.tunnelSide[side] = g;
    box(140, 4.6, 0.3, M.tunnel, 0, 0.9, side * 2.5, g, false);
  }
  box(140, 0.3, 5.3, M.tunnel, 0, 3.3, 0, tunnel, false);
  box(140, 0.3, 5.3, M.tunnel, 0, -1.1, 0, tunnel, false);
  // ribs + lamps every 6 m on both walls (these slide by to sell speed)
  W_.lampMeshes = [];
  for (let x = -66; x <= 66; x += 3) for (const side of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(x, 0, 0); movers.add(g);
    box(0.25, 4.4, 0.25, M.rib, 0, 0.9, side * 2.3, g, false);
    box(0.08, 0.06, 0.6, M.rib, 0, 0.1, side * 2.15, g, false); // cable tray
    if ((x / 3) % 2 === 0) { const l = box(0.35, 0.12, 0.08, M.lamp, 0.3, 2.1, side * 2.3, g, false); l.userData.side = side; W_.lampMeshes.push(l); }
  }
  W_.runway = box(140, 0.08, 0.6, M.rib, 0, -0.42, -2.0, tunnel, false); // ledge the runner uses

  // ---------------- platform (-z side) ----------------
  const plat = new THREE.Group(); scene.add(plat); W_.platform = plat;
  const tile = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d9d2bd'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#a49c86'; ctx.lineWidth = 3;
    for (let y = 0; y <= h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 0 : 32; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke(); }
  }, [10, 2]);
  W_.platTileMat = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.7 });
  box(40, 1.1, 5.0, new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, speckle('#5b5a55', ['#66655f', '#4c4b47'], 2500, 11), [10, 2]), roughness: 0.9 }), 0, -0.55, -4.2, plat);
  box(40, 0.02, 0.35, new THREE.MeshStandardMaterial({ color: '#e5c033', roughness: 0.6 }), 0, 0.01, -1.95, plat, false);
  box(40, 4.5, 0.2, W_.platTileMat, 0, 1.2, -6.8, plat);
  box(40, 0.2, 5.5, new THREE.MeshStandardMaterial({ color: '#2a2b2d' }), 0, 3.6, -4.2, plat, false);
  for (const x of [-8, -2.5, 5.6, 10]) box(0.45, 3.6, 0.45, new THREE.MeshStandardMaterial({ color: '#7f7a6c', roughness: 0.8 }), x, 1.8, -4.4, plat);
  for (const x of [-6, 0, 6]) { box(1.6, 0.08, 0.45, M.seat, x, 0.46, -6.35, plat); box(1.6, 0.44, 0.08, M.seatDark, x, 0.22, -6.35, plat); }
  // station sign (redrawn per station)
  const sign = document.createElement('canvas'); sign.width = 1024; sign.height = 192;
  W_.signCtx = sign.getContext('2d'); W_.signTex = new THREE.CanvasTexture(sign); W_.signTex.colorSpace = THREE.SRGBColorSpace;
  W_.signMat = new THREE.MeshStandardMaterial({ map: W_.signTex, emissive: '#ffffff', emissiveMap: W_.signTex, emissiveIntensity: 0.25 });
  for (const x of [-4.5, 4.8]) box(3.2, 0.6, 0.05, W_.signMat, x, 2.1, -6.68, plat, false);
  W_.platLampMeshes = [];
  for (const x of [-7.5, -1.5, 4.5, 10.5]) {
    const l = box(1.2, 0.06, 0.2, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffbf73', emissiveIntensity: 3 }), x, 3.45, -4.0, plat, false);
    W_.platLampMeshes.push(l);
  }

  // ---------------- lights ----------------
  // warm-ish fluorescent practical, the one shadow-caster, hung over your seat
  const key = new THREE.SpotLight('#f3f6dc', 30, 9, 1.15, 0.7, 1.6);
  key.position.set(-5.0, 2.22, 0.1); key.target.position.set(-5.0, 0, 0.5);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.radius = 3;
  scene.add(key, key.target); W_.key = key;
  W_.fills = [];
  for (const x of [-1.5, 2.5, 6.0]) { const p = new THREE.PointLight('#eef5dc', 7, 7, 1.6); p.position.set(x, 2.1, 0); scene.add(p); W_.fills.push(p); }
  W_.hemi = new THREE.HemisphereLight('#a9c4ff', '#20242b', 0.35); scene.add(W_.hemi);
  // cold fill from the windows so night shots never go black
  W_.cold = new THREE.DirectionalLight('#6f8fd8', 0.55); W_.cold.position.set(-3, 2, -6); scene.add(W_.cold);
  // accent: red emergency light at the far end of the car
  W_.red = new THREE.PointLight('#ff2a1c', 0, 12, 1.3); W_.red.position.set(-7.6, 2.05, 0.4); scene.add(W_.red);
  W_.redLamp = box(0.08, 0.1, 0.2, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff2a1c', emissiveIntensity: 0 }), -7.92, 2.05, 0.4, car, false);
  // the passing tunnel lamp light (one per side), sweeps through the windows
  W_.sweep = { [-1]: new THREE.PointLight('#ffae5c', 0, 6, 1.4), [1]: new THREE.PointLight('#ffae5c', 0, 6, 1.4) };
  scene.add(W_.sweep[-1], W_.sweep[1]);
  // platform lamps
  W_.platLights = [-6, 3].map(x => { const p = new THREE.PointLight('#ffb766', 0, 14, 1.3); p.position.set(x, 3.2, -4.0); scene.add(p); return p; });
  W_.runLight = new THREE.PointLight('#8fb0ff', 0, 5, 1.2); W_.runLight.position.set(-4.0, 1.6, -1.75); scene.add(W_.runLight);
  return W_;
}

export function drawLed(W_, text, scroll, on = 1) {
  const ctx = W_.ledCtx, w = 512, h = 64;
  ctx.fillStyle = '#080404'; ctx.fillRect(0, 0, w, h);
  // draw text, then quantise into an LED dot matrix
  const tmp = drawLed.tmp || (drawLed.tmp = Object.assign(document.createElement('canvas'), { width: 128, height: 16 }));
  const t = tmp.getContext('2d', { willReadFrequently: true });
  t.fillStyle = '#000'; t.fillRect(0, 0, 128, 16);
  t.fillStyle = '#fff'; t.font = 'bold 13px "JetBrains Mono"'; t.textBaseline = 'middle';
  t.fillText(text, 128 - scroll, 8.5);
  const px = t.getImageData(0, 0, 128, 16).data;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 128; x++) {
    const v = px[(y * 128 + x) * 4] > 90;
    ctx.fillStyle = v && on ? '#ff3b1f' : '#2a0c08';
    ctx.beginPath(); ctx.arc(x * 4 + 2, y * 4 + 2, 1.5, 0, 7); ctx.fill();
  }
  W_.ledTex.needsUpdate = true;
}

export function drawSign(W_, name, ghost) {
  const ctx = W_.signCtx;
  ctx.fillStyle = ghost ? '#151617' : '#1b3d6e'; ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = ghost ? '#2a2b2d' : '#e9e4d4'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 1004, 172);
  ctx.fillStyle = ghost ? '#3a3b3e' : '#f2efe6';
  ctx.font = 'bold 110px Anton'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(name, 512, 100);
  W_.signTex.needsUpdate = true;
}
