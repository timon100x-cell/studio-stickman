// THE BROADCAST — 16:9 long-form film renderer. window.seek(t) draws frame t and is a pure function of time.
// Sets (all in one scene, far apart): ward (origin), corridor (z -60), radio room (z +60), outside (x +300).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Figure, STYLE, stand, sit, walk, run } from './stick.js';

const OUT_W = 1920, OUT_H = 1080, FPS = 30;
const q = new URLSearchParams(location.search);
const SCALE = +(q.get('scale') || 0.6667);
const RW = Math.round(OUT_W * SCALE), RH = Math.round(OUT_H * SCALE);

const TL = await (await fetch(q.get('timeline') || '../build/timeline.json')).json();
const LINES = TL.lines;
const byShot = name => LINES.find(l => l.shot === name);

// ---------- helpers ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = x => 1 - Math.pow(1 - clamp(x), 3);
const back = x => { x = clamp(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (t, f, seed = 0) => { const i = Math.floor(t * f), k = t * f - i; return lerp(hash(i + seed * 97), hash(i + 1 + seed * 97), smooth(k)) * 2 - 1; };
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
const OX = 300; // outside set offset
const P = (x, y, z) => [x + OX, y, z];

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(RW, RH, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#555', 30, 400);
const camera = new THREE.PerspectiveCamera(45, RW / RH, 0.03, 900);

const composer = new EffectComposer(renderer);
composer.setSize(RW, RH);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(RW / 2, RH / 2), 0.5, 0.5, 0.86);
composer.addPass(bloom);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, frame: { value: 0 }, vignette: { value: 1.0 }, grain: { value: 0.045 }, fringe: { value: 0.0015 }, aspect: { value: RW / RH }, tint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float frame, vignette, grain, fringe, aspect; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + frame*0.6180339) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; c.x *= aspect;
      float r2 = dot(c,c);
      vec2 dir = (vUv - 0.5) * fringe * (1.0 + r2*4.0);
      vec3 col = vec3(texture2D(tDiffuse, vUv + dir).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - dir).b);
      col *= tint;
      col *= mix(1.0, smoothstep(1.25, 0.25, length(c*vec2(0.75,1.0))), vignette*0.8);
      col += (h(vUv*vec2(1931.0, 1013.0)) - 0.5) * grain;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(lens);
composer.addPass(new OutputPass());

const out = document.getElementById('film');
out.width = OUT_W; out.height = OUT_H;
const ctx = out.getContext('2d');

await Promise.all(['900 40px Montserrat', '600 40px Montserrat', '40px Anton', '700 40px Caveat', '800 40px "JetBrains Mono"', '500 40px "JetBrains Mono"'].map(f => document.fonts.load(f)));

// ---------- materials ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 4;
  return t;
}
function speckle(base, dots, n, seed) {
  return (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { g.fillStyle = dots[i % dots.length]; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const glow = (color, i = 2) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: i });
const M = {
  floor: std('#fff', { map: canvasTex(256, 256, speckle('#9aa59e', ['#8c978f', '#a7b1aa', '#7f8a83'], 2600, 7), [4, 4]), roughness: 0.6 }),
  wall: std('#bccbc0', { roughness: 0.85 }),
  wallLow: std('#7f978c'),
  ceil: std('#d6dbd2'),
  frame: std('#c9cdd0', { metalness: 0.5, roughness: 0.4 }),
  metal: std('#9aa1a6', { metalness: 0.6, roughness: 0.35 }),
  dark: std('#1a1c1f', { roughness: 0.9 }),
  sheet: std('#e8ecee'),
  blanket: std('#5f8f98'),
  wood: std('#7a5a3c'),
  door: std('#8fa79d', { roughness: 0.6 }),
  asphalt: std('#fff', { map: canvasTex(256, 256, speckle('#3d3f42', ['#47494d', '#323437', '#55575b'], 3000, 3), [80, 80]), roughness: 0.95 }),
  concrete: std('#8d8f8c', { roughness: 0.95 }),
  line: std('#d8d6c8'),
  panel: glow('#eef6ea', 1.6),
  glass: new THREE.MeshStandardMaterial({ color: '#9fb6c0', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.25 }),
};
const box = (w, h, d, mat, x, y, z, parent, shadow = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
};

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#bcd0ff', '#2a2e33', 0.5); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe6c4', 2.0);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
function aimSun(center, dir, span) {
  sun.target.position.set(...center); sun.target.updateMatrixWorld();
  sun.position.set(center[0] + dir[0] * 60, center[1] + dir[1] * 60, center[2] + dir[2] * 60);
  const c = sun.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = 160; c.updateProjectionMatrix();
}
const MOODS = {
  morning: { bg: '#a9b8c6', fog: '#a9b8c6', fn: 60, ff: 520, sky: '#cfe0ff', gr: '#4a4f4a', hi: 0.55, sun: '#ffe2bd', si: 2.2, ex: 0.95 },
  day: { bg: '#9fb2c4', fog: '#a8b6c2', fn: 60, ff: 520, sky: '#d6e4ff', gr: '#4d524c', hi: 0.6, sun: '#fff1da', si: 2.4, ex: 0.95 },
  overcast: { bg: '#8a9097', fog: '#8a9097', fn: 40, ff: 380, sky: '#c8ccd2', gr: '#4b4d50', hi: 0.85, sun: '#e9edf2', si: 0.5, ex: 0.95 },
  noon: { bg: '#97abc0', fog: '#a2b2c0', fn: 140, ff: 1000, sky: '#dfeaff', gr: '#555a53', hi: 0.65, sun: '#fff6e6', si: 2.6, ex: 0.92 },
  dusk: { bg: '#6a5a78', fog: '#7a6176', fn: 40, ff: 420, sky: '#ffbfa0', gr: '#2c2a36', hi: 0.45, sun: '#ff9a62', si: 1.6, ex: 0.95 },
  night: { bg: '#141d36', fog: '#16203a', fn: 40, ff: 380, sky: '#7f96d8', gr: '#1a1e28', hi: 0.5, sun: '#9fb4ff', si: 0.9, ex: 1.1 },
};
function setMood(name) {
  const m = MOODS[name];
  scene.background = new THREE.Color(m.bg);
  scene.fog.color.set(m.fog); scene.fog.near = m.fn; scene.fog.far = m.ff;
  hemi.color.set(m.sky); hemi.groundColor.set(m.gr); hemi.intensity = m.hi;
  sun.color.set(m.sun); sun.intensity = m.si;
  renderer.toneMappingExposure = m.ex;
  backdrop.material.map = name === 'night' ? skyNight : name === 'dusk' ? skyDusk : skyDay;
  return m;
}

// ================= WARD (origin) =================
const ward = new THREE.Group(); scene.add(ward);
const WARD = { bedZ: -2.2, feetX: -1.3, H: 2.8 };
{
  box(9, 0.1, 7, M.floor, 0, -0.05, 0, ward, false);
  box(9, 0.1, 7, M.ceil, 0, WARD.H + 0.05, 0, ward);
  // back wall with a window x 0.4..2.8, y 0.9..2.3
  box(4.9, WARD.H, 0.15, M.wall, -2.05, WARD.H / 2, -3.5, ward);
  box(1.7, WARD.H, 0.15, M.wall, 3.65, WARD.H / 2, -3.5, ward);
  box(2.4, 0.9, 0.15, M.wall, 1.6, 0.45, -3.5, ward);
  box(2.4, 0.5, 0.15, M.wall, 1.6, 2.55, -3.5, ward);
  box(2.5, 0.06, 0.3, M.frame, 1.6, 0.9, -3.4, ward); // sill
  box(0.06, 1.4, 0.12, M.frame, 1.6, 1.6, -3.5, ward); // mullion
  box(0.15, WARD.H, 7, M.wall, -4.5, WARD.H / 2, 0, ward);
  box(0.15, WARD.H, 7, M.wall, 4.5, WARD.H / 2, 0, ward);
  box(9, WARD.H, 0.15, M.wall, 0, WARD.H / 2, 3.5, ward);
  box(9, 0.9, 0.05, M.wallLow, 0, 0.45, -3.42, ward, false);
  box(1.0, 2.05, 0.06, M.door, 4.42, 1.03, 1.2, ward).rotation.y = Math.PI / 2;
  // bed
  box(2.2, 0.36, 1.05, M.frame, -2.4, 0.3, WARD.bedZ, ward);
  box(2.15, 0.16, 1.0, M.sheet, -2.4, 0.56, WARD.bedZ, ward);
  box(0.08, 1.0, 1.08, M.frame, -3.52, 0.62, WARD.bedZ, ward);
  box(0.45, 0.1, 0.7, M.sheet, -3.2, 0.69, WARD.bedZ, ward);
  for (const x of [-3.4, -1.4]) for (const z of [-0.45, 0.45]) box(0.05, 0.12, 0.05, M.dark, x, 0.06, WARD.bedZ + z, ward);
  // a second, empty bed (made, untouched)
  box(2.2, 0.36, 1.05, M.frame, -2.4, 0.3, 1.6, ward);
  box(2.15, 0.16, 1.0, M.sheet, -2.4, 0.56, 1.6, ward);
  box(0.08, 1.0, 1.08, M.frame, -3.52, 0.62, 1.6, ward);
  box(1.4, 0.12, 1.06, M.blanket, -2.0, 0.68, 1.6, ward);
  // curtain rail
  box(2.6, 0.04, 0.04, M.metal, -2.3, 2.35, -1.45, ward);
}
const blanket = box(1.15, 0.14, 1.06, M.blanket, -1.85, 0.69, WARD.bedZ, ward);
// heart monitor on a pole
const ecg = (() => { const c = document.createElement('canvas'); c.width = 320; c.height = 200; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, g: c.getContext('2d'), t }; })();
const monitor = new THREE.Group(); ward.add(monitor);
{
  box(0.05, 1.45, 0.05, M.metal, 0, 0.72, 0, monitor);
  box(0.4, 0.04, 0.4, M.dark, 0, 0.02, 0, monitor);
  box(0.56, 0.4, 0.12, M.dark, 0, 1.6, 0, monitor);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.3), new THREE.MeshBasicMaterial({ map: ecg.t, toneMapped: false }));
  scr.position.set(0, 1.6, 0.061); monitor.add(scr);
}
monitor.position.set(-3.95, 0, -3.05); monitor.rotation.y = 0.55;
const monGlow = new THREE.PointLight('#5dff9a', 1.2, 3, 1.6); monGlow.position.set(-3.7, 1.6, -2.7); ward.add(monGlow);
function drawEcg(t, on = 1) {
  const { g, c } = ecg, W = c.width, H = c.height;
  g.fillStyle = '#040806'; g.fillRect(0, 0, W, H);
  if (!on) { ecg.t.needsUpdate = true; return; }
  g.strokeStyle = 'rgba(80,255,150,0.12)'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  g.strokeStyle = '#5dff9a'; g.lineWidth = 3; g.beginPath();
  for (let x = 0; x < W; x++) {
    const tt = t - (W - x) / W * 2.5, ph = ((tt % 1) + 1) % 1; // 60 bpm
    const y = ph < 0.04 ? -Math.sin(ph / 0.04 * Math.PI) * 60 : ph < 0.07 ? Math.sin((ph - 0.04) / 0.03 * Math.PI) * 18 : ph > 0.25 && ph < 0.35 ? -Math.sin((ph - 0.25) / 0.1 * Math.PI) * 10 : 0;
    x ? g.lineTo(x, 110 + y) : g.moveTo(x, 110 + y);
  }
  g.stroke();
  g.fillStyle = '#5dff9a'; g.font = '800 34px "JetBrains Mono"'; g.fillText('♥ 60', 205, 44);
  ecg.t.needsUpdate = true;
}
// drip stand with a dated bag
const drip = new THREE.Group(); ward.add(drip);
{
  box(0.035, 1.95, 0.035, M.metal, 0, 0.97, 0, drip);
  box(0.4, 0.03, 0.03, M.metal, 0, 1.92, 0, drip);
  const label = canvasTex(128, 192, (g, w, h) => {
    g.fillStyle = '#e9f1f3'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d6fa8'; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff'; g.font = '800 20px "JetBrains Mono"'; g.fillText('SALINE', 22, 24);
    g.fillStyle = '#222'; g.font = '500 16px "JetBrains Mono"'; g.fillText('0.9% 1000ml', 10, 64);
    g.font = '800 22px "JetBrains Mono"'; g.fillStyle = '#b42318'; g.fillText('12 SEP', 22, 120);
    g.fillStyle = '#444'; g.font = '500 15px "JetBrains Mono"'; g.fillText('hung 06:10', 18, 150);
  });
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.27, 0.05), new THREE.MeshStandardMaterial({ map: label, roughness: 0.3, emissive: '#fff', emissiveMap: label, emissiveIntensity: 0.25 }));
  bag.position.set(0.15, 1.72, 0); drip.add(bag);
  box(0.4, 0.03, 0.4, M.dark, 0, 0.02, 0, drip);
}
drip.position.set(-1.4, 0, -3.0);
// bedside table + radio
const radio = new THREE.Group(); ward.add(radio);
const radioTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#2b2a26'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#151513'; for (let y = 14; y < h - 10; y += 9) for (let x = 12; x < 120; x += 9) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  g.fillStyle = '#d8c48a'; g.fillRect(138, 20, 104, 40);
  g.fillStyle = '#3a2f18'; for (let x = 144; x < 236; x += 10) g.fillRect(x, 28, 2, 10);
  g.fillStyle = '#c0392b'; g.fillRect(186, 22, 3, 36);
  g.fillStyle = '#777'; g.beginPath(); g.arc(160, 95, 16, 0, 7); g.arc(215, 95, 16, 0, 7); g.fill();
});
const radioDial = glow('#ffcf7a', 0);
{
  box(0.55, 0.7, 0.5, M.wood, 0, 0.35, 0, radio);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.13), [M.dark, M.dark, M.dark, M.dark, new THREE.MeshStandardMaterial({ map: radioTex, roughness: 0.6 }), M.dark]);
  body.position.set(0, 0.8, 0.02); body.castShadow = true; radio.add(body);
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.06), radioDial); dial.position.set(0.054, 0.825, 0.087); radio.add(dial);
  box(0.006, 0.3, 0.006, M.metal, -0.15, 1.05, 0, radio).rotation.z = 0.4;
}
radio.position.set(-3.9, 0, -1.15); radio.rotation.y = Math.PI / 2 - 0.3;
const radioLight = new THREE.PointLight('#ffc070', 0, 2.5, 1.5); radioLight.position.set(-3.5, 1.0, -1.1); ward.add(radioLight);
// lamp + daylight through the window
const wardLamp = new THREE.PointLight('#e9f3ff', 6, 9, 1.4); wardLamp.position.set(-0.5, 2.55, -0.5); ward.add(wardLamp);
box(1.2, 0.04, 0.4, M.panel, -0.5, 2.79, -0.5, ward, false);
// walking frame (Day 3-4)
const frameProp = new THREE.Group(); ward.add(frameProp);
for (const [x, z] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]]) box(0.03, 0.85, 0.03, M.metal, x, 0.43, z, frameProp);
box(0.55, 0.03, 0.03, M.metal, 0, 0.85, -0.2, frameProp); box(0.03, 0.03, 0.43, M.metal, -0.25, 0.85, 0, frameProp); box(0.03, 0.03, 0.43, M.metal, 0.25, 0.85, 0, frameProp);
// view out of the window: painted skyline backdrop (day / dusk / night)
function skyline(top, mid, bot, lit) {
  return canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.6, mid); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let x = 0; x < w;) {
      const bw = 30 + r() * 70, bh = 80 + r() * 230;
      g.fillStyle = lit ? '#0a0d16' : '#55606d'; g.fillRect(x, h - bh, bw, bh);
      g.fillStyle = lit ? '#141a28' : '#4a5461';
      for (let y = h - bh + 10; y < h - 10; y += 16) for (let xx = x + 6; xx < x + bw - 8; xx += 12) if (r() > 0.3) g.fillRect(xx, y, 5, 8);
      x += bw + 4;
    }
    // birds
    g.strokeStyle = lit ? '#000' : '#2b2f36'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const x = 200 + r() * 600, y = 60 + r() * 140; g.beginPath(); g.moveTo(x - 8, y); g.quadraticCurveTo(x - 4, y - 5, x, y); g.quadraticCurveTo(x + 4, y - 5, x + 8, y); g.stroke(); }
  });
}
const skyDay = skyline('#7f9fc4', '#c7d3dd', '#9aa3a8'), skyDusk = skyline('#3e3a63', '#e2967a', '#5d4c58'), skyNight = skyline('#04060e', '#121a33', '#0b0f1a', true);
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(34, 17), new THREE.MeshBasicMaterial({ map: skyDay, fog: false }));
backdrop.position.set(1.6, 2.5, -12); ward.add(backdrop);

