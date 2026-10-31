// THE LAST TRAIN — film renderer. window.seek(t) draws frame t and is a pure function of time.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as CANNON from 'cannon-es';
import { Figure, STYLE, stand, sit, walk, run } from './stick.js';
import { buildWorld, drawLed, drawSign, DOOR_X } from './world.js';
import * as O from './overlay.js';

const OUT_W = 1080, OUT_H = 1920, FPS = 30;
const q = new URLSearchParams(location.search);
const SCALE = +(q.get('scale') || 0.6667);
const RW = Math.round(OUT_W * SCALE), RH = Math.round(OUT_H * SCALE);

const TL = await (await fetch('../build/timeline.json')).json();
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
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060a');
scene.fog = new THREE.Fog('#05060a', 14, 40);
const camera = new THREE.PerspectiveCamera(55, RW / RH, 0.05, 120);

const composer = new EffectComposer(renderer);
composer.setSize(RW, RH);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(RW / 2, RH / 2), 0.42, 0.45, 0.92);
composer.addPass(bloom);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, frame: { value: 0 }, vignette: { value: 1.0 }, grain: { value: 0.05 }, fringe: { value: 0.0025 }, fisheye: { value: 0 }, aspect: { value: RW / RH }, tint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float frame, vignette, grain, fringe, fisheye, aspect; uniform vec3 tint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + frame*0.6180339) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; c.x *= aspect;
      float r2 = dot(c,c);
      vec2 d = c * (1.0 + fisheye * r2 * 2.2) / (1.0 + fisheye * 0.55); d.x /= aspect;
      vec2 uv = d + 0.5;
      vec2 dir = (uv - 0.5) * fringe * (1.0 + r2*4.0);
      vec3 col = vec3(texture2D(tDiffuse, uv + dir).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir).b);
      col *= tint;
      col *= mix(1.0, smoothstep(0.95, 0.15, length(c*vec2(1.0,0.85))), vignette*0.85);
      col += (h(vUv*vec2(1013.0, 1931.0)) - 0.5) * grain;
      if (uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) col = vec3(0.0);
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
const you = new Figure(STYLE.you), woman = new Figure(STYLE.woman), runner = new Figure(STYLE.silhouette), double = new Figure(STYLE.you);
for (const f of [you, woman, runner, double]) scene.add(f.mesh);

const YOU = [-5.5, 0, 0.86], NEXT = [-4.75, 0, 0.86];
const BAG_LAP = [-5.5, 0.62, 0.7], BAG_SEAT = [-4.8, 0.61, 1.1];

// ---------- train motion: distance travelled, integrated once at load ----------
const T_END = TL.duration;
const stop1 = [cutOf(byId.L10), cutOf(byId.L12)], stop2 = [cutOf(byId.L23), T_END + 1];
const speedAt = t => {
  if (t >= stop1[0] && t < stop1[1]) return 0;
  if (t >= stop2[0]) return 0;
  if (t >= stop1[1]) return 14 * smooth((t - stop1[1]) / 4);
  return 14;
};
const DIST = new Float32Array(Math.ceil((T_END + 1) * 240) + 2);
for (let i = 1; i < DIST.length; i++) DIST[i] = DIST[i - 1] + speedAt((i - 1) / 240) / 240;
const distAt = t => DIST[clamp(Math.floor(t * 240), 0, DIST.length - 1)];
const stationAt = t => (t >= stop1[0] && t < stop1[1] ? 1 : t >= stop2[0] ? 2 : 0);

// ---------- physics: the bag is shoved off the seat; simulated once, sampled by time ----------
const T_PUSH = wordT('L19', 'pushes') + 0.15;
const BAG_SIM = (() => {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  world.defaultContactMaterial.friction = 0.45; world.defaultContactMaterial.restitution = 0.25;
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(ground);
  const seat = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(7.85, 0.235, 0.245)) });
  seat.position.set(0, 0.235, 1.155); world.addBody(seat);
  const backrest = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(7.85, 0.5, 0.05)) });
  backrest.position.set(0, 0.5, 1.36); world.addBody(backrest);
  const bag = new CANNON.Body({ mass: 2, shape: new CANNON.Box(new CANNON.Vec3(0.2, 0.14, 0.085)) });
  bag.position.set(BAG_SEAT[0], 0.47 + 0.141, BAG_SEAT[2]);
  bag.velocity.set(0.5, 0.9, -2.4); bag.angularVelocity.set(-4.5, 1.2, 2.0);
  world.addBody(bag);
  const rec = [];
  for (let i = 0; i < 240 * 4; i++) {
    rec.push([bag.position.x, bag.position.y, bag.position.z, bag.quaternion.x, bag.quaternion.y, bag.quaternion.z, bag.quaternion.w]);
    world.step(1 / 240);
  }
  return rec;
})();

