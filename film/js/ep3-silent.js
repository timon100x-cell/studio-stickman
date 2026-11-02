// THE LAST TRAIN, Part 3 ("The Name", STAY SILENT version). window.seek(t) draws frame t, a pure function of time.
// Same car as Day 2 (world.js). Picks up at 12:05 in the red light: he finishes writing her name and crosses out yours,
// leaves a ticket home and his clipboard; the name is the one on your mother's grave; the train stops at your home station.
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
const AWAY = [7.6, 0, 0];               // where the inspector walks off to (the end door)
const CLIP_SEAT = [-3.95, 0.485, 1.02];  // the clipboard he leaves on the seat next to her
const TICKET_LAP = [-5.48, 0.68, 0.66];

// ---------- timing ----------
const T_END = TL.duration;
const L = byShot;
const T_CROSS = wordT(L.cross_out, 'red');                 // the red line goes through your name
const T_CALM = wordT(L.cross_out, 'yours') + 0.2;          // ...and the red lights go back to normal
const T_TEAR = L.ticket_lap.start - 1.0;
const T_DROP = wordT(L.ticket_lap, 'drops');
const T_WALK0 = L.rule6.end - 0.5, T_WALK1 = T_WALK0 + 4.0; // he turns and walks off as rule 6 ends
const T_STOP = wordT(L.doors_home, 'stops') + 0.4, T_BRAKE = T_STOP - 4.5;
const T_DOORS0 = wordT(L.doors_home, 'doors'), T_DOORS1 = T_DOORS0 + 1.2;
const T_LINE = wordT(L.third_line, 'empty');               // the blank line fades in

// train: cruising through the tunnel, then braking into the home station
const speedAt = t => (t < T_BRAKE ? 14 : 14 * (1 - smooth((t - T_BRAKE) / (T_STOP - T_BRAKE))));
const DIST = new Float32Array(Math.ceil((T_END + 1) * 240) + 2);
for (let i = 1; i < DIST.length; i++) DIST[i] = DIST[i - 1] + speedAt((i - 1) / 240) / 240;
const distAt = t => DIST[clamp(Math.floor(t * 240), 0, DIST.length - 1)];
const D_STOP = distAt(T_STOP);

function placeBag() { const b = W.bag; b.quaternion.identity(); b.position.set(...BAG_LAP); b.rotation.set(0, 0, 0); }

// small 3D props: the ticket, his ticket book
const ticket = box(0.16, 0.004, 0.07, mat('#efe3c4', { emissive: '#3a2f18', emissiveIntensity: 0.3 }), 0, 0, 0, scene, false);
const book = box(0.1, 0.03, 0.16, mat('#5a1e1a'), 0, 0, 0, scene, false);

