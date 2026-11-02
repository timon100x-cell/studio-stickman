// TEN DAYS DARK — 16:9 long-form film renderer. window.seek(t) draws frame t and is a pure function of time.
// Sets (all in one scene, far apart): ward (origin), corridor (z -60), radio room (z +60), outside (x +300).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Figure, STYLE, stand, sit, walk, run, solve } from './stick.js';
import { drawDog } from './dog.js';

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
const esin = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x)); // gentle in-out for camera moves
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
const glowMap = (t, i = 0.9) => new THREE.MeshStandardMaterial({ color: '#fff', map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: i });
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
  dusk: { bg: '#8a7a98', fog: '#9a8196', fn: 60, ff: 520, sky: '#ffd0b8', gr: '#4a4652', hi: 0.8, sun: '#ffab7a', si: 2.1, ex: 1.0 },
  dawn: { bg: '#8a8aa6', fog: '#9a92a6', fn: 50, ff: 480, sky: '#ffd2b0', gr: '#3a3a44', hi: 0.55, sun: '#ffb27a', si: 1.8, ex: 0.95 },
  night: { bg: '#141d36', fog: '#16203a', fn: 40, ff: 380, sky: '#7f96d8', gr: '#2a3040', hi: 0.95, sun: '#9fb4ff', si: 1.5, ex: 1.3 },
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


// ================= WARD: Room 14 (origin) =================
const ward = new THREE.Group(); scene.add(ward);
const WARD = { bedZ: -2.2, feetX: -1.3, H: 2.8, doorX: 4.42, doorZ: 1.2 };
{
  box(9, 0.1, 7, M.floor, 0, -0.05, 0, ward, false);
  box(9, 0.1, 7, M.ceil, 0, WARD.H + 0.05, 0, ward);
  box(4.9, WARD.H, 0.15, M.wall, -2.05, WARD.H / 2, -3.5, ward);
  box(1.7, WARD.H, 0.15, M.wall, 3.65, WARD.H / 2, -3.5, ward);
  box(2.4, 0.9, 0.15, M.wall, 1.6, 0.45, -3.5, ward);
  box(2.4, 0.5, 0.15, M.wall, 1.6, 2.55, -3.5, ward);
  box(2.5, 0.06, 0.3, M.frame, 1.6, 0.9, -3.4, ward);
  box(0.06, 1.4, 0.12, M.frame, 1.6, 1.6, -3.5, ward);
  box(0.15, WARD.H, 7, M.wall, -4.5, WARD.H / 2, 0, ward);
  box(0.15, WARD.H, 1.9, M.wall, 4.5, WARD.H / 2, 2.55, ward); // right wall, door gap z 0.7..1.7
  box(0.15, WARD.H, 4.2, M.wall, 4.5, WARD.H / 2, -1.4, ward);
  box(0.15, 0.75, 1.0, M.wall, 4.5, 2.43, 1.2, ward);
  box(9, WARD.H, 0.15, M.wall, 0, WARD.H / 2, 3.5, ward);
  box(9, 0.9, 0.05, M.wallLow, 0, 0.45, -3.42, ward, false);
  // bed
  box(2.2, 0.36, 1.05, M.frame, -2.4, 0.3, WARD.bedZ, ward);
  box(2.15, 0.16, 1.0, M.sheet, -2.4, 0.56, WARD.bedZ, ward);
  box(0.08, 1.0, 1.08, M.frame, -3.52, 0.62, WARD.bedZ, ward);
  box(0.45, 0.1, 0.7, M.sheet, -3.2, 0.69, WARD.bedZ, ward);
  box(0.08, 0.7, 1.08, M.frame, -1.28, 0.5, WARD.bedZ, ward);
  for (const x of [-3.4, -1.4]) for (const z of [-0.45, 0.45]) box(0.05, 0.12, 0.05, M.dark, x, 0.06, WARD.bedZ + z, ward);
  // chair, bin
  box(0.5, 0.06, 0.5, std('#3d6f7a'), -2.6, 0.46, 1.6, ward); box(0.5, 0.5, 0.06, std('#3d6f7a'), -2.6, 0.72, 1.85, ward);
  // toilet corner: tank + bowl
  box(0.5, 0.42, 0.22, M.sheet, 3.9, 0.82, -3.25, ward); box(0.42, 0.42, 0.55, M.sheet, 3.9, 0.21, -2.9, ward);
  box(0.06, 2.0, 1.4, M.wall, 3.25, 1.0, -2.8, ward); // little half wall
}
// the door: pivot at the hinge, with a small window and the ISOLATION sign on the outside
const signTex = (mirror) => canvasTex(256, 200, (g, w, h) => {
  g.fillStyle = '#c4231a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(8, 8, w - 16, h - 16); g.fillStyle = '#c4231a'; g.fillRect(14, 14, w - 28, 56);
  if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
  g.fillStyle = '#fff'; g.font = '900 40px Montserrat'; g.textAlign = 'center'; g.fillText('ISOLATION', w / 2, 56);
  g.fillStyle = '#c4231a'; g.font = '800 30px Montserrat'; g.fillText('DO NOT', w / 2, 120); g.fillText('ENTER', w / 2, 158);
});
const doorPivot = new THREE.Group(); doorPivot.position.set(WARD.doorX, 0, WARD.doorZ - 0.5); ward.add(doorPivot);
{
  const d = new THREE.Group(); d.position.set(0, 0, 0.5); doorPivot.add(d);
  box(0.06, 2.05, 0.3, M.door, 0, 1.03, -0.35, d); box(0.06, 2.05, 0.3, M.door, 0, 1.03, 0.35, d);
  box(0.06, 0.95, 0.4, M.door, 0, 0.48, 0, d); box(0.06, 0.6, 0.4, M.door, 0, 1.75, 0, d);
  box(0.02, 0.5, 0.4, M.glass, 0, 1.2, 0, d, false);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.27), new THREE.MeshStandardMaterial({ map: signTex(false), roughness: 0.6 }));
  sg.position.set(0.035, 1.2, 0); sg.rotation.y = Math.PI / 2; sg.scale.set(0.9, 0.9, 1); d.add(sg); // seen from the corridor side
  box(0.12, 0.05, 0.05, M.metal, -0.06, 1.0, -0.38, d); // handle + turn lock
  box(0.04, 0.08, 0.08, M.metal, -0.05, 1.12, -0.38, d);
}
const backdropWin = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshBasicMaterial({ color: '#0b0e12' })); // dark corridor seen through the door glass
backdropWin.position.set(4.62, 1.2, 1.2); backdropWin.rotation.y = -Math.PI / 2; ward.add(backdropWin);
// bedside table: wind-up radio, water jug
const radioGrp = new THREE.Group(); ward.add(radioGrp);
const radioTex = canvasTex(256, 160, (g, w, h) => {
  g.fillStyle = '#c7651e'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2b2a26'; for (let y = 20; y < h - 16; y += 12) for (let x = 16; x < 120; x += 12) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  g.fillStyle = '#e8dcae'; g.fillRect(138, 24, 104, 44); g.fillStyle = '#3a2f18'; for (let x = 144; x < 236; x += 10) g.fillRect(x, 34, 2, 12);
  g.fillStyle = '#c0392b'; g.fillRect(190, 26, 3, 40);
  g.fillStyle = '#333'; g.beginPath(); g.arc(165, 115, 18, 0, 7); g.arc(218, 115, 18, 0, 7); g.fill();
});
const radioDial = glow('#ffcf7a', 0);
{
  box(0.55, 0.62, 0.5, M.wood, 0, 0.31, 0, radioGrp);
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.12), [std('#c7651e'), std('#c7651e'), std('#a8541a'), std('#a8541a'), std('#fff', { map: radioTex }), std('#c7651e')]);
  r.position.set(-0.05, 0.72, 0.05); r.castShadow = true; radioGrp.add(r);
  box(0.02, 0.1, 0.02, M.dark, 0.13, 0.72, -0.03, radioGrp); box(0.08, 0.02, 0.02, M.dark, 0.16, 0.66, -0.03, radioGrp); // crank
  box(0.006, 0.3, 0.006, M.metal, -0.18, 0.95, 0.03, radioGrp).rotation.z = 0.4;
  const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 12), new THREE.MeshStandardMaterial({ color: '#cfe6f0', transparent: true, opacity: 0.6, roughness: 0.1 }));
  jug.position.set(0.17, 0.73, -0.15); radioGrp.add(jug);
  box(0.035, 0.03, 0.035, std('#2f6fb3'), 0.17, 0.855, -0.15, radioGrp); // cap
}
radioGrp.position.set(-3.6, 0, -1.33);
const radioLight = new THREE.PointLight('#ffc070', 0, 2.5, 1.5); radioLight.position.set(-3.4, 1.0, -1.2); ward.add(radioLight);
const wardLamp = new THREE.PointLight('#e9f3ff', 6, 9, 1.4); wardLamp.position.set(-0.5, 2.55, -0.5); ward.add(wardLamp);
box(1.2, 0.04, 0.4, M.panel, -0.5, 2.79, -0.5, ward, false);
// drip pole (becomes the crutch)
const dripPole = new THREE.Group(); ward.add(dripPole);
box(0.035, 1.95, 0.035, M.metal, 0, 0.97, 0, dripPole); box(0.4, 0.03, 0.03, M.metal, 0, 1.92, 0, dripPole); box(0.4, 0.03, 0.4, M.dark, 0, 0.02, 0, dripPole);
dripPole.position.set(-1.4, 0, -3.0);
{ // IV bag on the hook (empty, crumpled) + tube
  const bagM = new THREE.MeshStandardMaterial({ color: '#dfe9ee', roughness: 0.2, transparent: true, opacity: 0.7 });
  box(0.16, 0.24, 0.04, bagM, 0.17, 1.76, 0, dripPole, false); box(0.008, 0.6, 0.008, bagM, 0.17, 1.35, 0, dripPole, false);
}
// ---- ward dressing: sink + tap, window blinds, dead monitor, headwall, wall clock, TV, privacy curtain, bin ----
{
  // sink with tap and mirror on the back wall, left of the toilet half-wall
  box(0.6, 0.16, 0.45, M.sheet, 2.55, 0.86, -3.18, ward); box(0.2, 0.7, 0.2, M.sheet, 2.55, 0.4, -3.3, ward);
  box(0.52, 0.04, 0.37, std('#b9c4c8', { metalness: 0.3, roughness: 0.3 }), 2.55, 0.93, -3.16, ward, false); // basin
  box(0.04, 0.16, 0.04, M.metal, 2.55, 1.02, -3.36, ward); box(0.04, 0.04, 0.16, M.metal, 2.55, 1.1, -3.29, ward); // tap
  box(0.14, 0.03, 0.03, M.metal, 2.55, 1.13, -3.38, ward);
  box(0.5, 0.6, 0.02, std('#c9d6dc', { metalness: 0.6, roughness: 0.08 }), 2.55, 1.55, -3.41, ward, false); // mirror
  // window blinds: slats over the top third, one hanging crooked
  const slat = std('#e6e2d6', { roughness: 0.7 });
  for (let i = 0; i < 7; i++) { const b = box(2.4, 0.012, 0.06, slat, 1.6, 2.26 - i * 0.07, -3.32, ward, false); if (i === 6) { b.rotation.z = 0.12; b.position.x += 0.05; } }
  box(2.45, 0.05, 0.08, M.frame, 1.6, 2.3, -3.32, ward, false);
  // dead patient monitor on an arm above the bed head
  box(0.05, 0.05, 0.5, M.metal, -4.2, 1.75, -2.75, ward, false);
  const mon = box(0.42, 0.32, 0.08, std('#2a2d31'), -3.95, 1.75, -2.55, ward); mon.rotation.y = 0.5;
  const scr = box(0.34, 0.24, 0.01, std('#0c0f12', { roughness: 0.2, metalness: 0.4 }), -3.92, 1.75, -2.5, ward, false); scr.rotation.y = 0.5;
  // headwall rail with outlets and the oxygen port
  box(0.06, 0.22, 2.0, std('#d9ddd8'), -4.43, 1.35, WARD.bedZ, ward, false);
  for (const z of [-0.7, -0.4, 0.4, 0.7]) box(0.02, 0.07, 0.09, std(z > 0 ? '#2e7d4f' : '#f4f4f0'), -4.39, 1.35, WARD.bedZ + z, ward, false);
  // wall clock (stopped) on the left wall
  const clk = canvasTex(128, 128, (g, w) => { g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#222'; g.stroke(); g.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillRect(64 + Math.sin(a) * 48 - 2, 64 - Math.cos(a) * 48 - 4, 4, 8); } g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + 26, 64 + 14); g.moveTo(64, 64); g.lineTo(64 - 8, 64 - 40); g.stroke(); });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), std('#fff', { map: clk })); clock.rotation.y = Math.PI / 2; clock.position.set(-4.41, 2.15, 0.4); ward.add(clock);
  // wall TV on the right wall
  const tv = box(0.06, 0.5, 0.85, std('#16181b', { roughness: 0.3 }), 4.4, 2.05, -1.8, ward); tv.rotation.z = -0.08;
  // privacy curtain on a ceiling rail, pulled back against the left wall
  box(0.03, 0.03, 2.4, M.metal, -3.6, 2.72, -0.6, ward, false); box(1.0, 0.03, 0.03, M.metal, -4.1, 2.72, 0.6, ward, false);
  const cur = std('#8fb3b8', { roughness: 0.95, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) box(0.12, 2.1, 0.02, cur, -4.38 + i * 0.09, 1.66, 0.6 + (i % 2) * 0.05, ward);
  // a second chair, the overbed table, a pedal bin
  const tbl = new THREE.Group(); ward.add(tbl); box(0.8, 0.04, 0.4, std('#c9b998'), 0, 0.95, 0, tbl); box(0.04, 0.9, 0.04, M.metal, 0.38, 0.47, 0, tbl); box(0.4, 0.03, 0.5, M.metal, 0.38, 0.03, 0, tbl); tbl.position.set(-0.5, 0, -3.1); tbl.rotation.y = 0;
  box(0.28, 0.4, 0.28, std('#9aa1a6', { metalness: 0.5, roughness: 0.4 }), 3.0, 0.2, -1.2, ward);
  box(0.6, 0.02, 0.4, std('#8e3b2f'), 2.0, 0.01, 2.6, ward, false); // floor mat by the door
}
// torn-room mess (Day 5+)
const mess = new THREE.Group(); ward.add(mess);
{ const r = rng(5); for (let i = 0; i < 18; i++) { const b = box(0.2 + r() * 0.4, 0.03, 0.2 + r() * 0.3, i % 3 ? M.sheet : M.blanket, -3 + r() * 6, 0.02, -2.5 + r() * 5, mess); b.rotation.y = r() * 3; } }
function skyline(top, mid, bot, lit) {
  return canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.6, mid); gr.addColorStop(1, bot);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let x = 0; x < w;) {
      const bw = 30 + r() * 70, bh = 80 + r() * 230;
      g.fillStyle = lit ? '#0a0d16' : '#55606d'; g.fillRect(x, h - bh, bw, bh);
      g.fillStyle = lit ? '#0d111b' : '#4a5461'; // no lit windows: the power is out
      for (let y = h - bh + 10; y < h - 10; y += 16) for (let xx = x + 6; xx < x + bw - 8; xx += 12) if (r() > 0.3) g.fillRect(xx, y, 5, 8);
      if (!lit && r() > 0.8) { g.fillStyle = 'rgba(40,40,40,0.5)'; g.beginPath(); g.ellipse(x + bw / 2, h - bh - 40, 14, 50, 0.2, 0, 7); g.fill(); } // smoke
      x += bw + 4;
    }
  });
}
const skyDay = skyline('#7f9fc4', '#c7d3dd', '#9aa3a8'), skyDusk = skyline('#3e3a63', '#e2967a', '#5d4c58'), skyNight = skyline('#04060e', '#121a33', '#0b0f1a', true);
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(34, 17), new THREE.MeshBasicMaterial({ map: skyDay, fog: false }));
backdrop.position.set(1.6, 2.5, -12); ward.add(backdrop);

// ================= CORRIDOR (z -60, runs along x) =================
const CZ = -60, CL = 32, CW = 2.6, CH = 2.7;
const corr = new THREE.Group(); scene.add(corr);
const doors = [];
const xTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#8fa79d'; g.fillRect(0, 0, w, h); g.fillStyle = '#7c9389'; g.fillRect(0, 0, w, 6);
  g.strokeStyle = '#c4231a'; g.lineWidth = 12; g.lineCap = 'round';
  g.beginPath(); g.moveTo(22, 150); g.lineTo(104, 228); g.moveTo(104, 150); g.lineTo(24, 230); g.stroke();
});
const M_XDOOR = std('#fff', { map: xTex, roughness: 0.6 });
const ROOM14 = 3; // index in doors[] (side -1, x 0)
{
  box(CL, 0.1, CW, M.floor, 0, -0.05, CZ, corr, false);
  const tiles = std('#fff', { map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d6dbd2'; g.fillRect(0, 0, w, h); g.fillStyle = '#b9beb5'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h); g.fillStyle = 'rgba(0,0,0,0.05)'; const r = rng(2); for (let i = 0; i < 400; i++) g.fillRect(r() * w, r() * h, 2, 2); }, [CL / 0.6, CW / 0.6]) });
  box(CL, 0.1, CW, tiles, 0, CH + 0.05, CZ, corr);
  const hole = box(0.6, 0.02, 0.6, M.dark, -5.6, CH - 0.005, CZ + 0.3, corr, false); // a missing tile
  const tile = box(0.6, 0.02, 0.6, std('#d6dbd2'), -5.3, 0.02, CZ + 0.5, corr, false); tile.rotation.set(0.1, 0.5, 0);
  for (const side of [-1, 1]) {
    const z = CZ + side * (CW / 2 + 0.07);
    box(CL, CH, 0.14, M.wall, 0, CH / 2, z, corr);
    box(CL, 0.9, 0.04, M.wallLow, 0, 0.45, z - side * 0.08, corr, false);
    box(CL, 0.05, 0.08, M.frame, 0, 0.95, z - side * 0.1, corr, false);
    for (let x = -12; x <= 12; x += 4) {
      const i = doors.length;
      const pivot = new THREE.Group(); pivot.position.set(x - 0.5, 0, z - side * 0.09); corr.add(pivot);
      const d = box(1.0, 2.05, 0.06, i === ROOM14 ? M.door : M_XDOOR, 0.5, 1.03, 0, pivot);
      box(0.25, 0.35, 0.065, M.glass, 0.5, 1.55, 0, pivot, false);
      box(1.0, 2.05, 0.02, M.dark, x, 1.03, z - side * 0.06, corr, false);
      doors.push({ pivot, x, side, door: d });
    }
  }
  for (let x = -14; x <= 14; x += 4) box(1.2, 0.04, 0.5, M.panel, x, CH, CZ, corr, false);
  box(0.14, CH, CW + 0.3, M.wall, -CL / 2, CH / 2, CZ, corr);
  box(0.14, CH, CW + 0.3, M.wall, CL / 2, CH / 2, CZ, corr);
}
// Room 14's door from the corridor: the ISOLATION sign, read normally; the split frame
const r14 = doors[ROOM14];
{
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.27), new THREE.MeshStandardMaterial({ map: signTex(false), roughness: 0.6, emissive: '#fff', emissiveMap: signTex(false), emissiveIntensity: 0.1 }));
  sg.position.set(0.5, 1.15, 0.04); r14.pivot.add(sg);
  const num = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#e8ecee'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = '800 40px Montserrat'; g.textAlign = 'center'; g.fillText('14', w / 2, 46); });
  const n = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), std('#fff', { map: num })); n.position.set(0.5, 1.85, 0.04); r14.pivot.add(n);
}
const r14At = (dx = 0) => [r14.x + dx, 0, CZ - CW / 2 + 0.35]; // standing spot just outside Room 14
// wreckage: tipped beds, drawers, papers
const debris = new THREE.Group(); corr.add(debris);
{
  const r = rng(17);
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); debris.add(g); box(2.0, 0.3, 0.95, M.frame, 0, 0.5, 0, g); box(1.95, 0.12, 0.9, M.sheet, 0, 0.7, 0, g); g.position.set([-11, -6.5, -2.6, 10.8][i], 0.15, CZ + [-0.6, 0.7, -0.6, -0.7][i]); g.rotation.set(0, (r() - 0.5) * 0.8, (i % 2 ? 1 : -1) * 1.35); }
  for (let i = 0; i < 60; i++) { const b = box(0.12 + r() * 0.2, 0.004, 0.18 + r() * 0.12, M.sheet, -15 + r() * 30, 0.005, CZ - 1.1 + r() * 2.2, debris, false); b.rotation.y = r() * 3; }
  for (let i = 0; i < 8; i++) { const b = box(0.4, 0.15, 0.5, M.wood, -13 + r() * 26, 0.08, CZ - 0.9 + r() * 1.8, debris); b.rotation.y = r() * 3; }
}
// vending machine lying on its face
const vend = new THREE.Group(); corr.add(vend);
{ // a snack machine lying on its face: we see its back and its printed side panels, the glass front is underneath
  const side = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#c4231a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8b21c'; g.fillRect(0, h * 0.62, w, h * 0.12);
    g.fillStyle = '#fff'; g.font = '900 92px Montserrat'; g.textAlign = 'center'; g.fillText('SNACKS', w * 0.42, h * 0.5);
    g.font = '800 34px Montserrat'; g.fillText('& COLD DRINKS', w * 0.42, h * 0.92);
    g.fillStyle = '#1b1b1f'; g.fillRect(w - 70, 0, 70, h); // the glass edge peeking out at the front
    g.fillStyle = '#8fa9b8'; g.fillRect(w - 64, 12, 40, h - 24);
  });
  const back = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#5b6066'; g.fillRect(0, 0, w, h); g.fillStyle = '#3e4247'; for (let y = 60; y < 200; y += 14) g.fillRect(40, y, w - 80, 6); g.fillStyle = '#e9e5d8'; g.fillRect(30, h - 110, 110, 60); g.fillStyle = '#333'; g.font = '700 16px "JetBrains Mono"'; g.fillText('MODEL SV-40', 38, h - 80); });
  const mS = std('#fff', { map: side, roughness: 0.5 }), mB = std('#fff', { map: back, roughness: 0.7 }), mE = std('#41464c');
  const v = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.8, 0.95), [mE, mE, mB, mE, mS, mS]); v.position.y = 0.4; v.castShadow = v.receiveShadow = true; vend.add(v);
  // spilled wrappers and cans around it
  const r = rng(44); for (let i = 0; i < 14; i++) { const c = ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#9b59b6', '#e67e22'][i % 6]; const b = i % 3 ? box(0.14, 0.025, 0.06, std(c), (r() - 0.5) * 2.6, 0.013, 0.55 + r() * 0.5, vend, false) : box(0.06, 0.11, 0.06, std(c, { metalness: 0.5, roughness: 0.3 }), (r() - 0.5) * 2.4, 0.055, 0.5 + r() * 0.6, vend); b.rotation.y = r() * 3; if (!(i % 3)) { b.rotation.z = Math.PI / 2; b.position.y = 0.03; } }
  // glass shards
  const sh = new THREE.MeshStandardMaterial({ color: '#cfe0e6', roughness: 0.05, transparent: true, opacity: 0.5 });
  for (let i = 0; i < 10; i++) { const b = box(0.08 + r() * 0.1, 0.005, 0.05 + r() * 0.06, sh, (r() - 0.5) * 2, 0.004, 0.52 + r() * 0.3, vend, false); b.rotation.y = r() * 3; }
}
vend.position.set(9.4, 0, CZ - 0.45); vend.rotation.y = -0.5;
const cereal = new THREE.Group(); corr.add(cereal);
for (let i = 0; i < 4; i++) box(0.16, 0.03, 0.05, std(['#e74c3c', '#f1c40f', '#3498db', '#2ecc71'][i]), 0, 0.015, i * 0.08, cereal);
box(0.09, 0.1, 0.09, std('#b8742a'), 0.2, 0.05, 0.1, cereal);
cereal.position.set(8.3, 0, CZ + 0.05);
// can alarm: dental floss across the corridor with cans
const canLine = new THREE.Group(); corr.add(canLine);
const flossM = new THREE.MeshStandardMaterial({ color: '#fbf8ee', emissive: '#fbf8ee', emissiveIntensity: 0.35 });
box(0.012, 0.012, CW, flossM, 0, 0.42, 0, canLine, false);
for (const z of [-CW / 2, CW / 2]) box(0.05, 0.05, 0.04, std('#c9cdd0'), 0, 0.42, z - Math.sign(z) * 0.02, canLine, false); // taped to the wall
const cans = []; for (let i = 0; i < 5; i++) {
  const c = new THREE.Group(); c.position.set(0, 0.42, -1 + i * 0.5); canLine.add(c); cans.push(c);
  box(0.008, 0.1, 0.008, flossM, 0, -0.05, 0, c, false);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.11, 12), std(['#b9bec2', '#c0392b', '#b9bec2', '#2f6fb3', '#b9bec2'][i], { metalness: 0.7, roughness: 0.3 })); m.position.y = -0.155; m.castShadow = true; c.add(m);
}
canLine.position.set(r14.x + 2.2, 0, CZ);
// decals on the floor: paw prints, blood drops
function decal(draw, w, h) { const t = canvasTex(256, Math.round(256 * h / w), draw); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.2, roughness: 0.9 })); m.rotation.x = -Math.PI / 2; return m; }
const paws = decal((g, w, h) => { g.fillStyle = 'rgba(60,52,44,0.85)'; for (let i = 0; i < 6; i++) { const x = 30 + i * 40, y = i % 2 ? h * 0.35 : h * 0.65; g.beginPath(); g.ellipse(x, y, 11, 9, 0, 0, 7); g.fill(); for (const [a, b] of [[-10, -12], [-3, -16], [5, -16], [11, -11]]) { g.beginPath(); g.arc(x + b * -0.0 + a, y + b, 4, 0, 7); g.fill(); } } }, 2.4, 0.6);
paws.position.set(r14.x + 1.2, 0.006, CZ - 0.2); corr.add(paws);
const blood = decal((g, w, h) => { g.fillStyle = '#7a0f0b'; const r = rng(3); for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * w, h / 2 + (r() - 0.5) * h * 0.4, 2 + r() * 4, 0, 7); g.fill(); } }, 9, 0.5);
blood.position.set(r14.x + 5, 0.006, CZ - 0.5); corr.add(blood);
const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), new THREE.MeshStandardMaterial({ color: '#d9c7a0', transparent: true, opacity: 0.75, roughness: 0.2 }));
jar.position.set(r14.x + 0.9, 0.05, CZ - 0.95); corr.add(jar);
// pharmacy at the -x end: bare shelves + the delivery cage with a new padlock
const pharm = new THREE.Group(); corr.add(pharm);
const cageTex = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#9aa1a6'; g.lineWidth = 5; for (let i = 0; i <= w; i += 26) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
const cageMat = new THREE.MeshStandardMaterial({ map: cageTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4 });
{
  // stripped pharmacy shelving: units along the end wall and the near side wall, a few boxes left on the floor
  const shelfUnit = (x, z, rot) => { const u = new THREE.Group(); pharm.add(u); u.position.set(x, 0, z); u.rotation.y = rot;
    for (const dx of [-0.45, 0.45]) box(0.04, 2.1, 0.4, M.metal, dx, 1.05, 0, u);
    for (let y = 0.15; y < 2.1; y += 0.42) box(0.94, 0.025, 0.4, M.metal, 0, y, 0, u);
    box(0.94, 2.1, 0.02, std('#d9ddd8'), 0, 1.05, -0.2, u); return u; };
  shelfUnit(-15.68, CZ - 0.75, Math.PI / 2); shelfUnit(-15.68, CZ + 0.2, Math.PI / 2); shelfUnit(-14.6, CZ - 1.08, 0); shelfUnit(-13.6, CZ - 1.08, 0);
  const r = rng(71); for (let i = 0; i < 9; i++) { const b = box(0.12 + r() * 0.12, 0.06 + r() * 0.08, 0.08 + r() * 0.08, std(['#f4f4f0', '#1d6fa8', '#e9e3d2', '#c4231a'][i % 4]), -15.2 + r() * 2.4, 0.04, CZ - 0.7 + r() * 0.9, pharm); b.rotation.y = r() * 3; }
  box(0.2, 0.08, 0.12, std('#f4f4f0'), -14.55, 0.99, CZ - 1.05, pharm); // one empty box left on a shelf
  const pt = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#2a8a5a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 64px Montserrat'; g.textAlign = 'center'; g.fillText('PHARMACY', w / 2 + 34, 86); g.fillRect(40, 44, 60, 20); g.fillRect(60, 24, 20, 60); });
  const ps = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), std('#fff', { map: pt, emissive: '#fff', emissiveMap: pt, emissiveIntensity: 0.15 })); ps.rotation.y = Math.PI / 2; ps.position.set(-15.9, 2.35, CZ - 0.3); pharm.add(ps);
  const cage = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.7, 1.0), cageMat); cage.position.set(-14.6, 0.85, CZ + 0.6); pharm.add(cage);
  box(0.5, 0.35, 0.4, std('#e9e3d2'), -14.6, 0.2, CZ + 0.6, pharm); box(0.3, 0.2, 0.3, std('#f0f0f0'), -14.6, 0.48, CZ + 0.6, pharm);
  box(0.04, 0.3, 0.04, M.metal, -14.4, 0.95, CZ + 0.1, pharm, false); // hasp
}
const padlock = new THREE.Group(); pharm.add(padlock); padlock.position.set(-14.4, 0.9, CZ + 0.07);
{ const brass = std('#e0b02a', { metalness: 0.85, roughness: 0.25, emissive: '#5a4410', emissiveIntensity: 0.4 });
  box(0.1, 0.09, 0.035, brass, 0, 0, 0, padlock);
  const sh = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 16, Math.PI), std('#d8dde0', { metalness: 0.9, roughness: 0.15 })); sh.position.y = 0.045; padlock.add(sh);
  box(0.012, 0.025, 0.004, M.dark, 0, -0.01, 0.019, padlock, false); }
const extinguisher = new THREE.Group(); corr.add(extinguisher);
box(0.14, 0.5, 0.14, std('#c4231a', { roughness: 0.4 }), 0, 0.25, 0, extinguisher); box(0.05, 0.1, 0.05, M.dark, 0, 0.55, 0, extinguisher);
extinguisher.position.set(-13.4, 0, CZ + 1.1);
// lost-property box
const lostBox = box(0.6, 0.4, 0.45, std('#9a7b55'), 12.6, 0.2, CZ + 0.8, corr);
const corrLamps = [-10, 0, 10].map(x => { const p = new THREE.PointLight('#e6f2e8', 7, 11, 1.4); p.position.set(x, 2.4, CZ); corr.add(p); return p; });
const torch = new THREE.SpotLight('#fff1cf', 0, 14, 0.5, 0.5, 1.2); corr.add(torch, torch.target); // raider's flashlight
// ---- corridor dressing: gurney, wheelchairs, EXIT signs, notice boards, water cooler, filing cabinet, folders ----
{
  const wz = side => CZ + side * (CW / 2 - 0.02);
  const gurney = (x, z, rot) => { const g = new THREE.Group(); corr.add(g); g.position.set(x, 0, z); g.rotation.y = rot;
    box(1.9, 0.06, 0.62, M.frame, 0, 0.62, 0, g); box(1.85, 0.1, 0.58, std('#3d6f7a'), 0, 0.7, 0, g);
    for (const [a, b] of [[-0.85, -0.25], [0.85, -0.25], [-0.85, 0.25], [0.85, 0.25]]) { box(0.04, 0.58, 0.04, M.metal, a, 0.31, b, g); box(0.08, 0.08, 0.04, M.dark, a, 0.04, b, g); }
    box(0.04, 0.3, 0.6, M.frame, -0.95, 0.85, 0, g); return g; };
  gurney(-7.0, CZ + 0.82, 0.03); gurney(6.0, CZ - 0.85, -0.02);
  const wheelchair = (x, z, rot) => { const g = new THREE.Group(); corr.add(g); g.position.set(x, 0, z); g.rotation.y = rot;
    const blk = std('#2a2d31'), met = M.metal;
    box(0.45, 0.04, 0.42, blk, 0, 0.5, 0, g); box(0.45, 0.45, 0.04, blk, 0, 0.75, -0.2, g);
    for (const dx of [-0.26, 0.26]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.02, 6, 24), met); w.rotation.y = Math.PI / 2; w.position.set(dx, 0.3, -0.05); g.add(w); box(0.03, 0.45, 0.03, met, dx, 0.75, -0.22, g); box(0.03, 0.03, 0.4, met, dx, 0.68, 0, g); }
    for (const dx of [-0.18, 0.18]) box(0.04, 0.1, 0.1, M.dark, dx, 0.05, 0.25, g);
    return g; };
  wheelchair(-4.6, CZ - 0.9, 0.4); const wc = wheelchair(13.6, CZ - 0.6, 1.9); wc.rotation.z = 0; 
  const exitT = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#1f8a4c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 60px Montserrat'; g.textAlign = 'center'; g.fillText('EXIT', w / 2 + 20, 70); g.beginPath(); g.moveTo(30, 48); g.lineTo(62, 26); g.lineTo(62, 70); g.fill(); });
  for (const x of [-14.8, 14.8]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.55), [std('#ddd'), std('#ddd'), std('#ddd'), std('#ddd'), glowMap(exitT), glowMap(exitT)]); e.position.set(x, CH - 0.2, CZ); e.rotation.y = Math.PI / 2; corr.add(e); }
  const board = (x, side, seed) => { const t = canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#9a7b55'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a979'; g.fillRect(8, 8, w - 16, h - 16); const r = rng(seed); for (let i = 0; i < 7; i++) { g.save(); g.translate(20 + r() * 180, 20 + r() * 90); g.rotate((r() - 0.5) * 0.3); g.fillStyle = ['#fff', '#f7e27a', '#bfe0f0', '#fff'][i % 4]; g.fillRect(0, 0, 44, 52); g.fillStyle = '#888'; for (let y = 10; y < 46; y += 7) g.fillRect(5, y, 30, 2); g.fillStyle = '#c4231a'; g.beginPath(); g.arc(22, 5, 3, 0, 7); g.fill(); g.restore(); } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), std('#fff', { map: t })); m.position.set(x, 1.55, wz(side) - side * 0.01); m.rotation.y = side > 0 ? Math.PI : 0; corr.add(m); };
  board(-2.0, -1, 3); board(6.0, 1, 8); board(-10, 1, 13);
  // water cooler (bottle gone) and a filing cabinet with a drawer pulled out
  const cool = new THREE.Group(); corr.add(cool); cool.position.set(2.6, 0, CZ + 1.05);
  box(0.32, 1.0, 0.32, std('#e9ecec'), 0, 0.5, 0, cool); box(0.08, 0.06, 0.06, std('#2f6fb3'), -0.06, 0.8, 0.17, cool); box(0.08, 0.06, 0.06, std('#c4231a'), 0.06, 0.8, 0.17, cool);
  const fc = new THREE.Group(); corr.add(fc); fc.position.set(15.5, 0, CZ + 0.7); fc.rotation.y = -Math.PI / 2;
  box(0.5, 1.3, 0.6, std('#7d8590', { metalness: 0.4, roughness: 0.5 }), 0, 0.65, 0, fc); box(0.46, 0.28, 0.5, std('#8a929c', { metalness: 0.4 }), 0, 0.8, 0.4, fc);
  const r = rng(91); for (let i = 0; i < 12; i++) { const b = box(0.23, 0.02 + r() * 0.02, 0.3, std(['#2f6fb3', '#c4231a', '#e8c674', '#4f6b3a'][i % 4]), -14 + r() * 29, 0.015, CZ - 1.0 + r() * 2, corr, false); b.rotation.y = r() * 3; }
}

// ================= DRAIN (z +60): concrete storm drain under a street grate =================
const DZ = 60;
const drain = new THREE.Group(); scene.add(drain);
const grateLight = new THREE.SpotLight('#d8e2ff', 30, 8, 0.5, 0.6, 1.2);
const boots = new THREE.Group();
{
  const con = std('#6d6e69', { roughness: 0.95 });
  box(14, 0.1, 2.4, con, 0, -0.05, DZ, drain, false);
  box(14, 2.2, 0.15, con, 0, 1.1, DZ - 1.2, drain); box(14, 2.2, 0.15, con, 0, 1.1, DZ + 1.2, drain);
  box(5.6, 0.2, 2.4, con, -4.2, 2.2, DZ, drain); box(5.6, 0.2, 2.4, con, 4.2, 2.2, DZ, drain);
  box(2.8, 0.2, 0.5, con, 0, 2.2, DZ - 0.95, drain); box(2.8, 0.2, 0.5, con, 0, 2.2, DZ + 0.95, drain);
  for (let x = -1.3; x <= 1.3; x += 0.2) box(0.06, 0.12, 1.4, M.dark, x, 2.2, DZ, drain);
  const dw = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#3a4a46'; g.fillRect(0, 0, w, h); const r = rng(6); g.strokeStyle = 'rgba(200,220,215,0.25)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 2, x + 16, y); g.stroke(); } }, [6, 1]);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), new THREE.MeshStandardMaterial({ map: dw, color: '#c8d8d2', roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.85, DZ); drain.add(water); drain.userData.water = dw;
  box(14, 1.0, 0.45, std('#77786f', { roughness: 0.95 }), 0, 0.5, DZ - 0.95, drain); // service ledge along the back wall (Biscuit's walkway)
  box(14, 0.06, 0.04, std('#5a5b55'), 0, 1.0, DZ - 0.72, drain, false);
  const pipeM = std('#6b5a48', { metalness: 0.5, roughness: 0.6 });
  for (const [y, r] of [[1.75, 0.12], [1.45, 0.07]]) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 14, 12), pipeM); pp.rotation.z = Math.PI / 2; pp.position.set(0, y, DZ + 1.0); drain.add(pp); }
  for (const x of [-4, 3.2]) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 14, 1, true), std('#4a4b46', { side: THREE.DoubleSide })); pp.rotation.x = Math.PI / 2; pp.position.set(x, 1.5, DZ - 1.12); drain.add(pp); box(0.04, 0.6, 0.04, std('#9fb4b0', { transparent: true, opacity: 0.5 }), x, 1.05, DZ - 1.05, drain, false); }
  for (let i = 0; i < 8; i++) { const st = box(0.02, 0.25 + (i % 3) * 0.1, 0.4, std('#3c4a33'), -6 + i * 1.7, 1.9, DZ - 1.12, drain, false); } // slime streaks
  const grateFill = new THREE.PointLight('#b8c8d8', 3, 3.5, 1.5); grateFill.position.set(0.4, 1.7, DZ); drain.add(grateFill);
  grateLight.position.set(0, 3.5, DZ); grateLight.target.position.set(0, 0, DZ); drain.add(grateLight, grateLight.target);
  for (const dx of [-0.16, 0.16]) { box(0.13, 0.04, 0.33, std('#111'), dx, 2.32, 0.01, boots); box(0.12, 0.16, 0.3, std('#4a3524'), dx, 2.42, 0, boots); box(0.12, 0.18, 0.13, std('#4a3524'), dx, 2.58, -0.07, boots); box(0.13, 0.5, 0.13, std('#2f3a2e'), dx, 2.9, -0.07, boots); for (let k = 0; k < 3; k++) box(0.1, 0.01, 0.01, std('#d8d2c0'), dx, 2.5 + k * 0.04, 0.06 - k * 0.04, boots, false); }
  boots.scale.setScalar(1.3); drain.add(boots);
}

