# Wind turbine: image check 2 (Nov 6, 18:50)

## What happened
The bot did not render the fixed prompts. For every name it had done before (01, 03, 04, 07, 08, 11, 13, 17, 19,
22-26, 28, 30, 31, 33, 40, 44, 51, 55-58) it put the OLD image back in renders, pixel for pixel identical.
50 (also done before) was never re-rendered. New names (62, 68, 69, 81, 89 and the first-time prompts) did render fresh.
**Fix:** re-uploaded the fixes as `wt-NN-name_v2.txt` (new names), 28 files = round A. Round 2 edits were taken back
out of the prompts folder so they can't build on old pictures.

## Good (kept in renders)
00a 00b 02 05 06 09 10 12 15 16 20 21 35 38 41 42 45 47 48 49 52 53
62 65 68 69 70 72 74 78 79 82 83 84 88

## New renders that were wrong (removed, fixed prompt in round A)
| # | Problem | Fix |
|---|---|---|
| 59 | Nora standing at a tower with binoculars; should be the empty base seen through binoculars | redo as edit of the new 55 (round B) |
| 63 | Driver wears a brown cowboy hat (Steff's hat); Nora's truck is white like Dale's | tiny dark red truck far away, no driver visible |
| 66 | A tiny Steff sits on top of the turbine | empty field + one turbine, no name |
| 67 | Steff sits on the nacelle | view straight up from the ground at the turning blades |
| 71 | Same as 59 | edit of the new 55 (round B) |
| 81 | We look out of a windshield at another truck | binoculars on the ditched truck, hat behind its windshield |
| 89 | Lily has braids; in 82-84 she has loose hair | loose black hair, matches 82-84 |

Small, kept: 88 shows the truck right at the tower base (story: ~300 m away). 82-84 the truck sits in a muddy
field rut, so 80 is now an edit of 82 with nobody on the roof (same place).

## Round A in Drive now (28)
01 03 04 07 08 11 13 17 19 22 23 24 25 26 28 30 31 33 40 44 50 55 63 66 67 80 81 89

## Round B after round A is checked (28 edits)
14 18 27 29 32 34 36 37 39 43 46 51 54 56 57 58 59 60 61 64 71 73 75 76 77 85 86 87

Sizes: still 1280x720 for every image. Upscale at import unless the bot can save 1080p.
