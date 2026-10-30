// Low-poly backcountry set for THE ELK HUNT: snowy clearing with a campfire at the origin,
// a ring of pines around it, a hiking trail coming in from -x, and mountains far off along -z.
// Ground at y=0. The fire sits at (0,0,0); the trail enters the clearing at about (-6,0,1).
import * as THREE from 'three';

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 4;
  return t;
}

const CLEAR_R = 5.2; // radius of the open clearing (no trees inside)
export const FIRE = [0, 0, 0];
// where people stand / sit
export const SPOT = { wadeLog: [1.25, 0, 0.55], youStand: [-1.9, 0, 1.25], trailIn: [-7.5, 0, 1.6] };

// deterministic tree positions: a dense ring around the clearing + a forest band along the trail
export const TREES = (() => {
  const r = rng(41), out = [];
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2, d = CLEAR_R + 0.6 + Math.pow(r(), 0.7) * 26;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    // keep the trail corridor (along -x, z ~ 1.6) open, plus a lane on its +z side for the hike cameras
    const tz = 1.6 + (x + 6) * 0.08;
    if (x < -CLEAR_R + 1 && z > tz - 1.4 && z < tz + 7) continue;
    out.push({ x, z, s: 0.75 + r() * 0.75, rot: r() * 6 });
  }
  return out;
})();