function applyLights(t) {
  const red = t < T_CALM;
  const lvl = red ? 0.12 : 1;
  W.key.intensity = 8 * lvl;
  W.fills.forEach((p, i) => (p.intensity = 2.0 * lvl * (i === 1 && hash(Math.floor(t * 9)) > 0.93 ? 0.4 : 1)));
  W.tubes.forEach((m, i) => (m.material.emissiveIntensity = 1.3 * lvl * (i === 6 && hash(Math.floor(t * 11) + i) > 0.7 ? 0.2 : 1)));
  W.hemi.intensity = 0.05 + 0.1 * lvl;
  W.cold.intensity = 0.3 + 0.15 * lvl;
  W.red.intensity = red ? 12 + 2.0 * Math.sin(t * 5) : 0;
  W.redLamp.material.emissiveIntensity = red ? 6 : 0;
  W.runLight.intensity = 0;
  // tunnel, then the home station slides in on the door side
  const d = distAt(t), rem = D_STOP - d, atStation = rem < 34;
  W.platform.position.x = rem + 1.8; // stop with the HOME sign framed in the doorway
  W.platform.visible = atStation;
  W.tunnelSide[-1].visible = !atStation;
  W.runway.visible = false;
  W.movers.position.x = -(d % 6);
  W.lampMeshes.forEach(m => (m.visible = !atStation || m.userData.side > 0));
  const base = W.movers.position.x + 0.3;
  const k = Math.floor((camera.position.x - base) / 6);
  if (!W.sweep2) { W.sweep2 = { [-1]: W.sweep[-1].clone(), [1]: W.sweep[1].clone() }; scene.add(W.sweep2[-1], W.sweep2[1]); }
  for (const side of [-1, 1]) {
    const on = speedAt(t) > 0.3 && (!atStation || side > 0) ? 4 : 0;
    W.sweep[side].position.set(base + 6 * k, 2.0, side * 2.0); W.sweep[side].intensity = on;
    W.sweep2[side].position.set(base + 6 * (k + 1), 2.0, side * 2.0); W.sweep2[side].intensity = on;
  }
  W.platTileMat.color.set('#d8d2c4');
  W.platLights.forEach(p => (p.intensity = 0));
  W.platLampMeshes.forEach(m => (m.material.emissiveIntensity = 0));
  if (atStation) { // warm, steady light: it looks like home
    W.platLights.forEach(p => { p.position.x = p.userData.x0 + rem + 1.8; p.color.set('#ffc98a'); p.intensity = 9; });
    W.platLampMeshes.forEach(m => { m.material.emissive.set('#ffd29a'); m.material.emissiveIntensity = 3.5; });
  }
  const door = t < T_DOORS0 ? 0 : eio((t - T_DOORS0) / (T_DOORS1 - T_DOORS0));
  W.doorL.position.x = DOOR_X - 0.325 - door * 0.62; W.doorR.position.x = DOOR_X + 0.325 + door * 0.62;
  // the end door: open while he leaves
  const ed = clamp((t - (T_WALK1 - 1.2)) / 0.6) * (1 - clamp((t - (T_WALK1 + 0.6)) / 0.6));
  endDoor.position.z = eio(ed) * 0.82;
  // props
  book.visible = t >= T_TEAR - 1.5 && t < T_DROP + 0.4;
  ticket.visible = t >= T_TEAR;
  if (t >= T_DROP + 0.5) { ticket.position.set(...TICKET_LAP); ticket.rotation.set(0, 0.3, 0); }
  else if (t >= T_TEAR) { // in his hand, then falling to your lap
    const k2 = clamp((t - T_DROP) / 0.5), hand = [AISLE[0] - 0.05, 1.12, AISLE[2] + 0.32];
    const p = lv(hand, TICKET_LAP, eio(k2)); ticket.position.set(...p); ticket.rotation.set(1.2 * (1 - k2), 0.3, 0.4 * Math.sin(k2 * 6));
  }
}
W.platLights.forEach(p => (p.userData.x0 = p.position.x));
drawSign(W, 'HOME', false);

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
  if (o.handOn) { pose.handL = [side * 0.62, 0.55]; pose.armBendL = side; }
  woman.set(pose, NEXT, camera, hires);
}
function inspAt(t) {
  if (t < T_WALK0) return { at: AISLE, d: null };
  const k = clamp((t - T_WALK0) / (T_WALK1 - T_WALK0));
  return { at: lv(AISLE, AWAY, k), d: k * (AWAY[0] - AISLE[0]) };
}
function placeInsp(t, o = {}, hires = false) {
  if (t >= T_WALK1) { insp.hide(); return; }
  const { at, d } = inspAt(t);
  if (d !== null) { insp.set(walk(d, sgn(screenSide(at, [1, 0])), { lean: 0.04 }), at, camera, hires); return; }
  const f = o.facing ?? sgn(screenSide(at, [0, 1]));
  const tear = t >= T_TEAR - 1.5 && t < T_DROP + 0.4;
  insp.set(stand({ facing: f, lean: (o.lean || 0) * f, look: o.look || [f * 0.6, -0.2], eyes: o.eyes || 'open', handR: tear ? [0.34 * f, 1.12] : [0.26 * f, 1.05], handL: [0.12 * f, 1.0] }), at, camera, hires);
  if (tear) { book.position.set(at[0] - 0.05, 1.08, at[2] + 0.2); book.rotation.set(0.3, 0, 0); }
  else { clip.visible = true; clip.position.set(at[0] - 0.05, 1.12, at[2] + 0.14); clip.rotation.set(0.4, 0.3, 0); }
}
function placeClipSeat(t) { // after he's gone, his clipboard lies on the seat
  if (t < T_WALK0) return;
  clip.visible = true; clip.position.set(...CLIP_SEAT); clip.rotation.set(Math.PI / 2, 0, 0.35);
}

