# studio-stickman

Code-only stickman thrillers: a second-person "rules" format, built with no AI images or video.
Episode 1 is **THE LAST TRAIN** (`story/`).

## Pipeline
| Step | Tool | File |
|---|---|---|
| Shot guide for the owner's image check (number, voice line, what it must show, OK/problem marks; phone page) | Python + one HTML page | `tools/shotguide.py`, `tools/shotguide.html` |
| Reference video breakdown ("paste a video you like": pace, cuts, hook, devices, picture sheet, copy guard) | ffmpeg + faster-whisper / vidIQ transcript | `tools/refvideo.py`, `docs/reference-video.md` |
| Beat sheet + script (caption and spoken forms) | — | `story/beats.md`, `story/script.json` |
| Narrator (free, local) | Chatterbox "Onyx dramatic" (voice copied from `assets/voice/narrator_onyx_ref.wav`, a Kokoro `am_onyx` take), in its own venv `.venv-cb` | `tools/voice.py`, `tools/chatterbox_say.py`, `story/cast.json` |
| Character voices (free, local) | Kokoro (`kokoro-onnx`) | `tools/voice.py` |
| Word timestamps, cut only in silence, caption alignment | faster-whisper `small.en` | `tools/voice.py` → `build/timeline.json` |
| 3D sets, lights, shadows, bloom + lens shader | three.js | `film/js/world.js`, `film/js/film.js` |
| Flat 2D stickmen on camera-facing planes (alpha-tested shadows, IK legs, planted-foot walk) | canvas 2D | `film/js/stick.js` |
| Physics (simulated once at load, sampled by time) | cannon-es | `film/js/film.js` |
| HUD, captions, rule stickers, phone UI, choice + end card | canvas 2D | `film/js/overlay.js` |
| Frame capture (`window.seek(t)` is a pure function of time) | Playwright + Chromium, WebGL on Mesa llvmpipe (in Xvfb) or SwiftShader | `tools/render.mjs` |
| Sound library (Mixkit search + download, licence trail) | Mixkit | `tools/mixkit.py`, `story/sound_sources.json` |
| Music + SFX + voice mix (cue sheet keyed to words, ducking, dips, -14 LUFS, dropout scan), mux, phone copy | numpy + ffmpeg | `tools/mix.py`, `story/sound.json` |

## Run
```bash
python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile faster-whisper numpy pillow
mkdir -p models && cd models && \
  curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx && \
  curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin && cd ..
uv venv -p 3.11 .venv-cb && VIRTUAL_ENV=$PWD/.venv-cb uv pip install chatterbox-tts "setuptools<81"   # narrator (CPU torch, ~4 GB)
npm install
.venv/bin/python -I tools/voice.py              # build/voice.wav + build/timeline.json
node tools/render.mjs stills 2 20 40 60         # build/stills + build/sheet.jpg
node tools/render.mjs video                     # build/picture.mp4
.venv/bin/python -I tools/mixkit.py sync        # sound library -> assets/audio/
.venv/bin/python -I tools/mix.py                # build/master.mp4 + build/phone.mp4
```
Weekly health check (script, sound, licences, repo, voice, a 2 s test render, mix, plus deliberately broken inputs):
```bash
.venv/bin/python -I tools/harness.py --full --redteam --episode story/elk-hunt-day1 --film film/elk.html
```
See `docs/weekly-check.md` for the by-hand red team checklist.

Preview in a browser: serve the repo root and open `film/film.html?t=12.5`.

## Workflow
Script → stills → render, each step approved first. See `CLAUDE.md`.