// ================= shared city builders (street set + river set) =================
const RX = -300; const Q = (x, y, z) => [x + RX, y, z];
// building facade: window grid that tiles 8 m wide x 6 m high
const facadeTex = (base, win, seed) => canvasTex(256, 192, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); const r = rng(seed);
  for (let y = 18; y < h; y += 96) for (let x = 14; x < w; x += 85) {
    c.fillStyle = r() > 0.8 ? '#0b0e12' : win; c.fillRect(x, y, 56, 58);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x - 4, y + 58, 64, 6);
    if (r() > 0.7) { c.strokeStyle = '#d8dde0'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 8, y + 4); c.lineTo(x + 30, y + 30); c.lineTo(x + 50, y + 10); c.stroke(); }
  }
});
const FACADES = [facadeTex('#9a8f80', '#1d2731', 3), facadeTex('#7d6152', '#18212a', 5), facadeTex('#b5ad9c', '#22303b', 7), facadeTex('#6f7579', '#151b22', 9), facadeTex('#a07a5c', '#1c252e', 11)];
FACADES.forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
const FAC_MATS = FACADES.map(t => std('#fff', { map: t, roughness: 0.9 }));
// a block with tiled facade windows; pos = world [x, ground y, z] of its footprint centre
function blockAt(pos, w, d, h, k, roof, parent) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / 8, uv.getY(i) * dims[f][1] / 6); }
  const m = new THREE.Mesh(geo, FAC_MATS[k % FAC_MATS.length]); m.position.set(pos[0], pos[1] + h / 2, pos[2]); m.castShadow = m.receiveShadow = true; parent.add(m);
  if (roof) { box(w + 0.4, 0.5, d + 0.4, M.concrete, pos[0], pos[1] + h + 0.25, pos[2], parent); if (w > 9) box(2.2, 1.4, 1.8, std('#7d7f7c'), pos[0] + w * 0.2, pos[1] + h + 1.2, pos[2] - d * 0.15, parent); }
  return m;
}
function treeAt(pos, s, parent) { box(0.35 * s, 3 * s, 0.35 * s, std('#4a3a2c'), pos[0], pos[1] + 1.5 * s, pos[2], parent); const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4 * s, 1), std('#3f5a33', { flatShading: true })); cr.position.set(pos[0], pos[1] + 4.2 * s, pos[2]); cr.castShadow = true; parent.add(cr); }
const CAR_COLS = ['#5d6a74', '#7a2e2e', '#2f4f6f', '#8a8a83', '#2f2f33', '#6f6248', '#3d4a3c'];
// a parked car: body, cabin, dark windows, wheels; open = a door hangs open; burnt = blackened shell
function carAt(pos, rot, c, open, parent, burnt = false) {
  const gr = new THREE.Group(); parent.add(gr);
  const m = burnt ? std('#2a2522', { roughness: 1 }) : std(c, { roughness: 0.55, metalness: 0.25 }), win = burnt ? M.dark : std('#1c232b', { roughness: 0.15, metalness: 0.4 });
  box(1.9, 0.62, 4.2, m, 0, 0.6, 0, gr); box(1.66, 0.55, 2.2, m, 0, 1.18, -0.15, gr);
  box(1.68, 0.42, 0.05, win, 0, 1.2, 0.96, gr, false); box(1.68, 0.4, 0.05, win, 0, 1.2, -1.26, gr, false);
  box(0.03, 0.38, 1.9, win, 0.84, 1.2, -0.15, gr, false); box(0.03, 0.38, 1.9, win, -0.84, 1.2, -0.15, gr, false);
  for (const [wx, wz] of [[-0.9, -1.35], [0.9, -1.35], [-0.9, 1.35], [0.9, 1.35]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), M.dark); wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.34, wz); gr.add(wh); }
  if (!burnt) { box(0.3, 0.12, 0.04, std('#e8e4d0'), -0.6, 0.72, 2.1, gr, false); box(0.3, 0.12, 0.04, std('#e8e4d0'), 0.6, 0.72, 2.1, gr, false); box(0.3, 0.1, 0.04, std('#9b1d16'), -0.6, 0.75, -2.1, gr, false); box(0.3, 0.1, 0.04, std('#9b1d16'), 0.6, 0.75, -2.1, gr, false); }
  if (open) { const dd = box(0.06, 0.7, 1.1, m, 1.3, 0.75, -0.1, gr); dd.rotation.y = 0.9; }
  gr.position.set(...pos); gr.rotation.y = rot; return gr;
}

// ================= OUTSIDE: the city (x +300) =================
const outside = new THREE.Group(); scene.add(outside);
const LEDGE_Y = 12;
let ambulanceGrp, binGrp, camperGrp, shopGrp, shopIn, foil, rainRig, throwBar, hotDogs;
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M.asphalt); g.rotation.x = -Math.PI / 2; g.position.set(...P(0, 0, 0)); g.receiveShadow = true; outside.add(g);
  const fac = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#b9b3a6'; c.fillRect(0, 0, w, h);
    const r = rng(4);
    for (let y = 30; y < h - 60; y += 56) for (let x = 20; x < w - 20; x += 50) { c.fillStyle = r() > 0.7 ? '#141a20' : '#1f2a33'; c.fillRect(x, y, 32, 36); if (r() > 0.75) { c.strokeStyle = '#ddd'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 4, y + 4); c.lineTo(x + 28, y + 30); c.stroke(); } }
    c.fillStyle = '#7c776c'; c.fillRect(0, h - 60, w, 60);
    c.fillStyle = '#c0392b'; c.font = '800 34px Montserrat'; c.fillText('MERCY GENERAL HOSPITAL', 300, h - 20);
  });
  const hosp = new THREE.Mesh(new THREE.BoxGeometry(40, 18, 20), [std('#a8a294'), std('#a8a294'), std('#7d7a72'), std('#a8a294'), std('#fff', { map: fac }), std('#a8a294')]);
  hosp.position.set(...P(0, 9, -20)); hosp.castShadow = hosp.receiveShadow = true; outside.add(hosp);
  box(40, 0.18, 0.45, M.concrete, ...P(0, LEDGE_Y, -9.8), outside); // the fourth-floor ledge
  // emergency entrance: canopy on pillars, red sign, glass doors, bollards, ambulance-bay paint
  box(8, 0.3, 4, M.concrete, ...P(0, 3.4, -8), outside);
  for (const x of [-3.7, 3.7]) box(0.3, 3.25, 0.3, M.concrete, ...P(x, 1.62, -6.3), outside);
  const er = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#b3201a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 66px Montserrat'; c.textAlign = 'center'; c.fillText('EMERGENCY', w / 2, 72); });
  const ers = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.9), std('#fff', { map: er })); ers.position.set(...P(0, 3.95, -5.98)); outside.add(ers);
  box(5, 0.9, 0.12, std('#7d1712'), ...P(0, 3.95, -6.06), outside);
  box(4.2, 2.6, 0.06, std('#141a20', { roughness: 0.15, metalness: 0.4 }), ...P(0, 1.3, -9.97), outside, false);
  box(0.08, 2.6, 0.1, M.metal, ...P(0, 1.3, -9.93), outside, false);
  for (let x = -3; x <= 3; x += 1.5) box(0.2, 0.9, 0.2, std('#c9a23a'), ...P(x, 0.45, -4.6), outside);
  const bay = canvasTex(512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#e8d24a'; c.font = '900 56px Montserrat'; c.textAlign = 'center'; c.fillText('AMBULANCE ONLY', w / 2, 84); });
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), new THREE.MeshStandardMaterial({ map: bay, transparent: true, roughness: 0.9 })); bm.rotation.x = -Math.PI / 2; bm.position.set(...P(0, 0.02, -2.5)); outside.add(bm);
  const hs = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#1d4f9a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(30, 20, 18, 88); c.fillRect(80, 20, 18, 88); c.fillRect(30, 55, 68, 18); });
  const hsm = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), std('#fff', { map: hs })); hsm.position.set(...P(15, 19.8, -10.1)); outside.add(hsm);
  box(0.2, 1.5, 0.2, M.metal, ...P(15, 18.6, -10.3), outside);
  // car park: bays, a few cars (none where the pickups park), lamp posts, trees, a ticket barrier
  for (let x = -18; x <= 18; x += 3) box(0.12, 0.01, 5, M.line, ...P(x, 0.01, 12), outside, false);
  const r = rng(9);
  [-16.5, -13.5, -10.5, 10.5, 13.5, 16.5].forEach((x, i) => { if (i !== 2) carAt(P(x, 0, 12), (r() - 0.5) * 0.06, CAR_COLS[i % CAR_COLS.length], false, outside); });
  const lampPost = (pos, armDir = 1) => { box(0.16, 7, 0.16, std('#3a3d40', { metalness: 0.4 }), pos[0], 3.5, pos[2], outside); box(1.4, 0.12, 0.3, std('#3a3d40'), pos[0] + 0.6 * armDir, 7, pos[2], outside); box(0.5, 0.08, 0.26, std('#d9dccf'), pos[0] + 1.1 * armDir, 6.92, pos[2], outside, false); };
  for (const x of [-12, 12]) lampPost(P(x, 0, 17.6), x < 0 ? 1 : -1);
  for (const [x, z] of [[-22, 3], [22, 3], [-27, 9], [22, 15], [-20, -6], [20, -6]]) treeAt(P(x, 0, z), 0.9, outside);
  // the street: road, kerbs, sidewalk
  box(400, 0.02, 8, std('#2a2c2f'), ...P(0, 0.01, 26), outside, false);
  for (let x = -190; x < 200; x += 8) box(3, 0.01, 0.2, M.line, ...P(x, 0.03, 26), outside, false);
  box(400, 0.15, 3, M.concrete, ...P(0, 0.07, 31.5), outside, false);
  box(400, 0.16, 0.2, std('#a3a49e'), ...P(0, 0.08, 30.02), outside, false);
  // abandoned cars along both kerbs, clear of the pickups' route and the action spots
  const north = [-77, -66, -21, -9, 3, 24, 36, 48, 60, 74], south = [-79, -47, 22, 34, 46, 58, 70];
  north.forEach((x, i) => carAt(P(x + (r() - 0.5) * 1.5, 0, 29.1), Math.PI / 2 + (r() - 0.5) * 0.25, CAR_COLS[(i + 2) % CAR_COLS.length], i % 2 === 0, outside));
  south.forEach((x, i) => carAt(P(x + (r() - 0.5) * 1.5, 0, 22.4), -Math.PI / 2 + (r() - 0.5) * 0.25, CAR_COLS[(i + 5) % CAR_COLS.length], i % 3 === 0, outside));
  carAt(P(-15, 0, 22.6), -Math.PI / 2 + 0.3, '#000', false, outside, true); // a burnt-out car
  // shop row: one block per shop, ground-floor shopfronts painted with signs and smashed windows
  const SHOPS = ['DELI', 'LAUNDRY', 'PIZZA', 'HARDWARE', 'BOOKS', 'NAILS', 'PAWN', 'BAKERY', 'PHONES', 'DINER', 'LIQUOR', '', 'BARBER', 'TOYS', 'MARKET', 'DRUGSTORE', 'TACOS', 'BANK', 'OPTICIAN', 'FLOWERS'];
  const SC = ['#7a3b2e', '#2f4f6f', '#4f6b3a', '#6b4f8a', '#8a6b2e', '#2e6b6b'];
  SHOPS.forEach((name, i) => {
    const x = -76 + i * 8, hgt = 9 + rng(i + 3)() * 9;
    blockAt(P(x, 0, 37), 8, 8, hgt, i, true, outside);
    if (!name) return; // the sports shop slot (x 12) has its own front + interior
    const col = SC[i % SC.length];
    const t = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#5e5b55'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(6, 8, w - 12, 62);
      c.fillStyle = '#f4f1e8'; c.font = '900 46px Montserrat'; c.textAlign = 'center'; c.fillText(name, w / 2, 56);
      for (let k = 0; k < 9; k++) { c.fillStyle = k % 2 ? col : '#e8e2d0'; c.fillRect(6 + k * 55.5, 70, 55.5, 26); } // striped awning
      c.fillStyle = '#0d1014'; c.fillRect(24, 104, 280, 140); c.fillRect(330, 104, 150, 146);
      const rr = rng(i * 7 + 1); c.strokeStyle = '#c9d2d6'; c.lineWidth = 2; c.beginPath(); c.moveTo(24 + rr() * 120, 104); c.lineTo(160, 170); c.lineTo(304, 120 + rr() * 80); c.moveTo(160, 170); c.lineTo(110, 244); c.stroke();
      if (i % 3 === 0) { c.fillStyle = '#d8d2c0'; c.fillRect(40, 150, 90, 70); c.fillStyle = '#c4231a'; c.font = '800 20px Montserrat'; c.fillText('CLOSED', 85, 192); }
      c.fillStyle = '#4a3a2c'; c.fillRect(340, 116, 130, 134);
    });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), std('#fff', { map: t, roughness: 0.8 })); f.position.set(...P(x, 2.0, 32.97)); f.rotation.y = Math.PI; outside.add(f);
  });
  // far city: blocks with real facades all around
  const rr = rng(21);
  for (let i = 0; i < 150; i++) {
    const a = rr() * Math.PI * 2, d = 55 + rr() * 220;
    const x = Math.cos(a) * d, z = 60 + Math.sin(a) * d;
    if (z < -40 && Math.abs(x) < 40) continue;
    if (Math.abs(x) < 90 && z < 50) continue;
    const h = 8 + rr() * rr() * 70, w = 10 + rr() * 16;
    blockAt(P(x, 0, z), w, w, h, i, true, outside);
  }
  for (let x = -60; x <= 60; x += 24) blockAt(P(x, 0, -48), 18, 14, 14 + (x % 3) * 6, Math.abs(x) / 6, true, outside); // behind the hospital
  // street furniture: power poles + sagging wires, traffic lights, bus stop, bin bags, newspapers, hydrants
  const wood = std('#5a4632'), wireM = std('#151515');
  const poles = []; for (let x = -100; x <= 100; x += 25) { box(0.25, 9, 0.25, wood, ...P(x, 4.5, 33.6), outside); box(2.2, 0.15, 0.15, wood, ...P(x, 8.4, 33.6), outside); poles.push(x); }
  for (let i = 0; i < poles.length - 1; i++) for (const dz of [-0.9, 0.9]) for (let k = 0; k < 5; k++) {
    const x0 = poles[i] + 25 * k / 5, x1 = poles[i] + 25 * (k + 1) / 5, sag = u => 8.45 - 1.1 * (1 - (2 * u - 1) ** 2);
    const y0 = sag(k / 5), y1 = sag((k + 1) / 5), seg = box(5.02, 0.035, 0.035, wireM, ...P((x0 + x1) / 2, (y0 + y1) / 2, 33.6 + dz * 0.0 + dz), outside, false); seg.rotation.z = Math.atan2(y1 - y0, 5);
  }
  const tl = (x, z, rot) => { const g2 = new THREE.Group(); outside.add(g2); g2.position.set(...P(x, 0, z)); g2.rotation.y = rot; box(0.16, 5.2, 0.16, std('#2f3235', { metalness: 0.4 }), 0, 2.6, 0, g2); box(3.2, 0.14, 0.14, std('#2f3235'), 1.6, 5.1, 0, g2); const hd = box(0.4, 1.1, 0.35, std('#1d1f22'), 3.0, 4.5, 0, g2); for (let k = 0; k < 3; k++) box(0.22, 0.22, 0.04, std(['#4a1612', '#4a3d12', '#163a1c'][k]), 3.0, 4.85 - k * 0.33, 0.19, g2, false); return hd; };
  tl(-35.5, 30.6, 0); tl(19.5, 30.6, 0); tl(-67, 21.4, Math.PI);
  { const bs = new THREE.Group(); outside.add(bs); bs.position.set(...P(30, 0.15, 32.4)); const fr = std('#3a3d40', { metalness: 0.5 });
    for (const x of [-1.6, 1.6]) box(0.08, 2.4, 0.08, fr, x, 1.2, 0.5, bs); box(3.4, 0.08, 1.4, fr, 0, 2.42, 0, bs); box(3.3, 1.9, 0.04, M.glass, 0, 1.15, -0.6, bs, false); box(2.4, 0.06, 0.4, std('#6b4d34'), 0, 0.48, -0.35, bs);
    const ad = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#e8b21c'; c.fillRect(0, 0, w, h); c.fillStyle = '#141418'; c.font = '900 34px Montserrat'; c.fillText('BUS 42', 20, 60); c.font = '700 22px Montserrat'; c.fillText('DOWNTOWN', 20, 100); });
    const am = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), std('#fff', { map: ad })); am.position.set(1.95, 1.4, 0); am.rotation.y = Math.PI / 2; bs.add(am); }
  const rb = rng(33);
  for (const x of [-70, -52, -34, -18, -6, 8, 27, 42, 55, 68]) for (let k = 0; k < 3 + (x % 2 ? 1 : 0); k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), std(k % 2 ? '#1c1d20' : '#2a2c30', { roughness: 0.5 })); b.scale.set(1.1, 0.8, 1); b.position.set(...P(x + (rb() - 0.5) * 1.6, 0.36, 32.4 + rb() * 0.4)); b.castShadow = true; outside.add(b); }
  for (let i = 0; i < 30; i++) { const n = box(0.4, 0.004, 0.3, std('#d8d4c6'), ...P(-90 + rb() * 180, 0.03 + (i % 2) * 0.13, 23 + rb() * 9), outside, false); n.rotation.y = rb() * 3; }
  for (const x of [-56, 6, 44]) { box(0.25, 0.6, 0.25, std('#b3201a'), ...P(x, 0.45, 30.5), outside); box(0.38, 0.1, 0.1, std('#b3201a'), ...P(x, 0.55, 30.5), outside); }
  // smoke columns over the city
  const smokeT = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(60,58,56,0.55)'); gr.addColorStop(1, 'rgba(60,58,56,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  for (const [x, z] of [[70, 140], [-130, 90], [140, -30]]) for (let k = 0; k < 9; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, depthWrite: false, fog: true })); sp.position.set(...P(x + k * 1.5 + Math.sin(k) * 2, 6 + k * 5, z)); sp.scale.setScalar(8 + k * 2.2); outside.add(sp); }
  // ambulance (Day 6 bed): box body, cab, wheels, light bar, rear doors, stretcher, foil blanket
  ambulanceGrp = new THREE.Group(); outside.add(ambulanceGrp);
  const amb = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#f2f2ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#c4231a'; c.fillRect(0, 70, w, 16); c.fillRect(110, 20, 36, 12); c.fillRect(122, 8, 12, 36); c.fillStyle = '#c4231a'; c.font = '900 20px Montserrat'; c.textAlign = 'center'; c.fillText('AMBULANCE', w / 2, 112); });
  const am = std('#fff', { map: amb }); box(2.2, 0.12, 4.6, std('#cfd3d4'), 0, 0.45, 0, ambulanceGrp); box(2.2, 0.12, 4.6, am, 0, 2.6, 0, ambulanceGrp); box(0.1, 2.15, 4.6, am, 1.05, 1.5, 0, ambulanceGrp); box(0.1, 2.15, 4.6, am, -1.05, 1.5, 0, ambulanceGrp); box(2.2, 2.15, 0.1, am, 0, 1.5, 2.25, ambulanceGrp);
  box(2.2, 1.4, 1.5, std('#f2f2ee'), 0, 1.1, 3.0, ambulanceGrp); box(2.0, 0.55, 0.05, std('#1c232b', { roughness: 0.15, metalness: 0.4 }), 0, 1.5, 3.76, ambulanceGrp, false);
  for (const [x, z] of [[-1.0, -1.4], [1.0, -1.4], [-1.0, 2.9], [1.0, 2.9]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14), M.dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.42, z); ambulanceGrp.add(w); }
  box(1.4, 0.15, 0.3, std('#7a1712'), 0, 2.74, 2.0, ambulanceGrp); box(0.4, 0.15, 0.3, std('#1d3f9a'), 0.5, 2.74, 2.0, ambulanceGrp);
  const ambLamp = new THREE.PointLight('#bcd0ff', 2, 4, 1.5); ambLamp.position.set(0, 2.3, -1); ambulanceGrp.add(ambLamp);
  const dl = box(1.0, 2.0, 0.06, std('#e8e8e2'), -1.45, 1.55, -2.8, ambulanceGrp); dl.rotation.y = 1.3;
  box(0.2, 1.4, 0.05, std('#e8e8e2'), 0.95, 1.4, -2.3, ambulanceGrp); // shelving edge
  for (let y = 0.9; y < 2.3; y += 0.45) box(0.35, 0.03, 2.0, std('#cfd3d4'), 0.85, y, 0.6, ambulanceGrp); // side shelves
  box(0.7, 0.08, 2.4, std('#3d6f7a'), -0.25, 0.95, -0.4, ambulanceGrp); box(0.6, 0.45, 0.06, M.metal, -0.25, 0.7, -0.4, ambulanceGrp); // stretcher: mattress + scissor base
  box(0.62, 0.06, 0.32, std('#e8ecee'), -0.25, 0.98, 0.42, ambulanceGrp); // pillow (head toward the cab)
  { const fg = new THREE.PlaneGeometry(0.86, 1.45, 10, 14), fp = fg.attributes.position, fr = rng(5); for (let i = 0; i < fp.count; i++) { const x = fp.getX(i); fp.setZ(i, (fr() - 0.5) * 0.035 - (Math.abs(x) > 0.3 ? (Math.abs(x) - 0.3) * 0.9 : 0)); } fg.computeVertexNormals();
    foil = new THREE.Mesh(fg, std('#e3d08a', { metalness: 0.75, roughness: 0.22, emissive: '#2c2410', emissiveIntensity: 0.5, side: THREE.DoubleSide, flatShading: true })); foil.rotation.x = -Math.PI / 2; foil.position.set(-0.25, 1.06, -0.8); } foil.visible = false; ambulanceGrp.add(foil);
  ambulanceGrp.position.set(...P(-30, 0, 19)); ambulanceGrp.rotation.y = 0.15;
  // steel bin (fire inside), rim + handles + cardboard poking out
  binGrp = new THREE.Group(); outside.add(binGrp);
  const binM = std('#8a8d90', { metalness: 0.55, roughness: 0.45, side: THREE.DoubleSide });
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.9, 18, 1, true), binM); bin.position.y = 0.45; bin.castShadow = true; binGrp.add(bin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.025, 6, 24), binM); rim.rotation.x = Math.PI / 2; rim.position.y = 0.9; binGrp.add(rim);
  for (const y of [0.3, 0.62]) { const rb2 = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.012, 4, 24), std('#6d7073', { metalness: 0.5 })); rb2.rotation.x = Math.PI / 2; rb2.position.y = y; binGrp.add(rb2); }
  for (const s of [-1, 1]) box(0.04, 0.12, 0.18, binM, s * 0.42, 0.75, 0, binGrp);
  for (let k = 0; k < 3; k++) { const cb = box(0.22, 0.3, 0.02, std('#9a7b55'), (k - 1) * 0.15, 0.95, 0.05 * k, binGrp); cb.rotation.set(0.2 * k, k, 0.25 - 0.2 * k); }
  binGrp.position.set(...P(-26, 0, 16.5));
  // camper van (hot dogs): body, cab, windows, wheels, door, stripe, roof vent, ladder, a flat tyre
  camperGrp = new THREE.Group(); outside.add(camperGrp);
  { const cm = std('#e6dcc0', { roughness: 0.6 }), dk = std('#1c232b', { roughness: 0.15, metalness: 0.4 });
    box(2.3, 2.4, 4.6, cm, 0, 1.7, -0.6, camperGrp); box(2.2, 1.3, 1.6, cm, 0, 1.15, 2.4, camperGrp); box(2.0, 0.6, 0.05, dk, 0, 1.55, 3.21, camperGrp, false);
    box(0.05, 0.6, 1.0, dk, 1.16, 1.55, 2.4, camperGrp, false); box(0.05, 0.6, 1.0, dk, -1.16, 1.55, 2.4, camperGrp, false);
    box(2.32, 0.35, 4.62, std('#7a9a6a'), 0, 1.25, -0.6, camperGrp); box(2.32, 0.12, 4.62, std('#c97a2a'), 0, 1.5, -0.6, camperGrp);
    for (const z of [-2.0, 0.4]) box(0.05, 0.6, 1.1, dk, 1.16, 2.2, z, camperGrp, false);
    const door = box(0.05, 1.9, 0.75, std('#d6cbb0'), 1.4, 1.35, -0.8, camperGrp); door.rotation.y = 0.9; // door swung open
    box(0.8, 0.25, 0.8, std('#cfc6ad'), 0, 3.02, -1.2, camperGrp);
    for (let y = 0.9; y < 2.9; y += 0.35) box(0.5, 0.04, 0.04, M.metal, 0, y, -2.93, camperGrp, false);
    for (const [x, z, flat] of [[-1.05, -2.0, 0], [1.05, -2.0, 1], [-1.05, 2.3, 0], [1.05, 2.3, 0]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 14), M.dark); w.rotation.z = Math.PI / 2; w.position.set(x, flat ? 0.3 : 0.4, z); if (flat) w.scale.set(1, 1, 0.75); camperGrp.add(w); }
    box(2.5, 0.12, 0.3, std('#3d6f7a'), 0, 2.85, 0.0, camperGrp).rotation.y = Math.PI / 2; // rolled awning
  }
  camperGrp.position.set(...P(-62, 0, 21)); camperGrp.rotation.set(0, 0.1, -0.025);
  // sports shop: front sign + an interior we can stand in (the cap hangs on the back wall)
  shopGrp = new THREE.Group(); outside.add(shopGrp);
  const sp = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#20406e'; c.fillRect(0, 0, w, 60); c.fillStyle = '#fff'; c.font = '900 40px Montserrat'; c.fillText('PRO SPORTS', 130, 45); c.fillStyle = '#3a3e46'; c.fillRect(0, 60, w, h - 60); c.fillStyle = '#0c0e12'; c.fillRect(20, 70, 300, h - 80); c.fillRect(350, 70, 140, h - 70); c.strokeStyle = '#ccc'; c.lineWidth = 3; c.beginPath(); c.moveTo(20, 70); c.lineTo(90, 150); c.lineTo(60, 246); c.moveTo(320, 90); c.lineTo(250, 160); c.stroke(); });
  const spm = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), std('#fff', { map: sp })); spm.position.set(0, 2.0, 0); shopGrp.add(spm);
  shopGrp.position.set(...P(12, 0, 32.97)); shopGrp.rotation.y = Math.PI;
  shopIn = new THREE.Group(); outside.add(shopIn); shopIn.position.set(...P(12, 0, 33));
  { const wallM = std('#c9c3b5', { roughness: 0.9 }), slat = std('#d8d3c6');
    box(7.6, 0.05, 6.6, std('#8c8579', { roughness: 0.7 }), 0, 0.03, 3.3, shopIn, false); box(7.6, 0.1, 6.6, std('#e3e0d8'), 0, 3.6, 3.3, shopIn);
    box(7.6, 3.6, 0.1, wallM, 0, 1.8, 6.5, shopIn); box(0.1, 3.6, 6.6, wallM, -3.8, 1.8, 3.3, shopIn); box(0.1, 3.6, 6.6, wallM, 3.8, 1.8, 3.3, shopIn);
    for (let y = 0.5; y < 3.2; y += 0.15) box(7.4, 0.03, 0.03, slat, 0, y, 6.43, shopIn, false); // slatwall
    for (let i = 0; i < 9; i++) { box(0.02, 0.02, 0.25, M.metal, -3.2 + i * 0.8, 1.7 + (i % 2) * 0.6, 6.32, shopIn, false); } // empty hooks
    for (const x of [-2.4, 0, 2.4]) { box(1.6, 0.04, 0.6, M.metal, x, 0.9, 3.2, shopIn); box(0.05, 0.9, 0.05, M.metal, x - 0.75, 0.45, 3.2, shopIn); box(0.05, 0.9, 0.05, M.metal, x + 0.75, 0.45, 3.2, shopIn); }
    const rk = box(1.8, 0.05, 0.05, M.metal, -2.8, 1.3, 4.6, shopIn); rk.rotation.y = 1.2; box(0.04, 1.3, 0.04, M.metal, -2.8, 0.65, 4.6, shopIn); // clothes rail, knocked over shelving
    const tip = box(1.6, 1.8, 0.4, std('#5e646b', { metalness: 0.4 }), 2.6, 0.22, 5.0, shopIn); tip.rotation.set(-1.45, 0.3, 0);
    const sh = rng(8); for (let i = 0; i < 16; i++) { const b = box(0.25 + sh() * 0.3, 0.06, 0.2 + sh() * 0.2, std(['#e74c3c', '#2f6fb3', '#f1c40f', '#ddd', '#222'][i % 5]), (sh() - 0.5) * 6.5, 0.05, 0.6 + sh() * 5.4, shopIn, false); b.rotation.y = sh() * 3; }
    const banner = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#20406e'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23a'; c.font = '900 54px Montserrat'; c.textAlign = 'center'; c.fillText('SALE  50% OFF', w / 2, 68); });
    const bn = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), std('#fff', { map: banner })); bn.position.set(0, 2.95, 6.42); bn.rotation.y = Math.PI; shopIn.add(bn);
    const hook = box(0.03, 0.03, 0.3, M.metal, 0.4, 1.95, 6.3, shopIn, false);
    const cap = new THREE.Group(); shopIn.add(cap); cap.position.set(0.4, 1.8, 6.2);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#1f5fbf')); dome.rotation.x = -Math.PI / 2 + 0.25; cap.add(dome);
    box(0.24, 0.015, 0.14, std('#17478f'), 0, -0.1, -0.1, cap).rotation.x = 0.9;
    shopGrp.userData.cap = cap; cap.scale.setScalar(1.25);
    const fill = new THREE.PointLight('#fff1dd', 2, 9, 1.4); fill.position.set(0, 2.6, 1.2); shopIn.add(fill);
  }
  // rain rig (Day 8 night): two fence panels facing each other, a shower curtain sagging between them, bottles under the low point
  rainRig = new THREE.Group(); outside.add(rainRig); rainRig.position.set(...P(-54.6, 0, 19.8));
  { const post = std('#7d8186', { metalness: 0.5 });
    for (const z of [-0.8, 0.8]) { const fp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 0.02), cageMat); fp.position.set(0, 0.95, z); rainRig.add(fp); for (const x of [-1.3, 1.3]) box(0.06, 1.85, 0.06, post, x, 0.92, z, rainRig); box(2.6, 0.05, 0.05, post, 0, 1.8, z, rainRig, false); }
    const cg = new THREE.PlaneGeometry(2.5, 1.6, 12, 8); const pa = cg.attributes.position;
    for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) / 1.25, v = pa.getY(i) / 0.8; pa.setZ(i, -0.55 * (1 - u * u) * (1 - v * v) - 0.18 * (1 - v * v) * Math.max(0, -u)); }
    cg.computeVertexNormals();
    const ct = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#d9eef4'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { c.fillStyle = '#4fa3c7'; c.fillRect(x, 0, 12, h); } c.fillStyle = '#f2c94c'; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(20 + (i * 53) % w, 20 + (i * 37) % h, 9, 5, 0, 0, 7); c.fill(); } });
    const cur = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: ct, roughness: 0.35, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: ct, emissiveIntensity: 0.12 })); cur.rotation.x = -Math.PI / 2; cur.position.y = 1.8; rainRig.add(cur);
    for (const [x, z] of [[-1.25, -0.78], [1.25, -0.78], [-1.25, 0.78], [1.25, 0.78]]) box(0.04, 0.04, 0.04, std('#e8e2d0'), x, 1.8, z, rainRig, false); // clips
    const bot = new THREE.MeshStandardMaterial({ color: '#cfe8f0', roughness: 0.1, transparent: true, opacity: 0.6 });
    for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 10), bot); b.position.set(-0.55 + (k % 3) * 0.16, 0.15, -0.1 + Math.floor(k / 3) * 0.16); rainRig.add(b); box(0.04, 0.03, 0.04, std('#2f6fb3'), b.position.x, 0.31, b.position.z, rainRig, false); }
    const fun = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 12, 1, true), std('#e8b21c', { side: THREE.DoubleSide })); fun.rotation.x = Math.PI; fun.position.set(-0.55, 0.42, -0.1); rainRig.add(fun);
    box(0.012, 0.9, 0.012, new THREE.MeshStandardMaterial({ color: '#cfe8f0', transparent: true, opacity: 0.6 }), -0.55, 0.95, -0.1, rainRig, false); // the trickle
  }
  rainRig.visible = false;
  // small props that fly or lie in the road: the thrown cereal bar, the hot dogs
  throwBar = box(0.16, 0.04, 0.06, std('#f1c40f'), 0, 0, 0, outside); throwBar.visible = false;
  hotDogs = [0, 1, 2].map(() => { const h = new THREE.Group(); outside.add(h); box(0.16, 0.04, 0.045, std('#b5532c', { roughness: 0.5 }), 0, 0.02, 0, h); h.visible = false; return h; });
}
// street clutter: bags and broken chairs (river builders are not defined yet, so these are added after the river set)
// pickups (two, with six men): a factory
function makePickup(col) {
  const g = new THREE.Group(); outside.add(g);
  const m = std(col, { roughness: 0.6 });
  box(2.0, 0.8, 5.2, m, 0, 0.75, 0, g); box(1.9, 0.8, 1.9, m, 0, 1.55, 1.0, g); box(1.7, 0.55, 0.05, M.glass, 0, 1.6, 1.96, g, false);
  box(2.0, 0.5, 0.06, m, 0, 1.4, -2.6, g); box(0.06, 0.5, 2.8, m, 0.97, 1.4, -1.2, g); box(0.06, 0.5, 2.8, m, -0.97, 1.4, -1.2, g);
  for (const [x, z] of [[-0.95, 1.7], [0.95, 1.7], [-0.95, -1.7], [0.95, -1.7]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14), M.dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.42, z); g.add(w); }
  const hl = glow('#fff2c0', 0); box(0.3, 0.15, 0.05, hl, -0.65, 0.95, 2.62, g); box(0.3, 0.15, 0.05, hl, 0.65, 0.95, 2.62, g);
  const beam = new THREE.SpotLight('#fff2c0', 0, 50, 0.45, 0.5, 1.2); beam.position.set(0, 1, 2.7); beam.target.position.set(0, 0, 12); g.add(beam, beam.target);
  g.userData = { hl, beam };
  g.visible = false; return g;
}
const pickups = [makePickup('#2d3a2e'), makePickup('#5a1f1a')];

