// Layout kit: the building blocks for code-drawn shot layouts (slides/layout/README.md).
// Everything is drawn in the docu look: toon shading in 4 tones, black ink outlines of constant pixel width,
// haze toward the horizon, then a paper grain + vignette pass. Units are metres; a stickman is ~1.75 m tall.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const W = 1920, H = 1080;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const INK = 0x16161a;

// ---------- seeded random (same picture every render) ----------
let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const reseed = s => { seed = s; };

// ---------- materials ----------
const ramp = (() => {
  const d = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 4, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...o });

const outlineMats = [];
export function inkMat(px = 3) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { px: { value: px }, res: { value: new THREE.Vector2(W, H) }, color: { value: new THREE.Color(INK) },
      fogColor: { value: new THREE.Color(0xffffff) }, fogNear: { value: 1e5 }, fogFar: { value: 2e5 } },
    vertexShader: `
      #include <common>
      uniform float px; uniform vec2 res; varying float vD;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 nrm = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; nrm = mat3(instanceMatrix) * nrm;
        #endif
        vec4 mv = modelViewMatrix * p; vD = -mv.z;
        vec4 c = projectionMatrix * mv;
        vec3 n = normalize(normalMatrix * nrm);
        vec2 cn = (projectionMatrix * vec4(n, 0.0)).xy;
        float k = px * clamp(14.0 / vD, 0.35, 1.0);
        c.xy += normalize(cn + 1e-6) * k * 2.0 / res * c.w;
        gl_Position = c;
      }`,
    fragmentShader: `
      uniform vec3 color; uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying float vD;
      void main() { gl_FragColor = vec4(mix(color, fogColor, smoothstep(fogNear, fogFar, vD)), 1.0); }`,
  });
  outlineMats.push(m); return m;
}
export function syncInkFog(scene) {
  if (!scene.fog) return;
  for (const m of outlineMats) {
    m.uniforms.fogColor.value.copy(scene.fog.color);
    m.uniforms.fogNear.value = scene.fog.near; m.uniforms.fogFar.value = scene.fog.far;
  }
}

// add a mesh (+ its ink hull) to a parent
export function add(parent, geo, mat, o = {}) {
  const m = new THREE.Mesh(geo, mat && mat.isMaterial ? mat : toon(mat ?? 0xffffff, o.mat));
  if (o.pos) m.position.set(...o.pos);
  if (o.rot) m.rotation.set(...o.rot);
  if (o.scale) Array.isArray(o.scale) ? m.scale.set(...o.scale) : m.scale.setScalar(o.scale);
  if (o.ink !== 0) m.add(new THREE.Mesh(geo, inkMat(o.ink ?? 3)));
  m.castShadow = o.shadow !== false; m.receiveShadow = true;
  parent.add(m); return m;
}
export const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export const cyl = (rt, rb, h, n = 32) => new THREE.CylinderGeometry(rt, rb, h, n);
export const ball = (r, n = 28) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));

// a capsule from a to b
export function seg(parent, a, b, r, mat, ink = 3) {
  const d = new THREE.Vector3().subVectors(b, a); const L = d.length();
  const m = add(parent, new THREE.CapsuleGeometry(r, Math.max(L, 0.001), 6, 14), mat, { ink });
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}

// ---------- canvas textures ----------
export function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const flannel = (base = '#1d1f24', line = '#3a3d44') => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = line;
  g.globalAlpha = 0.8; g.fillRect(0, 26, w, 12); g.fillRect(26, 0, 12, h);
  g.globalAlpha = 0.5; g.fillRect(0, 4, w, 3); g.fillRect(4, 0, 3, h);
}, [3, 3]);
export const stripes = (a = '#e8b821', b = '#16161a', n = 6) => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
  for (let i = -n; i < n * 2; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n + w / n / 2, 0);
    g.lineTo(i * w / n + w / n / 2 + w / 2, h); g.lineTo(i * w / n + w / 2, h); g.fill(); }
}, [1, 3]);
export const wheatTex = (rep) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#b98d45'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * w, y = rnd() * h, l = 4 + rnd() * 9, s = rnd();
    g.strokeStyle = s < 0.45 ? '#d7ad5e' : s < 0.8 ? '#9b7136' : '#e7c77c';
    g.globalAlpha = 0.55; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.35, y - l); g.stroke();
  }
}, rep);
export const gravelTex = (rep) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8f877a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { const s = rnd(); g.fillStyle = s < 0.5 ? '#77705f' : s < 0.85 ? '#a59d8f' : '#5f594e';
    g.globalAlpha = 0.7; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.5, 1 + rnd() * 2); }
}, rep);
export const grateTex = (rep) => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#2a2d31'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a5f66';
  for (let i = 0; i < 4; i++) { g.fillRect(0, i * 16, w, 4); g.fillRect(i * 16, 0, 3, h); }
}, rep);

