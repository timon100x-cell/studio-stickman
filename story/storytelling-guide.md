# Storytelling guide: writing a Steff short

For the Gallow Creek series: second-person ("Imagine you..."), about 60-70 s, roughly 160-175 spoken words
(about 150 per minute at speed 0.96), one choice at the end. Read this before writing `beats.md` and
`script.json` for a new day, and run the checklist at the bottom before the script gate.

Researched 2026-10-30. Sources are listed at the end. We borrow **techniques** from MrBallen and other
storytellers, never their stories, cases or catchphrases.

---

## 1. Know the turn before you write a word
Matthew Dicks (Storyworthy, Moth champion): every story exists for one short moment where something
changes, and you have to know that moment before you start. MrBallen says the same from the other side:
he only tells stories that "turn on a dime", and "if it doesn't have the ability to do that, it doesn't
really matter if it's strange, dark, or mysterious."

- Write the turn first, in one sentence: *"The fire flares the moment something moves in the trees, so
  someone is feeding it."* Everything else in the script exists to make that line land.
- One turn per episode. Two half-turns feel like a list.
- **Start with the opposite of the turn.** If the turn is "the fire isn't empty", open with how safe and
  lucky the fire looks. Dicks: open on the reverse of your ending so the change is visible.

## 2. The hook: the strangest true thing, in under 3 seconds
Shorts are judged in the first 2-3 s; a strong moment buried at 15-20 s loses most viewers.

- Lead with the **wrongness**, not the setup. "Imagine you go elk hunting" is setup. "Imagine you find a
  campfire still burning, three days from any road, with no footprints around it" is a question.
- The hook is a **question the viewer can't stop asking** (who lit it?) plus one concrete image the first
  frame can show with the sound off.
- **Keep the promise.** Whatever the hook teases must appear in the episode. A hook that lies kills
  completion.
- MrBallen style, adapted: after the hook, ground it in one breath: place and time. "Gallow Creek,
  Montana. October." That is his "on this date, in this place" opener, which makes the strange part feel
  reported, not invented.

## 3. Cut the walk to the story
Dicks: "I have never added something to a story that was not already in the story." Good stories are
made by removing and compressing.

- **Start in motion.** Introduce people while they do something, not as a list of facts.
- Every line before the first wrong detail is a tax. Aim to show the first wrong detail by **~8 s**.
- **Show, don't vouch.** "Wade knows these woods better than anyone" is the narrator vouching. "Wade has
  hunted this valley since he was twelve, without a map" is a fact the viewer believes.
- Merge time: if two beats can happen at once ("at dusk you find a clearing" + "there is a fire"), merge them.

## 4. Chain beats with "but" and "therefore", never "and then"
Trey Parker and Matt Stone's rule: if your beats connect with "and then", you have a list. Connect them
with "but" (complication) or "therefore" (consequence).

> The coals are warm, **but** there are no footprints. Wade says a hunter left it, **but** how did they
> leave? **Therefore** you check grandpa's almanac. It says don't sit by it, **but** Wade is already
> sitting there...

Test each line of a draft: if you can only join it to the line before with "and then", cut or rewrite it.

## 5. Stakes: what does "you" lose?
Dicks asks one question at every point: *is my audience wondering about something right now?*

- Each beat should open a small question and the next beat should answer it **while opening a new one**
  (the open-question column in `beats.md`). Never leave the viewer with zero open questions for more
  than ~5 s.
- **The backpack** (Dicks): tell the viewer the plan, or the rule, *before* it's tested, so they worry
  in advance. Plant grandpa's almanac early so its warning is something we've been carrying, not a note
  that appears when the plot needs it.