// ================= CITY RIVER + MILLER'S FORD (x -300) =================
// The river runs along x (water z -20..20). The bridge at x 40 crosses it, and its road leads north
// past an apartment block (Steff's lookout, x 50..62, z 108..120) to the Ford's wall across a city park at z 150.
const river = new THREE.Group(); scene.add(river);
const waterTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2f6280'; g.fillRect(0, 0, w, h); const r = rng(12); g.strokeStyle = 'rgba(190,220,235,0.35)'; g.lineWidth = 2; for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 3, x + 22, y); g.stroke(); } }, [40, 8]);
const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.12, metalness: 0.45, color: '#c4dcf0', emissive: '#0e3550', emissiveIntensity: 0.55 });
let barrelFire, raftGrp, bridgeBeam, garageGrp, gateL, gateR, stairGrp, aptRoom;
const GATE = Q(40, 0, 150), APT = { x0: 50, x1: 62, z0: 108, z1: 120, top: 18.3 };
const AW = Q(54.5, 0, 120); // the broken window (north wall of the top floor)
const STAIR = Q(150, 0, -150);
function building(x, z, w, d, h, k, roof = true, parent = river) { return blockAt(Q(x, 0.3, z), w, d, h, k, roof, parent); } // x, z = centre (local river coords), k = facade index
function rcar(x, z, rot, c, open) { const gr = new THREE.Group(); river.add(gr); const m = std(c, { roughness: 0.7 }); box(1.9, 0.75, 4.2, m, 0, 0.55, 0, gr); box(1.6, 0.6, 2.1, m, 0, 1.2, 0.2, gr); box(1.62, 0.4, 0.05, M.dark, 0, 1.2, 1.26, gr, false); for (const [wx, wz] of [[-0.95, -1.3], [0.95, -1.3], [-0.95, 1.3], [0.95, 1.3]]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 12), M.dark); wh.rotation.z = Math.PI / 2; wh.position.set(wx, 0.33, wz); gr.add(wh); } if (open) { const dd = box(0.06, 0.7, 1.1, m, 1.3, 0.75, -0.1, gr); dd.rotation.y = 0.9; } gr.position.set(...Q(x, 0.3, z)); gr.rotation.y = rot; return gr; }
function chair(x, z, rot, tip = 0) { // a broken wooden chair, one leg snapped
  const gr = new THREE.Group(); river.add(gr); const w = std('#7a5636');
  box(0.45, 0.05, 0.45, w, 0, 0.45, 0, gr); box(0.45, 0.5, 0.05, w, 0, 0.72, -0.2, gr);
  for (const [lx, lz, lh] of [[-0.19, -0.19, 0.45], [0.19, -0.19, 0.45], [-0.19, 0.19, 0.45], [0.19, 0.19, 0.22]]) box(0.05, lh, 0.05, w, lx, 0.45 - lh / 2, lz, gr);
  gr.position.set(...Q(x, 0.3, z)); gr.rotation.set(tip, rot, tip ? 0.25 : 0.12); return gr;
}
function bag(x, z, c = '#2c2f33', s = 1) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.32 * s, 10, 8), std(c, { roughness: 0.6 })); b.scale.set(1.2, 0.7, 1); b.position.set(...Q(x, 0.3 + 0.2 * s, z)); b.castShadow = true; river.add(b); return b; }
function rubble(x, z, n, seed, spread = 3) { const r = rng(seed); for (let i = 0; i < n; i++) { const t = box(0.2 + r() * 0.7, 0.04 + r() * 0.1, 0.2 + r() * 0.5, std(['#6d675d', '#4a3f35', '#8a8577', '#3a3d40'][i % 4]), ...Q(x + (r() - 0.5) * spread * 2, 0.33, z + (r() - 0.5) * spread * 2), river, false); t.rotation.y = r() * 3; } }
function jersey(x, z, rot = 0, len = 3) { // concrete road block
  const gr = new THREE.Group(); river.add(gr); const c = std('#a9a69d', { roughness: 0.95 });
  box(len, 0.25, 0.62, c, 0, 0.125, 0, gr); box(len, 0.65, 0.3, c, 0, 0.55, 0, gr); box(len, 0.05, 0.32, std('#c8c1a8'), 0, 0.9, 0, gr);
  gr.position.set(...Q(x, 0.3, z)); gr.rotation.y = rot; return gr;
}
// plastic jugs: 0 milk, 1 motor oil, 2 juice, 3 bleach, 4 detergent, 5 water-cooler bottle; base on y 0
function jug(kind) {
  const g = new THREE.Group();
  if (kind === 5) { const m = new THREE.MeshStandardMaterial({ color: '#7fb6e6', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.75 }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.42, 16), m); b.position.y = 0.21; g.add(b); const n = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.13, 0.1, 12), m); n.position.y = 0.47; g.add(n); box(0.07, 0.04, 0.07, std('#2f6fb3'), 0, 0.53, 0, g, false); return g; }
  const [col, cap, h, op] = [['#f2f4f2', '#e6c34a', 0.26, 0.85], ['#e2b81f', '#222', 0.24, 1], ['#f0d9a8', '#c4231a', 0.25, 0.8], ['#f4f4f0', '#2f6fb3', 0.3, 1], ['#e8762a', '#f4f4f0', 0.27, 1]][kind];
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, transparent: op < 1, opacity: op });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, h, 0.17), m); b.position.y = h / 2; b.castShadow = true; g.add(b);
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.06, 10), m); n.position.set(0.035, h + 0.03, 0); g.add(n);
  box(0.065, 0.035, 0.065, std(cap), 0.035, h + 0.075, 0, g, false);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 10, Math.PI), m); hd.position.set(-0.04, h - 0.02, 0); g.add(hd);
  return g;
}
function parkTree(x, z, s = 1) { const tr = box(0.35 * s, 3 * s, 0.35 * s, std('#4a3a2c'), ...Q(x, 0.3 + 1.5 * s, z), river); const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4 * s, 1), std('#3f5a33', { flatShading: true })); cr.position.set(...Q(x, 0.3 + 4.2 * s, z)); cr.castShadow = true; river.add(cr); }
{
  const water = new THREE.Mesh(new THREE.PlaneGeometry(800, 40), waterMat); water.rotation.x = -Math.PI / 2; water.position.set(...Q(0, 0.05, 0)); river.add(water);
  const pave = std('#77756f', { roughness: 0.95 }), grass = std('#4f6b3c', { roughness: 1 });
  const g1 = new THREE.Mesh(new THREE.PlaneGeometry(800, 300), M.asphalt); g1.rotation.x = -Math.PI / 2; g1.position.set(...Q(0, 0.3, -170)); g1.receiveShadow = true; river.add(g1);
  const g2 = new THREE.Mesh(new THREE.PlaneGeometry(800, 500), M.asphalt); g2.rotation.x = -Math.PI / 2; g2.position.set(...Q(0, 0.3, 282)); g2.receiveShadow = true; river.add(g2);
  // concrete embankments; the far side has a strip of wet grass between the water and the riverside road
  for (const z of [-20, 20]) { const b = box(800, 0.6, 3, std('#6a6862'), ...Q(0, 0.1, z), river, false); b.rotation.x = z < 0 ? -0.2 : 0.2; }
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(800, 12), grass); strip.rotation.x = -Math.PI / 2; strip.position.set(...Q(0, 0.31, 27)); strip.receiveShadow = true; river.add(strip);
  box(800, 0.03, 9, std('#2a2c2f'), ...Q(0, 0.31, -44), river, false); // near riverside road
  box(800, 0.03, 9, std('#2a2c2f'), ...Q(0, 0.31, 38), river, false); // far riverside road
  box(10, 0.03, 108, std('#2a2c2f'), ...Q(40, 0.32, 98), river, false); // the road north from the bridge to the Ford
  for (let z = 50; z < 146; z += 8) box(0.2, 0.01, 3, M.line, ...Q(40, 0.34, z), river, false);
  for (const x of [34.2, 45.8]) box(1.6, 0.15, 108, pave, ...Q(x, 0.38, 98), river, false); // sidewalks
  // quay railings (left open by the garage, where the raft goes in)
  for (const z of [-21.6, 21.6]) for (let x = -200; x < 200; x += 2.5) { if (z < 0 && x > -18 && x < 12) continue; if (Math.abs(x - 40) < 5) continue; box(0.06, 1.0, 0.06, M.metal, ...Q(x, 0.8, z), river, false); }
  for (const z of [-21.6, 21.6]) for (const [a, b] of z < 0 ? [[-200, -18], [12, 35], [45, 200]] : [[-200, 35], [45, 200]]) box(b - a, 0.06, 0.06, M.metal, ...Q((a + b) / 2, 1.3, z), river, false);
  // dead street lamps
  for (let x = -60; x < 120; x += 18) for (const z of [-24.5, 33]) { if (Math.abs(x - 40) < 12 || x === -6) continue; box(0.14, 6, 0.14, std('#3a3d40', { metalness: 0.4 }), ...Q(x, 3.3, z), river); box(1.2, 0.12, 0.25, std('#3a3d40'), ...Q(x, 6.3, z + (z < 0 ? -0.5 : 0.5)), river); }
  // the bridge along z at x = 40, with ramps down to both riverside roads
  box(7, 0.6, 48, M.concrete, ...Q(40, 4, 0), river);
  for (const [zc, rot] of [[-35, -0.167], [35, 0.167]]) { const rp = box(7, 0.6, 22.4, M.concrete, ...Q(40, 2.15, zc), river); rp.rotation.x = rot; }
  for (const z of [-12, 0, 12]) box(2, 4, 2, M.concrete, ...Q(40, 2, z), river);
  for (const x of [36.6, 43.4]) box(0.15, 1, 48, M.metal, ...Q(x, 4.8, 0), river);
  box(1.8, 0.08, 0.1, std('#c4231a'), ...Q(40, 5.0, -14), river); // checkpoint bar
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 12), std('#4a3a2a', { metalness: 0.5 })); barrel.position.set(...Q(38, 4.75, -16)); river.add(barrel);
  // near-bank garage with jugs
  garageGrp = new THREE.Group(); river.add(garageGrp);
  box(6, 3.2, 5, std('#8b8577'), 0, 1.6, 0, garageGrp); box(3.2, 2.4, 0.05, M.dark, 0, 1.2, 2.51, garageGrp);
  const r = rng(31);
  for (let i = 0; i < 13; i++) { const j = jug(i % 5); j.position.set(-1.7 + r() * 2.4, 0, 3.0 + r() * 1.0); j.rotation.set(i % 4 === 3 ? Math.PI / 2 : 0, r() * 6, 0); if (i % 4 === 3) j.position.y = 0.13; garageGrp.add(j); }
  { const big = jug(5); big.position.set(0.9, 0, 3.4); garageGrp.add(big); }
  box(1.2, 0.8, 0.6, std('#6b4d34'), 2.0, 0.4, 2.9, garageGrp); box(0.9, 0.05, 2.0, std('#8a6a44'), -2.6, 1.0, 2.7, garageGrp).rotation.z = 1.2; // a workbench, the old door leaning
  garageGrp.position.set(...Q(-12, 0.3, -32));
  // the raft: an old door on jugs
  raftGrp = new THREE.Group(); river.add(raftGrp);
  box(0.9, 0.06, 2.0, std('#8a6a44'), 0, 0.32, 0, raftGrp);
  for (let i = 0; i < 8; i++) { const j = jug(i % 4); j.rotation.z = i % 2 ? -Math.PI / 2 : Math.PI / 2; j.position.set(i % 2 ? 0.12 : -0.12, 0.17, -0.8 + Math.floor(i / 2) * 0.53); raftGrp.add(j); }
  const foam = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.45, 32), new THREE.MeshBasicMaterial({ color: '#e8f2f6', transparent: true, opacity: 0.14, depthWrite: false })); foam.rotation.x = -Math.PI / 2; foam.scale.set(0.6, 1.0, 1); foam.position.y = 0.11; foam.visible = false; raftGrp.add(foam); raftGrp.userData.foam = foam;
  box(0.04, 0.04, 2.1, std('#2f6b35'), 0.45, 0.3, 0, raftGrp); box(0.04, 0.04, 2.1, std('#2f6b35'), -0.45, 0.3, 0, raftGrp); // garden hose
  // near-bank city block
  const rb = rng(57);
  for (let x = -200; x < 200;) { const w = 12 + rb() * 14; if (x + w > 32 && x < 48) { x = 48; continue; } building(x + w / 2, -60 - rb() * 3, w - 1, 14, 10 + rb() * 32, Math.floor(rb() * 5)); x += w + (rb() > 0.7 ? 6 : 0.5); }
  // far bank: riverside buildings, then the street north to the Ford lined both sides
  for (let x = -200; x < 200;) { const w = 12 + rb() * 14; if (x + w > 28 && x < 52) { x = 52; continue; } building(x + w / 2, 52 + rb() * 3, w - 1, 12, 12 + rb() * 26, Math.floor(rb() * 5)); x += w + 0.5; }
  for (const [x, z0, z1, h, k] of [[23, 52, 70, 16, 0], [23, 74, 96, 22, 2], [23, 100, 122, 14, 4], [57, 52, 66, 18, 3], [57, 70, 84, 12, 1], [57, 88, 104, 24, 0]]) building(x, (z0 + z1) / 2, 12, z1 - z0, h, k);
  for (const [x, z, h, k] of [[5, 85, 30, 3], [5, 115, 20, 1], [76, 80, 34, 2], [76, 112, 26, 4], [-8, 60, 40, 0], [92, 60, 38, 1]]) building(x, z, 14, 18, h, k);
  // abandoned cars in the middle of the streets, debris, bags, broken chairs
  [[-30, -43, 1.5], [-12, -45, 1.8], [8, -42.5, 1.3], [24, -45, 1.65], [62, -43.5, 1.2], [-40, 38, 1.4], [-6, 37, 1.9], [18, 39, 1.55], [60, 38.5, 1.25], [39, 70, 0.3], [41.5, 92, -0.25], [38.5, 112, 0.5], [42, 126, -0.15]].forEach(([x, z, rot], i) => rcar(x, z, rot, CAR_COLS[i % CAR_COLS.length], i % 3 === 0));
  chair(-7.5, -27.8, 0.7, 1.4); chair(36, 101, 2.2, 0); chair(44.5, 132.5, -0.6, 1.5); chair(14, 36, 1.1, 1.45);
  bag(-6.2, -28.6, '#3b4a6b'); bag(1.5, -27.4, '#2c2f33', 0.8); bag(38, 82, '#6b3b3b'); bag(43.5, 118, '#2f3f2c', 0.9); bag(37, 136, '#3b4a6b', 0.8); bag(-14, 37.5, '#4a4036');
  rubble(-2, -29, 10, 61, 3); rubble(40, 75, 14, 62, 4); rubble(40, 108, 12, 63, 4); rubble(40, 130, 10, 64, 3); rubble(30, 40, 10, 65, 6);
  for (const [x, z] of [[-30, 26], [-14, 28], [8, 29], [-2, 26], [58, 28], [70, 26]]) parkTree(x, z, 0.8);
  // moored boats along the far quay, ladders down the embankments, junk drifting in the water
  const boat = (x, z, rot, col) => { const g = new THREE.Group(); river.add(g); g.position.set(...Q(x, 0.05, z)); g.rotation.y = rot;
    const sh = new THREE.Shape([[-0.9, -2.6], [0.9, -2.6], [0.9, 1.6], [0, 2.8], [-0.9, 1.6]].map(([u, v]) => new THREE.Vector2(u, v)));
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: false }), std(col, { roughness: 0.6 })); hull.rotation.x = Math.PI / 2; hull.position.y = 0.55; hull.castShadow = true; g.add(hull);
    box(1.6, 0.06, 4.6, std('#d8d2c0'), 0, 0.56, -0.2, g, false); box(1.2, 0.8, 1.2, std('#e8e4d8'), 0, 0.95, -0.6, g); box(1.1, 0.3, 0.05, M.dark, 0, 1.15, 0.0, g, false); return g; };
  boat(-40, 17.5, Math.PI / 2, '#e8e4d8'); boat(-24, 17.8, Math.PI / 2 + 0.05, '#2f4f6f'); boat(62, 17.6, Math.PI / 2, '#7a2e2e'); boat(80, 16.8, Math.PI / 2 + 0.3, '#e8e4d8');
  for (const [x, z] of [[-34, 18.6], [-18, -18.6], [20, 18.6], [56, -18.6], [70, 18.6]]) for (let y = 0.1; y < 0.7; y += 0.18) box(0.5, 0.04, 0.04, M.metal, ...Q(x, y, z), river, false);
  const jr = rng(77); for (let i = 0; i < 14; i++) { const b = box(0.3 + jr() * 1.4, 0.06, 0.2 + jr() * 0.4, std(['#5a4632', '#2c2f33', '#7a6a55', '#3b4a6b'][i % 4]), ...Q(-60 + jr() * 140, 0.08, -14 + jr() * 28), river, false); b.rotation.y = jr() * 3; }
  { const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.12, 8, 16), M.dark); tyre.rotation.x = Math.PI / 2; tyre.position.set(...Q(14, 0.08, 6)); river.add(tyre); }

  // ---------- MILLER'S FORD: one wall of concrete blocks across a city park, a steel gate, road blocks ----------
  const park = new THREE.Mesh(new THREE.PlaneGeometry(220, 110), grass); park.rotation.x = -Math.PI / 2; park.position.set(...Q(40, 0.33, 206)); park.receiveShadow = true; river.add(park);
  const wallC = [std('#a19e95', { roughness: 0.95 }), std('#9a978e', { roughness: 0.95 }), std('#a8a59b', { roughness: 0.95 })];
  for (let x = -30; x < 110; x += 1.54) {
    if (x > 36.2 && x < 43.8) continue;
    box(1.5, 3.6, 0.35, wallC[Math.abs(Math.floor(x * 7)) % 3], ...Q(x, 2.1, 150), river);
    box(1.5, 0.35, 1.2, wallC[0], ...Q(x, 0.47, 150.2), river);
  }
  // razor wire along the top
  const coil = new THREE.InstancedMesh(new THREE.TorusGeometry(0.28, 0.018, 4, 14), std('#9aa0a4', { metalness: 0.7, roughness: 0.4 }), 300);
  { const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)); let n = 0;
    for (let x = -30; x < 110 && n < 300; x += 0.5) { if (x > 35.6 && x < 44.4) continue; m4.compose(new THREE.Vector3(...Q(x, 4.2, 150)), qt, new THREE.Vector3(1, 1, 1)); coil.setMatrixAt(n++, m4); }
    coil.count = n; river.add(coil); }
  // the gate: two steel leaves between dark posts
  for (const x of [36.1, 43.9]) box(0.6, 4.4, 0.6, std('#3b3e40', { metalness: 0.5 }), ...Q(x, 2.5, 150), river);
  box(8.4, 0.5, 0.5, std('#3b3e40', { metalness: 0.5 }), ...Q(40, 4.6, 150), river);
  const steel = std('#5f6569', { metalness: 0.6, roughness: 0.45 });
  const leaf = side => { const g = new THREE.Group(); river.add(g); box(3.6, 3.4, 0.12, steel, side * 1.8, 2.0, 0, g); for (let y = 0.7; y < 3.6; y += 0.55) box(3.6, 0.1, 0.2, std('#4a4f53', { metalness: 0.6 }), side * 1.8, y, 0, g); box(0.12, 3.4, 0.22, std('#4a4f53'), side * 3.55, 2.0, 0, g); return g; };
  gateL = leaf(1); gateL.position.set(...Q(36.4, 0.3, 150)); gateR = leaf(-1); gateR.position.set(...Q(43.6, 0.3, 150));
  // painted sign on the wall
  const signTex = canvasTex(640, 200, (c, w, h) => { c.fillStyle = '#e8e2cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1d1f'; c.font = '900 92px Montserrat'; c.textAlign = 'center'; c.fillText("MILLER'S FORD", w / 2, 108); c.font = '800 40px Montserrat'; c.fillStyle = '#b02a20'; c.fillText('CHECKPOINT. WAIT IN LINE.', w / 2, 170); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2), std('#fff', { map: signTex })); sign.rotation.y = Math.PI; sign.position.set(...Q(49.5, 2.4, 149.79)); river.add(sign); river.userData.fordSign = sign;
  // road blocks: a chicane of jersey barriers and concrete cubes on the approach
  jersey(37.4, 139, 0, 6); jersey(42.6, 143.5, 0, 6); jersey(31, 146.5, 0, 6); jersey(49, 146.5, 0, 6);
  for (const [x, z] of [[33.6, 134], [46.4, 134], [30, 140], [50, 140]]) box(1.4, 1.4, 1.4, wallC[1], ...Q(x, 1.0, z), river);
  for (const [x, z] of [[20, 128], [60, 128]]) jersey(x, z, 0, 9);
  // behind the wall: the park continues; a tree line hides the ground, army tent roofs show above it
  for (let x = -26; x < 108; x += 4.2) parkTree(x + Math.sin(x) * 1.2, 155 + Math.cos(x * 1.7) * 1.2, 1.05);
  for (let x = -20; x < 100; x += 7) parkTree(x + 2, 196 + Math.sin(x) * 3, 1.2);
  const tentM = [std('#56603f', { roughness: 0.9 }), std('#4d5638', { roughness: 0.9 })];
  for (const [x, z, rot] of [[22, 168, 0], [32, 172, 0.1], [44, 167, 0], [54, 173, -0.1], [64, 168, 0], [28, 182, 0], [48, 183, 0.05], [38, 179, 0]]) {
    const tsh = new THREE.Shape([[-2.3, 0], [2.3, 0], [2.3, 1.3], [0, 3.0], [-2.3, 1.3]].map(([u, v]) => new THREE.Vector2(u, v)));
    const tg = new THREE.ExtrudeGeometry(tsh, { depth: 7, bevelEnabled: false }); tg.translate(0, -1.3, -3.5);
    const t = new THREE.Mesh(tg, tentM[Math.round(x) % 2]); t.rotation.y = rot;
    t.position.set(...Q(x, 1.6, z)); t.castShadow = t.receiveShadow = true; river.add(t);
  }
  box(0.08, 7, 0.08, M.metal, ...Q(46, 3.8, 160), river); // flag pole
  // sandbag walls by the gate, floodlights (off), shopping carts with people's things in the line
  const sandM = [std('#b7a27a', { roughness: 1 }), std('#a8946d', { roughness: 1 })];
  for (const [x0, z0] of [[31.5, 148.6], [44.8, 148.6]]) for (let row = 0; row < 3; row++) for (let k = 0; k < 6 - row; k++) { const sb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), sandM[(k + row) % 2]); sb.scale.set(1.3, 0.5, 0.8); sb.position.set(...Q(x0 + k * 0.62 + row * 0.31, 0.45 + row * 0.3, z0)); sb.castShadow = true; river.add(sb); }
  for (const x of [30, 50]) { box(0.2, 6, 0.2, std('#3b3e40', { metalness: 0.5 }), ...Q(x, 3.3, 151), river); const fl = box(1.2, 0.5, 0.4, std('#2a2c2e', { metalness: 0.5 }), ...Q(x, 6.3, 150.6), river); fl.rotation.x = 0.5; box(1.0, 0.36, 0.02, std('#d8dccf'), ...Q(x, 6.2, 150.38), river, false).rotation.x = 0.5; }
  const cart = (x, z, rot) => { const g = new THREE.Group(); river.add(g); g.position.set(...Q(x, 0.3, z)); g.rotation.y = rot; const cm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.85), cageMat); cm.position.y = 0.7; g.add(cm); box(0.5, 0.04, 0.8, M.metal, 0, 0.48, 0, g, false); for (const [a, b] of [[-0.22, -0.35], [0.22, -0.35], [-0.22, 0.35], [0.22, 0.35]]) box(0.03, 0.45, 0.03, M.metal, a, 0.24, b, g, false); box(0.55, 0.03, 0.03, M.metal, 0, 1.0, -0.48, g, false); const bb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), std(['#3b4a6b', '#6b3b3b', '#4f6b3a'][Math.round(x) % 3])); bb.position.y = 0.85; bb.scale.set(0.9, 0.7, 1.2); g.add(bb); return g; };
  cart(43.3, 131.0, 0.2); cart(40.6, 136.4, -0.3); cart(43.0, 125.0, 0.1);
  const flag = box(1.4, 0.8, 0.02, std('#3d5a8a'), ...Q(46.7, 6.9, 160), river); flag.rotation.y = 0.3; river.userData.fordFlag = flag;

  // ---------- the apartment block (Steff's lookout): solid lower floors + an open top floor ----------
  building((APT.x0 + APT.x1) / 2, (APT.z0 + APT.z1) / 2, APT.x1 - APT.x0, APT.z1 - APT.z0, APT.top - 0.3, 2, false);
  aptRoom = new THREE.Group(); river.add(aptRoom);
  const paper = std('#8f8468', { roughness: 0.95 }), outer = std('#b5ad9c', { roughness: 0.9 }), T = APT.top, Hh = 3, wt = 0.25;
  const W = (w, h, d, x, y, z, m = paper) => box(w, h, d, m, ...Q(x, y, z), aptRoom);
  W(APT.x1 - APT.x0, 0.12, APT.z1 - APT.z0, 56, T + 0.06, 114, std('#6b5440', { roughness: 0.9 })); // floorboards
  W(APT.x1 - APT.x0 + 0.3, 0.35, APT.z1 - APT.z0 + 0.3, 56, T + Hh + 0.17, 114, M.concrete); // roof
  W(wt, Hh, APT.z1 - APT.z0, APT.x0, T + Hh / 2, 114); W(wt, Hh, APT.z1 - APT.z0, APT.x1, T + Hh / 2, 114); W(APT.x1 - APT.x0, Hh, wt, 56, T + Hh / 2, APT.z0);
  // north wall with the window hole (x 53.4..55.6, y T+0.9..T+2.4)
  const z1 = APT.z1;
  W(53.4 - APT.x0, Hh, wt, (APT.x0 + 53.4) / 2, T + Hh / 2, z1); W(APT.x1 - 55.6, Hh, wt, (55.6 + APT.x1) / 2, T + Hh / 2, z1);
  W(2.2, 0.9, wt, 54.5, T + 0.45, z1); W(2.2, Hh - 2.4, wt, 54.5, T + 2.4 + (Hh - 2.4) / 2, z1);
  const frm = std('#d6d0c0'); W(2.3, 0.1, 0.35, 54.5, T + 0.9, z1, frm); W(2.3, 0.1, 0.35, 54.5, T + 2.4, z1, frm); W(0.1, 1.5, 0.35, 53.4, T + 1.65, z1, frm); W(0.1, 1.5, 0.35, 55.6, T + 1.65, z1, frm); W(0.06, 1.5, 0.2, 54.5, T + 1.65, z1, frm);
  // jagged glass left in the frame
  const glassM = new THREE.MeshStandardMaterial({ color: '#cfe0e6', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  for (const tri of [[[53.45, 0.95], [54.3, 0.95], [53.45, 1.6]], [[55.55, 0.95], [54.9, 0.95], [55.55, 1.35]], [[53.45, 2.35], [54.1, 2.35], [53.45, 1.9]], [[55.55, 2.35], [54.6, 2.35], [55.55, 2.0]], [[54.55, 2.35], [54.95, 2.35], [54.6, 1.95]]]) {
    const sh = new THREE.Shape(); sh.moveTo(tri[0][0], tri[0][1]); sh.lineTo(tri[1][0], tri[1][1]); sh.lineTo(tri[2][0], tri[2][1]); sh.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), glassM); m.position.set(RX, T, z1 + 0.02); aptRoom.add(m);
  }
  for (let i = 0; i < 9; i++) { const sh = box(0.12, 0.01, 0.08, glassM, ...Q(53.8 + (i * 0.37) % 1.6, T + 0.13, 119.1 - (i * 0.23) % 0.8), aptRoom, false); sh.rotation.y = i; }
  // outer skin of the top floor (so it matches the facade from outside)
  W(APT.x1 - APT.x0 + 0.02, 0.2, 0.02, 56, T + 0.05, z1 + 0.14, outer);
  // things left behind: a mattress, a tipped table, a chair
  W(1.9, 0.22, 1.4, 58.6, T + 0.23, 111.4, std('#8d9ea6')); const tb = W(1.2, 0.06, 0.8, 59.5, T + 0.45, 117.6, std('#6b4d34')); tb.rotation.x = 1.3;
  const lamp = new THREE.PointLight('#ffe4c4', 6, 9, 1.6); lamp.position.set(...Q(54.5, T + 2.2, 117.5)); aptRoom.add(lamp);
  // a torn curtain on one side of the window, an old sofa, a rug, picture frames
  const cm = std('#7a3b2e', { roughness: 0.95, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) W(0.14, 2.3, 0.03, 52.95 + i * 0.12, T + 1.45, z1 - 0.2 - (i % 2) * 0.04, cm);
  W(1.0, 0.03, 0.03, 53.2, T + 2.62, z1 - 0.2, M.metal);
  W(2.2, 0.45, 0.9, 60.0, T + 0.35, 114.0, std('#4f6b5a')); W(2.2, 0.55, 0.22, 60.0, T + 0.75, 113.6, std('#4f6b5a')); W(0.22, 0.6, 0.9, 58.95, T + 0.5, 114.0, std('#435c4d')); W(0.22, 0.6, 0.9, 61.05, T + 0.5, 114.0, std('#435c4d'));
  W(2.6, 0.01, 1.8, 56.5, T + 0.13, 115.5, std('#8a5a3a'));
  for (const [x, y] of [[51.6, T + 1.8], [51.6, T + 1.3]]) W(0.04, 0.4, 0.5, x - 1.45, y, 112 + (y - T) * 2, std('#2a2420'));

  // ---------- the stairwell (an enclosed set, hidden far behind the near-bank blocks) ----------
  stairGrp = new THREE.Group(); river.add(stairGrp); stairGrp.position.set(...STAIR);
  const sw = std('#b9b29d', { roughness: 0.95, side: THREE.BackSide });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.4, 7.2, 7), sw); shaft.position.set(0, 3.6, 0); shaft.receiveShadow = true; stairGrp.add(shaft);
  const conc = std('#8f8c84', { roughness: 0.95 });
  box(4.4, 0.2, 2, conc, 0, 0.1, -2.5, stairGrp); // bottom landing
  for (let i = 0; i < 10; i++) box(2, 0.18, 0.3, conc, -1.1, 0.27 + i * 0.18, -1.35 + i * 0.3, stairGrp); // flight 1 up along +z
  box(4.4, 0.2, 1.6, conc, 0, 1.9, 2.7, stairGrp); // half landing
  for (let i = 0; i < 10; i++) box(2, 0.18, 0.3, conc, 1.1, 2.07 + i * 0.18, 1.65 - i * 0.3, stairGrp); // flight 2 back along -z
  box(4.4, 0.2, 1.6, conc, 0, 3.7, -2.7, stairGrp); // floor landing
  box(0.06, 0.06, 3.3, M.metal, 0, 1.6, 0.2, stairGrp).rotation.x = -0.54; // handrail
  const swin = box(1.4, 1.0, 0.05, glow('#ffd9a8', 1.4), 0, 3.2, 3.48, stairGrp, false);
  const sl = new THREE.PointLight('#ffd2a0', 18, 12, 1.4); sl.position.set(0, 3.2, 2.6); stairGrp.add(sl);
  const sl2 = new THREE.PointLight('#a8b8d8', 4, 10, 1.4); sl2.position.set(0, 1.2, -2.5); stairGrp.add(sl2);
  const tagTex = canvasTex(256, 128, (c, w, h) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h); c.font = '900 64px Montserrat'; c.fillStyle = '#b02a20'; c.fillText('6 →', 30, 90); });
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshStandardMaterial({ map: tagTex, transparent: true })); tag.rotation.y = Math.PI / 2; tag.position.set(-2.18, 2.6, -2.6); stairGrp.add(tag);
  stairGrp.userData = { tag, sw };
}
const handBag = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.2), std('#6b4a2c')); handBag.castShadow = true; handBag.visible = false; river.add(handBag);
barrelFire = new THREE.PointLight('#ff9a3c', 0, 25, 1.5); barrelFire.position.set(...Q(38, 5.6, -16)); river.add(barrelFire);
const barrelFlame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 8), glow('#ffb24a', 3)); barrelFlame.position.set(...Q(38, 5.6, -16)); river.add(barrelFlame);
bridgeBeam = new THREE.SpotLight('#fff3d0', 0, 70, 0.12, 0.4, 1.0); bridgeBeam.position.set(...Q(39, 5.6, -6)); river.add(bridgeBeam, bridgeBeam.target);
const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 30, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
beamCone.geometry.translate(0, -15, 0); river.add(beamCone);

// ================= INSERT TABLE (close-ups drawn in 2D) at z +140 =================
const IZ = 140;
const insertGrp = new THREE.Group(); scene.add(insertGrp);
const INS = (() => { const c = document.createElement('canvas'); c.width = 1440; c.height = 880; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t }; })();
const insPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshBasicMaterial({ map: INS.t, color: '#c8c8c8', toneMapped: false }));
insPlane.rotation.x = -Math.PI / 2; insPlane.position.set(0, 1, IZ); insertGrp.add(insPlane);

// ================= FIRE (shared) + RAIN =================
const fire = new THREE.Group(); scene.add(fire);
const fireLight = new THREE.PointLight('#ff8a30', 0, 9, 1.4); fire.add(fireLight); fireLight.position.y = 1.3;
const flames = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.16 - i * 0.03, 0.5 - i * 0.1, 8), glow(['#ff7a1a', '#ffb43a', '#fff0a0'][i], 3)); m.position.y = 1.05; fire.add(m); return m; });
const rainGeo = new THREE.BufferGeometry(); const RN = 1500; const rainPos = new Float32Array(RN * 6); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#c8d4e6', transparent: true, opacity: 0.45 })); rain.frustumCulled = false; scene.add(rain);
function updateRain(t, c) { for (let i = 0; i < RN; i++) { const x = c[0] + (hash(i) - 0.5) * 30, z = c[2] + (hash(i + 7) - 0.5) * 30, y = 12 - ((t * 9 + hash(i + 3) * 12) % 12); rainPos.set([x, y, z, x + 0.03, y - 0.45, z], i * 6); } rainGeo.attributes.position.needsUpdate = true; }
// street clutter for the outside city set too: bags and broken chairs (reuse the river builders, then move them over)
for (const [fn, x, z, rot] of [[chair, -24, 31.8, 0.6], [chair, 14, 22.0, 2.1], [chair, -44.5, 31.9, 1.2], [bag, -18, 31.0], [bag, -20, 23.0], [bag, -44, 23.8], [bag, 28, 31.6], [chair, 40, 24.5, 0.4], [bag, -72, 24.0]]) {
  const o = fn === chair ? chair(0, 0, rot, x > 0 ? 1.4 : 0) : bag(0, 0, ['#3b4a6b', '#6b3b3b', '#2c2f33'][Math.abs(x) % 3]);
  river.remove(o); outside.add(o); const y = o.position.y; o.position.set(...P(x, y - 0.3 + (z > 30 ? 0.15 : 0), z));
}

// ---------- 2D sprites on camera-facing planes ----------
class Sprite {
  constructor(wm, hm, res, draw) {
    this.wm = wm; this.hm = hm; this.draw = draw;
    const c = document.createElement('canvas'); c.width = res; c.height = Math.round(res * hm / wm);
    this.c = c; this.g = c.getContext('2d');
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(wm, hm); geo.translate(0, hm / 2, 0);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, emissive: '#fff', emissiveMap: this.tex, emissiveIntensity: 0.06 }));
    this.mesh.castShadow = false;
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
const biscuit = new Sprite(2.0, 1.6, 900, drawDog);
const pack = [0, 1, 2, 3].map(() => new Sprite(2.0, 1.6, 400, drawDog));
const SPRITES = [biscuit, ...pack];

// ---------- figures ----------
const steffG = new Figure(STYLE.steffGown), steffF = new Figure(STYLE.steffFlannel), steffC = new Figure(STYLE.steffCap);
const wire = new Figure(STYLE.wire);
const raiders = [...Array(6)].map(() => new Figure(STYLE.raider));
const SETTLER = [{ body: '#e8dfcc', line: '#141418', mark: 'hair', shirt: '#6b7d5a', pants: '#4a4036' }, { body: '#ddd5c4', line: '#141418', mark: 'none', shirt: '#7a5a3a', pants: '#2f3a4a' }, { body: '#efe7d4', line: '#141418', mark: 'hair', shirt: '#a85a3a', pants: '#3a3a3a' }];
const settlers = [...Array(9)].map((_, i) => new Figure(SETTLER[i % 3]));
const militia = [...Array(4)].map(() => new Figure(STYLE.militia));
const FIGS = [steffG, steffF, steffC, wire, ...raiders, ...settlers, ...militia];
FIGS.forEach(f => { scene.add(f.mesh); f.mesh.rotation.order = 'YXZ'; const set = f.set.bind(f); f.set = (p, at, cam, hi) => { f._head = solve(p).head; return set(p, at, cam, hi); }; });
// which Steff: gown until he dresses on Day 6, flannel until the cap on Day 8
const DRESS_AT = () => byShot('lost_property'), CAP_AT = () => byShot('cap_on');
function steffFor(t) { if (V3) { const b = byShot('boots_stairs'); return b && t >= b.start - 0.15 ? steffC : steffG; } const d = DRESS_AT(), c = CAP_AT(); if (c && t >= c.start - 0.15) return steffC; if (d && t >= d.start + 1.2) return steffF; return steffG; }
const RED_LINE = { 'COLD OPEN': 0.38, 'DAY 1': 0.38, 'DAY 2': 0.48, 'DAY 3': 0.62, 'DAY 4': 0.64, 'DAY 5': 0.64 };
let ME; // the Steff figure for this frame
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
// lying flat; yaw turns the body about the vertical (0 = head toward -x, PI/2 = head toward +z)
function lying(fig, pose, feet, hires, yaw = 0) { fig.set(pose, feet, camera, hires); fig.mesh.rotation.set(-Math.PI / 2, yaw, Math.PI / 2); }
// limping walk with the pole/stick on the near side
function limp(fig, from, dirXZ, d, o = {}) {
  const at = [from[0] + dirXZ[0] * d, from[1] || 0, from[2] + dirXZ[1] * d], dir = sgn(screenSide(at, dirXZ));
  const p = walk(d * 0.8, dir, { lean: 0.16 });
  p.hip[1] -= 0.04 * Math.abs(Math.sin(d * 4.3));
  fig.set({ ...p, handR: [0.38 * dir, 1.05], armBendR: -dir, stick: o.stick ?? 'pole', redLine: o.redLine, eyes: o.eyes, look: o.look }, at, camera, o.hires);
  return at;
}
const floorSit = (o = {}) => ({ hip: [0, 0.2], lean: o.lean || 0, headTilt: o.headTilt || 0, facing: o.facing ?? 0,
  kneeL: [-0.24, 0.5], kneeR: [0.24, 0.5], footL: [-0.4, 0.02], footR: [0.4, 0.02],
  handL: o.handL || [-0.26, 0.5], handR: o.handR || [0.26, 0.5], armBendL: 1, armBendR: -1, eyes: o.eyes || 'open', look: o.look, redLine: o.redLine });
const legOut = (o = {}) => ({ ...floorSit(o), kneeL: [-0.3, 0.12], footL: [-0.75, 0.03] }); // sitting, bad leg straight out
function crouch(o = {}) { const f = o.facing ?? 1; return { hip: [0, 0.48], lean: 0.35 * f, headTilt: o.headTilt || 0, facing: f, kneeL: [0.3 * f, 0.42], kneeR: [0.2 * f, 0.38], footL: [0.05 * f, 0.02], footR: [-0.15 * f, 0.02], handL: o.handL || [0.45 * f, 0.35], handR: o.handR || [0.5 * f, 0.45], armBendL: -f, armBendR: -f, eyes: o.eyes || 'open', look: o.look }; }

// ---------- camera ----------
function setCam(pos, look, fov, t, shake = 0) {
  const sx = noise(t, 1.3, 1) * shake, sy = noise(t, 1.1, 2) * shake, sz = noise(t, 0.9, 3) * shake * 0.5;
  camera.position.set(pos[0] + sx, pos[1] + sy, pos[2] + sz);
  camera.up.set(0, 1, 0);
  camera.lookAt(look[0] + sx * 0.5, look[1] + sy * 0.5, look[2]);
  camera.rotateZ(noise(t, 0.7, 4) * shake * 0.3);
  camera.fov = fov; camera.updateProjectionMatrix();
}
function move(s, a, b, look, fov = [45, 45], shake = 0.006, ease = esin) {
  const k = ease(s.u);
  const lk = Array.isArray(look[0]) ? lv(look[0], look[1], k) : look;
  setCam(lv(a, b, k), lk, lerp(fov[0], fov[1], k), s.t, shake);
}
const talk = (s, rate = 9) => (s.line.who && s.t > s.line.start && s.t < s.line.end ? 0.5 + 0.5 * Math.sin(s.t * rate) : 0);