// ---------- sky ----------
export function sky(scene, o) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(o.top) }, hor: { value: new THREE.Color(o.horizon) },
      low: { value: new THREE.Color(o.low ?? o.horizon) }, sun: { value: new THREE.Vector3(...o.sun).normalize() },
      sunC: { value: new THREE.Color(o.sunColor ?? 0xfff2d0) }, glow: { value: o.glow ?? 0.6 }, disc: { value: o.disc ?? 1 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top, hor, low, sunC, sun; uniform float glow, disc; varying vec3 vP;
      void main(){
        vec3 d = normalize(vP); float h = d.y;
        vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(hor, low, clamp(-h*6.0,0.0,1.0));
        float s = max(dot(d, sun), 0.0);
        c += sunC * (pow(s, 6.0) * 0.35 + pow(s, 40.0) * 0.5) * glow;
        c = mix(c, sunC, smoothstep(0.9993, 0.9996, s) * disc);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), m); s.renderOrder = -1; scene.add(s); return s;
}

// ---------- the cast ----------
const SKIN = 0xf3efe6, JEANS = 0x3c5a80, BOOTS = 0x5a3a22;
export const OUTFITS = {
  cowboy: { shirt: () => toon(0xffffff, { map: flannel() }), pants: JEANS, head: SKIN, hat: 'cowboy' },
  tech: { shirt: () => toon(0xffffff, { map: flannel() }), pants: JEANS, head: SKIN, hat: 'hardhat', harness: true },
  dale: { shirt: () => toon(0x6c7076), pants: 0x44526a, head: SKIN, hat: 'cap' },
  infected: { shirt: () => toon(0x5a6150), pants: 0x4b4840, head: 0xb4bea2, eyes: 0xe9ecdf, ring: true },
  dwayne: { shirt: () => toon(0x7b7f84), pants: 0x34373c, head: SKIN, hat: 'dwayne', vest: true },
};
// stock poses: joint points in the figure's own space, facing +z, its left is +x
export const POSES = {
  stand: {},
  walk: { lel: [0.15, 1.05, -0.1], lha: [0.15, 0.82, -0.2], rel: [-0.15, 1.05, 0.12], rha: [-0.15, 0.84, 0.24],
    lkn: [0.08, 0.47, 0.16], lft: [0.09, 0.05, 0.12], rkn: [-0.08, 0.45, -0.1], rft: [-0.09, 0.08, -0.3] },
  sit: { hip: [0, 0.52, 0], neck: [0, 1.0, -0.04], head: [0, 1.2, -0.02], lsh: [0.11, 0.95, -0.03], rsh: [-0.11, 0.95, -0.03],
    lkn: [0.1, 0.56, 0.45], rkn: [-0.1, 0.56, 0.45], lft: [0.1, 0.06, 0.52], rft: [-0.1, 0.06, 0.52],
    lel: [0.17, 0.72, 0.06], lha: [0.14, 0.62, 0.3], rel: [-0.17, 0.72, 0.06], rha: [-0.14, 0.62, 0.3] },
  lean: { hip: [0, 0.86, -0.06], neck: [0, 1.32, -0.14], head: [0, 1.5, -0.12], lsh: [0.11, 1.27, -0.13], rsh: [-0.11, 1.27, -0.13],
    lkn: [0.09, 0.45, 0.1], lft: [0.07, 0.04, 0.25], rkn: [-0.06, 0.45, 0.12], rft: [0.03, 0.04, 0.32],
    lel: [0.2, 1.0, -0.2], lha: [0.22, 0.86, -0.14], rel: [-0.17, 1.05, 0.08], rha: [-0.08, 1.2, 0.2] },
};

