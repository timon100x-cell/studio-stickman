// THE LAST TRAIN, Part 4 ("Don't Look Back", TAKE IT version). window.seek(t) draws frame t, a pure function of time.
// Two sets: the home-station platform from world.js (the train stops, you step off, it doesn't leave) and a new
// suburban street (street.js-style boxes built here): dark houses, one lit kitchen window, streetlights, your front door.
// Your mother follows as a black silhouette; the door-glass "reflection" is a second camera at the mirrored eye
// position, drawn flipped into the glass. The inspector waits on the sidewalk under a streetlight.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Figure, STYLE, stand, sit, walk } from './stick.js';
import { buildWorld, drawLed, drawSign, DOOR_X } from './world.js';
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

// ---------- set 1: the train at your home station (world.js) ----------
const W = buildWorld(scene);
drawSign(W, 'HOME', false);
W.platLights.forEach(p => (p.userData.x0 = p.position.x));
const PLAT_X = 1.8; // platform offset with the train stopped (as at the end of Part 3)
W.platform.position.x = PLAT_X;
W.tunnelSide[-1].visible = false;
W.runway.visible = false;
const trainSet = [W.car, W.tunnel, W.platform, W.bag];
const trainLights = [W.key, ...W.fills, W.red, W.sweep[-1], W.sweep[1], ...W.platLights, W.runLight, W.cold];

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

function useSet(which) {
  const train = which === 'train';
  trainSet.forEach(o => (o.visible = train));
  W.tunnelSide[-1].visible = false; W.runway.visible = false;
  trainLights.forEach(l => (l.visible = train));
  street.visible = !train;
  streetLights.forEach(l => (l.visible = !train));
  scene.fog.near = train ? 14 : 16; scene.fog.far = train ? 40 : 60;
  W.hemi.intensity = train ? 0.15 : 0.5;
}

// ---------- figures ----------
const MOTHER = { body: '#050506', line: '#050506', mark: 'hair' }; // never seen directly: a black silhouette
// in the door glass she shows up pale, like she's lit from somewhere that isn't there
const GHOST = { body: '#a9b3c6', line: '#141418', mark: 'hair' };
const you = new Figure(STYLE.you), woman = new Figure(STYLE.woman), mom = new Figure(MOTHER), ghost = new Figure(GHOST), insp = new Figure(STYLE.attendant);
for (const f of [you, woman, mom, ghost, insp]) scene.add(f.mesh);
const clip = box(0.24, 0.32, 0.02, mat('#8a6a43'), 0, 0, 0, scene, false);
box(0.2, 0.26, 0.005, mat('#efe9da'), 0, -0.01, -0.012, clip, false);
const phone = box(0.07, 0.14, 0.012, mat('#111', { emissive: '#7fb2ff', emissiveIntensity: 0.6 }), 0, 0, 0, scene, false);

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
const T_DCLOSE = wordT(L.doors_close, 'close');
const T_STOP = wordT(L.footsteps, 'stop');      // you stop, the steps behind you stop

// train lights: steady, warm platform (it looks like home)
function trainLook(t) {
  W.key.intensity = 8; W.fills.forEach(p => (p.intensity = 2.0));
  W.tubes.forEach((m, i) => (m.material.emissiveIntensity = 1.3 * (i === 6 && hash(Math.floor(t * 11) + i) > 0.7 ? 0.2 : 1)));
  W.cold.intensity = 0.4; W.red.intensity = 0; W.redLamp.material.emissiveIntensity = 0; W.runLight.intensity = 0;
  W.sweep[-1].intensity = W.sweep[1].intensity = 0;
  W.platform.visible = true;
  W.lampMeshes.forEach(m => (m.visible = m.userData.side > 0));
  W.platLights.forEach(p => { p.position.x = p.userData.x0 + PLAT_X; p.color.set('#ffc98a'); p.intensity = 9; });
  W.platLampMeshes.forEach(m => { m.material.emissive.set('#ffd29a'); m.material.emissiveIntensity = 3.5; });
  const open = t < T_DCLOSE ? 1 : 1 - eio((t - T_DCLOSE) / 1.2);
  W.doorL.position.x = DOOR_X - 0.325 - open * 0.62; W.doorR.position.x = DOOR_X + 0.325 + open * 0.62;
  drawLed(W, 'LINE 4', 104);
}
function streetLook(t) {
  lampLights.forEach((l, i) => (l.intensity = 90 * (i === 0 && hash(Math.floor(t * 7)) > 0.9 ? 0.5 : 1)));
  lampHeads.forEach((m, i) => (m.material.emissiveIntensity = 5 * (i === 0 && hash(Math.floor(t * 7)) > 0.9 ? 0.5 : 1)));
}