// ---------- world state per frame ----------
let ST;
function resetState() {
  ST = { mood: 'day', set: 'ward', radio: 0, lamp: 1, corrLamp: 1, doorsOpen: 0, debris: true, paws: false, blood: false, jar: false, cans: false, cansShake: 0, padlock: true, cereal: false, mess: false,
    pole: true, door: 0, trucks: [], torch: null, fire: null, rain: false, raft: null, barrel: false, beam: null, fordLit: 0, gate: 0, handBag: null, sunDir: null, smoke: true, boots: null, cap: true, ext: true, lost: true, ambDoor: true };
}
const SET_CENTER = { ward: [-1, 1.2, -1], corridor: [0, 1.2, CZ], outside: P(-10, 0, 20), drain: [0, 1, DZ], river: Q(0, 0, 0), insert: [0, 1, IZ], black: [0, 0, IZ] };
function applyState(t) {
  const m = setMood(ST.mood);
  const night = ST.mood === 'night';
  const span = ST.span || (ST.set === 'outside' || ST.set === 'river' ? 80 : 10);
  const dir = ST.sunDir ? ST.sunDir : ST.set === 'ward' ? [0.35, 0.5, -1] : night ? [-0.4, 1, 0.5] : ST.mood === 'dusk' || ST.mood === 'dawn' ? [-0.9, 0.35, 0.3] : [0.5, 0.8, 0.45];
  aimSun(ST.sunAt || SET_CENTER[ST.set], dir, span);
  ward.visible = ST.set === 'ward'; corr.visible = ST.set === 'corridor'; outside.visible = ST.set === 'outside'; drain.visible = ST.set === 'drain';
  river.visible = ST.set === 'river'; insertGrp.visible = ST.set === 'insert';
  wardLamp.intensity = ST.lamp * (night ? 1.3 : 5); wardLamp.color.set(night ? '#7f96d8' : '#e9f3ff');
  radioDial.emissiveIntensity = ST.radio ? 1.8 + 0.5 * noise(t, 6, 3) : 0; radioLight.intensity = ST.radio ? 1.4 : 0;
  corrLamps.forEach((p, i) => { p.intensity = ST.corrLamp * (night ? 0.4 : 3.5) * (i === 1 && noise(t, 7, 9) > 0.7 ? 0.4 : 1); }); // emergency lighting only
  doors.forEach((d, i) => { if (i === ROOM14) { d.pivot.rotation.y = 0; return; } const open = ST.doorsOpen === 'all' ? 1 : ST.doorsOpen === 'some' ? (i % 3 === 0 ? 1 : 0) : 0; d.pivot.rotation.y = d.side * -1.2 * open; });
  r14.pivot.position.z = CZ - CW / 2 - 0.07 + 0.09 + (ST.r14shake ? 0.015 * Math.sin(t * 60) * ST.r14shake : 0);
  debris.visible = ST.debris; paws.visible = ST.paws; blood.visible = ST.blood; jar.visible = !!ST.jar; canLine.visible = ST.cans; cereal.visible = ST.cereal; padlock.visible = ST.padlock; extinguisher.visible = ST.ext; lostBox.visible = ST.lost;
  cans.forEach((c, i) => { c.rotation.z = ST.cansShake * 0.5 * Math.sin(t * 30 + i * 1.7); });
  mess.visible = ST.mess; dripPole.visible = ST.pole;
  if (ST.polePos) dripPole.position.set(...ST.polePos); else dripPole.position.set(-1.4, 0, -3.0);
  dripPole.rotation.z = ST.poleTilt || 0;
  doorPivot.rotation.y = ST.door * (ST.doorKick ? (Math.sin(t * 9) > 0.6 ? 0.04 : 0) : 1);
  if (ST.doorKick) doorPivot.position.x = WARD.doorX + (Math.sin(t * 9) > 0.6 ? 0.03 : 0); else doorPivot.position.x = WARD.doorX;
  if (ST.torch) { torch.intensity = 9; torch.position.set(...ST.torch[0]); torch.target.position.set(...ST.torch[1]); torch.target.updateMatrixWorld(); } else torch.intensity = 0;
  pickups.forEach((p, i) => { const tr = ST.trucks[i]; p.visible = !!tr; if (tr) { p.position.set(...tr[0]); p.rotation.y = tr[1]; const on = tr[2] ? 3 : 0; p.userData.hl.emissiveIntensity = on; p.userData.beam.intensity = tr[2] ? 60 : 0; } });
  if (ST.fire) { fire.visible = true; fire.position.set(...ST.fire); const fl = 0.8 + 0.25 * noise(t, 9, 5) + 0.1 * noise(t, 23, 6); fireLight.intensity = 22 * fl; flames.forEach((f, i) => { f.scale.set(1, fl + i * 0.1 * noise(t, 13, i), 1); f.position.x = 0.03 * noise(t, 5, i + 9); }); } else { fire.visible = false; fireLight.intensity = 0; }
  rain.visible = ST.rain; if (ST.rain) updateRain(t, camera.position.toArray());
  raftGrp.visible = !!ST.raft; if (ST.raft) { raftGrp.position.set(...ST.raft[0]); raftGrp.rotation.set(0.02 * Math.sin(t * 1.3), ST.raft[1], 0.03 * Math.sin(t * 1.7)); }
  waterTex.offset.x = t * 0.012; drain.userData.water.offset.x = t * 0.05;
  barrelFire.intensity = ST.barrel ? 30 * (0.85 + 0.2 * noise(t, 8, 2)) : 0; barrelFlame.visible = ST.barrel; barrelFlame.scale.y = 0.8 + 0.3 * noise(t, 11, 3);
  if (ST.beam) { bridgeBeam.intensity = 400; bridgeBeam.target.position.set(...ST.beam); bridgeBeam.target.updateMatrixWorld(); beamCone.visible = true; beamCone.position.copy(bridgeBeam.position); beamCone.lookAt(new THREE.Vector3(...ST.beam)); beamCone.rotateX(-Math.PI / 2); }
  else { bridgeBeam.intensity = 0; beamCone.visible = false; }
  handBag.visible = !!ST.handBag; if (ST.handBag) handBag.position.set(...ST.handBag);
  const ga = 1.35 * clamp(ST.gate || 0); gateL.rotation.y = -ga; gateR.rotation.y = ga;
  boots.visible = !!ST.boots; if (ST.boots) boots.position.set(ST.boots, 0, DZ);
  grateLight.intensity = ST.mood === 'night' ? 4 : 30;
  shopGrp.userData.cap.visible = ST.cap;
  foil.visible = !!ST.foil; rainRig.visible = !!ST.rig;
  throwBar.visible = !!ST.bar; if (ST.bar) { throwBar.position.set(...ST.bar); throwBar.rotation.set(ST.bar[1] * 3, ST.bar[0] * 2, 0); }
  hotDogs.forEach((h, i) => { const d = ST.hotdogs && ST.hotdogs[i]; h.visible = !!d; if (d) { h.position.set(...d); h.rotation.y = i * 1.3 + (d[3] || 0); } });
  stairGrp.userData.tag.visible = !ST.hospStair; stairGrp.userData.sw.color.set(ST.hospStair ? '#b4c7bb' : '#b9b29d');
  applyV3(t);
  if (ST.set === 'insert') { hemi.intensity = 1; }
}

// ---------- 2D close-up drawings for the insert table ----------
const IW = 1800, IH = 1100; // drawing space (mm on the table); the frame sees about x 150..1650, y 130..970
function ins(s, draw, o = {}) {
  ST.set = 'insert'; ST.mood = o.mood || 'day';
  const k = (o.ease || eio)(s.u), d = lerp(1.32, o.push ?? 1.18, k);
  setCam([o.pan ? lerp(-0.04, 0.04, k) : 0, 1 + d, IZ + d * 0.18], [o.pan ? lerp(-0.04, 0.04, k) : 0, 1, IZ - 0.01], 38, s.t, o.shake ?? 0.002);
  const { g, c } = INS;
  g.setTransform(c.width / IW, 0, 0, c.height / IH, 0, 0);
  g.lineCap = g.lineJoin = 'round';
  draw(g, s);
  INS.t.needsUpdate = true;
  return { tint: o.tint || 1 };
}
const ink = '#141418';
function R(g, x, y, w, h, fill, r = 10, lw = 8) { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = ink; g.stroke(); } }
function T(g, txt, x, y, font, col = ink, align = 'center') { g.font = font; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(txt, x, y); }
function bg(g, kind) {
  const pal = { wood: ['#6e4f33', '#5d422a'], floor: ['#9aa59e', '#8c978f'], door: ['#8fa79d', '#7f978c'], asphalt: ['#3d3f42', '#47494d'], sheet: ['#e3e7e8', '#d3d8da'], steel: ['#7d8388', '#6c7277'], grass: ['#4f6b3c', '#5d7a47'], dark: ['#15171b', '#1c1f24'] }[kind];
  g.fillStyle = pal[0]; g.fillRect(0, 0, IW, IH);
  const r = rng(kind.length * 13); g.fillStyle = pal[1];
  if (kind === 'wood') for (let y = 0; y < IH; y += 120) { g.fillRect(0, y, IW, 4); for (let i = 0; i < 30; i++) g.fillRect(r() * IW, y + r() * 120, 60 + r() * 200, 2); }
  else if (kind === 'floor') for (let y = 0; y < IH; y += 300) for (let x = 0; x < IW; x += 300) { g.fillRect(x, y, 300, 3); g.fillRect(x, y, 3, 300); }
  else for (let i = 0; i < 900; i++) g.fillRect(r() * IW, r() * IH, 3, 3);
}
// the bad leg, lying across the frame: foot at left, thigh off the right edge. red: 0..1 how far the red line has climbed
function legArt(g, o = {}) {
  bg(g, 'sheet');
  const y = 560;
  g.lineWidth = 210; g.strokeStyle = ink; g.lineCap = 'round'; g.beginPath(); g.moveTo(300, y + 20); g.lineTo(1900, y - 40); g.stroke();
  g.lineWidth = 194; g.strokeStyle = '#efe7d4'; g.stroke();
  // swollen hot skin around the wound
  const grd = g.createRadialGradient(560, y + 10, 20, 560, y + 10, 330); grd.addColorStop(0, 'rgba(220,70,50,0.65)'); grd.addColorStop(1, 'rgba(220,70,50,0)');
  g.fillStyle = grd; g.beginPath(); g.ellipse(560, y + 10, 340, 110, -0.04, 0, 7); g.fill();
  // foot
  R(g, 150, y - 120, 190, 260, '#efe7d4', 90, 8);
  // bandage, unwrapped a little
  g.fillStyle = '#f4f1e8'; R(g, 380, y - 112, o.open ? 120 : 330, 232, '#f4f1e8', 20, 8);
  g.strokeStyle = 'rgba(120,110,95,0.5)'; g.lineWidth = 4; for (let x = 410; x < (o.open ? 490 : 700); x += 36) { g.beginPath(); g.moveTo(x, y - 108); g.lineTo(x + 30, y + 116); g.stroke(); }
  if (o.open) { g.fillStyle = '#9b2a1e'; g.beginPath(); g.ellipse(620, y + 6, 70, 30, 0, 0, 7); g.fill(); g.fillStyle = '#d9b13a'; g.beginPath(); g.ellipse(620, y + 4, 34, 12, 0, 0, 7); g.fill(); }
  // knee marker
  g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 6; g.beginPath(); g.arc(1180, y - 18, 70, -0.9, 0.9); g.stroke();
  // the red line, wiggly, climbing toward the knee and beyond
  const red = o.red ?? 0.4, x0 = 720, x1 = x0 + red * 1000;
  g.strokeStyle = '#c81e12'; g.lineWidth = 16; g.beginPath(); g.moveTo(x0, y); for (let x = x0; x <= x1; x += 10) g.lineTo(x, y - (x - x0) * 0.035 + Math.sin(x * 0.04) * 8); g.stroke();
  g.strokeStyle = 'rgba(200,30,18,0.35)'; g.lineWidth = 44; g.stroke();
  if (o.pen != null) { // pen mark across the line + time
    const px = x0 + o.pen * 1000, py = y - o.pen * 1000 * 0.035;
    g.strokeStyle = '#1d3f9a'; g.lineWidth = 10; g.beginPath(); g.moveTo(px - 10, py - 95); g.lineTo(px + 10, py + 95); g.stroke();
    T(g, o.penLabel || '7:40', px + 20, py - 130, '700 64px Caveat', '#1d3f9a', 'left');
  }
  if (o.pen2 != null) { const px = x0 + o.pen2 * 1000, py = y - o.pen2 * 1000 * 0.035; g.strokeStyle = '#1d3f9a'; g.lineWidth = 10; g.beginPath(); g.moveTo(px - 10, py - 95); g.lineTo(px + 10, py + 95); g.stroke(); T(g, o.pen2Label, px + 20, py + 140, '700 64px Caveat', '#1d3f9a', 'left'); }
  if (o.hand) { // hand holding the pen
    const hx = o.hand[0], hy = o.hand[1];
    g.strokeStyle = ink; g.lineWidth = 26; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + 80, hy - 260); g.stroke(); g.strokeStyle = '#2a2f6a'; g.lineWidth = 14; g.stroke();
    g.fillStyle = '#efe7d4'; g.beginPath(); g.arc(hx + 70, hy - 210, 46, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = ink; g.stroke();
    g.lineWidth = 34; g.strokeStyle = ink; g.beginPath(); g.moveTo(hx + 90, hy - 230); g.lineTo(hx + 300, hy - 600); g.stroke(); g.lineWidth = 22; g.strokeStyle = '#efe7d4'; g.stroke();
  }
}
function pillBox(g, x, y, n, o = {}) {
  R(g, x, y, 520, 300, '#f4f4f0', 14);
  g.fillStyle = '#1d6fa8'; g.fillRect(x + 4, y + 4, 512, 70);
  T(g, 'ANTIBIOTIC', x + 260, y + 40, '900 46px Montserrat', '#fff');
  T(g, '500 mg  ·  14 TABLETS', x + 260, y + 120, '800 34px "JetBrains Mono"');
  g.fillStyle = '#c4231a'; g.fillRect(x + 30, y + 170, 460, 8);
  for (let i = 0; i < n; i++) { g.fillStyle = '#fff'; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.ellipse(x + 70 + (i % 7) * 64, y + 220 + Math.floor(i / 7) * 46, 24, 14, 0, 0, 7); g.fill(); g.stroke(); }
}
function radioArt(g, s, o = {}) {
  bg(g, o.bg || 'wood');
  R(g, 330, 230, 1140, 640, '#c7651e', 40, 12);
  R(g, 380, 280, 1040, 120, '#a8541a', 20, 0);
  g.fillStyle = '#2b2a26'; for (let y = 470; y < 820; y += 40) for (let x = 400; x < 820; x += 40) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
  const lit = o.lit ?? 1, glowA = lit * (0.75 + 0.25 * Math.sin(s.t * 9));
  R(g, 880, 450, 520, 170, `rgba(255,${200 + 30 * glowA},${110 + 40 * glowA},1)`, 14, 8);
  g.fillStyle = '#3a2f18'; for (let x = 905; x < 1380; x += 30) g.fillRect(x, 470, 4, 40);
  const nx = 905 + 470 * (o.needle ?? 0.5); g.fillStyle = '#c0392b'; g.fillRect(nx, 458, 8, 150);
  for (const x of [990, 1290]) { g.fillStyle = '#333'; g.beginPath(); g.arc(x, 750, 60, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = ink; g.stroke(); }
  // crank on the side
  const a = (o.crank ?? 0) * s.t * 9;
  g.save(); g.translate(1520, 520); g.rotate(a); g.strokeStyle = ink; g.lineWidth = 34; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -170); g.stroke(); g.strokeStyle = '#2b2a26'; g.lineWidth = 20; g.stroke(); g.fillStyle = '#c4231a'; g.beginPath(); g.arc(0, -170, 30, 0, 7); g.fill(); g.restore();
  g.strokeStyle = '#9aa1a6'; g.lineWidth = 14; g.beginPath(); g.moveTo(420, 240); g.lineTo(240, -20); g.stroke();
  if (lit && o.waves !== false) { g.strokeStyle = `rgba(255,220,140,${0.5 * glowA})`; g.lineWidth = 8; for (let i = 1; i < 4; i++) { const r = 60 * i + (s.t * 80 % 60); g.beginPath(); g.arc(250, 10, r, 0.3, 1.4); g.stroke(); } }
}

// ---------- staging helpers ----------
const SW = (x, y, z) => [STAIR[0] + x, y, STAIR[2] + z];
const FORD_SUN = [0.55, 0.9, -0.6]; // morning sun from behind the lookout, so the guards' faces are lit
const FL = APT.top + 0.12; // top-floor floorboards
const WIN_OUT = Q(54.3, 19.75, 120.45); // just outside the broken window (telephoto shots)
const BED_UP = [-3.0, 0.64, WARD.bedZ + 0.05]; // sitting up on the mattress, back to the pillow
const rl = s => RED_LINE[(s.line.day || '').split(':')[0]] ?? 0.4;
// [screen-lateral offset, height] of a world point as seen from a figure standing at 'at' (for reaching hands)
const toward = (at, tgt) => [screenSide(at, [tgt[0] - at[0], tgt[2] - at[2]]), tgt[1] - (at[1] || 0)];
// sitting up in bed, legs out along the mattress toward the foot (+x); shoot these from the +z side
function sitBed(s, o = {}) {
  const p = { hip: [0, 0.12], lean: o.lean ?? -0.08, headTilt: o.headTilt || 0, facing: o.facing ?? 1, legBend: 1,
    kneeL: [0.46, 0.2], footL: [0.92, 0.06], kneeR: [0.44, 0.13], footR: [0.9, 0.05],
    handL: o.handL || [0.25, 0.28], handR: o.handR || [0.36, 0.3], armBendL: -1, armBendR: -1, eyes: o.eyes || 'open', look: o.look, redLine: rl(s) };
  ME.set(p, o.at || BED_UP, camera, true);
}
const inBed = (s, eyes = 'closed', look) => lying(ME, { ...stand({ eyes, look }), redLine: rl(s) }, [WARD.feetX, 0.8, WARD.bedZ], true);
const onFloor = (s, o = {}) => ME.set({ ...legOut({ lean: -0.15, ...o }), redLine: rl(s) }, o.at || [-0.6, 0, -0.8], camera, true);
const corrNight = () => { ST.set = 'corridor'; ST.mood = 'night'; ST.corrLamp = 0.3; };
const corrDay = () => { ST.set = 'corridor'; ST.mood = 'day'; ST.corrLamp = 0.6; };
const street = (mood = 'day') => { ST.set = 'outside'; ST.mood = mood; };
const riv = (mood = 'dusk') => { ST.set = 'river'; ST.mood = mood; };
const dogAt = (p, at, sc = 1) => { if (V3) return; biscuit.set({ collar: true, tornEar: true, f: 1, ...p }, at, sc); };
const RAIDER_LOOT = (s, n = 3, x0 = -10, dir = 1, hold = true) => raiders.slice(0, n).forEach((r, i) => walker(r, [x0 - i * 1.8 * dir, 0, CZ + (i % 2 ? 0.4 : -0.3)], [dir, 0], s.tl * 0.9, { handL: hold ? [0.35, 1.0] : undefined, handR: hold ? [0.4, 1.05] : undefined, hires: i === 0 }));
const peep = { peep: true };
// pickups follow polylines (outside-set coords): out of their car-park bays, north to the street, then east along a lane
function along(pts, d) {
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L || i === pts.length - 2) { const k = clamp(d / L, 0, 1); return [P(lerp(a[0], b[0], k), 0, lerp(a[1], b[1], k)), Math.atan2(b[0] - a[0], b[1] - a[1])]; } d -= L; }
}
const OUT_ROUTE = [[[-4, 13], [-4, 17.5], [0.5, 24.5], [60, 25]], [[4, 12.5], [4, 17], [8.5, 26], [60, 26.5]]];
const IN_ROUTE = [[[60, 25], [2, 25], [-3.5, 19], [-4, 13]], [[68, 26.5], [9, 26.5], [4.2, 19], [4, 12.5]]];
const truckRow = (x, z, rot, lights) => [[P(x, 0, z), rot, lights], [P(x - 7 * Math.sin(rot + Math.PI / 2) * 0 - 8 * Math.sin(rot), 0, z - 8 * Math.cos(rot)), rot, lights]];