// ================= CORRIDOR (z -60, runs along x) =================
const CZ = -60, CL = 32, CW = 2.6, CH = 2.7;
const corr = new THREE.Group(); scene.add(corr);
const doors = []; // {pivot, x, side}
const chairs = [];
{
  box(CL, 0.1, CW, M.floor, 0, -0.05, CZ, corr, false);
  box(CL, 0.1, CW, M.ceil, 0, CH + 0.05, CZ, corr);
  for (const side of [-1, 1]) {
    const z = CZ + side * (CW / 2 + 0.07);
    box(CL, CH, 0.14, M.wall, 0, CH / 2, z, corr);
    box(CL, 0.9, 0.04, M.wallLow, 0, 0.45, z - side * 0.08, corr, false);
    box(CL, 0.05, 0.08, M.frame, 0, 0.95, z - side * 0.1, corr, false); // hand rail
    for (let x = -12; x <= 12; x += 4) {
      const pivot = new THREE.Group(); pivot.position.set(x - 0.5, 0, z - side * 0.09); corr.add(pivot);
      const d = box(1.0, 2.05, 0.06, M.door, 0.5, 1.03, 0, pivot);
      box(0.25, 0.35, 0.065, M.glass, 0.5, 1.55, 0, pivot, false);
      box(1.0, 2.05, 0.02, M.dark, x, 1.03, z - side * 0.06, corr, false); // dark doorway behind
      doors.push({ pivot, x, side, door: d });
      const chair = new THREE.Group(); corr.add(chair);
      box(0.42, 0.05, 0.42, M.metal, 0, 0.45, 0, chair); box(0.42, 0.45, 0.04, M.metal, 0, 0.7, -0.2, chair);
      for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(0.03, 0.45, 0.03, M.dark, a, 0.22, b, chair);
      chair.position.set(x + 0.45, 0, z - side * 0.6); chair.rotation.y = side > 0 ? Math.PI : 0;
      chairs.push(chair);
    }
  }
  for (let x = -14; x <= 14; x += 4) box(1.2, 0.04, 0.5, M.panel, x, CH, CZ, corr, false);
  box(0.14, CH, CW + 0.3, M.wall, -CL / 2, CH / 2, CZ, corr);
  box(0.14, CH, CW + 0.3, M.wall, CL / 2, CH / 2, CZ, corr);
}
// vending machine at the +x end
const vend = new THREE.Group(); corr.add(vend);
{
  box(1.0, 1.95, 0.8, std('#2b3c66'), 0, 0.98, 0, vend);
  const front = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#0d1424'; g.fillRect(0, 0, w, h);
    const cols = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#ecf0f1'];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { g.fillStyle = cols[(r * 3 + c) % 5]; g.fillRect(10 + c * 22, 16 + r * 32, 14, 22); }
    g.fillStyle = '#9fb4d8'; g.fillRect(104, 40, 14, 60);
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.5), new THREE.MeshStandardMaterial({ map: front, emissive: '#fff', emissiveMap: front, emissiveIntensity: 0.6 }));
  glass.position.set(0, 1.1, 0.41); vend.add(glass);
}
vend.position.set(15.3, 0, CZ); vend.rotation.y = -Math.PI / 2;
// laundry cart with a sheet
const cart = new THREE.Group(); corr.add(cart);
box(1.1, 0.7, 0.62, std('#b9bec2', { metalness: 0.3 }), 0, 0.5, 0, cart);
box(1.12, 0.12, 0.64, M.sheet, 0, 0.9, 0, cart);
for (const [a, b] of [[-0.5, -0.27], [0.5, -0.27], [-0.5, 0.27], [0.5, 0.27]]) box(0.06, 0.15, 0.06, M.dark, a, 0.07, b, cart);
cart.position.set(2.2, 0, CZ - 0.75);
// tray with a sandwich (Day 4 bait)
const tray = new THREE.Group(); corr.add(tray);
box(0.5, 0.025, 0.36, std('#c9cfd3'), 0, 0.013, 0, tray);
box(0.2, 0.05, 0.16, std('#e9d29a'), -0.05, 0.05, 0, tray); box(0.2, 0.012, 0.165, std('#f2c230'), -0.05, 0.03, 0, tray);
box(0.07, 0.11, 0.07, std('#ffffff', { roughness: 0.2 }), 0.15, 0.07, 0.08, tray);
tray.position.set(-2.0, 0, CZ + 0.2);
// a grey face pressed to the window of a shut door (Day 4 glass tap)
const faceTex = canvasTex(160, 224, (c, w, h) => {
  c.fillStyle = '#0d0f12'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#8e958c'; c.strokeStyle = '#111'; c.lineWidth = 6;
  c.beginPath(); c.arc(w / 2, 92, 58, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#e6ece2'; for (const x of [-22, 22]) { c.beginPath(); c.arc(w / 2 + x, 86, 11, 0, 7); c.fill(); }
  c.fillStyle = '#8e958c'; c.beginPath(); c.ellipse(118, 188, 26, 34, -0.3, 0, 7); c.fill(); c.stroke();
});
const faceInGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.35), new THREE.MeshStandardMaterial({ map: faceTex, emissive: '#ffffff', emissiveMap: faceTex, emissiveIntensity: 0.15 }));
faceInGlass.position.set(0.5, 1.55, 0.036); faceInGlass.visible = false;
doors[5].pivot.add(faceInGlass);
const corrLamps = [-10, 0, 10].map(x => { const p = new THREE.PointLight('#e6f2e8', 7, 11, 1.4); p.position.set(x, 2.4, CZ); corr.add(p); return p; });

// ================= RADIO ROOM (z +60) =================
const RZ = 60;
const rroom = new THREE.Group(); scene.add(rroom);
const paperTex = canvasTex(512, 360, (g, w, h) => {
  g.fillStyle = '#eee8d8'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(80,110,160,0.25)'; for (let y = 40; y < h; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = '#1b1b1b'; g.font = '700 46px Caveat';
  const words = ['COME', 'COME', 'COME  ALONE', 'COM  COME', 'ALONE  ALONE', 'DAY  ONE  OF  TEN'];
  const r = rng(5);
  words.forEach((wd, i) => { g.save(); g.translate(26 + r() * 30, 52 + i * 52); g.rotate((r() - 0.5) * 0.12); g.fillText(wd, 0, 0); g.restore(); });
});
const chair = new THREE.Group();
{
  const H = 2.6;
  box(5, 0.1, 5, std('#5b4f45'), 0, -0.05, RZ, rroom, false);
  box(5, 0.1, 5, M.ceil, 0, H + 0.05, RZ, rroom);
  box(5, H, 0.14, std('#3d4a52'), 0, H / 2, RZ - 2.5, rroom);
  box(0.14, H, 5, std('#3d4a52'), -2.5, H / 2, RZ, rroom);
  box(0.14, H, 5, std('#3d4a52'), 2.5, H / 2, RZ, rroom);
  box(2.8, H, 0.14, std('#3d4a52'), -1.1, H / 2, RZ + 2.5, rroom); // front wall, doorway at x 0.3..1.3
  box(1.2, H, 0.14, std('#3d4a52'), 1.9, H / 2, RZ + 2.5, rroom);
  box(1.0, 0.55, 0.14, std('#3d4a52'), 0.8, H - 0.27, RZ + 2.5, rroom);
  // acoustic foam squares
  const foam = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#26282c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1c1f'; for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) if ((x + y) / 32 % 2 === 0) g.fillRect(x, y, 32, 32); }, [6, 3]);
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.6), std('#fff', { map: foam })); fm.position.set(0, 1.75, RZ - 2.42); rroom.add(fm);
  // desk, mixer, mic, paper
  box(3.2, 0.06, 0.9, M.wood, 0, 0.76, RZ - 1.95, rroom);
  for (const x of [-1.5, 1.5]) box(0.06, 0.76, 0.85, M.dark, x, 0.38, RZ - 1.95, rroom);
  const mix = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#1d1f22'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { g.fillStyle = '#555'; g.fillRect(12 + i * 20, 20, 4, 60); g.fillStyle = '#ddd'; g.fillRect(8 + i * 20, 30 + (i * 37 % 40), 12, 8); g.fillStyle = i % 4 ? '#2ecc71' : '#e74c3c'; g.fillRect(10 + i * 20, 8, 8, 6); } });
  const mixer = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.45), [M.dark, M.dark, std('#fff', { map: mix, emissive: '#fff', emissiveMap: mix, emissiveIntensity: 0.4 }), M.dark, M.dark, M.dark]);
  mixer.position.set(0.7, 0.83, RZ - 2.0); mixer.castShadow = true; rroom.add(mixer);
  box(0.03, 0.55, 0.03, M.metal, -0.15, 1.05, RZ - 2.15, rroom);
  const arm = box(0.025, 0.025, 0.55, M.metal, -0.15, 1.33, RZ - 1.9, rroom); arm.rotation.x = 0.35;
  const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.2, 16), std('#2a2a2a', { metalness: 0.5, roughness: 0.4 }));
  mic.position.set(-0.15, 1.22, RZ - 1.62); mic.rotation.x = 1.2; mic.castShadow = true; rroom.add(mic);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.9 }));
  paper.rotation.x = -Math.PI / 2; paper.rotation.z = 0.12; paper.position.set(-0.75, 0.795, RZ - 1.75); paper.receiveShadow = true; rroom.add(paper);
  // ON AIR sign
  const onair = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#300'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3b30'; g.font = '800 54px "JetBrains Mono"'; g.fillText('ON AIR', 26, 66); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshStandardMaterial({ map: onair, emissive: '#fff', emissiveMap: onair, emissiveIntensity: 1.6 }));
  sign.position.set(1.4, 2.15, RZ - 2.42); rroom.add(sign);
  // cut cable from the mixer to the wall
  const c1 = box(0.035, 0.035, 0.6, M.dark, 1.3, 0.79, RZ - 2.2, rroom); c1.rotation.y = 1.2;
  const c2 = box(0.035, 0.6, 0.035, M.dark, 1.95, 0.5, RZ - 2.38, rroom);
  for (const [x, y, z] of [[1.62, 0.79, RZ - 2.32], [1.95, 0.84, RZ - 2.38]]) for (let i = 0; i < 4; i++) { const w = box(0.006, 0.006, 0.07, std('#c0763a', { metalness: 0.7 }), x, y, z, rroom, false); w.rotation.set(i * 0.6, i * 0.9, 0); }
  // swivel chair
  box(0.5, 0.07, 0.5, std('#222'), 0, 0.5, 0, chair); box(0.5, 0.55, 0.06, std('#222'), 0, 0.82, 0.24, chair);
  box(0.05, 0.45, 0.05, M.metal, 0, 0.25, 0, chair); box(0.55, 0.04, 0.06, M.metal, 0, 0.03, 0, chair); box(0.06, 0.04, 0.55, M.metal, 0, 0.03, 0, chair);
  chair.position.set(0.1, 0, RZ - 1.2); rroom.add(chair);
  // corridor glimpse beyond the doorway
  box(4, 0.1, 3, M.floor, 0.8, -0.05, RZ + 4, rroom, false); box(4, 2.6, 0.14, M.wall, 0.8, 1.3, RZ + 5.2, rroom);
}
const deskLamp = new THREE.PointLight('#ffcf94', 5, 6, 1.4); deskLamp.position.set(-1.2, 1.5, RZ - 1.6); rroom.add(deskLamp);
const doorLight = new THREE.PointLight('#cfe0ff', 6, 6, 1.4); doorLight.position.set(0.8, 2.2, RZ + 3.8); rroom.add(doorLight);

