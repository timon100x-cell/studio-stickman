// The shot layouts. One function per shot name (same names as story/<ep>/shots.json); each returns
// { scene, camera, opts } and the kit renders it. Start with the wind-turbine test shots.
import * as THREE from 'three';
import { V, add, box, cyl, ball, seg, toon, sky, ground, road, turbine, turbineRows, pickup, stickman, coffeeCup,
  toolBag, stripes, grateTex, gravelTex, fields, rnd, reseed, INK } from './kit.js';

const cam = (fov, pos, at, near = 0.05) => { const c = new THREE.PerspectiveCamera(fov, 16 / 9, near, 6000); c.position.set(...pos); c.lookAt(...at); return c; };
const sunLight = (scene, color, i, dir, shadow) => {
  const s = new THREE.DirectionalLight(color, i); s.position.set(...dir); scene.add(s);
  if (shadow) {
    s.castShadow = true; s.shadow.mapSize.set(4096, 4096); s.shadow.bias = -0.0005; s.shadow.normalBias = 0.05;
    Object.assign(s.shadow.camera, shadow); s.shadow.camera.updateProjectionMatrix(); scene.add(s.target);
  }
  return s;
};
const farRows = (scene, cx, cz) => {
  const list = [];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) {
    const x = cx + (i - 4) * 420 + row * 130 + (rnd() - 0.5) * 60, z = cz - 500 - row * 650 + (rnd() - 0.5) * 80;
    list.push([x, z, (rnd() - 0.5) * 0.3, 1]);
  }
  turbineRows(scene, list);
};