// ---------- shots ----------
const SHOTS = {
  list_mine(s) { return { insert: 'mine', u: s.u }; },
  insp_asks(s) {
    setCam(lv([-3.6, 1.45, -1.0], [-3.75, 1.42, -0.9], s.u), [-5.15, 1.15, 0.45], 56, s.t, 0.006);
    placeInsp(s.t, { lean: 0.2 * eio(s.u / 0.6) });
    placeYou(s.t, { eyes: 'wide', look: [-0.4, 0.4] });
    placeWoman(s.t, { look: [-0.7, 0.2] });
  },
  rule4(s) {
    setCam(lv([-4.4, 1.25, -0.75], [-4.6, 1.2, -0.55], s.u), [-5.3, 1.05, 0.86], 56, s.t, 0.01);
    placeInsp(s.t, { lean: 0.15 });
    placeYou(s.t, { eyes: 'wide', look: [0, -0.4] });
    placeWoman(s.t, { look: [-0.6, 0] });
    return { rule: true };
  },
  woman_says(s) {
    setCam(lv([-4.72, 1.33, -0.6], [-4.74, 1.34, -0.4], s.u), [-4.75, 1.3, 0.86], 44, s.t, 0.003);
    placeWoman(s.t, { look: [0, 0.3], eyes: 'wide', handOn: true }, true);
  },
  writing(s) { return { insert: 'write', u: s.u }; },
  swap(s) {
    setCam(lv([-5.1, 1.35, -0.85], [-5.12, 1.33, -0.7], s.u), [-5.12, 1.05, 0.86], 50, s.t, 0.004);
    placeYou(s.t, { eyes: 'wide', look: [0.6, 0] });
    placeWoman(s.t, { look: [-0.6, 0], handOn: true });
  },
  vote_callback(s) {
    setCam(lv([-5.5, 1.4, -0.75], [-5.5, 1.38, -0.55], s.u), [-5.5, 1.3, 0.86], 40, s.t, 0.004);
    placeYou(s.t, { eyes: 'wide', look: [0, -1] }, true);
  },
  cross_out(s) { return { insert: 'cross', u: s.u }; },
  woman_smile(s) {
    setCam(lv([-4.72, 1.33, -0.6], [-4.74, 1.34, -0.42], s.u), [-4.75, 1.3, 0.86], 44, s.t, 0.003);
    placeWoman(s.t, { look: [-0.3, 0.2], eyes: s.u > 0.45 ? 'happy' : 'open', handOn: true }, true);
  },
  ticket_tear(s) {
    setCam(lv([-3.6, 1.45, -1.0], [-3.75, 1.42, -0.9], s.u), [-5.15, 1.1, 0.45], 54, s.t, 0.006);
    placeInsp(s.t, { lean: 0.15, look: [0.8, -0.5] });
    placeYou(s.t, { eyes: 'wide', look: [-0.4, 0.4] });
    placeWoman(s.t, { look: [-0.7, 0], handOn: true });
  },
  ticket_lap(s) { return { insert: 'ticket', u: s.u }; },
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
  rule6(s) {
    setCam(lv([-4.4, 1.25, -0.75], [-4.6, 1.2, -0.55], s.u), [-5.3, 1.05, 0.86], 56, s.t, 0.01);
    placeInsp(s.t, { lean: 0.1 });
    placeYou(s.t, { eyes: 'wide', look: [0, -0.4] });
    placeWoman(s.t, { look: [-0.6, 0], handOn: true });
    return { rule: true };
  },
  inspector_leaves(s) { // from your seat, down the aisle: he walks away; the clipboard stays on the seat
    const tc = s.line.start + 0.55 * (s.line.end - s.line.start);
    if (s.t >= tc) { // ...cut to the clipboard, lying on the seat next to her
      const k = clamp((s.t - tc) / 2.5);
      setCam(lv([-3.55, 1.25, 0.05], [-3.6, 1.12, 0.15], k), [-4.0, 0.5, 1.0], 48, s.t, 0.004);
    } else setCam(lv([-6.6, 1.05, 0.35], [-6.5, 1.1, 0.3], s.u), [2.0, 0.95, 0.1], 46, s.t, 0.006);
    placeInsp(s.t); placeClipSeat(s.t);
    placeYou(s.t, { eyes: 'wide', look: [0.6, 0] });
    placeWoman(s.t, { look: [0.6, 0], handOn: true });
  },
  clipboard_read(s) { return { insert: 'read', u: s.u }; },
  clipboard_name(s) { return { insert: 'name', u: s.u }; },
  gravestone(s) { return s.u < 0.45 ? { grave: 'wide', u: s.u / 0.45 } : { grave: 'close', u: (s.u - 0.45) / 0.55 }; },
  gravestone_close(s) { return { grave: 'close', u: s.u }; },
  woman_hand_cold(s) {
    setCam(lv([-5.1, 1.05, -0.75], [-5.12, 1.02, -0.62], s.u), [-5.12, 0.8, 0.86], 56, s.t, 0.004);
    placeYou(s.t, { eyes: 'wide', look: [0.6, -0.6] });
    placeWoman(s.t, { handOn: true, look: [-0.4, -0.6] });
    return { tint: [0.82, 0.9, 1.08] };
  },
  woman_whisper(s) {
    setCam(lv([-4.72, 1.33, -0.6], [-4.74, 1.34, -0.36], s.u), [-4.75, 1.3, 0.86], 42, s.t, 0.003);
    placeWoman(s.t, { look: [-0.5, 0.2], eyes: 'open', handOn: true, headTilt: -0.12 }, true);
  },
  doors_home(s) { // across the aisle: the doors open on a warm, bright platform
    setCam(lv([1.1, 1.3, 0.65], [1.25, 1.28, 0.55], eout(s.u / 0.5)), [2.6, 1.15, -2.2], 52, s.t, 0.006);
    placeClipSeat(s.t);
  },
  third_line(s) { return { insert: 'blank', u: s.u }; },
  choice(s) {
    setCam(lv([-3.2, 1.35, -0.6], [-3.5, 1.33, -0.5], eout(s.u)), [-5.1, 0.95, 0.6], 56, s.t, 0.006);
    placeYou(s.t, { eyes: 'wide', look: [0.6, -0.6] });
    placeWoman(s.t, { look: [-0.6, 0.2], handOn: true });
    placeClipSeat(s.t);
    return { choice: true, tint: 0.7 };
  },
};

