// THE LAST TRAIN, Part 5 ("The Night She Left", GO INSIDE version). window.seek(t) draws frame t, a pure function of time.
// Sets: your street from Part 4 (recap + going inside), and a new house interior 200 m away: a dim hallway to the
// front door, and the kitchen as it was twenty years ago (yellow wallpaper, radio, table, back door with coat hook).
// Your mother appears alive in the kitchen (STYLE.woman, the woman from the train); you at six are a scaled Figure.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Figure, STYLE, stand, sit, walk } from './stick.js';
import * as O from './overlay.js';

const OUT_W = 1080, OUT_H = 1920, FPS = 30;
const q = new URLSearchParams(location.search);
const SCALE = +(q.get('scale') || 0.6667);
const RW = Math.round(OUT_W * SCALE), RH = Math.round(OUT_H * SCALE);

const TL = await (await fetch(q.get('timeline') || '../build/timeline.json')).json();
const LINES = TL.lines;
const byShot = Object.fromEntries(LINES.map(l => [l.shot, l]));
const cutOf = l => (l === LINES[0] ? 0 : l.start - 0.1);
const wordT = (l, text) => (l.words.find(w => w.text.toLowerCase().replace(/[^a-z0-9:']/g, '').startsWith(text)) || l.words[0]).start;

// ---------- helpers ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = x => 1 - Math.pow(1 - clamp(x), 3);
const lv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (t, f, seed = 0) => { const i = Math.floor(t * f), k = t * f - i; return lerp(hash(i + seed * 97), hash(i + 1 + seed * 97), smooth(k)) * 2 - 1; };
const sgn = v => (v >= 0 ? 1 : -1);

// ---------- renderer (same look as Parts 1-3) ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(RW, RH, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060a');
scene.fog = new THREE.Fog('#05060a', 14, 40);
const camera = new THREE.PerspectiveCamera(55, RW / RH, 0.05, 160);

const composer = new EffectComposer(renderer);
composer.setSize(RW, RH);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(RW / 2, RH / 2), 0.42, 0.45, 0.92));
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, frame: { value: 0 }, vignette: { value: 1.0 }, grain: { value: 0.05 }, fringe: { value: 0.0025 }, aspect: { value: RW / RH }, tint: { value: new THREE.Vector3(1, 1, 1) } },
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
      col *= mix(1.0, smoothstep(0.95, 0.15, length(c*vec2(1.0,0.85))), vignette*0.85);
      col += (h(vUv*vec2(1013.0, 1931.0)) - 0.5) * grain;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(lens);
composer.addPass(new OutputPass());

const out = document.getElementById('film');
out.width = OUT_W; out.height = OUT_H;
const ctx = out.getContext('2d');

await Promise.all(['900 40px Montserrat', '800 40px Montserrat', '700 40px Montserrat', '600 40px Montserrat', '40px Anton', '800 40px "JetBrains Mono"', '700 40px "JetBrains Mono"', '500 40px "JetBrains Mono"'].map(f => document.fonts.load(f)));

const box = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
};
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 4; return t;
}
const speckle = (base, dots, n, seed) => (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { c.fillStyle = dots[i % dots.length]; c.fillRect(hash(i + seed) * w, hash(i * 3 + seed) * h, 1 + hash(i + 7) * 2, 1 + hash(i + 9) * 2); }
};