export function buildForest(scene) {
  const W = {};
  // ---- sky: vertical gradient dome, recoloured per time of day by setSky ----
  const skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 256;
  W.skyCtx = skyC.getContext('2d'); W.skyTex = new THREE.CanvasTexture(skyC); W.skyTex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), new THREE.MeshBasicMaterial({ map: W.skyTex, side: THREE.BackSide, fog: false }));
  scene.add(sky); W.sky = sky;
  // stars (shown at night)
  const sr = rng(5), sp = [];
  for (let i = 0; i < 500; i++) { const a = sr() * Math.PI * 2, e = 0.15 + sr() * 1.3; sp.push(Math.cos(a) * Math.cos(e) * 85, Math.sin(e) * 85, Math.sin(a) * Math.cos(e) * 85); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  W.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#dfe8ff', size: 0.35, sizeAttenuation: true, transparent: true, opacity: 0, fog: false }));
  scene.add(W.stars);

  // ---- snow ground with soft drifts ----
  const g = new THREE.PlaneGeometry(140, 140, 120, 120); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), d = Math.hypot(x, z);
    const h = 0.18 * Math.sin(x * 0.45 + z * 0.2) * Math.cos(z * 0.38) + 0.1 * Math.sin(x * 1.3) * Math.sin(z * 1.1);
    pos.setY(i, d < CLEAR_R + 1 ? h * 0.25 * Math.max(0, (d - 2.2) / 4) : h);
  }
  g.computeVertexNormals();
  const snowTex = canvasTex(256, 256, (ctx, w, h) => {
    const r = rng(9); ctx.fillStyle = '#e9eef6'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) { ctx.fillStyle = ['#dfe6f1', '#f6f9ff', '#d6dfec'][i % 3]; ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  }, [40, 40]);
  W.ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.95, color: '#ffffff' }));
  W.ground.receiveShadow = true; scene.add(W.ground);

  // ---- pines (instanced): trunk + 3 dark cones + snow caps ----
  const trunkGeo = new THREE.CylinderGeometry(0.09, 0.14, 1.2, 6); trunkGeo.translate(0, 0.6, 0);
  const coneGeo = [0, 1, 2].map(k => { const c = new THREE.ConeGeometry(1.25 - k * 0.32, 1.9 - k * 0.3, 7); c.translate(0, 1.5 + k * 1.05, 0); return c; });
  const capGeo = [0, 1, 2].map(k => { const c = new THREE.ConeGeometry(0.85 - k * 0.24, 0.75 - k * 0.12, 7); c.translate(0, 2.05 + k * 1.05, 0); return c; });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#3a2a20', roughness: 1 });
  const needleMat = new THREE.MeshStandardMaterial({ color: '#1d3330', roughness: 0.95, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: '#e6edf7', roughness: 0.9, flatShading: true });
  const n = TREES.length, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const inst = (geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = true; im.receiveShadow = true; scene.add(im); return im; };
  const parts = [inst(trunkGeo, trunkMat), ...coneGeo.map(c => inst(c, needleMat)), ...capGeo.map(c => inst(c, capMat))];
  TREES.forEach((t, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot); sc.set(t.s, t.s * (0.95 + (i % 5) * 0.06), t.s); p.set(t.x, 0, t.z);
    m4.compose(p, q, sc); parts.forEach(im => im.setMatrixAt(i, m4));
  });
  W.trees = parts;

  // ---- mountains far off (-z), flat-shaded with snowy tops ----
  const mr = rng(77);
  const mMat = new THREE.MeshStandardMaterial({ color: '#56637a', roughness: 1, flatShading: true });
  const mTop = new THREE.MeshStandardMaterial({ color: '#dfe6f2', roughness: 1, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const h = 14 + mr() * 14, r = 12 + mr() * 10, x = -60 + i * 15 + mr() * 6, z = -62 - mr() * 10;
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mMat); m.position.set(x, h / 2 - 2, z); scene.add(m);
    const t = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, h * 0.32, 6), mTop); t.position.set(x, h - 2 - h * 0.16 + 0.05, z); scene.add(t);
  }

  // ---- campfire: stone ring, log teepee, coals, flame tongues ----
  const fire = new THREE.Group(); scene.add(fire); W.fire = fire;
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#5d5f63', roughness: 0.9, flatShading: true });
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2, s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13 + (i % 3) * 0.025), stoneMat);
    s.position.set(Math.cos(a) * 0.55, 0.07, Math.sin(a) * 0.55); s.rotation.set(i, i * 2, 0); s.castShadow = true; s.receiveShadow = true; fire.add(s);
  }
  const logMat = new THREE.MeshStandardMaterial({ color: '#3b2717', roughness: 1 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.3, l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.8, 6), logMat);
    l.position.set(Math.cos(a) * 0.16, 0.3, Math.sin(a) * 0.16); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); l.castShadow = true; fire.add(l);
  }
  W.coalMat = new THREE.MeshStandardMaterial({ color: '#1a0c06', emissive: '#ff5a14', emissiveIntensity: 2.2, roughness: 1 });
  const cr = rng(3);
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04 + cr() * 0.04), W.coalMat);
    const a = cr() * 7, d = cr() * 0.32; c.position.set(Math.cos(a) * d, 0.04, Math.sin(a) * d); fire.add(c);
  }
  W.flames = [];
  const flameCols = ['#ffd27a', '#ff9a2e', '#ff5b1a'];
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.11 + (i % 3) * 0.03, 0.6, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: flameCols[i % 3], transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    const a = i / 7 * Math.PI * 2; f.userData = { a, d: i ? 0.12 : 0, ph: i * 1.7 };
    fire.add(f); W.flames.push(f);
  }
  // sparks
  const spk = new THREE.BufferGeometry(); spk.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(40 * 3), 3));
  W.sparks = new THREE.Points(spk, new THREE.PointsMaterial({ color: '#ffb35a', size: 0.035, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(W.sparks);
  const smk = new THREE.BufferGeometry(); smk.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(60 * 3), 3));
  const puff = canvasTex(64, 64, (ctx, w) => { // soft round puff, so smoke never reads as square pixels
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
  });
  W.smoke = new THREE.Points(smk, new THREE.PointsMaterial({ color: '#a7adb5', map: puff, size: 0.45, transparent: true, opacity: 0.2, depthWrite: false }));
  scene.add(W.smoke);

  // ---- footprints: the line you two walked in on; nothing else near the fire ----
  // sorted by x so setPrintFront can show only the prints already made (behind the hikers)
  const printMat = new THREE.MeshStandardMaterial({ color: '#7d8ba6', roughness: 1 });
  const printGeo = new THREE.CircleGeometry(0.11, 10); printGeo.rotateX(-Math.PI / 2); printGeo.scale(1.6, 1, 1); // long along the walk
  const steps = [];
  for (const off of [-0.22, 0.25]) for (let x = -40; x < -2.6; x += 0.45) {
    const z = 1.6 + (x + 6) * 0.08 + off + ((Math.round(x / 0.45) % 2) ? 0.09 : -0.09);
    steps.push([x + (off > 0 ? 0.2 : 0), z]);
  }
  steps.sort((a, b) => a[0] - b[0]);
  W.prints = new THREE.InstancedMesh(printGeo, printMat, steps.length); scene.add(W.prints);
  steps.forEach(([x, z], i) => { m4.makeTranslation(x, 0.012, z); W.prints.setMatrixAt(i, m4); });
  W.printX = steps.map(p => p[0]);
  W.prints.count = steps.length;

  // ---- falling snow ----
  const flakes = 900, fp = new Float32Array(flakes * 3), fr = rng(13);
  W.flakeSeed = Array.from({ length: flakes }, () => [fr() * 40 - 20, fr() * 12, fr() * 40 - 20, 0.3 + fr() * 0.4]);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  W.snow = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.035, transparent: true, opacity: 0.8, depthWrite: false }));
  scene.add(W.snow);

  // ---- lights ----
  W.hemi = new THREE.HemisphereLight('#9fb4ff', '#2b3140', 0.6); scene.add(W.hemi);
  W.moon = new THREE.DirectionalLight('#9fb6ff', 1.2);
  W.moon.position.set(-14, 22, 10); W.moon.castShadow = true;
  W.moon.shadow.mapSize.set(2048, 2048); W.moon.shadow.bias = -0.0005;
  Object.assign(W.moon.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 });
  scene.add(W.moon);
  W.fireLight = new THREE.PointLight('#ff8a3a', 14, 14, 1.6); W.fireLight.position.set(0, 0.6, 0);
  W.fireLight.castShadow = true; W.fireLight.shadow.mapSize.set(1024, 1024); W.fireLight.shadow.bias = -0.002; W.fireLight.shadow.radius = 4;
  scene.add(W.fireLight);
  W.rim = new THREE.PointLight('#6f8fff', 0, 18, 1.5); scene.add(W.rim); // cold rim for night close-ups
  return W;
}

