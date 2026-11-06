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
- One still image per sentence (about 3-4 s), images do NOT move, hard cuts, NO captions.
- The same room comes back with Steff in a new pose: in shots.json `"same_as": "<shot>"`, and the owner uses Grok's edit on that image.
- Code-drawn cards between scenes (`slides/cards.html`): cream info cards (supplies, fact, chart, tower, count) and black
  silent DAY cards (`"day": "DAY 3"` on a script line).
- Narration: second person, present tense, short sentences, ~158 words a minute, a survival fact with a number in most scenes.
- `--format long` picks the docu edit and the `docu` image look by default. Full guide: slides/README.md ("Docu edit").
- Grok prompts follow `slides/PROMPTING.md` (scene first, ~100-150 words, short edits, Steff reference sheet, 16:9 at 1080p).
- Images come from the owner's Grok app (numbered prompt list, `slides/grok_handoff.py`); they usually upload them in REVERSE order.