// ---------- set 2: your street (built 100 m away, toggled per shot) ----------
const SZ = 100; // street origin z
const street = new THREE.Group(); street.position.set(0, 0, SZ); scene.add(street);
const S = (x, y, z) => [x, y, z + SZ]; // street-local -> world
const asphalt = mat('#1d1f23', { map: canvasTex(256, 256, speckle('#202227', ['#2a2c31', '#17181b', '#33353a'], 2600, 5), [30, 3]), roughness: 0.95 });
const concrete = mat('#6b6a66', { map: canvasTex(256, 256, (c, w, h) => { speckle('#706f6a', ['#7a7974', '#605f5b'], 1800, 13)(c, w, h); c.strokeStyle = '#4e4d4a'; c.lineWidth = 3; for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }, [40, 1]), roughness: 0.9 });
const lawn = mat('#16251a', { map: canvasTex(256, 256, speckle('#18281c', ['#1f3424', '#112016', '#24402b'], 4000, 21), [20, 2]), roughness: 1 });
box(90, 0.1, 10, asphalt, 0, -0.05, -5, street, false);           // road z -10..0
box(90, 0.16, 0.25, mat('#8a8984'), 0, 0.03, 0.12, street, false); // curb
box(90, 0.12, 2.5, concrete, 0, 0.0, 1.5, street, false);          // sidewalk z 0.25..2.75
box(90, 0.1, 4.6, lawn, 0, -0.01, 5.05, street, false);            // front lawns z 2.75..7.35
for (let x = -40; x <= 40; x += 6) box(2.6, 0.012, 0.14, mat('#9c9373', { roughness: 0.7 }), x, 0.006, -5, street, false); // centre line
// path to your door
box(1.1, 0.13, 4.6, concrete, 0, 0.0, 5.05, street, false);
// houses: facade at z = 7.4, depth 7; yours at x = 0
const HOUSE_COLS = ['#5b5f6b', '#6b5a4c', '#4f5f58', '#6a6460', '#585466'];
const kitchenMat = mat('#000', { emissive: '#ffbf6e', emissiveIntensity: 2.6 });
const darkWin = mat('#0b0d12', { roughness: 0.15, metalness: 0.6 });
let doorGlass, frontDoor; const doorFrames = [];
for (let i = -3; i <= 3; i++) {
  const x = i * 11, mine = i === 0, col = HOUSE_COLS[(i + 3) % HOUSE_COLS.length];
  const g = new THREE.Group(); g.position.set(x, 0, 0); street.add(g);
  box(9, 4.6, 7, mat(col, { roughness: 0.85 }), 0, 2.3, 10.9, g);
  // roof: a long prism
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 5.6, 2.2, 4, 1), mat('#2a2523'));
  roof.rotation.set(0, Math.PI / 4, 0); roof.scale.set(1.15, 1, 0.9); roof.position.set(0, 5.7, 10.9); g.add(roof);
  // windows (dark) + one lit kitchen in your house
  for (const [wx, wy] of [[-2.8, 1.5], [2.8, 1.5], [-2.8, 3.4], [2.8, 3.4], [0, 3.4]]) {
    const lit = mine && wx > 0 && wy < 2;
    box(1.5, 1.1, 0.06, mat('#1a1b1e'), wx, wy, 7.39, g, false);
    box(1.3, 0.9, 0.04, lit ? kitchenMat : darkWin, wx, wy, 7.37, g, false);
    if (lit) { box(0.05, 0.9, 0.05, mat('#2b2420'), wx, wy, 7.34, g, false); box(1.3, 0.05, 0.05, mat('#2b2420'), wx, wy, 7.34, g, false); }
  }
  // door + step
  const fr = box(1.4, 2.4, 0.1, mat('#1a1b1e'), 0, 1.2, 7.41, g, false); if (mine) doorFrames.push(fr);
  const d = box(1.0, 2.1, 0.08, mat(mine ? '#5a2d22' : '#2e3036', { roughness: 0.6 }), 0, 1.05, 7.33, g);
  const gl = box(0.6, 0.7, 0.02, mat('#06080c', { roughness: 0.05, metalness: 0.9 }), 0, 1.55, -0.05, d, false);
  box(0.08, 0.04, 0.06, mat('#c9a94e', { metalness: 0.8, roughness: 0.3 }), 0.36, 1.0 - 1.05, -0.06, d, false);
  box(1.8, 0.16, 0.9, concrete, 0, 0.08, 6.95, g);
  if (mine) { frontDoor = d; doorGlass = gl; }
  // low hedge between lots
  box(0.6, 0.8, 4.4, mat('#0f1c13'), 5.5, 0.4, 5.1, g);
}
// streetlights on the sidewalk edge
const LAMP_X = [-16, -5, 8, 19];
const lampHeads = [], lampLights = [];
for (const x of LAMP_X) {
  box(0.14, 4.6, 0.14, mat('#2b2d31', { metalness: 0.5, roughness: 0.5 }), x, 2.3, 0.45, street);
  box(1.2, 0.08, 0.1, mat('#2b2d31'), x, 4.55, 0.95, street, false);
  lampHeads.push(box(0.55, 0.1, 0.3, mat('#000', { emissive: '#ffc27a', emissiveIntensity: 5 }), x, 4.48, 1.45, street, false));
  const sp = new THREE.SpotLight('#ffbd73', 90, 16, 0.95, 0.5, 1.3);
  sp.position.set(...S(x, 4.4, 1.45)); sp.target.position.set(...S(x, 0, 1.6));
  sp.castShadow = x === -5 || x === 8; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0004; sp.shadow.radius = 3;
  scene.add(sp, sp.target); lampLights.push(sp);
}
// kitchen glow spilling onto the lawn
const kitchenLight = new THREE.PointLight('#ffb766', 9, 9, 1.4); kitchenLight.position.set(...S(2.8, 1.5, 6.6)); scene.add(kitchenLight);
// porch light (off) + cold moonlight so nothing goes black
const moon = new THREE.DirectionalLight('#7f9ad8', 1.1); moon.position.set(...S(-6, 9, -8)); moon.target.position.set(...S(0, 0, 4)); scene.add(moon, moon.target);
const doorFill = new THREE.PointLight('#8fa6e0', 4, 7, 1.5); doorFill.position.set(...S(1.6, 2.6, 4.8)); scene.add(doorFill);
const streetLights = [...lampLights, kitchenLight, moon, doorFill];
const hemi = new THREE.HemisphereLight('#a9c4ff', '#20242b', 0.5); scene.add(hemi);