// dusk 0 -> night 1
export function setSky(W, scene, night) {
  const ctx = W.skyCtx, l = (a, b) => '#' + a.map((v, i) => Math.round(v + (b[i] - v) * night).toString(16).padStart(2, '0')).join('');
  const gr = ctx.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0.0, l([46, 52, 98], [6, 9, 22]));
  gr.addColorStop(0.42, l([132, 104, 160], [16, 22, 46]));
  gr.addColorStop(0.5, l([236, 146, 120], [30, 38, 66]));
  gr.addColorStop(0.56, l([90, 92, 120], [12, 15, 26]));
  gr.addColorStop(1, l([30, 32, 44], [5, 6, 10]));
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 4, 256); W.skyTex.needsUpdate = true;
  W.stars.material.opacity = Math.max(0, night - 0.4) * 1.4;
  const fogC = new THREE.Color(l([96, 92, 124], [8, 11, 22]));
  scene.fog.color.copy(fogC);
  scene.fog.near = 10 - night * 2; scene.fog.far = 55 - night * 25;
  W.hemi.intensity = 0.75 - night * 0.45;
  W.hemi.color.set(l([255, 196, 180], [110, 134, 220]));
  W.moon.intensity = 1.1 - night * 0.6;
  W.moon.color.set(l([255, 190, 160], [140, 165, 255]));
}