// ---------- shots ----------
const SHOTS = {
  // COLD OPEN
  untouched_room(s) { ST.mood = 'morning';
    move(s, [0.6, 2.3, 0.6], [0.0, 2.1, 0.0], [[-2.0, 0.7, -2.0], [-2.3, 0.75, -2.2]], [50, 44], 0.004);
    inBed(s, s.u > 0.6 ? 'open' : 'closed');
  },
  door_window(s) { corrDay(); ST.doorsOpen = 'all';
    move(s, [0.5, 1.55, CZ - 0.8], [0.5, 1.5, CZ - 0.3], [[8, 0.9, CZ + 0.4], [9, 0.6, CZ + 0.5]], [52, 48], 0.003);
    return peep;
  },
  water_jug(s) { ST.mood = 'morning';
    move(s, [-2.6, 1.25, -0.6], [-2.95, 1.1, -0.95], [-3.45, 0.8, -1.45], [40, 30], 0.002);
  },
  sign_backwards(s) { return ins(s, g => {
      bg(g, 'door'); R(g, 450, 120, 900, 860, '#0b0e12', 20, 14);
      g.fillStyle = 'rgba(160,190,200,0.12)'; g.fillRect(470, 140, 860, 820);
      g.save(); g.translate(900, 560); g.scale(-1, 1);
      R(g, -330, -300, 660, 520, '#fff', 14, 0); g.fillStyle = '#c4231a'; g.fillRect(-330, -300, 660, 170);
      T(g, 'ISOLATION', 0, -212, '900 104px Montserrat', '#fff'); T(g, 'DO NOT', 0, -40, '900 96px Montserrat', '#c4231a'); T(g, 'ENTER', 0, 80, '900 96px Montserrat', '#c4231a');
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 30; g.beginPath(); g.moveTo(520, 900); g.lineTo(820, 180); g.stroke();
    }, { push: 1.12 }); },
  leg_reveal(s) { ST.mood = 'morning';
    move(s, [-1.4, 1.55, 0.6], [-1.9, 1.45, 0.1], [[-2.6, 1.15, -2.2], [-2.5, 1.05, -2.2]], [40, 36], 0.003);
    sitBed(s, { facing: 1, eyes: 'wide', look: [0.6, -0.8], lean: 0.22, headTilt: 0.3, handL: [0.3, 0.42], handR: [0.42, 0.36] });
  },
  red_line(s) { return ins(s, g => legArt(g, { red: 0.3 + 0.08 * s.u, open: true })); },
  line_kills(s) { return ins(s, g => legArt(g, { red: 0.38 + 0.35 * eio(s.u), open: true }), { push: 1.1, tint: 0.85 }); },
  promise(s) { ST.mood = 'morning';
    move(s, [1.2, 1.6, -1.0], [1.7, 1.55, -0.7], [4.2, 1.3, 1.0], [48, 44]);
    ME.set({ ...stand({ facing: 1, look: [1, 0], handR: [0.42, 1.0] }), redLine: rl(s), lean: 0.05 }, [3.9, 0, 0.9], camera, true);
  },
  title_card(s) { ST.mood = 'night'; ST.lamp = 0;
    move(s, [-0.8, 1.7, 2.6], [-1.1, 1.65, 2.2], [-2.5, 1.0, -2.2], [44, 42]);
    sitBed(s, { facing: 1, eyes: 'open', look: [0.4, 0] });
    return { title: 'TEN DAYS DARK', tint: 0.6 };
  },
  // DAY 1
  place_card(s) { street('morning');
    move(s, P(-12, 1.9, 31.6), P(-9, 2.6, 29.5), [P(0, 8, -10), P(0, 9, -10)], [50, 46], 0.004);
    return { card: ['MERCY GENERAL HOSPITAL', 'ROOM 14 · DAY 1'] };
  },
  turn_lock(s) { return ins(s, g => {
      bg(g, 'door'); R(g, 760, 160, 280, 780, '#c9cdd0', 30, 10);
      R(g, 640, 640, 520, 90, '#b8bcc0', 45, 10);
      const a = -Math.PI / 2 * eio(clamp((s.u - 0.35) / 0.4));
      g.save(); g.translate(900, 380); g.rotate(a); R(g, -45, -150, 90, 300, '#9aa1a6', 30, 10); g.restore();
      g.beginPath(); g.arc(900, 380, 120, 0, 7); g.lineWidth = 10; g.strokeStyle = ink; g.stroke();
      T(g, s.u > 0.6 ? 'OPEN' : 'LOCKED', 1250, 380, '800 54px "JetBrains Mono"', s.u > 0.6 ? '#2a8a3a' : '#c4231a');
      if (s.u > 0.3) { g.strokeStyle = ink; g.lineWidth = 46; g.beginPath(); g.moveTo(1600, 1000); g.lineTo(1000, 420); g.stroke(); g.lineWidth = 32; g.strokeStyle = '#efe7d4'; g.stroke(); }
    }); },
  clipboard(s) { return ins(s, g => {
      bg(g, 'sheet'); g.save(); g.translate(900, 560); g.rotate(-0.05);
      R(g, -380, -470, 760, 940, '#8a6a44', 24, 10); R(g, -330, -400, 660, 840, '#fbfaf5', 6, 6); R(g, -120, -500, 240, 90, '#9aa1a6', 16, 8);
      T(g, 'ROOM 14', 0, -320, '900 60px Montserrat'); g.fillStyle = '#ccc'; g.fillRect(-290, -270, 580, 4);
      const lines = [['Patient:', 'STEFF'], ['Wound:', 'INFECTED'], ['Status:', 'ISOLATION'], ['Plan:', 'AWAITING TRANSFER']];
      lines.forEach(([a, b], i) => { if (s.u < i * 0.18) return; T(g, a, -290, -170 + i * 130, '500 40px "JetBrains Mono"', '#666', 'left'); T(g, b, -290, -110 + i * 130, '700 66px Caveat', i === 3 ? '#c4231a' : '#1d3f9a', 'left'); });
      g.restore();
    }); },
  never_came(s) { corrDay(); ST.doorsOpen = 'all';
    move(s, [-13, 1.6, CZ + 0.6], [-9, 1.6, CZ + 0.4], [14, 1.0, CZ], [50, 46], 0.004);
  },
  bracelet(s) { return ins(s, g => {
      bg(g, 'floor');
      const cut = s.u > 0.35;
      g.save(); g.translate(900, 560); g.rotate(-0.1);
      R(g, -500, -55, cut ? 420 : 1000, 110, '#f4f4f0', 50, 8); if (cut) R(g, -40, -55, 540, 110, '#f4f4f0', 50, 8);
      T(g, 'STEFF', -260, 0, '900 64px Montserrat'); T(g, 'RM 14', 220, 0, '800 54px "JetBrains Mono"', '#1d6fa8');
      g.restore();
      if (!cut) { g.strokeStyle = ink; g.lineWidth = 16; g.fillStyle = '#c4231a'; g.beginPath(); g.ellipse(1150, 820, 70, 50, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(1150, 770); g.lineTo(890, 520); g.stroke(); }
    }); },
  crank_radio(s) { ST.mood = 'morning'; ST.radio = s.u > 0.5 ? 1 : 0;
    move(s, [-2.1, 1.5, 1.3], [-2.4, 1.45, 1.0], [-3.25, 1.0, -1.5], [46, 42]);
    const rad = toward(BED_UP, [-3.65, 0.8, -1.28]);
    sitBed(s, { facing: -1, look: [-1, -0.4], lean: 0.12, handL: [rad[0] + 0.04 * Math.cos(s.t * 12), rad[1] + 0.05 * Math.sin(s.t * 12)], handR: [rad[0] + 0.12, rad[1] - 0.04] });
  },
  radio_news(s) { const o = ins(s, g => radioArt(g, s, { needle: 0.42 }), { push: 1.08 }); return { ...o, ticker: 'EMERGENCY BROADCAST' }; },
  nineteen_days(s) { ST.mood = 'morning'; ST.radio = 1;
    move(s, [-1.6, 1.45, 0.9], [-2.0, 1.4, 0.5], [-2.8, 1.15, -2.1], [44, 38]);
    sitBed(s, { facing: 1, eyes: 'half', lean: 0.3, headTilt: 0.35, handL: [0.3, 0.3], handR: [0.4, 0.26] });
  },
  leg_folds(s) { ST.mood = 'morning';
    setCam([1.7, 1.35, 1.5], [-0.6, 0.85, -0.8], 50, s.t, 0.01);
    const k = eout(clamp(s.u * 1.8 - 0.25));
    const a = stand({ facing: 0, eyes: 'wide' }), b = legOut({ eyes: 'wide', lean: -0.2 });
    const mix = (u, v) => [lerp(u[0], v[0], k), lerp(u[1], v[1], k)];
    ME.set({ ...b, hip: mix(a.hip, b.hip), lean: lerp(0, -0.2, k), kneeL: mix([-0.16, 0.48], b.kneeL), kneeR: mix([0.16, 0.48], b.kneeR), footL: mix(a.footL, b.footL), footR: mix(a.footR, b.footR),
      handL: mix([-0.4, 1.0], b.handL), handR: mix([0.4, 1.0], b.handR), redLine: rl(s) }, [-0.6, 0, -0.8], camera, true);
  },
  pen_trick(s) { ST.mood = 'morning';
    move(s, [1.4, 1.2, 1.2], [1.1, 1.1, 0.9], [-0.7, 0.5, -0.8], [44, 40]);
    onFloor(s, { eyes: 'half', look: [-0.5, -0.6], headTilt: 0.3, handR: [-0.2, 0.3] });
  },
  draw_line(s) { return ins(s, g => legArt(g, { red: 0.4, open: true, pen: s.u > 0.4 ? 0.4 : null, penLabel: '7:40', hand: [1050 + 30 * Math.sin(s.t * 8) * (s.u < 0.5), 520] })); },
  fever_spin(s) { ST.mood = 'morning';
    const a = s.tl * 0.5;
    setCam([-0.6 + Math.cos(a) * 1.8, 1.6 + 0.3 * Math.sin(s.t * 2), -0.8 + Math.sin(a) * 1.8], [-0.6, 0.5, -0.8], 48 + 6 * Math.sin(s.t * 3), s.t, 0.02);
    onFloor(s, { eyes: 'half', lean: -0.35, headTilt: -0.3 });
    return { tint: lerp(1, 0.55, s.u), blur: 1 };
  },
  black(s) { ST.set = 'black'; setCam([0, 50, IZ], [0, 0, IZ], 40, s.t); return { tint: 0 }; },
  handle_turns(s) { ST.mood = 'night'; ST.lamp = 0;
    move(s, [0.2, 0.7, -1.2], [0.4, 0.7, -1.0], [4.3, 1.0, 1.1], [44, 40], 0.003);
    ME.set({ ...legOut({ eyes: 'wide', look: [1, 0.3], lean: -0.1 }), redLine: rl(s) }, [2.0, 0, -0.6], camera, true);
    doorPivot.children[0].children.at(-2).position.x = -0.06 + 0.012 * Math.sin(s.t * 25) * (s.u > 0.3 ? 1 : 0);
    return { tint: 0.85 };
  },
  raider_locked(s) { corrNight(); ST.torch = [[-1.5, 1.5, CZ + 0.4], [0.3, 1.2, CZ - 1.3]];
    move(s, [3.2, 1.5, CZ + 1.0], [2.8, 1.5, CZ + 0.9], [0, 1.3, CZ - 1.1], [44, 40]);
    raiders[0].set({ ...stand({ facing: -1, look: [-1, 0], handR: [-0.45, 1.0], handL: [-0.3, 1.25] }), mask: '#3b3f45' }, r14At(0.6), camera, true);
    return { tint: 0.9 };
  },
  shoulder(s) { corrNight(); ST.torch = [[3, 1.6, CZ + 0.5], [0, 1.2, CZ - 1.3]]; ST.r14shake = Math.sin(s.tl * 5) > 0.3 ? 1 : 0;
    setCam([2.4, 1.3, CZ + 1.0], [0.2, 1.2, CZ - 1.1], 46, s.t, ST.r14shake ? 0.03 : 0.006);
    const hit = Math.max(0, Math.sin(s.tl * 5));
    raiders[0].set({ ...stand({ facing: -1, handL: [-0.1, 1.0], handR: [0.1, 1.05] }), lean: -0.35 * hit - 0.05, hip: [-0.1 * hit, 0.93] }, r14At(0.55), camera, true);
    return { tint: 0.9 };
  },
  growl(s) { corrNight(); ST.corrLamp = 0.4; ST.torch = [[3, 1.5, CZ + 0.3], [15.9, 0.8, CZ]];
    move(s, [3.5, 1.2, CZ + 0.8], [5, 1.0, CZ + 0.6], [14, 0.7, CZ], [46, 34], 0.004);
    dogAt({ dark: true, mode: 'stand', f: -1, growl: true }, [11.8, 0, CZ + 0.05], 1);
    return { tint: 0.7 };
  },
  wolf_shadow(s) { corrNight(); ST.corrLamp = 0.15; ST.torch = [[0.5, 1.4, CZ + 0.5], [lerp(8, 4.5, s.u), 0.7, CZ - 0.35]];
    move(s, [0.5, 1.3, CZ + 1.1], [1.0, 1.3, CZ + 1.1], [[6, 0.9, CZ - 0.1], [4.5, 0.9, CZ - 0.1]], [48, 44], 0.005);
    dogAt({ dark: true, mode: 'creep', f: -1, step: s.tl * 4, growl: true }, [lerp(8, 4.5, s.u), 0, CZ + 0.2], 1.2);
    raiders[0].set({ ...stand({ facing: 1, eyes: 'wide', look: [1, 0], handR: [0.4, 1.1] }), lean: -0.1 }, r14At(0.6), camera, true);
    return { tint: 0.85 };
  },
  raider_runs(s) { corrNight(); ST.corrLamp = 0.9;
    setCam([5, 1.2, CZ + 0.9], [-4, 1.0, CZ], 46, s.t, 0.008);
    raiders[0].set({ ...run(s.tl * 14, sgn(screenSide([0, 0, CZ], [-1, 0]))), mask: '#3b3f45' }, [0.5 - s.tl * 2.5, 0, CZ + 0.2], camera, true);
    ST.torch = [[1.5 - s.tl * 2.5, 1.4, CZ + 0.2], [-6 - s.tl * 2.5, 0.5, CZ]];
    return { tint: 0.85 };
  },
  real_or_fever(s) { ST.mood = 'night'; ST.lamp = 0;
    move(s, [1.8, 1.8, 1.4], [1.4, 1.6, 1.0], [-0.6, 0.4, -0.8], [44, 38], 0.006);
    onFloor(s, { eyes: 'wide', look: [0.8, 0.2], lean: -0.1 + 0.02 * Math.sin(s.t * 30) });
    return { tint: 0.75 };
  },
  // DAY 2
  past_line(s) { return ins(s, g => legArt(g, { red: 0.48, open: true, pen: 0.4, penLabel: '7:40', pen2: 0.48, pen2Label: s.u > 0.4 ? '+2 cm' : '' })); },
  water_problem(s) { ST.mood = 'morning';
    move(s, [3.1, 1.6, -0.2], [3.0, 1.6, -0.45], [2.1, 1.15, -2.9], [52, 48]);
    const at = [1.8, 0, -2.75], tap = toward(at, [2.55, 1.1, -3.3]), f = sgn(tap[0]);
    ME.set({ ...stand({ facing: f, look: [f, -0.5], handR: [tap[0], tap[1] + 0.02 * Math.sin(s.t * 7)], handL: [0.15 * f, 0.95] }), lean: 0.12 * f, redLine: rl(s), stick: null }, at, camera, true);
  },
  toilet_tank(s) { return ins(s, g => {
      bg(g, 'floor'); R(g, 360, 200, 1080, 700, '#f4f4f0', 40, 12); R(g, 430, 270, 940, 560, '#7fb2c4', 20, 8);
      g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(600 + i * 120 + 20 * Math.sin(s.t + i), 450 + (i % 2) * 120, 60, 12, 0, 0, 7); g.fill(); }
      R(g, 1180, 330, 60, 300, '#9aa1a6', 20, 6);
      R(g, 150, 80, 320, 120, '#f4f4f0', 20, 8); // lid off
      T(g, '≈ 6 L CLEAN WATER', 1150, 170, '800 54px "JetBrains Mono"', '#fff');
    }); },
  ration(s) { return ins(s, g => {
      bg(g, 'wood'); R(g, 520, 300, 300, 420, 'rgba(200,230,240,0.6)', 30, 10); g.fillStyle = '#7fb2c4'; g.fillRect(530, 480, 280, 230);
      T(g, 'MORNING', 670, 800, '800 44px "JetBrains Mono"', '#fff');
      R(g, 1000, 300, 300, 420, 'rgba(200,230,240,0.6)', 30, 10); T(g, 'NIGHT', 1150, 800, '800 44px "JetBrains Mono"', '#fff');
      g.strokeStyle = '#fff'; g.lineWidth = 10; for (let i = 0; i < Math.floor(s.u * 6); i++) { g.beginPath(); g.moveTo(560 + i * 40, 180); g.lineTo(560 + i * 40, 260); g.stroke(); }
    }); },
  crackers(s) { return ins(s, g => {
      bg(g, 'wood'); R(g, 260, 180, 1280, 740, '#c9b89a', 20, 12); R(g, 300, 220, 1200, 660, '#8a7558', 10, 0);
      for (const x of [420, 640]) { R(g, x, 360, 180, 180, '#f4f4f0', 20, 8); g.fillStyle = x === 420 ? '#e74c3c' : '#2ecc71'; g.beginPath(); g.arc(x + 90, 450, 60, 0, 7); g.fill(); }
      R(g, 900, 320, 480, 300, '#e3b54a', 20, 8); T(g, 'CRACKERS', 1140, 470, '900 54px Montserrat');
      const n = s.u > 0.5 ? 1 : 0; for (let i = 0; i < 2 - n; i++) R(g, 960 + i * 150, 680, 120, 120, '#e8c674', 8, 6);
    }); },
  cracked_frame(s) { return ins(s, g => {
      bg(g, 'door'); R(g, 1100, 0, 220, 1100, '#c9cdd0', 0, 10);
      g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.moveTo(1160, 120); for (let y = 120; y < 980; y += 60) g.lineTo(1150 + (y % 120 ? 30 : -10), y); g.stroke();
      g.fillStyle = '#e8ecee'; for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(1140, 300 + i * 50); g.lineTo(1060, 320 + i * 50); g.lineTo(1140, 330 + i * 50); g.fill(); }
      R(g, 960, 520, 120, 60, '#9aa1a6', 20, 8);
    }); },
  paw_prints(s) { corrDay(); ST.paws = true;
    move(s, [3.4, 0.5, CZ + 0.4], [2.6, 0.45, CZ + 0.2], [0.8, 0, CZ - 0.3], [40, 34], 0.002);
  },
  not_fever(s) { ST.mood = 'morning';
    move(s, [1.4, 1.5, -0.9], [1.8, 1.5, -0.6], [4.2, 1.15, 1.0], [46, 42]);
    ME.set({ ...stand({ facing: 1, look: [1, 0.2], handR: [0.4, 1.3] }), redLine: rl(s) }, [4.0, 0, 1.0], camera, true);
  },
  watch_corridor(s) { corrDay(); ST.doorsOpen = 'all';
    setCam([0.5, 1.55, CZ - 0.6], [6, 1.0, CZ + 0.3], 50, s.t, 0.003);
    RAIDER_LOOT(s, 3, 9, -1);
    return peep;
  },
  // DAY 3
  past_knee(s) { return ins(s, g => legArt(g, { red: 0.64, open: true, pen: 0.4, penLabel: 'Day 1', pen2: 0.5, pen2Label: 'Day 2' }), { tint: 0.95 }); },
  iv_crutch(s) { ST.mood = 'day';
    move(s, [0.9, 1.5, -0.2], [0.6, 1.45, -0.5], [-1.1, 1.05, -2.9], [44, 40]);
    const lift = smooth((s.u - 0.35) / 0.3), at = [-0.85, 0, -2.85], pp = [-1.35, 0.14 * lift, -3.05];
    ST.polePos = pp; ST.poleTilt = -0.12 * smooth((s.u - 0.65) / 0.3);
    const hi = toward(at, [pp[0], 1.2 + pp[1], pp[2]]), lo = toward(at, [pp[0], 0.95 + pp[1], pp[2]]), f = sgn(hi[0]);
    ME.set({ ...stand({ facing: f, look: [f, 0.3 - 0.6 * lift], handR: hi, handL: lo }), armBendR: -f, armBendL: -f, lean: 0.06 * f, redLine: rl(s) }, at, camera, true);
  },
  step_out(s) { corrDay(); ST.doorsOpen = 'all';
    move(s, [3.2, 1.4, CZ + 0.9], [2.6, 1.3, CZ + 0.8], [0, 1.1, CZ - 0.9], [44, 40]);
    r14.pivot.rotation.y = 0;
    limp(ME, r14At(0), [1, 0.2], s.tl * 0.3, { redLine: rl(s) });
  },
  red_x(s) { corrDay(); ST.doorsOpen = 0;
    move(s, [-6, 1.5, CZ + 1.0], [-3, 1.5, CZ + 1.0], [[4, 1.3, CZ - 1.3], [8, 1.3, CZ - 1.3]], [46, 44]);
    limp(ME, [-1, 0, CZ + 0.1], [1, 0], s.tl * 0.35, { redLine: rl(s) });
  },
  carpark_watch(s) { street('day'); ST.trucks = [[P(-4, 0, 13), 0.1], [P(4, 0, 12.5), -0.2]];
    move(s, P(1, 12.2, -9.6), P(0.6, 12, -9.4), [P(0, 0, 13), P(0, 0, 13)], [34, 26], 0.003);
    raiders.forEach((r, i) => r.set(stand({ facing: i % 2 ? 1 : -1, handR: [0.3, 0.6] }), P(-6 + i * 2.2, 0, 15.5 + (i % 2)), camera));
  },
  noon(s) { street('noon'); const k = s.u;
    ST.trucks = [along(OUT_ROUTE[0], k * 30), along(OUT_ROUTE[1], k * 30 - 3)];
    const tp = ST.trucks[0][0]; setCam(P(-17, 6.5, 19.5), [tp[0], 1, tp[2]], 46, s.t, 0.004);
    return { ticker: 'OUT AT NOON  ·  BACK AT DARK' };
  },
  wire_bat(s) { street('day');
    move(s, P(-7.8, 1.7, 18.7), P(-7.6, 1.75, 18.2), P(-5.3, 1.45, 15.2), [34, 28], 0.003);
    wire.set({ ...stand({ facing: 1, look: [1, 0], handR: [0.32, 0.9], handL: [-0.2, 0.5] }), bat: true }, P(-5.4, 0, 15), camera, true);
    raiders[1].set(stand({ facing: 1 }), P(-7.6, 0, 14.4), camera); ST.trucks = [[P(-8, 0, 12), 0.1]];
  },
  routine(s) { return ins(s, g => {
      bg(g, 'wood'); g.save(); g.translate(900, 550); g.rotate(0.04); R(g, -420, -420, 840, 840, '#fbf7e4', 6, 8);
      g.strokeStyle = 'rgba(80,120,200,0.3)'; g.lineWidth = 3; for (let y = -340; y < 400; y += 70) { g.beginPath(); g.moveTo(-400, y); g.lineTo(400, y); g.stroke(); }
      const l = [['2 TRUCKS · 6 MEN', '#141418'], ['OUT  12:00', '#1d3f9a'], ['BACK  DARK', '#1d3f9a'], ['WIRE = barbed bat', '#c4231a']];
      l.forEach(([txt, c], i) => { if (s.u > i * 0.2) T(g, txt, -340, -280 + i * 150, '700 92px Caveat', c, 'left'); });
      g.restore(); }); },
  vending(s) { corrDay(); ST.cereal = true;
    move(s, [5.0, 1.45, CZ + 1.0], [5.5, 1.4, CZ + 0.95], [8.3, 0.75, CZ - 0.3], [52, 48]);
    ME.set({ ...crouch({ facing: 1, handR: [0.65, 0.12], handL: [0.4, 0.4] }), stick: null }, [7.7, 0, CZ + 0.15], camera, true);
  },
  cans_floss(s) { corrNight(); ST.cans = true;
    move(s, [4.6, 1.3, CZ + 1.0], [4.3, 1.25, CZ + 0.9], [2.3, 0.6, CZ - 0.6], [50, 46], 0.003);
    ME.set({ ...crouch({ facing: -1, handR: [-0.45, 0.42], handL: [-0.3, 0.45] }) }, [2.65, 0, CZ - 0.75], camera, true);
    return { tint: 0.9 };
  },
  jar_outside(s) { corrNight(); ST.corrLamp = 0.7; ST.cans = true; ST.jar = true;
    move(s, [1.8, 0.35, CZ - 0.1], [1.5, 0.3, CZ - 0.3], [0.9, 0.08, CZ - 0.95], [38, 30], 0.002);
    return { tint: 0.85 };
  },
  // DAY 4
  jar_licked(s) { corrDay(); ST.cans = true; ST.jar = true; ST.paws = true;
    move(s, [2.6, 0.4, CZ + 0.2], [2.2, 0.35, CZ - 0.1], [1.0, 0.05, CZ - 0.8], [40, 32], 0.002);
  },
  wait_noon(s) { street('noon'); const k = s.u;
    ST.trucks = [along(OUT_ROUTE[0], k * 30), along(OUT_ROUTE[1], k * 30 - 3)];
    move(s, P(1, 12.2, -9.6), P(0.8, 12.1, -9.5), [P(0, 0, 14), P(14, 0, 22)], [36, 32], 0.003);
    return { ticker: '12:00' };
  },
  medicine_problem(s) { corrDay();
    move(s, [-9.0, 1.5, CZ + 0.9], [-9.8, 1.45, CZ + 0.8], [-15.0, 1.1, CZ - 0.4], [48, 44]);
    limp(ME, [-12.6, 0, CZ + 0.1], [-1, 0], 0.2 + s.tl * 0.15, { redLine: rl(s) });
  },
  cage(s) { corrDay();
    move(s, [-13.4, 1.1, CZ - 0.6], [-13.8, 1.0, CZ - 0.4], [-14.45, 0.92, CZ + 0.1], [36, 24], 0.002);
  },
  extinguisher(s) { corrDay(); ST.ext = false; const hits = Math.floor(s.tl * 1.6), ph = (s.tl * 1.6) % 1;
    ST.padlock = hits < 4;
    setCam([-11.2, 1.5, CZ - 0.9], [-14.0, 1.0, CZ + 0.1], 50, s.t, ph < 0.15 ? 0.03 : 0.005);
    const sw = ph < 0.5 ? ph * 2 : 1 - (ph - 0.5) * 2;
    const sx = sgn(screenSide([-13.6, 0, CZ - 0.1], [-1, 0.2]));
    ME.set({ ...stand({ facing: sx, look: [sx, -0.2] }), handL: [(0.05 + 0.4 * sw) * sx, 1.55 - 0.55 * sw], handR: [(0.15 + 0.4 * sw) * sx, 1.45 - 0.55 * sw], armBendL: -sx, armBendR: -sx, lean: 0.2 * sw * sx, ext: true, redLine: rl(s) }, [-13.75, 0, CZ - 0.15], camera, true);
    return { ticker: `HIT ${Math.min(4, hits + 1)}` };
  },
  pills_found(s) { return ins(s, g => { bg(g, 'steel'); R(g, 1080, 260, 200, 520, '#f4f4f0', 30, 8); T(g, 'SALINE', 1180, 330, '900 34px Montserrat', '#1d6fa8'); R(g, 220, 640, 520, 200, '#f4f1e8', 20, 8); T(g, 'BANDAGES', 480, 740, '900 44px Montserrat'); pillBox(g, 560, 240, 14); }); },
  first_pill(s) { corrDay(); ST.padlock = false;
    move(s, [-11.0, 1.4, CZ + 1.0], [-11.4, 1.3, CZ + 0.9], [-13.8, 0.6, CZ - 0.3], [46, 42]);
    ME.set({ ...legOut({ facing: 0, eyes: s.u > 0.5 ? 'closed' : 'open', headTilt: s.u > 0.5 ? -0.3 : 0, handR: s.u > 0.4 ? [0.05, 1.42] : [0.3, 0.6] }), redLine: rl(s) }, [-13.8, 0, CZ - 0.3], camera, true);
  },
  saline_clean(s) { return ins(s, g => { legArt(g, { red: 0.64, open: true });
      g.save(); g.translate(560, 120); g.rotate(-0.5); R(g, -70, -200, 140, 300, '#f4f4f0', 24, 8); T(g, 'SALINE', 0, -120, '900 26px Montserrat', '#1d6fa8'); g.restore();
      g.strokeStyle = 'rgba(180,220,240,0.8)'; g.lineWidth = 18; g.beginPath(); g.moveTo(620, 230); g.quadraticCurveTo(630, 400, 620, 540); g.stroke();
      T(g, 'SALINE ✓', 1150, 220, '800 50px "JetBrains Mono"', '#2a8a3a', 'left'); T(g, 'HAND GEL ✗', 1150, 300, '800 50px "JetBrains Mono"', '#c4231a', 'left'); }); },
  engines_early(s) { street('day'); const k = s.u;
    ST.trucks = [along(IN_ROUTE[0], 22 + k * 34), along(IN_ROUTE[1], 22 + k * 34 - 6)];
    const tp = ST.trucks[0][0]; setCam(P(-6, 4, 31.8), [tp[0], 1, tp[2]], 44, s.t, 0.004);
    return { ticker: '3:00 PM' };
  },
  hobble_stairs(s) { riv('day'); ST.sunAt = STAIR; ST.hospStair = true; // the hospital stairwell (same stair set, hospital paint)
    move(s, SW(1.3, 1.0, -3.1), SW(1.2, 1.1, -3.0), [SW(-1.0, 1.3, -0.2), SW(-1.0, 1.7, 0.4)], [56, 52], 0.012);
    const z = -1.3 + s.u * 2.2, at = SW(-1.05, 0.36 + 0.6 * clamp(z + 1.35, 0, 2.7), z), d = sgn(screenSide(at, [0, 1]));
    const p = walk(s.u * 3.2, d, { lean: 0.25 }); p.hip[1] -= 0.05 * Math.abs(Math.sin(s.u * 14));
    ME.set({ ...p, handR: [0.38 * d, 1.05], armBendR: -d, stick: 'pole', redLine: rl(s), eyes: 'wide', biteBox: true }, at, camera, true);
    return { tint: 0.95 };
  },
  lock_in(s) { return ins(s, g => {
      bg(g, 'door'); R(g, 760, 160, 280, 780, '#c9cdd0', 30, 10); R(g, 640, 640, 520, 90, '#b8bcc0', 45, 10);
      const a = -Math.PI / 2 * (1 - eio(clamp(s.u / 0.4)));
      g.save(); g.translate(900, 380); g.rotate(a); R(g, -45, -150, 90, 300, '#9aa1a6', 30, 10); g.restore();
      T(g, s.u > 0.4 ? 'LOCKED' : '', 1250, 380, '800 54px "JetBrains Mono"', '#c4231a');
    }, { shake: 0.006 }); },
  blood_trail(s) { corrDay(); ST.blood = true;
    move(s, [10, 0.6, CZ + 0.6], [6, 0.9, CZ + 0.6], [[4, 0, CZ - 0.5], [0.3, 0.6, CZ - 1.2]], [46, 42], 0.004);
  },
  // DAY 5
  cans_rattle(s) { corrDay(); ST.mood = 'dawn'; ST.cans = true; ST.cansShake = 1; ST.blood = true;
    move(s, [0.3, 0.5, CZ + 0.9], [0.6, 0.5, CZ + 0.85], [[2.2, 0.7, CZ - 0.2], [2.3, 0.75, CZ - 0.2]], [48, 44], 0.004);
    const rx = 6.2 - s.tl * 0.45; raiders[0].set({ ...walk(s.tl * 0.45, sgn(screenSide([rx, 0, CZ], [-1, 0]))), mask: '#3b3f45' }, [rx, 0, CZ + 0.1], camera);
  },
  wire_door(s) { corrDay(); ST.mood = 'dawn'; ST.cans = true; ST.blood = true;
    move(s, [2.8, 1.6, CZ + 1.0], [2.5, 1.6, CZ + 0.9], [0.4, 1.3, CZ - 0.9], [44, 40], 0.003);
    wire.set({ ...stand({ facing: -1, look: [-1, 0.1], handR: [0.25, 0.9] }), bat: true }, r14At(0.55), camera, true);
    raiders[0].set(stand({ facing: -1 }), r14At(1.6), camera);
  },
  door_kick(s) { ST.mood = 'dawn'; ST.doorKick = true;
    setCam([-1.5, 1.5, 1.8], [2.6, 1.1, -0.8], 52, s.t, Math.sin(s.t * 9) > 0.6 ? 0.03 : 0.006);
    ME.set({ ...stand({ facing: 1, eyes: 'wide', look: [1, 0] }), redLine: rl(s), lean: -0.15, hip: [0, 0.9] }, [1.6, 0, -2.9], camera, true);
  },
  ledge_escape(s) { street('morning');
    move(s, P(-5, 9, 2), P(-4, 10.5, 1), [P(-1, LEDGE_Y + 0.8, -9.8), P(-1, LEDGE_Y + 0.9, -9.8)], [44, 38], 0.004);
    ME.set({ ...stand({ facing: 1, eyes: 'wide', look: [0, -0.8], handL: [-0.4, 1.4], handR: [0.4, 1.45] }), redLine: rl(s) }, P(-1, LEDGE_Y + 0.09, -9.68), camera, true);
  },
  crash_below(s) { corrDay(); ST.mood = 'dawn';
    ST.corrLamp = 0.25; setCam([11.4, 0.75, CZ + 0.6], [4, 0.6, CZ], 50, s.t, 0.03);
    dogAt({ dark: true, mode: 'walk', step: s.tl * 16, f: -1, growl: true }, [9.5 - s.u * 6, 0, CZ + 0.1], 1.1);
    return { tint: 0.8 };
  },
  men_chase(s) { corrDay(); ST.mood = 'dawn';
    setCam([-2, 1.3, CZ + 1.0], [6, 1.0, CZ], 48, s.t, 0.01);
    raiders.slice(0, 2).forEach((r, i) => r.set({ ...run(s.tl * 14 + i, sgn(screenSide([0, 0, CZ], [1, 0]))), mask: '#3b3f45' }, [2.2 + s.tl * 4 - i * 1.4, 0, CZ + (i ? 0.4 : -0.2)], camera, true));
  },
  shuffle_ledge(s) { street('morning');
    move(s, P(-2, 4, -6), P(-1, 4.5, -6.5), [P(1, LEDGE_Y + 1, -9.8), P(2.5, LEDGE_Y + 1, -9.8)], [40, 36], 0.004);
    const x = 0 + s.tl * 0.3;
    ME.set({ ...stand({ facing: 0, eyes: 'closed', handL: [-0.55, 1.45], handR: [0.55, 1.45] }), footL: [-0.2 + 0.05 * Math.sin(s.t * 3), 0.02], redLine: rl(s) }, P(x, LEDGE_Y + 0.09, -9.68), camera, true);
  },
  room_torn(s) { ST.mood = 'dawn'; ST.mess = true; ST.door = -1.2; ST.pole = false;
    move(s, [2.6, 1.6, 2.4], [2.2, 1.6, 2.0], [-1.5, 0.9, -1.5], [50, 46]);
    raiders.slice(0, 2).forEach((r, i) => r.set({ ...crouch({ facing: i ? 1 : -1, handR: [0.5 * (i ? 1 : -1), 0.2 + 0.15 * Math.sin(s.t * 8 + i)] }), mask: '#3b3f45' }, [-2.6 + i * 2.2, 0, -0.6 + i * 0.4], camera, true));
  },
  bracelet_read(s) { ST.mood = 'dawn'; ST.mess = true; ST.door = -1.2; ST.pole = false;
    move(s, [1.4, 1.6, 1.6], [1.1, 1.6, 1.3], [-0.9, 1.2, -0.6], [46, 42]);
    wire.set({ ...stand({ facing: -1, look: [-0.3, 0.3], handL: [-0.25, 1.35], handR: [0.25, 0.9] }), bat: true }, [-0.9, 0, -0.6], camera, true);
  },
  wire_name(s) { ST.mood = 'dawn'; ST.mess = true; ST.door = -1.2; ST.pole = false;
    move(s, [0.5, 1.7, 1.0], [0.4, 1.7, 0.8], [-0.9, 1.6, -0.6], [36, 32], 0.003);
    wire.set({ ...stand({ facing: 1, look: [1, 0], handL: [-0.25, 1.35], handR: [0.25, 0.9] }), bat: true }, [-0.9, 0, -0.6], camera, true);
  },
  numb_fingers(s) { street('day');
    move(s, P(5.5, LEDGE_Y + 1.6, -6.0), P(5.2, LEDGE_Y + 1.6, -6.4), P(3.0, LEDGE_Y + 1.1, -9.8), [38, 34], 0.003);
    ME.set({ ...stand({ facing: 0, eyes: 'half', handL: [-0.55, 1.45], handR: [0.55, 1.45] }), redLine: rl(s) }, P(3.0, LEDGE_Y + 0.09, -9.68), camera, true);
  },
  line_stops(s) { return ins(s, g => legArt(g, { red: 0.64, open: false, pen: 0.64, penLabel: 'DAY 5: SAME' }), { mood: 'night', tint: 0.8 }); },
  // DAY 6
  must_leave(s) { ST.mood = 'morning'; ST.mess = true; ST.door = -1.2; ST.pole = false;
    move(s, [2.8, 1.5, 2.2], [2.4, 1.5, 1.8], [-0.6, 1.0, -1.2], [46, 40]);
    ME.set({ ...stand({ facing: 0, eyes: 'half', look: [-0.6, -0.4] }), redLine: 0.64, stick: null }, [-0.6, 0, -0.9], camera, true);
  },
  lost_property(s) { corrDay();
    move(s, [8.6, 1.5, CZ + 0.9], [8.9, 1.45, CZ + 0.8], [12.2, 1.0, CZ + 0.3], [48, 46]);
    ME.set({ ...stand({ facing: 1, look: [0.6, -0.4], handR: [0.5, 0.5], handL: [0.3, 0.9] }) }, [12.0, 0, CZ + 0.1], camera, true);
  },
  walk_out(s) { street('morning'); ST.sunDir = [0.6, 0.45, 0.9];
    const z = -7.5 + s.tl * 0.7;
    setCam(P(2.8, 1.6, z + 4.6), P(0.9, 1.05, z), 46, s.t, 0.004);
    limp(ME, P(0.75, 0, -7.5), [0, 1], s.tl * 0.7, { stick: 'broom' });
  },
  streets(s) { street('day');
    move(s, P(-40, 2.2, 25.5), P(-33, 2.2, 26), [P(-12, 1.5, 30), P(-4, 1.5, 30)], [50, 48], 0.004);
    limp(ME, P(-30, 0.15, 31.3), [1, 0], s.tl * 0.6, { stick: 'broom' });
  },
  dog_pack(s) { street('day');
    move(s, P(-46.5, 1.5, 31.8), P(-46.0, 1.45, 31.4), [P(-41.5, 0.8, 27.6), P(-41, 0.75, 27.4)], [46, 42], 0.004);
    pack.forEach((d, i) => d.set({ plain: true, col: ['#6a4e33', '#3a3530', '#8a6a44', '#5a5a52'][i], f: -1, mode: i === 1 ? 'creep' : 'stand', growl: i < 2, step: s.t * 2 }, P(-39.6 + i * 0.95, 0, 26.2 + (i % 2) * 1.1), 0.9));
    ME.set({ ...stand({ facing: 1, eyes: 'wide', look: [1, 0] }), stick: 'broom' }, P(-44, 0, 28.6), camera, true);
  },
  dont_run(s) { street('day');
    setCam(P(-41.2, 1.35, 33.4), P(-41.4, 0.85, 27.4), 50, s.t, 0.005);
    const thr = s.u > 0.5, k = clamp((s.u - 0.5) / 0.22), sx = -44 - s.u * 0.6;
    ME.set({ ...stand({ facing: 1, look: [1, 0.2], handR: thr ? [0.5, 1.55 - 0.3 * k] : [0.35, 0.9] }), stick: 'broom', lean: -0.08 }, P(sx, 0, 28.6), camera, true);
    if (thr) ST.bar = P(lerp(sx + 0.4, -31, k), lerp(1.5, 0.03, k) + 3 * Math.sin(Math.PI * k), lerp(28.6, 25.4, k));
    pack.forEach((d, i) => d.set({ plain: true, col: ['#6a4e33', '#3a3530', '#8a6a44', '#5a5a52'][i], f: thr ? 1 : -1, mode: thr ? 'walk' : 'stand', step: s.t * 9 }, P(-39.6 + i * 0.95 + (thr ? (s.u - 0.5) * 9 : 0), 0, 26.2 + (i % 2) * 1.1), 0.9));
  },
  no_lighter(s) { street('dusk');
    move(s, P(-21.5, 1.5, 20), P(-22, 1.45, 19.6), P(-25.5, 0.9, 17), [46, 42]);
    ME.set({ ...stand({ facing: -1, look: [-0.3, -0.5], handL: [-0.35, 0.95], handR: [0.35, 0.95] }) }, P(-25.2, 0, 17.3), camera, true);
  },
  battery(s) { return ins(s, g => { bg(g, 'asphalt');
      R(g, 220, 300, 320, 620, '#2b2b2f', 40, 10); for (let i = 0; i < 12; i++) R(g, 270 + (i % 3) * 80, 380 + Math.floor(i / 3) * 110, 60, 60, '#5a5a62', 30, 4);
      const k = eio(clamp(s.u / 0.5)); R(g, 700 + k * 200, 460, 360, 120, '#d8b13a', 20, 8); R(g, 700 + k * 200, 460, 120, 120, '#2b2b2f', 20, 8); T(g, 'AA', 980 + k * 200, 520, '900 50px Montserrat');
      if (s.u > 0.45) { R(g, 1200, 700, 420, 110, '#c9cdd0', 10, 6); g.fillStyle = '#e8e2d0'; g.fillRect(1206, 706, 408, 50); T(g, 'GUM', 1410, 760, '900 34px Montserrat', '#1d6fa8'); } }); },
  wrapper_cut(s) { return ins(s, g => { bg(g, 'asphalt');
      const pinch = eio(clamp(s.u / 0.6));
      g.fillStyle = '#d9dde2'; g.strokeStyle = ink; g.lineWidth = 8; g.beginPath(); g.moveTo(400, 420); g.lineTo(1400, 420); g.lineTo(1400, 680); g.lineTo(400, 680); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#3d3f42'; g.beginPath(); g.moveTo(820, 420); g.quadraticCurveTo(900, 420 + 120 * pinch, 980, 420); g.fill(); g.beginPath(); g.moveTo(820, 680); g.quadraticCurveTo(900, 680 - 120 * pinch, 980, 680); g.fill();
      T(g, 'THIN IN THE MIDDLE', 900, 260, '800 54px "JetBrains Mono"', '#fff'); }); },
  wrapper_flame(s) { return ins(s, g => { bg(g, 'dark');
      R(g, 560, 470, 680, 160, '#d8b13a', 24, 8); R(g, 560, 470, 200, 160, '#2b2b2f', 24, 8);
      g.strokeStyle = '#d9dde2'; g.lineWidth = 26; g.beginPath(); g.moveTo(540, 550); g.quadraticCurveTo(420, 300, 900, 300); g.quadraticCurveTo(1380, 300, 1260, 550); g.stroke();
      const hot = clamp(s.u * 2); g.strokeStyle = `rgb(255,${180 - 120 * hot},${60 - 60 * hot})`; g.lineWidth = 12; g.beginPath(); g.moveTo(860, 300); g.lineTo(940, 300); g.stroke();
      if (s.u > 0.5) { const f = 1 + 0.2 * Math.sin(s.t * 20); g.fillStyle = '#ff8a1a'; g.beginPath(); g.ellipse(900, 230, 40 * f, 90 * f, 0, 0, 7); g.fill(); g.fillStyle = '#ffe08a'; g.beginPath(); g.ellipse(900, 250, 18 * f, 50 * f, 0, 0, 7); g.fill(); } }, { mood: 'night' }); },
  gel_gauze(s) { return ins(s, g => { bg(g, 'steel');
      R(g, 1220, 260, 220, 420, '#d9eef5', 50, 8); T(g, 'HAND GEL', 1330, 380, '900 30px Montserrat', '#1d6fa8'); T(g, '70% ALCOHOL', 1330, 430, '800 22px "JetBrains Mono"');
      R(g, 480, 520, 520, 260, '#f4f1e8', 30, 8);
      const f = 0.8 + 0.3 * Math.sin(s.t * 14) + 0.6 * clamp(s.u * 2);
      g.fillStyle = 'rgba(255,140,30,0.9)'; g.beginPath(); g.ellipse(740, 470 - 60 * f, 200 * f, 200 * f, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,230,140,0.95)'; g.beginPath(); g.ellipse(740, 500 - 30 * f, 90 * f, 120 * f, 0, 0, 7); g.fill(); }, { mood: 'night' }); },
  bin_hide(s) { street('night'); ST.fire = P(-26, -0.25, 16.5);
    move(s, P(-22.1, 1.7, 19.8), P(-22.5, 1.6, 19.4), P(-25.7, 0.7, 16.1), [46, 42], 0.004);
    ME.set({ ...floorSit({ facing: -1, eyes: 'half', look: [-1, 0], handL: [-0.45, 0.6], handR: [-0.4, 0.55] }) }, P(-25.1, 0, 15.5), camera, true);
    return { tint: 0.95 };
  },
  boil_can(s) { return ins(s, g => { bg(g, 'dark');
      for (let i = 0; i < 5; i++) { const f = 1 + 0.2 * Math.sin(s.t * 12 + i); g.fillStyle = i % 2 ? '#ff8a1a' : '#ffb43a'; g.beginPath(); g.ellipse(560 + i * 170, 900, 110 * f, 220 * f, 0, 0, 7); g.fill(); }
      R(g, 640, 240, 520, 520, '#b9bec2', 20, 10); R(g, 660, 260, 480, 80, '#7fb2c4', 10, 0);
      g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 8; i++) { const y = 330 - ((s.t * 60 + i * 40) % 160); g.beginPath(); g.arc(700 + i * 55, y, 10, 0, 7); g.fill(); }
      T(g, '1:00', 1450, 220, '800 80px "JetBrains Mono"', '#ffd23a'); }, { mood: 'night' }); },
  ambulance(s) { street('night'); ST.fire = P(-26, -0.25, 16.5); ST.foil = true;
    move(s, P(-30.9, 2.25, 14.6), P(-30.8, 2.15, 14.9), P(-30.1, 1.0, 18.0), [44, 40], 0.003);
    const yaw = Math.PI / 2 + 0.15, c = Math.cos(0.15), sn = Math.sin(0.15), sx = -0.25, sz = -1.35; // stretcher (amb local) -> world
    lying(ME, stand({ eyes: 'closed' }), P(-30 + sx * c + sz * sn, 1.025, 19 - sx * sn + sz * c), true, yaw);
    return { tint: 0.85 };
  },
  footsteps(s) { street('night');
    setCam(P(-34, 0.5, 14), P(-30, 0.6, 18), 44, s.t, 0.003);
    dogAt({ dark: true, mode: 'walk', step: s.tl * 4, f: 1 }, P(-34 + s.tl * 0.8, 0, 16 - s.tl * 0.3), 1);
    return { tint: 0.7 };
  },
  stop_when(s) { street('night');
    move(s, P(-30.3, 1.6, 14.4), P(-30.2, 1.5, 14.8), P(-30.2, 1.2, 17.8), [42, 36], 0.003);
    ME.set({ ...floorSit({ facing: 0, eyes: 'wide', look: [s.u > 0.5 ? -1 : 1, 0] }) }, P(-30.0, 0.5, 17.6), camera, true);
    return { tint: 0.8 };
  },
  // DAY 7
  crank_again(s) { street('morning');
    move(s, P(-27.5, 1.5, 12.5), P(-27.8, 1.45, 12.8), P(-30.2, 1.0, 16), [46, 42]);
    ME.set({ ...floorSit({ facing: 1, look: [0.3, -0.5], handR: [0.3, 0.75], handL: [0.0, 0.72] }), handRadio: true, crankA: s.t * 12 }, P(-30.2, 0.4, 16.0), camera, true);
  },
  new_voice(s) { return ins(s, g => radioArt(g, s, { needle: lerp(0.42, 0.76, eio(clamp(s.u / 0.7))), crank: 0 }), { push: 1.1 }); },
  ford_call(s) { const o = ins(s, g => radioArt(g, s, { needle: 0.76 }), { push: 1.06 }); return { ...o, ticker: "MILLER'S FORD" }; },
  doctor_word(s) { street('morning');
    move(s, P(-28.0, 1.4, 13.3), P(-28.3, 1.4, 13.6), P(-30.2, 1.0, 16.0), [42, 38]);
    ME.set({ ...floorSit({ facing: 0, eyes: 'open', look: [0, -0.6], headTilt: 0.2, handL: [-0.4, 0.3] }) }, P(-30.2, 0.4, 16.0), camera, true);
  },
  walk_north(s) { street('noon'); ST.sunAt = P(-53, 0, 31); ST.sunDir = [0.8, 0.55, -0.4]; ST.span = 9;
    move(s, P(-45, 3.6, 32.4), P(-48, 3.8, 32.5), [P(-52, 0.4, 30.4), P(-56, 0.4, 30.4)], [46, 44], 0.003);
    walker(ME, P(-50, 0.15, 31.4), [-1, 0], s.tl * 0.8, { stick: 'broom', handR: [-0.38, 1.0] });
    return { ticker: 'NOON: SHADOW POINTS NORTH' };
  },
  followed(s) { street('day');
    move(s, P(-70, 1.5, 32.6), P(-74, 1.5, 32.6), [P(-60, 1, 30.2), P(-64, 1, 30.2)], [46, 44], 0.004);
    walker(ME, P(-64, 0.15, 31.4), [-1, 0], s.tl * 0.8, { stick: 'broom', hires: true });
    dogAt({ dark: true, mode: 'walk', step: s.tl * 6, f: -1 }, P(-56 - s.tl * 0.8, 0.15, 31.6), 1);
  },
  camper(s) { street('day');
    move(s, P(-56.5, 1.6, 26.2), P(-57.0, 1.55, 25.8), [P(-61.2, 1.2, 21.5), P(-61, 1.1, 21.8)], [48, 44]);
    ME.set({ ...stand({ facing: -1, eyes: 'happy', look: [-0.2, -0.3], handL: [-0.25, 1.1], handR: [0.1, 1.0] }), stick: null }, P(-59.4, 0, 22.9), camera, true);
  },
  lure(s) { street('dusk');
    move(s, P(-80.6, 1.5, 31.6), P(-80.8, 1.35, 31.0), [P(-85.5, 0.6, 27.6), P(-85, 0.6, 27.6)], [46, 42]);
    const k = clamp((s.u - 0.55) / 0.2);
    ME.set({ ...floorSit({ facing: 1, eyes: 'half', look: [0.8, -0.9], headTilt: 0.35, handL: s.u > 0.5 ? [lerp(-0.3, -0.75, k), lerp(0.5, 1.0, Math.sin(Math.PI * k))] : [-0.3, 0.5] }) }, P(-84, 0, 28), camera, true);
    ST.hotdogs = [s.u < 0.55 ? [...P(-83.8, 0.5, 28.1), 0] : [...P(lerp(-84.5, -87.4, k), 0.05 + 1.2 * Math.sin(Math.PI * k), lerp(28, 27.6, k)), k * 6]];
    dogAt({ mode: 'stand', f: 1, dark: s.u < 0.4 }, P(-91.5, 0, 27.2), 1);
  },
  closer(s) { street('dusk');
    setCam(P(-86, 0.6, 31), P(-87, 0.6, 27.5), 40, s.t, 0.003); ST.hotdogs = [[...P(-87.4, 0.03, 27.6), 1]];
    ME.set({ ...floorSit({ facing: 1, eyes: 'half', look: [1, -0.6] }) }, P(-84, 0, 28), camera, true);
    dogAt({ mode: 'creep', step: s.tl * 3, f: 1, ears: 0.3 }, P(-91 + s.u * 4, 0, 27.2), 1);
  },
  breath(s) { street('dusk');
    move(s, P(-83.6, 1.0, 30.6), P(-83.8, 0.95, 30.3), P(-84.7, 0.85, 27.8), [38, 32], 0.002);
    ME.set({ ...floorSit({ facing: 1, eyes: 'wide', look: [0.4, 0] }) }, P(-84, 0, 28), camera, true);
    dogAt({ mode: 'stand', f: 1, tongue: true, head: 0.3 }, P(-85.5, 0, 27.5), 1);
  },
  wolf_dog(s) { street('dusk');
    move(s, P(-86.6, 0.8, 30.5), P(-86.4, 0.9, 30.0), P(-86.4, 0.9, 27.4), [40, 34], 0.003);
    dogAt({ mode: 'stand', f: 1, tongue: s.u > 0.5 }, P(-86.4, 0, 27.4), 1.1);
  },
  tag(s) { return ins(s, g => { bg(g, 'dark');
      g.fillStyle = '#b5793f'; g.fillRect(0, 0, IW, 520); g.fillStyle = '#1c1714'; g.fillRect(0, 0, IW, 200); g.strokeStyle = '#8a5a2c'; g.lineWidth = 6; for (let i = 0; i < 90; i++) { const x = (i * 97) % IW, y = (i * 53) % 500; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20, y + 50); g.stroke(); }
      g.fillStyle = '#b02a20'; g.fillRect(0, 440, IW, 120); g.strokeStyle = ink; g.lineWidth = 8; g.strokeRect(-10, 440, IW + 20, 120);
      g.save(); g.translate(900, 380 + 10 * Math.sin(s.t * 2)); g.rotate(0.06 * Math.sin(s.t * 1.5));
      g.fillStyle = '#d8b13a'; g.beginPath(); g.arc(0, 260, 230, 0, 7); g.fill(); g.lineWidth = 12; g.stroke(); g.fillStyle = '#e8c860'; g.beginPath(); g.arc(-40, 220, 150, 0, 7); g.globalAlpha = 0.3; g.fill(); g.globalAlpha = 1;
      g.beginPath(); g.arc(0, 50, 30, 0, 7); g.lineWidth = 10; g.stroke();
      T(g, 'BISCUIT', 0, 270, '900 96px Montserrat'); g.restore(); }, { mood: 'dusk' }); },
  day1_shadow(s) { corrNight(); ST.corrLamp = 0.15; ST.torch = [[0.5, 1.4, CZ + 0.5], [lerp(6.5, 5, s.u), 0.7, CZ - 0.35]];
    move(s, [0.8, 1.3, CZ + 1.1], [1.0, 1.3, CZ + 1.1], [5.5, 0.9, CZ - 0.4], [48, 46], 0.005);
    dogAt({ dark: true, mode: 'creep', f: -1, step: s.tl * 4, growl: true }, [lerp(6.5, 5, s.u), 0, CZ + 0.2], 1.2);
    return { tint: 0.6, flash: 1 };
  },
  biscuit_laugh(s) { street('dusk');
    move(s, P(-82.5, 1.2, 31), P(-82.8, 1.2, 30.6), P(-84.5, 0.7, 28), [40, 36]);
    ME.set({ ...floorSit({ facing: 1, eyes: 'happy', lean: -0.25 + 0.05 * Math.sin(s.t * 14), headTilt: -0.2 }) }, P(-84, 0, 28), camera, true);
    dogAt({ mode: 'sit', f: -1, tongue: true, tail: 0.6 + 0.2 * Math.sin(s.t * 12) }, P(-85.6, 0, 27.6), 1);
  },
  last_dog(s) { street('night'); ST.fire = P(-81.6, -0.25, 26.2);
    move(s, P(-81.2, 1.35, 31.2), P(-81.5, 1.3, 30.8), P(-83.6, 0.35, 27.6), [44, 40], 0.003);
    lying(ME, { ...stand({ eyes: 'closed' }), facing: 0 }, P(-82.9, 0.05, 28.3), true);
    dogAt({ mode: 'lie', f: -1 }, P(-83.7, 0, 27.3), 1);
    return { tint: 1 };
  },
  // DAY 8
  cap_store(s) { street('day'); // inside the gutted sports shop, pushing in on the last cap on its hook
    move(s, P(11.0, 1.65, 34.2), P(11.8, 1.75, 36.6), [P(12.2, 1.6, 39.2), P(12.35, 1.78, 39.2)], [52, 34], 0.003, smooth);
  },
  cap_on(s) { street('day'); ST.cap = false; ST.sunDir = [0.3, 0.8, -0.55];
    move(s, P(12.0, 1.9, 28.9), P(12.1, 1.9, 29.3), P(12.3, 1.95, 32.5), [46, 42], 0.003);
    ME.set({ ...stand({ facing: 0, eyes: 'half', look: [0, 0.1], handR: [0.2, 1.75] }), stick: null }, P(12.3, 0, 32.0), camera, true);
    dogAt({ mode: 'sit', f: -1 }, P(13.4, 0, 31.8), 1);
  },
  engines_close(s) { street('day'); const k = s.u;
    ST.trucks = [[P(30 - k * 14, 0, 25), -Math.PI / 2], [P(40 - k * 14, 0, 26.5), -Math.PI / 2]];
    setCam(P(10, 3.5, 31.5), P(30 - k * 14, 1, 25), 40, s.t, 0.004);
  },
  wire_shout(s) { street('day'); ST.trucks = [[P(16, 0, 25), -Math.PI / 2]];
    move(s, P(10.5, 2.8, 29.5), P(11, 2.8, 29), P(16.5, 2.4, 25), [36, 30], 0.004);
    wire.set({ ...stand({ facing: -1, look: [-1, 0.2], handL: [-0.3, 1.5], handR: [0.25, 0.9] }), bat: true }, P(17.2, 1.2, 25), camera, true);
  },
  storm_drain(s) { ST.set = 'drain'; ST.mood = 'day';
    move(s, [3.6, 1.5, DZ + 0.85], [2.9, 1.45, DZ + 0.7], [0, 1.25, DZ - 0.2], [50, 46], 0.004);
    ME.set({ ...stand({ facing: 0, eyes: 'wide', look: [0, 0.6], handL: [-0.35, 1.05], handR: [0.35, 1.05] }), hip: [0, 0.93] }, [0.5, 0, DZ + 0.15], camera, true);
    dogAt({ mode: s.u < 0.5 ? 'walk' : 'sit', step: s.tl * 6, f: 1 }, [lerp(-3.2, -0.7, eout(s.u * 2)), 1.0, DZ - 0.95], 1);
  },
  growl_start(s) { ST.set = 'drain'; ST.mood = 'day';
    move(s, [0.9, 1.3, DZ + 1.0], [0.7, 1.3, DZ + 0.9], [-0.6, 1.45, DZ - 0.95], [44, 40], 0.002);
    dogAt({ mode: 'sit', f: 1, growl: s.u > 0.25 }, [-0.7, 1.0, DZ - 0.95], 1);
  },
  hand_muzzle(s) { ST.set = 'drain'; ST.mood = 'day';
    move(s, [-2.7, 1.55, DZ + 0.85], [-2.6, 1.5, DZ + 0.8], [0.1, 1.3, DZ - 0.3], [48, 46], 0.002);
    const at = [0.55, 0, DZ + 0.1], mz = toward(at, [-0.15, 1.42, DZ - 0.9]);
    ME.set({ ...stand({ facing: sgn(mz[0]), eyes: 'open', look: [sgn(mz[0]), 0.2], handL: mz, handR: [0.25 * sgn(mz[0]), 1.0] }), armBendL: -sgn(mz[0]) }, at, camera, true);
    const dp = [-0.7, 1.0, DZ - 0.95]; dogAt({ mode: 'sit', f: faceTo(dp, at), growl: s.u < 0.3, ears: 0 }, dp, 1);
  },
  boots_over(s) { ST.set = 'drain'; ST.mood = 'day'; ST.boots = lerp(-2.4, 2.4, s.u);
    setCam([2.4, 1.2, DZ + 0.3], [0, 2.4, DZ], 50, s.t, 0.002);
    return { tint: 0.9 };
  },
  trucks_fade(s) { street('day'); const k = s.u;
    ST.trucks = [[P(4 - k * 25, 0, 25), -Math.PI / 2], [P(12 - k * 25, 0, 26.5), -Math.PI / 2]];
    move(s, P(14, 0.4, 25.4), P(14, 0.4, 25.4), [P(0, 1, 25.5), P(-20, 1, 25.5)], [40, 36], 0.003);
  },
  rain_catch(s) { street('night'); ST.rain = true; ST.rig = true;
    move(s, P(-51.0, 1.9, 24.6), P(-51.4, 1.8, 24.2), P(-54.4, 1.1, 20.4), [48, 44], 0.004);
    const at = P(-53.0, 0, 21.3), cl = toward(at, P(-53.35, 1.8, 20.6));
    ME.set({ ...stand({ facing: sgn(cl[0]), look: [sgn(cl[0]), 0.5], handR: cl, handL: [cl[0] * 0.6, 1.5] }) }, at, camera, true);
    dogAt({ mode: 'lie', f: 1 }, P(-55.9, 0, 21.1), 0.9);
    return { tint: 1 };
  },
  // DAY 9
  river(s) { riv('dusk'); ST.fordLit = 1; ST.barrel = true;
    move(s, Q(-7.0, 2.3, -31.5), Q(-6.6, 2.5, -31), [Q(-3.5, 1, -10), Q(-3, 3, 30)], [48, 44], 0.003);
    ME.set({ ...stand({ facing: 0, look: [0, 0.3] }), stick: 'broom' }, Q(-4, 0.3, -26), camera, true);
    dogAt({ mode: 'sit', f: 1 }, Q(-5.6, 0.3, -25.6), 1);
  },
  checkpoint(s) { riv('dusk'); ST.barrel = true;
    move(s, Q(28, 4.6, -30), Q(30, 4.8, -28), Q(39, 5.0, -15), [36, 30], 0.003);
    raiders.slice(0, 4).forEach((r, i) => r.set({ ...stand({ facing: i % 2 ? 1 : -1, handR: [0.3, 0.8] }), bat: i === 1 }, Q(37 + i * 1.4, 4.3, -15 - (i % 2) * 1.5), camera, i < 2));
  },
  no_bridge(s) { riv('dusk'); ST.barrel = true;
    move(s, Q(-8, 1.8, -31), Q(-8.3, 1.8, -30.6), Q(10, 2.5, -16), [48, 46]);
    ME.set({ ...stand({ facing: -1, eyes: 'half', look: [-1, 0] }), stick: 'broom' }, Q(-4, 0.3, -26), camera, true);
  },
  too_wide(s) { riv('dusk'); ST.fordLit = 1;
    move(s, Q(-4, 1.0, -22.5), Q(-4, 1.1, -22.0), [Q(-4, 0, 0), Q(-4, 1, 20)], [50, 46], 0.003);
  },
  jugs(s) { riv('dusk');
    move(s, Q(-9.4, 1.8, -25.0), Q(-9.9, 1.7, -25.6), [Q(-12, 0.8, -28.8), Q(-12.2, 0.8, -28.8)], [46, 42]);
    ME.set({ ...crouch({ facing: -1, handR: [-0.55, 0.32], handL: [-0.4, 0.4] }) }, Q(-11.2, 0.3, -28.3), camera, true);
  },
  door_raft(s) { riv('dusk'); ST.raft = [Q(-6, 0.3, -23.5), 0.3];
    move(s, Q(-3.3, 1.9, -21.2), Q(-3.6, 1.8, -21.5), Q(-5.8, 0.75, -23.8), [46, 42]);
    ME.set({ ...crouch({ facing: -1, handR: [-0.55, 0.3 + 0.05 * Math.sin(s.t * 6)], handL: [-0.4, 0.35] }) }, Q(-5.2, 0.3, -24.4), camera, true);
  },
  test_float(s) { riv('dusk'); ST.raft = [Q(-6, -0.02 + 0.03 * Math.sin(s.t * 2) - 0.05 * eout(s.u * 3), -16.5), 0.2];
    move(s, Q(-1.5, 1.8, -21.5), Q(-1.8, 1.7, -21), Q(-6, 0.5, -16.5), [44, 40]);
    ME.set({ ...floorSit({ facing: 0, eyes: s.u > 0.5 ? 'happy' : 'wide' }) }, Q(-6, 0.32 + 0.03 * Math.sin(s.t * 2) - 0.05 * eout(s.u * 3), -16.5), camera, true);
  },
  current_trick(s) { riv('night'); ST.fordLit = 1; ST.barrel = true; const x = -10 + s.u * 9, z = -14 + s.u * 12;
    ST.raft = [Q(x, 0.05, z), 0.6];
    move(s, Q(x - 5, 4.5, z - 7), Q(x - 4.5, 4.2, z - 6), [Q(x + 1, 0.5, z + 4), Q(x + 1, 0.5, z + 5)], [46, 44], 0.003);
    ME.set({ ...floorSit({ facing: 1, handR: [0.5, 0.5 + 0.2 * Math.sin(s.t * 3)] }), stick: 'broom' }, Q(x, 0.32, z), camera, true);
    return { arrow: 1 };
  },
  biscuit_swims(s) { riv('night'); ST.fordLit = 1; ST.barrel = true;
    move(s, Q(-2.5, 0.6, -6), Q(-2.2, 0.6, -5.5), Q(-0.5, 0.2, -2), [36, 32], 0.003);
    ST.raft = [Q(-1.5, 0.05, -1.5), 0.6];
    dogAt({ mode: 'swim', f: 1 }, Q(0.4, 0.0, -2.2), 1);
  },
  flashlight(s) { riv('night'); ST.barrel = true; ST.fordLit = 1; const bx = lerp(20, -2, s.u);
    ST.beam = Q(bx, 0, -1); ST.raft = [Q(0, 0.05, 0), 0.6];
    move(s, Q(-6, 3, -8), Q(-6, 3.2, -8.5), Q(0, 0.3, 0), [42, 40], 0.003);
    lying(ME, { ...stand({ eyes: 'wide' }), facing: 0 }, Q(0.4, 0.4, 0), true);
    return { tint: 0.9 };
  },
  raider_water(s) { riv('night'); ST.barrel = true; ST.beam = Q(2, 0, -1);
    move(s, Q(33, 5.6, -10), Q(34, 5.5, -9.5), Q(37.5, 5.4, -6), [34, 30], 0.003);
    raiders[0].set({ ...stand({ facing: -1, look: [-1, -0.3], handL: [-0.6, 1.35], handR: [-0.4, 1.2] }), mask: '#3b3f45' }, Q(38, 4.3, -6), camera, true);
  },
  raider_dog(s) { riv('night'); ST.barrel = true; ST.beam = Q(lerp(1, 4, s.u), 0, -0.5);
    move(s, Q(33, 5.6, -10), Q(33, 5.6, -10.5), Q(38, 5.3, -6.5), [36, 34], 0.003);
    raiders[0].set({ ...stand({ facing: -1, look: [-1, -0.3], handR: [-0.4, 1.2] }), mask: '#3b3f45' }, Q(38, 4.3, -6), camera, true);
    raiders[1].set({ ...stand({ facing: 1, eyes: 'half', handR: [0.5, 1.2 + 0.1 * Math.sin(s.t * 6)] }), mask: '#3b3f45' }, Q(39.5, 4.3, -7.5), camera, true);
  },
  far_bank(s) { riv('night'); ST.fordLit = 1; ST.raft = [Q(2, 0.05, 19), 0.9];
    move(s, Q(6, 1.5, 15), Q(5.5, 1.4, 15.5), Q(3, 0.6, 22), [42, 38], 0.003);
    ME.set({ ...stand({ facing: -1, eyes: 'half', handL: [-0.3, 0.8 + 0.1 * Math.sin(s.t * 10)], handR: [-0.2, 0.75 - 0.1 * Math.sin(s.t * 10)] }), lean: 0.3 }, Q(3, 0.3, 22.5), camera, true);
    dogAt({ mode: 'stand', f: 1 }, Q(4.6, 0.3, 22.2), 1);
  },
  warm_up(s) { riv('night'); ST.fordLit = 1;
    move(s, Q(6.2, 2.4, 23.6), Q(5.8, 2.2, 23.5), Q(2.9, 0.4, 26.3), [46, 42], 0.003);
    lying(ME, { ...stand({ eyes: 'closed' }) }, Q(3.5, 0.35, 26), true);
    dogAt({ mode: 'lie', f: -1 }, Q(2.2, 0.3, 26.8), 1);
    return { tint: 0.85 };
  },
  // DAY 10 — an apartment block down the street from Miller's Ford
  apartment_stairs(s) { riv('dawn'); ST.sunAt = STAIR;
    move(s, SW(1.3, 0.9, -3.1), SW(1.2, 1.0, -3.0), [SW(-1.0, 1.4, 0.0), SW(-1.0, 1.8, 0.6)], [56, 50], 0.003);
    const z = -1.2 + s.u * 2.3, at = SW(-1.05, 0.36 + 0.6 * (z + 1.35), z);
    ME.set({ ...walk(s.u * 4, sgn(screenSide(at, [0, 1])), { lean: 0.2 }), stick: 'broom', handR: [0.38, 1.0] }, at, camera, true);
    const dz = Math.min(z + 1.1, 2.3), dp = SW(-1.05, dz < 1.35 ? 0.36 + 0.6 * (dz + 1.35) : 2.0, dz);
    dogAt({ mode: 'walk', step: s.u * 6, f: sgn(screenSide(dp, [0, 1])), head: 0.2, tongue: true }, dp, 0.95);
  },
  ford_window(s) { riv('morning'); ST.sunAt = GATE; ST.sunDir = FORD_SUN; ST.gate = 0;
    move(s, Q(54.7, 20.95, 118.3), Q(54.6, 20.9, 118.75), [Q(44, 2, 150), Q(42, 2, 150)], [64, 56], 0.003);
    fordCrowd(s, false);
    return { tint: 0.95 };
  },
  tent_roofs(s) { riv('morning'); ST.sunAt = GATE; ST.sunDir = FORD_SUN;
    move(s, WIN_OUT, WIN_OUT, [Q(34, 3, 164), Q(44, 3, 164)], [24, 22], 0.002);
    fordCrowd(s, false);
  },
  gate_open(s) { riv('morning'); ST.sunAt = GATE; ST.sunDir = FORD_SUN; ST.gate = eout(clamp((s.u - 0.1) * 2));
    move(s, WIN_OUT, WIN_OUT, Q(40.0, 2.4, 149.0), [14, 12.5], 0.002);
    fordCrowd(s, true);
  },
  hand_over(s) { riv('morning'); ST.sunAt = GATE; ST.sunDir = FORD_SUN; ST.gate = 1;
    move(s, WIN_OUT, WIN_OUT, Q(40.9, 1.2, 147.6), [6, 5.6], 0.001);
    fordCrowd(s, true, true);
  },
  everything(s) { return ins(s, g => { bg(g, 'grass'); g.save(); g.translate(-120, 0); radioArtMini(g, s); g.restore(); pillBox(g, 980, 520, 4); }, { mood: 'morning' }); },
  wire_follow(s) { riv('morning'); ST.trucks = [];
    move(s, Q(22, 6, 40), Q(22.5, 6, 41), Q(40, 5, -11), [16, 13], 0.002);
    raiders.slice(0, 3).forEach((r, i) => r.set({ ...stand({ facing: 1 }), bat: i === 0 }, Q(39 + i, 4.3, -14 - i), camera));
    wire.set({ ...stand({ facing: 1, look: [1, 0.2] }), bat: true }, Q(40, 4.3, -10), camera, true);
  },
  biscuit_hackles(s) { riv('morning'); ST.sunAt = GATE;
    move(s, Q(51.6, 19.2, 117.6), Q(51.8, 19.15, 117.7), Q(54.6, 18.95, 119.0), [44, 40], 0.003);
    const at = Q(54.3, FL, 118.85);
    dogAt({ mode: 'stand', f: sgn(screenSide(at, [0, 1])), hackles: true, growl: s.u > 0.4, ears: 0.3, head: 0.2 }, at, 1);
  },
  alone_option(s) { riv('morning'); ST.sunAt = GATE;
    move(s, Q(57.4, 19.5, 115.4), Q(57.2, 19.45, 115.7), Q(54.4, 19.2, 119.4), [46, 42], 0.003);
    const sp = Q(55.4, FL, 119.0), dp = Q(53.5, FL, 118.9), toDog = sgn(screenSide(sp, [dp[0] - sp[0], dp[2] - sp[2]]));
    ME.set({ ...stand({ facing: toDog, look: [toDog, -0.2] }), stick: 'broom' }, sp, camera, true);
    dogAt({ mode: 'sit', f: -toDog, tongue: true }, dp, 1);
  },
  choice(s) { riv('morning'); ST.sunAt = GATE; ST.sunDir = FORD_SUN; ST.gate = 1;
    move(s, Q(54.4, 20.6, 115.6), Q(54.4, 20.55, 116.0), [Q(51.5, 6, 150), Q(51, 6, 150)], [58, 54], 0.003);
    fordCrowd(s, true);
    ME.set({ ...stand({ facing: 0, look: [0, 0] }), stick: 'broom' }, Q(53.9, FL, 119.2), camera, true);
    dogAt({ mode: 'sit', f: 1 }, Q(55.0, FL, 119.1), 0.95);
    return { choice: true };
  },
  end_card(s) { return { end: true }; },
};
// Miller's Ford: guards with rifles at the gate, a line of people through the road blocks
function fordCrowd(s, check, give = false) {
  const G = [[38.4, 148.4, 0], [41.7, 148.5, 1], [45.2, 145.6, 2], [35.0, 145.4, 3]];
  const person = Q(40.6, 0.3, 147.3);
  G.forEach(([x, z, i]) => {
    const at = Q(x, 0.3, z), f = sgn(screenSide(at, [person[0] - at[0], person[2] - at[2]]));
    const takes = give && i === 1;
    militia[i].set({ ...stand({ facing: f, look: [f, 0] }), rifle: !takes, handR: takes ? [0.5 * f, 1.0] : [0.22 * f, 0.95], handL: takes ? [0.45 * f, 1.05] : [0.42 * f, 1.18] }, at, camera, i < 2);
  });
  const Qp = [[40.6, 147.3], [42.0, 141.6], [42.2, 137.6], [41.9, 135.7], [42.2, 133.8], [41.7, 131.9], [42.1, 130.0], [41.8, 128.1], [42.3, 126.3]];
  settlers.forEach((f, i) => {
    const [x, z] = Qp[i], at = Q(x + 0.05 * Math.sin(s.t * 0.7 + i), 0.3, z), toGate = sgn(screenSide(at, [0, 1]));
    if (i === 0 && give) {
      const g = Q(41.7, 0.3, 148.5), fg = sgn(screenSide(at, [g[0] - at[0], g[2] - at[2]])), k = clamp(s.u * 1.6);
      f.set(stand({ facing: fg, look: [fg, 0], handR: [(0.3 + 0.25 * k) * fg, 1.0 + 0.05 * k] }), at, camera, true);
      ST.handBag = lerp3(Q(40.6 + 0.0, 1.0, 147.3), Q(41.3, 1.25, 148.0), k);
    } else f.set(stand({ facing: i === 0 && check ? toGate : toGate, look: [toGate, 0], handL: i % 3 === 1 ? [-0.3 * toGate, 0.8] : undefined }), at, camera, i < 3);
  });
}
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function radioArtMini(g, s) {
  R(g, 330, 330, 640, 400, '#c7651e', 30, 10); g.fillStyle = '#2b2a26'; for (let y = 410; y < 690; y += 34) for (let x = 370; x < 600; x += 34) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); }
  R(g, 640, 400, 290, 110, '#e8dcae', 10, 6); g.fillStyle = '#c0392b'; g.fillRect(800, 404, 6, 100);
  g.strokeStyle = '#2b2a26'; g.lineWidth = 14; g.beginPath(); g.moveTo(330, 360); g.quadraticCurveTo(600, 140, 970, 360); g.stroke(); // strap
}
// ================= TEN DAYS DARK, 5-minute version (Rose, EMP attack, green army) =================
// Everything below is only built and used when the timeline is the 5-minute script (it has a 'rose_bed' shot).
// The v2 film renders exactly as before.
const V3 = !!byShot('rose_bed');
const V3S = {}; // v3 sets/props, filled only when V3
if (V3) {
  // ---------- ward: emergency light, fire glow through the window, muzzle flashes, the mess, Rose's chair, bag, scarf ----------
  const redFix = box(0.5, 0.12, 0.16, glow('#ff2a1a', 0), 3.6, 2.6, 3.38, ward, false);
  const redLight = new THREE.PointLight('#ff2a1a', 0, 11, 1.3); redLight.position.set(3.0, 2.4, 2.9); ward.add(redLight);
  const redLight2 = new THREE.PointLight('#ff3020', 0, 8, 1.5); redLight2.position.set(-2.5, 2.4, -0.5); ward.add(redLight2);
  const fireGlow = new THREE.PointLight('#ff8a3a', 0, 14, 1.2); fireGlow.position.set(1.6, 1.4, -5.2); ward.add(fireGlow);
  const flash = new THREE.PointLight('#fff2c8', 0, 16, 1.2); flash.position.set(2.2, 1.6, -6.5); ward.add(flash);
  const skyFire = canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#07070d'); gr.addColorStop(0.55, '#2a1210'); gr.addColorStop(1, '#5a2410');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rng(13);
    for (const [x, s] of [[180, 1], [560, 1.4], [860, 0.9]]) { const fg = g.createRadialGradient(x, h - 60, 5, x, h - 60, 220 * s); fg.addColorStop(0, 'rgba(255,150,60,0.9)'); fg.addColorStop(0.35, 'rgba(220,80,30,0.45)'); fg.addColorStop(1, 'rgba(120,30,10,0)'); g.fillStyle = fg; g.fillRect(0, 0, w, h); }
    for (let x = 0; x < w;) { const bw = 30 + r() * 70, bh = 80 + r() * 230; g.fillStyle = '#0a0607'; g.fillRect(x, h - bh, bw, bh); x += bw + 4; }
    for (const [x, s] of [[180, 1], [560, 1.4], [860, 0.9]]) { g.fillStyle = 'rgba(255,170,70,0.95)'; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * 50 * s, h - 40 - r() * 70 * s, 8 + r() * 14 * s, 18 + r() * 34 * s, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(40,30,30,0.6)'; g.beginPath(); g.ellipse(x + 30, h - 230 * s, 60 * s, 150 * s, 0.3, 0, 7); g.fill(); }
  });
  // the knocked-over table, food on the floor, water bottles, the phone
  const mess3 = new THREE.Group(); ward.add(mess3);
  { const t3 = new THREE.Group(); mess3.add(t3); box(0.8, 0.04, 0.4, std('#c9b998'), 0, 0.95, 0, t3); box(0.04, 0.9, 0.04, M.metal, 0.38, 0.47, 0, t3); box(0.4, 0.03, 0.5, M.metal, 0.38, 0.03, 0, t3);
    t3.position.set(-0.2, 0.2, -1.4); t3.rotation.set(0, 0.6, 1.45);
    const r = rng(81);
    for (let i = 0; i < 7; i++) { const b = box(0.16, 0.03, 0.11, std(['#e8c674', '#d9a441', '#f4f1e8'][i % 3]), -0.9 + r() * 1.6, 0.015, -1.6 + r() * 1.2, mess3, false); b.rotation.y = r() * 3; } // cracker packets
    for (let i = 0; i < 3; i++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 10), new THREE.MeshStandardMaterial({ color: '#bfe0ee', roughness: 0.1, transparent: true, opacity: 0.7 })); bt.rotation.z = Math.PI / 2; bt.rotation.y = i * 1.1; bt.position.set(-0.4 + i * 0.45, 0.04, -0.9 - i * 0.2); bt.castShadow = true; mess3.add(bt); box(0.05, 0.03, 0.05, std('#2f6fb3'), -0.28 + i * 0.45, 0.04, -0.9 - i * 0.2, mess3, false); }
    const ap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), std('#b8261c', { roughness: 0.4 })); ap.position.set(0.5, 0.05, -1.7); mess3.add(ap);
    const ph = box(0.08, 0.012, 0.16, std('#111', { roughness: 0.2, metalness: 0.5 }), -1.15, 0.008, -1.1, mess3, false); ph.rotation.y = 0.4;
    const ch = new THREE.Group(); mess3.add(ch); box(0.5, 0.06, 0.5, std('#3d6f7a'), 0, 0.46, 0, ch); box(0.5, 0.5, 0.06, std('#3d6f7a'), 0, 0.72, 0.25, ch); for (const [a, b] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) box(0.04, 0.46, 0.04, M.metal, a, 0.23, b, ch);
    ch.position.set(1.4, 0.25, 0.6); ch.rotation.set(1.5, 0.4, 0); }
  mess3.visible = false;
  // the visitor chair behind the bed (Rose sits here), her yellow scarf left on it, the bag under it
  const vchair = new THREE.Group(); ward.add(vchair);
  box(0.5, 0.06, 0.45, std('#3d6f7a'), 0, 0.46, 0, vchair); box(0.5, 0.5, 0.06, std('#3d6f7a'), 0, 0.72, -0.22, vchair);
  for (const [a, b] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) box(0.04, 0.46, 0.04, M.metal, a, 0.23, b, vchair);
  vchair.position.set(-2.6, 0, -3.15);
  const scarf = new THREE.Group(); vchair.add(scarf);
  box(0.12, 0.5, 0.02, std('#e8b21c', { roughness: 0.9 }), -0.12, 0.62, -0.25, scarf); box(0.1, 0.4, 0.02, std('#d9a020', { roughness: 0.9 }), 0.05, 0.66, -0.25, scarf); box(0.5, 0.03, 0.14, std('#e8b21c'), 0, 0.5, -0.05, scarf);
  const duffel = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 6, 12), std('#2c3e5c', { roughness: 0.8 })); duffel.rotation.z = Math.PI / 2; duffel.position.set(0, 0.17, 0.05); duffel.castShadow = true; vchair.add(duffel);
  box(0.4, 0.02, 0.02, std('#c9a23a'), 0, 0.34, 0.05, vchair, false);
  // a bit of corridor behind the open door: back wall, floor and a strip light, so people can run past it
  const corrBack = new THREE.Group(); ward.add(corrBack); corrBack.visible = false;
  box(0.1, WARD.H, 6, std('#b9c2bf', { roughness: 0.9 }), 6.3, WARD.H / 2, 1.2, corrBack); box(1.9, 0.05, 6, M.floor, 5.4, 0, 1.2, corrBack, false);
  box(1.9, 0.05, 6, M.ceil, 5.4, WARD.H, 1.2, corrBack, false); box(0.1, 0.9, 6, std('#7d9a96'), 6.24, 0.45, 1.2, corrBack, false);
  const corrLight = new THREE.PointLight('#e8f0ff', 0, 6, 1.5); corrLight.position.set(5.4, 2.5, 1.2); corrBack.add(corrLight);
  V3S.ward = { redFix, redLight, redLight2, fireGlow, flash, skyFire, mess3, vchair, scarf, duffel, corrBack, corrLight };

  // ---------- outside: the occupied city (fire barrels, burning windows, stopped cars, bunkers, X doors, a loading dock) ----------
  const army = new THREE.Group(); outside.add(army); army.visible = false;
  const OLIVE = std('#4b5a3a', { roughness: 0.75 }), OLIVE2 = std('#3e4b30', { roughness: 0.8 }), TRACK = std('#22231f', { roughness: 0.9 });
  const sandM3 = [std('#b7a27a', { roughness: 1 }), std('#a8946d', { roughness: 1 })];
  function sandRing(parent, at, rad, gapA = 1.2, rows = 3) {
    const g = new THREE.Group(); parent.add(g); g.position.set(...at);
    for (let row = 0; row < rows; row++) { const n = Math.round(2 * Math.PI * rad / 0.6); for (let k = 0; k < n; k++) { const a = (k + (row % 2) * 0.5) / n * Math.PI * 2; if (Math.abs(((a - gapA + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.55) continue;
      const sb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), sandM3[(k + row) % 2]); sb.scale.set(1.3, 0.5, 0.8); sb.rotation.y = -a; sb.position.set(Math.cos(a) * rad, 0.16 + row * 0.3, Math.sin(a) * rad); sb.castShadow = true; g.add(sb); } }
    const mg = new THREE.Group(); g.add(mg); box(0.08, 0.08, 1.1, std('#1c1d1f', { metalness: 0.6 }), 0, 1.05, 0.2, mg); box(0.18, 0.16, 0.4, std('#1c1d1f', { metalness: 0.6 }), 0, 1.02, -0.3, mg); box(0.03, 0.35, 0.03, std('#1c1d1f'), 0, 0.85, 0.3, mg);
    mg.rotation.y = gapA + Math.PI; return g;
  }
  function makeTank(parent) {
    const g = new THREE.Group(); parent.add(g);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 6.6), OLIVE); hull.position.y = 1.15; hull.castShadow = hull.receiveShadow = true; g.add(hull);
    const glacis = box(3.4, 0.2, 1.4, OLIVE, 0, 1.55, 3.0, g); glacis.rotation.x = -0.35;
    for (const sx of [-1, 1]) { box(0.75, 0.95, 7.0, TRACK, sx * 1.75, 0.55, 0, g); box(0.85, 0.08, 6.8, OLIVE2, sx * 1.75, 1.08, 0, g);
      for (let k = 0; k < 6; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.8, 12), std('#2e302a')); w.rotation.z = Math.PI / 2; w.position.set(sx * 1.75, 0.42, -2.6 + k * 1.04); g.add(w); } }
    const tur = new THREE.Group(); g.add(tur); tur.position.set(0, 1.65, -0.3);
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.75, 8), OLIVE); tb.position.y = 0.38; tb.castShadow = true; tur.add(tb);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.6, 10), OLIVE2); gun.rotation.x = Math.PI / 2; gun.position.set(0, 0.42, 3.2); gun.castShadow = true; tur.add(gun);
    box(0.5, 0.3, 0.5, OLIVE2, 0.5, 0.88, -0.3, tur); box(1.0, 0.5, 0.5, OLIVE2, 0, 0.4, -1.4, tur);
    for (let k = 0; k < 5; k++) box(0.6, 0.12, 0.3, std('#2a2c25'), -1.3 + k * 0.62, 0.2, 2.5, tur).rotation.x = 0.2; // smoke launchers / no emblem anywhere
    const hl = glow('#fff2c0', 0); box(0.3, 0.2, 0.06, hl, -1.2, 1.35, 3.35, g); box(0.3, 0.2, 0.06, hl, 1.2, 1.35, 3.35, g);
    const beam = new THREE.SpotLight('#fff2c0', 0, 60, 0.4, 0.5, 1.2); beam.position.set(0, 1.4, 3.5); beam.target.position.set(0, 0, 14); g.add(beam, beam.target);
    g.userData = { tur, hl, beam }; g.visible = false; return g;
  }
  function makeArmyTruck(parent) {
    const g = new THREE.Group(); parent.add(g);
    box(2.4, 1.6, 2.2, OLIVE, 0, 1.6, 3.0, g); box(2.2, 0.6, 0.06, std('#141a20', { roughness: 0.15, metalness: 0.4 }), 0, 1.95, 4.12, g, false);
    box(2.5, 0.25, 6.4, OLIVE2, 0, 0.9, 0.2, g);
    const canv = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 4.6, 14, 1, true, -Math.PI / 2, Math.PI), std('#55603f', { side: THREE.DoubleSide, roughness: 0.95 })); canv.rotation.x = Math.PI / 2; canv.rotation.y = 0; canv.scale.set(0.95, 1, 0.75); canv.position.set(0, 2.0, -0.9); canv.rotation.z = 0; g.add(canv);
    box(2.4, 1.0, 4.6, std('#55603f', { roughness: 0.95 }), 0, 1.5, -0.9, g);
    for (const [x, z] of [[-1.1, 3.0], [1.1, 3.0], [-1.1, -0.8], [1.1, -0.8], [-1.1, -2.2], [1.1, -2.2]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 14), M.dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.55, z); g.add(w); }
    const hl = glow('#fff2c0', 0); box(0.3, 0.2, 0.06, hl, -0.9, 1.1, 4.12, g); box(0.3, 0.2, 0.06, hl, 0.9, 1.1, 4.12, g);
    const beam = new THREE.SpotLight('#fff2c0', 0, 50, 0.45, 0.5, 1.2); beam.position.set(0, 1.2, 4.3); beam.target.position.set(0, 0, 14); g.add(beam, beam.target);
    const search = new THREE.SpotLight('#f4f7ff', 0, 70, 0.1, 0.35, 1.0); search.position.set(0.8, 3.0, 2.6); g.add(search, search.target);
    box(0.4, 0.4, 0.5, std('#1c1d1f', { metalness: 0.6 }), 0.8, 2.75, 2.6, g);
    g.userData = { hl, beam, search }; g.visible = false; return g;
  }
  const tanks = [makeTank(outside), makeTank(outside)];
  const atrucks = [makeArmyTruck(outside)];
  // a searchlight cone for the outside set
  const cone3 = new THREE.Mesh(new THREE.ConeGeometry(1.8, 26, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#f0f4ff', transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  cone3.geometry.translate(0, -13, 0); outside.add(cone3); cone3.visible = false;
  // bunkers at the corners, fire barrels along the street
  sandRing(army, P(-36, 0.15, 32.6), 1.5, -Math.PI / 2); sandRing(army, P(21, 0.15, 21.2), 1.5, Math.PI / 2 + 0.3);
  const barrels = [];
  for (const [x, z] of [[-48, 31.6], [-26, 21.2], [-8, 31.6], [9, 21.0], [33, 31.4], [-62, 21.4]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.33, 0.9, 12), std('#4a3a2a', { metalness: 0.5 })); b.position.set(...P(x, 0.45, z)); b.castShadow = true; army.add(b);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 8), glow('#ffb24a', 3)); fl.position.set(...P(x, 1.25, z)); army.add(fl); barrels.push(fl);
  }
  const barrelLights = [[-26, 21.2], [9, 21.0], [-48, 31.6]].map(([x, z]) => { const l = new THREE.PointLight('#ff9a3c', 0, 18, 1.5); l.position.set(...P(x, 1.8, z)); army.add(l); return l; });
  // burning windows on a few blocks + smoke
  const burnT = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(64, 80, 4, 64, 70, 64); gr.addColorStop(0, 'rgba(255,230,140,1)'); gr.addColorStop(0.4, 'rgba(255,120,30,0.9)'); gr.addColorStop(1, 'rgba(120,20,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const burns = [];
  for (const [x, y, z, s] of [[-52, 7, 32.9, 3], [-44, 3, 32.9, 2.2], [36, 9, 32.9, 3.2], [-20, 12, 32.9, 2.6], [60, 5, 32.9, 2.8]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: burnT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(...P(x, y, z)); m.rotation.y = Math.PI; army.add(m); burns.push(m); }
  const burnLight = new THREE.PointLight('#ff7a2a', 0, 30, 1.4); burnLight.position.set(...P(-50, 6, 30)); army.add(burnLight);
  // cars that stopped dead in the lanes (EMP): doors open, one in a lamp post, a bus
  const lane = [[-58, 24.6, -1.62, 0], [-41, 27.4, 1.5, 1], [-29, 24.2, -1.3, 2], [-12, 27.6, 1.75, 3], [2, 24.8, -1.5, 4], [16, 27.2, 1.4, 5], [44, 24.7, -1.75, 6]];
  lane.forEach(([x, z, r, i]) => carAt(P(x, 0, z), r, CAR_COLS[i % CAR_COLS.length], i % 2 === 0, army));
  { const bus = new THREE.Group(); army.add(bus); box(2.5, 2.6, 11, std('#e8b21c', { roughness: 0.6 }), 0, 1.7, 0, bus); for (let k = 0; k < 6; k++) { box(0.05, 0.9, 1.4, std('#1c232b', { roughness: 0.15, metalness: 0.4 }), 1.26, 2.1, -4.2 + k * 1.7, bus, false); box(0.05, 0.9, 1.4, std('#1c232b', { roughness: 0.15, metalness: 0.4 }), -1.26, 2.1, -4.2 + k * 1.7, bus, false); }
    for (const [x, z] of [[-1.1, -3.5], [1.1, -3.5], [-1.1, 3.5], [1.1, 3.5]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14), M.dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.5, z); bus.add(w); }
    bus.position.set(...P(-70, 0, 26)); bus.rotation.y = Math.PI / 2 + 0.15; }
  // green spray X on shop doors (searched)
  const gx = (n) => canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#4fbf3a'; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(40, 40); c.lineTo(200, 210); c.moveTo(210, 40); c.lineTo(50, 215); c.stroke(); if (n) { c.fillStyle = '#4fbf3a'; c.font = '900 70px Montserrat'; c.fillText(n, 196, 250); } });
  const GX = [gx('3'), gx('4'), gx('')];
  for (const [x, k] of [[-76, 0], [-52, 1], [-28, 0], [-4, 2], [20, 1], [44, 0], [-60, 1]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshStandardMaterial({ map: GX[k], transparent: true, alphaTest: 0.2, roughness: 0.9 })); m.position.set(...P(x + 1.0, 1.4, 32.94)); m.rotation.y = Math.PI; army.add(m); }
  // loading dock at the back of the hospital (z -30): roller door, platform, dumpster, a bulb that's dead
  const dock = new THREE.Group(); outside.add(dock);
  box(8, 1.2, 3, M.concrete, ...P(6, 0.6, -31.5), dock); box(4, 3.2, 0.06, std('#6f747a', { metalness: 0.4, roughness: 0.5 }), ...P(6, 2.8, -30.04), dock, false);
  for (let y = 1.4; y < 4.3; y += 0.25) box(4, 0.03, 0.08, std('#5d6268', { metalness: 0.4 }), ...P(6, y, -30.1), dock, false);
  box(1.2, 2.2, 0.06, M.dark, ...P(9.4, 2.3, -30.04), dock, false); // the open side door
  box(2.0, 1.4, 1.2, std('#2f5a3a', { metalness: 0.3 }), ...P(-1, 0.7, -32), dock); box(2.1, 0.1, 1.3, std('#26492f'), ...P(-1, 1.45, -32), dock);
  for (const x of [3.2, 8.8]) box(0.3, 0.6, 0.3, std('#e8b21c'), ...P(x, 1.5, -33), dock);
  V3S.out = { army, tanks, atrucks, cone3, barrels, barrelLights, burns, burnLight };

  // ---------- river: the base in the park (the old Ford wall), a bunker on the bridge ----------
  const baseTanks = [makeTank(river), makeTank(river)];
  baseTanks[0].position.set(...Q(30, 0.3, 158)); baseTanks[0].rotation.y = 0.3; baseTanks[1].position.set(...Q(52, 0.3, 160)); baseTanks[1].rotation.y = -0.4;
  const baseTruck = makeArmyTruck(river);
  const bridgeBunker = sandRing(river, Q(40, 4.3, -15.5), 1.4, Math.PI / 2);
  const baseLights = []; for (const x of [30, 50]) { const l = new THREE.SpotLight('#eef3ff', 0, 60, 0.6, 0.5, 1.2); l.position.set(...Q(x, 6.4, 150.4)); l.target.position.set(...Q(x + (x < 40 ? 4 : -4), 0, 132)); river.add(l, l.target); baseLights.push(l); }
  const floodGlow = [30, 50].map(x => { const m = box(1.0, 0.36, 0.05, glow('#f4f7ff', 0), ...Q(x, 6.2, 150.36), river, false); m.rotation.x = 0.5; return m; });
  const drainTorch = new THREE.SpotLight('#fff3d0', 0, 9, 0.35, 0.5, 1.2); drainTorch.position.set(0, 4.2, DZ); drain.add(drainTorch, drainTorch.target);
  V3S.drainTorch = drainTorch;
  SET_CENTER.sub = [0, 0, -300]; SET_CENTER.home = [0, 1, -400];
  Object.assign(RED_LINE, { 'COLD OPEN': 0.3, 'DAY 1': 0.34, 'DAY 2': 0.42, 'DAY 3': 0.46 });
  if (river.userData.fordSign) river.userData.fordSign.visible = false;
  if (river.userData.fordFlag) river.userData.fordFlag.visible = false;
  V3S.river = { baseTanks, baseTruck, bridgeBunker, baseLights, floodGlow };
  bridgeBunker.visible = false;

  // ---------- SUBURBS (x 0, z -300): a street of houses, Steff and Rose's at number 27, the forest at the end ----------
  const SZ = -300; const S = (x, y, z) => [x, y, z + SZ];
  const sub = new THREE.Group(); scene.add(sub); sub.visible = false;
  { const gr = new THREE.Mesh(new THREE.PlaneGeometry(600, 400), std('#4f6b3c', { roughness: 1 })); gr.rotation.x = -Math.PI / 2; gr.position.set(...S(0, 0, 0)); gr.receiveShadow = true; sub.add(gr);
    box(400, 0.03, 8, std('#2f3134'), ...S(0, 0.02, 0), sub, false);
    for (let x = -190; x < 200; x += 8) box(3, 0.01, 0.18, M.line, ...S(x, 0.04, 0), sub, false);
    for (const z of [-5.2, 5.2]) box(400, 0.12, 1.8, M.concrete, ...S(0, 0.06, z), sub, false);
  }
  const HOUSE_COLS = ['#c9bfa8', '#9fb3c0', '#c7a98a', '#b7c4a3', '#d6d0c2', '#a9b8c8'];
  function house(x, side, k, num, doorCol = '#7a2e2e', isHome = false) {
    const g = new THREE.Group(); sub.add(g); g.position.set(...S(x, 0, side * 16)); g.rotation.y = side > 0 ? Math.PI : 0;
    const wall = std(HOUSE_COLS[k % HOUSE_COLS.length], { roughness: 0.9 });
    box(9, 3.2, 8, wall, 0, 1.6, 0, g);
    const sh = new THREE.Shape([[-4.9, 0], [4.9, 0], [0, 2.6]].map(([u, v]) => new THREE.Vector2(u, v)));
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 8.6, bevelEnabled: false }), std(['#4a3a34', '#3a3f46', '#5a4a3a'][k % 3], { roughness: 0.85 })); roof.position.set(0, 3.2, -4.3); roof.castShadow = true; g.add(roof);
    // garage to the side
    box(4, 2.8, 7, wall, 6.5, 1.4, -0.5, g); box(4.2, 0.2, 7.2, std('#4a3a34'), 6.5, 2.9, -0.5, g);
    box(3.2, 2.2, 0.06, std('#e8e4d8'), 6.5, 1.1, 3.02, g, false); for (let y = 0.4; y < 2.2; y += 0.45) box(3.2, 0.03, 0.08, std('#cfcabd'), 6.5, y, 3.05, g, false);
    box(1.1, 2.1, 0.08, std(doorCol), -1.5, 1.05, 4.02, g); box(0.08, 0.08, 0.06, std('#c9a23a', { metalness: 0.7 }), -1.1, 1.05, 4.08, g, false);
    for (const wx of [1.6, -3.6]) { box(1.6, 1.2, 0.06, std('#1c232b', { roughness: 0.15, metalness: 0.4 }), wx, 1.7, 4.02, g, false); box(1.8, 0.1, 0.12, std('#eee'), wx, 1.08, 4.05, g, false); }
    box(2.4, 0.15, 1.6, M.concrete, -1.5, 0.08, 4.8, g); box(1.2, 0.05, 7, M.concrete, -1.5, 0.03, 8.4, g); // porch, path
    box(3.6, 0.04, 9, std('#3a3c3e'), 6.5, 0.03, 7.6, g); // driveway
    const nt = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = '900 44px Montserrat'; c.textAlign = 'center'; c.fillText(String(num), w / 2, 48); });
    const np = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), std('#fff', { map: nt })); np.position.set(-0.6, 2.4, 4.04); g.add(np);
    box(0.12, 1.0, 0.12, std('#5a4632'), 1.5, 0.5, 11.3, g); box(0.4, 0.3, 0.5, std(['#2f4f6f', '#7a2e2e', '#2f2f33'][k % 3]), 1.5, 1.1, 11.3, g); // mailbox
    for (let fx = -4.5; fx <= 4.5; fx += 0.5) box(0.08, 0.9, 0.08, std('#e8e4d8'), fx, 0.45, 11.8, g, false);
    box(9.2, 0.08, 0.06, std('#e8e4d8'), 0, 0.75, 11.8, g, false);
    if (isHome) { const xt = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshStandardMaterial({ map: gx('7'), transparent: true, alphaTest: 0.2 })); xt.position.set(-1.5, 1.2, 4.08); g.add(xt); }
    else if (k % 2 === 0) { const xt = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshStandardMaterial({ map: GX[k % 2], transparent: true, alphaTest: 0.2 })); xt.position.set(-1.5, 1.2, 4.08); g.add(xt); }
    return g;
  }
  const homes = [];
  [-62, -42, -22, 22, 42, 62].forEach((x, i) => homes.push(house(x, -1, i, 21 + i * 2)));
  [-62, -42, -22, 2, 22, 42].forEach((x, i) => homes.push(house(x, 1, i + 3, 20 + i * 2)));
  const HOME = house(2, -1, 4, 27, '#2f5a8a', true); // number 27: blue door, green X
  for (let i = 0; i < 30; i++) { const a = rng(i + 9)(); treeAt(S(-90 + i * 6.2 + a * 3, 0, (i % 2 ? 1 : -1) * (24 + a * 6)), 0.9 + a * 0.4, sub); }
  for (let i = 0; i < 60; i++) { const r = rng(i * 3 + 1); treeAt(S(78 + r() * 50, 0, -40 + r() * 80), 1.1 + r() * 0.6, sub); } // the forest at the east end of the street
  for (const [x, z, r, i] of [[-30, -2.4, 0.3, 0], [12, 2.6, -0.2, 1], [-52, 1.8, 1.4, 2]]) carAt(S(x, 0, z), Math.PI / 2 + r, CAR_COLS[i], i === 1, sub, i === 0);
  const subFire = new THREE.PointLight('#ff8a3a', 0, 20, 1.4); subFire.position.set(...S(-30, 1.4, -2.4)); sub.add(subFire);
  // horizon glow of the city fires and the base floodlights (to the west, -x)
  const hz = canvasTex(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); for (const [x, col, s] of [[200, 'rgba(255,120,40,', 1], [520, 'rgba(255,110,40,', 0.8], [760, 'rgba(230,240,255,', 0.9]]) { const gr = c.createRadialGradient(x, h, 5, x, h, 260 * s); gr.addColorStop(0, col + '0.85)'); gr.addColorStop(1, col + '0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); } c.fillStyle = '#05060a'; const r = rng(4); for (let x = 0; x < w;) { const bw = 20 + r() * 50, bh = 20 + r() * 110; c.fillRect(x, h - bh, bw, bh); x += bw + 2; } });
  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(260, 65), new THREE.MeshBasicMaterial({ map: hz, transparent: true, fog: false, depthWrite: false })); horizon.position.set(...S(-200, 26, 0)); horizon.rotation.y = Math.PI / 2; sub.add(horizon);
  const sweep = new THREE.Mesh(new THREE.ConeGeometry(4, 120, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#eef3ff', transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); sweep.geometry.translate(0, 60, 0); sweep.position.set(...S(-200, 0, 30)); sub.add(sweep);
  V3S.sub = { sub, S, HOME, subFire, horizon, sweep };

  // ---------- HOME interior (x 0, z -400): hallway, kitchen, the garage with Rose's bike ----------
  const HZ = -400; const H = (x, y, z) => [x, y, z + HZ];
  const home = new THREE.Group(); scene.add(home); home.visible = false;
  { const fl = std('#8a6a48', { roughness: 0.7 }), wl = std('#d9d2c2', { roughness: 0.9 }), tile = std('#c9c6bd', { roughness: 0.6 });
    box(14, 0.1, 9, fl, ...H(0, -0.05, 0), home, false); box(14, 0.1, 9, std('#ecebe6'), ...H(0, 2.75, 0), home);
    box(14, 2.8, 0.15, wl, ...H(0, 1.4, -4.5), home); box(0.15, 2.8, 9, wl, ...H(-7, 1.4, 0), home); box(0.15, 2.8, 9, wl, ...H(7, 1.4, 0), home);
    // front wall (z +4.5) with the front door (x -4) and a window (x 1)
    box(2.4, 2.8, 0.15, wl, ...H(-6.0, 1.4, 4.5), home); box(2.6, 2.8, 0.15, wl, ...H(-1.5, 1.4, 4.5), home); box(3.0, 2.8, 0.15, wl, ...H(5.5, 1.4, 4.5), home);
    box(1.2, 0.7, 0.15, wl, ...H(-4.2, 2.45, 4.5), home); // above the door
    box(2.2, 0.9, 0.15, wl, ...H(1.1, 0.45, 4.5), home); box(2.2, 0.5, 0.15, wl, ...H(1.1, 2.55, 4.5), home); box(1.1, 2.8, 0.15, wl, ...H(3.45, 1.4, 4.5), home);
    // interior wall between kitchen (x>0) and hall (x<0), with an opening
    box(0.12, 2.8, 5, wl, ...H(-2.6, 1.4, -2.0), home);
    // kitchen: counter, fridge, table, chairs
    box(4.5, 0.9, 0.7, std('#e8e4d8'), ...H(3.5, 0.45, -4.05), home); box(4.5, 0.05, 0.75, tile, ...H(3.5, 0.92, -4.05), home);
    box(0.9, 1.9, 0.75, std('#eeeeea', { roughness: 0.3 }), ...H(6.3, 0.95, -4.0), home); // fridge
    box(1.6, 0.06, 1.0, std('#7a5a3c'), ...H(2.4, 0.78, -1.0), home); for (const [a, b] of [[-0.7, -0.4], [0.7, -0.4], [-0.7, 0.4], [0.7, 0.4]]) box(0.06, 0.78, 0.06, std('#6b4d34'), ...H(2.4 + a, 0.39, -1.0 + b), home);
    for (const [x, z, r] of [[1.4, -1.0, 0.2], [3.4, -0.9, -1.4]]) { const c = new THREE.Group(); home.add(c); box(0.45, 0.05, 0.45, std('#7a5a3c'), 0, 0.46, 0, c); box(0.45, 0.5, 0.05, std('#7a5a3c'), 0, 0.72, -0.2, c); for (const [a, b] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) box(0.04, 0.46, 0.04, std('#6b4d34'), a, 0.23, b, c); c.position.set(...H(x, 0, z)); c.rotation.y = r; }
    // the note on the table, a mug, a pen
    const note = box(0.3, 0.005, 0.22, std('#fbfaf2'), ...H(2.2, 0.815, -0.95), home, false); note.rotation.y = 0.2;
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 12), std('#c4231a')); mug.position.set(...H(2.7, 0.86, -1.2)); home.add(mug);
    // hallway: coat hooks, the packed backpack by the front door, a shoe rack, a photo
    for (let k = 0; k < 4; k++) box(0.04, 0.04, 0.12, M.metal, ...H(-6.9, 1.7, -0.5 + k * 0.4), home, false);
    box(0.06, 0.9, 0.35, std('#3d6f7a', { roughness: 0.9 }), ...H(-6.88, 1.25, 0.3), home); // a coat
    const pack = new THREE.Group(); home.add(pack); box(0.45, 0.6, 0.28, std('#b8452c', { roughness: 0.8 }), 0, 0.3, 0, pack); box(0.38, 0.22, 0.08, std('#9a3a24'), 0, 0.25, 0.17, pack); box(0.06, 0.45, 0.04, std('#2a2a2a'), -0.12, 0.38, -0.16, pack); box(0.06, 0.45, 0.04, std('#2a2a2a'), 0.12, 0.38, -0.16, pack); const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 10), std('#4f6b3a')); roll.rotation.z = Math.PI / 2; roll.position.y = 0.65; pack.add(roll);
    pack.position.set(...H(-3.3, 0, 3.8)); pack.rotation.y = 0.3;
    box(1.2, 0.3, 0.3, std('#6b4d34'), ...H(-6.2, 0.15, 3.9), home);
    // window light + a lamp for night
    const sunIn = new THREE.SpotLight('#ffe8c8', 0, 20, 0.7, 0.6, 1.2); sunIn.position.set(...H(1.1, 3.4, 8)); sunIn.target.position.set(...H(1.6, 0, -1)); home.add(sunIn, sunIn.target);
    const inFill = new THREE.PointLight('#cfd8ff', 0, 12, 1.4); inFill.position.set(...H(0, 2.4, 0)); home.add(inFill);
    // the garage (door in the right wall leads to it: x 7..13), Rose's bike on the wall
    box(6, 0.1, 9, std('#6d6e69'), ...H(10, -0.05, 0), home, false); box(0.15, 2.8, 9, wl, ...H(13, 1.4, 0), home); box(6, 2.8, 0.15, wl, ...H(10, 1.4, -4.5), home); box(6, 2.8, 0.15, std('#e8e4d8'), ...H(10, 1.4, 4.5), home);
    box(6, 0.1, 9, std('#ecebe6'), ...H(10, 2.75, 0), home);
    const bike = new THREE.Group(); home.add(bike);
    for (const x of [-0.55, 0.55]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 6, 24), M.dark); w.position.set(x, 0.36, 0); bike.add(w); }
    const fr = std('#2f9a8a', { metalness: 0.5, roughness: 0.4 });
    const bar = (a, b) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], 0); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, d.length(), 8), fr); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); m.rotation.z = Math.atan2(d.y, d.x) - Math.PI / 2; bike.add(m); };
    bar([-0.55, 0.36], [-0.05, 0.4]); bar([-0.05, 0.4], [0.45, 0.78]); bar([-0.55, 0.36], [-0.15, 0.82]); bar([-0.15, 0.82], [0.45, 0.78]); bar([-0.05, 0.4], [-0.15, 0.82]); bar([0.55, 0.36], [0.45, 0.78]); bar([0.45, 0.78], [0.4, 0.98]);
    box(0.06, 0.04, 0.5, M.dark, 0.4, 1.0, 0, bike); box(0.22, 0.05, 0.1, M.dark, -0.15, 0.86, 0, bike);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), cageMat); basket.position.set(0.62, 0.86, 0); bike.add(basket);
    bike.position.set(...H(10.5, 0, -3.9)); bike.rotation.y = 0;
    box(1.2, 0.8, 0.5, std('#7d8590', { metalness: 0.4 }), ...H(12.3, 0.4, 2.5), home); // toolbox chest
    const gl = new THREE.PointLight('#d8e0ff', 0, 10, 1.4); gl.position.set(...H(10, 2.4, 0)); home.add(gl);
    // the polaroid on the fridge
    const pol = canvasTex(256, 300, (c, w, h) => { c.fillStyle = '#f7f5ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#7fb0d8'; c.fillRect(16, 16, w - 32, 210); c.fillStyle = '#2f5a3a'; c.fillRect(16, 130, w - 32, 96); c.fillStyle = '#8a5a3a'; c.fillRect(150, 110, 70, 50); c.fillStyle = '#5a3a2a'; c.beginPath(); c.moveTo(140, 112); c.lineTo(185, 85); c.lineTo(230, 112); c.fill(); c.fillStyle = '#222'; c.font = '700 30px Caveat'; c.fillText('the cabin ♥', 60, 270); });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.19), std('#fff', { map: pol })); pm.position.set(...H(6.1, 1.35, -3.62)); home.add(pm);
    home.userData = { sunIn, inFill, gl, pack, bike, note };
  }
  V3S.home = { home, H };

  // ---------- characters ----------
  STYLE.rose = { body: '#efe7d4', line: '#141418', mark: 'hair', hairColor: '#6b3a22', shirt: '#e0b040', pants: '#3f5f8a' };
  STYLE.nurse = { body: '#e8dfcc', line: '#141418', mark: 'hair', hairColor: '#2b2420', gown: '#4f9ea0' };
  STYLE.soldier = { body: '#d9d2c0', line: '#141418', mark: 'helmet', mask: '#3a4630', shirt: '#5d6e47', pants: '#55663f' };
  STYLE.patientX = { body: '#e3dccb', line: '#141418', mark: 'none', gown: '#9cc3c9' };
  STYLE.staffX = { body: '#ddd5c4', line: '#141418', mark: 'none', gown: '#4f9ea0' };
  STYLE.civil = { body: '#e3dccb', line: '#141418', mark: 'none', shirt: '#6b5a7a', pants: '#3a3a3a' };
  V3S.rose = new Figure(STYLE.rose); V3S.nurse = new Figure(STYLE.nurse);
  V3S.soldiers = [...Array(8)].map(() => new Figure(STYLE.soldier));
  V3S.crowd = [STYLE.patientX, STYLE.staffX, STYLE.patientX, STYLE.civil, STYLE.staffX].map(s => new Figure(s));
  const extra = [V3S.rose, V3S.nurse, ...V3S.soldiers, ...V3S.crowd];
  extra.forEach(f => { scene.add(f.mesh); f.mesh.rotation.order = 'YXZ'; const set = f.set.bind(f); f.set = (p, at, cam, hi) => { f._head = solve(p).head; return set(p, at, cam, hi); }; FIGS.push(f); });
  MOODS.red = { bg: '#120404', fog: '#160505', fn: 30, ff: 300, sky: '#ff4a3a', gr: '#200808', hi: 0.35, sun: '#ff3a2a', si: 0.25, ex: 1.25 };
  MOODS.burn = { bg: '#3a2228', fog: '#4a2a26', fn: 60, ff: 460, sky: '#ffb080', gr: '#3a2a26', hi: 1.15, sun: '#ffb27a', si: 1.6, ex: 1.3 };
  MOODS.predawn = { bg: '#2c3048', fog: '#3a3e56', fn: 50, ff: 420, sky: '#9aa6d8', gr: '#1e2230', hi: 0.75, sun: '#c9b4d8', si: 0.7, ex: 1.15 };
}
// per-frame v3 state (called from applyState)
function applyV3(t) {
  if (!V3) return;
  const W = V3S.ward, O = V3S.out, Rv = V3S.river, Sb = V3S.sub, Hm = V3S.home;
  const fl = (f, seed) => 0.75 + 0.25 * noise(t, f, seed);
  W.redFix.material.emissiveIntensity = ST.red ? 3 : 0;
  W.redLight.intensity = ST.red ? 5 * (ST.red || 1) : 0; W.redLight2.intensity = ST.red ? 2.2 : 0;
  W.fireGlow.intensity = ST.fireGlow ? 9 * fl(3, 7) * ST.fireGlow : 0;
  W.flash.intensity = ST.flash ? (noise(t, 14, 3) > 0.55 ? 40 : 0) : 0;
  W.corrBack.visible = ST.set === 'ward' && !!ST.corrBack; W.corrLight.intensity = ST.corrBack ? 6 * ST.corrBack : 0;
  W.mess3.visible = !!ST.mess3; W.vchair.visible = ST.set === 'ward'; W.scarf.visible = ST.scarf !== false; W.duffel.visible = ST.bag !== false;
  if (ST.set === 'ward' && (ST.fireGlow || ST.mood === 'red' || ST.mood === 'burn')) backdrop.material.map = W.skyFire;
  O.army.visible = !!ST.army; if (ST.army) ambulanceGrp.visible = false;
  O.barrels.forEach((b, i) => { b.scale.y = 0.8 + 0.3 * noise(t, 9, i); });
  O.barrelLights.forEach((l, i) => { l.intensity = ST.army ? 26 * fl(8, i) : 0; });
  O.burns.forEach((b, i) => { b.material.opacity = 0.75 + 0.25 * noise(t, 5, i + 3); });
  O.burnLight.intensity = ST.army ? 60 * fl(4, 2) : 0;
  O.tanks.forEach((p, i) => { const tr = ST.tanks3 && ST.tanks3[i]; p.visible = !!tr; if (tr) { p.position.set(...tr[0]); p.rotation.y = tr[1]; p.userData.tur.rotation.y = tr[3] || 0; const on = tr[2] ? 3 : 0; p.userData.hl.emissiveIntensity = on; p.userData.beam.intensity = tr[2] ? 80 : 0; } });
  O.atrucks.forEach((p, i) => { const tr = ST.atr && ST.atr[i]; p.visible = !!tr; if (tr) { p.position.set(...tr[0]); p.rotation.y = tr[1]; p.userData.hl.emissiveIntensity = tr[2] ? 3 : 0; p.userData.beam.intensity = tr[2] ? 60 : 0; } });
  if (ST.search) { const tk = O.atrucks[0], sl = tk.userData.search; tk.updateMatrixWorld(true); sl.intensity = 900; sl.target.position.set(...ST.search); tk.worldToLocal(sl.target.position); sl.target.updateMatrixWorld();
    const src = new THREE.Vector3(); sl.getWorldPosition(src); O.cone3.visible = true; O.cone3.position.copy(src); O.cone3.lookAt(new THREE.Vector3(...ST.search)); O.cone3.rotateX(-Math.PI / 2); }
  else { O.atrucks[0].userData.search.intensity = 0; O.cone3.visible = false; }
  // river base
  Rv.baseTanks.forEach(tk => { tk.visible = ST.set === 'river'; });
  Rv.baseLights.forEach(l => { l.intensity = ST.set === 'river' ? (ST.mood === 'night' ? 500 : 120) : 0; }); Rv.floodGlow.forEach(m => { m.material.emissiveIntensity = ST.set === 'river' ? 3 : 0; });
  Rv.bridgeBunker.visible = ST.set === 'river';
  const bt = ST.btruck; Rv.baseTruck.visible = !!bt; if (bt) { Rv.baseTruck.position.set(...bt[0]); Rv.baseTruck.rotation.y = bt[1]; Rv.baseTruck.userData.hl.emissiveIntensity = 3; }
  // drain torch through the grate
  V3S.drainTorch.intensity = ST.grateTorch ? 60 : 0; if (ST.grateTorch) { V3S.drainTorch.position.set(ST.grateTorch[0], 4.2, DZ); V3S.drainTorch.target.position.set(ST.grateTorch[0] + 0.3, 0, DZ + ST.grateTorch[1]); V3S.drainTorch.target.updateMatrixWorld(); }
  // suburbs + home
  Sb.sub.visible = ST.set === 'sub'; Hm.home.visible = ST.set === 'home';
  Sb.subFire.intensity = ST.set === 'sub' ? 14 * fl(7, 4) : 0;
  Sb.sweep.rotation.z = 0.35 * Math.sin(t * 0.6); Sb.sweep.visible = ST.mood === 'night' || ST.mood === 'predawn';
  const hu = Hm.home.userData; hu.sunIn.intensity = ST.set === 'home' ? (ST.mood === 'night' ? 0 : ST.mood === 'predawn' ? 60 : ST.mood === 'day' ? 90 : 160) : 0;
  hu.inFill.intensity = ST.set === 'home' ? (ST.mood === 'night' ? 1.2 : 3) : 0; hu.gl.intensity = ST.set === 'home' ? 2 : 0;
}
// sets for v3 shots
const sub3 = (mood = 'predawn') => { ST.set = 'sub'; ST.mood = mood; };
const home3 = (mood = 'morning') => { ST.set = 'home'; ST.mood = mood; };
const army3 = (mood = 'burn') => { ST.set = 'outside'; ST.mood = mood; ST.army = true; ST.smoke = true; };
const wardRed = () => { ST.set = 'ward'; ST.mood = 'red'; ST.lamp = 0; ST.red = 1; ST.mess3 = true; };
const wardFire = (mood = 'night') => { ST.set = 'ward'; ST.mood = mood; ST.lamp = 0; ST.fireGlow = 1; ST.mess3 = true; };
// soldier helpers: walking squad, standing guard
function squad(s, n, from, dir, d, o = {}) {
  for (let i = 0; i < n; i++) {
    const at = [from[0] - dir[0] * i * 1.6 + (i % 2) * dir[1] * 0.7, from[1] || 0, from[2] - dir[1] * i * 1.6 - (i % 2) * dir[0] * 0.7];
    const fig = V3S.soldiers[(o.k || 0) + i], dd = d + i * 0.37;
    const p = walk(dd, sgn(screenSide([at[0] + dir[0] * d, 0, at[2] + dir[1] * d], dir)), { lean: 0.08 });
    const f = p.facing; fig.set({ ...p, rifle: true, handR: [0.3 * f, 1.0], handL: [0.5 * f, 1.15], armBendL: -f, armBendR: -f }, [at[0] + dir[0] * d, at[1], at[2] + dir[1] * d], camera, o.hires ?? i < 2);
  }
}
function guard(i, at, toward, o = {}) {
  const f = toward ? sgn(screenSide(at, [toward[0] - at[0], toward[2] - at[2]])) : (o.facing ?? 1);
  V3S.soldiers[i].set({ ...stand({ facing: f, look: [f, o.lookY || 0] }), rifle: true, handR: [0.25 * f, 0.98], handL: [0.48 * f, 1.15], armBendL: -f, armBendR: -f, ...o.p }, at, camera, o.hires ?? true);
}
// eyelids over the frame (fever dream): k 0 open .. 1 shut
function lids(k) {
  if (k <= 0.001) return; k = clamp(k);
  ctx.save(); ctx.fillStyle = '#050304';
  const h = OUT_H / 2 * k + 6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(OUT_W, 0); ctx.lineTo(OUT_W, h * 0.8); ctx.quadraticCurveTo(OUT_W / 2, h * 1.45, 0, h * 0.8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, OUT_H); ctx.lineTo(OUT_W, OUT_H); ctx.lineTo(OUT_W, OUT_H - h * 0.8); ctx.quadraticCurveTo(OUT_W / 2, OUT_H - h * 1.45, 0, OUT_H - h * 0.8); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// looking out through the ward window (dark frame, a crack, dirty glass)
function winFrame() {
  ctx.save(); ctx.fillStyle = '#1a1c1e';
  ctx.beginPath(); ctx.rect(0, 0, OUT_W, OUT_H); ctx.rect(70, 60, OUT_W - 140, OUT_H - 120); ctx.fill('evenodd');
  ctx.fillRect(OUT_W / 2 - 14, 60, 28, OUT_H - 120);
  ctx.strokeStyle = '#3a3e42'; ctx.lineWidth = 10; ctx.strokeRect(70, 60, OUT_W - 140, OUT_H - 120);
  ctx.strokeStyle = 'rgba(220,230,235,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(1500, 60); ctx.lineTo(1380, 260); ctx.lineTo(1450, 420); ctx.moveTo(1380, 260); ctx.lineTo(1240, 330); ctx.stroke();
  const gr = ctx.createLinearGradient(0, 0, OUT_W, OUT_H); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.04)'); ctx.fillStyle = gr; ctx.fillRect(70, 60, OUT_W - 140, OUT_H - 120);
  ctx.restore();
}
// the survival-trick tag (top right, no numbers)
function trickTag(line, t) {
  const a = clamp((t - line.start + 0.2) / 0.25) * clamp((line.end + 0.6 - t) / 0.3);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; const k = back(clamp((t - line.start + 0.2) / 0.3));
  ctx.translate(OUT_W - 90, 70); ctx.scale(k, k);
  ctx.font = '900 34px Montserrat'; const w = ctx.measureText('SURVIVAL TRICK').width + 90;
  ctx.fillStyle = '#ffd23a'; rr(-w, 0, w, 64, 32); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText('SURVIVAL TRICK', -w + 64, 34);
  ctx.beginPath(); ctx.arc(-w + 34, 32, 14, 0, 7); ctx.fillStyle = '#e0302a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  ctx.restore();
}
// handwriting helper for inserts
function hand(g, lines, x, y, size = 64, col = '#1d3f9a', lh = 1.25, upto = 1) {
  const total = lines.join('').length; let n = Math.floor(total * clamp(upto));
  lines.forEach((l, i) => { const s = l.slice(0, Math.max(0, n)); n -= l.length; T(g, s, x, y + i * size * lh, `700 ${size}px Caveat`, col, 'left'); });
}
const V3_RED = { 'COLD OPEN': 0.3, 'DAY 1': 0.34, 'DAY 2': 0.42, 'DAY 3': 0.46 };
// Steff's point of view from the pillow: breathing sway, a fever wobble, the look target eased in
function povBed(s, look, fov = 58, wob = 1) {
  const b = 0.012 * Math.sin(s.t * 1.7) * wob, w = 0.03 * wob;
  const at = [-3.02 + b, 1.0 + b, -2.2], l = [look[0] + w * Math.sin(s.t * 0.9), look[1] + w * Math.sin(s.t * 1.3 + 1), look[2] + w * Math.cos(s.t * 0.7)];
  setCam(at, l, fov, s.t, 0.002);
}
const v3shots = !V3 ? {} : {
  // ===== COLD OPEN =====
  rose_bed(s) { ST.set = 'ward'; ST.mood = 'morning'; ST.lamp = 0.8;
    povBed(s, [-2.45, 1.12, -3.1], lerp(74, 66, s.u));
    V3S.rose.set({ ...sit({ facing: 0, look: [0, -0.3], handL: [-0.12, 0.62], handR: [0.18, 0.66] }), headTilt: 0.12 }, [-2.55, 0, -3.0], camera, true);
    ST.scarf = false;
    return { tint: 0.95, lids: s.u < 0.15 ? 1 - s.u / 0.15 : s.u > 0.85 ? (s.u - 0.85) / 0.15 : 0.12 + 0.05 * Math.sin(s.t * 2), blur: 1 };
  },
  blink_black(s) { ST.set = 'ward'; ST.mood = 'day'; ST.lamp = 0.7 + 0.3 * (noise(s.t, 9, 2) > 0.2 ? 1 : 0.2);
    povBed(s, [-2.55, 0.85, -3.1], 54); ST.scarf = true;
    const k = s.u < 0.5 ? 1 : 1 - (s.u - 0.5) / 0.5;
    return { lids: k, tint: 0.95 };
  },
  panic_ward(s) { ST.set = 'ward'; ST.mood = 'day'; ST.door = -1.57; ST.scarf = true; ST.corrBack = noise(s.t, 11, 4) > -0.3 ? 1 : 0.2; ST.lamp = 0.5 * ST.corrBack;
    // from the pillow: the open door, people running past it in the corridor
    const k = eio(clamp(s.u * 2.5)); povBed(s, [lerp(-2.5, 4.6, k), lerp(0.85, 1.1, k), lerp(-3.05, 1.2, k)], lerp(54, 22, k), 1.6);
    V3S.crowd.forEach((f, i) => { const z = 3.4 - ((s.tl * 2.4 + i * 0.95) % 4.6); f.set(run(s.tl * (12 + i), sgn(screenSide([5.0, 0, z], [0, -1]))), [4.95 + (i % 2) * 0.35, 0, z], camera, true); });
    return { tint: 0.95, lids: 0.18 + 0.08 * Math.sin(s.t * 3) };
  },
  nurse_bed(s) { ST.set = 'ward'; ST.mood = 'day'; ST.lamp = noise(s.t, 8, 3) > -0.4 ? 0.8 : 0.1; ST.door = -1.2;
    povBed(s, [-1.5, 1.45, -1.25], 56);
    const tk = talk(s);
    V3S.nurse.set({ ...stand({ facing: -1, look: [-1, -0.3], handL: [-0.45, 0.95 + 0.04 * tk], handR: [-0.3, 0.85] }), lean: -0.12 }, [-1.5, 0, -1.25], camera, true);
    return { tint: 0.95, lids: 0.2 };
  },
  lights_out(s) { ST.set = 'ward'; ST.mood = s.u < 0.45 ? 'day' : 'night'; ST.lamp = s.u < 0.45 ? 0.8 : 0; ST.door = s.u < 0.45 ? -1.2 : -1.2 * (1 - eio((s.u - 0.45) / 0.25));
    povBed(s, [lerp(1.0, 4.4, eio(clamp(s.u * 1.6))), 1.15, lerp(0, 1.2, eio(clamp(s.u * 1.6)))], 50);
    if (s.u < 0.6) walker(V3S.nurse, [1.8, 0, 0.5], [1, 0.35], s.tl * 1.4, { hires: true });
    return { tint: s.u < 0.45 ? 0.95 : lerp(0.6, 0.0, clamp((s.u - 0.7) / 0.3)), lids: clamp((s.u - 0.75) / 0.25) };
  },
  title_card(s) { wardRed(); ST.mood = 'night'; ST.red = 0; ST.mess3 = false;
    move(s, [-0.8, 1.7, 2.6], [-1.1, 1.65, 2.2], [-2.5, 1.0, -2.2], [44, 42]);
    inBed(s, 'closed');
    return { title: 'TEN DAYS DARK', tint: 0.5 };
  },
  // ===== DAY 1: RED LIGHT =====
  red_lights(s) { wardRed();
    move(s, [1.2, 1.9, 1.2], [0.6, 1.7, 0.6], [[-1.6, 0.8, -1.8], [-2.2, 0.8, -2.1]], [52, 46], 0.004);
    inBed(s, s.u > 0.4 ? 'half' : 'closed');
    return { lids: clamp(0.6 - s.u * 1.2) };
  },
  room_mess(s) { wardRed();
    move(s, [1.4, 0.45, 0.9], [1.0, 0.4, 0.6], [[-0.6, 0.15, -1.2], [-0.2, 0.3, -1.0]], [48, 44], 0.004);
    return { tint: 1 };
  },
  gunshots(s) { wardRed(); ST.flash = 1; ST.fireGlow = 0.4;
    setCam([1.6, 1.4, 1.4], [-0.9, 1.1, -2.6], 52, s.t, noise(s.t, 14, 3) > 0.55 ? 0.03 : 0.006);
    sitBed(s, { facing: 1, eyes: 'wide', look: [1, 0.3], lean: -0.2, handL: [0.1, 0.25], handR: [0.2, 0.3] });
    return { tint: 1 };
  },
  fever_spin(s) { wardRed(); const a = s.tl * 0.9;
    setCam([-3.0, 1.0, -2.2], [-1.6 + Math.cos(a) * 1.3, 2.8, -2.2 + Math.sin(a) * 1.3], 60 + 8 * Math.sin(s.t * 3), s.t, 0.02);
    camera.rotateZ(0.25 * Math.sin(s.t * 1.1));
    return { tint: lerp(1, 0.3, s.u), blur: 1, lids: clamp((s.u - 0.55) / 0.4) };
  },
  // ===== DAY 2: THE FEVER =====
  silent_dark(s) { wardFire();
    move(s, [-1.6, 1.0, -1.0], [-1.4, 1.1, -1.1], [[0, 2.8, -1.5], [1.4, 1.6, -3.5]], [54, 48], 0.003);
    inBed(s, 'half', [0.5, 0.8]);
    return { lids: clamp(0.5 - s.u) };
  },
  sit_up(s) { wardFire();
    move(s, [-1.0, 1.4, 0.8], [-1.3, 1.35, 0.5], [-2.8, 1.1, -2.1], [42, 38], 0.008);
    const k = eio(clamp(s.u * 1.5));
    sitBed(s, { facing: 1, eyes: 'half', lean: lerp(0.5, -0.05, k), headTilt: 0.25, handL: [0.05, lerp(0.3, 0.98, k)], handR: [0.35, 0.3] });
    return { tint: 1, blur: s.u < 0.5 ? 1 : 0 };
  },
  leg_reveal(s) { wardFire();
    move(s, [-1.4, 1.55, 0.6], [-1.9, 1.45, 0.1], [[-2.6, 1.15, -2.2], [-2.5, 1.05, -2.2]], [40, 36], 0.003);
    sitBed(s, { facing: 1, eyes: 'wide', look: [0.6, -0.8], lean: 0.22, headTilt: 0.3, handL: [0.3, 0.42], handR: [0.42, 0.36] });
  },
  pen_trick(s) { return ins(s, g => legArt(g, { red: 0.42, open: true, pen: s.u > 0.4 ? 0.42 : null, penLabel: 'DAY 2', hand: [1070 + 30 * Math.sin(s.t * 8) * (s.u < 0.5), 520] }), { mood: 'night', tint: 0.9 }); },
  crawl_food(s) { wardFire(); const d = Math.min(s.tl * 0.3, 1.1);
    move(s, [1.8, 1.0, 1.4], [1.6, 0.95, 1.2], [[-1.0, 0.4, -1.1], [-0.6, 0.4, -1.1]], [46, 44], 0.004);
    const at = [-1.7 + d, 0, -1.0], f = sgn(screenSide(at, [1, 0])), ph = Math.sin(s.tl * 4);
    ME.set({ ...legOut({ eyes: 'half', lean: 0.35, look: [f, -0.5], handL: [0.55 * f, 0.08 + 0.1 * Math.max(0, ph)], handR: [-0.15 * f, 0.08] }), facing: f, redLine: V3_RED['DAY 2'] }, at, camera, true);
  },
  phone_dead(s) { return ins(s, g => { bg(g, 'floor');
      g.save(); g.translate(900, 560); g.rotate(-0.12);
      R(g, -230, -420, 460, 840, '#141518', 60, 12); R(g, -205, -380, 410, 760, '#050506', 30, 0);
      g.strokeStyle = 'rgba(200,210,220,0.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-180, -300); g.lineTo(-40, -100); g.lineTo(-120, 120); g.stroke(); // a crack
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.beginPath(); g.moveTo(-205, -380); g.lineTo(60, -380); g.lineTo(-205, 200); g.fill();
      R(g, 228, -200, 20, 120, '#2a2b2e', 6, 4); // power button
      g.restore();
      const press = Math.sin(s.t * 7) > 0 && s.u < 0.8;
      g.strokeStyle = ink; g.lineWidth = 70; g.beginPath(); g.moveTo(1500, 1100); g.lineTo(press ? 1185 : 1215, 470); g.stroke(); g.lineWidth = 52; g.strokeStyle = '#efe7d4'; g.stroke();
      T(g, 'NO SIGNAL · NO POWER · NOTHING', 900, 1010, '800 40px "JetBrains Mono"', 'rgba(255,255,255,0.0)');
    }, { mood: 'night', tint: 0.85 }); },
  rose_real(s) { wardFire();
    move(s, [-1.0, 1.25, 0.2], [-1.3, 1.2, 0.0], [[-2.6, 0.9, -3.0], [-2.6, 0.85, -3.1]], [40, 30], 0.003);
    const on = s.u < 0.3 && Math.sin(s.t * 40) > -0.6;
    if (on) V3S.rose.set({ ...sit({ facing: 0, look: [0, -0.2], handL: [-0.12, 0.62], handR: [0.18, 0.66] }), headTilt: 0.12 }, [-2.55, 0, -3.0], camera, true);
    sitBed(s, { facing: -1, eyes: 'wide', look: [-1, -0.1], at: [-2.2, 0.64, -2.1], handL: [-0.3, 0.35], handR: [-0.2, 0.3] });
    return { tint: on ? 1.1 : 0.95, blur: on ? 1 : 0 };
  },
  // ===== DAY 3: THE SOLDIERS =====
  stand_up(s) { wardFire('dusk'); ST.mood = 'dusk';
    move(s, [0.8, 1.3, 0.7], [0.5, 1.35, 0.5], [-1.5, 1.0, -1.6], [46, 44], 0.006);
    const k = eio(clamp(s.u * 1.4)), wob = 0.06 * Math.sin(s.t * 3);
    ME.set({ ...stand({ facing: -1, eyes: 'half', look: [-0.6, -0.2], handL: [-0.45, lerp(0.6, 0.72, k)], handR: [-0.2, 0.6] }), hip: [0, lerp(0.55, 0.93, k)], lean: -0.25 * (1 - k) + wob, redLine: V3_RED['DAY 3'] }, [-1.0, 0, -1.4], camera, true);
  },
  window_city(s) { army3();
    move(s, P(3.2, 12.6, -9.3), P(2.6, 12.55, -9.3), [P(-8, 3, 26), P(-14, 3.5, 28)], [56, 52], 0.002);
    return { win: true };
  },
  cars_dead(s) { army3();
    move(s, P(-4, 12.4, -9.4), P(-5, 12.4, -9.4), [P(-34, 0.6, 25.5), P(-22, 0.6, 26)], [30, 26], 0.002);
    return { win: true };
  },
  tanks(s) { army3(); const x = -36 + s.tl * 3.2;
    move(s, P(-2, 12.4, -9.4), P(-3, 12.4, -9.4), [P(x - 3, 1.5, 24.5), P(x - 1, 1.5, 24.5)], [22, 20], 0.002);
    ST.tanks3 = [[P(x, 0, 25.6), Math.PI / 2, true, 0.3 * Math.sin(s.t * 0.4)]];
    squad(s, 4, P(-41, 0, 23.4), [1, 0], s.tl * 3.2, { k: 0, hires: false });
    return { win: true };
  },
  bunkers(s) { army3();
    move(s, P(-26, 12.4, -9.4), P(-28, 12.4, -9.4), [P(-37, 1.0, 31), P(-46, 1.0, 31)], [26, 24], 0.002);
    guard(0, P(-35.3, 0.15, 32.0), P(-35, 0, 20), { hires: false }); guard(1, P(-37.0, 0.15, 33.1), P(-60, 0, 26), { hires: false });
    const k = clamp(s.u * 1.3);
    guard(2, P(-51.2, 0.15, 31.8), P(-51, 0, 34), { hires: false, p: { lean: k > 0.5 ? -0.25 : 0 } }); guard(3, P(-49.6, 0.15, 30.9), P(-40, 0, 26), { hires: false });
    return { win: true };
  },
  soldiers_hospital(s) { army3();
    move(s, P(5, 9.6, -9.4), P(5.3, 9.5, -9.2), [P(-1.5, 0.5, 6.5), P(-1.5, 0.5, 4)], [50, 46], 0.002);
    squad(s, 5, P(-1.5, 0, 8 - 0), [0, -1], s.tl * 1.6, { k: 0, hires: false });
    guard(6, P(4.5, 0, -3.5), P(0, 0, 12), { hires: false });
    return { win: true };
  },
  four_floors(s) { wardFire('burn');
    move(s, [3.4, 1.55, -0.6], [3.2, 1.5, -0.9], [1.6, 1.25, -2.9], [46, 40], 0.003);
    ME.set({ ...stand({ facing: 0, eyes: 'wide', look: [0, -0.6], handL: [-0.3, 1.05], handR: [0.3, 1.05] }), redLine: V3_RED['DAY 3'] }, [1.6, 0, -2.9], camera, true);
    return { tint: 1 };
  },
  rose_bag(s) { return ins(s, g => { bg(g, 'floor');
      R(g, 160, 260, 1480, 640, '#2c3e5c', 160, 12); R(g, 260, 330, 1280, 500, '#1f2c42', 120, 0);
      g.save(); g.translate(560, 560); g.rotate(-0.1); R(g, -240, -170, 480, 340, '#3f5f8a', 30, 8); g.fillStyle = '#2f4a6e'; for (let i = -1; i <= 1; i++) g.fillRect(-220 + 0, i * 70 - 6, 440, 8); T(g, 'JEANS', 0, 0, '900 40px Montserrat', 'rgba(255,255,255,0.0)'); g.restore();
      g.save(); g.translate(990, 600); g.rotate(0.08); R(g, -230, -180, 460, 360, '#a8342c', 30, 8); g.strokeStyle = '#5e1b17'; g.lineWidth = 14; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(-230 + i * 0 + (i + 3) * 70, -180); g.lineTo(-230 + (i + 3) * 70, 180); g.stroke(); g.beginPath(); g.moveTo(-230, i * 55); g.lineTo(230, i * 55); g.stroke(); } g.restore();
      const k = eout(clamp((s.u - 0.15) / 0.4));
      g.save(); g.translate(1330, lerp(820, 470, k)); g.rotate(-0.25 + 0.25 * k); g.fillStyle = '#1f5fbf'; g.beginPath(); g.arc(0, 0, 150, Math.PI, 0); g.closePath(); g.fill(); g.lineWidth = 10; g.strokeStyle = ink; g.stroke(); g.fillStyle = '#17478f'; g.beginPath(); g.ellipse(140, 6, 130, 34, 0, 0, 7); g.fill(); g.stroke(); g.restore();
    }, { mood: 'dusk', tint: 0.9 }); },
  boots_stairs(s) { corrNight(); ST.corrLamp = 0.1; ST.doorsOpen = s.u > 0.5 ? 'some' : 0;
    setCam([3.0, 1.3, CZ + 1.05], [-6, 1.2, CZ], 44, s.t, 0.006);
    const x = -14 + s.tl * 1.4;
    ST.torch = [[x + 0.8, 1.5, CZ + 0.2], [x + 8, 0.9, CZ]];
    squad(s, 3, [x, 0, CZ], [1, 0], 0, { k: 0, hires: true });
    return { tint: 0.95 };
  },
  back_stairs(s) { riv('night'); ST.sunAt = STAIR; ST.hospStair = true;
    move(s, SW(-0.2, 3.2, 2.9), SW(-0.4, 3.0, 2.8), [SW(1.1, 2.6, 0.6), SW(1.1, 2.3, 0.0)], [60, 54], 0.01);
    const z = -1.0 + s.u * 2.6, at = SW(1.1, 3.7 - 0.6 * clamp(z + 1.05, 0, 2.7), z), d = sgn(screenSide(at, [0, 1]));
    const p = walk(s.u * 3.0, d, { lean: 0.12 }); p.hip[1] -= 0.04 * Math.abs(Math.sin(s.u * 14));
    ME.set({ ...p, handL: [0.5 * d, 0.95], armBendL: -d, eyes: 'wide' }, at, camera, true);
    return { tint: 0.85 };
  },
  loading_dock(s) { army3('burn'); ST.army = true;
    const d = s.tl * 0.9;
    setCam(P(11.6, 1.6, -35.6), P(8.6, 1.1, -30.2), 50, s.t, 0.005); ST.torch = [P(6.5, 3.2, -29), P(9.4, 0, -31)];
    walker(ME, P(9.4, 0, -30.6), [0.55, -0.83], d, { hires: true, lean: 0.14 });
    return { tint: 0.95 };
  },
  home_goal(s) { return ins(s, g => { bg(g, 'dark');
      g.strokeStyle = 'rgba(120,140,160,0.25)'; g.lineWidth = 2; for (let x = 200; x < 1700; x += 60) { g.beginPath(); g.moveTo(x, 120); g.lineTo(x, 1000); g.stroke(); } for (let y = 120; y < 1000; y += 60) { g.beginPath(); g.moveTo(200, y); g.lineTo(1650, y); g.stroke(); }
      g.fillStyle = '#2f6280'; g.beginPath(); g.moveTo(200, 560); g.bezierCurveTo(600, 480, 1100, 660, 1650, 560); g.lineTo(1650, 640); g.bezierCurveTo(1100, 740, 600, 560, 200, 640); g.fill();
      for (const [x, y] of [[520, 330], [760, 420], [380, 800], [1300, 300]]) { g.fillStyle = 'rgba(255,120,40,0.5)'; g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill(); }
      g.fillStyle = '#e8e2cf'; g.font = '800 36px "JetBrains Mono"'; g.textAlign = 'left';
      R(g, 330, 240, 70, 70, '#c4231a', 10, 6); T(g, 'H', 365, 277, '900 44px Montserrat', '#fff'); T(g, 'HOSPITAL', 420, 277, '800 36px "JetBrains Mono"', '#e8e2cf', 'left');
      R(g, 1330, 820, 80, 70, '#2f5a8a', 10, 6); T(g, 'HOME', 1430, 857, '800 40px "JetBrains Mono"', YELLOW, 'left');
      const k = eio(clamp(s.u * 1.2)); const pts = [[365, 310], [420, 470], [700, 520], [980, 640], [1120, 700], [1250, 800], [1370, 840]];
      g.strokeStyle = YELLOW; g.lineWidth = 12; g.setLineDash([28, 22]); g.beginPath(); g.moveTo(...pts[0]);
      const n = (pts.length - 1) * k; for (let i = 1; i <= Math.ceil(n); i++) { const a = pts[i - 1], b = pts[i], f = Math.min(1, n - (i - 1)); g.lineTo(lerp(a[0], b[0], f), lerp(a[1], b[1], f)); } g.stroke(); g.setLineDash([]);
      T(g, 'THE RIVER', 1500, 520, '800 32px "JetBrains Mono"', '#8fc1e0');
      T(g, '12 MILES', 900, 860, '900 64px Montserrat', '#fff');
    }, { mood: 'night', push: 1.12 }); },
  // ===== DAY 4: NIGHT ONLY =====
  day_hide(s) { street('day'); ST.army = true; ST.cap = false; const x = 40 - s.tl * 4;
    ST.tanks3 = [[P(x, 0, 25.8), -Math.PI / 2, false, 0]];
    setCam(P(9.0, 1.3, 39.0), P(14, 1.0, 26), 52, s.t, 0.004);
    ME.set({ ...crouch({ facing: 1, eyes: 'wide', look: [0.6, 0.2] }), hip: [0, 0.5] }, P(10.4, 0.05, 36.6), camera, true);
    return { tint: 0.9 };
  },
  night_eyes(s) { return ins(s, g => { bg(g, 'dark');
      const k = eio(clamp((s.u - 0.2) / 0.5));
      // a soldier at the end of a dark street: faint when looked at directly, clearer from the side
      g.fillStyle = '#0b0d12'; g.fillRect(150, 150, 1500, 820);
      const vis = lerp(0.12, 0.75, k);
      g.save(); g.globalAlpha = vis; g.strokeStyle = '#8a9aa8'; g.lineWidth = 16; g.lineCap = 'round';
      g.beginPath(); g.arc(900, 420, 40, 0, 7); g.stroke(); g.beginPath(); g.moveTo(900, 460); g.lineTo(900, 600); g.moveTo(900, 600); g.lineTo(860, 720); g.moveTo(900, 600); g.lineTo(940, 720); g.moveTo(900, 500); g.lineTo(850, 570); g.moveTo(900, 500); g.lineTo(960, 560); g.stroke(); g.restore();
      const ex = lerp(900, 640, k); // where you look
      g.strokeStyle = YELLOW; g.lineWidth = 8; g.beginPath(); g.ellipse(ex, 870, 80, 44, 0, 0, 7); g.stroke(); g.fillStyle = YELLOW; g.beginPath(); g.arc(ex, 870, 20, 0, 7); g.fill();
      g.setLineDash([20, 16]); g.beginPath(); g.moveTo(ex, 820); g.lineTo(ex + (900 - ex) * 0.2, 470); g.stroke(); g.setLineDash([]);
      T(g, k > 0.5 ? 'LOOK BESIDE IT' : 'LOOK STRAIGHT AT IT', 1300, 240, '900 48px Montserrat', k > 0.5 ? GREEN : '#ff6a5a');
    }, { mood: 'night', tint: 0.95 }); },
  freeze(s) { army3('night'); const sx = lerp(-40, -18, esin(s.u));
    ST.atr = [[P(-12, 0, 25.5), -Math.PI / 2 + 0.1, true]]; ST.search = P(sx, 0.5, 32.4);
    setCam(P(-31, 1.3, 26.5), P(-29, 1.2, 32.4), 46, s.t, 0.003);
    ME.set({ ...stand({ facing: 0, eyes: 'wide', look: [0.3, 0], handL: [-0.3, 0.6], handR: [0.3, 0.6] }), lean: 0 }, P(-29, 0.15, 32.6), camera, true);
    return { tint: 1 };
  },
  x_doors(s) { army3('night'); const d = s.tl * 0.8;
    setCam(P(-49.2, 1.4, 28.0), P(-51.5, 1.3, 32.9), 44, s.t, 0.004);
    walker(ME, P(-49.5, 0.15, 31.6), [-0.3, 0.6], Math.min(d, 1.6), { hires: true, lean: 0.12 });
    return { tint: 1 };
  },
  // ===== DAY 5: THE BASE =====
  base_park(s) { riv('morning'); ST.sunAt = GATE; ST.sunDir = FORD_SUN; ST.gate = 0;
    move(s, WIN_OUT, WIN_OUT, [Q(40, 2, 150), Q(42, 2, 150)], [30, 26], 0.002);
    for (let i = 0; i < 4; i++) guard(i, Q(35 + i * 3.2, 0.3, 146.5 - (i % 2) * 1.5), Q(40, 0, 120), { hires: false });
    return { tint: 0.95 };
  },
  trucks_people(s) { riv('morning'); ST.sunAt = GATE; ST.sunDir = FORD_SUN; const z = 128 + s.u * 20;
    move(s, WIN_OUT, WIN_OUT, [Q(41, 1.5, z + 4), Q(41, 1.5, z + 6)], [30, 28], 0.002);
    ST.btruck = [Q(41.5, 0.3, z), 0]; ST.gate = eio(clamp((s.u - 0.35) * 2.5)) * (1 - eio(clamp((s.u - 0.85) * 6)));
    for (let i = 0; i < 2; i++) guard(i, Q(36 + i * 8, 0.3, 147), Q(40, 0, 120), { hires: false });
    const civ = [V3S.crowd[3], V3S.crowd[0]]; civ.forEach((f, i) => f.set(stand({ facing: 0, eyes: 'wide' }), Q(41.1 + i * 0.7, 1.1, z - 3.2), camera, false));
    return { tint: 0.95 };
  },
  honey_wound(s) { return ins(s, g => { legArt(g, { red: 0.46, open: true, pen: 0.42, penLabel: 'DAY 2' });
      g.save(); g.translate(1350, 300); R(g, -120, -170, 240, 300, 'rgba(230,160,40,0.95)', 40, 10); R(g, -110, -220, 220, 70, '#f4f1e8', 14, 8); T(g, 'HONEY', 0, -20, '900 46px Montserrat', '#5a3a10'); g.restore();
      const k = clamp((s.u - 0.3) * 2); g.fillStyle = `rgba(230,160,40,${0.7 * k})`; g.beginPath(); g.ellipse(620, 566, 110 * k + 1, 50 * k + 1, 0, 0, 7); g.fill();
    }, { mood: 'day' }); },
  // ===== DAY 6: THE DRAIN =====
  engines_close(s) { army3('night'); const x = -70 + s.tl * 4;
    ST.tanks3 = [[P(x, 0, 25.5), Math.PI / 2, true, 0]];
    setCam(P(-12, 0.5, 30.6), P(-30, 1.2, 25.5), 40, s.t, 0.01);
    ME.set({ ...crouch({ facing: -1, eyes: 'wide' }), hip: [0, 0.5] }, P(-14.5, 0.15, 31.3), camera, true);
    return { tint: 1 };
  },
  storm_drain(s) { ST.set = 'drain'; ST.mood = 'night';
    move(s, [3.6, 1.5, DZ + 0.85], [2.9, 1.45, DZ + 0.7], [0, 1.25, DZ - 0.2], [50, 46], 0.004);
    ME.set({ ...stand({ facing: 0, eyes: 'wide', look: [0, 0.6], handL: [-0.35, 1.05], handR: [0.35, 1.05] }), hip: [0, 0.93] }, [0.5, 0, DZ + 0.15], camera, true);
    return { tint: 1 };
  },
  boots_over(s) { ST.set = 'drain'; ST.mood = 'night'; ST.boots = lerp(-2.4, 0.3, eout(clamp(s.u * 1.6))); ST.grateTorch = [lerp(0.8, 0.2, s.u), 0.1];
    setCam([2.4, 1.2, DZ + 0.3], [0, 2.4, DZ], 50, s.t, 0.002);
    return { tint: 0.95 };
  },
  soldier_voice(s) { ST.set = 'drain'; ST.mood = 'night'; ST.boots = 0.3; ST.grateTorch = [0.4 + 0.2 * Math.sin(s.t * 1.3), 0];
    setCam([0.9, 1.05, DZ + 0.5], [0.2, 2.6, DZ], 54, s.t, 0.003);
    guard(4, [-0.9, 2.3, DZ - 0.3], [0, 2.3, DZ + 2], { p: { lean: 0.05 } });
    ME.set({ ...stand({ facing: 0, eyes: 'wide', look: [0, 0.7], handL: [-0.3, 0.9], handR: [0.3, 0.9] }) }, [1.1, 0, DZ + 0.5], camera, true);
    return { tint: 0.9 };
  },
  flashlight_grate(s) { ST.set = 'drain'; ST.mood = 'night'; ST.boots = 0.3; ST.grateTorch = [lerp(-1.0, 0.6, esin(s.u)), lerp(0.2, -0.1, s.u)];
    setCam([2.3, 1.3, DZ + 0.9], [0, 1.4, DZ - 0.3], 54, s.t, 0.002);
    ME.set({ ...stand({ facing: 0, eyes: 'wide', look: [0, 0.8], handL: [-0.2, 0.7], handR: [0.2, 0.7] }) }, [0.7, 0, DZ + 0.15], camera, true);
    return { tint: 1 };
  },
  trucks_fade(s) { army3('night'); const x = -20 + s.tl * 4;
    ST.tanks3 = [[P(x, 0, 25.5), Math.PI / 2, true, 0]];
    setCam(P(-34, 0.5, 30.6), P(x, 1.2, 25.5), 34, s.t, 0.004);
    return { tint: 1 };
  },
  // ===== DAY 7: THE RIVER =====
  river(s) { riv('night'); ST.barrel = true; ST.beam = Q(lerp(10, 26, esin(s.u)), 0, -6);
    move(s, Q(10, 1.8, -36), Q(12, 1.8, -35.5), [Q(40, 4.5, -14), Q(40, 4.6, -14)], [34, 28], 0.003);
    for (let i = 0; i < 3; i++) guard(i, Q(38.6 + i * 1.3, 4.3, -14.5 - (i % 2) * 1.0), Q(30, 0, -40), { hires: false });
    return { tint: 1 };
  },
  // ===== DAY 8: THE SUBURBS =====
  suburbs(s) { sub3('predawn'); const x = -80 + s.tl * 0.8;
    setCam(V3S.sub.S(x - 4, 1.6, -4.6), V3S.sub.S(x + 8, 1.3, 1.5), 50, s.t, 0.004);
    walker(ME, V3S.sub.S(-80, 0.1, -4.8), [1, 0], s.tl * 0.8, { hires: true });
    return { tint: 1 };
  },
  line_stops(s) { return ins(s, g => legArt(g, { red: 0.36, open: false, pen: 0.42, penLabel: 'DAY 2', pen2: 0.36, pen2Label: 'DAY 8' }), { mood: 'night', tint: 0.9 }); },
  // ===== DAY 9: HOME =====
  house_reach(s) { sub3('predawn'); const S = V3S.sub.S;
    move(s, S(-6, 1.5, -1.8), S(-5, 1.55, -2.4), [S(2, 2.2, -16), S(2, 2.0, -16)], [42, 36], 0.003);
    ME.set({ ...stand({ facing: 1, look: [1, 0.1] }) }, S(-3.2, 0.1, -5.6), camera, true);
    return { tint: 1 };
  },
  door_x(s) { sub3('predawn'); const S = V3S.sub.S;
    move(s, S(1.6, 1.5, -6.4), S(1.0, 1.4, -8.6), [S(0.5, 1.2, -12), S(0.5, 1.15, -12)], [44, 36], 0.002);
    return { tint: 1 };
  },
  house_empty(s) { home3('predawn'); const H = V3S.home.H;
    move(s, H(5.8, 1.6, 3.4), H(5.2, 1.55, 3.0), [H(-1.5, 1.2, -1.5), H(-0.5, 1.2, -1.2)], [56, 50], 0.004);
    ME.set({ ...stand({ facing: -1, look: [-1, 0.2], handL: [-0.4, 1.1], handR: [0.2, 0.5] }) }, H(-0.8, 0, 0.6), camera, true);
    return { tint: 1 };
  },
  note_rose(s) { home3('predawn'); const H = V3S.home.H;
    move(s, H(2.6, 1.7, 0.2), H(2.4, 1.45, -0.4), [H(2.2, 0.8, -0.95), H(2.2, 0.8, -0.95)], [44, 30], 0.002);
    ME.set({ ...stand({ facing: 1, eyes: 'half', look: [0.6, -0.8], handR: [0.45, 0.85] }), lean: 0.2 }, H(1.4, 0, -0.3), camera, true);
    return { tint: 1 };
  },
  note_text(s) { return ins(s, g => { bg(g, 'wood');
      g.save(); g.translate(900, 560); g.rotate(-0.04); R(g, -520, -420, 1040, 840, '#fbfaf2', 8, 6);
      g.strokeStyle = 'rgba(80,120,200,0.25)'; g.lineWidth = 3; for (let y = -330; y < 400; y += 78) { g.beginPath(); g.moveTo(-480, y); g.lineTo(480, y); g.stroke(); }
      g.restore();
      const lines = ['Steff,', "They're taking people from every street.", "I'm going to Dad's cabin at the lake,", 'through the forest. Come find me.', 'I love you.  R.', '                         Day 6'];
      hand(g, lines, 430, 210, 60, '#1d3f9a', 1.3, s.u * 1.25);
    }, { mood: 'morning', push: 1.1 }); },
  stay_day(s) { home3('day'); const H = V3S.home.H;
    move(s, H(4.6, 1.2, -2.6), H(4.4, 1.15, -2.2), [H(1.1, 0.6, 3.9), H(1.1, 0.6, 3.9)], [46, 42], 0.002);
    ME.set({ ...floorSit({ facing: 0, eyes: 'half', look: [0.4, 0.3] }) }, H(1.9, 0, 3.95), camera, true);
    return { tint: 1 };
  },
  // ===== DAY 10: THE CHOICE =====
  garage(s) { home3('dusk'); const H = V3S.home.H; const k = esin(s.u);
    if (s.u < 0.5) setCam(H(-1.4, 1.3, 1.4), H(-3.3, 0.4, 3.8), 44, s.t, 0.004);
    else setCam(H(8.0, 1.5, 2.6), H(10.5, 0.6, -3.9), 48, s.t, 0.004);
    return { tint: 1 };
  },
  x_date(s) { return ins(s, g => { bg(g, 'dark');
      g.save(); g.translate(500, 560); g.rotate(-0.05); R(g, -330, -260, 660, 520, '#fbfaf2', 8, 6); hand(g, ['... I love you.  R.', '', 'Day 6'], -280, -150, 64); g.restore();
      g.save(); g.translate(1320, 560); R(g, -300, -380, 600, 760, '#2f5a8a', 12, 10);
      g.strokeStyle = '#4fbf3a'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(-190, -230); g.lineTo(190, 170); g.moveTo(190, -230); g.lineTo(-190, 170); g.stroke();
      T(g, '7', 200, 260, '900 170px Montserrat', '#4fbf3a'); g.restore();
      const k = clamp((s.u - 0.4) * 3); if (k > 0) { T(g, 'NOTE: DAY 6', 500, 230, '900 50px Montserrat', `rgba(255,210,58,${k})`); T(g, 'SOLDIERS: DAY 7', 1320, 120, '900 50px Montserrat', `rgba(255,90,70,${k})`); }
    }, { mood: 'day', push: 1.16 }); },
  doubt(s) { home3('dusk'); const H = V3S.home.H;
    move(s, H(-0.4, 1.5, 0.4), H(-0.7, 1.45, 0.8), [H(-2.9, 0.9, 3.5), H(-2.9, 0.9, 3.5)], [48, 42], 0.002);
    ME.set({ ...stand({ facing: 0, eyes: 'open', look: [-0.6, -0.4], handL: [-0.3, 0.6], handR: [0.3, 0.6] }) }, H(-2.4, 0, 3.1), camera, true);
    return { tint: 0.95 };
  },
  cabin_option(s) { return ins(s, g => { bg(g, 'sheet'); g.fillStyle = '#eeeeea'; g.fillRect(0, 0, IW, IH);
      g.save(); g.translate(900, 470); g.rotate(-0.06);
      R(g, -380, -430, 760, 880, '#f7f5ee', 6, 6); g.fillStyle = '#7fb0d8'; g.fillRect(-340, -390, 680, 560); g.fillStyle = '#2f5a3a'; g.fillRect(-340, -90, 680, 260);
      for (let i = 0; i < 9; i++) { g.fillStyle = '#244a30'; g.beginPath(); g.moveTo(-340 + i * 85, -40); g.lineTo(-300 + i * 85, -200 - (i % 3) * 40); g.lineTo(-260 + i * 85, -40); g.fill(); }
      g.fillStyle = '#5a7fa0'; g.fillRect(-340, 90, 680, 80); // the lake
      g.fillStyle = '#8a5a3a'; g.fillRect(40, -60, 200, 130); g.fillStyle = '#5a3a2a'; g.beginPath(); g.moveTo(20, -55); g.lineTo(140, -140); g.lineTo(260, -55); g.fill();
      // two little figures: Steff in the blue cap, Rose in mustard
      for (const [x, col, cap] of [[-150, '#a8342c', true], [-60, '#e0b040', false]]) { g.strokeStyle = ink; g.lineWidth = 14; g.beginPath(); g.moveTo(x, 40); g.lineTo(x, -40); g.moveTo(x, 40); g.lineTo(x - 20, 110); g.moveTo(x, 40); g.lineTo(x + 20, 110); g.stroke(); g.fillStyle = col; g.fillRect(x - 24, -40, 48, 70); g.fillStyle = '#efe7d4'; g.beginPath(); g.arc(x, -75, 32, 0, 7); g.fill(); g.lineWidth = 6; g.stroke(); if (cap) { g.fillStyle = '#1f5fbf'; g.beginPath(); g.arc(x, -82, 33, Math.PI, 0); g.fill(); } else { g.fillStyle = '#6b3a22'; g.beginPath(); g.arc(x, -82, 34, Math.PI, 0); g.fill(); g.fillRect(x - 34, -82, 14, 60); g.fillRect(x + 20, -82, 14, 60); } }
      g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.moveTo(-120, 0); g.lineTo(-90, 0); g.stroke();
      T(g, 'the cabin ♥', 0, 290, '700 84px Caveat', '#222'); g.restore();
      R(g, 860, 70, 80, 60, '#c4231a', 30, 6);
    }, { mood: 'day', push: 1.14 }); },
  base_option(s) { sub3('night'); const S = V3S.sub.S;
    move(s, S(30, 2.0, 2.0), S(29, 2.0, 2.0), [S(-200, 18, 0), S(-200, 16, 4)], [22, 18], 0.002);
    return { tint: 1 };
  },
  choice(s) { sub3('night'); const S = V3S.sub.S;
    move(s, S(4, 1.4, 8), S(4.5, 1.5, 9), [S(2, 1.2, 0), S(2, 1.3, 0)], [52, 48], 0.003);
    ME.set({ ...stand({ facing: 0, look: [0, 0.1] }) }, S(2, 0.1, -1.2), camera, true);
    return { choice: true, tint: 0.95 };
  },
};