// ---------- set 3: inside the house (built 200 m away) ----------
// hallway: x -0.8..0.8, z 0 (front door) .. 6 (kitchen doorway). Kitchen: x -2.6..2.6, z 6..11.
const IZ = 200;
const house = new THREE.Group(); house.position.set(0, 0, IZ); scene.add(house);
const I = (x, y, z) => [x, y, z + IZ];
const H = 2.6;
const wallpaper = mat('#d9b545', { map: canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#dcb948'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#c9a336'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 10, h);
  c.fillStyle = '#efd77a'; for (let y = 16; y < h; y += 64) for (let x = 21; x < w; x += 64) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.beginPath(); c.arc(x + 32, y + 32, 6, 0, 7); c.fill(); }
}, [3, 1.2]), roughness: 0.9 });
const hallWall = mat('#5d5a55', { map: canvasTex(128, 128, speckle('#5f5c57', ['#55524d', '#67645e'], 900, 31), [4, 1]), roughness: 0.95 });
const lino = mat('#bfb7a3', { map: canvasTex(256, 256, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#2f4a5a' : '#e4dcc4'; c.fillRect(x * 32, y * 32, 32, 32); } }, [3, 3]), roughness: 0.6 });
const boards = mat('#4a3426', { map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#4b3527'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2e2018'; c.lineWidth = 3; for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }, [2, 6]), roughness: 0.8 });
const wood = mat('#7a5232', { roughness: 0.7 });
const cream = mat('#e8e0cc', { roughness: 0.6 });
// hallway
box(1.6, 0.05, 6, boards, 0, -0.025, 3, house, false);
box(0.1, H, 6, hallWall, -0.85, H / 2, 3, house);
box(0.1, H, 6, hallWall, 0.85, H / 2, 3, house);
box(1.8, 0.1, 6, mat('#3b3936'), 0, H + 0.05, 3, house, false);
// front door wall + door (hinged at x = -0.5, opens inward toward +z)
box(0.35, H, 0.12, hallWall, -0.68, H / 2, -0.06, house); box(0.35, H, 0.12, hallWall, 0.68, H / 2, -0.06, house);
box(1.0, H - 2.1, 0.12, hallWall, 0, 2.1 + (H - 2.1) / 2, -0.06, house);
const doorPivot = new THREE.Group(); doorPivot.position.set(-0.5, 0, 0.02); house.add(doorPivot);
const inDoor = box(1.0, 2.1, 0.06, mat('#5a2d22', { roughness: 0.6 }), 0.5, 1.05, 0, doorPivot);
box(0.6, 0.7, 0.02, mat('#0d1a2e', { emissive: '#203a66', emissiveIntensity: 0.5, roughness: 0.05 }), 0, 0.5, 0.035, inDoor, false); // glass: night outside
const bolt = box(0.05, 0.12, 0.03, mat('#c9a94e', { metalness: 0.8, roughness: 0.3 }), 0.36, 0.25, 0.05, inDoor, false);
box(0.08, 0.04, 0.06, mat('#c9a94e', { metalness: 0.8, roughness: 0.3 }), 0.36, -0.05, 0.05, inDoor, false);
const outside = box(1.4, 2.4, 0.05, mat('#000', { emissive: '#18263f', emissiveIntensity: 1 }), 0, 1.1, -1.2, house, false); // the night beyond the door
// framed photo + coat rack in the hall
box(0.03, 0.4, 0.3, mat('#2a2018'), 0.79, 1.55, 2.2, house, false);
// kitchen front wall with a doorway (x -0.6..0.6)
box(2.0, H, 0.12, wallpaper, -1.6, H / 2, 6.0, house); box(2.0, H, 0.12, wallpaper, 1.6, H / 2, 6.0, house);
box(1.2, H - 2.15, 0.12, wallpaper, 0, 2.15 + (H - 2.15) / 2, 6.0, house);
// kitchen
box(5.2, 0.05, 5, lino, 0, -0.025, 8.5, house, false);
box(0.1, H, 5, wallpaper, -2.65, H / 2, 8.5, house);
box(0.1, H, 5, wallpaper, 2.65, H / 2, 8.5, house);
const backWall = new THREE.Group(); house.add(backWall);
box(5.4, H, 0.1, wallpaper, 0, H / 2, 11.05, backWall);
box(5.4, 0.1, 5.2, mat('#7d7666'), 0, H + 0.05, 8.5, house, false);
// back wall: window (night) + wall clock
box(1.3, 0.95, 0.04, mat('#06090f', { emissive: '#0b1528', emissiveIntensity: 1, roughness: 0.05 }), 1.2, 1.55, 10.98, backWall, false);
box(1.42, 0.08, 0.08, cream, 1.2, 1.04, 10.95, backWall, false); box(0.05, 0.95, 0.05, cream, 1.2, 1.55, 10.95, backWall, false);
const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 32), mat('#f4efe2', { roughness: 0.4 }));
clockFace.rotation.x = Math.PI / 2; clockFace.position.set(-0.9, 1.95, 10.97); backWall.add(clockFace);
// counter + cupboards along the right wall, the radio on it
box(0.65, 0.9, 3.6, mat('#7d8c6b'), 2.3, 0.45, 8.6, house); box(0.7, 0.05, 3.7, mat('#d8d2c2'), 2.28, 0.92, 8.6, house);
box(0.4, 0.6, 3.6, mat('#7d8c6b'), 2.42, 1.95, 8.6, house);
const radio = box(0.42, 0.26, 0.2, mat('#8a2f22', { roughness: 0.5 }), 2.25, 1.08, 9.6, house);
box(0.02, 0.14, 0.22, mat('#e9dcb5', { emissive: '#ffcf7a', emissiveIntensity: 0.6 }), -0.22, 0.02, 0, radio, false);
// fridge (old, rounded look) by the back
box(0.75, 1.75, 0.7, mat('#e9e4d5', { roughness: 0.35 }), 2.2, 0.875, 10.5, house);
// table + chairs in the middle
const TABLE = [0.1, 8.6];
box(1.3, 0.05, 0.85, wood, TABLE[0], 0.76, TABLE[1], house);
for (const [dx, dz] of [[-0.58, -0.36], [0.58, -0.36], [-0.58, 0.36], [0.58, 0.36]]) box(0.05, 0.76, 0.05, wood, TABLE[0] + dx, 0.38, TABLE[1] + dz, house);
box(1.36, 0.01, 0.9, mat('#c0392b', { map: canvasTex(64, 64, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#c84a3a' : '#efe6d4'; c.fillRect(x * 8, y * 8, 8, 8); } }, [3, 2]) }), TABLE[0], 0.79, TABLE[1], house, false); // checked tablecloth
// the boy's drawing: a crayon train
const drawing = box(0.3, 0.004, 0.22, mat('#fff', { map: canvasTex(256, 190, (c, w, h) => {
  c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, w, h);
  c.lineWidth = 6; c.strokeStyle = '#2c4fa8'; c.strokeRect(30, 70, 150, 60); c.strokeRect(180, 50, 50, 80);
  c.fillStyle = '#f2c230'; for (let x = 45; x < 170; x += 40) c.fillRect(x, 82, 26, 22);
  c.strokeStyle = '#141418'; for (const x of [60, 120, 205]) { c.beginPath(); c.arc(x, 138, 14, 0, 7); c.stroke(); }
  c.strokeStyle = '#c3261d'; c.beginPath(); c.moveTo(10, 160); c.lineTo(250, 160); c.stroke();
  c.fillStyle = '#141418'; c.font = 'bold 26px sans-serif'; c.fillText('MOM + ME', 40, 40);
}) }), TABLE[0] + 0.25, 0.8, TABLE[1] - 0.1, house, false);
drawing.rotation.y = 0.2;
const chair = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; house.add(g);
  box(0.42, 0.04, 0.42, wood, 0, 0.46, 0, g); box(0.42, 0.5, 0.04, wood, 0, 0.73, -0.2, g);
  for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(0.04, 0.46, 0.04, wood, dx, 0.23, dz, g); };
chair(TABLE[0] + 0.95, TABLE[1], -Math.PI / 2); chair(TABLE[0] - 0.95, TABLE[1], Math.PI / 2);
// back door (left wall) with coat hook
box(0.08, 2.1, 0.95, mat('#6d4a33'), -2.6, 1.05, 9.9, house);
box(0.06, 0.06, 0.5, mat('#3a2a20'), -2.58, 1.75, 8.9, house, false);
const coat = box(0.08, 0.9, 0.45, mat('#7a2b2b'), -2.55, 1.3, 8.9, house);
// lamp over the table
const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 24, 1, true), mat('#f3e3b0', { emissive: '#ffd27a', emissiveIntensity: 0.8, side: THREE.DoubleSide }));
shade.position.set(TABLE[0], 2.1, TABLE[1]); house.add(shade);
box(0.01, 0.45, 0.01, mat('#222'), TABLE[0], 2.42, TABLE[1], house, false);
const lamp = new THREE.PointLight('#ffc77a', 7, 9, 1.3); lamp.position.set(...I(TABLE[0], 2.02, TABLE[1])); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.002; lamp.shadow.radius = 3;
const kFill = new THREE.PointLight('#ffd9a0', 3.0, 8, 1.5); kFill.position.set(...I(-0.8, 2.2, 6.6));
const spill = new THREE.PointLight('#ffb766', 2.5, 6, 1.6); spill.position.set(...I(0, 2.3, 5.4)); // kitchen light spilling into the hall
const hallMoon = new THREE.PointLight('#7f9ad8', 0.7, 4, 1.6); hallMoon.position.set(...I(0.5, 2.3, 2.2));
scene.add(lamp, kFill, spill, hallMoon);
const houseLights = [lamp, kFill, spill, hallMoon];

function useSet(which) {
  const inside = which === 'house';
  house.visible = inside; houseLights.forEach(l => (l.visible = inside));
  street.visible = !inside; streetLights.forEach(l => (l.visible = !inside));
  scene.fog.near = inside ? 20 : 16; scene.fog.far = inside ? 60 : 60;
  scene.background.set(inside ? '#05060a' : '#05060a');
  hemi.intensity = inside ? 0.25 : 0.5;
}
function houseLook(t, hall = 1) {
  lamp.intensity = 7 * (1 + noise(t, 3, 5) * 0.03);
  spill.intensity = 2.5 * hall;
}

// ---------- figures ----------
const MOTHER = { body: '#050506', line: '#050506', mark: 'hair' }; // on the street (Part 4): a black silhouette
const you = new Figure(STYLE.you), mother = new Figure(STYLE.woman), mom = new Figure(MOTHER), boy = new Figure(STYLE.you);
for (const f of [you, mother, mom, boy]) scene.add(f.mesh);
const KID = 0.62;
const ticket3d = box(0.16, 0.07, 0.004, mat('#eadfc0', { emissive: '#eadfc0', emissiveIntensity: 0.15 }), 0, 0, 0, scene, false);
function screenSide(at, dirWorld) {
  const dx = camera.position.x - at[0], dz = camera.position.z - at[2];
  const th = Math.atan2(dx, dz);
  return dirWorld[0] * Math.cos(th) - dirWorld[1] * Math.sin(th);
}
// walker along world x from x0 by d metres (dir = +1/-1 in world x)
function walkX(fig, at0, d, dirX, o = {}, hires = false) {
  const at = [at0[0] + d * dirX, at0[1], at0[2]];
  fig.set(walk(Math.max(0, d), sgn(screenSide(at, [dirX, 0])), o), at, camera, hires);
  return at;
}
function standAt(fig, at, o = {}, hires = false) { fig.set(stand(o), at, camera, hires); }

// ---------- camera ----------
function setCam(pos, look, fov, t, shake = 0, roll = 0) {
  const sx = noise(t, 1.3, 1) * shake, sy = noise(t, 1.1, 2) * shake, sz = noise(t, 0.9, 3) * shake * 0.5;
  camera.position.set(pos[0] + sx, pos[1] + sy, pos[2] + sz);
  camera.up.set(0, 1, 0);
  camera.lookAt(look[0] + sx * 0.5, look[1] + sy * 0.5, look[2]);
  camera.rotateZ(roll + noise(t, 0.7, 4) * shake * 0.3);
  camera.fov = fov; camera.updateProjectionMatrix();
}


// ---------- timing ----------
const T_END = TL.duration;
const L = byShot;
function streetLook(t) {
  lampLights.forEach((l, i) => (l.intensity = 90 * (i === 0 && hash(Math.floor(t * 7)) > 0.9 ? 0.5 : 1)));
  lampHeads.forEach((m, i) => (m.material.emissiveIntensity = 5 * (i === 0 && hash(Math.floor(t * 7)) > 0.9 ? 0.5 : 1)));
}
const DOOR_SPOT = S(0, 0, 6.75), MOM_DOOR = S(0.6, 0, 5.75), WALK_Z = 1.4;

// house positions (world)
const AT_DOOR = I(0.12, 0, 0.45);            // you, just inside, back to the front door
const BOY_SEAT = I(TABLE[0] + 0.95, 0, TABLE[1]);
const MOM_TABLE = I(TABLE[0] + 0.55, 0, TABLE[1] + 1.0);
const IN_DOORWAY = I(0.0, 0, 6.15);

function placeBoy(o = {}, hires = false) {
  boy.set(sit({ facing: 0, eyes: o.eyes || 'open', look: o.look || [0.1, -0.7], headTilt: o.headTilt || -0.08,
    handR: [0.2, 0.62], handL: [-0.14, 0.58] }), BOY_SEAT, camera, hires);
  boy.mesh.scale.setScalar(KID); boy.mesh.position.y += 0.2;
}
function doorAngle(k) { doorPivot.rotation.y = -1.45 * k; }

// ---------- shots ----------
const SHOTS = {
  mother_kitchen(s) { // hook: back against the front door, inside; down the hall, she crosses the lit kitchen
    useSet('house'); houseLook(s.t); doorAngle(0);
    setCam(lv(I(-0.48, 1.55, 0.95), I(-0.42, 1.52, 1.5), eio(s.u)), I(0.08, 1.15, 7.2), 46, s.t, 0.006);
    standAt(you, I(0.42, 0, 0.42), { eyes: 'wide', look: [-0.2, 0], handL: [-0.25, 0.5], handR: [0.25, 0.5] });
    walkX(mother, I(-1.7, 0, 8.1), 1.0 * s.tl, 1, { eyes: 'open' });
    return { tint: [1.0, 0.97, 0.92] };
  },
  list_recap(s) { return { insert: 'mine', u: s.u }; },
  grave_recap(s) { return s.u < 0.4 ? { grave: 'wide', u: s.u / 0.4 } : { grave: 'close', u: (s.u - 0.4) / 0.6 }; },
  voice_recap(s) { // Part 4's street: you walk home, a black figure keeps pace behind you
    useSet('street'); streetLook(s.t);
    const d = 0.9 * s.tl;
    setCam(lv(S(12.8 + d * 0.8, 2.5, 5.4), S(12.6 + d * 0.8, 2.45, 5.1), s.u), S(8.4 + d * 0.85, 0.55, 1.4), 48, s.t, 0.006);
    walkX(you, S(8.9, 0, WALK_Z), d, 1, { eyes: 'open', look: [0.4, 0] });
    walkX(mom, S(6.9, 0, WALK_Z), d, 1, { lean: 0.04 });
    return { tint: [0.92, 0.95, 1.05] };
  },
  rule7(s) { // at your front door, her hand almost on your shoulder
    useSet('street'); streetLook(s.t);
    setCam(lv(S(-1.5, 1.8, 2.9), S(-1.3, 1.78, 3.2), s.u), S(0.2, 1.25, 7.0), 46, s.t, 0.004);
    standAt(you, DOOR_SPOT, { facing: 0, eyes: 'back', handR: [0.3, 1.0] });
    standAt(mom, MOM_DOOR, { handR: [0.42, 1.38], handL: [-0.2, 0.42] });
    return { rule: true, tint: [0.92, 0.95, 1.05] };
  },
  vote_callback(s) { // from the hall: the door swings open, you step in, it swings shut
    useSet('house'); houseLook(s.t, 0.6);
    setCam(lv(I(0.4, 1.55, 4.4), I(0.35, 1.55, 4.0), s.u), I(-0.05, 1.1, 0), 46, s.t, 0.004);
    const k = s.u;
    doorAngle(k < 0.25 ? eout(k / 0.25) : 1 - eio((k - 0.62) / 0.33));
    standAt(you, lv(I(0.05, 0, -0.7), AT_DOOR, eio((k - 0.12) / 0.45)), { eyes: 'wide', look: [0, 0] });
  },
  lock_clicks(s) { // close on the door: you turn the deadbolt
    useSet('house'); houseLook(s.t, 0.6); doorAngle(0);
    const tk = wordT(s.line, 'lock');
    bolt.rotation.z = -Math.PI / 2 * eout((s.t - tk + 0.2) / 0.25);
    setCam(lv(I(0.55, 1.55, 4.2), I(0.5, 1.5, 3.8), s.u), I(0.05, 1.0, 0), 40, s.t, 0.003);
    standAt(you, I(-0.12, 0, 0.5), { eyes: 'back', handR: [0.3, 1.25] });
  },
  kitchen_light(s) { // down the hall toward the glowing doorway
    useSet('house'); houseLook(s.t); doorAngle(0); bolt.rotation.z = -Math.PI / 2;
    const d = 0.55 * s.tl;
    setCam(lv(I(-0.3, 1.62, 0.5), I(-0.25, 1.6, 1.2), s.u), I(0.05, 1.2, 7.5), 48, s.t, 0.004);
    you.set(walk(d, 1, { eyes: 'back' }), I(0.3, 0, 3.5 + d), camera);
  },
  old_kitchen(s) { // through the doorway: yellow wallpaper, the old radio, the table set for two
    useSet('house'); houseLook(s.t);
    setCam(lv(I(-0.25, 1.62, 5.3), I(-0.1, 1.56, 6.7), eio(s.u)), lv(I(0.4, 1.3, 10.5), I(0.9, 1.2, 10.5), s.u), 62, s.t, 0.004);
    return { tint: [1.04, 0.99, 0.9] };
  },
  radio_date(s) { return { insert: 'calendar', u: s.u }; },
  boy_table(s) { // the boy at the table, drawing a train
    useSet('house'); houseLook(s.t);
    setCam(lv(I(0.2, 1.5, 6.5), I(0.35, 1.3, 7.3), eio(s.u)), I(BOY_SEAT[0], 0.8, TABLE[1]), 48, s.t, 0.003);
    placeBoy({ eyes: s.u > 0.7 ? 'happy' : 'open' }, true);
    return { tint: [1.04, 0.99, 0.9] };
  },
  mother_coat(s) { // by the back door: she takes her coat off the hook
    useSet('house'); houseLook(s.t);
    coat.visible = s.u < 0.45;
    setCam(lv(I(0.6, 1.5, 6.3), I(0.3, 1.48, 6.6), s.u), I(-1.9, 1.15, 8.9), 50, s.t, 0.003);
    const k = smooth((s.u - 0.3) / 0.5);
    standAt(mother, I(-2.05, 0, 8.75), { facing: -1, eyes: 'open', look: [-0.3, 0], handL: [lerp(-0.35, -0.2, k), lerp(1.55, 1.25, k)], handR: [lerp(-0.2, 0.18, k), lerp(1.2, 1.3, k)] }, true);
    placeBoy();
    return { tint: [1.04, 0.99, 0.9] };
  },
  ticket(s) { return { insert: 'ticket', u: s.u, zoom: 0 }; },
  ticket_name(s) { return { insert: 'ticket', u: s.u, zoom: 1 }; },
  took_place(s) { // behind you in the doorway: her, the boy, the table
    useSet('house'); houseLook(s.t);
    setCam(lv(I(0.0, 1.65, 5.3), I(0.05, 1.62, 5.8), s.u), I(0.75, 1.1, 9.0), 50, s.t, 0.003); // your eyes, from the doorway
    standAt(mother, MOM_TABLE, { eyes: 'closed', look: [0.3, -0.4], handR: [0.3, 1.0] });
    ticket3d.visible = true; ticket3d.position.set(MOM_TABLE[0] + 0.3, 1.02, MOM_TABLE[2] - 0.05);
    placeBoy({ eyes: 'happy' });
  },
  she_sees(s) { // your eyes: she kisses the boy's head, straightens, and looks right at you
    useSet('house'); houseLook(s.t);
    setCam(lv(I(0.75, 1.55, 5.9), I(0.8, 1.52, 6.4), eio(s.u)), I(0.85, 1.35, 9.0), 52, s.t, 0.003);
    const k = s.u < 0.45 ? 1 : 1 - eio((s.u - 0.45) / 0.3);
    standAt(mother, MOM_TABLE, { lean: 0.45 * k, headTilt: 0.2 * k, eyes: k > 0.5 ? 'closed' : 'wide', look: [0, 0], handL: [-0.25, 0.5], handR: [0.3, 1.0 - 0.2 * k] }, true);
    placeBoy({ eyes: 'happy', look: [0, 0.2], headTilt: 0 }, true);
    return { tint: [1.02, 0.98, 0.92] };
  },
  clock(s) { return { insert: 'clock', u: s.u }; },
  stakes(s) { // from behind her by the back wall: her with the ticket, the boy at the table, you in the doorway
    useSet('house'); houseLook(s.t);
    backWall.visible = false;
    setCam(lv(I(0.25, 1.65, 12.9), I(0.25, 1.62, 12.5), s.u), I(0.25, 1.1, 6.2), 50, s.t, 0.004);
    standAt(you, I(0.05, 0, 6.35), { eyes: 'wide', look: [0, 0] }, true);
    standAt(mother, I(-0.45, 0, 9.5), { eyes: 'back', handR: [0.3, 1.0] }, true);
    ticket3d.visible = true; ticket3d.position.set(-0.18, 1.0, 9.45 + IZ); ticket3d.rotation.set(0, 0, 0.3);
    placeBoy({ eyes: 'wide', look: [-0.3, 0], headTilt: 0 });
    return { tint: [1.0, 0.96, 0.9] };
  },
  choice(s) {
    useSet('house'); houseLook(s.t);
    backWall.visible = false;
    setCam(lv(I(0.25, 1.62, 12.5), I(0.25, 1.55, 11.6), eout(s.u)), I(0.25, 1.1, 6.2), 50, s.t, 0.005);
    standAt(you, I(0.05, 0, 6.35), { eyes: 'wide', look: [0, 0] });
    standAt(mother, I(-0.45, 0, 9.5), { eyes: 'back', handR: [0.3, 1.0] });
    placeBoy({ eyes: 'wide', look: [-0.3, 0], headTilt: 0 });
    return { choice: true, tint: 0.7 };
  },
};
// ---------- clipboard insert (2D, full frame) ----------
const NAMES = ['M. ORTEGA', 'D. HALE', 'R. KOWALSKI', 'J. PRICE', 'A. NOVAK', 'T. BRENNAN', 'STEFF'];
const HER = 'MARIE';
function pen(c, x, y) {
  c.save(); c.translate(x + 6, y - 6); c.rotate(0.7);
  c.fillStyle = '#141418'; c.fillRect(-14, -220, 28, 220);
  c.fillStyle = '#c3261d'; c.fillRect(-14, -220, 28, 40);
  c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.lineTo(0, 34); c.closePath(); c.fillStyle = '#d9d5c8'; c.fill();
  c.restore();
}
function clipboardInsert(c, mode, u, t) {
  c.save();
  c.fillStyle = mode === 'blank' ? 'rgba(6,8,12,0.9)' : 'rgba(4,5,8,0.82)'; c.fillRect(0, 0, OUT_W, OUT_H);
  const ly = -250 + (NAMES.length - 1) * 108, ny = ly + 108;
  const zoom = { mine: 1.0 + 0.06 * u, blank: 1.05 + 0.15 * eio(u) }[mode];
  const fy = { blank: 150 + 50 * eio(u) }[mode] || 0;
  c.translate(OUT_W / 2 + noise(t, 0.8, 9) * 6, 880 + noise(t, 0.7, 8) * 6); c.rotate(-0.03); c.scale(zoom, zoom); c.translate(0, -fy);
  c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 50;
  c.fillStyle = '#7c5d3a'; c.beginPath(); c.roundRect(-380, -520, 760, 1220, 26); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = mode === 'blank' ? '#d8cfb8' : '#ede6d3'; c.fillRect(-340, -440, 680, 1110); // under a streetlight: warmer, dimmer
  c.fillStyle = '#9da0a4'; c.beginPath(); c.roundRect(-130, -560, 260, 110, 18); c.fill();
  c.strokeStyle = '#141418'; c.lineWidth = 6; c.stroke();
  c.fillStyle = '#2a2b2f'; c.font = '700 34px "JetBrains Mono"'; c.textAlign = 'left';
  c.fillText('PASSENGERS · LINE 4', -300, -370);
  c.fillRect(-300, -350, 600, 4);
  c.font = '900 64px Montserrat';
  NAMES.forEach((n, i) => {
    const y = -250 + i * 108, last = i === NAMES.length - 1;
    c.fillStyle = last ? '#141418' : '#3d3e44';
    c.fillText(n, -290, y);
    const k = last && mode === 'mine' ? 0 : 1;
    if (k > 0) { const w = c.measureText(n).width + 12; c.strokeStyle = '#c3261d'; c.lineWidth = 9; c.beginPath(); c.moveTo(-300, y - 22 + (i % 2) * 6); c.lineTo(-300 + (w + 10) * k, y - 22 + (i % 2) * 6 + (-4 + (i % 2) * -8) * k); c.stroke(); }
  });
  if (mode === 'blank') {
    c.fillStyle = '#1a2a6c';
    c.save(); c.translate(-290, ny); c.transform(1, 0, -0.22, 1, 0, 0); c.font = '700 72px Montserrat'; c.fillText(HER, 0, 0); c.restore();
    const by = ny + 108;
    c.fillStyle = '#3d3e44'; c.font = '700 40px "JetBrains Mono"'; c.fillText('8.', -336, by - 6);
    c.strokeStyle = '#3d3e44'; c.lineWidth = 4; c.setLineDash([22, 14]); c.beginPath(); c.moveTo(-280, by + 6); c.lineTo(280, by + 6); c.stroke(); c.setLineDash([]);
    // the pen comes down and rests on the empty line, waiting
    const k = eout((u - 0.15) / 0.45);
    pen(c, lerp(260, 20, k), lerp(by - 300, by - 4, k) + Math.sin(t * 2.3) * 2);
  }
  c.restore();
}

// ---------- gravestone (memory flash) ----------
function graveInsert(c, mode, u, t) {
  c.save();
  const g = c.createLinearGradient(0, 0, 0, OUT_H); g.addColorStop(0, '#0b1018'); g.addColorStop(0.6, '#141b24'); g.addColorStop(1, '#070a0e');
  c.fillStyle = g; c.fillRect(0, 0, OUT_W, OUT_H);
  const zoom = mode === 'close' ? 2.1 + 0.25 * eio(u) : 1.0 + 0.25 * eio(u);
  const fy = mode === 'close' ? -120 : 0;
  c.translate(OUT_W / 2 + noise(t, 0.5, 3) * 4, 1000 + noise(t, 0.4, 4) * 4); c.scale(zoom, zoom); c.translate(0, -fy);
  const m = c.createRadialGradient(0, -260, 40, 0, -100, 700); m.addColorStop(0, 'rgba(160,185,220,0.22)'); m.addColorStop(1, 'rgba(160,185,220,0)');
  c.fillStyle = m; c.fillRect(-900, -1100, 1800, 1800);
  c.fillStyle = '#0d1410'; c.fillRect(-900, 330, 1800, 600);
  for (let i = 0; i < 160; i++) { const x = -800 + hash(i) * 1600, h = 20 + hash(i + 50) * 40; c.strokeStyle = '#18241b'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 340); c.lineTo(x + (hash(i + 9) - 0.5) * 18, 340 - h); c.stroke(); }
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 40;
  c.fillStyle = '#6d7276'; c.beginPath(); c.moveTo(-250, 340); c.lineTo(-250, -160); c.arc(0, -160, 250, Math.PI, 0); c.lineTo(250, 340); c.closePath(); c.fill();
  c.shadowBlur = 0; c.strokeStyle = '#2b2e31'; c.lineWidth = 10; c.stroke();
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(${hash(i) > 0.5 ? '40,44,48' : '140,146,150'},0.35)`; c.fillRect(-230 + hash(i + 3) * 460, -330 + hash(i + 7) * 650, 3 + hash(i) * 6, 3 + hash(i + 1) * 6); }
  c.textAlign = 'center';
  const carve = (txt, y, font) => { c.font = font; c.fillStyle = 'rgba(200,205,210,0.5)'; c.fillText(txt, 2, y + 3); c.fillStyle = '#2a2d30'; c.fillText(txt, 0, y); };
  carve('IN LOVING MEMORY', -170, '700 28px "JetBrains Mono"');
  carve(HER, -60, '110px Anton');
  carve('BELOVED MOTHER', 20, '700 30px "JetBrains Mono"');
  c.fillStyle = '#2a2d30'; c.fillRect(-90, 70, 180, 4);
  c.restore();
  if (mode === 'wide') { const a = clamp(1 - u / 0.12); if (a > 0) { c.fillStyle = `rgba(220,235,255,${0.6 * a})`; c.fillRect(0, 0, OUT_W, OUT_H); } }
}


// ---------- wallpaper backdrop for 2D inserts ----------
function paperWall(c) {
  c.fillStyle = '#b8952f'; c.fillRect(0, 0, OUT_W, OUT_H);
  for (let x = 0; x < OUT_W; x += 90) { c.fillStyle = '#a8862a'; c.fillRect(x, 0, 28, OUT_H); }
  c.fillStyle = 'rgba(245,220,130,0.55)';
  for (let y = 40; y < OUT_H; y += 180) for (let x = 60; x < OUT_W + 90; x += 180) { c.beginPath(); c.arc(x, y, 16, 0, 7); c.fill(); c.beginPath(); c.arc(x + 90, y + 90, 16, 0, 7); c.fill(); }
  const v = c.createRadialGradient(OUT_W / 2, 900, 200, OUT_W / 2, 900, 1250); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.75)');
  c.fillStyle = v; c.fillRect(0, 0, OUT_W, OUT_H);
}

// ---------- calendar on the kitchen wall: NOVEMBER 2006, the 5th circled ----------
function calendarInsert(c, u, t) {
  paperWall(c);
  c.save();
  const z = 1.0 + 0.12 * eio(u);
  c.translate(OUT_W / 2 + noise(t, 0.6, 3) * 5, 880 + noise(t, 0.5, 4) * 5); c.rotate(0.025); c.scale(z, z);
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 40;
  c.fillStyle = '#f4efe2'; c.fillRect(-380, -480, 760, 980);
  c.shadowBlur = 0;
  c.fillStyle = '#3a6b8c'; c.fillRect(-380, -480, 760, 330); // picture: a lake
  c.fillStyle = '#5c8a5a'; c.beginPath(); c.moveTo(-380, -230); c.lineTo(-180, -330); c.lineTo(20, -250); c.lineTo(220, -340); c.lineTo(380, -260); c.lineTo(380, -150); c.lineTo(-380, -150); c.fill();
  c.fillStyle = '#c3261d'; c.font = '78px Anton'; c.textAlign = 'center'; c.fillText('NOVEMBER 2006', 0, -60);
  c.font = '700 26px "JetBrains Mono"'; c.fillStyle = '#555';
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  days.forEach((d, i) => c.fillText(d, -300 + i * 100, 0));
  c.font = '800 44px "JetBrains Mono"'; c.fillStyle = '#2a2b2f';
  for (let d = 1; d <= 30; d++) { const i = d + 1, col = i % 7, row = Math.floor(i / 7); c.fillText(String(d), -300 + col * 100, 70 + row * 90); }
  // the 5th: circled in red, drawn on as we watch
  const k = eout((u - 0.35) / 0.4), cx = -300 + 6 * 100, cy = 70 - 14;
  c.strokeStyle = '#c3261d'; c.lineWidth = 9; c.beginPath(); c.ellipse(cx, cy, 52, 44, -0.2, -1.2, -1.2 + Math.PI * 2.1 * k); c.stroke();
  c.restore();
}

// ---------- ticket: LAST TRAIN, tonight, your name on it ----------
function ticketInsert(c, u, t, zoom) {
  c.save();
  c.fillStyle = 'rgba(14,10,6,1)'; c.fillRect(0, 0, OUT_W, OUT_H);
  const g = c.createRadialGradient(OUT_W / 2, 860, 50, OUT_W / 2, 860, 900); g.addColorStop(0, 'rgba(255,190,110,0.28)'); g.addColorStop(1, 'rgba(255,190,110,0)');
  c.fillStyle = g; c.fillRect(0, 0, OUT_W, OUT_H);
  const k = zoom ? 1 : eout(u / 0.3);
  const sc = zoom ? 1.55 + 0.25 * eio(u) : 1.0 + 0.05 * u;
  c.translate(OUT_W / 2 + noise(t, 0.8, 9) * 5, lerp(1300, 860, k) + noise(t, 0.7, 8) * 5); c.rotate(lerp(0.25, -0.06, k)); c.scale(sc, sc);
  if (zoom) c.translate(60, -95);
  // her hand (pale, like the woman on the train) holding it
  c.fillStyle = '#d7d5d0'; c.strokeStyle = '#141418'; c.lineWidth = 10;
  c.beginPath(); c.ellipse(-330, 150, 110, 70, 0.4, 0, 7); c.fill(); c.stroke();
  c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = 40;
  c.fillStyle = '#eadfc0'; c.beginPath(); c.roundRect(-400, -200, 800, 400, 14); c.fill();
  c.shadowBlur = 0;
  c.strokeStyle = '#7a2a22'; c.lineWidth = 5; c.strokeRect(-370, -170, 740, 340);
  c.setLineDash([10, 10]); c.beginPath(); c.moveTo(220, -170); c.lineTo(220, 170); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#7a2a22'; c.textAlign = 'center';
  c.font = '700 30px "JetBrains Mono"'; c.fillText('LINE 4 · NIGHT SERVICE', -75, -115);
  c.font = '96px Anton'; c.fillText('LAST TRAIN', -75, -10);
  c.fillStyle = '#141418'; c.font = '800 40px "JetBrains Mono"'; c.fillText('TONIGHT · 12:00 AM', -75, 50);
  c.textAlign = 'left'; c.font = '700 28px "JetBrains Mono"'; c.fillStyle = '#7a2a22'; c.fillText('PASSENGER:', -330, 128);
  c.save(); c.translate(-120, 132); c.transform(1, 0, -0.22, 1, 0, 0); c.fillStyle = '#1a2a6c'; c.font = '700 64px Montserrat'; c.fillText('STEFF', 0, 0); c.restore();
  c.textAlign = 'center';
  c.save(); c.translate(295, 0); c.rotate(-Math.PI / 2); c.fillStyle = '#7a2a22'; c.font = '700 34px "JetBrains Mono"'; c.fillText('Nº 0001', 0, 12); c.restore();
  c.restore();
}

// ---------- the kitchen clock: 11:47 ----------
function clockInsert(c, u, t) {
  paperWall(c);
  c.save();
  const z = 1.0 + 0.18 * eio(u);
  c.translate(OUT_W / 2 + noise(t, 0.6, 3) * 4, 860 + noise(t, 0.5, 4) * 4); c.scale(z, z);
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 50;
  c.fillStyle = '#e1dccd'; c.beginPath(); c.arc(0, 0, 400, 0, 7); c.fill();
  c.shadowBlur = 0; c.strokeStyle = '#8a2f22'; c.lineWidth = 34; c.stroke();
  c.fillStyle = '#2a2b2f'; c.font = '70px Anton'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) { const a = h / 12 * Math.PI * 2; c.fillText(String(h), Math.sin(a) * 300, -Math.cos(a) * 300); }
  for (let m = 0; m < 60; m++) { const a = m / 60 * Math.PI * 2, r0 = m % 5 ? 345 : 330; c.lineWidth = m % 5 ? 4 : 9; c.beginPath(); c.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); c.lineTo(Math.sin(a) * 365, -Math.cos(a) * 365); c.stroke(); }
  const hand = (a, len, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(-Math.sin(a) * 40, Math.cos(a) * 40); c.lineTo(Math.sin(a) * len, -Math.cos(a) * len); c.stroke(); };
  const sec = Math.floor(u * 4) + 12;
  hand((11 + 47 / 60) / 12 * Math.PI * 2, 200, 22, '#141418');
  hand((47 + sec / 60) / 60 * Math.PI * 2, 290, 14, '#141418');
  hand(sec / 60 * Math.PI * 2, 310, 5, '#c3261d');
  c.fillStyle = '#141418'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill();
  c.restore();
}

// ---------- shot list ----------
const SHOTLIST = LINES.map(l => ({ name: l.shot, start: cutOf(l), line: l }));
const endLine = LINES[LINES.length - 1];
const endIdx = SHOTLIST.findIndex(s => s.name === 'endcard');
SHOTLIST[endIdx].name = 'choice';
SHOTLIST.splice(endIdx + 1, 0, { name: 'endcard', start: wordT(endLine, 'follow') - 0.1, line: endLine });
SHOTLIST.forEach((s, i) => (s.end = i + 1 < SHOTLIST.length ? SHOTLIST[i + 1].start : T_END));
const choiceStart = SHOTLIST.find(s => s.name === 'choice').start;
function lineAt(t) { let l = LINES[0]; for (const x of LINES) if (t >= x.start - 0.1) l = x; return l; }
const clockOf = c => (c.includes(' ') ? c : c.startsWith('11') ? `${c} PM` : `${c} AM`);
const STREET_SHOTS = ['voice_recap', 'rule7'];

function seek(t) {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start);
  const line = lineAt(t);
  for (const f of [you, mother, mom, boy]) f.hide();
  ticket3d.visible = false; coat.visible = true; bolt.rotation.z = 0; backWall.visible = true;
  let opt = {};
  if (shot.name !== 'endcard') {
    const s = shot.name === 'choice'
      ? { t, tl: t - choiceStart, u: (t - choiceStart) / (T_END - choiceStart - 2), line }
      : { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
    if (SHOTS[shot.name]) opt = SHOTS[shot.name](s) || {};
    lens.uniforms.frame.value = Math.round(t * FPS);
    if (opt.insert || opt.grave) {
      ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, OUT_W, OUT_H);
      if (opt.insert === 'ticket') ticketInsert(ctx, opt.u, t, opt.zoom);
      else if (opt.insert === 'calendar') calendarInsert(ctx, opt.u, t);
      else if (opt.insert === 'clock') clockInsert(ctx, opt.u, t);
      else if (opt.insert) clipboardInsert(ctx, opt.insert, opt.u, t);
      if (opt.grave) graveInsert(ctx, opt.grave, opt.u, t);
    } else {
      const tint = opt.tint || 1;
      if (Array.isArray(tint)) lens.uniforms.tint.value.set(...tint); else lens.uniforms.tint.value.set(tint, tint, tint);
      composer.render(); ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
    }
  }
  if (shot.name === 'endcard') { O.endCard(ctx, (t - shot.start) / (shot.end - shot.start), TL.title, TL.episode || 5, '12:27 AM', 'PART'); return; }
  const where = STREET_SHOTS.includes(shot.name) ? 'HOME · ON FOOT' : ['list_recap', 'grave_recap'].includes(shot.name) ? 'LINE 4' : 'HOME';
  O.hud(ctx, TL.episode || 5, clockOf(line.clock), where, 'PART');
  if (opt.rule && line.rule) O.ruleSticker(ctx, line.rule[0], line.rule[1], (t - line.start + 0.1) / 1.2);
  if (opt.choice) O.choice(ctx, (t - choiceStart) / 3, t, ['DO YOU', 'STOP HER?'], TL.choice || ['STOP HER', 'LET HER GO']);
  else O.caption(ctx, line, t, opt.insert || opt.grave ? 1700 : 1330);
}

window.seek = seek;
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