// fire at time t. flame: 0 = smoldering embers only (thin smoke, low glow), 1 = burning;
// boost > 1 for the flare-up
export function setFire(W, t, boost = 1, lit = 1, flame = 1) {
  const n = (f, s) => Math.sin(t * f + s) * 0.5 + Math.sin(t * f * 2.3 + s * 1.7) * 0.3;
  const glow = 3.2 + 0.8 * n(1.3, 4); // embers breathing
  W.fireLight.intensity = lit * ((1 - flame) * glow + flame * boost * (9 + 2.5 * n(9, 0) + 1.5 * n(17, 2)));
  W.coalMat.emissiveIntensity = lit * ((1 - flame) * (1.3 + 0.5 * n(1.3, 4)) + flame * (1.8 + 0.6 * n(3, 1)) * Math.min(boost, 1.6));
  W.flames.forEach((f, i) => {
    const { a, d, ph } = f.userData, h = (0.42 + 0.18 * n(7 + i, ph)) * boost * flame;
    f.visible = lit > 0.3 && h > 0.02;
    f.scale.set(1, Math.max(h, 0.01) / 0.6, 1);
    f.position.set(Math.cos(a + t * 0.6) * d, 0.12 + h / 2, Math.sin(a + t * 0.6) * d);
    f.rotation.set(n(5, ph) * 0.15, 0, n(4.5, ph + 1) * 0.15);
    f.material.opacity = 0.5 + 0.15 * n(11, ph);
  });
  const sp = W.sparks.geometry.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const life = 1.6, ph = (t * (0.6 + (i % 7) * 0.08) + i * 0.137) % life / life;
    const a = i * 2.39, hgt = flame > 0.5 ? 2.2 * boost : 0.5; // embers only spit the odd low spark
    sp.setXYZ(i, Math.cos(a) * 0.15 + Math.sin(t * 2 + i) * 0.1 * ph, 0.1 + ph * hgt, Math.sin(a) * 0.15 + Math.cos(t * 1.7 + i) * 0.1 * ph);
  }
  sp.needsUpdate = true;
  W.sparks.material.opacity = lit * (flame > 0.5 ? 0.9 : 0.35);
  // thin grey smoke off the embers, drifting with the wind
  const sm = W.smoke.geometry.attributes.position;
  for (let i = 0; i < sm.count; i++) {
    const ph = (t * 0.22 + i * 0.0731) % 1;
    sm.setXYZ(i, Math.sin(i * 1.7) * 0.12 + ph * ph * 0.9 + Math.sin(t * 0.8 + i) * 0.08 * ph, 0.15 + ph * 2.4, Math.cos(i * 2.3) * 0.12 + Math.cos(t * 0.6 + i) * 0.1 * ph);
  }
  sm.needsUpdate = true;
  W.smoke.visible = lit > 0;
  W.smoke.material.opacity = lit * (0.22 * (1 - flame) + 0.08 * flame);
}

export function setSnow(W, t) {
  const p = W.snow.geometry.attributes.position;
  W.flakeSeed.forEach(([x, y, z, v], i) => {
    const yy = ((y - t * v) % 12 + 12) % 12;
    p.setXYZ(i, x + Math.sin(t * 0.7 + i) * 0.3, yy, z + Math.cos(t * 0.5 + i * 1.3) * 0.3);
  });
  p.needsUpdate = true;
}

// bright winter afternoon: blue sky, white sun, crisp shadows (overrides setSky)
export function setDay(W, scene) {
  const ctx = W.skyCtx, gr = ctx.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#3f7fd6'); gr.addColorStop(0.45, '#8cc0f2'); gr.addColorStop(0.53, '#dcecfb'); gr.addColorStop(1, '#c9d8ea');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 4, 256); W.skyTex.needsUpdate = true;
  W.stars.material.opacity = 0;
  scene.fog.color.set('#cfe0f5'); scene.fog.near = 18; scene.fog.far = 85;
  W.hemi.color.set('#d8ebff'); W.hemi.groundColor.set('#8a96a8'); W.hemi.intensity = 1.25;
  W.moon.color.set('#fff2d6'); W.moon.intensity = 2.8;
}

// only prints behind x = front exist (the hikers haven't walked past it yet); Infinity = all
export function setPrintFront(W, front = Infinity) {
  let n = 0; while (n < W.printX.length && W.printX[n] < front) n++;
  W.prints.count = n;
}