- **Suspense beats surprise** (Hitchcock's bomb under the table): let the viewer know more than the
  people on screen. If we know the almanac says "don't sit by it", every shot of Wade near the fire is
  tense. A sudden jump scare is only scary for a second.
- People raise stakes more than monsters. The strongest choices in the niche are about a person
  (competitor research: Stickman Extinction's best days). Make Wade's fate part of the choice.

## 6. Characters want something
- Give every person on screen a **want** that pulls against yours. Wade wants the fire because he's
  freezing, his boots are wet, and he's tired of you being scared. Now "We stay" is sympathetic, and wrong.
- **"You" must act.** At least one beat per episode where you *do* something (touch the coals, check the
  tracks, open the almanac), not just notice things.
- Keep recurring people consistent and give each one tell: Wade laughs things off; when Wade stops
  laughing, that is the scare.

## 7. Horror craft: one wrong detail at a time
- **Normal first, then break the pattern.** Establish how something should be (snow takes tracks: show
  your own tracks), then show where it doesn't hold (a perfect ring with none).
- **Rule of three, escalating:** odd (still warm), impossible (no footprints), active (it flares when
  something moves). Each wrong detail must be worse than the last.
- **Understate.** State impossible facts flatly. Calm is more believable than "terrifying". Never tell
  the viewer to be scared; never use "creepy", "scary", "terrifying", "eerie".
- **Keep the threat ambiguous.** MrBallen keeps the bad thing "ambiguous" and puts us "in the POV of the
  normal people". Never show or name the thing. Show what it does to the world (the fire, a sound, a
  missing boot).
- **Sound is a character.** Build scares around one specific sound (a branch snapping, a name called,
  knocking in a rhythm) and key it in `sound.json`. Silence before it is part of the scare.
- **True-feeling specifics.** Brand-free but exact: ten below, an orange cap, a glove held over coals,
  breath in the air, the gun oil smell. One per beat is enough.

## 8. Sentence rhythm for the voice
The voice is a TTS engine, so rhythm has to be written into the words.

- **Long line, then a short one.** "The snow around it is smooth and blue and perfect. Not one footprint."
  The short line does the work.
- **Fragments for the hits.** "Still warm." "Not one footprint." "He doesn't answer."
- **Slow down at the turn** (Dicks's hourglass). Spend more words and more seconds on the turn than on
  anything else; race through the walk to get there. In practice: two or three short lines in a row on
  the key moment, each with its own shot.
- **Pauses are cuts.** MrBallen uses silence on purpose. We get it from a new line + new shot, or a `...`
  in `say` if the engine respects it. Put a pause **after** a key detail, so the viewer forms the
  question before we answer it.
- **End the reveal lower, not louder.** The last line of a reveal is quiet and plain.
- Read every line aloud at 150 wpm. If you trip, the TTS will too.

## 9. Narrator voice: the friend at the campfire
MrBallen's whole delivery is "a friend telling you a compelling story": plain words, no performance,
complete commitment ("Even if it's a bad story, I'll tell it with all the enthusiasm"). For Steff:

- Plain, everyday words. No "eldritch", no "unspeakable".
- Present tense, second person, all the way through ("You find", never "You found").
- The narrator never jokes about the scare and never winks. Commitment makes it believable.
- **Simple structure, five or six points** (his own rule). If a day needs more than six beats to explain,
  it's two days.

## 10. The ending: choice as the cliffhanger
MrBallen holds the payoff to the very end. Our "payoff" is the choice, so:

- The choice comes **out of the turn**, a beat or two after it. No new information after the question.
- **Both options cost something.** If one option is obviously right, nobody comments. "Stay by the fire
  the almanac warned you about, or drag Wade into the dark at ten below?"
- Make one side about a **person** when you can (stay with Wade / leave Wade).
- The last spoken word before the question should be the scariest image, not housekeeping.
- Keep the end card identical every day ("Comment below. Follow for Day N.") so it reads as ritual.

## 11. Serial rules (each day of a series)
- **Open on yesterday's vote** in the first 3-4 s, as a consequence, not a recap: "You stayed. At 3 AM,
  the fire is still burning, and nobody fed it." The vote result *is* the hook.
- One new wrong thing per day, and **pay off one plant** from an earlier day.
- Recurring plants (the almanac, Wade's fixation, the fire) are breadcrumbs: show them, don't explain
  them. Explanation is for Day 5-6.
- Never let the thing win or lose completely before the final day.

## 12. Shots that pull the viewer in (Nov 8 2026)
Picture order matters as much as the words. Full research with examples: the "Immersive storytelling guide for
Steff videos" doc (Nov 8), camera table in `slides/PROMPTING.md` ("Camera angles").

- **Pick the angle by what the sentence is about:** the place (wide), an action (hands), a feeling (face), an
  object (object close-up). Never two shots of the same size in a row: wide to close always reads as fresh.
- **Through Steff's eyes (POV):** the picture shows what Steff sees, as if the viewer is Steff (his hands on the
  door, the view through the peephole). Use it on the big moments where it fits, not in every scene; every video
  should have several. It fits "you" narration best.
- **Event, then reaction:** on the big moments, the thing (glass cracks), then a close-up of Steff's face reacting.
  Not every scene needs one; every video should have some.
- **Plant objects in the picture:** the first time a story object appears (keys, radio, pin) it gets its own
  close-up, so the payoff later feels earned.
- **Keep the viewer oriented:** a map card when we first enter the place and whenever Steff plans a move.
- **Problems open and close on a card:** a problem card ("PROBLEM: WATER") at the start, a gauge or fact card at the fix.
- **Rhythm:** about 3-4 s per picture in calm, split sentences (`cuts`) so pictures change every 1.5-2 s in danger.
- **New place = wide first; known place = straight to the detail; scares start close and go wide to reveal.**
- **End every scene on a question** and every part on a cliffhanger shot (small wrong detail, one beat of black, reveal).

---

## Pre-gate checklist (run on every script before showing it)
1. Can I write the turn in one sentence? Is it **in the last third** of the video?
2. Does the first line contain something **wrong**, not just a setup? Does the first frame show it?
3. Is the first wrong detail visible by ~8 s?
4. Read the beats with "but / therefore" between them: any "and then"?
5. Is there an open question at every point? (Check the open-question column.)
6. Did "you" **do** something? Does every other person want something?
7. Do the wrong details escalate (odd, impossible, active)?
8. Any line that vouches ("knows the woods better than anyone") instead of showing?
9. Any banned words (creepy, scary, terrifying, eerie, suddenly)? "Suddenly" never helps: a cut is sudden.
10. Does the turn get the most lines in a row? Are there short lines after long ones?
11. Do both choices cost something? Is the last image before the question the scariest one?
12. 160-175 words? Read aloud at 150 wpm: does it land in ~65 s?
13. Nothing borrowed from a MrBallen story (cases, names, plots, his intro line).

**Tool pass** (installed tools, see `.claude/skills/README.md`; this guide wins where they disagree):

14. `python3 -I tools/slopcheck.py story/<episode>/script.json` scores 60+; fix or explain every flag.
15. `humanizer` skill on the spoken lines: rewrite any line it flags as AI-sounding, keep the meaning.
16. `beta-reader-panel` skill on the script: where does a viewer get bored or lost? Fix the first such spot.
17. Series episodes: check against the earlier days' scripts with `series-continuity` / `continuity-editor`
    (no broken facts, every promise from earlier days still open or paid off).

**Shot pass** (long-form and Shorts, on `shots.json` at the script gate):

18. Every shot has a `"camera"`; no two shots in a row have the same size.
19. The video has several POV shots and reaction close-ups, placed on its biggest moments (not needed in every scene).
20. Every story object that pays off later gets its own object close-up the first time it appears.
21. A map card on entering the place and each time Steff plans a move (long-form).
22. Each survival problem opens with a problem card and ends with a gauge or fact card (long-form).
23. Danger scenes split sentences so pictures change every 1.5-2 s; each part ends on a cliffhanger shot.

---

## Sources (accessed 2026-10-30)
- MrBallen on his method: [Boston Globe interview](https://www.bostonglobe.com/2023/06/29/arts/former-us-navy-seal-quincy-turns-true-crime-stories-into-gold-with-mrballen),
  [Shawn Ryan Show transcript](https://singjupost.com/transcript-mrballens-interview-on-shawn-ryan-show-srs-249/),
  ["How to tell stories better than 99% of people" summary](https://summify.io/discover/mrballen-how-to-tell-stories-better-than-99-of-people-do-thi-VxeHnV),
  [Sandboxx profile](https://www.sandboxx.us/news/mrballen-the-former-navy-seal-who-tells-scary-stories-on-youtube/)
- Matthew Dicks, Storyworthy: [Art of Manliness interview](https://www.artofmanliness.com/articles/how-to-tell-better-stories/),
  [Lenny's Newsletter episode](https://lennysnewsletter.com/p/how-to-tell-better-stories-matthew)
- Suspense vs surprise: [Hitchcock and Truffaut (No Film School)](https://nofilmschool.com/alfred-hitchcock-and-francois-truffaut-explain-surprise-vs-suspense)
- Shorts hooks and retention: [Opus Clip, Shorts hook formulas](https://www.opus.pro/blog/youtube-shorts-hook-formulas)
- Horror narration rhythm and pauses: [Typecast, horror narration](https://typecast.ai/learn/horror-narration-scripts-pauses-voice-direction/)
- "But / therefore": Trey Parker and Matt Stone's well-known writing rule (NYU class talk, 2011).
