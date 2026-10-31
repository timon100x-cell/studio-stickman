// THE LAST TRAIN, Day 2 ("The Inspector", STAY ON version). window.seek(t) draws frame t, a pure function of time.
// Same car as Day 1 (world.js). Picks up at 11:59 with the doors open on the ghost station and the woman beside you;
// the train pulls out, she puts your bag back on your lap, an inspector comes down the aisle, the car turns red.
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
const byId = Object.fromEntries(LINES.map(l => [l.id, l]));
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

// ---------- renderer (same look as Day 1) ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(RW, RH, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060a');
scene.fog = new THREE.Fog('#05060a', 14, 40);
const camera = new THREE.PerspectiveCamera(55, RW / RH, 0.05, 120);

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

// ---------- world ----------
await Promise.all(['900 40px Montserrat', '800 40px Montserrat', '700 40px Montserrat', '600 40px Montserrat', '40px Anton', '800 40px "JetBrains Mono"', '700 40px "JetBrains Mono"', '500 40px "JetBrains Mono"'].map(f => document.fonts.load(f)));
const W = buildWorld(scene);
const you = new Figure(STYLE.you), woman = new Figure(STYLE.woman), insp = new Figure(STYLE.attendant);
for (const f of [you, woman, insp]) scene.add(f.mesh);
drawSign(W, '', true);

const box = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
};
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
// the door at the +x end of the car: a dark doorway with a sliding leaf in front of it
const END_X = 7.96;
box(0.02, 2.0, 0.84, mat('#020203', { roughness: 1 }), END_X - 0.02, 1.0, 0, W.car, false);
const endDoor = box(0.04, 2.0, 0.8, W.M.door, END_X - 0.05, 1.0, 0, W.car);
box(0.02, 0.6, 0.4, mat('#06070a', { roughness: 0.2, metalness: 0.8 }), -0.03, 0.35, 0, endDoor, false);
// clipboard prop for wide shots
const clip = box(0.24, 0.32, 0.02, mat('#8a6a43'), 0, 0, 0, scene, false);
box(0.2, 0.26, 0.005, mat('#efe9da'), 0, -0.01, -0.012, clip, false);

const YOU = [-5.5, 0, 0.86], NEXT = [-4.75, 0, 0.86];
const BAG_FLOOR = [-4.55, 0.14, 0.25], BAG_LAP = [-5.5, 0.62, 0.7];
const AISLE = [-5.1, 0, -0.15]; // where the inspector stops, in front of you

// ---------- timing ----------
const T_END = TL.duration;
const L = byShot;
const T_DOORS0 = L.doors_close_inside.start + wordT(L.doors_close_inside, 'doors') - L.doors_close_inside.start, T_DOORS1 = T_DOORS0 + 1.2;
const T_GO = wordT(L.pull_out, 'pulls');
const T_PICK0 = L.bag_pickup.start + 0.6, T_PICK1 = L.bag_lap.start + 1.4;
const T_DOOR_END = wordT(L.car_door, 'slides');
const T_WALK0 = T_DOOR_END + 0.6, T_WALK1 = L.clipboard.start - 0.1;
const T_RED = wordT(L.red_lights, 'red') - 0.05;

// train distance: stopped at the ghost station, then accelerating away and cruising
const speedAt = t => (t < T_GO ? 0 : 14 * smooth((t - T_GO) / 5));
const DIST = new Float32Array(Math.ceil((T_END + 1) * 240) + 2);
for (let i = 1; i < DIST.length; i++) DIST[i] = DIST[i - 1] + speedAt((i - 1) / 240) / 240;
const distAt = t => DIST[clamp(Math.floor(t * 240), 0, DIST.length - 1)];

function placeBag(t) {
  const b = W.bag; b.quaternion.identity();
  if (t < T_PICK0) { b.position.set(...BAG_FLOOR); b.rotation.set(0.25, 0.6, 1.45); return; }
  const k = eio((t - T_PICK0) / (T_PICK1 - T_PICK0));
  const p = lv(BAG_FLOOR, BAG_LAP, k); p[1] += Math.sin(Math.PI * k) * 0.35;
  b.position.set(...p); b.rotation.set(lerp(0.25, 0, k), lerp(0.6, 0, k), lerp(1.45, 0, k));
}