// ================= OUTSIDE (x +300) =================
const outside = new THREE.Group(); scene.add(outside);
const STADIUM = P(70, 0, 240), GATE = P(62, 0, 210), ROOF_Y = 18;
let stadiumLights, stadiumGlow, heli, alleyLamp, alleyLamp2;
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M.asphalt); g.rotation.x = -Math.PI / 2; g.position.set(...P(0, 0, 0)); g.receiveShadow = true; outside.add(g);
  // hospital block with a window grid; facade at z = -10, roof at y = 18
  const fac = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#b9b3a6'; c.fillRect(0, 0, w, h);
    const r = rng(4);
    for (let y = 30; y < h - 60; y += 56) for (let x = 20; x < w - 20; x += 50) { c.fillStyle = r() > 0.85 ? '#5b4b38' : '#1f2a33'; c.fillRect(x, y, 32, 36); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(x, y, 32, 4); }
    c.fillStyle = '#7c776c'; c.fillRect(0, h - 60, w, 60);
    c.fillStyle = '#c0392b'; c.font = '800 34px Montserrat'; c.fillText("SAINT HILDA'S HOSPITAL", 340, h - 20);
  });
  const hosp = new THREE.Mesh(new THREE.BoxGeometry(40, ROOF_Y, 20), [std('#a8a294'), std('#a8a294'), std('#7d7a72'), std('#a8a294'), std('#fff', { map: fac }), std('#a8a294')]);
  hosp.position.set(...P(0, ROOF_Y / 2, -20)); hosp.castShadow = hosp.receiveShadow = true; outside.add(hosp);
  // roof: railing + a stair hut + vents
  for (let x = -19.5; x <= 19.5; x += 1.5) box(0.06, 1.1, 0.06, M.metal, ...P(x, ROOF_Y + 0.55, -10.3), outside);
  box(40, 0.06, 0.06, M.metal, ...P(0, ROOF_Y + 1.1, -10.3), outside); box(40, 0.05, 0.05, M.metal, ...P(0, ROOF_Y + 0.6, -10.3), outside);
  box(3, 2.4, 3, std('#8d8a80'), ...P(-8, ROOF_Y + 1.2, -16), outside);
  box(2, 1.2, 1.5, std('#9a9ea0', { metalness: 0.4 }), ...P(6, ROOF_Y + 0.6, -15), outside);
  // pigeon ledge
  box(3, 0.15, 0.4, M.concrete, ...P(-6, 10, -9.8), outside);
  // canopy over the entrance
  box(8, 0.3, 4, M.concrete, ...P(0, 3.4, -8), outside);
  // car park lines + dusty cars
  for (let x = -18; x <= 18; x += 3) box(0.12, 0.01, 5, M.line, ...P(x, 0.01, 12), outside, false);
  const r = rng(9), cols = ['#5d6a74', '#7a2e2e', '#2f4f6f', '#8a8a83', '#2f2f33', '#6f6248'];
  for (let i = 0; i < 9; i++) {
    const x = -16.5 + Math.floor(r() * 12) * 3, z = 12;
    const c = std(cols[i % cols.length], { roughness: 0.7 });
    box(1.9, 0.75, 4.2, c, ...P(x, 0.55, z), outside); box(1.6, 0.6, 2.1, c, ...P(x, 1.2, z + 0.2), outside);
  }
  // road + pavement + bus stop
  box(400, 0.02, 8, std('#2a2c2f'), ...P(0, 0.01, 26), outside, false);
  for (let x = -190; x < 200; x += 8) box(3, 0.01, 0.2, M.line, ...P(x, 0.03, 26), outside, false);
  box(400, 0.15, 3, M.concrete, ...P(0, 0.07, 31.5), outside, false);
  box(3, 0.08, 1.2, std('#555b60'), ...P(10, 2.4, 32), outside); box(0.08, 2.4, 1.2, M.glass, ...P(8.5, 1.2, 32), outside, false); box(3, 2.4, 0.06, M.glass, ...P(10, 1.2, 32.6), outside, false);
  // city blocks around (left free: the north road to the hills at -x)
  const rr = rng(21);
  const win = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#4f5660'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2f36'; for (let y = 8; y < h; y += 16) for (let x = 6; x < w; x += 14) c.fillRect(x, y, 8, 10); });
  for (let i = 0; i < 140; i++) {
    const a = rr() * Math.PI * 2, d = 55 + rr() * 220;
    const x = Math.cos(a) * d, z = 60 + Math.sin(a) * d;
    if (x < -20 && Math.abs(z - 26 - (x + 20) * 0.25) < 40) continue; // keep the north road clear
    if (Math.hypot(x - 70, z - 240) < 55) continue; // keep the stadium clear
    if (z < -40 && Math.abs(x) < 40) continue;
    if (Math.abs(x) < 70 && z < 45) continue; // car park, road, near pavement
    { const t = Math.max(0, Math.min(1, ((x) * 70 + (z + 10) * 250) / (70 * 70 + 250 * 250))); if (Math.hypot(x - 70 * t, z + 10 - 250 * t) < 30) continue; } // line of sight roof -> stadium
    const h = 8 + rr() * rr() * 70, w = 10 + rr() * 16;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), std('#fff', { map: win }));
    m.position.set(...P(x, h / 2, z)); m.receiveShadow = true; outside.add(m);
  }
  // the north road, empty, out to low hills
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 420), std('#3b3e43')); road.rotation.x = -Math.PI / 2; road.rotation.z = -1.33;
  road.position.set(...P(-200, 0.03, -20)); outside.add(road);
  for (let i = 0; i < 7; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(60 + i * 8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#3d4a3c')); h.scale.y = 0.35; h.position.set(...P(-380 - i * 30, 0, -150 + i * 60)); outside.add(h); }
  // stadium: open ring, pitch, four light masts
  const ringTex = canvasTex(2048, 256, (c, w, h) => {
    c.fillStyle = '#c4c3bc'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#a9a8a1'; for (let x = 0; x < w; x += 64) c.fillRect(x, 70, 10, h - 70);
    c.fillStyle = '#23314f'; c.fillRect(0, 0, w, 70);
    c.fillStyle = '#ffffff'; c.font = '900 46px Montserrat'; for (const x of [80, 1104]) c.fillText('HOLLOWAY STADIUM', x, 52);
    c.fillStyle = '#7a1f1f'; c.fillRect(0, h - 16, w, 16);
  });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(32, 35, 14, 40, 1, true), std('#ffffff', { map: ringTex, emissive: '#ffffff', emissiveMap: ringTex, emissiveIntensity: 0.18, side: THREE.FrontSide }));
  ring.rotation.y = -1.0;
  ring.position.set(STADIUM[0], 7, STADIUM[2]); ring.castShadow = true; outside.add(ring);
  const pitch = new THREE.Mesh(new THREE.CircleGeometry(31, 40), std('#2f6b35', { emissive: '#1d4a22', emissiveIntensity: 0 }));
  pitch.rotation.x = -Math.PI / 2; pitch.position.set(STADIUM[0], 0.2, STADIUM[2]); outside.add(pitch);
  stadiumLights = glow('#fff6dc', 0);
  for (const a of [0.6, 2.2, 3.8, 5.4]) {
    const x = STADIUM[0] + Math.cos(a) * 38, z = STADIUM[2] + Math.sin(a) * 38;
    box(0.8, 30, 0.8, M.metal, x, 15, z, outside);
    const head = new THREE.Mesh(new THREE.BoxGeometry(5, 2.5, 1), stadiumLights); head.position.set(x, 31, z); head.lookAt(STADIUM[0], 0, STADIUM[2]); outside.add(head);
  }
  stadiumGlow = new THREE.PointLight('#fff1d6', 0, 160, 1.2); stadiumGlow.position.set(STADIUM[0], 40, STADIUM[2]); outside.add(stadiumGlow);
  stadiumGlow.userData.pitch = pitch;
  heli = new THREE.Group(); outside.add(heli);
  box(4, 2, 2, std('#5d7059', { emissive: '#22301f', emissiveIntensity: 1 }), 0, 1.5, 0, heli); box(4, 0.5, 0.5, std('#5d7059'), 4, 1.8, 0, heli); box(12, 0.1, 0.4, M.dark, 0, 2.8, 0, heli);
  box(1.2, 0.8, 2.05, glow('#ffe7a8', 2.5), -1.2, 1.7, 0, heli); heli.scale.setScalar(1.8);
  heli.position.set(STADIUM[0] - 6, 20, STADIUM[2] - 8);
  heli.userData.beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), glow('#ff3b30', 6)); heli.userData.beacon.position.set(0, 0.4, 0); heli.add(heli.userData.beacon);
  heli.userData.spot = new THREE.Mesh(new THREE.ConeGeometry(4, 20, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4cc', transparent: true, opacity: 0.18, depthWrite: false })); heli.userData.spot.position.set(0, -10, 0); heli.add(heli.userData.spot);
  // gate in the ring facing the hospital
  box(8, 6, 5, std('#2a2c30'), GATE[0], 3, GATE[2] - 1, outside);
  box(9, 1.4, 0.3, glow('#ffd23a', 0.6), GATE[0], 6.6, GATE[2] - 3.6, outside);
  // fire escape on the +x side of the hospital (x = 20), lit by a sodium lamp
  alleyLamp = new THREE.PointLight('#ffb46a', 0, 30, 1.2); alleyLamp.position.set(...P(23.5, 5, -11.5)); outside.add(alleyLamp);
  alleyLamp2 = new THREE.PointLight('#ffb46a', 0, 22, 1.2); alleyLamp2.position.set(...P(23, 14, -13)); outside.add(alleyLamp2);
  box(0.3, 0.2, 0.3, glow('#ffd59a', 3), ...P(21.2, 5.2, -11.5), outside);
  for (let i = 0; i < 6; i++) {
    const y = 3 + i * 3;
    box(1.6, 0.08, 3, std('#3a3d40', { metalness: 0.5 }), ...P(20.9, y, -14), outside);
    const st = box(1.4, 0.06, 3.6, std('#3a3d40', { metalness: 0.5 }), ...P(20.9, y - 1.5, i % 2 ? -11.5 : -16.5), outside); st.rotation.x = (i % 2 ? -1 : 1) * 0.72;
    box(0.04, 1, 3, M.metal, ...P(21.7, y + 0.5, -14), outside);
  }
}
const crowdTex = canvasTex(1024, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); const r = rng(33);
  for (let i = 0; i < 420; i++) {
    const x = r() * w, y = 60 + r() * (h - 70), s = 6 + r() * 4;
    g.strokeStyle = '#7d847b'; g.lineWidth = s * 0.35; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 2.4); g.stroke();
    g.fillStyle = '#7d847b'; g.beginPath(); g.arc(x, y - s * 2.9, s * 0.6, 0, 7); g.fill();
  }
});
const crowd = new THREE.Mesh(new THREE.PlaneGeometry(70, 14), new THREE.MeshStandardMaterial({ map: crowdTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
crowd.position.set(GATE[0] - 4, 6.4, GATE[2] - 10); outside.add(crowd);

// ---------- 2D animal sprites on camera-facing planes ----------
class Sprite {
  constructor(wm, hm, res, draw) {
    this.wm = wm; this.hm = hm; this.draw = draw;
    const c = document.createElement('canvas'); c.width = res; c.height = Math.round(res * hm / wm);
    this.c = c; this.g = c.getContext('2d');
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(wm, hm); geo.translate(0, hm / 2, 0);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: '#fff', emissiveMap: this.tex, emissiveIntensity: 0.06 }));
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5 });
    scene.add(this.mesh);
  }
  set(p, at, scale = 1) {
    const { g, c } = this, k = c.width / this.wm;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    g.setTransform(k, 0, 0, -k, c.width / 2, c.height);
    g.lineCap = g.lineJoin = 'round';
    this.draw(g, p);
    this.tex.needsUpdate = true;
    this.mesh.position.set(...at); this.mesh.scale.setScalar(scale);
    this.mesh.rotation.set(0, Math.atan2(camera.position.x - at[0], camera.position.z - at[2]), 0);
    this.mesh.visible = true;
  }
  hide() { this.mesh.visible = false; }
}
// crow / pigeon in profile. p = {f: facing ±1, beak: 0..1, flap: -1..1 (null = folded), tilt, hurt, splint, col}
function drawBird(g, p) {
  const f = p.f || 1, col = p.col || '#16171b', hi = p.hi || '#2c2f38';
  g.save();
  if (p.hurt) { g.translate(0, 0.02); g.rotate(-f * 0.45); }
  if (p.hop) g.translate(0, p.hop);
  // legs
  if (!p.hurt) { g.strokeStyle = '#2a2a2a'; g.lineWidth = 0.014; for (const dx of [-0.02, 0.03]) { g.beginPath(); g.moveTo(dx * f, 0.12); g.lineTo(dx * f + 0.01 * f, 0.0); g.lineTo(dx * f + 0.05 * f, 0.0); g.stroke(); } }
  // tail
  g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 0.008;
  g.beginPath(); g.moveTo(-0.08 * f, 0.17); g.lineTo(-0.3 * f, 0.1); g.lineTo(-0.29 * f, 0.06); g.lineTo(-0.06 * f, 0.12); g.closePath(); g.fill(); g.stroke();
  // body
  g.beginPath(); g.ellipse(0, 0.2, 0.15, 0.09, f * 0.25, 0, 7); g.fill(); g.stroke();
  // wings
  if (p.flap == null) { g.fillStyle = hi; g.beginPath(); g.ellipse(-0.03 * f, 0.21, 0.11, 0.055, f * 0.3, 0, 7); g.fill(); }
  else {
    const a = p.flap;
    for (const s of [1, 0.75]) {
      g.fillStyle = s === 1 ? col : hi; g.beginPath(); g.moveTo(0.02 * f, 0.25);
      g.quadraticCurveTo(-0.1 * f, 0.25 + 0.3 * a * s, -0.25 * f, 0.22 + 0.42 * a * s);
      g.lineTo(-0.12 * f, 0.2); g.closePath(); g.fill(); g.stroke();
    }
  }
  if (p.splint) { g.strokeStyle = '#f4efe2'; g.lineWidth = 0.022; g.beginPath(); g.moveTo(-0.12 * f, 0.18); g.lineTo(0.06 * f, 0.25); g.stroke(); g.strokeStyle = '#d9d2bf'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(-0.04 * f, 0.2); g.lineTo(-0.02 * f, 0.215); g.stroke(); }
  if (p.bent) { g.fillStyle = col; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(0, 0.24); g.lineTo(0.1 * f, 0.42); g.lineTo(0.22 * f, 0.36); g.lineTo(0.06 * f, 0.22); g.closePath(); g.fill(); g.stroke(); }
  // head + beak
  g.save(); g.translate(0.13 * f, 0.28); g.rotate((p.tilt || 0) * f);
  g.fillStyle = col; g.strokeStyle = '#000'; g.beginPath(); g.arc(0, 0, 0.065, 0, 7); g.fill(); g.stroke();
  const o = (p.beak || 0) * 0.35;
  g.fillStyle = p.beakCol || '#3b3d42';
  g.beginPath(); g.moveTo(0.045 * f, 0.015); g.lineTo(0.15 * f, -0.005 + o * 0.06); g.lineTo(0.05 * f, -0.01); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(0.045 * f, -0.012); g.lineTo(0.13 * f, -0.03 - o * 0.08); g.lineTo(0.045 * f, -0.03); g.closePath(); g.fill(); g.stroke();
  // eye: pale ring + dark pupil (clever)
  g.fillStyle = p.eyeRing || '#d9dde6'; g.beginPath(); g.arc(0.02 * f, 0.018, 0.016, 0, 7); g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.arc(0.024 * f, 0.018, 0.009, 0, 7); g.fill();
  if (p.hurt) { g.strokeStyle = '#000'; g.lineWidth = 0.006; g.beginPath(); g.moveTo(0.005 * f, 0.012); g.lineTo(0.04 * f, 0.022); g.stroke(); }
  g.restore();
  g.restore();
}
function drawDeer(g, p) {
  const f = p.f || 1, step = p.step || 0;
  g.strokeStyle = '#2a1d12'; g.lineWidth = 0.05;
  for (const [x, ph] of [[-0.35, 0], [-0.25, 1.6], [0.3, 3.1], [0.4, 4.7]]) { const sw = Math.sin(step + ph) * 0.08; g.beginPath(); g.moveTo(x * f, 0.75); g.lineTo((x + sw) * f, 0.38); g.lineTo((x + sw * 0.6) * f, 0.0); g.stroke(); }
  g.fillStyle = '#8a5a35'; g.strokeStyle = '#2a1d12'; g.lineWidth = 0.025;
  g.beginPath(); g.ellipse(0, 0.8, 0.5, 0.2, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(0.35 * f, 0.88); g.lineTo(0.55 * f, 1.25); g.lineTo(0.65 * f, 1.2); g.lineTo(0.5 * f, 0.8); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(0.66 * f, 1.27, 0.14, 0.08, f * -0.3, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(0.55 * f, 1.38, 0.04, 0.09, f * 0.5, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#000'; g.beginPath(); g.arc(0.68 * f, 1.3, 0.018, 0, 7); g.fill();
  g.fillStyle = '#f2ead8'; g.beginPath(); g.ellipse(-0.5 * f, 0.85, 0.05, 0.07, 0, 0, 7); g.fill();
}
function drawFox(g, p) {
  const f = p.f || 1;
  g.fillStyle = '#d0661f'; g.strokeStyle = '#2a1408'; g.lineWidth = 0.02;
  g.beginPath(); g.moveTo(-0.15 * f, 0.08); g.quadraticCurveTo(-0.5 * f, 0.05, -0.55 * f, 0.2); g.quadraticCurveTo(-0.4 * f, 0.18, -0.12 * f, 0.15); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(-0.54 * f, 0.19, 0.04, 0, 7); g.fill();
  g.fillStyle = '#d0661f'; g.beginPath(); g.ellipse(0, 0.22, 0.17, 0.22, f * 0.2, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = '#2a1408'; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.08 * f, 0.1); g.lineTo(0.1 * f, 0); g.stroke();
  g.save(); g.translate(0.08 * f, 0.47);
  g.fillStyle = '#d0661f'; g.strokeStyle = '#2a1408'; g.lineWidth = 0.02;
  g.beginPath(); g.arc(0, 0, 0.1, 0, 7); g.fill(); g.stroke();
  for (const dx of [-0.06, 0.05]) { g.beginPath(); g.moveTo(dx, 0.06); g.lineTo(dx + 0.02, 0.18); g.lineTo(dx + 0.06, 0.07); g.closePath(); g.fill(); g.stroke(); }
  const o = p.mouth || 0;
  g.fillStyle = '#d0661f'; g.beginPath(); g.moveTo(0.06 * f, 0.02); g.lineTo(0.22 * f, -0.02); g.lineTo(0.06 * f, -0.05 - o * 0.03); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0.06 * f, -0.04); g.lineTo(0.18 * f, -0.04 - o * 0.06); g.lineTo(0.06 * f, -0.07 - o * 0.04); g.closePath(); g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.arc(0.22 * f, -0.02, 0.018, 0, 7); g.fill(); g.beginPath(); g.arc(0.06 * f, 0.03, 0.016, 0, 7); g.fill();
  g.restore();
}
const beeper = new Sprite(0.8, 0.7, 640, drawBird);
const pigeons = [0, 1].map(() => new Sprite(0.8, 0.7, 384, drawBird));
const deer = new Sprite(1.8, 1.6, 512, drawDeer);
const fox = new Sprite(1.4, 0.8, 512, drawFox);
const SPRITES = [beeper, ...pigeons, deer, fox];

// ---------- figures ----------
const you = new Figure(STYLE.patient);
const guard = new Figure(STYLE.guard);
const infected = [...Array(8)].map(() => new Figure(STYLE.infected));
const kids = [new Figure(STYLE.you), new Figure(STYLE.woman)];
const FIGS = [you, guard, ...infected, ...kids];
FIGS.forEach(f => scene.add(f.mesh));
const sgn = v => (v >= 0 ? 1 : -1);
function screenSide(at, dirWorld) {
  const dx = camera.position.x - at[0], dz = camera.position.z - at[2], th = Math.atan2(dx, dz);
  return dirWorld[0] * Math.cos(th) - dirWorld[1] * Math.sin(th);
}
const faceTo = (from, to) => sgn(screenSide(from, [to[0] - from[0], to[2] - from[2]]));
function walker(fig, from, dirXZ, d, o = {}) {
  const at = [from[0] + dirXZ[0] * d, from[1] || 0, from[2] + dirXZ[1] * d];
  fig.set({ ...walk(d, sgn(screenSide(at, dirXZ)), { lean: o.lean ?? 0.1 }), ...o }, at, camera, o.hires);
  return at;
}
function lying(fig, pose, feet, hires) { // flat on its back, head toward -x
  fig.set(pose, feet, camera, hires);
  fig.mesh.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
}
function crawl(d, dir) {
  const ph = d * 5, s = Math.sin(ph);
  return { hip: [0, 0.42], lean: 1.15 * dir, headTilt: -0.7 * dir, facing: dir,
    kneeL: [(-0.05 + 0.08 * s) * dir, 0.04], footL: [-0.45 * dir, 0.05], kneeR: [(-0.05 - 0.08 * s) * dir, 0.04], footR: [-0.42 * dir, 0.06],
    handL: [(0.52 + 0.1 * s) * dir, 0.02], handR: [(0.52 - 0.1 * s) * dir, 0.02], armBendL: dir, armBendR: dir, eyes: 'open', look: [1, 0.3] };
}

// ---------- camera ----------
function setCam(pos, look, fov, t, shake = 0) {
  const sx = noise(t, 1.3, 1) * shake, sy = noise(t, 1.1, 2) * shake, sz = noise(t, 0.9, 3) * shake * 0.5;
  camera.position.set(pos[0] + sx, pos[1] + sy, pos[2] + sz);
  camera.up.set(0, 1, 0);
  camera.lookAt(look[0] + sx * 0.5, look[1] + sy * 0.5, look[2]);
  camera.rotateZ(noise(t, 0.7, 4) * shake * 0.3);
  camera.fov = fov; camera.updateProjectionMatrix();
}
// move from a -> b with eased s.u; look can be [from,to] pairs
function move(s, a, b, look, fov = [45, 45], shake = 0.006, ease = eio) {
  const k = ease(s.u);
  const lk = Array.isArray(look[0]) ? lv(look[0], look[1], k) : look;
  setCam(lv(a, b, k), lk, lerp(fov[0], fov[1], k), s.t, shake);
}
const talk = (s, rate = 9) => (s.line.who && s.t > s.line.start && s.t < s.line.end ? 0.5 + 0.5 * Math.sin(s.t * rate) : 0);

// ---------- the world state per shot ----------
let ST; // per-frame state flags reset in seek()
function resetState() {
  ST = { mood: 'day', set: 'ward', monitor: 1, radio: 0, lamp: 1, corrLamp: 1, doorsOpen: 0, chairs: 0, sandwich: false, frame: false, stadium: 0, crowd: false, heli: false, blanket: true };
}
function applyState(t) {
  setMood(ST.mood);
  const sets = { ward: [-1, 1.2, -1], corridor: [0, 1.2, CZ], radio: [0, 1.2, RZ], outside: P(0, 0, 10) };
  const span = ST.set === 'outside' ? 70 : 10;
  const dir = ST.set === 'ward' ? [0.35, 0.5, -1] : ST.mood === 'night' ? [-0.4, 1, 0.5] : [0.5, 0.8, 0.45];
  aimSun(sets[ST.set], dir, span);
  ward.visible = ST.set === 'ward'; corr.visible = ST.set === 'corridor'; rroom.visible = ST.set === 'radio'; outside.visible = ST.set === 'outside';
  drawEcg(t, ST.monitor);
  monGlow.intensity = ST.monitor ? 1.2 : 0;
  wardLamp.intensity = ST.lamp * (ST.mood === 'night' ? 0 : 5);
  radioDial.emissiveIntensity = ST.radio ? 1.8 + 0.5 * noise(t, 6, 3) : 0;
  radioLight.intensity = ST.radio ? 1.4 : 0;
  corrLamps.forEach((p, i) => { p.intensity = ST.corrLamp * (ST.mood === 'night' ? 1.6 : 7) * (i === 1 && noise(t, 7, 9) > 0.7 ? 0.25 : 1); });
  doors.forEach((d, i) => { const open = ST.doorsOpen === 'all' ? 1 : ST.doorsOpen === 'some' ? (i % 3 === 0 ? 1 : 0) : 0; d.pivot.rotation.y = d.side * -1.2 * open; });
  chairs.forEach((c, i) => { c.visible = ST.chairs === 'all' ? true : ST.chairs === 'some' ? i % 3 === 0 && i < ST.chairN : false; });
  tray.visible = ST.sandwich; frameProp.visible = ST.frame; blanket.visible = ST.blanket;
  stadiumLights.emissiveIntensity = ST.stadium * 6; stadiumGlow.intensity = ST.mood === 'night' ? ST.stadium * 700 : 0;
  stadiumGlow.userData.pitch.material.emissiveIntensity = ST.stadium * 0.8;
  crowd.visible = ST.crowd; heli.visible = ST.heli;
  crowd.rotation.y = Math.atan2(camera.position.x - crowd.position.x, camera.position.z - crowd.position.z);
  heli.userData.beacon.material.emissiveIntensity = Math.sin(t * 6) > 0.3 ? 8 : 0.5;
  heli.rotation.y = 0.3 * Math.sin(t * 0.4); heli.position.y = 20 + 0.4 * Math.sin(t * 1.3);
  alleyLamp.intensity = ST.mood === 'night' || ST.mood === 'dusk' ? 14 : 0; alleyLamp2.intensity = ST.mood === 'night' ? 9 : 0;
  faceInGlass.visible = !!ST.face;
}

// staging helpers
const BED_SIT = [-2.75, 0, WARD.bedZ + 0.56];
const sitBed = (o = {}, hires) => {
  const p = sit({ facing: o.facing ?? 0, ...o });
  Object.assign(p, { hip: [0, 0.68], kneeL: [-0.15, 0.62], kneeR: [0.15, 0.62], footL: [-0.17, 0.02], footR: [0.17, 0.02], handL: o.handL || [-0.2, 0.7], handR: o.handR || [0.2, 0.7] });
  you.set({ ...p, eyes: o.eyes || 'open', look: o.look }, BED_SIT, camera, hires);
};
const floorSit = (o = {}) => ({ hip: [0, 0.2], lean: o.lean || 0, headTilt: o.headTilt || 0, facing: o.facing ?? 0,
  kneeL: [-0.24, 0.5], kneeR: [0.24, 0.5], footL: [-0.4, 0.02], footR: [0.4, 0.02],
  handL: o.handL || [-0.26, 0.5], handR: o.handR || [0.26, 0.5], armBendL: 1, armBendR: -1, eyes: o.eyes || 'open', look: o.look });
const perch = (p, at, scale = 1) => beeper.set({ f: 1, ...p }, at, scale);

// ---------- shots ----------
const SHOTS = {
  // COLD OPEN
  crow_chest(s) { ST.mood = 'morning';
    move(s, [-0.6, 2.9, -1.0], [-1.3, 2.25, -1.5], [[-2.6, 0.6, -2.2], [-2.6, 0.75, -2.2]], [46, 40], 0.004);
    lying(you, { ...stand({ eyes: s.u > 0.55 ? 'wide' : 'closed' }) }, [WARD.feetX, 0.8, WARD.bedZ], true);
    perch({ f: -1, tilt: 0.1 * Math.sin(s.t * 2) }, [-2.5, 0.83, WARD.bedZ + 0.02], 0.9);
  },
  crow_tilt(s) { ST.mood = 'morning';
    setCam([-2.0, 1.75, -1.3], [-2.55, 0.85, -2.2], 38, s.t, 0.003);
    lying(you, stand({ eyes: 'wide', look: [0.6, 0] }), [WARD.feetX, 0.8, WARD.bedZ], true);
    perch({ f: -1, tilt: 0.45 * smooth(s.u * 2) }, [-2.5, 0.83, WARD.bedZ + 0.02], 0.9);
  },
  crow_steff(s) { ST.mood = 'morning';
    setCam([-2.25, 1.35, -1.6], [-2.6, 0.95, -2.2], 30, s.t, 0.003);
    lying(you, stand({ eyes: 'wide', look: [0.8, 0] }), [WARD.feetX, 0.8, WARD.bedZ], true);
    perch({ f: -1, tilt: 0.3, beak: talk(s, 12) }, [-2.5, 0.83, WARD.bedZ + 0.02], 0.9);
  },
  window_city(s) { ST.mood = 'morning';
    move(s, [0.2, 1.6, -1.2], [0.9, 1.6, -2.4], [1.6, 1.7, -6], [50, 44], 0.003);
  },
  radio_bed(s) { ST.mood = 'morning'; ST.radio = 1;
    move(s, [-2.9, 1.15, -0.4], [-3.25, 1.0, -0.75], [-3.85, 0.82, -1.15], [42, 34], 0.003);
  },
  broadcast_1(s) { ST.mood = 'morning'; ST.radio = 1;
    move(s, [-3.3, 0.98, -0.8], [-3.5, 0.9, -0.95], [-3.88, 0.82, -1.15], [30, 24], 0.002, x => x);
    return { ticker: 'EMERGENCY BROADCAST' };
  },
  promise(s) { ST.mood = 'morning';
    move(s, [1.4, 1.5, 1.6], [0.9, 1.4, 1.0], [-2.4, 1.0, -2.2], [44, 40]);
    sitBed({ facing: 0, eyes: 'half', lean: -0.15 });
    perch({ f: 1 }, [-2.0, 2.33, -1.45], 0.8);
  },
  title_card(s) { ST.mood = 'night'; ST.lamp = 0;
    move(s, [1.6, 1.5, 2.2], [1.2, 1.5, 1.8], [-2.4, 1.0, -2.2], [44, 42]);
    sitBed({ facing: 0, eyes: 'wide' });
    return { title: 'THE BROADCAST', tint: 0.6 };
  },
  // DAY 1
  place_card(s) { ST.set = 'outside'; ST.mood = 'morning';
    move(s, P(-14, 2, 40), P(-10, 3, 34), [P(0, 9, -10), P(0, 10, -10)], [48, 44], 0.004);
    return { card: ["SAINT HILDA'S HOSPITAL", 'WARD 7 · DAY 1'] };
  },
  drip_date(s) { ST.mood = 'morning';
    move(s, [-1.0, 1.75, -2.4], [-1.1, 1.74, -2.6], [-1.25, 1.72, -3.0], [30, 22], 0.002);
  },
  legs_fail(s) { ST.mood = 'morning'; ST.blanket = false;
    setCam([0.6, 1.3, 0.6], [-1.3, 0.5, -1.6], 46, s.t, 0.01);
    const k = eout(s.u * 1.6);
    const at = [-1.0, 0, -1.3];
    const a = stand({ facing: 0, eyes: 'wide' }), b = floorSit({ eyes: 'wide', lean: -0.2 });
    const mix = (u, v) => [lerp(u[0], v[0], k), lerp(u[1], v[1], k)];
    const kneeA = [-0.16, 0.48], kneeB = [0.16, 0.48];
    you.set({ ...b, hip: mix(a.hip, b.hip), lean: lerp(0, -0.2, k), kneeL: mix(kneeA, b.kneeL), kneeR: mix(kneeB, b.kneeR), footL: mix(a.footL, b.footL), footR: mix(a.footR, b.footR),
      handL: mix([-0.4, 1.0], b.handL), handR: mix([0.4, 1.0], b.handR) }, at, camera, true);
  },
  crow_beeps(s) { ST.mood = 'morning';
    move(s, [-2.3, 1.8, -1.2], [-2.6, 1.8, -1.6], [-3.9, 1.75, -2.95], [40, 34], 0.003);
    perch({ f: -1, beak: Math.sin(s.t * Math.PI * 2) > 0.7 ? 1 : 0, tilt: 0.2 }, [-3.85, 1.83, -2.95], 0.8);
  },
  name_beeper(s) { ST.mood = 'morning';
    move(s, [1.1, 1.4, 1.0], [0.8, 1.3, 0.7], [-1.2, 0.55, -1.4], [44, 40]);
    you.set(floorSit({ lean: -0.1, eyes: 'happy', look: [-0.6, -0.3] }), [-1.0, 0, -1.3], camera, true);
    perch({ f: -1, beak: talk(s), tilt: 0.25 }, [-0.25, 0, -1.0], 0.85);
  },
  carpark_line(s) { ST.set = 'outside'; ST.mood = 'dusk';
    move(s, P(3, 9, -8.8), P(2.5, 8.6, -8.6), P(-3, 0, 9), [30, 26], 0.003);
    infected.forEach((f, i) => walker(f, P(-10 - i * 1.6, 0, 8), [1, 0], 4 + s.tl * 0.9, { lean: 0.05 }));
  },
  not_people(s) { ST.set = 'outside'; ST.mood = 'dusk';
    setCam(P(-2, 1.0, 10.5), P(-6, 1.3, 7), 40, s.t, 0.004);
    infected.forEach((f, i) => walker(f, P(-24 - i * 1.6, 0, 7), [1, 0], 14 + s.tl * 0.9, { lean: 0.05, hires: i < 3, look: [0, 0] }));
  },
  beeper_quiet(s) { ST.mood = 'dusk'; ST.lamp = 0;
    setCam([-0.6, 1.5, 0.4], [1.6, 1.4, -3.4], 44, s.t, 0.004);
    you.set(stand({ facing: 1, look: [1, 0], handR: [0.4, 0.95] }), [1.75, 0, -2.95], camera, true);
    perch({ f: 1, beak: talk(s) }, [0.75, 0.93, -3.3], 0.8);
    return { tint: 0.85 };
  },
  // DAY 2
  water_problem(s) { ST.set = 'corridor'; ST.mood = 'day';
    move(s, [-6, 0.6, CZ + 0.9], [-4.5, 0.65, CZ + 0.9], [10, 0.6, CZ], [52, 50], 0.006);
    you.set(crawl(s.tl * 0.5, sgn(screenSide([-4, 0, CZ], [1, 0]))), [-3.6 + s.tl * 0.25, 0, CZ - 0.1], camera, true);
  },
  footsteps(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.corrLamp = 0.5;
    setCam([-1.5, 0.15, CZ], [14, 0.6, CZ], 40, s.t, 0.003);
    walker(guard, [15, 0, CZ + 0.3], [-1, 0], s.tl * 0.6, { lean: 0.02 });
    return { tint: 0.9 };
  },
  guard_corridor(s) { ST.set = 'corridor'; ST.mood = 'day';
    move(s, [6.5, 1.5, CZ + 1.0], [6.0, 1.5, CZ + 1.0], [10, 1.4, CZ], [40, 34]);
    walker(guard, [14, 0, CZ + 0.4], [-1, 0], 2 + s.tl * 0.6, { lean: 0.02, hires: true, look: [0, 0] });
  },
  guard_tries(s) { ST.set = 'corridor'; ST.mood = 'day';
    setCam([5.2, 1.5, CZ + 0.9], [8, 1.2, CZ - 1.3], 38, s.t, 0.004);
    guard.set({ ...stand({ facing: 1, handR: [0.55, 0.95], look: [0.5, 0] }) }, [7.3, 0, CZ - 0.75], camera, true);
  },
  laundry_cart(s) { ST.set = 'corridor'; ST.mood = 'day';
    setCam([-0.5, 1.5, CZ + 1.0], [2.2, 0.8, CZ - 0.75], 44, s.t, 0.006);
    const k = eio(s.u);
    you.set({ ...sit({ facing: 1 }), hip: [0, lerp(0.5, 0.2, k)], eyes: 'wide' }, [2.2, 0.3 + 0.2 * (1 - k), CZ - 0.75], camera, true);
  },
  guard_chair(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.chairs = 'some'; ST.chairN = 6; ST.doorsOpen = 'some';
    setCam([2.15, 1.08, CZ - 0.72], [7.5, 0.95, CZ - 0.9], 44, s.t, 0.004);
    guard.set(stand({ facing: 1, handL: [0.3, 0.6], handR: [0.5, 0.55] }), [7.2, 0, CZ - 0.5], camera, true);
    return { tint: 0.9 };
  },
  guard_marks(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.chairs = 'some'; ST.chairN = 30; ST.doorsOpen = 'some';
    move(s, [-14.5, 2.2, CZ], [-12, 2.1, CZ], [10, 0.5, CZ], [46, 42], 0.004);
  },
  beeper_clever(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.chairs = 'some'; ST.chairN = 30; ST.doorsOpen = 'some';
    setCam([1.4, 1.05, CZ + 0.1], [2.2, 0.95, CZ - 0.75], 30, s.t, 0.003);
    perch({ f: 1, beak: talk(s), tilt: 0.2 }, [2.0, 0.95, CZ - 0.55], 0.75);
  },
  cart_dark(s) { ST.set = 'corridor'; ST.mood = 'night'; ST.corrLamp = 0.3; ST.chairs = 'some'; ST.chairN = 30; ST.doorsOpen = 'some';
    move(s, [-4, 1.6, CZ + 1], [-3, 1.6, CZ + 1], [2.2, 0.8, CZ - 0.75], [44, 40], 0.003);
    return { tint: 0.75 };
  },
  // DAY 3
  frame_stand(s) { ST.mood = 'day'; ST.frame = true;
    frameProp.position.set(-0.7, 0, -1.0); frameProp.rotation.y = 0;
    move(s, [1.5, 1.3, 1.5], [1.2, 1.3, 1.1], [-0.8, 0.9, -1.2], [42, 40]);
    you.set({ ...stand({ facing: 0, handL: [-0.26, 0.86], handR: [0.26, 0.86], eyes: 'open', look: [0, -0.3] }), lean: 0.12 * Math.sin(s.t * 3) * 0.3 }, [-0.7, 0, -1.25], camera, true);
  },
  deer_street(s) { ST.set = 'outside'; ST.mood = 'day';
    setCam(P(-3, 8.5, -9.2), P(4, 0.5, 26), 34, s.t, 0.003);
    deer.set({ f: sgn(screenSide(P(0, 0, 26), [1, 0])), step: s.tl * 4 }, P(-2 + s.tl * 0.7, 0, 25.5), 1);
  },
  pigeons_ledge(s) { ST.set = 'outside'; ST.mood = 'day';
    setCam(P(-6, 10.6, -7.6), P(-6, 10.3, -9.8), 40, s.t, 0.003);
    const ph = Math.floor(s.tl * 2.2) % 2;
    pigeons[0].set({ f: sgn(screenSide(P(-6, 0, -9.8), [1, 0])), col: '#7d8590', hi: '#a3aab3', beakCol: '#555', eyeRing: '#e47d3a', beak: ph ? 0 : talk(s, 14), hop: ph ? 0 : 0.02 }, P(-6.35, 10.08, -9.8), 0.75);
    pigeons[1].set({ f: -sgn(screenSide(P(-6, 0, -9.8), [1, 0])), col: '#6f7782', hi: '#959ca6', beakCol: '#555', eyeRing: '#e47d3a', beak: ph ? talk(s, 14) : 0 }, P(-5.65, 10.08, -9.8), 0.75);
  },
  fox_morning(s) { ST.set = 'outside'; ST.mood = 'day';
    move(s, P(13.5, 1.2, 28), P(13, 1.0, 29), P(10, 0.4, 31.8), [36, 32], 0.003);
    fox.set({ f: sgn(screenSide(P(10, 0, 31.8), [1, 0])), mouth: talk(s, 10) }, P(10.2, 0.15, 31.6), 1.1);
  },
  animals_fine(s) { ST.set = 'outside'; ST.mood = 'day';
    move(s, P(-18, 4, 46), P(-14, 4, 44), P(4, 1, 26), [44, 40], 0.004);
    deer.set({ f: sgn(screenSide(P(0, 0, 26), [1, 0])), step: s.tl * 4 }, P(-4 + s.tl * 0.7, 0, 25.5), 1);
    fox.set({ f: -1 }, P(10.2, 0.15, 31.6), 1.1);
  },
  beeper_words(s) { ST.mood = 'day';
    move(s, [0.8, 1.3, 0.2], [0.5, 1.3, -0.2], [-2.2, 1.0, -2.0], [40, 36]);
    sitBed({ facing: 1, look: [0.6, 0.2] });
    perch({ f: -1, beak: 0, tilt: 0.3 * Math.sin(s.t * 1.5) }, [-1.45, 0.64, WARD.bedZ + 0.25], 0.8);
  },
  why_stay(s) { ST.mood = 'dusk';
    move(s, [0.6, 1.4, 1.4], [0.3, 1.35, 1.1], [-2.4, 0.95, -1.7], [42, 38]);
    sitBed({ facing: 1, look: [0.7, -0.2] }, true);
    perch({ f: -1, tilt: 0.4 }, [-1.55, 0.64, WARD.bedZ + 0.25], 0.8);
  },
  beeper_warm(s) { ST.mood = 'dusk';
    setCam([-1.2, 1.1, -1.3], [-1.6, 0.85, -1.95], 28, s.t, 0.003);
    perch({ f: -1, beak: talk(s), tilt: -0.2 }, [-1.55, 0.64, WARD.bedZ + 0.25], 0.8);
    return { tint: 1 };
  },
  radio_d3(s) { ST.mood = 'dusk'; ST.radio = 1; return SHOTS.broadcast_1(s, true) || { ticker: 'EMERGENCY BROADCAST · DAY 3' }; },
  // DAY 4
  food_problem(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.chairs = 'some'; ST.chairN = 30; ST.doorsOpen = 'some';
    move(s, [-9, 1.4, CZ + 1], [-8, 1.4, CZ + 1], [-4, 0.9, CZ], [44, 42]);
    walker(you, [-7.5, 0, CZ - 0.2], [1, 0], s.tl * 0.35, { lean: 0.25, hires: true, handL: [0.5, 0.85], handR: [0.55, 0.85] });
  },
  sandwich_tray(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.sandwich = true;
    move(s, [-2.6, 0.7, CZ + 0.8], [-2.4, 0.5, CZ + 0.6], [-2.0, 0.05, CZ + 0.2], [36, 28], 0.002);
  },
  reach(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.sandwich = true;
    setCam([1.4, 1.25, CZ + 0.9], [-2.4, 0.7, CZ + 0.1], 44, s.t, 0.004);
    const k = eio(s.u), dir = faceTo([-2.9, 0, CZ], [-2, 0, CZ]);
    you.set({ ...stand({ facing: dir }), lean: lerp(0.2, 0.75, k) * dir, hip: [0, lerp(0.93, 0.8, k)], handR: [lerp(0.3, 0.75, k) * dir, lerp(0.6, 0.25, k)], eyes: 'open', look: [0.6, -0.6] }, [-2.9, 0, CZ + 0.1], camera, true);
  },
  beeper_no(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.sandwich = true;
    setCam([1.2, 1.3, CZ + 0.9], [-2.6, 0.9, CZ + 0.1], 44, s.t, 0.012);
    you.set({ ...stand({ facing: -1, eyes: 'wide' }), lean: -0.1 }, [-3.0, 0, CZ + 0.1], camera, true);
    perch({ f: 1, flap: Math.sin(s.t * 22), beak: 1 }, [-2.35, 0.75 + 0.06 * Math.sin(s.t * 22), CZ + 0.15], 0.9);
  },
  door_slam(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.doorsOpen = s.u < 0.15 ? 'some' : 0;
    setCam([-12, 1.6, CZ], [12, 1.1, CZ], 50, s.t, 0.006 + 0.05 * Math.exp(-Math.max(0, s.tl - 0.3) * 4));
    return { tint: 0.9 };
  },
  trap(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.corrLamp = 0.5;
    move(s, [1.6, 1.4, CZ + 0.9], [0.9, 1.35, CZ + 0.8], [-3, 1.1, CZ], [42, 36]);
    you.set(stand({ facing: 0, eyes: 'wide', look: [0.8, 0.1] }), [-3, 0, CZ], camera, true);
    return { tint: 0.85 };
  },
  glass_tap(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.corrLamp = 0.5;
    setCam([5.2, 1.55, CZ + 0.5], [8.0, 1.5, CZ - 1.3], 30, s.t, 0.004);
    ST.face = true;
    move(s, [6.2, 1.5, CZ + 0.9], [7.0, 1.52, CZ + 0.2], [8.0, 1.5, CZ - 1.3], [40, 30], 0.003);
    return { tint: 0.85 };
  },
  crawl_away(s) { ST.set = 'outside'; ST.mood = 'dusk';
    setCam(P(26, 7.6, -7.5), P(20.9, 6.8, -14.2), 40, s.t, 0.006);
    walker(you, P(20.9, 6.04, -15.2), [0, 1], s.tl * 0.5, { lean: 0.2, hires: true, eyes: 'wide' });
  },
  // DAY 5
  walk_alone(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.chairs = 'some'; ST.chairN = 30; ST.doorsOpen = 'some';
    setCam([2.4, 1.3, CZ + 1.0], [-2.5, 1.0, CZ], 46, s.t, 0.005);
    walker(you, [-4.5, 0, CZ - 0.1], [1, 0], s.tl * 0.55, { hires: true });
  },
  roof_climb(s) { ST.set = 'outside'; ST.mood = 'night'; ST.stadium = 1; ST.heli = true;
    move(s, P(-3, ROOF_Y + 2.6, -16), P(-1.5, ROOF_Y + 2.2, -14), [GATE[0], 10, GATE[2]], [44, 38], 0.004);
    you.set(stand({ facing: 0, look: [0.6, 0.3] }), P(1.0, ROOF_Y, -10.9), camera, true);
  },
  helicopter(s) { ST.set = 'outside'; ST.mood = 'night'; ST.stadium = 1; ST.heli = true;
    move(s, P(1, ROOF_Y + 1.7, -11), P(1, ROOF_Y + 1.7, -11), [[STADIUM[0] - 6, 20, STADIUM[2] - 8], [STADIUM[0] - 6, 22, STADIUM[2] - 8]], [10, 7], 0.002);
  },
  beeper_bad(s) { ST.set = 'outside'; ST.mood = 'night'; ST.stadium = 1;
    setCam(P(1.2, ROOF_Y + 1.35, -12.2), P(2.2, ROOF_Y + 1.15, -10.3), 30, s.t, 0.003);
    perch({ f: -1, beak: talk(s), tilt: 0.1 }, P(2.0, ROOF_Y + 1.1, -10.3), 0.85);
    you.set(stand({ facing: 1, look: [1, -0.3] }), P(1.0, ROOF_Y, -10.9), camera, true);
  },
  you_ignore(s) { ST.set = 'outside'; ST.mood = 'night'; ST.stadium = 1;
    setCam(P(4.5, ROOF_Y + 1.6, -13), P(1.5, ROOF_Y + 1.1, -10.6), 40, s.t, 0.003);
    perch({ f: 1, tilt: -0.1 }, P(2.0, ROOF_Y + 1.1, -10.3), 0.85);
    you.set(stand({ facing: -1, look: [-1, 0] }), P(0.8, ROOF_Y, -10.9), camera, true);
  },
  sulk(s) { ST.mood = 'night'; ST.lamp = 0;
    move(s, [0.8, 1.5, 0.6], [0.5, 1.4, 0.3], [-2.2, 1.6, -1.9], [42, 38]);
    sitBed({ facing: 0, look: [0.4, 0.2] });
    if (s.u < 0.6) perch({ f: -1 }, [-2.0, 2.33, -1.45], 0.8);
    else perch({ f: 1, tilt: 0.2 }, [-2.82, 1.5, WARD.bedZ + 0.25], 0.7);
    return { tint: 0.8 };
  },
  // DAY 6
  radio_crackle(s) { ST.mood = 'night'; ST.lamp = 0; ST.radio = 1;
    move(s, [-3.0, 1.1, -0.55], [-3.3, 1.0, -0.8], [-3.88, 0.82, -1.15], [38, 30], 0.003);
    return { tint: 0.8 };
  },
  girl_voice(s) { ST.mood = 'night'; ST.lamp = 0; ST.radio = 1;
    move(s, [-3.3, 0.98, -0.8], [-3.5, 0.9, -0.95], [-3.88, 0.82, -1.15], [28, 22], 0.002, x => x);
    return { ticker: 'UNKNOWN CHANNEL', tint: 0.85 };
  },
  girl_counting(s) { ST.mood = 'night'; ST.lamp = 0; ST.radio = 1;
    move(s, [0.6, 1.3, 0.6], [0.2, 1.3, 0.2], [-2.6, 1.0, -1.8], [40, 36]);
    sitBed({ facing: -1, look: [-0.8, -0.3] }, true);
    perch({ f: -1 }, [-3.1, 1.15, -1.0], 0.7);
    return { tint: 0.85 };
  },
  girl_gone(s) { ST.mood = 'night'; ST.lamp = 0; ST.radio = s.tl < 0.4 ? 1 : 0;
    setCam([-3.3, 0.98, -0.8], [-3.88, 0.82, -1.15], 26, s.t, 0.002);
    return { tint: 0.7 };
  },
  guards_leave(s) { ST.set = 'corridor'; ST.mood = 'day'; ST.chairs = 'some'; ST.chairN = 30; ST.doorsOpen = 'all';
    move(s, [-14.5, 1.6, CZ], [-11, 1.6, CZ], [12, 1.0, CZ], [48, 44], 0.004);
  },
  toward_stadium(s) { ST.set = 'outside'; ST.mood = 'day';
    move(s, P(-2, ROOF_Y + 2.5, -11), P(-2, ROOF_Y + 2.8, -11.5), P(30, 0, 40), [40, 36], 0.003);
    infected.forEach((f, i) => walker(f, P(0 - i * 1.7, 0, 25), [1, 0.15], 6 + s.tl * 0.9, { lean: 0.05 }));
  },
  // DAY 7
  radio_room(s) { ST.set = 'radio'; ST.mood = 'day';
    move(s, [0.8, 1.6, RZ + 4.2], [0.8, 1.6, RZ + 2.6], [0, 1.0, RZ - 2], [50, 46]);
  },
  warm_mic(s) { ST.set = 'radio'; ST.mood = 'day';
    move(s, [0.5, 1.35, RZ - 0.6], [0.35, 1.3, RZ - 0.9], [-0.15, 1.15, RZ - 1.7], [34, 28], 0.002);
    chair.rotation.y = 0.6 * Math.exp(-s.tl * 0.6) * Math.sin(s.tl * 2.2);
  },
  paper_desk(s) { ST.set = 'radio'; ST.mood = 'day';
    move(s, [-0.6, 1.55, RZ - 1.0], [-0.7, 1.35, RZ - 1.4], [-0.75, 0.8, RZ - 1.75], [38, 30], 0.002);
  },
  practice(s) { ST.set = 'radio'; ST.mood = 'day';
    move(s, [-0.74, 1.15, RZ - 1.62], [-0.75, 1.05, RZ - 1.7], [-0.75, 0.8, RZ - 1.76], [32, 26], 0.001, x => x);
  },
  someone_learning(s) { ST.set = 'radio'; ST.mood = 'day';
    move(s, [-1.9, 1.7, RZ + 1.6], [-1.6, 1.65, RZ + 1.2], [0, 1.0, RZ - 1.6], [46, 42]);
    you.set(stand({ facing: 0, look: [0.2, -0.6] }), [-0.4, 0, RZ - 1.0], camera, true);
  },
  behind_you(s) { ST.set = 'radio'; ST.mood = 'day';
    setCam([-0.4, 1.7, RZ - 2.1], [-0.4, 1.6, RZ + 1], 34, s.t, 0.004);
    you.set(stand({ facing: s.u < 0.4 ? 1 : 0, eyes: s.u < 0.4 ? 'open' : 'wide' }), [-0.4, 0, RZ - 1.0], camera, true);
    return { tint: 0.9 };
  },
  guard_door(s) { ST.set = 'radio'; ST.mood = 'day';
    move(s, [-0.4, 1.2, RZ - 1.6], [-0.3, 1.25, RZ - 1.2], [0.8, 1.4, RZ + 2.6], [40, 34]);
    guard.set(stand({ facing: 0, look: [-0.3, 0] }), [0.8, 0, RZ + 2.8], camera, true);
    return { tint: 0.8 };
  },
  guard_speaks(s) { ST.set = 'radio'; ST.mood = 'day';
    move(s, [0.7, 1.6, RZ + 0.6], [0.74, 1.62, RZ + 0.9], [0.8, 1.62, RZ + 2.8], [36, 30], 0.002, x => x);
    const sp = s.line.who === 'radio' && s.t > s.line.start && s.t < s.line.end;
    guard.set({ ...stand({ facing: 0, look: [0, 0] }), mouth: sp ? 0.6 + 0.4 * Math.sin(s.t * 9) : 0.15 }, [0.8, 0, RZ + 2.8], camera, true);
    return { tint: 0.8, ticker: s.line.who === 'radio' ? 'EMERGENCY BROADCAST' : null };
  },
  not_rescue(s) { ST.set = 'outside'; ST.mood = 'night'; ST.stadium = 1; ST.crowd = true;
    move(s, P(1, ROOF_Y + 1.7, -11), P(1, ROOF_Y + 1.7, -11), [[GATE[0] - 4, 9, GATE[2] - 10], [GATE[0] - 4, 7, GATE[2] - 10]], [16, 11], 0.002);
    return { tint: 0.9 };
  },
  // DAY 8
  run(s) { ST.set = 'corridor'; ST.mood = 'night'; ST.corrLamp = 0.6;
    setCam([-6 + s.tl * 2.4, 1.3, CZ + 1.1], [-2 + s.tl * 2.4, 1.0, CZ], 46, s.t, 0.02);
    you.set(run(s.tl * 11, sgn(screenSide([0, 0, CZ], [1, 0]))), [-4 + s.tl * 2.6, 0, CZ - 0.1], camera, true);
    walker(guard, [-9 + s.tl * 0.0, 0, CZ + 0.2], [1, 0], s.tl * 2.3, { lean: 0.25 });
    return { tint: 0.85 };
  },
  beeper_face(s) { ST.set = 'corridor'; ST.mood = 'night'; ST.corrLamp = 0.6;
    setCam([1.8, 1.7, CZ + 1.0], [0, 1.6, CZ], 34, s.t, 0.03);
    guard.set({ ...stand({ facing: 1, eyes: 'wide', handL: [0.2, 1.6], handR: [-0.2, 1.5] }), lean: -0.15 }, [0, 0, CZ], camera, true);
    perch({ f: -1, flap: Math.sin(s.t * 24), beak: 1 }, [0.35, 1.45 + 0.08 * Math.sin(s.t * 24), CZ + 0.2], 0.9);
    return { tint: 0.85 };
  },
  fire_escape(s) { ST.set = 'outside'; ST.mood = 'night';
    setCam(P(24.8, 10.4, -9.2), P(20.9, 9.9, -12.8), 46, s.t, 0.01);
    walker(you, P(20.9, 9.04, -12.6), [0, -1], s.tl * 0.8, { lean: 0.3, eyes: 'wide', hires: true });
    return { tint: 0.85 };
  },
  stairwell_call(s) { ST.set = 'outside'; ST.mood = 'night';
    move(s, P(25.5, 11.0, -8.0), P(25.3, 11.0, -8.3), P(21.4, 15.6, -14), [42, 36], 0.004);
    walker(you, P(20.9, 9.04, -12.6), [0, -1], 1.5 + s.tl * 0.8, { lean: 0.3, eyes: 'wide', look: [0, 1] });
    guard.set({ ...stand({ facing: 0, look: [0, -0.8] }), lean: 0.25, mouth: 0.6 + 0.4 * Math.sin(s.t * 9) }, P(21.5, 15.04, -14), camera, true);
    return { tint: 0.8 };
  },
  beeper_wing(s) { ST.set = 'outside'; ST.mood = 'night';
    move(s, P(25.6, 1.5, -9.4), P(25.2, 1.4, -9.9), P(21.9, 0.4, -13.3), [40, 36], 0.003);
    perch({ f: 1, hurt: true, bent: true }, P(23.4, 0.02, -12.1), 0.9);
    you.set(floorSit({ lean: 0.25, eyes: 'wide', look: [0.8, -0.6] }), P(22.3, 0, -13.2), camera, true);
    return { tint: 0.85 };
  },
  beeper_hurt(s) { ST.set = 'outside'; ST.mood = 'night';
    setCam(P(24.2, 0.45, -11.3), P(23.4, 0.2, -12.1), 34, s.t, 0.002);
    perch({ f: 1, hurt: true, bent: true, beak: talk(s, 7) }, P(23.4, 0.02, -12.1), 0.9);
    return { tint: 0.85 };
  },
  splint(s) { ST.mood = 'night'; ST.lamp = 0;
    move(s, [0.5, 1.4, 1.3], [0.2, 1.35, 1.0], [-2.4, 0.9, -1.7], [42, 38]);
    sitBed({ facing: 1, look: [0.4, -0.6], eyes: 'half' }, true);
    perch({ f: -1, splint: true }, [-2.15, 0.8, WARD.bedZ + 0.3], 0.75);
    return { tint: 0.75 };
  },
  // DAY 9
  cable_cut(s) { ST.set = 'radio'; ST.mood = 'day';
    move(s, [1.2, 1.1, RZ - 1.3], [1.4, 1.0, RZ - 1.6], [1.75, 0.75, RZ - 2.35], [32, 26], 0.002);
  },
  they_knew(s) { ST.set = 'radio'; ST.mood = 'day';
    setCam([-1.9, 2.1, RZ + 1.8], [0.4, 0.8, RZ - 1.6], 46, s.t, 0.003);
    you.set(stand({ facing: 1, look: [0.6, -0.4] }), [1.0, 0, RZ - 1.1], camera, true);
    return { tint: 0.85 };
  },
  mirrors(s) { ST.set = 'outside'; ST.mood = 'overcast';
    move(s, P(-6, ROOF_Y + 2.4, -18), P(-5, ROOF_Y + 2.3, -17), P(2, ROOF_Y + 0.6, -10.5), [44, 40]);
    walker(you, P(-4, ROOF_Y, -12.2), [1, 0], s.tl * 0.6, { lean: 0.1, hires: true, handL: [0.35, 1.0], handR: [0.5, 1.05] });
    return { mirrors: true };
  },
  clouds(s) { ST.set = 'outside'; ST.mood = 'overcast';
    move(s, P(-4, ROOF_Y + 3, -17), P(-4, ROOF_Y + 3.5, -17), [P(20, ROOF_Y + 20, 60), P(20, ROOF_Y + 25, 60)], [50, 46], 0.002);
    return { mirrors: true };
  },
  beeper_try(s) { ST.set = 'outside'; ST.mood = 'overcast';
    setCam(P(1.2, ROOF_Y + 1.35, -12.2), P(2.2, ROOF_Y + 1.15, -10.3), 30, s.t, 0.003);
    perch({ f: -1, beak: talk(s), splint: true }, P(2.0, ROOF_Y + 1.1, -10.3), 0.85);
    return { mirrors: true };
  },
  girl_again(s) { ST.mood = 'overcast'; ST.radio = 1;
    move(s, [-3.3, 0.98, -0.8], [-3.5, 0.9, -0.95], [-3.88, 0.82, -1.15], [28, 22], 0.002, x => x);
    return { ticker: s.line.who === 'girl' ? 'UNKNOWN CHANNEL' : null };
  },
  // DAY 10
  roof_noon(s) { ST.set = 'outside'; ST.mood = 'noon'; ST.stadium = 0.3;
    move(s, P(1, ROOF_Y + 1.7, -11), P(1, ROOF_Y + 1.7, -11), [[GATE[0] - 3, 6, GATE[2] - 8], [GATE[0] - 3, 5, GATE[2] - 8]], [13, 10], 0.0015);
    walker(kids[0], [GATE[0] - 9, 0, GATE[2] - 22], [0.35, 0.94], 3 + s.tl * 0.8, {});
    walker(kids[1], [GATE[0] - 10.2, 0, GATE[2] - 22.4], [0.35, 0.94], 3 + s.tl * 0.8, {});
    kids.forEach(k => k.mesh.scale.setScalar(1.6));
  },
  north_road(s) { ST.set = 'outside'; ST.mood = 'noon';
    move(s, P(-6, ROOF_Y + 2, -12), P(-6, ROOF_Y + 2, -12), [P(-200, 0, -40), P(-260, 0, -60)], [30, 24], 0.002);
  },
  beeper_live(s) { ST.set = 'outside'; ST.mood = 'noon';
    setCam(P(1.9, ROOF_Y + 1.9, -14.2), P(1.1, ROOF_Y + 1.3, -10.9), 40, s.t, 0.003);
    you.set(stand({ facing: 0, look: [0.4, -0.2], eyes: 'open' }), P(1.0, ROOF_Y, -10.9), camera, true);
    perch({ f: -1, beak: talk(s), splint: true }, P(1.42, ROOF_Y + 1.62, -10.9), 0.6);
  },
  stadium_far(s) { ST.set = 'outside'; ST.mood = 'noon'; ST.stadium = 0.3;
    move(s, P(-4, ROOF_Y + 2.4, -17), P(-3, ROOF_Y + 2.6, -16), [GATE[0], 6, GATE[2]], [46, 40], 0.003);
    you.set(stand({ facing: 0 }), P(1.0, ROOF_Y, -10.9), camera, true);
    perch({ f: -1, splint: true }, P(1.42, ROOF_Y + 1.62, -10.9), 0.6);
  },
  choice(s) { ST.set = 'outside'; ST.mood = 'noon'; ST.stadium = 0.3;
    move(s, P(1.0, ROOF_Y + 3.4, -19), P(1.0, ROOF_Y + 3.0, -17), P(-30, -14, 120), [58, 54], 0.003, eout);
    you.set(stand({ facing: 0 }), P(1.0, ROOF_Y, -10.9), camera, true);
    perch({ f: -1, splint: true }, P(1.42, ROOF_Y + 1.62, -10.9), 0.6);
    return { choice: true, tint: 0.8 };
  },
  end_card(s) { return { end: true }; }, // drawn as a full-screen card in seek()
};
// mirrors leaning on the roof railing (Day 9)
const mirrorMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', metalness: 0.9, roughness: 0.15 });
const mirrorGroup = new THREE.Group(); outside.add(mirrorGroup);
for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.04), mirrorMat); m.position.set(...P(-2 + i * 1.1, ROOF_Y + 0.5, -10.6)); m.rotation.x = -0.25; m.castShadow = true; mirrorGroup.add(m); }