export function stickman(o = {}) {
  const fit = OUTFITS[o.outfit ?? 'cowboy'];
  const P = { head: [0, 1.53, 0], neck: [0, 1.34, 0], hip: [0, 0.87, 0], lsh: [0.11, 1.29, 0], rsh: [-0.11, 1.29, 0],
    lel: [0.17, 1.04, 0.02], rel: [-0.17, 1.04, 0.02], lha: [0.19, 0.8, 0.05], rha: [-0.19, 0.8, 0.05],
    lkn: [0.08, 0.46, 0.02], rkn: [-0.08, 0.46, 0.02], lft: [0.09, 0.05, 0.04], rft: [-0.09, 0.05, 0.04],
    ...POSES[o.pose ?? 'stand'], ...(o.joints ?? {}) };
  const p = k => V(...P[k]);
  const g = new THREE.Group(); const shirt = fit.shirt();
  const pants = toon(o.pants ?? fit.pants), skin = toon(o.skin ?? fit.head);
  seg(g, p('hip'), p('neck'), 0.105, shirt);
  for (const s of ['l', 'r']) {
    seg(g, p(s + 'sh'), p(s + 'el'), 0.042, shirt); seg(g, p(s + 'el'), p(s + 'ha'), 0.038, shirt);
    add(g, ball(0.048), skin, { pos: P[s + 'ha'] });
    const h = p('hip').add(V(s === 'l' ? 0.06 : -0.06, -0.02, 0));
    seg(g, h, p(s + 'kn'), 0.056, pants); seg(g, p(s + 'kn'), p(s + 'ft').add(V(0, 0.06, 0)), 0.052, pants);
    add(g, box(0.1, 0.09, 0.2, 0.035), BOOTS, { pos: [P[s + 'ft'][0], P[s + 'ft'][1], P[s + 'ft'][2] + 0.04] });
  }
  if (fit.vest) {
    const n = p('neck'), hp = p('hip'), or = toon(0xf07a1a), refl = toon(0xdfe3e6);
    seg(g, hp.clone().lerp(n, 0.12), n.clone().lerp(hp, 0.1), 0.118, or, 3);
    for (const k of [0.35, 0.6]) { const c = hp.clone().lerp(n, k);
      add(g, new THREE.TorusGeometry(0.119, 0.012, 6, 28), refl, { pos: [c.x, c.y, c.z], rot: [Math.PI / 2, 0, 0], ink: 0 }); }
  }
  if (fit.harness) {
    const or = toon(0xe8731e), steel = toon(0xb9bfc6);
    const n = p('neck'), hp = p('hip');
    seg(g, V(n.x + 0.07, n.y - 0.03, n.z + 0.1), V(hp.x - 0.05, hp.y + 0.05, hp.z + 0.1), 0.02, or, 2);
    seg(g, V(n.x - 0.07, n.y - 0.03, n.z + 0.1), V(hp.x + 0.05, hp.y + 0.05, hp.z + 0.1), 0.02, or, 2);
    const belt = add(g, new THREE.TorusGeometry(0.115, 0.022, 8, 28), or, { pos: [hp.x, hp.y + 0.02, hp.z], rot: [Math.PI / 2, 0, 0], ink: 2 });
    add(g, new THREE.TorusGeometry(0.03, 0.009, 6, 14), steel, { pos: [hp.x + 0.08, hp.y - 0.04, hp.z + 0.09], ink: 1 });
    add(g, new THREE.TorusGeometry(0.03, 0.009, 6, 14), steel, { pos: [hp.x - 0.09, hp.y - 0.03, hp.z + 0.08], ink: 1 });
    void belt;
  }
  // head group: turn with o.look = [yaw, pitch] (radians, yaw + = to its left)
  const hg = new THREE.Group(); hg.position.copy(p('head')); g.add(hg);
  const [yaw, pitch] = o.look ?? [0, 0]; hg.rotation.set(-pitch, yaw, 0, 'YXZ');
  add(hg, ball(0.17, 36), skin, { ink: 4 });
  const eye = toon(fit.eyes ?? INK), big = o.face === 'surprised' ? 1.45 : 1;
  for (const x of [0.06, -0.06]) {
    const e = add(hg, ball(0.026 * big, 14), eye, { pos: [x, 0.025, 0.156], scale: [1, 1.25, 0.5], ink: fit.ring ? 2 : 0 });
    e.quaternion.setFromUnitVectors(V(0, 0, 1), e.position.clone().normalize());
  }
  if (o.face === 'surprised') add(hg, ball(0.03, 14), toon(0x2a1414), { pos: [0, -0.075, 0.15], scale: [0.9, 1.3, 0.5], ink: 0 });
  const brown = toon(0x7b4a27), white = toon(0xf2f0ea);
  if (fit.hat === 'cowboy') {
    add(hg, cyl(0.3, 0.3, 0.025, 40), brown, { pos: [0, 0.12, 0], rot: [-0.08, 0, 0] });
    add(hg, cyl(0.13, 0.165, 0.17, 32), brown, { pos: [0, 0.21, -0.01], rot: [-0.08, 0, 0] });
    add(hg, cyl(0.168, 0.168, 0.035, 32), toon(0x3b2414), { pos: [0, 0.145, -0.005], rot: [-0.08, 0, 0], ink: 0 });
  } else if (fit.hat === 'hardhat') {
    add(hg, new THREE.SphereGeometry(0.185, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white, { pos: [0, 0.05, 0] });
    add(hg, cyl(0.225, 0.225, 0.022, 36), white, { pos: [0, 0.055, 0.02] });
    add(hg, box(0.04, 0.05, 0.3, 0.015), white, { pos: [0, 0.225, 0], ink: 2 });
    seg(hg, V(0.15, 0.03, 0.02), V(0.05, -0.16, 0.1), 0.007, toon(INK), 0);
    seg(hg, V(-0.15, 0.03, 0.02), V(-0.05, -0.16, 0.1), 0.007, toon(INK), 0);
  } else if (fit.hat === 'dwayne') {
    const grey = toon(0xa7a8a6);
    const hair = add(hg, new THREE.TorusGeometry(0.168, 0.055, 10, 30, Math.PI * 1.25), grey, { ink: 2 });
    hair.rotation.set(Math.PI / 2, 0, Math.PI * 0.875); hair.position.set(0, 0.0, 0);
    add(hg, ball(1, 18), grey, { pos: [0, -0.06, 0.152], scale: [0.085, 0.042, 0.03], ink: 2 });          // thick drooping mustache
    for (const x of [0.06, -0.06]) add(hg, ball(1, 12), grey, { pos: [x, -0.085, 0.14], scale: [0.03, 0.04, 0.025], ink: 2 });
  } else if (fit.hat === 'cap') {
    const red = toon(0xb1282b);
    add(hg, new THREE.SphereGeometry(0.178, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.2), red, { pos: [0, 0.03, 0] });
    add(hg, box(0.24, 0.02, 0.17, 0.01), red, { pos: [0, 0.07, 0.2], rot: [0.12, 0, 0] });
    add(hg, ball(0.025), red, { pos: [0, 0.205, 0], ink: 1 });
  }
  g.userData = { hand: { l: p('lha'), r: p('rha') }, head: hg };
  return g;
}

// ---------- props ----------
export function coffeeCup(parent, pos) {
  const c = new THREE.Group(); c.position.set(...pos); parent.add(c);
  add(c, cyl(0.045, 0.034, 0.13), 0xf4efe6);
  add(c, cyl(0.036, 0.046, 0.025), 0x6b4a33, { pos: [0, 0.075, 0] });
  add(c, cyl(0.0455, 0.0395, 0.04, 24), 0x8a5a36, { pos: [0, -0.005, 0], ink: 0 });
  return c;
}
export function toolBag(parent, pos, rotY = 0) {
  const b = add(parent, box(0.42, 0.24, 0.22, 0.06), 0x55503f, { pos, rot: [0, rotY, 0] });
  add(b, new THREE.TorusGeometry(0.12, 0.014, 8, 20, Math.PI), 0x2b2a26, { pos: [0, 0.12, 0], ink: 1 });
  add(b, box(0.43, 0.03, 0.225, 0.01), 0xd08a2a, { pos: [0, 0.03, 0], ink: 0 });
  return b;
}

export function pickup(parent, pos, rotY = 0, s = 1) {
  const t = new THREE.Group(); t.position.set(...pos); t.rotation.y = rotY; t.scale.setScalar(s); parent.add(t);
  const white = toon(0xeceae4), glass = toon(0x3e4b5a), tyre = toon(0x1d1d20), grey = toon(0x8d9399);
  add(t, box(2.0, 0.75, 5.6, 0.12), white, { pos: [0, 0.85, 0] });            // body, front at +z
  add(t, box(1.9, 0.75, 2.6, 0.18), white, { pos: [0, 1.55, 0.35] });         // crew cab
  add(t, box(1.92, 0.52, 2.35, 0.06), glass, { pos: [0, 1.62, 0.35], ink: 2 });
  add(t, box(1.7, 0.5, 0.05, 0.02), glass, { pos: [0, 1.6, 1.68], rot: [-0.35, 0, 0], ink: 2 });
  add(t, box(1.94, 0.08, 1.9, 0.02), grey, { pos: [0, 1.25, -1.8], ink: 2 });  // bed rail
  add(t, box(1.96, 0.25, 0.18, 0.05), grey, { pos: [0, 0.6, 2.8] });
  add(t, box(0.22, 0.12, 0.05, 0.02), toon(0xfff5d8, { emissive: 0x665c40 }), { pos: [0.7, 0.95, 2.81], ink: 1 });
  add(t, box(0.22, 0.12, 0.05, 0.02), toon(0xfff5d8, { emissive: 0x665c40 }), { pos: [-0.7, 0.95, 2.81], ink: 1 });
  for (const [x, z] of [[0.95, 1.8], [-0.95, 1.8], [0.95, -1.8], [-0.95, -1.8]])
    add(t, cyl(0.4, 0.4, 0.3, 28), tyre, { pos: [x, 0.4, z], rot: [0, 0, Math.PI / 2] });
  return t;
}

export function turbine(parent, pos, o = {}) {
  const h = o.h ?? 90, t = new THREE.Group(); t.position.set(...pos); t.rotation.y = o.yaw ?? 0; parent.add(t);
  const white = toon(0xeceae4), ink = o.ink ?? 3;
  add(t, cyl(1.5, 2.3, h, 40), white, { pos: [0, h / 2, 0], ink });
  add(t, box(3.4, 3.6, 11, 1.2), white, { pos: [0, h + 1.4, -1.5], ink });
  add(t, cyl(1.6, 1.6, 0.25, 40), toon(0xd8d6d0), { pos: [0, h * 0.34, 0], ink: 1 });   // section flanges
  add(t, cyl(1.85, 1.85, 0.25, 40), toon(0xd8d6d0), { pos: [0, h * 0.67, 0], ink: 1 });
  if (o.noRotor) return t;
  const hub = new THREE.Group(); hub.position.set(0, h + 1.4, 4.6); hub.rotation.z = o.spin ?? 0.3; t.add(hub);
  add(hub, new THREE.SphereGeometry(1.9, 24, 16, 0, Math.PI * 2, 0, Math.PI / 1.6), white, { rot: [Math.PI / 2, 0, 0], ink });
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group(); b.rotation.z = i * Math.PI * 2 / 3; hub.add(b);
    const geo = new THREE.CylinderGeometry(0.25, 1.15, 48, 12); geo.scale(1, 1, 0.35); geo.translate(0, 25, 0);
    add(b, geo, white, { ink, rot: [0, 0.35, 0] });
  }
  if (o.redLight) {
    add(t, ball(0.35), toon(0xff2a1a, { emissive: 0xff2010, emissiveIntensity: 1.5 }), { pos: [0, h + 3.4, -5], ink: 2 });
    const l = new THREE.PointLight(0xff3020, 30, 12, 2); l.position.set(0, h + 3.8, -5); t.add(l);
  }
  return t;
}

