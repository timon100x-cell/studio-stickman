# Code-drawn shot layouts (test, Nov 10 2026)

Why: making every picture from a text prompt in the Grok app means many tweak rounds per image (the wind turbine
needed ~30 redos: wrong seat, wrong room, wrong height, wrong style). Here the layout is decided in code first:
camera, room, who stands where, pose, props, light. The picture already has our look (ink outlines, painted
shading, haze, grain), so Grok only has to **restyle** it with one edit, not invent the scene.

    node slides/layout.mjs --out build/layout [shot ...]     # ~2 s per picture, 1920x1080 + sheet.jpg

- `kit.js`: the building blocks (stickman with outfits cowboy/tech/dale/infected and poses, pickup truck, turbine,
  wheat fields, roads, sky, ink-outline shader, grade + grain pass).
- `scenes.js`: one function per shot name from shots.json (test set: wind turbine 01, 04, 07, 08, 11, the shots
  Grok got wrong in image check 1).
- Grok step: attach the layout PNG (+ Steff sheet), prompt "Edit the attached layout picture. <scene>. Keep the
  exact composition, camera angle, positions, poses and the number of people."