function applyLights(t) {
  const red = t >= T_RED;
  const lvl = red ? 0.12 : 1;
  W.key.intensity = 8 * lvl;
  W.fills.forEach((p, i) => (p.intensity = 2.0 * lvl * (i === 1 && hash(Math.floor(t * 9)) > 0.93 ? 0.4 : 1)));
  W.tubes.forEach((m, i) => (m.material.emissiveIntensity = 1.3 * lvl * (i === 6 && hash(Math.floor(t * 11) + i) > 0.7 ? 0.2 : 1)));
  W.hemi.intensity = 0.05 + 0.1 * lvl;
  W.cold.intensity = 0.3 + 0.15 * lvl;
  W.red.intensity = red ? 12 + 2.0 * Math.sin(t * 5) : 0;
  W.redLamp.material.emissiveIntensity = red ? 6 : 0;
  W.runLight.intensity = 0;
  // the station slides away as the train pulls out, then it's tunnel again
  const d = distAt(t), atStation = d < 34;
  W.platform.position.x = -d;
  W.platform.visible = atStation;
  W.tunnelSide[-1].visible = !atStation;
  W.runway.visible = false;
  W.movers.position.x = -(d % 6);
  W.lampMeshes.forEach(m => (m.visible = !atStation || m.userData.side > 0));
  const base = W.movers.position.x + 0.3;
  const k = Math.floor((camera.position.x - base) / 6);
  if (!W.sweep2) { W.sweep2 = { [-1]: W.sweep[-1].clone(), [1]: W.sweep[1].clone() }; scene.add(W.sweep2[-1], W.sweep2[1]); }
  for (const side of [-1, 1]) {
    const on = d > 0.5 && (!atStation || side > 0) ? 4 : 0;
    W.sweep[side].position.set(base + 6 * k, 2.0, side * 2.0); W.sweep[side].intensity = on;
    W.sweep2[side].position.set(base + 6 * (k + 1), 2.0, side * 2.0); W.sweep2[side].intensity = on;
  }
  W.platTileMat.color.set('#4a4a48');
  const fl = hash(Math.floor(t * 12)) > 0.25 ? 1 : 0.15;
  W.platLights.forEach(p => (p.intensity = 0));
  W.platLampMeshes.forEach(m => (m.material.emissiveIntensity = 0));
  if (atStation) {
    W.platLights.forEach(p => { p.position.x = p.userData.x0 - d; p.color.set('#bcd2ff'); p.intensity = 7 * fl; });
    W.platLampMeshes.forEach(m => { m.material.emissive.set('#cfe0ff'); m.material.emissiveIntensity = 3 * fl; });
  }
  // doors: open at the station, close on "the doors close"
  const door = t < T_DOORS0 ? 1 : 1 - eio((t - T_DOORS0) / (T_DOORS1 - T_DOORS0));
  W.doorL.position.x = DOOR_X - 0.325 - door * 0.62; W.doorR.position.x = DOOR_X + 0.325 + door * 0.62;
  // the end door slides aside for the inspector
  const ed = clamp((t - T_DOOR_END) / 0.8);
  endDoor.position.z = eio(ed) * 0.82;
  clip.visible = false;
}
W.platLights.forEach(p => (p.userData.x0 = p.position.x));

// ---------- camera ----------
function setCam(pos, look, fov, t, shake = 0, roll = 0) {
  const sx = noise(t, 1.3, 1) * shake, sy = noise(t, 1.1, 2) * shake, sz = noise(t, 0.9, 3) * shake * 0.5;
  camera.position.set(pos[0] + sx, pos[1] + sy, pos[2] + sz);
  camera.up.set(0, 1, 0);
  camera.lookAt(look[0] + sx * 0.5, look[1] + sy * 0.5, look[2]);
  camera.rotateZ(roll + noise(t, 0.7, 4) * shake * 0.3);
  camera.fov = fov; camera.updateProjectionMatrix();
}
function screenSide(at, dirWorld) {
  const dx = camera.position.x - at[0], dz = camera.position.z - at[2];
  const th = Math.atan2(dx, dz);
  return dirWorld[0] * Math.cos(th) - dirWorld[1] * Math.sin(th);
}

