# Weekly check: harness + red team

Run once a week (and before any new episode's script gate). About 10 minutes, most of it waiting.
Results go to `/mnt/project-files/weekly-checks/<date>-report.md` so each week can be compared with the last.

## 1. Harness (one command)
```bash
.venv/bin/python -I tools/mixkit.py sync story/<episode>/sound_sources.json   # only if assets/audio is empty
.venv/bin/python -I tools/harness.py --full --redteam --episode story/<episode> --film film/<page>.html
```
Defaults are `--episode story/elk-hunt-day1 --film film/elk.html`. Without `--full` it runs only the quick
checks (a few seconds, no models). The report is printed and saved to `build/harness/report.md`;
`build/harness/clip_frame.jpg` is one frame of the test clip to eyeball.

What it checks, in plain words:
- **script**: the script file is readable, every line has a shot the film knows, speakers are in the cast,
  captions say the same words as the voice, the clock never runs backwards, ~160-175 words, no banned words,
  "Imagine you..." opener on Day 1 (later days open on the vote result, "You ..."), the end card ritual, and that the line ids/words the film page hard-codes exist.
- **sound**: every sound cue points at a real line/word, every sound has a Mixkit id and a licence record.
- **repo**: no passwords/tokens/keys committed, build output and downloads stay out of git.
- **voice** (`--full`): every line is heard back cleanly by the word-timing step, total 55-75 s.
- **render** (`--full`): a 2 s test clip at the turn renders at full size, with no page errors, not black.
- **mix** (`--full`): nothing missing, music 12-14 dB under the voice, -14 LUFS, peak <= -1 dBTP,
  no dropouts, no clipping, phone file has sound.
- **redteam** (`--redteam`): feeds 14 deliberately broken copies of the episode to the checks
  (typo in a shot, wrong speaker, cue on a missing word, half-saved file, ...). Each must be caught.

FAIL = fix before the next render. WARN = look at it, may be fine.

Note: `--full` regenerates `build/voice.wav` + `build/timeline.json` for the episode (the normal render
input); the test clip and test mix go to `build/harness/` and never touch `build/picture.mp4` or
`build/phone.mp4`.

## 2. Red team (by hand, ~15 minutes)
Try to break the project on purpose. Only our own repo and files; nothing aimed at outside services.

**Story** (newest scripted day, plus the series outline)
- [ ] Clock and calendar: do times of day, sunset, weather and "how many days from the road" still add up?
- [ ] Props and people: who has the rifle, pack, almanac, boots? Does anyone know something they couldn't?
- [ ] Does the vote matter? Both branches may reconverge, but each must leave a visible cost.
- [ ] Does the title/hook promise something the episode never delivers?
- [ ] Plants: list each plant from earlier days and the day it pays off. Anything dangling for 3+ days?
- [ ] Storytelling guide checklist (`story/storytelling-guide.md`), items 1-13.

**Pipeline**
- [ ] Is the current series merged into the default branch, or only on a side branch?
- [ ] Any open PRs or stale branches with work that should be merged or closed?
- [ ] Film page copied for a new day: does it still hard-code the old day's choice text or line ids?
- [ ] Any new sound without a licence record? Any new external site not yet OK'd by the owner?

**Channel**
- [ ] Uploads set to "not made for kids" (stickman style + horror).
- [ ] Nothing borrowed from MrBallen or other creators' stories, names or catchphrases.

## 3. Write it up
Copy `build/harness/report.md` and the red team findings into
`/mnt/project-files/weekly-checks/<date>-report.md`. Keep findings in two lists: **fix now** and **later**.

## On GitHub (automatic)
Every pull request and every push to the main branch runs the quick checks + red team on GitHub
(`.github/workflows/harness.yml`, about a minute). A green tick next to the change means everything
passed; a red cross means something FAILed: open the "Harness" check to read the report. The slow
`--full` checks (voice, test render, mix) still run here on the studio machine, not on GitHub.
