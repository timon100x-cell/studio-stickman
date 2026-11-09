"""Reference video breakdown: "paste a video you like" (Nov 8 2026, timon's pick from the OpenMontage review).

timon pastes a video he likes (a YouTube link, a Drive file or an upload). This tool measures HOW it is made, so we can
pitch 3 ORIGINAL stories that borrow the technique (pace, hook, structure, devices) and never the story itself.
The ideas step and its rules are in docs/reference-video.md.

YouTube blocks video downloads from our cloud server, so the pieces come in separately:
  - words:   vidIQ transcript (paste into a .txt; "[0:16] ..." markers) or an .srt/.vtt file,
             or none: then the video's own sound is transcribed here with faster-whisper (word timings, local, free).
  - picture: the video file itself (Drive download or upload). Without it, cuts/shots/sheet are skipped.
  - chapters: optional, the video description with "0:46 Day 1: ..." lines.

Usage:
  python3 -I tools/refvideo.py analyse [--video ref.mp4] [--transcript words.txt] [--chapters desc.txt]
                                       [--title "..."] [--scene 0.2] --out build/ref/<name>
      writes OUT/report.md, OUT/data.json and (with --video) OUT/sheet.jpg (one frame per shot, with time).
  python3 -I tools/refvideo.py compare --ref build/ref/<name>/data.json --script story/<ep>/script.json
      copy guard: lists phrases (4+ words) and rare story words our script shares with the reference.
  python3 -I tools/refvideo.py selftest
"""
import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

STOP = set("""a an the and or but so if then than that this these those it its it's is are was were be been being am
to of in on at by for from with without into onto over under up down out off again once here there when where why how
all any both each few more most other some such no nor not only own same too very can will just don't do does did
you your yours you're you've i me my we our us he him his she her they them their what which who whom one two three
has have had having would could should may might must shall let get got go goes going come comes like now still even
about after before back away through every nothing something someone anyone thing things time day days night first last says said next around""".split())
FONT_DIRS = ("/usr/share/fonts/truetype/dejavu", "/usr/share/fonts/dejavu", "/usr/share/fonts/TTF")


def font(size, bold=False):
    from PIL import ImageFont  # only the picture sheet needs Pillow (CI runs the selftest without it)
    name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    for d in FONT_DIRS:
        if (Path(d) / name).exists():
            return ImageFont.truetype(str(Path(d) / name), size)
    return ImageFont.load_default()


def clock(t):
    t = int(round(t))
    return f"{t // 60}:{t % 60:02d}"


def parse_time(s):
    parts = [float(p.replace(",", ".")) for p in s.split(":")]
    out = 0.0
    for p in parts:
        out = out * 60 + p
    return out


# ---------- words ----------
def read_transcript(path):
    """[(start_seconds, text)] chunks from a vidIQ "[m:ss] text" paste, an .srt or a .vtt file."""
    raw = Path(path).read_text(encoding="utf-8", errors="replace")
    if raw.lstrip().startswith("{"):  # a saved vidIQ JSON answer
        raw = json.loads(raw).get("transcription", "")
    chunks = []
    marks = list(re.finditer(r"\[(\d+:\d{2}(?::\d{2})?)\]", raw))
    if marks:
        for k, m in enumerate(marks):
            end = marks[k + 1].start() if k + 1 < len(marks) else len(raw)
            chunks.append((parse_time(m.group(1)), raw[m.end():end]))
    else:  # srt / vtt: "00:00:01,000 --> 00:00:04,000" then text lines
        cue = re.compile(r"(\d+:\d{2}:\d{2}[.,]\d+|\d+:\d{2}[.,]\d+)\s*-->\s*\S+[^\n]*\n(.*?)(?:\n\s*\n|\Z)", re.S)
        for m in cue.finditer(raw):
            chunks.append((parse_time(m.group(1)), re.sub(r"<[^>]+>", "", m.group(2))))
        if not chunks:
            chunks = [(0.0, raw)]
    out = []
    for t, text in chunks:
        text = re.sub(r"\[[a-z ]+\]", " ", text)  # [screaming], [music] sound tags
        text = re.sub(r"\s+", " ", text).strip()
        if text:
            out.append((t, text))
    return out


