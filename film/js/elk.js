// THE ELK HUNT — Day 1 film renderer. window.seek(t) draws frame t and is a pure function of time.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Figure, STYLE, stand, walk } from './stick.js';
import { buildForest, setSky, setDay, setFire, setSnow, setPrintFront, SPOT } from './forest.js';
import * as O from './overlay.js';

const OUT_W = 1080, OUT_H = 1920, FPS = 30;
const q = new URLSearchParams(location.search);
const SCALE = +(q.get('scale') || 0.6667);
const RW = Math.round(OUT_W * SCALE), RH = Math.round(OUT_H * SCALE);

const TL = await (await fetch(q.get('timeline') || '../build/timeline.json')).json();
const LINES = TL.lines;
const byId = Object.fromEntries(LINES.map(l => [l.id, l]));
const cutOf = l => (l === LINES[0] ? 0 : l.start - 0.1);
const wordT = (id, text) => byId[id].words.find(w => w.text.toLowerCase().replace(/[^a-z0-9:']/g, '').startsWith(text)).start;

// ---------- helpers ----------
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = x => 1 - Math.pow(1 - clamp(x), 3);
const lv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (t, f, seed = 0) => { const i = Math.floor(t * f), k = t * f - i; return lerp(hash(i + seed * 97), hash(i + 1 + seed * 97), smooth(k)) * 2 - 1; };

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(RW, RH, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#5c5a78', 10, 55);
const camera = new THREE.PerspectiveCamera(55, RW / RH, 0.05, 200);

const composer = new EffectComposer(renderer);
composer.setSize(RW, RH);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(RW / 2, RH / 2), 0.55, 0.5, 0.85);
composer.addPass(bloom);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, frame: { value: 0 }, vignette: { value: 1.0 }, grain: { value: 0.05 }, fringe: { value: 0.002 }, aspect: { value: RW / RH }, tint: { value: new THREE.Vector3(1, 1, 1) } },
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
await Promise.all(['900 40px Montserrat', '800 40px Montserrat', '700 40px Montserrat', '600 40px Montserrat', '40px Anton', '700 40px Caveat', '800 40px "JetBrains Mono"', '700 40px "JetBrains Mono"', '500 40px "JetBrains Mono"'].map(f => document.fonts.load(f)));
const W = buildForest(scene);
const you = new Figure(STYLE.farmer), wade = new Figure(STYLE.wade);
for (const f of [you, wade]) scene.add(f.mesh);

// props: the log Wade sits on, grandpa's almanac in your hands
const log = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 1.6, 8), new THREE.MeshStandardMaterial({ color: '#4a3424', roughness: 1 }));
log.rotation.set(0, 0.5, Math.PI / 2); log.position.set(SPOT.wadeLog[0] + 0.15, 0.17, SPOT.wadeLog[2] + 0.1); log.castShadow = log.receiveShadow = true; scene.add(log);
const book = new THREE.Group(); scene.add(book);
// open almanac: leather cover behind two ruled pages with scribbled handwriting
const pageTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#efe3c2'; g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#c9b88f'; g.fillRect(126, 0, 4, 160);
  g.strokeStyle = '#3a2614'; g.lineWidth = 2.2;
  for (const x0 of [14, 142]) for (let y = 22; y < 150; y += 16) {
    g.beginPath(); g.moveTo(x0, y);
    for (let x = x0; x < x0 + 92 - (y % 48 === 6 ? 40 : 0); x += 6) g.lineTo(x, y + Math.sin(x * 0.9 + y) * 2.2);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const cover = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.02), new THREE.MeshStandardMaterial({ color: '#5a2a1c', roughness: 0.8 }));
const pages = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.27), new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.9, emissive: '#ffffff', emissiveMap: pageTex, emissiveIntensity: 0.15 }));
pages.position.z = 0.012; book.add(cover, pages);

// the stick Wade feeds into the embers
const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.9, 6), new THREE.MeshStandardMaterial({ color: '#8a5e3a', roughness: 1, emissive: '#3a1a08', emissiveIntensity: 0.3 }));
stick.castShadow = true; scene.add(stick);

