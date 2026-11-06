# Writing Grok image prompts

The rules below come from the research of Nov 6 2026 (xAI's own prompting guide plus what other users report;
the sources are in the research doc). `slides/grok_handoff.py` and `slides/imagegen.py` already follow them for
any look that has a `"v2"` block in `slides/style.json`, and `tools/harness.py` checks them.

## The seven rules
1. **Scene first.** Start with who does what, where, in 1-3 sentences, with counts ("three infected", "nine cows").
   A prompt that opens with style or mood gets a nice style and a weak scene.
2. **Short.** About 100-150 words for a new picture. The harness warns above 220.
3. **Only the people in the shot.** Steff's line goes in only when Steff is in the picture. Side characters get
   one short line each. If a shot needs a different list than the scene text suggests, set `"cast": ["Dale"]`.
4. **Positive words.** Say "a brown leather cowboy hat", never "no beanie" or "never backwards": naming a banned
   thing plants it (that is how "FORWARDS" ended up printed on the cap). Character lines with no/never/not fail
   the harness.
5. **Light and camera per shot.** Optional `"light"` and `"camera"` fields in shots.json, e.g.
   `"light": "one flashlight beam in the dark"`, `"camera": "close-up on his hands"`. The fixed style ending
   no longer forces night light or small characters.
6. **The picture keeps Steff the same, not the words.** Make one reference sheet per outfit (the prompt list
   starts with them) and attach it to every new picture with Steff in it. Recurring side characters get their
   own reference the first time they appear. Grok takes up to 5 attached pictures.
7. **Size is a setting.** In Grok: aspect ratio **16:9** (Shorts 9:16) at the **highest size (1080p)**, and save the full-size file. Importing warns
   about any picture smaller than 1920x1080 or the wrong shape, before anything is rendered.

## Three kinds of shot
| shots.json | Use it when | What the prompt looks like |
| --- | --- | --- |
| (nothing) | a new place or a new look | full short prompt, attach the Steff sheet if he is in it |
| `"same_as": "<shot>"` | same room, **same camera**, new pose or light | ~40 words: "Edit image N. <the change>. Keep the same room, camera angle, lighting and drawing style." Optional `"change"` holds just the change; otherwise the scene text is used |
| `"same_place": "<shot>"` | same room, **new camera angle** | new picture with image N attached as the place reference |

Edit rules: 1-3 changes per edit, always edit the first picture of a room (not an edit of an edit, quality
drifts), and never paste the full prompt into an edit (Grok then redraws the whole room). If the camera moves,
it is not an edit: use `same_place`.

## Checking each picture
- The named subject is there and is the main thing in the frame.
- Counts match (three infected means three).
- Steff: round white head, dot eyes, the right hat and outfit for the shot.
- No writing on signs, caps or walls.
- Bright enough to see what happens.
If one thing is wrong, change only that part of the prompt and try again; for a small fix, use an edit.

## Commands
```bash
python3 -I slides/grok_handoff.py prompts --episode story/<ep> --format long --split   # list + one .txt per prompt
python3 -I slides/grok_handoff.py prompts --episode story/<ep> --format long --old      # previous long prompts (A/B)
python3 -I slides/grok_handoff.py import  --episode story/<ep> --format long FILE...    # files + size warnings
```
