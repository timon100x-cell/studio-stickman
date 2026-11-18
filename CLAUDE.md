# studio-stickman: working rules

## Approval gates (the owner's rule: never skip)
Each new episode goes through three stops. **Do not start the next step until the owner explicitly approves.**
1. **Script gate:** write `story/<episode>/beats.md` (beat sheet) and `script.json` (every line in caption and spoken form, with its shot). Show both, then STOP.
2. **Shots gate:** after the script is approved, generate the voice (`tools/voice.py`), then render about 6 stills of the key shots (`node tools/render.mjs stills ...` → `build/sheet.jpg`). Send the contact sheet and STOP.
3. **Render:** only after the stills are approved, run the full render (`node tools/render.mjs video`) and the mix (`tools/mix.py`), then deliver `build/phone.mp4`.
Small fixes the owner asks for after a gate can be made and re-shown without restarting earlier gates.

## Network
Before accessing any new external host or service, tell the owner which one and why, and wait for the OK.
Already in use: npm, PyPI, Hugging Face / GitHub releases (models), mixkit.co + assets.mixkit.co (sound), Google Drive downloads.

## Sound
- `story/sound.json` is the cue sheet; every cue is keyed to a word, cut or line in `build/timeline.json`.
- `story/sound_sources.json` maps each sound name to a Mixkit id; `tools/mixkit.py sync` downloads them into `assets/audio/` (not committed, licence trail in `assets/audio/sources.json`).
- Some Mixkit items return 403 (gated); use the `alt` ids.
- Mix targets: music 12-14 dB under the voice, -14 LUFS, no dropouts or clipping (`tools/mix.py` prints all of these).

## Long-form (docu edit, owner's choice Nov 5 2026)
Long-form videos use the slides pipeline in the **docu edit**, modelled on the owner's reference video (same concept and
art style family, our own story and characters, darker mood is fine; never copy the reference hero's yellow beanie):
- One still image per sentence (about 3-4 s), hard cuts, NO captions. Every picture gets a very slow push-in
  (owner's pick Nov 9 2026, viewer advice; `_push` in shots.json, default 0.04 = 4 %); cards stay still.
- Code-drawn pictures MOVE (owner's OK Nov 17 2026): drawn as depth layers with moving parts (swinging loads,
  smoke, flicker, eyes, beams) and rendered with HyperFrames. Format + commands: slides/motion/README.md.
  Everything that moves gets its own layer; Steff always on his own layer.
- DEFAULT LOOK = the INK look (owner's pick Nov 18 2026, matched to his supermarket reference video, style only):
  `slides/draw/ink.js` (`Ink.*`): simple cartoon shapes, THICK BLACK outlines, plain black-dot eyes, one mood tint per
  scene (dusk / night / lamp), soft glows, haze, vignette, grain. The closer the shot, the thicker the line: close-ups
  draw inside `Ink.close(...)` (3x). Examples: slides/motion/examples/ink_*.html. The detailed Scrapyard look
  (kit.js/world.js/cast.js) stays available only when the owner asks for it. Cards keep the blueprint style unless he says so.
- The same room comes back with Steff in a new pose: in shots.json `"same_as": "<shot>"`, and the owner uses Grok's edit on that image.
- Map cards (owner's OK Nov 8 2026): 3-4 blueprint floor plans per long-form showing where Steff is, where he must go and
  the key items; each place is drawn once in shots.json `"_maps"` with every exit (slides/README.md "Map cards").
- Code-drawn cards between scenes (`slides/cards.html`): dark blueprint info cards with ink-style icons (owner's pick
  Nov 8 2026: supplies, fact, chart, tower, count) and silent DAY cards on the next scene's picture, darkened
  (`"day": "DAY 3"` on a script line).
- Narration: second person, present tense, short sentences, ~158 words a minute, a survival fact with a number in most scenes.
- `--format long` picks the docu edit and the `docu` image look by default. Full guide: slides/README.md ("Docu edit").
- Grok prompts follow `slides/PROMPTING.md` (scene first, ~100-150 words, short edits, Steff reference sheet, 16:9 at 1080p).
- Images come from the owner's Grok app (numbered prompt list, `slides/grok_handoff.py`); they usually upload them in REVERSE order.

## Long-form workflow (owner's OK Nov 7 2026, after the car dealership review)
The dealership lost a day to ~42 image redos found only after the first render. The gates stay the same; inside them:
1. **Script gate:** before showing the script, run EVERY check without being asked (storytelling guide checklist,
   slopcheck, story tools: beta readers, editors, humanizer, continuity, fact check). Explain mechanics (keys, locks)
   only when the story needs them. Send with it: the small-movements list, 2-3 thumbnail scene ideas with their text,
   and 3 title ideas (first person, no "N days"). Thumbnail style: big 2-line text white + yellow, thick black outline,
   red rounded label, big scared face on one side.
2. **World sheet first:** in shots.json, a `"_world"` block with one fixed description + base shot for every recurring
   place (incl. the building OUTSIDE with its lot and landscape), prop (radio, bag, hatch...) and side character (human
   AND infected look); every shot lists what it shows in `"world"`. Upload ONLY that batch first
   (`slides/grok_handoff.py prompts --world --names <prefix> --split`), check it, get the owner's OK, then the rest
   (the full list attaches the base pictures and repeats the fixed descriptions). Thumbnail Grok prompts go in the same batch.
   With the prompt batch, send the **shot guide** (`tools/shotguide.py --episode story/<ep> --names <prefix>
   [--prompts <uploaded prompt folders>] [--images <dir>]`, published as an artifact): one phone page with every
   image number, the voice line it plays under (plus the lines before/after), what it must show and the world-sheet
   look, with an OK / problem mark per picture. The owner checks every image himself with it (owner's ask Nov 9 2026).
   Re-publish it with `--images` as pictures arrive.
3. **Image check against the story:** `tools/linesheet.py` sheets (every picture in story order with its voice line
   and neighbours) + its 5-point checklist, never just picture vs prompt. Send these sheets instead of a plain contact sheet.
4. **Upscale while images arrive:** `tools/upscale.py <images> <images-up> --watch` runs in the background during checks.
5. **Preview cut gate:** before the final render, `slides/render.py ... --preview` (half size, raw images, number + line on
   screen, a few minutes). The owner watches it on the phone and lists fixes by number. Final render only after that OK.

## Reference videos (owner's pick Nov 8 2026)
When the owner sends a video he likes, measure it with `tools/refvideo.py analyse` and pitch 3 ORIGINAL ideas that
keep its technique only; run `tools/refvideo.py compare` on any script built from it. Guide: docs/reference-video.md.
