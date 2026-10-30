# Steff, the main character (every episode)

**Name: Steff.** The viewer *is* Steff: every episode is second person ("Imagine you..."), and he is the "you" on screen.

## Look
- Flat 2D stickman: cream body `#efe7d4`, thick ink outline `#141418`, round strokes.
- **Signature: yellow beanie** `#f2bd1d` with a darker band `#d49b10` and a pom-pom. It is what you see from a distance, in silhouette, in close-ups and in the dark.
- Dot eyes; wide eyes with a glint when scared, lines when asleep. **No mouth, ever.**
- Doubles and "fakes" of him wear the same beanie. That is the callback device.

## In code
- `STYLE.you` in `film/js/stick.js`. Every figure using it gets the beanie automatically.
- Poses: `stand`, `sit`, `walk` (planted-foot), `run`, plus the `sitSide` helper in `film/js/film.js`.
- Reference sheet: `film/character.html` → `assets/character/steff_sheet.png`.

## Don'ts
- No mouth, no extra accessories that hide the beanie, no colour changes to the beanie.
- Keep the beanie visible in every shot he is in: avoid framings that crop the top of his head.