// ---------- figures ----------
function placeYou(t, o = {}, hires = false) {
  you.set(sit({ eyes: o.eyes || 'open', look: o.look || [0, 0], headTilt: o.headTilt || 0, handL: o.handL, handR: o.handR }), YOU, camera, hires);
}
function placeWoman(t, o = {}, hires = false) {
  const side = sgn(screenSide(NEXT, [-1, 0])); // toward you, on screen
  const pose = sit({ facing: o.facing ?? 0, look: o.look || [side * 0.8, 0], eyes: o.eyes || 'open', headTilt: o.headTilt || 0 });
  if (o.reach) { pose.handR = [side * 0.55, o.reach]; pose.armBendR = -side; pose.lean = side * 0.25; }
  if (o.handOn) { pose.handL = [side * 0.62, 0.55]; pose.armBendL = side; }
  woman.set(pose, NEXT, camera, hires);
}
function inspAt(t) {
  if (t >= T_WALK1) return { at: AISLE, d: null };
  const k = clamp((t - T_WALK0) / (T_WALK1 - T_WALK0));
  const from = [7.4, 0, 0], d = k * (from[0] - AISLE[0]);
  return { at: lv(from, AISLE, k), d };
}
function placeInsp(t, o = {}, hires = false) {
  const { at, d } = inspAt(t);
  if (t < T_WALK0) { insp.hide(); return; }
  if (d !== null && t < T_WALK1) { insp.set(walk(d, sgn(screenSide(at, [-1, 0])), { lean: 0.04 }), at, camera, hires); return; }
  const f = o.facing ?? sgn(screenSide(at, [0, 1]));
  insp.set(stand({ facing: f, lean: (o.lean || 0) * f, look: o.look || [f * 0.6, -0.2], eyes: o.eyes || 'open', handR: [0.26 * f, 1.05], handL: [0.12 * f, 1.0] }), at, camera, hires);
  clip.visible = true; clip.position.set(at[0] - 0.05, 1.12, at[2] + 0.14); clip.rotation.set(0.4, 0.3, 0);
}