// ---------- clipboard insert (2D, full frame) ----------
const NAMES = ['M. ORTEGA', 'D. HALE', 'R. KOWALSKI', 'J. PRICE', 'A. NOVAK', 'T. BRENNAN', 'STEFF'];
const HER = 'MARIE';
const scribble = ny => { const pts = []; for (let i = 0; i <= 60; i++) { const x = -290 + i * 9; pts.push([x, ny - 20 + Math.sin(i * 1.3) * 18 + Math.sin(i * 0.37) * 8]); } return pts; };
function pen(c, x, y) {
  c.save(); c.translate(x + 6, y - 6); c.rotate(0.7);
  c.fillStyle = '#141418'; c.fillRect(-14, -220, 28, 220);
  c.fillStyle = '#c3261d'; c.fillRect(-14, -220, 28, 40);
  c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.lineTo(0, 34); c.closePath(); c.fillStyle = '#d9d5c8'; c.fill();
  c.restore();
}
function clipboardInsert(c, mode, u, t) {
  c.save();
  c.fillStyle = 'rgba(4,5,8,0.82)'; c.fillRect(0, 0, OUT_W, OUT_H);
  const ly = -250 + (NAMES.length - 1) * 108, ny = ly + 108;
  // framing: the full list, or pushed in on the last names
  const zoom = { mine: 1.0 + 0.06 * u, write: 1.1 + 0.04 * u, cross: 1.04 + 0.04 * u, read: 1.0 + 0.12 * eio(u), name: 1.75 + 0.25 * u, blank: 1.25 + 0.15 * u }[mode];
  const fy = { name: ny - 30, blank: ny + 40, read: (ny - 30) * eio(u) }[mode] || 0;
  c.translate(OUT_W / 2 + noise(t, 0.8, 9) * 6, 880 + noise(t, 0.7, 8) * 6); c.rotate(-0.03); c.scale(zoom, zoom); c.translate(0, -fy);
  c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 50;
  c.fillStyle = '#7c5d3a'; c.beginPath(); c.roundRect(-380, -520, 760, 1220, 26); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = '#ede6d3'; c.fillRect(-340, -440, 680, 1110);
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
    let k = last ? (mode === 'write' || mode === 'mine' ? 0 : mode === 'cross' ? clamp((t - T_CROSS) / 0.5) : 1) : 1;
    if (k > 0) { const w = c.measureText(n).width + 12; c.strokeStyle = '#c3261d'; c.lineWidth = 9; c.beginPath(); c.moveTo(-300, y - 22 + (i % 2) * 6); c.lineTo(-300 + (w + 10) * k, y - 22 + (i % 2) * 6 + (-4 + (i % 2) * -8) * k); c.stroke(); }
    if (last && mode === 'cross' && k > 0 && k < 1) pen(c, -300 + (c.measureText(n).width + 22) * k, y - 24);
  });
  // her name, under yours
  c.strokeStyle = '#1a2a6c'; c.fillStyle = '#1a2a6c'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
  if (mode === 'mine') { /* nothing written under your name yet */ }
  else if (mode === 'write' || mode === 'cross') { // still a scribble from where you sit
    const pts = scribble(ny), k = mode === 'write' ? clamp((u - 0.1) / 0.8) : 1, n = Math.floor(pts.length * k);
    c.beginPath(); pts.slice(0, Math.max(1, n)).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    if (mode === 'write') pen(c, ...pts[Math.max(0, n - 1)]);
  } else { // up close you can read it: hand-written capitals, slanted
    const reveal = mode === 'read' ? smooth((u - 0.35) / 0.4) : 1;
    if (reveal < 1) { c.globalAlpha = 1 - reveal; c.beginPath(); scribble(ny).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    c.globalAlpha = reveal;
    c.save(); c.translate(-290, ny); c.transform(1, 0, -0.22, 1, 0, 0); c.font = '700 72px Montserrat'; c.fillText(HER, 0, 0); c.restore();
    c.globalAlpha = 1;
  }
  if (mode === 'blank') { // a new, empty line under hers, ruled in as you watch
    const by = ny + 108, k = clamp((t - T_LINE) / 1.2);
    c.globalAlpha = k;
    c.fillStyle = '#3d3e44'; c.font = '700 40px "JetBrains Mono"'; c.fillText('8.', -340 + 4, by - 6);
    c.strokeStyle = '#3d3e44'; c.lineWidth = 4; c.setLineDash([22, 14]); c.beginPath(); c.moveTo(-280, by + 6); c.lineTo(-280 + 560 * k, by + 6); c.stroke(); c.setLineDash([]);
    c.globalAlpha = 1;
  }
  c.restore();
}