// two pale eyes between the trees, seen once, low and too far apart
const eyes = new THREE.Group(); scene.add(eyes);
for (const dx of [-0.11, 0.11]) {
  const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: '#dfe6c8', fog: false }));
  e.position.set(dx, 0, 0); eyes.add(e);
}
eyes.position.set(5.6, 1.05, -4.2); eyes.lookAt(-1, 1.2, 1.5);

// trail: the line you hike in on, rising toward the clearing at (-6, 0, 1.6)
const trailZ = x => 1.6 + (x + 6) * 0.08;
const HIKE0 = -26; // where the hike shots start

// ---------- camera ----------
function setCam(pos, look, fov, t, shake = 0, roll = 0) {
  const sx = noise(t, 1.3, 1) * shake, sy = noise(t, 1.1, 2) * shake, sz = noise(t, 0.9, 3) * shake * 0.5;
  camera.position.set(pos[0] + sx, pos[1] + sy, pos[2] + sz);
  camera.up.set(0, 1, 0);
  camera.lookAt(look[0] + sx * 0.5, look[1] + sy * 0.5, look[2]);
  camera.rotateZ(roll + noise(t, 0.7, 4) * shake * 0.3);
  camera.fov = fov; camera.updateProjectionMatrix();
}
// world direction -> sign along the figure plane's local x (as seen from the camera)
function screenSide(at, dirWorld) {
  const dx = camera.position.x - at[0], dz = camera.position.z - at[2];
  const th = Math.atan2(dx, dz);
  return dirWorld[0] * Math.cos(th) - dirWorld[1] * Math.sin(th);
}
const sgn = v => (v >= 0 ? 1 : -1);
const sitSide = (dir, o = {}) => ({
  hip: [0, 0.5], lean: (o.lean || 0) * dir, headTilt: (o.headTilt || 0) * dir, facing: dir,
  kneeL: [0.44 * dir, 0.52], kneeR: [0.4 * dir, 0.5], footL: [0.5 * dir, 0.02], footR: [0.44 * dir, 0.02],
  handL: o.hand || [0.3 * dir, 0.55], handR: o.hand || [0.34 * dir, 0.56], armBendL: -dir, armBendR: -dir,
  eyes: o.eyes || 'open', look: o.look,
});
// a figure walking the trail: d metres from HIKE0, returns world position + pose seen from the camera
let printFront = Infinity; // furthest point either hiker has stepped this frame
function hiker(fig, d, o = {}) {
  const x = HIKE0 + d, at = [x, 0, trailZ(x)];
  printFront = Number.isFinite(printFront) ? Math.max(printFront, x - 0.1) : x - 0.1;
  fig.set({ ...walk(d, sgn(screenSide(at, [1, 0.08])), { lean: 0.14 }), rifle: true, ...o }, at, camera, o.hires);
  return at;
}
const standAt = (fig, at, o = {}, hires) => fig.set({ ...stand(o), rifle: o.rifle ?? true }, at, camera, hires);
const faceTo = (from, to) => sgn(screenSide(from, [to[0] - from[0], to[2] - from[2]]));

const WADE_STAND = [-0.7, 0, 1.05], YOU_AT = SPOT.youStand;
const WADE_SIT = [SPOT.wadeLog[0], 0, SPOT.wadeLog[2]];

// ---------- the look of each part of the night ----------
// night: 0 = dusk, 1 = full dark; flare: the burning fire flaring up after the branch snaps
const T_FLARE = wordT('L17', 'flares');
function mood(t) {
  const n = t < cutOf(byId.L05) ? 0 : t < cutOf(byId.L15) ? 0.35 + 0.25 * clamp((t - cutOf(byId.L05)) / 25) : 1;
  const flare = t < T_FLARE ? 1 : 1 + 1.6 * Math.exp(-(t - T_FLARE) * 1.4) + 0.25;
  const sun = t >= cutOf(byId.L03) && t < cutOf(byId.L05) ? 1 : 0; // the afternoon hike is bright and sunny
  return { night: n, flare, sun };
}