// ---------- shots ----------
const SHOTS = {
  // HOOK: the doors slide shut behind the aisle; she is still sitting right next to you
  doors_close_inside(s) {
    setCam(lv([-3.1, 1.32, -0.9], [-3.5, 1.3, -0.75], eio(s.u)), [-5.1, 0.95, 0.75], 54, s.t, 0.006);
    placeYou(s.t, { eyes: 'wide', look: [-0.3, -0.3] });
    placeWoman(s.t, { look: [0, -0.5] });
  },
  vote_callback(s) {
    setCam(lv([-5.5, 1.4, -0.75], [-5.5, 1.38, -0.55], s.u), [-5.5, 1.3, 0.86], 40, s.t, 0.004);
    placeYou(s.t, { eyes: 'wide', look: [0, -1] }, true);
  },
  pull_out(s) { // over your shoulder, out the window: the ghost platform slides away
    setCam([-5.45, 1.3, 0.72], [-4.1, 1.25, -1.4], 52, s.t, 0.02 + 0.02 * smooth(s.u));
  },
  bag_pickup(s) {
    setCam([-3.9, 0.55, -0.6], [-4.7, 0.35, 0.6], 60, s.t, 0.006);
    const k = clamp((s.t - s.line.start) / (T_PICK0 - s.line.start + 0.4));
    placeWoman(s.t, { reach: lerp(0.5, 0.05, eio(k)), look: [-0.4, -0.8] });
    placeYou(s.t, { eyes: 'wide', look: [0.6, -0.6] });
  },
  bag_lap(s) {
    setCam(lv([-4.0, 1.15, -0.5], [-4.1, 1.12, -0.4], s.u), [-5.15, 0.8, 0.8], 58, s.t, 0.006);
    const k = clamp((s.t - T_PICK0) / (T_PICK1 - T_PICK0));
    placeWoman(s.t, { reach: lerp(0.35, 0.62, k), look: [0.4, -0.6] });
    placeYou(s.t, { eyes: 'wide', look: [0.7, -0.2] });
  },
  phone_map(s) {
    setCam([-5.5, 1.35, 0.7], [-5.4, 0.2, -0.2], 62, s.t, 0.02);
    return { phone: true, capY: 1640 };
  },
  intercom(s) {
    setCam(lv([-4.55, 1.82, -0.7], [-4.6, 1.9, -0.95], eout(s.u)), [-4.6, 2.0, -1.4], 46, s.t, 0.006);
    return { led: '', blink: true };
  },
  intercom_text(s) {
    setCam(lv([-4.0, 1.9, -0.5], [-4.0, 1.95, -0.7], s.u), [-4.0, 2.0, -1.4], 46, s.t, 0.005);
    return { led: s.line.ticker, ledScroll: s.u, blink: true };
  },
  rule4(s) {
    setCam(lv([-4.4, 1.25, -0.75], [-4.6, 1.2, -0.55], s.u), [-5.3, 1.05, 0.86], 56, s.t, 0.01);
    placeYou(s.t, { eyes: 'wide', look: [0, -0.4] });
    placeWoman(s.t, { look: [-0.6, 0] });
    return { rule: true };
  },
  car_door(s) { // from your seat, down the aisle to the end door
    setCam(lv([-5.0, 1.3, 0.25], [-4.8, 1.3, 0.2], s.u), [7.9, 1.05, 0], 40, s.t, 0.006);
    placeInsp(s.t);
  },
  inspector(s) {
    setCam([-4.6, 1.25, 0.3], lv([6.0, 1.2, 0], [-1.5, 1.2, -0.1], eio(s.u)), 44, s.t, 0.006);
    placeInsp(s.t);
  },
  clipboard(s) { return { insert: 'list', u: s.u }; },
  who_are_you(s) {
    setCam(lv([-3.6, 1.45, -1.0], [-3.75, 1.42, -0.9], s.u), [-5.15, 1.15, 0.45], 56, s.t, 0.006);
    placeInsp(s.t, { lean: 0.2 * eio(s.u / 0.6) });
    placeYou(s.t, { eyes: 'wide', look: [-0.4, 0.4] });
    placeWoman(s.t, { look: [-0.7, 0.2] });
  },
  who_are_you_close(s) {
    setCam(lv([-5.1, 1.5, 0.75], [-5.1, 1.52, 0.68], s.u), [-5.1, 1.62, -0.15], 50, s.t, 0.003);
    placeInsp(s.t, { facing: 0, lean: 0.12, look: [0, -0.3], eyes: 'wide' }, true);
  },
  rule5(s) {
    setCam(lv([-4.3, 1.4, -1.05], [-4.4, 1.38, -0.95], s.u), [-5.3, 1.1, 0.5], 56, s.t, 0.008);
    placeInsp(s.t, { lean: 0.2 });
    placeYou(s.t, { eyes: 'wide', look: [-0.4, 0.5] });
    placeWoman(s.t, { look: [-0.7, 0] });
    return { rule: true };
  },
  woman_hand(s) {
    setCam(lv([-5.1, 1.05, -0.75], [-5.12, 1.02, -0.6], s.u), [-5.12, 0.8, 0.86], 56, s.t, 0.004);
    placeYou(s.t, { eyes: 'wide', look: [0.6, -0.6] });
    placeWoman(s.t, { handOn: s.u > 0.35, look: [-0.4, -0.6] });
  },
  woman_answers(s) {
    setCam(lv([-4.7, 1.32, -0.75], [-4.72, 1.33, -0.6], s.u), [-4.75, 1.25, 0.86], 46, s.t, 0.003);
    placeWoman(s.t, { look: [0, 0.3], eyes: 'open', handOn: true }, true);
  },
  woman_says_name(s) {
    setCam(lv([-4.72, 1.33, -0.6], [-4.74, 1.34, -0.4], s.u), [-4.75, 1.3, 0.86], 44, s.t, 0.003);
    placeWoman(s.t, { look: [0, 0.3], eyes: 'wide', handOn: true }, true);
  },
  red_lights(s) {
    setCam(lv([-1.8, 1.9, -0.9], [-2.1, 1.85, -0.85], s.u), [-5.2, 0.9, 0.3], 60, s.t, 0.01);
    placeInsp(s.t, { look: [0.6, -0.3] });
    placeYou(s.t, { eyes: 'wide', look: [-0.4, 0.4] });
    placeWoman(s.t, { look: [-0.4, 0.3], handOn: true });
  },
  inspector_turns(s) {
    setCam(lv([-6.4, 1.45, -1.0], [-6.25, 1.43, -0.9], s.u), [-4.95, 1.1, 0.4], 54, s.t, 0.006);
    const side = sgn(screenSide(AISLE, [1, 0]));
    placeInsp(s.t, { facing: side, look: [side, -0.3] });
    placeYou(s.t, { eyes: 'wide', look: [0.5, 0.2] });
    placeWoman(s.t, { look: [-0.3, 0.6], handOn: true });
  },
  writing(s) { return { insert: 'write', u: s.u }; },
  choice(s) {
    setCam(lv([-3.4, 1.45, -1.0], [-3.7, 1.42, -0.85], eout(s.u)), [-5.1, 1.0, 0.5], 56, s.t, 0.006);
    placeInsp(s.t, { lean: 0.15, look: [0.8, -0.4] });
    placeYou(s.t, { eyes: 'wide', look: [0.4, 0] });
    placeWoman(s.t, { look: [-0.6, 0.2], handOn: true });
    return { choice: true, tint: 0.7 };
  },
};