export const SHOTS = {
  // 04 dawn_truck: inside the cab at sunrise; Dale drives on the LEFT, Steff passenger on the RIGHT with coffee.
  dawn_truck() {
    reseed(4);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xe9a98a, 250, 2600);
    sky(scene, { top: 0x5f6f98, horizon: 0xf3a77c, low: 0xd99a72, sun: [0.35, 0.05, -1], sunColor: 0xffe0a8, glow: 1 });
    scene.add(new THREE.HemisphereLight(0xb7b9d8, 0x6a4a3a, 1.1));
    sunLight(scene, 0xffc490, 2.2, [0.35, 0.25, -1]);
    ground(scene);
    road(scene, [0, 0, 5], [0, 0, -3000], 6);
    road(scene, [-1500, 0, -900], [1600, 0, -900], 4);
    farRows(scene, 0, -400);
    // cab, front = -z, driver on the left (-x)
    const cab = new THREE.Group(); cab.position.set(0, 0, 0); scene.add(cab);
    const dash = toon(0x3a3b3f), trim = toon(0x55575c), seat = toon(0x4a4a4e), roof = toon(0x8c8a86);
    add(cab, box(1.9, 0.38, 0.6, 0.12), dash, { pos: [0, 1.0, -1.05] });
    add(cab, box(1.9, 0.5, 0.2, 0.06), trim, { pos: [0, 0.7, -1.3] });
    add(cab, box(0.5, 0.12, 0.2, 0.04), toon(0x26272a), { pos: [-0.45, 1.22, -0.98] }); // gauge hood
    add(cab, box(0.35, 0.08, 0.25, 0.02), toon(0xf1ede2), { pos: [0.55, 1.2, -1.05], rot: [0, 0.3, 0], ink: 2 }); // papers on dash
    add(cab, box(0.16, 0.05, 0.1, 0.02), toon(0x2b2b2b), { pos: [0.25, 1.21, -1.1], ink: 1 }); // sunglasses-ish
    const wheel = add(cab, new THREE.TorusGeometry(0.2, 0.025, 10, 36), toon(0x222326), { pos: [-0.45, 1.08, -0.68], rot: [-0.55, 0, 0] });
    seg(cab, V(-0.45, 1.0, -0.8), V(-0.45, 1.06, -0.7), 0.03, toon(0x222326), 2); void wheel;
    // pillars, roof, mirror, doors (the windshield is open so the view stays clean)
    seg(cab, V(-0.92, 1.18, -1.1), V(-0.84, 1.75, -0.55), 0.06, trim);
    seg(cab, V(0.92, 1.18, -1.1), V(0.84, 1.75, -0.55), 0.06, trim);
    add(cab, box(1.9, 0.06, 1.9, 0.03), roof, { pos: [0, 1.79, 0.35] });
    add(cab, box(0.22, 0.07, 0.04, 0.02), toon(0x2a2a2d), { pos: [0, 1.62, -0.6] });
    seg(cab, V(0, 1.76, -0.58), V(0, 1.66, -0.6), 0.012, toon(0x2a2a2d), 1);
    for (const x of [-0.98, 0.98]) {
      add(cab, box(0.08, 0.6, 1.6, 0.03), trim, { pos: [x, 0.8, 0.2] });
      seg(cab, V(x, 1.12, -0.6), V(x, 1.75, 0.0), 0.04, trim);
    }
    add(cab, box(0.3, 0.25, 0.5, 0.05), toon(0x2f3033), { pos: [0, 0.75, -0.25] }); // console
    for (const x of [-0.45, 0.45]) {
      add(cab, box(0.55, 0.14, 0.55, 0.06), seat, { pos: [x, 0.48, 0.05] });
      add(cab, box(0.52, 0.42, 0.13, 0.06), seat, { pos: [x, 0.76, 0.36], rot: [0.12, 0, 0] });
    }
    // Dale drives (left), hands on the wheel, eyes on the road; facing -z
    const dale = stickman({ outfit: 'dale', pose: 'sit', look: [0.2, 0.05],
      joints: { lel: [0.2, 0.86, 0.32], lha: [0.17, 1.07, 0.62], rel: [-0.2, 0.86, 0.32], rha: [-0.17, 1.12, 0.6] } });
    dale.position.set(-0.45, 0.02, 0.1); dale.rotation.y = Math.PI; cab.add(dale);
    // Steff (right), coffee in his right hand, head turned to Dale
    const steff = stickman({ outfit: 'cowboy', pose: 'sit', look: [1.05, 0.08],
      joints: { neck: [0.02, 1.0, -0.02], lel: [0.2, 0.78, 0.12], lha: [0.1, 0.92, 0.3], rha: [-0.16, 0.62, 0.3] } });
    steff.position.set(0.45, 0.02, 0.1); steff.rotation.y = Math.PI; cab.add(steff);
    coffeeCup(steff, [0.1, 0.97, 0.31]);
    const fill = new THREE.PointLight(0xffd2a8, 2.5, 4, 1.2); fill.position.set(0.2, 1.5, -0.5); cab.add(fill);
    const camera = cam(60, [-0.42, 1.52, 1.3], [0.25, 1.08, -1.6]);
    return { scene, camera, opts: { grade: '#e9a27a', gradeAlpha: 0.3, vig: '90,60,70' } };
  },

  // 01 hook_tower: straight down from 90 m at dusk; no Steff (lesson: one subject per picture).
  hook_tower() {
    reseed(1);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6a5a50);
    scene.add(new THREE.HemisphereLight(0x9aa3c8, 0x5a4636, 1.3));
    sunLight(scene, 0xffb07a, 2.8, [-60, 35, 25], { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 });
    ground(scene, { rep: 900 });
    fields(scene, { n: 30, span: 500, clear: 40 });
    add(scene, cyl(16, 16, 0.4, 64), toon(0xffffff, { map: gravelTex([6, 6]) }), { pos: [0, 0.2, 0], ink: 2 });
    road(scene, [0, 0, 14], [0, 0, 600], 5);
    road(scene, [-600, 0, 160], [600, 0, 160], 5);
    turbine(scene, [0, 0, 0], { yaw: 0, ink: 3, noRotor: true });
    // steel door, small, facing +z
    add(scene, box(1.1, 2.2, 0.15, 0.04), toon(0x6b7177), { pos: [0, 1.5, 2.25], ink: 2 });
    add(scene, box(1.5, 0.2, 1.4, 0.04), toon(0x8a8a85), { pos: [0, 0.45, 2.9], ink: 2 });
    pickup(scene, [7.5, 0.4, 7], 0.6);
    // the crowd: a packed ring around the pad + streams through the wheat; grey-green heads with an ink ring
    const pts = [];
    for (let i = 0; i < 520; i++) { const a = rnd() * Math.PI * 2, r = 4.2 + Math.pow(rnd(), 1.6) * 13; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (const [ang, n] of [[0.4, 60], [2.2, 70], [3.6, 50], [5.1, 55]])
      for (let i = 0; i < n; i++) { const r = 17 + rnd() * 70; const a = ang + (rnd() - 0.5) * (6 / r); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const N = pts.length, m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    const heads = new THREE.InstancedMesh(ball(0.17, 12), toon(0xb4bea2), N);
    const rings = new THREE.InstancedMesh(ball(0.215, 10), toon(INK), N);
    const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.15, 0.6, 4, 8), toon(0x4f5547), N);
    const shirts = [0x4f5547, 0x5a4b3e, 0x3f4a55, 0x6a6150];
    pts.forEach(([x, z], i) => {
      m4.compose(V(x, 1.53, z), q, V(1, 1, 1)); heads.setMatrixAt(i, m4);
      m4.compose(V(x, 1.47, z), q, V(1, 1, 1)); rings.setMatrixAt(i, m4);
      m4.compose(V(x, 1.0, z), q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3)), V(1, 1, 1)); bodies.setMatrixAt(i, m4);
      bodies.setColorAt(i, new THREE.Color(shirts[i % 4])); q.identity();
    });
    for (const m of [heads, rings, bodies]) { m.castShadow = true; scene.add(m); }
    const camera = cam(50, [2.2, 96, -9.5], [0.8, 0, 4.0], 0.5);
    return { scene, camera, opts: { shadows: true, grade: '#d9895a', gradeAlpha: 0.32, vig: '60,45,60' } };
  },

  // 07 tower_base: low angle up the tower, hazy golden morning; Steff small walking to the door, Dale at the truck.
  tower_base() {
    reseed(7);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xd9c6a6, 500, 3000);
    sky(scene, { top: 0x7f93ac, horizon: 0xe6cfa8, low: 0xc8a978, sun: [-0.8, 0.22, -0.4], sunColor: 0xfff0cc, glow: 0.9 });
    scene.add(new THREE.HemisphereLight(0xc0c8d8, 0x7a6448, 1.2));
    sunLight(scene, 0xffd9a0, 2.3, [-60, 40, 30], { left: -70, right: 70, top: 110, bottom: -40, near: 1, far: 400 });
    ground(scene);
    add(scene, cyl(14, 14, 0.3, 64), toon(0xffffff, { map: gravelTex([6, 6]) }), { pos: [0, 0.15, 0], ink: 2 });
    road(scene, [0, 0, 12], [-60, 0, 900], 5);
    turbine(scene, [0, 0, 0], { yaw: -0.3, redLight: true, spin: 0.5 });
    add(scene, box(1.1, 2.2, 0.15, 0.04), toon(0x6b7177), { pos: [0.95, 1.4, 2.05], rot: [0, 0.45, 0], ink: 2 });
    add(scene, box(1.6, 0.25, 1.4, 0.04), toon(0x8a8a85), { pos: [1.25, 0.3, 2.65], rot: [0, 0.45, 0], ink: 2 });
    farRows(scene, 200, -100);
    pickup(scene, [-6.2, 0.3, 20.5], 2.3);
    const dale = stickman({ outfit: 'dale', pose: 'lean', look: [0.5, 0.25] });
    dale.position.set(-4.3, 0.3, 22.6); dale.rotation.y = 0.35; scene.add(dale);
    coffeeCup(dale, [-0.08, 1.24, 0.22]);
    const steff = stickman({ outfit: 'tech', pose: 'walk', look: [0, 0.1],
      joints: { rel: [-0.17, 1.02, 0.02], rha: [-0.22, 0.72, 0.02] } });
    steff.position.set(2.0, 0.3, 6.2); steff.rotation.y = Math.PI + 0.45; scene.add(steff);
    toolBag(steff, [-0.24, 0.6, 0.0], Math.PI / 2);
    const camera = cam(86, [-2.6, 1.6, 31], [-0.4, 19, 0], 0.3);
    return { scene, camera, opts: { shadows: true, grade: '#e0b07a', gradeAlpha: 0.32, vig: '80,70,70' } };
  },

  // 08 lift_ride: inside the tower tube; tiny cage on a cable by the wall, ladder + line of lamps up the wall.
  lift_ride() {
    reseed(8);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x1b1d22, 6, 60);
    scene.background = new THREE.Color(0x15161a);
    scene.add(new THREE.HemisphereLight(0x6b7488, 0x2a2420, 0.7));
    const R = 2.2, steel = toon(0x7d8790, { side: THREE.BackSide });
    add(scene, cyl(R, R, 120, 64), steel, { pos: [0, 50, 0], ink: 0 });
    for (let y = -2; y < 110; y += 6) add(scene, new THREE.TorusGeometry(R - 0.03, 0.06, 8, 64), toon(0x6c7279), { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], ink: 2 });
    // ladder at angle a1, lamps at angle a2
    const a1 = -0.6 + 0.62, lx = Math.cos(a1) * (R - 0.25), lz = Math.sin(a1) * (R - 0.25), rail = toon(0xb0b5ba);
    const side = V(-Math.sin(a1), 0, Math.cos(a1)).multiplyScalar(0.22);
    for (const s of [1, -1]) seg(scene, V(lx + side.x * s, -5, lz + side.z * s), V(lx + side.x * s, 110, lz + side.z * s), 0.025, rail, 2);
    for (let y = -4; y < 110; y += 0.32) seg(scene, V(lx + side.x, y, lz + side.z), V(lx - side.x, y, lz - side.z), 0.012, rail, 1);
    const a2 = -0.6 - 0.55;
    for (let y = 0; y < 110; y += 3) {
      const p = [Math.cos(a2) * (R - 0.08), y, Math.sin(a2) * (R - 0.08)];
      add(scene, box(0.16, 0.1, 0.1, 0.03), toon(0xfff1c8, { emissive: 0xffd88a, emissiveIntensity: 1 }), { pos: p, ink: 1 });
      if (y < 60) { const l = new THREE.PointLight(0xffcf8a, 3.2, 7, 1.5); l.position.set(p[0] * 0.85, y, p[2] * 0.85); scene.add(l); }
    }
    // cable along the wall + the cage
    const a3 = -0.6, cx = Math.cos(a3) * (R - 0.75), cz = Math.sin(a3) * (R - 0.75);
    seg(scene, V(cx, 20, cz), V(cx, 110, cz), 0.015, toon(0x2a2c30), 1);
    const cage = new THREE.Group(); cage.position.set(cx, 30, cz); cage.rotation.y = -a3 - Math.PI / 2 + Math.PI; scene.add(cage);
    const bar = toon(0xc9a43a), floor = toon(0xffffff, { map: grateTex([2, 2]) });
    add(cage, box(0.9, 0.08, 0.9, 0.02), floor);
    for (const [x, z] of [[0.43, 0.43], [-0.43, 0.43], [0.43, -0.43], [-0.43, -0.43]]) seg(cage, V(x, 0, z), V(x, 2.2, z), 0.022, bar, 2);
    for (const y of [1.05, 2.2]) for (const [a, b] of [[[0.43, -0.43], [0.43, 0.43]], [[-0.43, -0.43], [-0.43, 0.43]], [[-0.43, -0.43], [0.43, -0.43]], [[-0.43, 0.43], [0.43, 0.43]]])
      seg(cage, V(a[0], y, a[1]), V(b[0], y, b[1]), 0.018, bar, 2);
    for (let x = -0.33; x < 0.4; x += 0.15) seg(cage, V(x, 0.05, -0.43), V(x, 1.05, -0.43), 0.008, bar, 1);
    add(cage, box(0.18, 0.25, 0.08, 0.02), toon(0x3a3c40), { pos: [0.3, 1.25, 0.43], ink: 1 }); // control box
    add(cage, box(0.05, 0.05, 0.02, 0.01), toon(0x3bd16a, { emissive: 0x1a8a3a }), { pos: [0.3, 1.3, 0.48], ink: 0 });
    const steff = stickman({ outfit: 'tech', look: [-0.2, 0.7],
      joints: { lel: [0.2, 1.06, 0.1], lha: [0.3, 1.24, 0.36] } });
    steff.position.set(-0.05, 0.04, -0.05); steff.rotation.y = 2.5; cage.add(steff);
    toolBag(cage, [0.18, 0.17, -0.2], 0.3);
    const ca = -0.6 + Math.PI - 0.25, cp = [Math.cos(ca) * 1.9, 30.2, Math.sin(ca) * 1.9];
    const camera = cam(72, cp, [cx, 32.4, cz]);
    return { scene, camera, opts: { grade: '#e0a060', gradeAlpha: 0.25, vig: '40,35,45' } };
  },

  // 11 lockpin: the key object alone; pin pulled back out of the disc holes, brightest thing in the frame.
  lockpin() {
    reseed(11);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x2a2c30, 4, 18);
    scene.background = new THREE.Color(0x24262a);
    scene.add(new THREE.HemisphereLight(0x9ea6b4, 0x302a24, 0.75));
    sunLight(scene, 0xffe0b0, 0.9, [3, 4, 6]);
    const spot = new THREE.SpotLight(0xfff4e0, 9, 8, 0.35, 0.7, 1.5); spot.position.set(1.6, 2.6, 1.6); spot.target.position.set(0.35, 1.15, 0.8);
    scene.add(spot, spot.target);
    // grate floor, gearbox, railing, window, cable tray
    add(scene, new THREE.PlaneGeometry(20, 20), toon(0xffffff, { map: grateTex([40, 40]) }), { rot: [-Math.PI / 2, 0, 0], ink: 0 });
    add(scene, box(3.2, 2.4, 3.0, 0.3), toon(0x7d848c), { pos: [-0.6, 1.2, -3.6] });
    add(scene, box(2.2, 1.6, 2.2, 0.25), toon(0x6f767e), { pos: [-0.6, 1.0, -6.4] });
    const yel = toon(0xe0b42a);
    for (const z of [-1.5, -3.5, -5.5]) seg(scene, V(2.1, 0, z), V(2.1, 1.1, z), 0.035, yel, 2);
    seg(scene, V(2.1, 1.1, 0.2), V(2.1, 1.1, -7), 0.035, yel, 2); seg(scene, V(2.1, 0.6, 0.2), V(2.1, 0.6, -7), 0.03, yel, 2);
    add(scene, box(0.9, 0.8, 0.08, 0.04), toon(0xcfe0ea, { emissive: 0x8aa0b0, emissiveIntensity: 0.6 }), { pos: [2.6, 1.7, -4.6], rot: [0, -Math.PI / 2, 0], ink: 3 });
    add(scene, box(0.25, 0.12, 6, 0.02), toon(0x4a4e54), { pos: [-2.2, 2.6, -3] });
    // main shaft along z, disc on it
    const shaftY = 1.15;
    add(scene, cyl(0.5, 0.5, 6, 48), toon(0x8f969d), { pos: [-0.5, shaftY, -1.5], rot: [Math.PI / 2, 0, 0] });
    const disc = new THREE.Group(); disc.position.set(-0.5, shaftY, 0.25); scene.add(disc);
    add(disc, cyl(1.1, 1.1, 0.14, 64), toon(0x9aa1a8), { rot: [Math.PI / 2, 0, 0] });
    add(disc, cyl(0.62, 0.62, 0.18, 48), toon(0x80878e), { rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      add(disc, cyl(0.1, 0.1, 0.16, 20), toon(0x141418), { pos: [Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0], rot: [Math.PI / 2, 0, 0], ink: 2 });
    }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2;
      add(disc, cyl(0.06, 0.06, 0.08, 6), toon(0x5b6168), { pos: [Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.12], rot: [Math.PI / 2, 0, 0], ink: 1 }); }
    // bracket on the right of the disc, pin pulled back (its tip just off the hole at angle 0)
    const holeX = -0.5 + 0.85, holeY = shaftY;
    add(scene, box(0.6, 0.55, 0.55, 0.06), toon(0x5d646b), { pos: [holeX + 0.05, holeY, 1.0] });
    add(scene, box(0.9, 0.18, 0.7, 0.05), toon(0x50565c), { pos: [holeX + 0.05, holeY - 0.36, 1.0] });
    add(scene, box(0.25, 1.15, 0.3, 0.05), toon(0x50565c), { pos: [holeX + 0.05, holeY - 0.6, 1.0] });
    const pin = toon(0xf4f8fc, { emissive: 0x6c7a88, emissiveIntensity: 0.5 });
    add(scene, cyl(0.12, 0.12, 1.1, 40), pin, { pos: [holeX, holeY, 1.05], rot: [Math.PI / 2, 0, 0], ink: 4 });
    add(scene, cyl(0.1, 0.12, 0.08, 40), pin, { pos: [holeX, holeY, 0.47], rot: [Math.PI / 2, 0, 0], ink: 0 });
    add(scene, new THREE.TorusGeometry(0.13, 0.015, 8, 32), toon(0xd5dbe1), { pos: [holeX, holeY, 1.4], ink: 2 });
    // striped lever on top of the bracket
    const lever = new THREE.Group(); lever.position.set(holeX + 0.05, holeY + 0.27, 1.15); lever.rotation.set(-0.5, 0, 0.25); scene.add(lever);
    add(lever, cyl(0.045, 0.045, 0.85, 20), toon(0xffffff, { map: stripes() }), { pos: [0, 0.42, 0], ink: 3 });
    add(lever, ball(0.08), toon(0x16161a), { pos: [0, 0.87, 0], ink: 2 });
    add(lever, box(0.16, 0.1, 0.16, 0.03), toon(0x3a3e43), { pos: [0, 0, 0], ink: 2 });
    const camera = cam(40, [3.1, 1.75, 0.15], [0.0, 1.1, 0.75]);
    return { scene, camera, opts: { grade: '#cf9a6a', gradeAlpha: 0.22, vig: '40,38,46' } };
  },
};
