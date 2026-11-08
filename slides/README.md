# Slides: one image per shot (the Ricks-Clips-style pipeline)

Chosen by the owner on 2026-11-03: every shot is ONE still picture (2D cartoon characters on a bright,
detailed game-style set), shown with a slow zoom or pan, a cut on every new shot, big word-by-word
captions in the middle, and the narration. No 3D rendering, no character animation.

| Step | Command | Output |
|---|---|---|
| 1. Script gate | `story/<ep>/script.json` (+ `shots.json`: one scene description per shot) | owner approves |
| 2. Voice | `.venv/bin/python -I tools/voice.py story/<ep>/script.json` | `build/voice.wav`, `build/timeline.json` |
| 3. Images (shots gate) | `python3 -I slides/imagegen.py --episode story/<ep> --format short` | `build/slides/<ep>/images/` |
| 4. Video | `python3 -I slides/render.py --episode story/<ep> --format short` | `build/slides/<ep>/short.mp4` |
| 5. Music + sound | `tools/mix.py` as before | final mix |

- `--format short` = 1080x1920 Shorts, `--format long` = 1920x1080 long-form. Same tools, separate output files.
- Same Steff in every image: the fixed description lives in `slides/style.json`. Shots only say what happens.
- A shot without an image renders as a grey "MISSING IMAGE" card, so gaps are obvious.
- Captions are animated with GSAP (`slides/captions.html`, drawn by `slides/captions.mjs`): each word pops in
  with a small bounce, yellow key words get an extra punch and wobble, long words shrink to fit. About 50 s extra
  for a 30 s Short. `--captions plain` gives the old fixed captions. `slides/captions.html?demo=1` previews it in a browser.
- `render.py --fake-timing` makes a picture test without the voice; `--from/--to` renders part of it.
- The old 3D pipeline (`film/`, `tools/render.mjs`) and the code-drawn 2D tests (`longform/`) are untouched.

## Image generator (xAI / Grok)
Needs `XAI_API_KEY` in the cloud environment (Project settings > Cloud environment > gear > Network secrets
or environment variables). Never paste the key in chat. The host `api.x.ai` needs the owner's OK
(project rule for new sites). `--dry-run` prints the prompts without a key.

## Free local generator (ComfyUI)
`slides/comfy_imagegen.py` makes the same images on our own machine with ComfyUI + Stable Diffusion XL
(commercial use allowed), no key needed. Install once with `bash slides/comfy_setup.sh` (~10 GB), start it with
`bash slides/comfy_setup.sh --run`, then `python3 -I slides/comfy_imagegen.py --episode story/<ep>`.
No graphics card here: about 7 minutes per image at 6 steps. First test (Nov 4): cartoon look OK, but Steff
does not stay the same from shot to shot, so treat it as a backup until that is solved.

## Grok app hand-off (no API key, no extra cost)
The owner's Grok subscription is separate from the paid xAI API, so by default the images are made by hand:
`python3 -I slides/grok_handoff.py prompts --episode story/<ep>` writes a numbered prompt list
(build/slides/<ep>/grok-prompts.md). The owner makes each image in Grok with the Steff reference image attached
and uploads them in order; `python3 -I slides/grok_handoff.py import --episode story/<ep> FILE...` files them
under the right shot names for render.py.
How to write the prompts (scene first, short edits, Steff reference sheet, 16:9 + 2K): `slides/PROMPTING.md`.

## Docu edit (long-form, Nov 5): matches the owner's reference video
Reference: "Zombie Outbreak 30 Days Trapped On The 30th Floor" (owner's Google Drive, 8:12). Measured frame by frame:
- **Images never move.** No zoom, no pan, no animation: one still per sentence (about 3-4 s), hard cuts.
- **The same set comes back** with the hero in a new pose and new light (wide, then close-up, then the room again at night).
  In shots.json, `"same_as": "<shot>"` tells the Grok prompt list to attach that earlier image so the room stays identical.
- **No captions.** Narration only, second person, present tense, short sentences, about 158 words a minute, a survival fact
  with a number in most scenes, two or three running mysteries, cliffhanger at the end.
- **Cards drawn in code** (`slides/cards.html`, `slides/cards.mjs`), blueprint look (owner's pick Nov 8 2026, replaced
  the cream cards): dark navy blueprint grid, cream bold title with the number in thumbnail yellow, pale-blue note, icons
  drawn like our images (thick black ink, muted colours, one shaded side) with a thin cream sticker edge.
  Types: `supplies` (jugs/cans that empty out), `fact` (icon + title + one line), `chart` (line chart), `tower`
  (building diagram with markers), `count` (infected heads per day, `"per": 10` = one head per ten), and `day` cards.
  - **DAY cards** ("DAY 3", ~1.5-2 s, silent) show the picture of the scene that follows, darkened, with the big title
    on top; the blueprint page is used only when that picture is missing.
  - Yellow text: `[word]` in a title turns yellow; otherwise a title that starts with a number gets that number yellow.
  - `fact` extras: `"icons": ["truck","steff","heli"]` (a row, `"arrows": true` adds yellow arrows),
    `"measure": "10+ KM"` (a blueprint measuring line between the first and last icon). A question title with
    "  or  " (the vote card) puts "— OR —" on its own line.
  - Icons: jerrycan, jug, can, bucket, tap, bell, clock, freezer, flame, radio, candle, door, hinge, glass, key, phone,
    shifter, medkit, car, truck, heli, mirror, steff (cowboy hat), head, infected (`dead` = same). The harness fails on
    an unknown icon name. New icon: add it to the ICON table in cards.html in the same ink style.
- **Sound:** steady low drone bed, effects that match the picture (sirens), and silence under the DAY cards.

How to use it: `--format long` uses the docu edit and the docu look by default (or set `"_edit"`/`"_look"` in shots.json).
Owner, Nov 5: same concept and art style family, NOT an exact copy; own story and characters, a darker mood is fine. A shots.json entry with `"card": ...` is drawn,
not generated. A script line with `"day": "DAY 3"` gets the DAY card in a 2 s pause before it (tools/voice.py leaves the pause).
`"cuts": [[word_index, "shot"]]` on a line switches image mid-line (one image per sentence).
Test: `story/test-docu` (the approved zombie first-hour Short re-cut 16:9 in this edit).
`--edit shorts|docu` and `--captions gsap|plain|none` override the shots.json setting.