// ---------- ticket insert: ONE WAY · HOME, lying on your lap ----------
function ticketInsert(c, u, t) {
  c.save();
  c.fillStyle = 'rgba(4,5,8,0.86)'; c.fillRect(0, 0, OUT_W, OUT_H);
  const k = eout(u / 0.25);
  c.translate(OUT_W / 2 + noise(t, 0.8, 9) * 5, lerp(560, 860, k) + noise(t, 0.7, 8) * 5); c.rotate(lerp(0.5, -0.08, k)); c.scale(1.0 + 0.06 * u, 1.0 + 0.06 * u);
  c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = 40;
  c.fillStyle = '#eadfc0'; c.beginPath(); c.roundRect(-400, -200, 800, 400, 14); c.fill();
  c.shadowBlur = 0;
  // torn left edge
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

// ---------- gravestone (a memory flash, 2D, full frame) ----------
function graveInsert(c, mode, u, t) {
  c.save();
  const g = c.createLinearGradient(0, 0, 0, OUT_H); g.addColorStop(0, '#0b1018'); g.addColorStop(0.6, '#141b24'); g.addColorStop(1, '#070a0e');
  c.fillStyle = g; c.fillRect(0, 0, OUT_W, OUT_H);
  const zoom = mode === 'close' ? 2.1 + 0.25 * eio(u) : 1.0 + 0.25 * eio(u);
  const fy = mode === 'close' ? -120 : 0;
  c.translate(OUT_W / 2 + noise(t, 0.5, 3) * 4, 1000 + noise(t, 0.4, 4) * 4); c.scale(zoom, zoom); c.translate(0, -fy);
  // grass + soft moonlight
  const m = c.createRadialGradient(0, -260, 40, 0, -100, 700); m.addColorStop(0, 'rgba(160,185,220,0.22)'); m.addColorStop(1, 'rgba(160,185,220,0)');
  c.fillStyle = m; c.fillRect(-900, -1100, 1800, 1800);
  c.fillStyle = '#0d1410'; c.fillRect(-900, 330, 1800, 600);
  for (let i = 0; i < 160; i++) { const x = -800 + hash(i) * 1600, h = 20 + hash(i + 50) * 40; c.strokeStyle = '#18241b'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 340); c.lineTo(x + (hash(i + 9) - 0.5) * 18, 340 - h); c.stroke(); }
  // the stone
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 40;
  c.fillStyle = '#6d7276'; c.beginPath(); c.moveTo(-250, 340); c.lineTo(-250, -160); c.arc(0, -160, 250, Math.PI, 0); c.lineTo(250, 340); c.closePath(); c.fill();
  c.shadowBlur = 0; c.strokeStyle = '#2b2e31'; c.lineWidth = 10; c.stroke();
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(${hash(i) > 0.5 ? '40,44,48' : '140,146,150'},0.35)`; c.fillRect(-230 + hash(i + 3) * 460, -330 + hash(i + 7) * 650, 3 + hash(i) * 6, 3 + hash(i + 1) * 6); }
  // carved letters: dark fill with a light bottom edge
  c.textAlign = 'center';
  const carve = (txt, y, font) => { c.font = font; c.fillStyle = 'rgba(200,205,210,0.5)'; c.fillText(txt, 2, y + 3); c.fillStyle = '#2a2d30'; c.fillText(txt, 0, y); };
  carve('IN LOVING MEMORY', -170, '700 28px "JetBrains Mono"');
  carve(HER, -60, '110px Anton');
  carve('BELOVED MOTHER', 20, '700 30px "JetBrains Mono"');
  c.fillStyle = '#2a2d30'; c.fillRect(-90, 70, 180, 4);
  c.restore();
  // a cold flash at the cut, like a memory
  if (mode === 'wide') { const a = clamp(1 - u / 0.12); if (a > 0) { c.fillStyle = `rgba(220,235,255,${0.6 * a})`; c.fillRect(0, 0, OUT_W, OUT_H); } }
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
  clip.visible = false;
  placeBag();
  let opt = {};
  if (shot.name !== 'endcard') {
    const s = shot.name === 'choice'
      ? { t, tl: t - choiceStart, u: (t - choiceStart) / (T_END - choiceStart - 2), line }
      : { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
    applyLights(t);
    if (SHOTS[shot.name]) opt = SHOTS[shot.name](s) || {};
    if (opt.insert || opt.grave) { // a dim two-shot behind the 2D insert
      setCam([-3.6, 1.45, -1.0], [-5.15, 1.15, 0.45], 56, t, 0.006);
      placeInsp(t, { lean: 0.15 }); placeYou(t, { eyes: 'wide' }); placeWoman(t, { handOn: true }); placeClipSeat(t);
    }
    applyLights(t);
    W.speakerLed.material.emissiveIntensity = opt.blink && Math.floor(t * 4) % 2 === 0 ? 6 : 0.4;
    if (opt.led !== undefined) drawLed(W, opt.led, (opt.ledScroll || 0) * (opt.led.length * 8 + 128));
    else drawLed(W, 'LINE 4', 104);
    lens.uniforms.frame.value = Math.round(t * FPS);
    const tint = opt.tint || 1;
    if (Array.isArray(tint)) lens.uniforms.tint.value.set(...tint); else lens.uniforms.tint.value.set(tint, tint, tint);
    if (!opt.grave) { composer.render(); ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H); }
    if (opt.insert === 'ticket') ticketInsert(ctx, opt.u, t);
    else if (opt.insert) clipboardInsert(ctx, opt.insert, opt.u, t);
    if (opt.grave) graveInsert(ctx, opt.grave, opt.u, t);
  }
  if (opt.phone) {
    const tl = t - shot.start, buzz = tl < 0.6 ? Math.sin(tl * 90) * 10 * (1 - tl / 0.6) : 0;
    const sh = [noise(t, 0.8, 5) * 8 + buzz, noise(t, 0.7, 6) * 8, noise(t, 0.5, 7) * 0.01];
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, OUT_W, OUT_H);
    O.phoneMap(ctx, (t - shot.start) / (shot.end - shot.start), t, sh, ['HOME', 'Arriving 12:10 AM']);
  }
  if (shot.name === 'endcard') { O.endCard(ctx, (t - shot.start) / (shot.end - shot.start), TL.title, TL.episode || 3, '12:10 AM', 'PART'); return; }
  O.hud(ctx, TL.episode || 3, clockOf(line.clock), 'LINE 4 · NORTHBOUND', 'PART');
  if (opt.rule && line.rule) O.ruleSticker(ctx, line.rule[0], line.rule[1], (t - line.start + 0.1) / 1.2);
  if (opt.choice) O.choice(ctx, (t - choiceStart) / 3, t, ['DO YOU TAKE', 'THE TICKET?'], TL.choice || ['TAKE IT', 'TEAR IT UP']);
  else O.caption(ctx, line, t, opt.insert || opt.grave ? 1700 : opt.capY || 1330);
}

window.seek = seek;
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
