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

## Lessons from the wind turbine renders (Nov 6 2026, 48 images checked)
What went wrong, why, and the rule that prevents it. Owner's rule: **simpler beats complete.**
- **One subject per picture.** "Steff on the platform looking down at the crowd at the base" came out as a fisheye
  with Steff's head huge and the platform cut loose from the base. Leave Steff out of view-down shots and show only
  the thing he sees. Same for "split view" (19 gave two Dales): one place, one moment.
- **Height needs a size cue.** "Far below" / "90 m" alone gave ~10 m drops. Say "as if from a drone", "people small
  as rice grains", "trucks as small as toys", "the tower narrows toward the ground". Never put a window frame or a
  character in the foreground of a view down.
- **Every character gets full clothes.** "Thick black stick limbs, told apart by clothes and hair" with no clothes
  listed gave bare stick bodies (Nora, Eli) next to a dressed Steff. Write out the whole outfit for everyone.
- **Infected: say what they wear and "bare heads".** With Steff's tech outfit in the prompt list nearby, the first
  zombie got a hard hat and harness and looked like a turbine tech.
- **Grok reads "Steff's turbine ... his figure in the window" as Steff at that spot.** Mentioning Steff puts him in
  the picture (28: at a ground window). Describe the place without his name when he is not in it.
- **Close-ups lose the room.** "The nacelle behind, blurred" gave an outdoor or workshop background. Attach the room
  picture as the place reference and name 2-3 of its things (grey gearbox, yellow railings).
- **Key story objects get their own picture, no person.** The lock pin was unreadable next to Steff. Show the object
  alone, make it "the brightest thing in the picture", add the person in the next shot.
- **Spell out who sits where.** "Steff in the passenger seat" alone put Steff at the wheel. Name the driver and
  left/right.
- **Small props drift.** "Hat on the dashboard seen from far above" put it on the roof. Pick a camera that can see
  the prop (ground level, through the windshield).
- **Dark/light changes need a reason.** "Lights dead" kept the lamps on; say "every lamp dark, the only light is
  the sunset through the window".
- **Style drift on bright daytime exteriors** (07, 31 came out clean and bright). Ask for haze, low golden light,
  muted dusty colours, and attach an approved picture as the style reference.
- **One look for recurring frames.** Binocular views came out as one shape or two circles; always "one wide
  figure-eight black mask around the picture".
- **Edits that add a whole new element invent extras** (37 got flying hats). Keep edits to 1-2 small changes.
- **The Grok bot reuses results by file name.** Re-uploading a fixed prompt under the same name gives back the old image. Always give a redo a new name (`wt-NN-name_v2.txt`).
- **Things a still can't show** ("blades start turning") don't read; show the result (wheat bending, a blur).

## Camera angles (Nov 8 2026)
Pick the angle by what the sentence is about: where are we, what is he doing, how does he feel, what matters.
Put the words in the shot's `"camera"` field. Never two shots of the same size in a row.

| Angle | Viewer feels | Use it when | `"camera"` wording |
| --- | --- | --- | --- |
| Extreme wide | scale, small and alone | first shot of a new place, size of the horde, the ending | extreme wide shot from far away, Steff tiny in the lower third |
| Wide | where everything is | entering a room, exits and danger in one picture | wide shot of the whole room, eye level |
| Medium | calm, with him | talking, planning, everyday actions | medium shot, Steff from the waist up |
| Face close-up | his emotion is ours | the reaction right after an event | close-up of Steff's face filling the frame |
| Hands close-up | physical, real | a task: key in a lock, taping, counting | close-up on Steff's gloved hands turning the key, his face out of frame |
| Object close-up | "remember this" | planting and paying off a story object | close-up of the key bag on a hook, the brightest thing in the picture, nobody in frame |
| Bird's-eye | trapped, watched | horde around the building, the layout | seen straight down from high above, as if from a drone, people small as rice grains |
| High angle | weak, in danger | Steff cornered, hurt, giving up | high angle looking down at Steff on the floor |
| Low angle | threat, a big task | a ladder, a zombie above, a wall | low angle from the floor looking up the ladder |
| POV | we are Steff | looking at the danger, peephole, hatch | first-person view, Steff's hands at the bottom of the frame |
| Over the shoulder | facing what he faces | Steff at a door, window, another person | over Steff's shoulder, his hat and back in the foreground, the door ahead |
| Through a frame | watching or watched | danger outside, hiding | seen from outside through the cracked showroom glass |
| Silhouette | mystery, end of a scene | night, a figure in a doorway | Steff as a black silhouette against the orange sunset window |
| Dutch tilt | something is wrong | panic, first moment of the outbreak; once per video | camera tilted to the side, uneasy angle |

