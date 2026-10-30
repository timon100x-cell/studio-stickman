# THE LAST TRAIN — Day 1, v2 (new hook)

Rewrite of the rendered Day 1 (`story/script.json` on branch `claude/project-thread-eubh99`). Same plot,
same shots, same 166 words (~75 s). What changes:

1. **Hook = the strangest thing, at 0 s.** Old: "Imagine you fall asleep on the last train home." (setup,
   nothing wrong for ~14 s). New: "Imagine you wake up on the last train home, and something outside is
   running alongside it." The first frame is the window shot with the figure pacing the train.
2. **The first warning arrives at ~4 s** and explains the hook ("Don't look out the windows."), and you
   act on it right away (stare at the floor).
3. **No "Rule number one/two/three".** The driver's voice just says each warning. It sounds less like
   every other rules channel, and the project instructions ask us to avoid numbered rule lists.
4. **Slower turn:** a new beat "You don't move." in the dark before the lights come back.
5. **The choice costs both ways:** "Do you get off at a station that doesn't exist? Or stay on, next to her?"

| t | Beat | Open question | Shot |
|---|------|---------------|------|
| 0–5 s | Hook: something running alongside the train | What is it? | `window_pace` (moved to the opener) |
| 5–9 s | Intercom: "Don't look out the windows." You stare at the floor | Who's talking? | `intercom`, `stare_floor` |
| 9–12 s | 11:47 PM, the car is empty | Where is everyone? | `empty_car` with the time on screen |
| 12–16 s | Driver: "Don't let anyone sit next to you." | Why? | `intercom_text` |
| 16–33 s | Doors open, a woman walks past every seat, stops at you. You drop your bag on the seat. She doesn't blink | What does she want? | `doors_open` → `face_close` |
| 33–37 s | Intercom: "When the lights go out, don't move." | Can you keep both? | `intercom` |
| 37–52 s | **Turn:** 11:53 blackout, seat creaks, bag pushed off, you don't move, lights back: she's sitting next to you | — | `lights_out`, `dark_creak`, `bag_fall`, new `dark_hold`, `lights_back`, `twist` |
| 52–64 s | Phone: next station isn't on the map. 11:59, doors open | Where are you? | `phone_map`, `doors_final` |
| 64–75 s | **Get off at a station that doesn't exist, or stay on next to her?** + end card | Both cost | `choice`, `endcard` |

**Film changes for the shots gate:** reorder the opening shots, change the intercom ticker text (no rule
numbers), retire the three rule-sticker shots, add `dark_hold` (black screen, breathing). Days 2-6 mention
"Rule 4" etc. and need the same small wording fix before they're rendered.

## Storytelling checklist
1. Turn: keeping "don't move" let her sit next to you; at 37–52 s, in the last third. ✔
2. First line is wrong, first frame shows it (figure outside the window). ✔
3. First wrong detail at 0 s. ✔
4. But/therefore: something outside, **therefore** the warning, **therefore** you stare down; empty car **but** don't let anyone sit; a woman comes **therefore** the bag; lights out **but** don't move, **therefore** she sits. ✔
5. Open question at every point (see column). ✔
6. You act: stare at the floor, drop the bag, hold still. The woman wants the seat. ✔
7. Escalation: something outside (odd) → she ignores every seat for yours (wrong) → she's beside you in the dark (active). ✔
8. No vouching. ✔
9. No banned words. ✔
10. Turn has the most lines in a row (L13–L18, six short lines). ✔
11. Both choices cost; last image before the question: doors open on a station that doesn't exist. ✔
12. 166 words, about 75 s like the old version. ✔
13. Nothing borrowed from MrBallen. ✔
