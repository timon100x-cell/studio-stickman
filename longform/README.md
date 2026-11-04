# Long-form 2D studio (separate from the Shorts)

Long-form videos (16:9, ~10 min) use a **flat 2D cartoon style**: big round-headed Steff with a mouth and ink outlines,
painted flat backgrounds, camera pans/zooms and sliding layers for depth. No 3D anywhere.
Style reference: `/mnt/project-files/style-2d/reference-steff-panic-rooftop.png`.

**Kept apart from the Shorts pipeline on purpose:**

| | Shorts (2D stickman in 3D sets) | Long-form (all 2D) |
|---|---|---|
| film pages | `film/` | `longform/film/` |
| renderer | `tools/render.mjs` | `longform/render.mjs` (refuses pages outside `longform/`) |
| output | `build/` | `build-longform/` |

Shared on purpose: the voice maker (`tools/voice.py`) and the mixer (`tools/mix.py`).

## Use
```bash
node longform/render.mjs stills --film longform/film/style-test.html 0 8   # -> build-longform/stills/
```
Same three approval gates as the Shorts (script, stills, render).

## Files
- `film/js/kit2d.js`: the drawing kit (Steff with poses/faces, sunset sky, skylines, rooftop). Long-form Steff has a mouth (timon, Nov 2); the Shorts stickman keeps none.
- `film/style-test.html`: the first style test (Steff panicking on a rooftop at sunset).