// the woman stays on the train, in the window seat by the door
const WOMAN_SEAT = [1.2, 0, -0.95];
function placeWomanSeat(t, hires = false) { woman.set(sit({ facing: 0, look: [0, 0.2], eyes: 'open' }), WOMAN_SEAT, camera, hires); }

// street positions (world)
const DOOR_SPOT = S(0, 0, 6.75);                   // you, at your front door, facing it
const MOM_DOOR = S(0.6, 0, 5.75);                   // her, right behind you
const INSP_SPOT = S(-5, 0, 1.3);                   // the inspector, under the streetlight
const WALK_Z = 1.4;

// ---------- shots ----------
const SHOTS = {
  street_shadow(s) { // hook: you walk toward us under a streetlight; a black figure keeps pace behind you
    useSet('street'); streetLook(s.t);
    const d = 0.9 * s.tl;
    setCam(lv(S(12.8 + d * 0.8, 2.5, 5.4), S(12.6 + d * 0.8, 2.45, 5.1), s.u), S(8.4 + d * 0.85, 0.55, 1.4), 48, s.t, 0.006);
    walkX(you, S(8.9, 0, WALK_Z), d, 1, { eyes: 'open', look: [0.4, 0] });
    walkX(mom, S(6.9, 0, WALK_Z), d, 1, { lean: 0.04 });
    return { tint: [0.92, 0.95, 1.05] };
  },
  list_recap(s) { return { insert: 'mine', u: s.u }; },
  grave_recap(s) { return s.u < 0.4 ? { grave: 'wide', u: s.u / 0.4 } : { grave: 'close', u: (s.u - 0.4) / 0.6 }; },
  ticket_whisper(s) { return { insert: 'ticket', u: s.u }; },
  vote_callback(s) { // from the platform: you step off the train; she stays in her seat by the window
    useSet('train'); trainLook(s.t);
    setCam(lv([-2.0, 1.45, -3.4], [-1.8, 1.42, -3.3], s.u), [2.6, 1.0, -2.0], 50, s.t, 0.005);
    const k = clamp(s.tl / 1.2);
    if (k < 1) standAt(you, lv([DOOR_X, 0, -1.1], [DOOR_X, 0, -2.9], eio(k)), { eyes: 'open', look: [0.3, 0] });
    else walkX(you, [DOOR_X, 0, -2.9], 1.1 * (s.tl - 1.2), 1, { eyes: 'open' });
    placeWomanSeat(s.t);
  },
  rule7(s) { // walking the platform past the tiled wall
    useSet('train'); trainLook(s.t);
    const d = 1.1 * (s.t - L.vote_callback.start + 0.1 - 1.2);
    const at = [DOOR_X + d, 0, -4.6];
    setCam(lv([at[0] - 1.0, 1.35, -1.6], [at[0] - 0.4, 1.35, -1.6], s.u), [at[0] + 0.2, 1.0, -6.0], 58, s.t, 0.005);
    walkX(you, [DOOR_X, 0, -4.6], d, 1, { eyes: 'wide', look: [0.2, 0.2] });
    return { rule: true };
  },
  doors_close(s) { // wide down the platform: the doors close behind you, the train just sits there
    useSet('train'); trainLook(s.t);
    setCam(lv([-5.0, 1.6, -3.1], [-4.8, 1.6, -3.1], s.u), [4.0, 1.1, -2.6], 44, s.t, 0.004);
    walkX(you, [6.0, 0, -3.6], 1.1 * s.tl, 1, { eyes: 'open' });
    placeWomanSeat(s.t);
  },
  kitchen_light(s) { // wide street: every house dark except one kitchen window
    useSet('street'); streetLook(s.t);
    setCam(lv(S(8, 2.8, -6.5), S(7.2, 2.6, -6.0), eio(s.u)), S(0.6, 1.6, 4.5), 50, s.t, 0.004);
    walkX(you, S(-4.5, 0, WALK_Z), 1.1 * s.tl, 1, { eyes: 'open' });
  },
  footsteps(s) { // low on the sidewalk: your feet, and a pair behind you. You stop; they stop.
    useSet('street'); streetLook(s.t);
    const tl = Math.min(s.t, T_STOP) - s.line.start;
    const d = 1.0 * Math.max(0, tl);
    setCam(lv(S(1.2, 0.3, 2.4), S(1.2, 0.32, 2.3), s.u), S(-4.0, 0.55, WALK_Z), 44, s.t, 0.004);
    walkX(you, S(-6.4, 0, WALK_Z), d, 1, { eyes: 'wide' });
    walkX(mom, S(-9.4, 0, WALK_Z), d, 1, { lean: 0.03 });
  },
  phone_mom(s) { useSet('street'); streetLook(s.t); setCam(S(-1.6, 1.2, 2.8), S(-2.1, 0.9, 1.3), 50, s.t, 0.01); return { phone: true }; },
  phone_answer(s) { // you, frozen under the light with the phone at your ear; something dark behind you
    useSet('street'); streetLook(s.t);
    const at = S(-2.0, 0, WALK_Z);
    setCam(lv(S(1.0, 1.5, 2.4), S(0.7, 1.48, 2.3), s.u), S(-3.0, 1.1, 1.3), 44, s.t, 0.005);
    standAt(you, at, { eyes: 'wide', look: [0, 0.2], handR: [0.18, 1.48] }, true);
    phone.visible = true; phone.position.set(at[0] + 0.24, 1.48, at[2] + 0.05); phone.rotation.set(0, 0.4, 0.3);
    const k = smooth((s.u - 0.55) / 0.4);
    standAt(mom, S(-5.4 + 0.8 * k, 0, WALK_Z + 0.1), {});
    return { tint: [0.9, 0.94, 1.06] };
  },
  voice_behind(s) { // close on you: eyes wide, not turning
    useSet('street'); streetLook(s.t);
    const at = S(-2.0, 0, WALK_Z);
    setCam(lv(S(-1.4, 1.62, 3.3), S(-1.45, 1.61, 3.1), s.u), S(-2.0, 1.45, WALK_Z), 40, s.t, 0.003);
    standAt(you, at, { eyes: 'wide', look: [0.5, 0], handR: [0.18, 1.48] }, true);
    phone.visible = true; phone.position.set(at[0] + 0.24, 1.48, at[2] + 0.05); phone.rotation.set(0, 0.4, 0.3);
    return { tint: [0.88, 0.92, 1.08] };
  },
  hesitate(s) { // still close: you look down, you don't turn
    useSet('street'); streetLook(s.t);
    const at = S(-2.0, 0, WALK_Z);
    setCam(lv(S(-1.5, 1.6, 3.0), S(-1.55, 1.6, 2.85), s.u), S(-2.0, 1.45, WALK_Z), 38, s.t, 0.003);
    standAt(you, at, { eyes: s.u > 0.5 ? 'closed' : 'open', look: [0, -0.8], headTilt: -0.05 }, true);
    return { tint: [0.88, 0.92, 1.08] };
  },
  door_glass(s) { // over your shoulder at your front door: the dark glass
    useSet('street'); streetLook(s.t);
    const k = eout(s.u / 0.6);
    standAt(you, lv(S(0, 0, 5.2), DOOR_SPOT, k), { eyes: 'back' });
    setCam(lv(S(-1.6, 1.8, 2.6), S(-1.0, 1.75, 3.6), eio(s.u)), S(0.05, 1.4, 7.3), 44, s.t, 0.004);
  },
  reflection_mom(s) { return { mirror: 'mom', u: s.u }; },
  inspector_streetlight(s) { return { mirror: 'insp', u: s.u }; },
  inspector_pen(s) { return { insert: 'blank', u: s.u }; },
  stakes(s) { // side-on at the door: your hand on the handle, her hand almost on your shoulder
    useSet('street'); streetLook(s.t);
    setCam(lv(S(-1.5, 1.8, 2.9), S(-1.3, 1.78, 3.2), s.u), S(0.2, 1.25, 7.0), 46, s.t, 0.004);
    standAt(you, DOOR_SPOT, { facing: 0, eyes: 'back', handR: [0.3, 1.0] });
    const k = eio(s.u);
    standAt(mom, lv(S(0.3, 0, 5.4), MOM_DOOR, k), { handR: [lerp(0.3, 0.42, k), lerp(1.0, 1.38, k)], handL: [-0.2, 0.42] });
    standAt(insp, INSP_SPOT, { facing: 0, handR: [0.22, 1.05], handL: [0.12, 1.0] });
    clip.visible = true; clip.position.set(INSP_SPOT[0] + 0.1, 1.1, INSP_SPOT[2] + 0.12); clip.rotation.set(0.4, 0, 0);
  },
  choice(s) {
    useSet('street'); streetLook(s.t);
    setCam(lv(S(-1.3, 1.78, 3.2), S(-1.2, 1.76, 3.5), eout(s.u)), S(0.2, 1.25, 7.0), 46, s.t, 0.005);
    standAt(you, DOOR_SPOT, { facing: 0, eyes: 'back', handR: [0.3, 1.0] });
    standAt(mom, MOM_DOOR, { handR: [0.42, 1.38], handL: [-0.2, 0.42] });
    return { choice: true, tint: 0.7 };
  },
};