def whisper_chunks(video):
    from faster_whisper import WhisperModel  # Hugging Face model, already OK'd
    model = WhisperModel("small.en", device="cpu", compute_type="int8")
    import numpy as np  # decode with ffmpeg ourselves (some PyAV versions break faster-whisper's own decoder)
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(video), "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le",
                          "-"], capture_output=True, check=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
    segs, _ = model.transcribe(audio, vad_filter=True)
    return [(s.start, s.text.strip()) for s in segs if s.text.strip()]


def sentences(chunks):
    """[(approx_time, sentence)]; the time is that of the chunk the sentence starts in."""
    out, buf, t0 = [], "", None
    for t, text in chunks:
        for piece in re.split(r"(?<=[.!?])\s+", text):
            if not piece:
                continue
            if t0 is None:
                t0 = t
            buf = f"{buf} {piece}".strip()
            if re.search(r"[.!?][\"')\]]*$", piece):
                out.append((t0, buf))
                buf, t0 = "", None
    if buf:
        out.append((t0 or 0.0, buf))
    return out


def words_of(text):
    return re.findall(r"[a-zA-Z][a-zA-Z'-]*|\d+(?:[.,]\d+)?", text)


NUM_WORDS = set("two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred "
                "thousand half dozen".split())


def has_number(s):
    return bool(re.search(r"\d", s)) or any(w.lower() in NUM_WORDS for w in words_of(s))


def word_stats(sents, duration):
    allw = [w for _, s in sents for w in words_of(s)]
    lw = [w.lower() for w in allw]
    n = len(allw) or 1
    lens = [len(words_of(s)) for _, s in sents] or [0]
    person = {"you/your": sum(w in ("you", "your", "yours", "you're", "yourself") for w in lw),
              "i/my/we": sum(w in ("i", "my", "me", "we", "our", "us", "i'm") for w in lw),
              "he/she/they": sum(w in ("he", "she", "they", "his", "her", "their", "him", "them") for w in lw)}
    past = sum(w.endswith("ed") or w in ("was", "were", "had", "did", "said", "went", "saw") for w in lw)
    present = sum(w in ("is", "are", "am", "has", "have", "do", "does", "says", "goes", "sees") for w in lw)
    openers = Counter(" ".join(words_of(s)[:2]).lower() for _, s in sents if len(words_of(s)) >= 2)
    numbers = [(t, s) for t, s in sents if has_number(s)]
    minutes = max(duration / 60, 1e-6)
    per_min = Counter(int(t // 60) for t, s in sents for _ in words_of(s))
    content = Counter(w for w in lw if w not in STOP and w not in NUM_WORDS and len(w) > 3 and not w.isdigit())
    tri = Counter(g for _, s in sents for g in grams([x.lower() for x in words_of(s)], 3)
                  if sum(t not in STOP for t in g.split()) >= 1)
    return {
        "words": len(allw), "sentences": len(sents),
        "wpm": round(len(allw) / minutes, 1),
        "wpm_by_minute": {f"{m}:00": c for m, c in sorted(per_min.items())},
        "sentence_words_avg": round(sum(lens) / len(lens), 1),
        "short_sentences_pct": round(100 * sum(x <= 5 for x in lens) / len(lens)),
        "long_sentences_pct": round(100 * sum(x >= 15 for x in lens) / len(lens)),
        "person_per_100_words": {k: round(100 * v / n, 1) for k, v in person.items()},
        "tense_hint": "present" if present >= past else "past",
        "questions": [s for _, s in sents if s.endswith("?")][:12],
        "number_lines": len(numbers), "number_lines_per_min": round(len(numbers) / minutes, 1),
        "number_examples": [f"{clock(t)} {s}" for t, s in numbers[:10]],
        "repeated_openers": [f"{k} ({v}x)" for k, v in openers.most_common(12) if v >= 3],
        "repeated_phrases": [f"{k} ({v}x)" for k, v in tri.most_common(15) if v >= 3],
        "story_words": [w for w, c in content.most_common(40)],
    }


# ---------- picture ----------
def probe(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=width,height,codec_type",
                          "-of", "json", str(video)], capture_output=True, text=True, check=True).stdout
    d = json.loads(out)
    v = next((s for s in d["streams"] if s.get("codec_type") == "video"), {})
    return float(d["format"]["duration"]), v.get("width"), v.get("height")


def cuts(video, threshold):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-an", "-vf",
                        f"scale=320:-2,select='gt(scene,{threshold})',showinfo", "-f", "null", "-"],
                       capture_output=True, text=True)
    return [float(m.group(1)) for m in re.finditer(r"pts_time:([\d.]+)", p.stderr)]


