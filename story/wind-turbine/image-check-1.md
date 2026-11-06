# Wind turbine: image check 1 (renders 00a to 48)

## Pause the bot first
Many prompts after 48 edit or reuse images that are wrong (01, 11, 17, 23, 26, 28, 30, 40). If the bot keeps going,
those later images inherit the mistakes. Fixed versions of the 20 affected later prompts are in
`grok-prompts-redo/not-yet-rendered/` (51, 55-58, 60-62, 64, 68, 69, 73, 75-77, 80, 85-87, 89).

## Size
Every image is **1280x720**, not 1920x1080. Either set the bot to 1080p / full-size download, or I upscale
all of them with the same AI upscaler we used on the farm (works fine at 1.5x).

## Art style
Mostly consistent: dark hand-drawn, muted colours. Two images break it: **07** (bright clean cartoon, blue sky) and
**31** (bright, flat). Also: Steff is fully dressed, but **Nora and Eli are bare stick bodies** (Eli only has a vest),
so they look like they're from a different video. My prompt didn't give them clothes. Fixed: Nora = green fleece,
khaki trousers, boots, harness; Eli = grey hoodie, jeans, sneakers, harness.

## Wrong or inconsistent (redo)
| # | Problem |
|---|---|
| 01 | The "view down" you saw: fisheye, Steff's head huge, crowd in a neat grid, reads like 10 m not 90 m. Reused by 51 and 86. |
| 03 | Hat sits on the truck roof, not the dashboard. |
| 04 | Steff is in the driver's seat; Dale drives in 05. |
| 07 | Different art style (bright, clean). |
| 08 | Lift cage stands in a big hall, not inside the tower tube. |
| 11 | Lock pin not readable. It's the key object of the twist (reused by 73, 85). |
| 13, 14 | Background looks open/outdoors, not the nacelle. |
| 17, 18 | View down looks ~10 m high; in 18 the zombie is far too big. |
| 19 | Two Dales, "DALE" printed on the truck, no broken-arm man. |
| 22 | Hilly desert road, not flat wheat fields. |
| 23 | The zombie wears a hard hat + harness, so he looks like a turbine tech (or Steff). Reused by 37, 64, 75, 76. |
| 24 | Background is a ground-floor workshop, not the nacelle. |
| 25 | "Lights out" but the lamps are still on. |
| 26 | Spare hard hat on the floor while he wears one; shaft looks short. Carried into 36. |
| 28, 29 | Steff stands in a window at the bottom of the tower, not 90 m up. |
| 30, 32, 46 | Nora: bare stick body. |
| 31 | Extra worker who isn't in the story; lock pin not clear; bright style. |
| 33, 34, 39, 40, 43 | Eli: bare stick body with a vest. |
| 36 | Shaft looks a few metres deep; spare hard hat. |
| 37 | Hats/birds flying in the air; zombies wear harnesses (from 23). |
| 44 | Binocular frame is two circles (22 is one shape); concrete yard instead of wheat field. |

Small, can stay: 41 (the "blades start turning" doesn't show in a still), 48 (green fields below instead of wheat).

## Good
00a, 00b, 02, 05, 06, 09, 10, 12, 15, 16, 20, 21, 27, 35, 38, 42, 45, 47.

## Fixed prompts
`grok-prompts-redo/` has 30 fixed prompts. Make the base images first (01, 11, 13, 17, 23, 26, 28, 30, 33, 40),
then the edits that say "the NEW image N". Changes: real height cues for the views down (people "tiny as rice
grains", tower narrowing in perspective), Steff's place picture attached for close-ups, clothes for every person,
bare-headed zombies, one binocular shape, explicit "lamps dark", Dale driving / Steff passenger, image 9 attached as
style reference for 07.