// ---------- shot list ----------
const T_END = TL.duration;
const cutOf = (l, i) => (i === 0 ? 0 : l.start - (l.card ? Math.max(0.1, l.gap || 0.1) : 0.1));
const SHOTLIST = [];
LINES.forEach((l, i) => {
  if (SHOTLIST.length && SHOTLIST.at(-1).name === l.shot) return;
  SHOTLIST.push({ name: l.shot, start: cutOf(l, i), line: l });
});
SHOTLIST.forEach((s, i) => (s.end = i + 1 < SHOTLIST.length ? SHOTLIST[i + 1].start : T_END));
const CHAPTERS = LINES.filter(l => l.card).map(l => ({ day: l.card[0], title: l.card[1], from: l.start - l.gap, to: l.start + 0.25 }));
function lineAt(t) { let l = LINES[0]; for (const x of LINES) if (t >= x.start - 0.1) l = x; return l; }
function dayAt(t) { let d = null; for (const c of CHAPTERS) if (t >= c.from) d = c.day; return d; }

// ---------- overlay (16:9) ----------
const YELLOW = '#ffd23a', GREEN = '#9cf04a', RED = '#ff3b30', INK = '#141418';
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function chunks(words) {
  const out = []; let cur = [];
  words.forEach(w => { cur.push(w); if (cur.length === 4 || /[.,?!…]$/.test(w.text) || (cur.length === 3 && w.text.length > 7)) { out.push(cur); cur = []; } });
  if (cur.length) out.push(cur);
  return out;
}
const SPEAKER = { beeper: ['BEEPER', '#2b2f38'], radio: ['RADIO', '#b42318'], girl: ['GIRL ON THE RADIO', '#1d6fa8'] };
function caption(line, t) {
  const cs = chunks(line.words);
  let idx = -1;
  for (let i = 0; i < cs.length; i++) if (t >= cs[i][0].start - 0.03) idx = i;
  if (idx < 0) return;
  const c = cs[idx], last = c[c.length - 1];
  if (idx === cs.length - 1 && t > last.end + 0.35) return;
  const y = 950;
  ctx.save();
  if (line.who && SPEAKER[line.who]) {
    const [name, col] = SPEAKER[line.who];
    ctx.font = '800 26px "JetBrains Mono"'; const w = ctx.measureText(name).width + 36;
    ctx.fillStyle = col; rr(OUT_W / 2 - w / 2, y - 112, w, 42, 21); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(name, OUT_W / 2, y - 90);
  }
  ctx.font = '900 66px Montserrat'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.textAlign = 'left';
  const words = c.map(w => w.text.toUpperCase().replace(/^["“]|[.,!"”…]+$/g, ''));
  const widths = words.map(s => ctx.measureText(s).width);
  const gap = 22, total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  const scale = Math.min(1, 1500 / total);
  let x = OUT_W / 2 - total * scale / 2, keyN = 0;
  c.forEach((w, k) => {
    const shown = t >= w.start - 0.03;
    const sc = scale * (shown ? back((t - w.start + 0.03) / 0.16) : 0);
    const col = w.key ? (keyN++ % 2 ? GREEN : YELLOW) : '#fff';
    if (sc > 0.01) {
      ctx.save(); ctx.translate(x + widths[k] * scale / 2, y); ctx.scale(sc, sc);
      ctx.lineWidth = 13; ctx.strokeStyle = INK; ctx.strokeText(words[k], -widths[k] / 2, 3);
      ctx.fillStyle = col; ctx.fillText(words[k], -widths[k] / 2, 3);
      ctx.restore();
    }
    x += (widths[k] + gap) * scale;
  });
  ctx.restore();
}
function hud(day, t) {
  if (!day) return;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
  ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(70, 72, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 54px "JetBrains Mono"'; ctx.textBaseline = 'middle'; ctx.fillText(day, 92, 74);
  const n = +day.split(' ')[1];
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(92, 112, 300, 6);
  ctx.fillStyle = YELLOW; ctx.fillRect(92, 112, 300 * n / 10, 6);
  ctx.restore();
}
function ticker(text, t) {
  ctx.save(); ctx.font = '800 28px "JetBrains Mono"';
  const w = ctx.measureText(text).width + 70;
  ctx.fillStyle = 'rgba(10,10,12,0.75)'; rr(OUT_W - w - 60, 48, w, 54, 10); ctx.fill();
  ctx.fillStyle = `rgba(255,59,48,${0.55 + 0.45 * Math.sin(t * 6)})`; ctx.beginPath(); ctx.arc(OUT_W - w - 30, 75, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, OUT_W - w - 10, 76);
  ctx.restore();
}
function dayCard(c, t) {
  const a = Math.min(1, (t - c.from) / 0.25, (c.to - t) / 0.35);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a);
  ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff'; ctx.font = '230px Anton'; ctx.fillText(c.day, OUT_W / 2, 560);
  ctx.fillStyle = YELLOW; ctx.font = '800 58px "JetBrains Mono"'; ctx.fillText(c.title, OUT_W / 2, 660);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(OUT_W / 2 - 300, 700, 600, 6);
  ctx.fillStyle = RED; ctx.fillRect(OUT_W / 2 - 300, 700, 600 * (+c.day.split(' ')[1]) / 10, 6);
  ctx.restore();
}
function titleCard(text, u) {
  const k = back(u / 0.25);
  ctx.save(); ctx.fillStyle = `rgba(0,0,0,${0.45 * clamp(u / 0.1)})`; ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.translate(OUT_W / 2, 520); ctx.scale(k, k); ctx.textAlign = 'center';
  ctx.font = '200px Anton'; ctx.lineWidth = 18; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  ctx.strokeText(text, 0, 0); ctx.fillStyle = '#fff'; ctx.fillText(text, 0, 0);
  ctx.fillStyle = RED; ctx.fillRect(-420, 40, 840 * eout((u - 0.15) / 0.4), 12);
  ctx.restore();
}
function placeCard(u, lines) {
  ctx.save(); ctx.textAlign = 'left';
  const total = lines.join('').length, shown = Math.floor(total * Math.min(1, u / 0.5));
  let n = shown;
  ctx.fillStyle = YELLOW; ctx.fillRect(110, 690, 120 * eout(u / 0.2), 8);
  lines.forEach((l, i) => {
    ctx.font = i ? '700 40px "JetBrains Mono"' : '84px Anton';
    ctx.fillStyle = i ? 'rgba(255,255,255,0.85)' : '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 14;
    ctx.fillText(l.slice(0, Math.max(0, n)), 110, i ? 840 : 790); n -= l.length;
  });
  ctx.restore();
}
function choiceCard(u, t) {
  ctx.save(); ctx.textAlign = 'center';
  const k = back(u / 0.2);
  ctx.save(); ctx.translate(OUT_W / 2, 250); ctx.scale(k, k);
  ctx.font = '120px Anton'; ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  ctx.strokeText('SAVE THE KIDS', 0, 0); ctx.fillStyle = '#fff'; ctx.fillText('SAVE THE KIDS', 0, 0);
  ctx.strokeText('OR LIVE?', 0, 130); ctx.fillStyle = YELLOW; ctx.fillText('OR LIVE?', 0, 130);
  ctx.restore();
  const pill = (x, label, col, d) => {
    const s = back((u - d) / 0.2); if (s <= 0) return;
    ctx.save(); ctx.translate(x, 760); ctx.scale(s, s);
    ctx.font = '900 46px Montserrat'; const pw = ctx.measureText(label).width + 100;
    ctx.fillStyle = col; rr(-pw / 2, -55, pw, 110, 55); ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 4); ctx.restore();
  };
  const [a, b] = TL.choice || ['RUN TO THE STADIUM', 'TAKE THE NORTH ROAD'];
  pill(OUT_W / 2 - 440, a, '#22b04b', 0.15);
  pill(OUT_W / 2 + 440, b, '#e0302a', 0.25);
  if (u > 0.35) { ctx.fillStyle = `rgba(255,255,255,${0.75 + 0.25 * Math.sin(t * 6)})`; ctx.font = '700 34px "JetBrains Mono"'; ctx.fillText('COMMENT BELOW ↓', OUT_W / 2, 900); }
  ctx.restore();
}
function endCard(u) {
  ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.save(); ctx.textAlign = 'center'; ctx.globalAlpha = eout(u / 0.15);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '700 34px "JetBrains Mono"'; ctx.fillText('T H E   B R O A D C A S T', OUT_W / 2, 360);
  ctx.fillStyle = '#fff'; ctx.font = '230px Anton'; ctx.fillText('PART 2', OUT_W / 2, 610);
  ctx.fillStyle = YELLOW; ctx.font = '800 44px "JetBrains Mono"'; ctx.fillText('FOLLOWS YOUR CHOICE', OUT_W / 2, 690);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; rr(OUT_W / 2 - 300, 760, 600, 90, 45); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '800 36px Montserrat'; ctx.fillText('COMMENT · SUBSCRIBE', OUT_W / 2, 818);
  ctx.restore();
}