Object.assign(SHOTS, v3shots);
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
const SPEAKER = { radio: ['RADIO', '#b42318'], ford: ["MILLER'S FORD · RADIO", '#2a7a3a'], wire: ['WIRE', '#111216'], raider: ['RAIDER', '#4d5440'], ama: ['NURSE', '#2a7a7a'], rose: ['ROSE · HER NOTE', '#b8452c'] };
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
  const [ct1, ct2] = TL.choiceTitle || ["MILLER'S FORD", 'OR ALONE?'];
  ctx.strokeText(ct1, 0, 0); ctx.fillStyle = '#fff'; ctx.fillText(ct1, 0, 0);
  ctx.strokeText(ct2, 0, 130); ctx.fillStyle = YELLOW; ctx.fillText(ct2, 0, 130);
  ctx.restore();
  const pill = (x, label, col, d) => {
    const s = back((u - d) / 0.2); if (s <= 0) return;
    ctx.save(); ctx.translate(x, 760); ctx.scale(s, s);
    ctx.font = '900 46px Montserrat'; const pw = ctx.measureText(label).width + 100;
    ctx.fillStyle = col; rr(-pw / 2, -55, pw, 110, 55); ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 4); ctx.restore();
  };
  const [a, b] = TL.choice || ['GO TO THE FORD', 'TRAVEL ALONE'];
  pill(OUT_W / 2 - 440, a, '#22b04b', 0.15);
  pill(OUT_W / 2 + 440, b, '#e0302a', 0.25);
  if (u > 0.35) { ctx.fillStyle = `rgba(255,255,255,${0.75 + 0.25 * Math.sin(t * 6)})`; ctx.font = '700 34px "JetBrains Mono"'; ctx.fillText('COMMENT BELOW ↓', OUT_W / 2, 900); }
  ctx.restore();
}
function endCard(u) {
  ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, OUT_W, OUT_H);
  ctx.save(); ctx.textAlign = 'center'; ctx.globalAlpha = eout(u / 0.15);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '700 34px "JetBrains Mono"'; ctx.fillText('T E N   D A Y S   D A R K', OUT_W / 2, 360);
  ctx.fillStyle = '#fff'; ctx.font = '230px Anton'; ctx.fillText('PART 2', OUT_W / 2, 610);
  ctx.fillStyle = YELLOW; ctx.font = '800 44px "JetBrains Mono"'; ctx.fillText('FOLLOWS YOUR CHOICE', OUT_W / 2, 690);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; rr(OUT_W / 2 - 300, 760, 600, 90, 45); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '800 36px Montserrat'; ctx.fillText('COMMENT · SUBSCRIBE', OUT_W / 2, 818);
  ctx.restore();
}