// ---------- the reflection in the door glass ----------
// A camera at your mirrored eye (behind the door) looks back at the street; the image is drawn flipped into the glass.
function renderMirror(mode, u, t) {
  useSet('street'); streetLook(t);
  frontDoor.visible = false; doorFrames.forEach(m => (m.visible = false));
  const k = eio(u);
  standAt(you, DOOR_SPOT, { eyes: 'wide', look: [0, 0.3], handR: [0.3, 1.0] });
  if (mode === 'mom') {
    standAt(ghost, MOM_DOOR, { handR: [lerp(0.25, 0.42, k), lerp(0.9, 1.38, k)], handL: [-0.2, 0.42], eyes: 'open', look: [0.2, 0] }, true);
    standAt(insp, INSP_SPOT, {});
    clip.visible = true; clip.position.set(INSP_SPOT[0] + 0.1, 1.1, INSP_SPOT[2] + 0.12); clip.rotation.set(0.4, 0, 0);
    setCam(lv(S(-0.1, 1.6, 8.6), S(-0.05, 1.6, 8.4), k), S(0.3, 1.4, 5.0), 46, t, 0.003);
  } else {
    standAt(ghost, MOM_DOOR, { handR: [0.42, 1.38], handL: [-0.2, 0.42], eyes: 'open' });
    standAt(insp, INSP_SPOT, { facing: 0, handR: [0.22, 1.05], handL: [0.12, 1.0], eyes: 'open', look: [0.3, 0] }, true);
    clip.visible = true; clip.position.set(INSP_SPOT[0] + 0.1, 1.1, INSP_SPOT[2] + 0.12); clip.rotation.set(0.4, 0, 0);
    // push past her shoulder toward the streetlight
    setCam(lv(S(0.3, 1.6, 8.0), S(0.0, 1.55, 7.2), k), lv(S(-1.6, 1.35, 3.6), S(-4.6, 1.2, 1.4), smooth(u * 1.4)), lerp(36, 22, k), t, 0.003);
  }
  lens.uniforms.tint.value.set(0.75, 0.82, 1.0);
  composer.render();
  frontDoor.visible = true; doorFrames.forEach(m => (m.visible = true));
}
function mirrorFrame(c, u, t) {
  // the door: dark red wood with a glass panel; the street lives in the glass, flipped
  const gx = 120, gy = 250, gw = 840, gh = 1300;
  c.fillStyle = '#2c140f'; c.fillRect(0, 0, OUT_W, OUT_H);
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${hash(i) > 0.5 ? '70,32,24' : '20,8,6'},0.35)`; c.fillRect(0, hash(i + 4) * OUT_H, OUT_W, 2 + hash(i + 2) * 5); }
  c.save(); c.beginPath(); c.rect(gx, gy, gw, gh); c.clip();
  const sc = Math.max(gw / OUT_W, gh / OUT_H) * 1.02, sx = noise(t, 0.5, 2) * 4;
  c.translate(gx + gw / 2 + sx, gy + gh / 2); c.scale(-sc, sc);
  c.drawImage(renderer.domElement, -OUT_W / 2, -OUT_H / 2, OUT_W, OUT_H);
  c.restore();
  // glass: dark tint, a soft sheen, then the beading around it
  c.fillStyle = 'rgba(6,10,20,0.28)'; c.fillRect(gx, gy, gw, gh);
  const g = c.createLinearGradient(gx, gy, gx + gw, gy + gh); g.addColorStop(0.0, 'rgba(255,255,255,0.0)'); g.addColorStop(0.42, 'rgba(255,255,255,0.05)'); g.addColorStop(0.47, 'rgba(255,255,255,0.0)');
  c.fillStyle = g; c.fillRect(gx, gy, gw, gh);
  c.strokeStyle = '#140805'; c.lineWidth = 26; c.strokeRect(gx - 13, gy - 13, gw + 26, gh + 26);
  c.strokeStyle = '#4a2219'; c.lineWidth = 6; c.strokeRect(gx - 30, gy - 30, gw + 60, gh + 60);
  // brass handle peeking in at the bottom
  c.fillStyle = '#9c7f34'; c.beginPath(); c.roundRect(860, 1690, 120, 36, 18); c.fill();
}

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

// ---------- ticket insert: ONE WAY · HOME ----------
function ticketInsert(c, u, t) {
  c.save();
  c.fillStyle = 'rgba(4,5,8,0.92)'; c.fillRect(0, 0, OUT_W, OUT_H);
  const k = eout(u / 0.25);
  c.translate(OUT_W / 2 + noise(t, 0.8, 9) * 5, lerp(560, 860, k) + noise(t, 0.7, 8) * 5); c.rotate(lerp(0.5, -0.08, k)); c.scale(1.0 + 0.06 * u, 1.0 + 0.06 * u);
  c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = 40;
  c.fillStyle = '#eadfc0'; c.beginPath(); c.roundRect(-400, -200, 800, 400, 14); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = 'rgba(4,5,8,1)'; c.beginPath(); c.moveTo(-405, -205);
  for (let y = -200; y <= 200; y += 16) c.lineTo(-400 + (hash(y) * 14), y); c.lineTo(-405, 205); c.closePath(); c.fill();
  c.strokeStyle = '#7a2a22'; c.lineWidth = 5; c.strokeRect(-370, -170, 740, 340);
  c.setLineDash([10, 10]); c.beginPath(); c.moveTo(220, -170); c.lineTo(220, 170); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#7a2a22'; c.textAlign = 'center';
  c.font = '700 30px "JetBrains Mono"'; c.fillText('LINE 4 · NIGHT SERVICE', -75, -110);
  c.font = '110px Anton'; c.fillText('ONE WAY', -75, 20);
  c.fillStyle = '#141418'; c.font = '900 64px Montserrat'; c.fillText('HOME', -75, 120);
  c.save(); c.translate(295, 0); c.rotate(-Math.PI / 2); c.fillStyle = '#7a2a22'; c.font = '700 34px "JetBrains Mono"'; c.fillText('Nº 0007', 0, 12); c.restore();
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

// ---------- incoming call: MOM ----------
function callScreen(c, u, t) {
  const tl = u * 3, buzz = Math.sin(t * 70) * 7 * (Math.floor(t * 1.6) % 2 === 0 ? 1 : 0);
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, OUT_W, OUT_H);
  c.translate(OUT_W / 2 + buzz + noise(t, 0.8, 5) * 8, 940 + noise(t, 0.7, 6) * 8); c.rotate(noise(t, 0.5, 7) * 0.012 - 0.02);
  const w = 600, h = 1180;
  c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 60;
  c.fillStyle = '#0b0c10'; c.beginPath(); c.roundRect(-w / 2 - 22, -h / 2 - 22, w + 44, h + 44, 80); c.fill();
  c.shadowBlur = 0;
  const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, '#20263a'); g.addColorStop(1, '#0c0e16');
  c.fillStyle = g; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 62); c.fill();
  c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,0.65)'; c.font = '600 30px Montserrat'; c.fillText('incoming call', 0, -h / 2 + 170);
  c.fillStyle = '#fff'; c.font = '800 110px Montserrat'; c.fillText('Mom', 0, -h / 2 + 300);
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.font = '600 28px Montserrat'; c.fillText('mobile', 0, -h / 2 + 350);
  // avatar ring pulsing
  const p = 0.5 + 0.5 * Math.sin(t * 6);
  c.strokeStyle = `rgba(255,255,255,${0.15 + 0.2 * p})`; c.lineWidth = 6; c.beginPath(); c.arc(0, -40, 120 + 14 * p, 0, 7); c.stroke();
  c.fillStyle = '#3a4058'; c.beginPath(); c.arc(0, -40, 110, 0, 7); c.fill();
  c.fillStyle = '#efe7d4'; c.font = '120px Anton'; c.fillText('M', 0, 2);
  // buttons
  for (const [x, col, lbl] of [[-150, '#e0302a', 'Decline'], [150, '#22b04b', 'Accept']]) {
    c.fillStyle = col; c.beginPath(); c.arc(x, h / 2 - 220, 70, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = '600 28px Montserrat'; c.fillText(lbl, x, h / 2 - 115);
  }
  c.restore();
  void tl;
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

function seek(t) {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start);
  const line = lineAt(t);
  for (const f of [you, woman, mom, ghost, insp]) f.hide();
  clip.visible = false; phone.visible = false;
  let opt = {};
  if (shot.name !== 'endcard') {
    const s = shot.name === 'choice'
      ? { t, tl: t - choiceStart, u: (t - choiceStart) / (T_END - choiceStart - 2), line }
      : { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
    if (SHOTS[shot.name]) opt = SHOTS[shot.name](s) || {};
    lens.uniforms.frame.value = Math.round(t * FPS);
    if (opt.mirror) { renderMirror(opt.mirror, opt.u, t); mirrorFrame(ctx, opt.u, t); }
    else if (opt.insert || opt.grave) {
      ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, OUT_W, OUT_H);
      if (opt.insert === 'ticket') ticketInsert(ctx, opt.u, t);
      else if (opt.insert) clipboardInsert(ctx, opt.insert, opt.u, t);
      if (opt.grave) graveInsert(ctx, opt.grave, opt.u, t);
    } else {
      const tint = opt.tint || 1;
      if (Array.isArray(tint)) lens.uniforms.tint.value.set(...tint); else lens.uniforms.tint.value.set(tint, tint, tint);
      composer.render(); ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
    }
    if (opt.phone) callScreen(ctx, (t - shot.start) / (shot.end - shot.start), t);
  }
  if (shot.name === 'endcard') { O.endCard(ctx, (t - shot.start) / (shot.end - shot.start), TL.title, TL.episode || 4, '12:24 AM', 'PART'); return; }
  const onStreet = !['vote_callback', 'rule7', 'doors_close', 'list_recap', 'grave_recap', 'ticket_whisper'].includes(shot.name);
  O.hud(ctx, TL.episode || 4, clockOf(line.clock), onStreet ? 'HOME · ON FOOT' : 'LINE 4 · HOME STATION', 'PART');
  if (opt.rule && line.rule) O.ruleSticker(ctx, line.rule[0], line.rule[1], (t - line.start + 0.1) / 1.2);
  if (opt.choice) O.choice(ctx, (t - choiceStart) / 3, t, ['DO YOU', 'LOOK BACK?'], TL.choice || ['LOOK BACK', 'GO INSIDE']);
  else O.caption(ctx, line, t, opt.insert || opt.grave || opt.mirror ? 1700 : opt.phone ? 1720 : 1330);
}

window.seek = seek;
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
