# Paste a video you like (reference breakdown)

timon's pick from the OpenMontage review (Nov 8 2026). He sends a video he likes; we measure how it is made and pitch
**3 original stories** that use the same technique. Our own code (no OpenMontage code, its licence is AGPL).

## 1. Get the pieces

YouTube blocks video downloads from our cloud server, so:

| Piece | How | Needed? |
|---|---|---|
| Words | vidIQ `vidiq_video_transcript` (5 credits), saved as a .txt with its `[m:ss]` markers. Or an .srt/.vtt. | yes, unless the video file is there (then faster-whisper hears it locally) |
| Picture | The video file: timon drops it in Drive or uploads it here. Drive download: `https://drive.usercontent.google.com/download?id=<id>&export=download&confirm=t` | for cuts, shot length, picture sheet |
| Chapters | The video description ("0:46 Day 1: ...", via vidIQ search or `vidiq_get_videos_by_ids`) | optional, gives the structure |

Only the hosts already OK'd (vidIQ, Google Drive, Hugging Face). Anything else: ask timon first.

## 2. Measure

```bash
.venv/bin/python -I tools/refvideo.py analyse --video ref.mp4 --transcript words.txt --chapters desc.txt \
    --title "<title> (<channel>)" --out build/ref/<name>
```

`report.md` gives: words a minute (and per minute), sentence length, you/I/he voice, tense, number/fact lines a
minute, hook (first ~12 s), chapter lengths, repeated devices, the ending, the picture rhythm (shots a minute, still
vs moving, loudness) and the reference's own story words. `sheet.jpg` shows one frame per shot. About 30 s for 8 min.
Copy both to `/mnt/project-files/reference-videos/<name>/`.

## 3. Pitch 3 original ideas

For each idea, one short block:
- **Keeps** (technique only): e.g. "158 wpm, one still per sentence, DAY cards, a fact with a number every ~10 s,
  a running 'count' that only goes up, cliffhanger last line".
- **Changes**: our own place, disaster, side characters, set pieces, mystery and ending; Steff's look (cowboy hat,
  black flannel); our sound rules (no stingers).
- Logline (2 sentences), the first 2 seconds (hook), the calm opening that gets interrupted (long-form intro rule),
  3 title ideas (first person, no "N days"), 1 thumbnail idea, rough length and cost (images only; no paid APIs).

Rules:
- Never reuse its story, characters, places, set pieces, lines, or a look detail (the yellow beanie). The
  "story words" list in the report is a do-not-borrow list for set pieces.
- Each of the 3 ideas must differ from the others in place AND threat, and fit our formats (Short or docu long-form).
- Check against saved ideas in project memory first, so we don't pitch something timon already parked or dropped.

## 4. Copy guard (once a script exists)

```bash
.venv/bin/python -I tools/refvideo.py compare --ref build/ref/<name>/data.json --script story/<ep>/script.json
```
FAIL (4+ shared 4-word phrases) = rewrite those lines before the script gate. WARN = check each one.
Run it with the other script-gate checks whenever a story was built from a reference.