// looking through the little window in Room 14's door
function peepFrame() {
  ctx.save(); ctx.fillStyle = '#4f665c';
  ctx.beginPath(); ctx.rect(0, 0, OUT_W, OUT_H); ctx.roundRect(OUT_W / 2 - 420, 90, 840, 900, 24); ctx.fill('evenodd');
  ctx.strokeStyle = '#c9cdd0'; ctx.lineWidth = 26; ctx.beginPath(); ctx.roundRect(OUT_W / 2 - 420, 90, 840, 900, 24); ctx.stroke();
  ctx.fillStyle = 'rgba(180,210,220,0.08)'; ctx.fillRect(OUT_W / 2 - 420, 90, 840, 900);
  ctx.restore();
}
// ---------- frame ----------
function seek(t) {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start);
  const line = lineAt(t);
  FIGS.forEach(f => { f.hide(); f.mesh.scale.setScalar(1); });
  SPRITES.forEach(s => s.hide());
  doorPivot.children[0].children.at(-2).position.x = -0.06;
  ME = steffFor(t);
  resetState();
  if (shot.name === 'end_card') { endCard((t - shot.start) / (shot.end - shot.start)); return; }
  const s = { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
  const fn = SHOTS[shot.name];
  if (!fn) throw new Error(`no shot "${shot.name}"`);
  const opt = fn(s) || {};
  if (V3) FIGS.forEach(f => { if (f.mesh.visible && f.mesh.rotation.x === 0) f.mesh.rotation.y = Math.atan2(camera.position.x - f.mesh.position.x, camera.position.z - f.mesh.position.z); }); // shots may place figures before the camera
  applyState(t);
  lens.uniforms.frame.value = Math.round(t * FPS);
  const tint0 = opt.tint ?? 1, tint = tint0 < 0.05 ? tint0 : Math.min(1, tint0 + 0.1); lens.uniforms.tint.value.set(tint, tint, tint); // dark scenes a touch brighter
  composer.render();
  ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
  // overlay
  if (opt.win) winFrame();
  if (opt.lids) lids(opt.lids);
  hud(dayAt(t), t);
  if (opt.peep) peepFrame();
  if (line.tag) trickTag(line, t);
  if (opt.ticker) ticker(opt.ticker, t);
  if (opt.card) placeCard(s.u, opt.card);
  if (opt.title) titleCard(opt.title, s.u);
  if (opt.choice) choiceCard((t - shot.start) / 3, t);
  else caption(line, t);
  for (const c of CHAPTERS) if (t >= c.from && t <= c.to) dayCard(c, t);
}