// ---------- frame ----------
function seek(t) {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start);
  const line = lineAt(t);
  FIGS.forEach(f => { f.hide(); f.mesh.scale.setScalar(1); });
  SPRITES.forEach(s => s.hide());
  mirrorGroup.visible = false; chair.rotation.y = 0;
  resetState();
  if (shot.name === 'end_card') { endCard((t - shot.start) / (shot.end - shot.start)); return; }
  const s = { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
  const fn = SHOTS[shot.name];
  if (!fn) throw new Error(`no shot "${shot.name}"`);
  const opt = fn(s) || {};
  if (opt.mirrors) mirrorGroup.visible = true;
  applyState(t);
  lens.uniforms.frame.value = Math.round(t * FPS);
  const tint = opt.tint || 1; lens.uniforms.tint.value.set(tint, tint, tint);
  composer.render();
  ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
  // overlay
  hud(dayAt(t), t);
  if (opt.ticker) ticker(opt.ticker, t);
  if (opt.card) placeCard(s.u, opt.card);
  if (opt.title) titleCard(opt.title, s.u);
  if (opt.choice) choiceCard((t - shot.start) / 3, t);
  else caption(line, t);
  for (const c of CHAPTERS) if (t >= c.from && t <= c.to) dayCard(c, t);
}

window.seek = seek;
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