def still_ratio(video, duration):
    """How much of the time the picture does not move inside a shot (0-100). Stills docu edit = ~100."""
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-an", "-vf",
                        "fps=2,scale=160:-2,format=gray,mpdecimate=hi=512:lo=256:frac=0.5,showinfo", "-f", "null", "-"],
                       capture_output=True, text=True)
    kept = len(re.findall(r"pts_time:", p.stderr))  # frames that differ from the one before
    total = max(int(duration * 2), 1)
    return max(0, round(100 * (1 - kept / total)))


def loudness(video):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-vn", "-af", "ebur128", "-f",
                        "null", "-"], capture_output=True, text=True)
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", p.stderr)
    return float(m[-1]) if m else None


def contact_sheet(video, shots, out, cols=6, tw=320, max_frames=72):
    """One frame from the middle of each shot, with its number and start time."""
    from PIL import Image, ImageDraw
    pick = shots if len(shots) <= max_frames else [shots[round(i * (len(shots) - 1) / (max_frames - 1))]
                                                   for i in range(max_frames)]
    tiles = []
    for i, (a, b) in pick:
        tmp = out.parent / f"_f{i:03d}.jpg"
        subprocess.run(["ffmpeg", "-y", "-v", "fatal", "-ss", f"{(a + b) / 2:.2f}", "-i", str(video), "-frames:v",
                        "1", "-vf", f"scale={tw}:-2", str(tmp)], check=True)
        im = Image.open(tmp).convert("RGB")
        tmp.unlink()
        tiles.append((i, a, b, im))
    th = max(t[3].height for t in tiles)
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw, rows * (th + 26)), (20, 20, 20))
    d = ImageDraw.Draw(sheet)
    f = font(15, bold=True)
    for k, (i, a, b, im) in enumerate(tiles):
        x, y = (k % cols) * tw, (k // cols) * (th + 26)
        sheet.paste(im, (x, y))
        d.text((x + 6, y + th + 4), f"#{i}  {clock(a)}  ({b - a:.1f}s)", fill=(235, 235, 235), font=f)
    sheet.save(out, quality=85)
    return len(tiles)


# ---------- chapters ----------
def read_chapters(path, duration):
    rows = []
    for line in Path(path).read_text(encoding="utf-8", errors="replace").splitlines():
        m = re.match(r"\s*(\d+:\d{2}(?::\d{2})?)\s+[-–]?\s*(.+)", line)
        if m:
            rows.append((parse_time(m.group(1)), m.group(2).strip()))
    out = []
    for k, (t, name) in enumerate(rows):
        end = rows[k + 1][0] if k + 1 < len(rows) else duration
        out.append({"start": clock(t), "seconds": round(end - t), "name": name})
    return out


# ---------- report ----------
def analyse(a):
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    data = {"title": a.title or (Path(a.video).stem if a.video else Path(a.transcript).stem)}
    duration = None
    if a.video:
        duration, w, h = probe(a.video)
        data["video"] = {"duration": round(duration, 1), "size": f"{w}x{h}",
                         "shape": "vertical (Short)" if h and w and h > w else "16:9 (long-form)" if w else "?"}
    chunks = read_transcript(a.transcript) if a.transcript else whisper_chunks(a.video) if a.video else []
    if not chunks:
        sys.exit("need --transcript and/or --video")
    sents = sentences(chunks)
    if duration is None:  # no video: guess the length from the last chunk + its words at ~150 wpm
        duration = chunks[-1][0] + len(words_of(chunks[-1][1])) / 2.5
    data["duration"] = round(duration, 1)
    data["words"] = word_stats(sents, duration)
    data["hook"] = [f"{clock(t)} {s}" for t, s in sents if t <= 12][:6] or [s for _, s in sents[:4]]
    data["ending"] = [s for _, s in sents[-5:]]
    data["sentences"] = [[round(t, 1), s] for t, s in sents]
    if a.chapters:
        data["chapters"] = read_chapters(a.chapters, duration)
    if a.video:
        c = cuts(a.video, a.scene)
        edges = [0.0] + c + [duration]
        shots = [(i + 1, edges[i], edges[i + 1]) for i in range(len(edges) - 1) if edges[i + 1] - edges[i] > 0.2]
        lens = sorted(b - s for _, s, b in shots)
        data["picture"] = {
            "shots": len(shots), "shot_seconds_avg": round(duration / max(len(shots), 1), 1),
            "shot_seconds_median": round(lens[len(lens) // 2], 1) if lens else None,
            "shots_per_min": round(len(shots) / (duration / 60), 1),
            "longest_shots": [f"#{i} {clock(s)} {b - s:.1f}s" for i, s, b in sorted(shots, key=lambda x: x[1] - x[2])[:5]],
            "still_pct": still_ratio(a.video, duration),
            "loudness_lufs": loudness(a.video),
            "scene_threshold": a.scene,
        }
        data["picture"]["sheet_frames"] = contact_sheet(a.video, [(i, (s, b)) for i, s, b in shots], out / "sheet.jpg")
        # which sentence plays under which shot (first 40 shots), to see "one picture per sentence" or not
        data["picture"]["sentences_per_shot"] = round(len(sents) / max(len(shots), 1), 2)
    (out / "data.json").write_text(json.dumps(data, indent=1, ensure_ascii=False))
    (out / "report.md").write_text(report_md(data))
    print((out / "report.md").read_text())


def report_md(d):
    w, L = d["words"], []
    L += [f"# Reference breakdown: {d['title']}", "",
          "What we may borrow: pace, hook shape, structure, devices, picture rhythm. What we never borrow: its story,",
          "characters, places, set pieces, lines or look details (see docs/reference-video.md).", "",
          "## Numbers", "",
          f"- Length {clock(d['duration'])}, {w['words']} words, **{w['wpm']} words a minute**, {w['sentences']} sentences",
          f"- Sentences: {w['sentence_words_avg']} words on average; {w['short_sentences_pct']}% short (5 words or less), "
          f"{w['long_sentences_pct']}% long (15+)",
          f"- Voice: per 100 words you/your {w['person_per_100_words']['you/your']}, I/we {w['person_per_100_words']['i/my/we']}, "
          f"he/she/they {w['person_per_100_words']['he/she/they']}; tense looks {w['tense_hint']}",
          f"- Lines with a number in them: {w['number_lines']} ({w['number_lines_per_min']} a minute)"]
    if "video" in d:
        p = d["picture"]
        L += [f"- Picture: {d['video']['size']} {d['video']['shape']}; **{p['shots']} shots**, one every "
              f"{p['shot_seconds_avg']} s (median {p['shot_seconds_median']} s), {p['shots_per_min']} a minute; "
              f"{p['sentences_per_shot']} sentences per shot",
              f"- Picture standing still: {p['still_pct']}% of the time (100 = still images, 0 = always moving)",
              f"- Loudness {p['loudness_lufs']} LUFS (ours: -14)",
              f"- Longest shots: {', '.join(p['longest_shots'])}"]
    L += ["", "## Pace by minute (words)", "", " | ".join(f"{k} {v}" for k, v in w["wpm_by_minute"].items())]
    L += ["", "## Hook (first ~12 s)", ""] + [f"> {s}" for s in d["hook"]]
    if d.get("chapters"):
        L += ["", "## Structure (chapters)", ""] + [f"- {c['start']} ({c['seconds']} s) {c['name']}" for c in d["chapters"]]
    L += ["", "## Devices it repeats (used 3+ times)", "",
          "Sentence openers: " + (", ".join(w["repeated_openers"]) or "none"),
          "", "Phrases: " + (", ".join(w["repeated_phrases"]) or "none")]
    L += ["", "## Number lines (survival facts and counts)", ""] + [f"- {x}" for x in w["number_examples"]]
    if w["questions"]:
        L += ["", "## Questions it asks", ""] + [f"- {q}" for q in w["questions"]]
    L += ["", "## Ending (last 5 sentences)", ""] + [f"> {s}" for s in d["ending"]]
    L += ["", "## Its story words (do NOT reuse these as our set pieces)", "", ", ".join(w["story_words"])]
    if "video" in d:
        L += ["", "Picture sheet: `sheet.jpg` (one frame per shot, # = shot number, start time, length)."]
    return "\n".join(L) + "\n"


# ---------- copy guard ----------
def script_text(path):
    d = json.loads(Path(path).read_text())
    lines = d.get("lines", d if isinstance(d, list) else [])
    return " ".join((ln.get("say") or ln.get("caption") or "") for ln in lines)


def grams(words, n):
    return {" ".join(words[i:i + n]) for i in range(len(words) - n + 1)}


def compare(a):
    ref = json.loads(Path(a.ref).read_text())
    ref_text = " ".join(s for _, s in ref["sentences"])
    ours = script_text(a.script)
    rw = [x.lower() for x in words_of(ref_text)]
    ow = [x.lower() for x in words_of(ours)]
    shared = sorted(g for g in grams(ow, 4) & grams(rw, 4) if sum(t not in STOP for t in g.split()) >= 2)
    ref_story = set(ref["words"]["story_words"])
    rare = sorted(ref_story & {x for x in ow if x not in STOP and len(x) > 3})
    print(f"# Copy guard: {Path(a.script)} vs {ref['title']}\n")
    print(f"Shared 4-word phrases ({len(shared)}):" + ("".join(f"\n- {g}" for g in shared) or " none"))
    print(f"\nTheir story words we also use ({len(rare)}): {', '.join(rare) or 'none'}")
    verdict = "FAIL" if len(shared) > 3 else "WARN" if shared or len(rare) > 12 else "ok"
    print(f"\n{verdict}: " + {"FAIL": "rewrite the shared phrases; this reads like a copy.",
                               "WARN": "check each one; common words are fine, their set pieces are not.",
                               "ok": "no copied phrases found."}[verdict])
    return 1 if verdict == "FAIL" else 0


def selftest():
    import tempfile
    t = "[0:00] You live up high. At 9:40 the phones scream. [screaming] Stay inside.\n[0:16] You count 11 cans. Is it enough?"
    with tempfile.TemporaryDirectory() as tmp:
        p = Path(tmp) / "t.txt"
        p.write_text(t)
        ch = read_transcript(p)
        assert ch[1][0] == 16 and "[screaming]" not in ch[0][1], ch
        s = sentences(ch)
        assert len(s) == 5 and s[3][0] == 16, s
        ws = word_stats(s, 30)
        assert ws["number_lines"] == 2 and ws["questions"] == ["Is it enough?"], ws
        srt = Path(tmp) / "t.srt"
        srt.write_text("1\n00:00:01,000 --> 00:00:03,000\nHello there.\n\n2\n00:01:02,500 --> 00:01:04,000\nBye now.\n")
        assert [round(x) for x, _ in read_transcript(srt)] == [1, 62]
        ref = Path(tmp) / "ref.json"
        ref.write_text(json.dumps({"title": "t", "sentences": [[0, "You push the couch against the door."]],
                                   "words": {"story_words": ["couch"]}}))
        sc = Path(tmp) / "script.json"
        sc.write_text(json.dumps({"lines": [{"say": "You push the couch against the door again."}]}))
        assert compare(argparse.Namespace(ref=ref, script=sc)) == 1  # one copied sentence must FAIL
    print("selftest ok")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    an = sub.add_parser("analyse")
    an.add_argument("--video")
    an.add_argument("--transcript")
    an.add_argument("--chapters")
    an.add_argument("--title")
    an.add_argument("--scene", type=float, default=0.2, help="cut sensitivity (lower = more cuts found)")
    an.add_argument("--out", required=True)
    cp = sub.add_parser("compare")
    cp.add_argument("--ref", required=True)
    cp.add_argument("--script", required=True)
    sub.add_parser("selftest")
    a = ap.parse_args()
    if a.cmd == "analyse":
        analyse(a)
    elif a.cmd == "compare":
        sys.exit(compare(a))
    else:
        selftest()


if __name__ == "__main__":
    main()