function placeBag(t) {
  const b = W.bag;
  b.rotation.set(0, 0, 0); b.quaternion.identity();
  const t0 = byId.L14.start, t1 = byId.L14.start + 1.6;
  if (t < t0) b.position.set(...BAG_LAP);
  else if (t < t1) {
    const k = eio((t - t0) / (t1 - t0));
    const p = lv(BAG_LAP, BAG_SEAT, k); p[1] += Math.sin(Math.PI * k) * 0.25;
    b.position.set(...p);
  } else if (t < T_PUSH) b.position.set(...BAG_SEAT);
  else {
    const r = BAG_SIM[clamp(Math.floor((t - T_PUSH) * 240), 0, BAG_SIM.length - 1)];
    b.position.set(r[0], r[1], r[2]); b.quaternion.set(r[3], r[4], r[5], r[6]);
  }
  if (t >= t0 && t < T_PUSH) b.position.y = t < t1 ? b.position.y : BAG_SEAT[1];
  return b.position;
}

// ---------- lights by time ----------
const T_OUT = wordT('L17', 'out');
const T_BACK = byId.L20.start - 0.1;
function lightLevel(t) {
  if (t >= T_OUT && t < T_BACK) return 0;
  if (t >= T_BACK && t < T_BACK + 0.7) return hash(Math.floor(t * 18)) > 0.45 ? 1 : 0.05;
  const f0 = byId.L15.start + 1.4;
  if (t >= f0 && t < T_OUT) return hash(Math.floor(t * 14) + 3) > 0.8 ? 0.25 : 1;
  return 1;
}

