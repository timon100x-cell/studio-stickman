# Moving pictures (motion kit)

Owner's OK, Nov 17 2026: code-drawn pictures get **depth and moving parts** instead of a flat push-in, rendered
with **HyperFrames** (free, Apache-2.0, about 5x faster than our old screenshot-per-frame loop).
Test clip that was approved: `/mnt/project-files/tool-research-nov17/scrapyard-30s-moving-phone.mp4`.

```
slides/draw/      the drawing kit: kit.js (shapes, yard, crane...), figures.js, cast.js (posable people), world.js
slides/motion/    motion.js (layers, camera, small movements), render.mjs (HyperFrames + still checks), examples/
```

## Render

```bash
npm install                                                             # once: brings HyperFrames (0.9.61)
node slides/motion/render.mjs slides/motion/examples/yard.html --out build/motion/yard.mp4     # 1440p MP4
node slides/motion/render.mjs <page.html> --stills 0,3.5,7               # PNGs + stills.jpg to check, no video
node slides/motion/render.mjs <page.html> --q "light=night&armour=1"      # page options (world.js ?light= etc.)
```
A 7.5 s shot at 1440p takes about 1 to 1.5 minutes on the 4-CPU cloud box. Output is H.264 at <= 16 Mbps with
bt709 colour tags. HyperFrames' usage data is switched off (`HYPERFRAMES_NO_TELEMETRY=1`). It uses the Chromium
that is already installed, so no new website is contacted.

## The shot format (for whoever draws the shots)

One HTML page per shot, same 1920x1080 design grid as the stills. Load the drawing kit, then `motion.js`, then
describe the shot once and end with `motionReady(<seconds>)`:

```html
<canvas id="c"></canvas>
<script src="../../draw/kit.js"></script><script src="../../draw/figures.js"></script>
<script src="../../draw/cast.js"></script><script src="../../draw/world.js"></script>
<script src="../motion.js"></script>
<script>
motionShot({
  cam: { z0: 1.04, z1: 1.09, F: [960, 540], P: [24, 6] },   // zoom 4% -> 9% around F, pan 24 px; optional
  layers: [                                                    // back to front
    { name: 'sky',   depth: 0.08, draw() { skyLight(); } },
    { name: 'far',   depth: 0.35, draw() { hills(); fence(0, W, HORIZON + 58, 62); } },
    { name: 'mid',   depth: 0.75, draw() { ground(); /* piles, cars */ } },
    { name: 'steff', depth: 0.8,  draw() { steff(900, 900, 1.4, { pose: 'stand', face: 'alert' }); },
      live: t => { const f = FACES_SEEN[0]; eyes(f.pts, f.r, glanceAt(t, 2, 3.5, [8, 0]), blinkAt(t, [1.2, 4])); } },
    { name: 'load',  depth: 0.8,  draw() { magnet(1200, 300, 90); },
      move: t => ({ px: 1200, py: 240, rot: swing(t) }) },      // swings around its chain point
    { name: 'front', depth: 1.3,  draw() { sedan(-140, 1120, 580, '#8d6a4a', { rust: 160 }); } },
    { name: 'dust',  screen: true, live: t => dust(t, 0, 80, W, 1000, 40) },
  ],
  grade: t => gradeLight(),            // optional; default = the day look (warm tint, haze, vignette, grain)
});
motionReady(3.5);                      // shot length in seconds (the voice line it plays under)
</script>
```

Rules that keep it working:
- **Everything that moves is its own layer.** Steff, other people, chains and loads, doors, lamps, beams.
  Static things can share a layer. Depth: sky ~0.05-0.1, far hills/road ~0.3, the main scene 0.6-0.9,
  things in front of the camera 1.1-1.4 (bigger number = moves more = closer).
- **A frame depends only on its time `t`.** No `requestAnimationFrame`, timers or `Date.now()` (HyperFrames asks for
  frames in any order, with several workers at once). `draw()` runs once; `live(t)` and `move(t)` run every frame.