// ---------- shots ----------
const SHOTS = {
  opener(s) { // high wide over the pines, two tiny figures on the trail, push in
    const k = eio(s.u);
    const d = 2 + s.tl * 0.9;
    setCam(lv([HIKE0 + 6, 13, 22], [HIKE0 + 5, 6.5, 12], k), [HIKE0 + d + 1, 0.5, trailZ(HIKE0 + d)], lerp(48, 42, k), s.t, 0.02);
    hiker(wade, d + 1.6); hiker(you, d);
  },
  place_card(s) { // the mountains, slow pan
    setCam([HIKE0 + 8, 2.2, 6], lv([HIKE0 - 4, 7, -60], [HIKE0 + 18, 7, -60], s.u), 50, s.t, 0.01);
    return { card: s.line.card };
  },
  hike(s) { // side-on through deep snow
    const d = 10 + s.tl * 1.0, x = HIKE0 + d;
    setCam([x + 0.8, 1.15, trailZ(x) + 4.6], [x + 0.8, 1.0, trailZ(x)], 52, s.t, 0.015);
    hiker(you, d); hiker(wade, d + 1.7);
  },
  wade_intro(s) { // three-quarter on Wade leading, you behind
    const d = 13.5 + s.tl * 1.0, x = HIKE0 + d;
    setCam(lv([x + 4.4, 1.5, trailZ(x) + 3.6], [x + 4.1, 1.45, trailZ(x) + 3.2], s.u), [x + 1.2, 1.15, trailZ(x)], 46, s.t, 0.012);
    hiker(wade, d + 1.6, { hires: true, look: [1, 0] }); hiker(you, d);
  },
  clearing(s) { // from behind at the mouth of the trail: the clearing opens up, the fire glows
    setCam(lv([-9.6, 1.7, 3.6], [-9.0, 1.6, 3.2], s.u), [-1, 0.6, 0.4], 50, s.t, 0.01);
    standAt(you, [-6.9, 0, trailZ(-6.9)], { facing: 0, look: [0, 0] });
    standAt(wade, [-6.2, 0, trailZ(-6.2) - 0.35], { facing: 0 });
  },
  fire_reveal(s) { // push toward the fire
    const k = eout(s.u);
    setCam(lv([-4.2, 1.35, 1.9], [-1.8, 0.75, 0.95], k), [0, 0.35, 0], lerp(52, 44, k), s.t, 0.008);
  },
  coals(s) { // macro on the coals
    setCam(lv([1.35, 0.75, 1.55], [1.2, 0.68, 1.35], s.u), [0, 0.12, 0], 36, s.t, 0.004);
  },
  no_tracks(s) { // top-down: a clean ring of snow, only your prints coming in from the left and stopping short
    setCam(lv([-1.2, 8.5, 0.6], [-1.0, 7.6, 0.55], s.u), [-1.0, 0, 0.5], 52, s.t, 0.006);
    return { tint: 0.95 };
  },
  wade_laugh(s) {
    setCam(lv([-1.1, 1.35, 4.6], [-1.15, 1.32, 4.3], s.u), [-1.25, 1.0, 1.1], 48, s.t, 0.008);
    standAt(you, YOU_AT, { facing: faceTo(YOU_AT, WADE_STAND), look: [0.5, 0] });
    standAt(wade, WADE_STAND, { facing: faceTo(WADE_STAND, YOU_AT), eyes: 'happy', headTilt: 0.1 * Math.sin(s.t * 14) });
  },
  you_ask(s) { // close on you
    setCam(lv([-1.5, 1.6, 3.6], [-1.55, 1.6, 3.35], s.u), [-1.85, 1.45, 1.25], 40, s.t, 0.006);
    standAt(you, YOU_AT, { facing: faceTo(YOU_AT, WADE_STAND), look: [0.6, 0.1] }, true);
    standAt(wade, WADE_STAND, { facing: faceTo(WADE_STAND, YOU_AT) });
  },
  wade_quiet(s) { // push on Wade: the smile is gone, he looks at the fire
    const k = eio(s.u);
    setCam(lv([-0.3, 1.55, 3.6], [-0.4, 1.58, 3.0], k), [-0.7, 1.5, 1.05], lerp(44, 38, k), s.t, 0.005);
    standAt(wade, WADE_STAND, { facing: faceTo(WADE_STAND, [0, 0, 0]), look: [0.4, -0.3] }, true);
  },
  almanac(s) { // you take out grandpa's almanac
    const at = YOU_AT;
    setCam(lv([-2.5, 1.55, 4.1], [-2.45, 1.52, 3.85], s.u), [-1.9, 1.3, 1.25], 42, s.t, 0.006);
    const side = screenSide(at, [1, 0]);
    standAt(you, at, { facing: 0, look: [0, -0.8], headTilt: 0.12, handL: [-0.22, 0.98], handR: [0.22, 0.98] }, true);
    book.visible = true;
    book.position.set(at[0] + 0.0 * side, 1.0, at[2] + 0.12);
    book.lookAt(camera.position.x, 1.3, camera.position.z); book.rotateX(-0.25);
  },
  almanac_page(s) { // the almanac line, as a thought cloud over your head
    setCam(lv([-2.35, 1.5, 4.6], [-2.3, 1.5, 4.4], s.u), [-1.9, 2.05, 1.25], 50, s.t, 0.004);
    standAt(you, YOU_AT, { facing: 0, look: [0.4, 0.6], headTilt: -0.08 });
    camera.updateMatrixWorld();
    const h = new THREE.Vector3(YOU_AT[0], 2.05, YOU_AT[2]).project(camera);
    return { thought: s.line.note, head: [(h.x + 1) / 2 * OUT_W, (1 - h.y) / 2 * OUT_H], tint: 0.8 };
  },
  wade_sits(s) { // Wade already sitting by the embers, building the fire back up; you standing back
    setCam(lv([-3.4, 1.5, 4.4], [-3.2, 1.45, 4.1], s.u), [0, 0.6, 0.6], 50, s.t, 0.008);
    const dir = faceTo(WADE_SIT, [0, 0, 0]);
    const feed = 0.5 - 0.5 * Math.cos(s.tl * 4.2); // leaning in to push the stick, then back
    const hand = [(0.62 + 0.2 * feed) * dir, 0.55 - 0.12 * feed];
    wade.set({ ...sitSide(dir, { hand, lean: 0.3 + 0.2 * feed, look: [0.6, -0.7] }), rifle: false }, WADE_SIT, camera);
    // the stick runs from his hand into the embers (figure-plane x -> world, as the plane faces the camera)
    const th = Math.atan2(camera.position.x - WADE_SIT[0], camera.position.z - WADE_SIT[2]);
    const hw = new THREE.Vector3(WADE_SIT[0] + Math.cos(th) * hand[0], hand[1], WADE_SIT[2] - Math.sin(th) * hand[0]);
    const tip = new THREE.Vector3(0.12, 0.12, 0.05), axis = tip.clone().sub(hw);
    stick.visible = true;
    stick.position.copy(hw).addScaledVector(axis, 0.5);
    stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    stick.scale.set(1, axis.length() / 0.9 + 0.15, 1);
    standAt(you, YOU_AT, { facing: faceTo(YOU_AT, [0, 0, 0]) });
  },
  cold_dark(s) { // wide of the clearing at night: the fire is the only light for miles
    setCam(lv([-3.6, 2.7, 3.9], [-3.3, 2.5, 3.6], s.u), [0.3, 0.5, -0.3], 54, s.t, 0.006);
    const dir = faceTo(WADE_SIT, [0, 0, 0]);
    wade.set({ ...sitSide(dir, { hand: [0.55 * dir, 0.85], lean: 0.12 }), rifle: false }, WADE_SIT, camera);
    standAt(you, YOU_AT, { facing: faceTo(YOU_AT, [0, 0, 0]) });
  },
  treeline(s) { // slow push on the black tree line behind the fire
    const k = eio(s.u);
    setCam(lv([-1.6, 1.4, 2.4], [-0.6, 1.4, 1.2], k), [6, 1.2, -4.5], lerp(46, 34, k), s.t, 0.004 + (s.u > 0.55 ? 0.02 : 0));
    eyes.visible = s.u > 0.6 && !(s.u > 0.8 && s.u < 0.84); // a blink
    return { tint: 0.9 };
  },
  fire_flare(s) {
    setCam(lv([-2.6, 1.0, 2.8], [-2.3, 1.05, 2.5], s.u), [0, 0.7, 0.3], 50, s.t, 0.006 + 0.03 * Math.exp(-s.tl * 2));
    const dir = faceTo(WADE_SIT, [0, 0, 0]);
    wade.set({ ...sitSide(dir, { hand: [0.55 * dir, 0.85], lean: 0.12, eyes: 'wide' }), rifle: false }, WADE_SIT, camera);
    standAt(you, YOU_AT, { facing: faceTo(YOU_AT, [0, 0, 0]), eyes: 'wide' });
  },
  wade_stay(s) { // close on Wade, fire lighting his face, eyes fixed on it
    const k = eio(s.u);
    setCam(lv([0.0, 1.2, 3.2], [0.15, 1.15, 2.8], k), [WADE_SIT[0], 1.05, WADE_SIT[2]], lerp(50, 42, k), s.t, 0.004);
    const dir = faceTo(WADE_SIT, [0, 0, 0]);
    wade.set({ ...sitSide(dir, { hand: [0.55 * dir, 0.85], lean: 0.12, eyes: 'wide', look: [0.6, -0.4] }), rifle: false }, WADE_SIT, camera, true);
  },
  thumb(s) { // ?thumb=1: Day 1 thumbnail, both of you by the burning fire, eyes in the trees behind
    setCam([0.0, 1.1, 6.8], [0.0, 1.85, 1.0], 52, 0, 0);
    standAt(you, [-0.68, 0, 3.4], { facing: 0, eyes: 'wide', look: [0.7, 0.2] }, true);
    standAt(wade, [0.68, 0, 3.25], { facing: 0, eyes: 'wide', look: [-0.7, 0.2] }, true);
    thumbFill.intensity = 5;
    eyes.visible = true; eyes.position.set(0.05, 1.15, -5.4); eyes.lookAt(camera.position);
    return { tint: 1 };
  },
  choice(s) {
    setCam(lv([-3.2, 1.6, 4.2], [-2.6, 1.4, 3.4], eout(s.u)), [0, 0.6, 0.5], 52, s.t, 0.006);
    const dir = faceTo(WADE_SIT, [0, 0, 0]);
    wade.set({ ...sitSide(dir, { hand: [0.55 * dir, 0.85], lean: 0.12 }), rifle: false }, WADE_SIT, camera);
    standAt(you, YOU_AT, { facing: faceTo(YOU_AT, [0, 0, 0]) });
    return { choice: true, tint: 0.7 };
  },
};