function applyLights(t, cam, keepRun) {
  const lvl = lightLevel(t), dark = 1 - lvl;
  W.key.intensity = 8 * lvl;
  W.fills.forEach((p, i) => (p.intensity = 2.0 * lvl * (i === 1 && hash(Math.floor(t * 9)) > 0.93 ? 0.4 : 1)));
  W.tubes.forEach((m, i) => (m.material.emissiveIntensity = 1.3 * lvl * (i === 6 && hash(Math.floor(t * 11) + i) > 0.7 ? 0.2 : 1)));
  W.hemi.intensity = 0.05 + 0.1 * lvl;
  W.cold.intensity = 0.3 + 0.15 * lvl;
  W.red.intensity = dark * (10 + 2.0 * Math.sin(t * 5));
  W.redLamp.material.emissiveIntensity = dark * 6;
  // tunnel / station state
  const st = stationAt(t), d = distAt(t);
  W.movers.position.x = -(d % 6);
  W.platform.visible = st > 0;
  W.tunnelSide[-1].visible = st === 0;
  W.runway.visible = st === 0;
  W.lampMeshes.forEach(m => (m.visible = st === 0 || m.userData.side > 0));
  const base = W.movers.position.x + 0.3;
  const k = Math.floor((cam.position.x - base) / 6);
  if (!W.sweep2) { W.sweep2 = { [-1]: W.sweep[-1].clone(), [1]: W.sweep[1].clone() }; scene.add(W.sweep2[-1], W.sweep2[1]); }
  for (const side of [-1, 1]) {
    const on = st === 0 || side > 0 ? 4 : 0;
    W.sweep[side].position.set(base + 6 * k, 2.0, side * 2.0); W.sweep[side].intensity = on;
    W.sweep2[side].position.set(base + 6 * (k + 1), 2.0, side * 2.0); W.sweep2[side].intensity = on;
  }
  if (!keepRun) W.runLight.intensity = 0;
  W.platTileMat.color.set(st === 2 ? '#4a4a48' : '#ffffff');
  W.platLights.forEach(p => (p.intensity = 0));
  W.platLampMeshes.forEach(m => (m.material.emissiveIntensity = 0));
  if (st === 1) {
    W.platLights.forEach(p => { p.color.set('#ffb766'); p.intensity = 9; });
    W.platLampMeshes.forEach(m => { m.material.emissive.set('#ffbf73'); m.material.emissiveIntensity = 3; });
  } else if (st === 2) {
    const fl = hash(Math.floor(t * 12)) > 0.25 ? 1 : 0.15;
    W.platLights[1].color.set('#bcd2ff'); W.platLights[1].intensity = 9 * fl;
    W.platLampMeshes[2].material.emissive.set('#cfe0ff'); W.platLampMeshes[2].material.emissiveIntensity = 3 * fl;
  }
  return lvl;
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
// world direction -> sign along the figure plane's local x (as seen from the camera)
function screenSide(at, dirWorld) {
  const dx = camera.position.x - at[0], dz = camera.position.z - at[2];
  const th = Math.atan2(dx, dz);
  const lx = [Math.cos(th), -Math.sin(th)];
  return dirWorld[0] * lx[0] + dirWorld[1] * lx[1];
}
const sgn = v => (v >= 0 ? 1 : -1);
// side-on sitting: knees forward toward dir
const sitSide = (dir, o = {}) => ({
  hip: [0, 0.5], lean: (o.lean || 0) * dir, headTilt: (o.headTilt || 0) * dir, facing: dir,
  kneeL: [0.44 * dir, 0.52], kneeR: [0.4 * dir, 0.5], footL: [0.5 * dir, 0.02], footR: [0.44 * dir, 0.02],
  handL: o.hand || [0.3 * dir, 0.55], handR: o.hand || [0.34 * dir, 0.56], armBendL: -dir, armBendR: -dir,
  eyes: o.eyes || 'open', look: o.look,
});

// ---------- shots ----------
// each shot sets camera + figures; returns overlay options
const SHOTS = {
  opener(s) {
    const k = eio(s.u * 1.05);
    setCam(lv([-5.5, 1.38, -0.4], [1.8, 1.8, -0.75], k), lv([-5.5, 1.3, 0.86], [-5.3, 0.95, 0.5], k), lerp(44, 64, k), s.t, 0.01);
    you.set(sit({ eyes: 'closed', headTilt: 0.32, slump: 1, handL: [-0.1, 0.62], handR: [0.1, 0.62] }), YOU, camera, s.u < 0.35);
  },
  phone_time(s) {
    setCam([-5.5, 1.35, 0.7], [-5.4, 0.2, -0.2], 62, s.t, 0.02);
    return { phone: 'lock', capY: 1640 };
  },
  empty_car(s) {
    setCam(lv([-7.5, 1.6, -0.35], [-7.0, 1.52, -0.3], s.u), [4, 1.05, 0.15], 66, s.t, 0.012, -0.03);
    you.set(sit({ look: [noise(s.t, 0.8) * 1.2, 0] }), YOU, camera);
  },
  intercom(s) {
    setCam(lv([-4.55, 1.82, -0.7], [-4.6, 1.9, -0.95], eout(s.u)), [-4.6, 2.0, -1.4], 46, s.t, 0.006);
    return { led: '', blink: true };
  },
  intercom_text(s) {
    setCam(lv([-4.0, 1.9, -0.5], [-4.0, 1.95, -0.7], s.u), [-4.0, 2.0, -1.4], 46, s.t, 0.005);
    return { led: byId.L05.ticker, ledScroll: s.u, blink: true };
  },
  rule1(s) {
    setCam(lv([-4.4, 1.25, -0.75], [-4.6, 1.2, -0.55], s.u), [-5.5, 1.05, 0.86], 56, s.t, 0.01);
    const look = s.u < 0.45 ? [-1, 0.3] : [0, -1];
    you.set(sit({ look, headTilt: s.u < 0.45 ? 0 : 0.15, eyes: 'wide' }), YOU, camera);
    return { rule: byId.L06.rule };
  },
  window_pace(s) {
    setCam([-5.45, 1.3, 0.72], [-4.1, 1.25, -1.4], 52, s.t, 0.03);
    // backlight the tunnel wall behind the runner so he reads as a pure black silhouette
    W.runLight.position.set(-4.0, 1.3, -2.25);
    W.runLight.intensity = 4 + 3 * Math.max(0, Math.sin(distAt(s.t) / 6 * Math.PI * 2));
    runner.set(run(s.t * 13, sgn(screenSide([-4.0, 0, -2.05], [1, 0]))), [-4.0 + noise(s.t, 0.6) * 0.15, -0.38, -2.05], camera);
    return { fisheye: 0.12 };
  },
  stare_floor(s) {
    setCam(lv([-4.7, 0.26, -0.75], [-4.75, 0.26, -0.6], s.u), [-5.5, 0.55, 0.86], 64, s.t, 0.008);
    you.set(sit({ look: [0, -1], headTilt: 0, eyes: 'open' }), YOU, camera);
  },
  rule2(s) {
    setCam(lv([-5.0, 1.25, -1.05], [-5.0, 1.2, -0.8], s.u), [-5.0, 0.9, 0.86], 64, s.t, 0.008);
    you.set(sit({ look: [0, -0.6] }), YOU, camera);
    return { rule: byId.L09.rule };
  },
  doors_open(s) {
    setCam([DOOR_X, 1.45, 0.8], [DOOR_X, 1.15, -2.5], 62, s.t, 0.008);
    return { doors: eio(s.tl / 1.0) };
  },
  woman_enter(s) {
    setCam([-5.2, 1.3, 0.55], [DOOR_X, 1.15, -0.6], 46, s.t, 0.006);
    const k = clamp(s.u / 0.8), d = k * 1.9;
    const at = [DOOR_X, 0, -2.2 + d];
    const dir = sgn(screenSide(at, [0, 1]));
    woman.set(walk(d, dir), at, camera);
    return { doors: 1 };
  },
  woman_walk(s) {
    const d = s.u * 3.6, x = 1.0 - d, at = [x, 0, 0.05];
    setCam([x + 1.7, 1.25, 1.15], [x - 0.3, 1.0, -0.25], 64, s.t, 0.008);
    woman.set(walk(d, sgn(screenSide(at, [-1, 0]))), at, camera);
  },
  woman_stop(s) {
    const k = clamp(s.u / 0.62);
    setCam([-5.45, 1.25, 0.74], lv([-4.4, 1.25, -0.6], [-5.4, 1.62, 0.0], eio((s.u - 0.4) / 0.6)), 62, s.t, 0.01);
    if (s.u < 0.62) {
      const d = k * 1.9, at = [-2.6 - d, 0, 0.05];
      woman.set(walk(2.6 + d, sgn(screenSide(at, [-1, 0]))), at, camera);
    } else {
      const m = eio((s.u - 0.62) / 0.3);
      woman.set(stand({ look: [0, -0.7], lean: -0.05 }), lv([-4.5, 0, 0.05], [-5.42, 0, 0.12], m), camera, true);
    }
  },
  bag_seat(s) {
    setCam(lv([-3.95, 1.15, -0.45], [-4.05, 1.12, -0.35], s.u), [-5.05, 0.8, 0.86], 60, s.t, 0.008);
    const bag = placeBag(s.t);
    const side = screenSide(YOU, [1, 0]);
    const reach = [(bag.x - YOU[0]) * side, bag.y + 0.04];
    you.set(sit({ look: [-sgn(side) * 0.5, 0.4], handR: s.u < 0.75 ? reach : [0.16, 0.54] }), YOU, camera);
    woman.set(stand({ look: [0, -0.7] }), [-5.42, 0, 0.12], camera);
  },
  face_close(s) {
    setCam(lv([-5.42, 1.5, 0.95], [-5.42, 1.58, 0.75], s.u), [-5.42, 1.8, 0.12], 40, s.t, 0.004);
    woman.set(stand({ look: [0, -0.75], eyes: 'wide' }), [-5.42, 0, 0.12], camera, true);
  },
  rule3(s) {
    setCam(lv([-3.0, 1.35, 0.35], [-3.2, 1.33, 0.38], s.u), [-5.4, 1.15, 0.45], 56, s.t, 0.008);
    you.set(sitSide(sgn(screenSide(YOU, [0, -1])), { look: [0, 0.6], eyes: 'wide' }), YOU, camera);
    woman.set(stand({ facing: sgn(screenSide([-5.42, 0, 0.12], [0, 1])), look: [0, -0.4] }), [-5.42, 0, 0.12], camera);
    return { rule: byId.L16.rule };
  },
  lights_out(s) {
    setCam(lv([-2.7, 1.4, 0.15], [-2.5, 1.42, 0.1], s.u), [-5.4, 1.1, 0.45], 60, s.t, 0.01);
    you.set(sitSide(sgn(screenSide(YOU, [0, -1])), { look: [0, 0.6], eyes: 'wide' }), YOU, camera);
    woman.set(stand({ facing: sgn(screenSide([-5.42, 0, 0.12], [0, 1])), look: [0, -0.4] }), [-5.42, 0, 0.12], camera);
  },
  dark_creak(s) {
    setCam([-5.5, 1.42, -0.8], [-5.5, 1.36, 0.86], 38, s.t, 0.008 + (s.u > 0.4 ? 0.01 : 0));
    const side = sgn(screenSide(YOU, [1, 0]));
    you.set(sit({ eyes: 'wide', look: [s.u > 0.35 ? side : 0, 0] }), YOU, camera, true);
  },
  bag_fall(s) {
    setCam([-4.1, 0.5, -0.55], [-4.8, 0.38, 0.7], 62, s.t, 0.006);
    W.runLight.position.set(-4.2, 1.2, -0.6); W.runLight.intensity = 1.2;
    placeBag(s.t);
    you.set(sit({ eyes: 'wide', look: [0, -0.5] }), YOU, camera);
  },
  lights_back(s) {
    setCam([-5.5, 1.4, -0.8], [-5.5, 1.34, 0.86], 38, s.t, 0.004);
    you.set(sit({ eyes: 'wide', look: [0, 0] }), YOU, camera, true);
  },
  twist(s) {
    const k = eout(s.u / 0.5);
    setCam(lv([-5.5, 1.4, -0.8], [-5.15, 1.25, -1.15], k), lv([-5.5, 1.34, 0.86], [-5.15, 1.0, 0.86], k), lerp(38, 60, k), s.t, 0.006);
    const side = sgn(screenSide(YOU, [1, 0]));
    you.set(sit({ eyes: 'wide', look: [side * (s.u > 0.5 ? 1 : 0.4), 0] }), YOU, camera);
    woman.set(sit({ facing: -side, look: [-side, 0], headTilt: -side * 0.15 }), NEXT, camera);
  },
  phone_map(s) {
    setCam([-5.5, 1.35, 0.7], [-5.4, 0.2, -0.2], 62, s.t, 0.02);
    return { phone: 'map', capY: 1640 };
  },
  doors_final(s) {
    setCam(lv([DOOR_X, 1.42, 0.9], [DOOR_X, 1.4, 0.7], s.u), [DOOR_X, 1.2, -3], 56, s.t, 0.008);
    double.set(stand({ look: [0, 0] }), [DOOR_X - 0.25, 0, -4.3], camera);
    return { doors: eio(s.tl / 1.2) };
  },
  thumb(s) { // ?thumb=1: thumbnail, you on the bench, the black runner in the window behind you
    setCam([-5.0, 0.95, -1.2], [-5.1, 1.2, 0.86], 74, 0, 0);
    W.bag.position.set(...BAG_SEAT);
    const side = sgn(screenSide(YOU, [1, 0]));
    you.set(sit({ eyes: 'wide', look: [side, 0.1], headTilt: -side * 0.1 }), YOU, camera, true);
    runner.set(stand({ look: [0, 0] }), [-4.3, -0.25, 2.05], camera);
    W.runLight.position.set(-4.3, 1.3, 2.25); W.runLight.intensity = 7;
    return { tint: 1 };
  },
  choice(s) {
    setCam(lv([DOOR_X, 1.4, 0.7], [DOOR_X, 1.35, 0.1], eout(s.u)), [DOOR_X, 1.2, -3], 56, s.t, 0.006);
    double.set(stand({ look: [0, 0] }), [DOOR_X - 0.25, 0, -4.3], camera);
    return { doors: 1, choice: true, tint: 0.7 };
  },
};

// shot list: one per line, plus the end card split on "Follow"
const SHOTLIST = LINES.map(l => ({ name: l.shot, start: cutOf(l), line: l }));
const endIdx = SHOTLIST.findIndex(s => s.name === 'endcard');
SHOTLIST[endIdx].name = 'choice';
SHOTLIST.splice(endIdx + 1, 0, { name: 'endcard', start: wordT('L25', 'follow') - 0.1, line: byId.L25 });
SHOTLIST.forEach((s, i) => (s.end = i + 1 < SHOTLIST.length ? SHOTLIST[i + 1].start : T_END));
// the choice shot carries on through "comment below": treat both as one move
const choiceStart = SHOTLIST.find(s => s.name === 'choice').start;

function lineAt(t) { let l = LINES[0]; for (const x of LINES) if (t >= x.start - 0.1) l = x; return l; }

function seek(t) {
  t = clamp(t, 0, T_END - 1e-3);
  const shot = SHOTLIST.findLast(s => t >= s.start);
  const line = lineAt(t);
  for (const f of [you, woman, runner, double]) f.hide();
  // defaults: bag is wherever time says it is; doors closed
  placeBag(t);
  let opt = {};
  if (q.get('thumb')) {
    renderer.toneMappingExposure = 1.1;
    applyLights(0, camera); const o = SHOTS.thumb({ t: 0, tl: 0, u: 0 }); applyLights(0, camera, true);
    drawLed(W, 'LINE 4', 104);
    lens.uniforms.frame.value = 1; lens.uniforms.fisheye.value = 0; lens.uniforms.tint.value.set(1, 1, 1);
    composer.render();
    ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
    O.thumbTitle(ctx, q.get('day') || '1', q.get('title') || TL.title);
    return;
  }
  if (shot.name !== 'endcard') {
    const s = shot.name === 'choice'
      ? { t, tl: t - choiceStart, u: (t - choiceStart) / (T_END - choiceStart - 2), line }
      : { t, tl: t - shot.start, u: (t - shot.start) / (shot.end - shot.start), line };
    applyLights(t, camera);
    opt = SHOTS[shot.name](s) || {};
    applyLights(t, camera, true);
    const door = opt.doors || 0;
    W.doorL.position.x = DOOR_X - 0.325 - door * 0.62; W.doorR.position.x = DOOR_X + 0.325 + door * 0.62;
    const st = stationAt(t);
    if (st) drawSign(W, st === 1 ? 'ASHGROVE' : '', st === 2);
    const blink = opt.blink && Math.floor(t * 4) % 2 === 0;
    W.speakerLed.material.emissiveIntensity = blink ? 6 : 0.4;
    if (opt.led !== undefined) drawLed(W, opt.led, (opt.ledScroll || 0) * (opt.led.length * 8 + 128));
    else drawLed(W, 'LINE 4', 104);
    lens.uniforms.frame.value = Math.round(t * FPS);
    lens.uniforms.fisheye.value = opt.fisheye || 0;
    const tint = opt.tint || 1;
    lens.uniforms.tint.value.set(tint, tint, tint);
    composer.render();
    ctx.drawImage(renderer.domElement, 0, 0, OUT_W, OUT_H);
  }

  // ---- overlay ----
  const ph = opt.phone;
  if (ph) {
    const tl = t - shot.start;
    const buzz = ph === 'map' && tl < 0.6 ? Math.sin(tl * 90) * 10 * (1 - tl / 0.6) : 0;
    const sh = [noise(t, 0.8, 5) * 8 + buzz, noise(t, 0.7, 6) * 8, noise(t, 0.5, 7) * 0.01];
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, OUT_W, OUT_H);
    if (ph === 'lock') O.phoneLock(ctx, (t - shot.start) / (shot.end - shot.start), sh);
    else O.phoneMap(ctx, (t - shot.start) / (shot.end - shot.start), t, sh);
  }
  if (shot.name === 'endcard') { O.endCard(ctx, (t - shot.start) / (shot.end - shot.start), TL.title); return; }
  O.hud(ctx, TL.episode, line.clock, 'LINE 4 · NORTHBOUND');
  if (opt.rule) {
    const l = line.rule ? line : null;
    if (l) O.ruleSticker(ctx, l.rule[0], l.rule[1], (t - l.start + 0.1) / 1.2);
  }
  if (opt.choice) O.choice(ctx, (t - choiceStart) / 3, t);
  else O.caption(ctx, line, t, opt.capY || 1330);
}

window.seek = seek;
window.grab = (t, quality = 0.92) => { seek(t); return out.toDataURL('image/jpeg', quality); };
window.FILM = { duration: T_END, fps: FPS, shots: SHOTLIST.map(s => ({ name: s.name, start: +s.start.toFixed(3), end: +s.end.toFixed(3) })) };
seek(+(q.get('t') || 0));
window.filmReady = true;