Grok limits: in a view down or a POV, leave Steff's body out (hands at most), or it draws a fisheye with a giant head.
Close-ups need the room picture attached as the place reference so the background matches. Words, numbers, maps and
gauges are drawn in code (`slides/cards.html`), never asked of Grok.

## Commands
```bash
python3 -I slides/grok_handoff.py prompts --episode story/<ep> --format long --split   # list + one .txt per prompt
python3 -I slides/grok_handoff.py prompts --episode story/<ep> --format long --old      # previous long prompts (A/B)
python3 -I slides/grok_handoff.py import  --episode story/<ep> --format long FILE...    # files + size warnings
python3 -I slides/grok_handoff.py prompts --episode story/<ep> --format long --names cd --split --world  # world sheet batch only
python3 -I tools/linesheet.py --episode story/<ep> --images build/slides/<ep>/images    # check sheets: picture + line + neighbours
```

## World sheet (Nov 7)
Every recurring place, prop and side character gets ONE fixed description and ONE base picture in shots.json `"_world"`
(see the top of slides/grok_handoff.py). Make and approve those first; every later prompt attaches the base pictures and
repeats the fixed text. Things that drifted in the dealership without it: the building outside (4 versions), the radio (3),
the key bag (3 colours), the roof hatch (2), zombie Ron (2 faces). Outdoor places always name the landscape. Use a fresh
prompt (not an edit) to move a character to another spot: an edit that moves someone can redraw the whole room.

## Lessons from the car dealership renders (Nov 6)
- A character drawn at a desk in one shot can come back as a tiny "ghost" in later shots of the same place. Say "nobody sits at any desk, Steff appears only once".
- State the landscape in every outdoor prompt (e.g. "green pine forest and low hills, no desert"), or wide shots drift to desert.
- A soft edit ("the crowd now walks away") can return the same image. Say "Change ..." and describe the new pose fully.
- In an edit, repeat a character's full look (hair, clothes) or Grok may swap the person.

## Lessons from the scrapyard world batch (Nov 9 2026)
- When Steff is only a dark silhouette far away (in the crane cab seen from outside), do NOT attach the Steff reference
  sheet: with it, Grok drew him big and detailed in the window; without it (timon's own retry) the yard came out right.
- "Big round magnet" came out as a ball or a tilted drum; "a big flat round black magnet disc hanging level on chains" works.
- Say "one-storey" for small buildings and "outside the fence only grass, the road and hills, no rubble", or Grok adds a
- (timon, Nov 9) Every prompt that shows a small building from outside ends with "single-storey building: ground floor only, there is NO second floor." "one-storey" alone was not enough.
- (timon, Nov 9) RULE: every finished build gets one extra picture of the object as a cut-out on a plain neutral grey background (no ground, no scenery, no people). Not for fences / car walls (too hard). Name it `<prefix>-NNNb-cutout_<build>` after the last build picture, and cut to it while the voice lists the parts, before the blueprint card.
  second floor and scrap piles outside the fence.
- Story state goes in every prompt: once a build is done (office plates Day 8, car wall Day 2), every later shot that
  shows that place lists it in "world", so the picture matches the day it plays on.