window.seek = seek;
// framing check: set up frame t without rendering and report heads cut by the frame edge, dogs half out of frame
window.check = t => {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start), line = lineAt(t);
  FIGS.forEach(f => { f.hide(); f.mesh.scale.setScalar(1); }); SPRITES.forEach(s => s.hide());
  ME = steffFor(t); resetState();
  if (shot.name === 'end_card') return [];
  const opt = SHOTS[shot.name]({ t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line }) || {};
  if (ST.set === 'insert' || ST.set === 'black' || opt.peep) return [];
  camera.updateMatrixWorld();
  const res = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const name = f => f === ME ? 'Steff' : f === wire ? 'Wire' : raiders.includes(f) ? 'raider' : militia.includes(f) ? 'guard' : 'settler';
  for (const f of FIGS) {
    if (!f.mesh.visible || !f._head || Math.abs(f.mesh.rotation.x) > 0.1) continue;
    f.mesh.updateMatrixWorld();
    const c = f.mesh.localToWorld(V(f._head[0], f._head[1], 0)).project(camera), top = f.mesh.localToWorld(V(f._head[0], f._head[1] + 0.22, 0)).project(camera);
    if (c.z > 1 || c.z < -1) continue;
    if (Math.abs(c.x) > 1.05 || c.y > 1.05 || c.y < -1.05) continue; // fully out: not a cut
    if (top.y > 1.0) res.push(`${name(f)} head cut at top`);
    else if (Math.abs(c.x) > 0.93) res.push(`${name(f)} head at the ${c.x > 0 ? 'right' : 'left'} edge`);
  }
  for (const d of SPRITES) {
    if (!d.mesh.visible) continue; d.mesh.updateMatrixWorld();
    const sc = d.mesh.scale.x, c = d.mesh.localToWorld(V(0, 0.55, 0)).project(camera);
    if (c.z > 1) continue;
    if (Math.abs(c.x) < 1.1 && Math.abs(c.y) < 1.1 && (Math.abs(c.x) > 0.85 || Math.abs(c.y) > 0.85)) res.push(`dog at the frame edge`);
  }
  return res;
};
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
window.dbg = c => eval(c);