// shot list: one per line, plus the end card split on "Follow"
const T_END = TL.duration;
const SHOTLIST = LINES.map(l => ({ name: l.shot, start: cutOf(l), line: l }));
const endIdx = SHOTLIST.findIndex(s => s.name === 'endcard');
SHOTLIST[endIdx].name = 'choice';
SHOTLIST.splice(endIdx + 1, 0, { name: 'endcard', start: wordT('L20', 'follow') - 0.1, line: byId.L20 });
SHOTLIST.forEach((s, i) => (s.end = i + 1 < SHOTLIST.length ? SHOTLIST[i + 1].start : T_END));
const choiceStart = SHOTLIST.find(s => s.name === 'choice').start;

const THUMB = q.get('thumb');
// warm fill from just behind the camera so faces read at thumbnail size (thumbnail only)
const thumbFill = new THREE.PointLight('#ffd9b0', 0, 8, 1.2); thumbFill.position.set(0, 1.9, 6.9); scene.add(thumbFill);
function drawThumb(t) {
  renderer.toneMappingExposure = 1.15; // brighter faces: a thumbnail has to read small
  setSky(W, scene, 1);
  W.fire.visible = W.sparks.visible = W.fireLight.visible = true;
  setFire(W, 12.3, 1.35, 1, 1);
  SHOTS.thumb({ t, tl: 0, u: 0 });
  setPrintFront(W, Infinity);
  W.snow.position.set(camera.position.x, 0, camera.position.z); setSnow(W, 7.7);
  W.moon.position.set(camera.position.x - 14, 22, camera.position.z + 10);
  W.moon.target.position.set(camera.position.x, 0, camera.position.z - 4); W.moon.target.updateMatrixWorld();
  lens.uniforms.frame.value = 1; lens.uniforms.tint.value.set(1, 1, 1);
  composer.render();
  ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
  O.thumbTitle(ctx, q.get('day') || '1', q.get('title') || 'ELK HUNTING');
}