- **Leave a margin.** The camera zooms 4-11%, so nothing important within ~60 px of the frame edge, and front
  layers with a big depth need extra picture beyond the edge.
- **Random is fine in `draw()`** (each layer gets a fixed seed, so it looks the same every frame). In `live(t)`
  use `t` for anything that should change.
- Grain: the per-pixel `grain()`/`post()` of the still pictures is swapped for fast pre-made grain tiles automatically.
- A world-sheet page written as `compose({ bg, mid, fg }, gradeLight)` moves with one change:
  `motionCompose({ bg, mid, fg }, gradeLight, { cam, live: { mid: t => ... }, move: { fg: t => ... } }); motionReady(4);`
  (depths bg 0.35, mid 0.75, fg 1.15; rain streaks fall by themselves under `?light=rain`).

Helpers in motion.js: `swing(t, amp, speed)` (hanging things), `smoke(t, x, y)`, `dust(t, box...)`,
`eyes(pts, r, look, closed)` with `blinkAt(t, [times])` and `glanceAt(t, from, to, [dx, dy])`,
`figEyes(x, y, s, look)` for figures.js people, `FACES_SEEN[n]` for cast.js people (every face drawn while building
the layers, in drawing order), `layer(fn)` for an extra canvas, `camOn(depth)` / `cam(canvas, depth)` for drawing
by hand inside a custom `grade`.

The four examples yard, crane cab, office and night at the fence are the approved Nov 17 test clip (detailed look); ink_* are the ink look.

## The ink look (default for new videos, owner's pick Nov 18 2026)

`slides/draw/ink.js` puts the approved ink style in one object, `Ink`, so its names never clash with kit.js/world.js.
Load it after kit.js (it draws on the same `g`, so it works inside motion layers):

```html
<script src="../../draw/kit.js"></script><script src="../../draw/ink.js"></script><script src="../motion.js"></script>
```

- Lines: `Ink.shape(pts, fill)`, `Ink.rect`, `Ink.circ`, `Ink.ln(pts)` are hand-wobbly with thick black outlines.
  `Ink.close(() => ...)` draws 3x thicker lines for close-ups (**the closer the shot, the thicker the line**).
  `Ink.weight(v)` changes the base weight for a whole page (default 2.1).
- People: `Ink.steff(x, feetY, scale, opts)` (stick body, black flannel, jeans, boots, cowboy hat; returns the head
  `{x, y, r}`), `Ink.head(x, y, r, opts)` for close-ups, `Ink.blink(x, y, r, opts)` in a `live(t)` to shut the eyes,
  `Ink.infected(x, feetY, scale, opts)`. Eyes are always plain black dots. opts: `dir`, `look`, `scared`, `brow`, `mouth: 'o'`, arms.
- Places: `Ink.sky`, `Ink.crane` (returns the hook point; draw `Ink.load` on its own layer and swing it), `Ink.stackCars`,
  `Ink.car`, `Ink.scrapPile`, `Ink.tyres`, `Ink.fence`, `Ink.floodlight`, `Ink.glow`, `Ink.haze`, `Ink.beam`, `Ink.stars`.
- Look: end with `grade: () => Ink.grade('dusk' | 'night' | 'lamp' | 'day', tint, vignette)`.
- Cream info card helpers (`Ink.card`, `Ink.jug`) exist, but the blueprint cards stay the default until the owner says otherwise.

Examples: `examples/ink_yard.html` (dusk, swinging load, lamp pulse, blink) and `examples/ink_peek.html` (close-up,
3x lines, Steff rises above a car roof and blinks). Test pictures + the reference comparison:
`/mnt/project-files/supermarket-style/`.

## Checks

`tools/harness.py` checks the format on every run (pages load motion.js, end with `motionReady`, no clock), and
with `--full` draws every example at small size and fails if one errors, is black, or does not move.
