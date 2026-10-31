// THE LAST TRAIN, Day 2 ("The Station", GET OFF version). window.seek(t) draws frame t, a pure function of time.
// Same car + platform set as Day 1 (world.js); the camera now stands on the platform of the station that
// isn't on the map. Adds a tunnel mouth, a ticket office, a platform speaker, the attendant and a clipboard insert.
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
const cutOf = l => (l === LINES[0] ? 0 : l.start - 0.1);
const wordT = (id, text) => (byId[id].words.find(w => w.text.toLowerCase().replace(/[^a-z0-9:']/g, '').startsWith(text)) || byId[id].words[0]).start;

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
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060a');
scene.fog = new THREE.Fog('#05060a', 12, 34);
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
const you = new Figure(STYLE.you), woman = new Figure(STYLE.woman), att = new Figure(STYLE.attendant);
for (const f of [you, woman, att]) scene.add(f.mesh);

// the train runs its tunnel on +z; on this side the platform takes the place of the tunnel wall
W.tunnelSide[-1].visible = false; W.movers.visible = false; W.runway.visible = false;
W.platform.visible = true;
W.platTileMat.color.set('#55544f');
drawSign(W, '', true);

const box = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
};
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const BLACK = mat('#010102', { roughness: 1 });
const wallMat = W.platTileMat;

// tunnel mouth: an end wall across the platform with a pitch-black arch
const TUN_X = -13;
box(0.3, 3.6, 1.6, wallMat, TUN_X, 1.8, -2.5);
box(0.3, 3.6, 1.8, wallMat, TUN_X, 1.8, -5.9);
box(0.3, 1.2, 1.7, wallMat, TUN_X, 3.0, -4.15);
box(0.2, 2.4, 1.7, BLACK, TUN_X - 0.4, 1.2, -4.15, scene, false);
box(0.12, 0.12, 1.9, mat('#3b3a36'), TUN_X + 0.16, 2.42, -4.15, scene, false);

// ticket office at the other end of the platform: a booth with a barred, dark window on its -x face
const OFF_X = 11;
const booth = new THREE.Group(); scene.add(booth);
const boothMat = mat('#4b3f33', { roughness: 0.7 });
box(1.6, 2.6, 2.6, boothMat, OFF_X + 0.8, 1.3, -5.3, booth);
box(0.06, 0.62, 1.06, mat('#2a241d'), OFF_X - 0.03, 1.55, -5.3, booth, false);
W.officeGlass = box(0.04, 0.5, 0.94, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff9a3c', emissiveIntensity: 0 }), OFF_X - 0.06, 1.55, -5.3, booth, false);
for (let i = -3; i <= 3; i++) box(0.03, 0.5, 0.025, mat('#151515', { metalness: 0.6, roughness: 0.4 }), OFF_X - 0.1, 1.55, -5.3 + i * 0.13, booth, false);
box(0.12, 0.08, 1.2, mat('#2a241d'), OFF_X - 0.06, 1.22, -5.3, booth, false); // counter
const offSign = document.createElement('canvas'); offSign.width = 512; offSign.height = 128;
{ const c = offSign.getContext('2d'); c.fillStyle = '#151617'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#3b3c3f'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 116);
  c.fillStyle = '#8c8a80'; c.font = '78px Anton'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TICKETS', 256, 68); }
const offTex = new THREE.CanvasTexture(offSign); offTex.colorSpace = THREE.SRGBColorSpace;
const offSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.28), new THREE.MeshStandardMaterial({ map: offTex, emissive: '#ffffff', emissiveMap: offTex, emissiveIntensity: 0.2 }));
offSignMesh.position.set(OFF_X - 0.04, 2.25, -5.3); offSignMesh.rotation.y = -Math.PI / 2; booth.add(offSignMesh);
W.officeLed = box(0.03, 0.05, 0.05, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff2a1a', emissiveIntensity: 0 }), OFF_X - 0.06, 1.95, -4.75, booth, false);
W.officeLight = new THREE.PointLight('#ff9a3c', 0, 4, 1.5); W.officeLight.position.set(OFF_X - 0.5, 1.6, -5.3); scene.add(W.officeLight);

// platform speaker + LED ticker on the back wall (the ticker reuses the car's LED texture)
const SPK = [-1.6, 2.75, -6.66];
const grille = W.grille.clone(); grille.position.set(...SPK); scene.add(grille);
W.platSpeakerLed = box(0.05, 0.05, 0.02, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff2a1a', emissiveIntensity: 0.4 }), SPK[0] + 0.26, SPK[1] + 0.14, -6.66, scene, false);
box(1.5, 0.28, 0.05, W.M.frame, 0.2, 2.75, -6.66, scene, false);
box(1.38, 0.17, 0.02, W.led.material, 0.2, 2.75, -6.63, scene, false);

// the clipboard the attendant holds (a small 3D prop for wide shots; the insert is drawn in 2D)
const clip = box(0.24, 0.32, 0.02, mat('#8a6a43'), 0, 0, 0, scene, false);
box(0.2, 0.26, 0.005, mat('#efe9da'), 0, -0.01, -0.012, clip, false);

// extra lights for the station: a cold flickering lamp near the tunnel, a dim one near the office
W.tunLight = new THREE.PointLight('#bcd2ff', 0, 10, 1.4); W.tunLight.position.set(-9, 3.1, -4.0); scene.add(W.tunLight);
W.signLight = new THREE.PointLight('#cfe0ff', 0, 6, 1.5); W.signLight.position.set(-4.5, 3.2, -5.6); scene.add(W.signLight);
W.faceLight = new THREE.PointLight('#c8d8ff', 0, 5, 1.6); W.faceLight.position.set(2.8, 2.7, -4.3); scene.add(W.faceLight);
W.endLight = new THREE.PointLight('#bcd2ff', 0, 10, 1.4); W.endLight.position.set(8.5, 3.1, -4.0); scene.add(W.endLight);

// ---------- story positions ----------
const YOU = [3.25, 0, -2.45];          // where you step off, by the doors
const WOMAN = [4.5, 0, -1.08];         // on the platform-side bench, at the window right of the door
const BAG = [4.15, 0.14, -0.35];       // on the car floor, where it fell
const ATT_END = [2.35, 0, -2.85];      // the attendant stops in front of you

// ---------- timing ----------
const T_END = TL.duration;
const T_CLOSE0 = byId.L03.start + 0.3, T_CLOSE1 = T_CLOSE0 + 1.4;   // doors close during "as the doors close"
const T_LEAVE = byId.L05.start - 0.6;                                  // train pulls out
const T_RED = wordT('L21', 'red') - 0.05;
const T_OFFICE = byId.L22.start + 0.2;
const carX = t => (t < T_LEAVE ? 0 : 0.5 * 2.6 * (t - T_LEAVE) ** 2);
const doorOpen = t => (t < T_CLOSE0 ? 1 : 1 - eio((t - T_CLOSE0) / (T_CLOSE1 - T_CLOSE0)));

function applyWorld(t) {
  const dx = carX(t), gone = dx > 45;
  W.car.position.x = dx; W.car.visible = !gone;
  W.bag.position.set(BAG[0] + dx, BAG[1], BAG[2]); W.bag.rotation.set(0.1, 0.5, 0); W.bag.visible = !gone;
  W.key.position.set(-5.0 + dx, 2.22, 0.1); W.key.target.position.set(-5.0 + dx, 0, 0.5);
  W.fills.forEach((p, i) => p.position.set([-1.5, 2.5, 6.0][i] + dx, 2.1, 0));
  const carOn = gone ? 0 : 1;
  W.key.intensity = 6 * carOn; W.fills.forEach(p => (p.intensity = 2.0 * carOn));
  W.tubes.forEach(m => (m.material.emissiveIntensity = 1.3 * carOn));
  W.red.intensity = 0; W.redLamp.material.emissiveIntensity = 0; W.runLight.intensity = 0;
  W.hemi.intensity = 0.12; W.cold.intensity = 0.35;
  W.sweep[-1].intensity = 0; W.sweep[1].intensity = 0;
  const d = doorOpen(t);
  W.doorL.position.x = DOOR_X - 0.325 - d * 0.62; W.doorR.position.x = DOOR_X + 0.325 + d * 0.62;

  // platform: cold flickering lamps; everything goes red on the name
  const red = t >= T_RED;
  const fl = hash(Math.floor(t * 12)) > 0.22 ? 1 : 0.2;
  const col = red ? '#ff2a1c' : '#cfe0ff';
  W.platLights.forEach((p, i) => { p.color.set(red ? '#ff2a1c' : i ? '#c8d8ff' : '#ffc27a'); p.intensity = red ? 11 + 2 * Math.sin(t * 5) : i ? 8 * fl : 6; });
  W.platLampMeshes.forEach((m, i) => { m.material.emissive.set(red ? col : i === 2 ? '#cfe0ff' : '#ffbf73'); m.material.emissiveIntensity = red ? 4 : i === 2 ? 3 * fl : 2.4; });
  for (const [L, k] of [[W.tunLight, 5], [W.endLight, 4]]) { L.color.set(col); L.intensity = red ? k * 1.6 : k * (L === W.tunLight ? fl : 1); }
  W.faceLight.color.set(red ? '#ff4a3c' : '#c8d8ff'); W.faceLight.intensity = red ? 2 : 3.2;
  W.signMat.emissiveIntensity = red ? 0.1 : 0.7;
  W.signLight.color.set(red ? '#ff2a1c' : '#cfe0ff'); W.signLight.intensity = 3 * fl;
  // the office wakes up when it calls your name
  const on = t >= T_OFFICE;
  W.officeGlass.material.emissiveIntensity = on ? 0.05 + 0.04 * Math.sin(t * 3) : 0;
  W.officeLight.intensity = on ? 0.6 : 0;
  W.officeLed.material.emissiveIntensity = on && Math.floor(t * 3) % 2 === 0 ? 6 : 0.3;
  clip.visible = false;
}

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
const womanAt = t => [WOMAN[0] + carX(t), 0.0, WOMAN[2]];
function placeWoman(t, wave = 0, hires = false) {
  const hy = 0.5;
  const pose = sit({ look: [0, 0.1], eyes: 'open' });
  if (wave > 0) { // right hand up by her face, rocking slowly side to side
    const a = Math.sin((t - T_CLOSE0) * 3.2) * 0.12 * wave;
    pose.handR = [0.3 + a, hy + 0.85 * wave + 0.1]; pose.armBendR = -1;
  }
  woman.set(pose, womanAt(t), camera, hires);
}
// the attendant: walks out of the tunnel mouth, along the platform, to you
const T_ATT0 = byId.L10.start + 0.4, T_ATT1 = byId.L12.start - 0.2;
const ATT_PATH = [[TUN_X + 0.4, 0, -4.15], [-4, 0, -3.6], ATT_END];
function attAt(t) {
  if (t >= T_ATT1) return { at: ATT_END, d: null };
  const k = clamp((t - T_ATT0) / (T_ATT1 - T_ATT0));
  const L1 = Math.hypot(ATT_PATH[1][0] - ATT_PATH[0][0], ATT_PATH[1][2] - ATT_PATH[0][2]);
  const L2 = Math.hypot(ATT_PATH[2][0] - ATT_PATH[1][0], ATT_PATH[2][2] - ATT_PATH[1][2]);
  const s = k * (L1 + L2);
  const at = s < L1 ? lv(ATT_PATH[0], ATT_PATH[1], s / L1) : lv(ATT_PATH[1], ATT_PATH[2], (s - L1) / L2);
  return { at, d: s };
}
function placeAtt(t, o = {}, hires = false) {
  const { at, d } = attAt(t);
  if (d !== null && d < 15.5) att.set(walk(d * 1.0, sgn(screenSide(at, [1, 0])), { lean: 0.04 }), at, camera, hires);
  else {
    const f = o.facing ?? sgn(screenSide(at, [1, 0]));
    att.set(stand({ facing: f, lean: (o.lean || 0) * f, look: o.look || [f * 0.6, 0], eyes: o.eyes || 'open',
      handR: [0.26 * f, 1.05], handL: [0.12 * f, 1.0] }), at, camera, hires);
    // clipboard held at chest height, in front of him
    clip.visible = true; clip.position.set(at[0] + 0.14, 1.12, at[2] - 0.06); clip.rotation.set(-0.4, 0.2, 0);
  }
}
function placeYou(t, o = {}, hires = false) {
  const f = o.facing ?? 0;
  const pose = stand({ facing: f, look: o.look || [0, 0], eyes: o.eyes || 'open', headTilt: o.headTilt || 0, lean: o.lean || 0 });
  if (o.point) { pose.handR = [0.62 * f, 1.12]; pose.armBendR = -f; }
  you.set(pose, o.at || YOU, camera, hires);
}

// ---------- shots ----------
const SHOTS = {
  // HOOK: her face behind the glass; you, from behind, on the platform
  woman_window(s) {
    setCam(lv([2.35, 1.4, -4.6], [2.7, 1.38, -4.0], eio(s.u)), [4.05, 1.15, -1.6], 54, s.t, 0.008);
    placeYou(s.t, { facing: 1, look: [1, 0.15] });
    placeWoman(s.t, 0, true);
    return { clock: '11:59 PM' };
  },
  platform_feet(s) {
    setCam(lv([2.4, 0.32, -3.55], [2.5, 0.3, -3.4], s.u), [3.2, 0.25, -2.0], 58, s.t, 0.006);
    placeYou(s.t, { look: [0.6, 0.2] });
    return { clock: '11:59 PM' };
  },
  woman_wave(s) {
    setCam(lv([4.4, 1.4, -3.6], [4.45, 1.38, -3.25], eout(s.u)), [4.5, 1.35, -1.1], 46, s.t, 0.006);
    const w = smooth((s.t - T_CLOSE0 - 0.4) / 0.6);
    placeWoman(s.t, w, true);
    return { clock: '11:59 PM' };
  },
  bag_left(s) {
    setCam(lv([4.35, 1.95, -2.15], [4.3, 1.85, -1.95], s.u), [4.15, 0.2, -0.2], 52, s.t, 0.006);
    return { clock: '11:59 PM' };
  },
  train_leaves(s) {
    setCam(lv([-3.5, 1.55, -5.8], [-3.2, 1.6, -5.9], s.u), lv([3.5, 1.1, -1.6], [8, 1.2, -1.2], eio(s.u)), 58, s.t, 0.006);
    placeYou(s.t, { facing: 1, look: [1, 0] });
    if (W.car.visible) placeWoman(s.t, 1);
    return {};
  },
  blank_sign(s) {
    setCam([-4.3, 1.3, -3.0], lv([-4.5, 0.9, -6.7], [-4.5, 2.1, -6.7], eio(s.u / 0.7)), 52, s.t, 0.006);
    return {};
  },
  speaker(s) {
    setCam(lv([-1.1, 2.45, -5.5], [-1.3, 2.6, -5.85], eout(s.u)), [-1.6, 2.75, -6.66], 46, s.t, 0.005);
    return { blink: true, led: '' };
  },
  speaker_text(s) {
    setCam(lv([0.2, 2.55, -5.55], [0.2, 2.62, -5.8], s.u), [0.2, 2.75, -6.66], 46, s.t, 0.005);
    return { blink: true, led: byId.L08.ticker, ledScroll: s.u };
  },
  rule4(s) {
    setCam(lv([3.25, 1.5, -4.6], [3.25, 1.48, -4.3], s.u), [3.25, 1.25, -2.45], 54, s.t, 0.008);
    placeYou(s.t, { eyes: 'wide', look: [0, 0] });
    return { rule: true };
  },
  tunnel_steps(s) {
    setCam(lv([-4.5, 1.45, -3.2], [-5.5, 1.4, -3.3], s.u), [TUN_X, 1.1, -4.15], 50, s.t, 0.01);
    W.tunLight.intensity *= 0.7;
    if (s.t > T_ATT0) placeAtt(s.t);
    return {};
  },
  attendant_walk(s) {
    setCam([4.6, 1.5, -3.5], lv([-2.5, 1.2, -3.8], [1.5, 1.25, -3.2], s.u), 52, s.t, 0.006);
    placeYou(s.t, { facing: -1, look: [-1, 0] });
    placeAtt(s.t);
    return {};
  },
  clipboard(s) { return { insert: 'list', u: s.u }; },
  clipboard_thumb(s) { return { insert: 'thumb', u: s.u }; },
  who_are_you(s) {
    setCam(lv([2.8, 1.45, -5.9], [2.8, 1.47, -5.5], s.u), [2.8, 1.25, -2.65], 54, s.t, 0.006);
    const k = eio(s.u / 0.5);
    placeAtt(s.t, { lean: 0.18 * k, look: [0.8, -0.2] });
    placeYou(s.t, { facing: -1, look: [-0.7, 0.2], eyes: 'wide' });
    return {};
  },
  eyes_close(s) {
    setCam(lv([3.25, 1.7, -4.2], [3.25, 1.72, -3.95], s.u), [3.25, 1.68, -2.45], 42, s.t, 0.003);
    placeYou(s.t, { eyes: 'wide', look: [-0.3, 0] }, true);
    return {};
  },
  rule5(s) {
    setCam(lv([2.8, 1.45, -5.7], [2.75, 1.47, -5.4], s.u), [2.8, 1.25, -2.65], 54, s.t, 0.006);
    placeAtt(s.t, { lean: 0.18, look: [0.8, -0.2] });
    placeYou(s.t, { facing: -1, look: [-0.7, 0.2], eyes: 'wide' });
    return { rule: true };
  },
  point(s) {
    setCam(lv([2.9, 1.4, -5.0], [2.85, 1.38, -4.8], s.u), [2.8, 1.15, -2.65], 52, s.t, 0.006);
    placeAtt(s.t, { lean: 0.1, look: [0.4, -0.4] });
    placeYou(s.t, { facing: -1, look: [-0.8, -0.5], point: eio(s.u / 0.4) > 0.5 });
    return {};
  },
  thumb_moves(s) { return { insert: 'lift', u: s.u }; },
  pen_uncap(s) { return { insert: 'pen', u: s.u }; },
  says_name(s) {
    setCam(lv([2.35, 1.66, -4.5], [2.35, 1.68, -4.25], s.u), [2.35, 1.62, -2.85], 42, s.t, 0.003);
    placeAtt(s.t, { facing: 0, look: [0, 0], eyes: 'wide' }, true);
    return {};
  },
  red_lights(s) {
    setCam(lv([6.6, 2.4, -6.3], [6.3, 2.3, -6.1], s.u), [2.4, 1.0, -2.8], 56, s.t, 0.01);
    placeAtt(s.t, { look: [0.6, 0] });
    placeYou(s.t, { facing: -1, look: [-0.5, 0.3], eyes: 'wide' });
    return {};
  },
  ticket_office(s) {
    setCam(lv([1.2, 1.55, -2.25], [1.6, 1.5, -2.3], s.u), lv([3.5, 1.4, -3.0], [OFF_X, 1.5, -5.3], eio(s.u / 0.6)), 50, s.t, 0.008);
    placeYou(s.t, { facing: 1, look: [1, 0], eyes: 'wide' });
    placeAtt(s.t, { facing: 1, look: [1, 0] });
    return {};
  },
  push_window(s) {
    setCam(lv([6.2, 1.55, -5.0], [8.6, 1.55, -5.25], eio(s.u)), [OFF_X, 1.55, -5.3], 46, s.t, 0.004);
    return {};
  },
  choice(s) {
    setCam(lv([8.6, 1.55, -5.25], [9.4, 1.55, -5.3], eout(s.u)), [OFF_X, 1.55, -5.3], 46, s.t, 0.004);
    return { choice: true, tint: 0.7 };
  },
};

// ---------- clipboard insert (2D, full frame) ----------
const NAMES = ['M. ORTEGA', 'D. HALE', 'R. KOWALSKI', 'J. PRICE', 'A. NOVAK', 'T. BRENNAN', 'STEFF'];
function clipboardInsert(c, mode, u, t) {
  const Wd = OUT_W, Ht = OUT_H;
  c.save();
  c.fillStyle = 'rgba(4,5,8,0.82)'; c.fillRect(0, 0, Wd, Ht);
  const zoom = mode === 'pen' ? 1.1 + 0.05 * u : mode === 'lift' ? 1.06 + 0.04 * u : 1.0 + 0.06 * u;
  c.translate(Wd / 2 + noise(t, 0.8, 9) * 6, 900 + noise(t, 0.7, 8) * 6); c.rotate(-0.03); c.scale(zoom, zoom);
  // board
  c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 50;
  c.fillStyle = '#7c5d3a'; c.beginPath(); c.roundRect(-380, -520, 760, 1040, 26); c.fill();
  c.shadowBlur = 0;
  c.fillStyle = '#ede6d3'; c.fillRect(-340, -440, 680, 930);
  c.fillStyle = '#9da0a4'; c.beginPath(); c.roundRect(-130, -560, 260, 110, 18); c.fill();
  c.strokeStyle = '#141418'; c.lineWidth = 6; c.stroke();
  // heading
  c.fillStyle = '#2a2b2f'; c.font = '700 34px "JetBrains Mono"'; c.textAlign = 'left';
  c.fillText('PASSENGERS · LINE 4', -300, -370);
  c.fillRect(-300, -350, 600, 4);
  // names; every one crossed out except the last
  c.font = '900 64px Montserrat';
  NAMES.forEach((n, i) => {
    const y = -250 + i * 108;
    const last = i === NAMES.length - 1;
    c.fillStyle = last ? '#141418' : '#3d3e44';
    c.fillText(n, -290, y);
    if (!last) { c.strokeStyle = '#c3261d'; c.lineWidth = 9; c.beginPath(); c.moveTo(-300, y - 22 + (i % 2) * 6); c.lineTo(-290 + c.measureText(n).width + 12, y - 18 - (i % 2) * 6); c.stroke(); }
  });
  const ly = -250 + (NAMES.length - 1) * 108;
  // the thumb: a grey fingertip over the last name, lifts away in 'lift'
  const lift = mode === 'lift' ? eio((u - 0.15) / 0.45) : mode === 'pen' ? 1 : 0;
  if (lift < 1) {
    c.save(); c.translate(-60 + lift * 520, ly - 18 + lift * 260); c.rotate(-0.25 + lift * 0.4);
    c.fillStyle = '#a3a5a8'; c.strokeStyle = '#141418'; c.lineWidth = 10;
    c.beginPath(); c.roundRect(-250, -50, 500, 100, 50); c.fill(); c.stroke();
    c.restore();
  }
  if (mode === 'thumb') { // a pulse round the hidden name
    c.strokeStyle = `rgba(255,210,58,${0.5 + 0.4 * Math.sin(t * 6)})`; c.lineWidth = 6;
    c.beginPath(); c.roundRect(-320, ly - 80, 640, 110, 16); c.stroke();
  }
  if (mode === 'pen') { // the pen comes down over your name
    const k = eout(u / 0.6);
    c.save(); c.translate(lerp(420, 170, k), lerp(ly - 420, ly - 70, k)); c.rotate(0.7);
    c.fillStyle = '#141418'; c.fillRect(-14, -220, 28, 220);
    c.fillStyle = '#c3261d'; c.fillRect(-14, -220, 28, 40);
    c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.lineTo(0, 34); c.closePath(); c.fillStyle = '#d9d5c8'; c.fill();
    c.restore();
  }
  c.restore();
}

// ---------- shot list ----------
const SHOTLIST = LINES.map(l => ({ name: l.shot, start: cutOf(l), line: l }));
const endIdx = SHOTLIST.findIndex(s => s.name === 'endcard');
SHOTLIST[endIdx].name = 'choice';
SHOTLIST.splice(endIdx + 1, 0, { name: 'endcard', start: wordT('L25', 'follow') - 0.1, line: byId.L25 });
SHOTLIST.forEach((s, i) => (s.end = i + 1 < SHOTLIST.length ? SHOTLIST[i + 1].start : T_END));
const choiceStart = SHOTLIST.find(s => s.name === 'choice').start;
const lastLine = byId.L24;
function lineAt(t) { let l = LINES[0]; for (const x of LINES) if (t >= x.start - 0.1) l = x; return l; }
const ruleLine = { L09: byId.L09, L16: byId.L16 };
const clockOf = c => (c.includes(' ') ? c : c.startsWith('11') ? `${c} PM` : `${c} AM`);

function seek(t) {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start);
  const line = lineAt(t);
  for (const f of [you, woman, att]) f.hide();
  let opt = {};
  if (shot.name !== 'endcard') {
    const s = shot.name === 'choice'
      ? { t, tl: t - choiceStart, u: (t - choiceStart) / (T_END - choiceStart - 2), line }
      : { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
    applyWorld(t);
    opt = SHOTS[shot.name](s) || {};
    if (opt.insert) { // keep a dim frame of the two-shot behind the clipboard
      setCam([2.8, 1.48, -4.8], [2.8, 1.35, -2.65], 50, t, 0.006);
      placeAtt(t, { lean: 0.12, look: [0.6, -0.4] });
      placeYou(t, { facing: -1, look: [-0.6, -0.3] });
    }
    const blink = opt.blink && Math.floor(t * 4) % 2 === 0;
    W.platSpeakerLed.material.emissiveIntensity = blink ? 6 : 0.4;
    if (opt.led !== undefined) drawLed(W, opt.led, (opt.ledScroll || 0) * (opt.led.length * 8 + 128));
    else drawLed(W, 'LINE 4', 104);
    lens.uniforms.frame.value = Math.round(t * FPS);
    const tint = opt.tint || 1;
    lens.uniforms.tint.value.set(tint, tint, tint);
    composer.render();
    ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
    if (opt.insert) clipboardInsert(ctx, opt.insert, opt.u, t);
  }
  if (shot.name === 'endcard') { O.endCard(ctx, (t - shot.start) / (shot.end - shot.start), TL.title, TL.episode || 2, '12:06 AM'); return; }
  O.hud(ctx, TL.episode || 2, clockOf(line.clock), 'LINE 4 · NO NAME');
  if (opt.rule && line.rule) O.ruleSticker(ctx, line.rule[0], line.rule[1], (t - line.start + 0.1) / 1.2);
  if (opt.choice) O.choice(ctx, (t - choiceStart) / 3, t, ['DO YOU', 'ANSWER?'], TL.choice || ['ANSWER', 'STAY SILENT']);
  else O.caption(ctx, line, t, opt.insert ? 1640 : 1330);
}

window.seek = seek;
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