// ---------- clipboard insert (2D, full frame) ----------
const NAMES = ['M. ORTEGA', 'D. HALE', 'R. KOWALSKI', 'J. PRICE', 'A. NOVAK', 'T. BRENNAN', 'STEFF'];
function clipboardInsert(c, mode, u, t) {
  c.save();
  c.fillStyle = 'rgba(4,5,8,0.82)'; c.fillRect(0, 0, OUT_W, OUT_H);
  const zoom = mode === 'write' ? 1.06 + 0.06 * u : 1.0 + 0.06 * u;
  c.translate(OUT_W / 2 + noise(t, 0.8, 9) * 6, 880 + noise(t, 0.7, 8) * 6); c.rotate(-0.03); c.scale(zoom, zoom);
  c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 50;
  c.fillStyle = '#7c5d3a'; c.beginPath(); c.roundRect(-380, -520, 760, 1120, 26); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = '#ede6d3'; c.fillRect(-340, -440, 680, 1010);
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
    if (!last) { c.strokeStyle = '#c3261d'; c.lineWidth = 9; c.beginPath(); c.moveTo(-300, y - 22 + (i % 2) * 6); c.lineTo(-290 + c.measureText(n).width + 12, y - 18 - (i % 2) * 6); c.stroke(); }
  });
  const ly = -250 + (NAMES.length - 1) * 108;
  if (mode === 'list') { // his grey fingertip hides the last name
    c.save(); c.translate(-60, ly - 18); c.rotate(-0.25);
    c.fillStyle = '#a3a5a8'; c.strokeStyle = '#141418'; c.lineWidth = 10;
    c.beginPath(); c.roundRect(-250, -50, 500, 100, 50); c.fill(); c.stroke();
    c.restore();
  }
  if (mode === 'write') { // a new name, written under yours, one stroke at a time; nobody can read it yet
    const ny = ly + 108, k = clamp((u - 0.1) / 0.8);
    const pts = []; for (let i = 0; i <= 60; i++) { const x = -290 + i * 9; pts.push([x, ny - 20 + Math.sin(i * 1.3) * 18 + Math.sin(i * 0.37) * 8]); }
    const n = Math.floor(pts.length * k);
    c.strokeStyle = '#1a2a6c'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); pts.slice(0, Math.max(1, n)).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    const tip = pts[Math.max(0, n - 1)];
    c.save(); c.translate(tip[0] + 6, tip[1] - 6); c.rotate(0.7);
    c.fillStyle = '#141418'; c.fillRect(-14, -220, 28, 220);
    c.fillStyle = '#c3261d'; c.fillRect(-14, -220, 28, 40);
    c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.lineTo(0, 34); c.closePath(); c.fillStyle = '#d9d5c8'; c.fill();
    c.restore();
  }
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

