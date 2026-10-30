# Steff, the main character (every episode)

**Name: Steff.** The viewer *is* Steff: every episode is second person ("Imagine you..."), and he is the "you" on screen.

## Look
- Flat 2D stickman: cream body `#efe7d4`, thick ink outline `#141418`, round strokes.
- **Trait 1: yellow beanie** `#f2bd1d` with a darker band `#d49b10` and a pom-pom. It is what you see from a distance, in silhouette and in the dark.
- **Trait 2: moustache** `#3b2a20`, a chunky two-lobed brush with curled tips; one lobe in profile. It is what you see in close-ups.
- Dot eyes; wide eyes with a glint when scared, lines when asleep. **No mouth, ever.**
- Doubles and "fakes" of him wear the same beanie and moustache. That is the callback device.

## In code
- `STYLE.you` in `film/js/stick.js`. Every figure using it gets both traits automatically.
- Poses: `stand`, `sit`, `walk` (planted-foot), `run`, plus the `sitSide` helper in `film/js/film.js`.
- Reference sheet: `film/character.html` → `assets/character/steff_sheet.png`.

## Don'ts
- No mouth, no extra accessories that hide the beanie, no colour changes to beanie or moustache.
- Keep the beanie visible in every shot he is in: avoid framings that crop the top of his head.