// rows of simple far turbines (no ink at distance: they turn into haze)
export function turbineRows(parent, list) {
  for (const [x, z, yaw, s] of list) turbine(parent, [x, 0, z], { yaw, spin: rnd() * 2, ink: 2, h: 90 * (s ?? 1) });
}

export function ground(parent, o = {}) {
  const g = add(parent, new THREE.PlaneGeometry(o.size ?? 8000, o.size ?? 8000), toon(0xffffff, { map: wheatTex([o.rep ?? 600, o.rep ?? 600]) }),
    { rot: [-Math.PI / 2, 0, 0], ink: 0 });
  g.castShadow = false; return g;
}
// field patches (stubble, darker wheat, ploughed) so a view from high up reads as farmland, not a flat colour
export function fields(parent, o = {}) {
  const cols = ['#d8b870', '#8a6a3a', '#e0c78a', '#6f6a45', '#a07a40', '#5e4a32'];
  const n = o.n ?? 40, span = o.span ?? 1200;
  for (let i = 0; i < n; i++) {
    const w = 60 + rnd() * 160, d = 60 + rnd() * 220, col = cols[Math.floor(rnd() * cols.length)];
    const tex = canvasTex(128, 128, (g, cw, ch) => { g.fillStyle = col; g.fillRect(0, 0, cw, ch); g.globalAlpha = 0.35; g.strokeStyle = '#6e5630';
      for (let k = 0; k < ch; k += 6) { g.beginPath(); g.moveTo(0, k); g.lineTo(cw, k + 2); g.stroke(); } }, [w / 25, d / 25]);
    const m = add(parent, new THREE.PlaneGeometry(w, d), toon(0xffffff, { map: tex }), { rot: [-Math.PI / 2, 0, 0], ink: 0 });
    m.material.polygonOffset = true; m.material.polygonOffsetFactor = -2; m.material.polygonOffsetUnits = -2;
    let x, z; do { x = (rnd() - 0.5) * span; z = (rnd() - 0.5) * span; } while (Math.hypot(x, z) < (o.clear ?? 30));
    m.position.set(x + (o.cx ?? 0), 0.04, z + (o.cz ?? 0)); m.castShadow = false;
  }
}
export function road(parent, from, to, w = 5) {
  const a = V(...from), b = V(...to), d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const m = add(parent, new THREE.PlaneGeometry(w, L), toon(0xffffff, { map: gravelTex([1, L / 6]) }), { ink: 0 });
  m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; m.material.polygonOffsetUnits = -4;
  m.rotation.set(-Math.PI / 2, 0, Math.atan2(d.x, d.z) + Math.PI); m.position.copy(a).addScaledVector(d, 0.5); m.position.y = 0.08;
  m.castShadow = false; return m;
}

// ---------- render + grade ----------
export async function render(scene, camera, o = {}) {
  syncInkFog(scene);
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(W, H); r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = !!o.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.render(scene, camera);
  const out = document.createElement('canvas'); out.width = W; out.height = H; out.id = 'shot';
  const g = out.getContext('2d'); g.drawImage(r.domElement, 0, 0);
  // warm/cool grade, soft
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = o.gradeAlpha ?? 0.35;
  g.fillStyle = o.grade ?? '#d8a070'; g.fillRect(0, 0, W, H);
  // vignette
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1;
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05);
  v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(1, `rgba(${o.vig ?? '70,60,70'},1)`);
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  // paper grain
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.09;
  const n = document.createElement('canvas'); n.width = n.height = 256; const ng = n.getContext('2d');
  const id = ng.createImageData(256, 256);
  for (let i = 0; i < id.data.length; i += 4) { const k = 100 + rnd() * 155; id.data[i] = id.data[i + 1] = id.data[i + 2] = k; id.data[i + 3] = 255; }
  ng.putImageData(id, 0, 0); g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  document.body.innerHTML = ''; document.body.appendChild(out);
}
