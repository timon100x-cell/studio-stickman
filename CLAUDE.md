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