function seek(t) {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start);
  const line = lineAt(t);
  for (const f of [you, woman, insp]) f.hide();
  placeBag(t);
  let opt = {};
  if (q.get('thumb')) { // ?thumb=1&day=2&title=...: you and her on the bench, the inspector leaning over you
    renderer.toneMappingExposure = 1.1;
    const tt = T_WALK1 + 0.5;
    applyLights(tt);
    setCam([-2.85, 1.45, -1.25], [-5.0, 1.75, 0.5], 64, 0, 0);
    placeBag(tt);
    placeYou(tt, { eyes: 'wide', look: [-0.5, 0.5] }, true);
    placeWoman(tt, { look: [-0.6, 0.2], handOn: true }, true);
    placeInsp(tt, { lean: 0.22, look: [0.8, -0.4] }, true);
    applyLights(tt);
    drawLed(W, 'LINE 4', 104);
    lens.uniforms.frame.value = 1; lens.uniforms.tint.value.set(1, 1, 1);
    composer.render();
    ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
    O.thumbTitle(ctx, q.get('day') || '2', q.get('title') || TL.title);
    return;
  }
  if (shot.name !== 'endcard') {
    const s = shot.name === 'choice'
      ? { t, tl: t - choiceStart, u: (t - choiceStart) / (T_END - choiceStart - 2), line }
      : { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
    applyLights(t);
    if (SHOTS[shot.name]) opt = SHOTS[shot.name](s) || {};
    if (opt.insert) { // a dim two-shot behind the clipboard
      setCam([-3.6, 1.45, -1.0], [-5.15, 1.15, 0.45], 56, t, 0.006);
      placeInsp(t, { lean: 0.15 }); placeYou(t, { eyes: 'wide' }); placeWoman(t, {});
    }
    applyLights(t);
    W.speakerLed.material.emissiveIntensity = opt.blink && Math.floor(t * 4) % 2 === 0 ? 6 : 0.4;
    if (opt.led !== undefined) drawLed(W, opt.led, (opt.ledScroll || 0) * (opt.led.length * 8 + 128));
    else drawLed(W, 'LINE 4', 104);
    lens.uniforms.frame.value = Math.round(t * FPS);
    const tint = opt.tint || 1;
    lens.uniforms.tint.value.set(tint, tint, tint);
    composer.render();
    ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
    if (opt.insert) clipboardInsert(ctx, opt.insert, opt.u, t);
  }
  if (opt.phone) {
    const tl = t - shot.start, buzz = tl < 0.6 ? Math.sin(tl * 90) * 10 * (1 - tl / 0.6) : 0;
    const sh = [noise(t, 0.8, 5) * 8 + buzz, noise(t, 0.7, 6) * 8, noise(t, 0.5, 7) * 0.01];
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, OUT_W, OUT_H);
    O.phoneMap(ctx, (t - shot.start) / (shot.end - shot.start), t, sh);
  }
  if (shot.name === 'endcard') { O.endCard(ctx, (t - shot.start) / (shot.end - shot.start), TL.title, TL.episode || 2, '12:05 AM'); return; }
  O.hud(ctx, TL.episode || 2, clockOf(line.clock), 'LINE 4 · NORTHBOUND');
  if (opt.rule && line.rule) O.ruleSticker(ctx, line.rule[0], line.rule[1], (t - line.start + 0.1) / 1.2);
  if (opt.choice) O.choice(ctx, (t - choiceStart) / 3, t, ['DO YOU', 'STOP HIM?'], TL.choice || ['STOP HIM', 'STAY SILENT']);
  else O.caption(ctx, line, t, opt.insert ? 1700 : opt.capY || 1330);
}

window.seek = seek;
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