function lineAt(t) { let l = LINES[0]; for (const x of LINES) if (t >= x.start - 0.1) l = x; return l; }

function seek(t) {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start);
  const line = lineAt(t);
  for (const f of [you, wade]) f.hide();
  book.visible = false; eyes.visible = false; stick.visible = false; printFront = Infinity;
  let opt = {};
  if (THUMB) return drawThumb(t);
  if (shot.name !== 'endcard') {
    const s = shot.name === 'choice'
      ? { t, tl: t - choiceStart, u: (t - choiceStart) / (T_END - choiceStart - 2), line }
      : { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
    const m = mood(t);
    setSky(W, scene, m.night);
    if (m.sun) setDay(W, scene);
    // the fire only exists once you reach the clearing
    const lit = t >= cutOf(byId.L05) ? 1 : 0;
    W.fire.visible = W.sparks.visible = !!lit; W.fireLight.visible = !!lit;
    // found as smoldering embers; Wade builds it up while you read the almanac shot after; burning from the next cut
    const f0 = cutOf(byId.L14), f1 = cutOf(byId.L15);
    const flame = t < f0 ? 0 : t < f1 ? 0.12 + 0.45 * smooth((t - f0) / (f1 - f0)) : 1;
    setFire(W, t, m.flare, lit, flame);
    opt = SHOTS[shot.name](s) || {};
    setPrintFront(W, printFront);
    W.snow.position.set(camera.position.x, 0, camera.position.z);
    setSnow(W, t);
    W.moon.position.set(camera.position.x - 14, 22, camera.position.z + 10);
    W.moon.target.position.set(camera.position.x, 0, camera.position.z - 4); W.moon.target.updateMatrixWorld();
    lens.uniforms.frame.value = Math.round(t * FPS);
    const tint = opt.tint || 1;
    lens.uniforms.tint.value.set(tint, tint, tint);
    composer.render();
    ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
  }

  // ---- overlay ----
  if (shot.name === 'endcard') { O.endCard(ctx, (t - shot.start) / (shot.end - shot.start), TL.title, TL.episode, line.clock); return; }
  O.hud(ctx, TL.episode, line.clock, TL.hud || '');
  if (opt.card) O.placeCard(ctx, (t - shot.start) / (shot.end - shot.start), opt.card);
  if (opt.note) O.note(ctx, (t - shot.start) / (shot.end - shot.start), opt.note);
  if (opt.thought) O.thought(ctx, (t - shot.start) / (shot.end - shot.start), opt.thought, opt.head);
  if (opt.choice) O.choice(ctx, (t - choiceStart) / 3, t, ['STAY OR', 'MOVE CAMP?'], TL.choice || ['STAY', 'MOVE CAMP']);
  else O.caption(ctx, line, t, opt.note ? 1500 : opt.thought ? 1720 : opt.capY || 1330);
}

window.seek = seek;
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
