"""Image-per-shot video maker (the "slides" pipeline, Nov 2026).

Each script line shows the still image for its shot, with a slow zoom or pan (a "Ken Burns" move),
a hard cut on every new shot, word-by-word captions in the middle of the screen, and the narration.
No 3D and no character animation: the look comes from the images (see slides/style.md).

Usage:
  python3 -I slides/render.py --episode story/<ep> --format short|long [--timeline build/timeline.json]
                              [--audio build/voice.wav] [--images build/slides/<ep>/images] [--fake-timing]
                              [--from 0 --to 15]
Output: build/slides/<ep>/<format>.mp4  (Shorts 1080x1920, long-form 1920x1080, 30 fps)

--fake-timing makes rough word times from the script (no voice needed), for quick picture tests.
A shot with no image yet shows a grey card with the shot name, so missing images are obvious.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FPS = 30
SIZES = {"short": (1080, 1920), "long": (1920, 1080)}
MOVES = ["in", "pan_r", "out", "pan_l", "in_up", "pan_d"]  # cycled so consecutive shots move differently


def fake_timeline(script):
    t, lines = 0.6, []
    for ln in script["lines"]:
        t += ln.get("gap", 0.3)
        words, start = [], t
        for w in ln.get("caption", ln["say"]).split():
            d = 0.12 + 0.045 * len(re.sub(r"\W", "", w))
            words.append({"text": w, "start": round(t, 3), "end": round(t + d, 3),
                          "key": re.sub(r"[^\w']", "", w).lower() in [k.lower() for k in ln.get("keys", [])]})
            t += d + 0.04
        lines.append({**ln, "start": round(start, 3), "end": round(t, 3), "words": words})
    return {**{k: script[k] for k in ("title", "choice") if k in script}, "duration": round(t + 2.5, 3), "lines": lines}


def find_image(images, shot):
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        p = images / f"{shot}{ext}"
        if p.exists():
            return p
    return None


def placeholder(path, shot, size):
    w, h = size
    txt = shot.replace("'", "").replace(":", " ")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=0x444448:s={w}x{h}", "-frames:v", "1",
                    "-vf", f"drawtext=text='MISSING IMAGE\\: {txt}':fontcolor=white:fontsize={w // 22}:x=(w-tw)/2:y=(h-th)/2",
                    str(path)], check=True)


def segment(img, out, dur, size, move):
    """One shot: the image fills the frame (cropped to fit) and slowly moves for `dur` seconds."""
    w, h = size
    n = max(1, round(dur * FPS))
    z = {"in": "1.0+0.10*on/{n}", "out": "1.10-0.10*on/{n}", "in_up": "1.0+0.12*on/{n}"}.get(move, "1.10").format(n=n)
    cx, cy = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    x = {"pan_r": f"(iw-iw/zoom)*on/{n}", "pan_l": f"(iw-iw/zoom)*(1-on/{n})"}.get(move, cx)
    y = {"in_up": f"(ih-ih/zoom)*(0.5-0.3*on/{n})", "pan_d": f"(ih-ih/zoom)*on/{n}"}.get(move, cy)
    # scale to cover the frame at 2x first, so the slow move doesn't wobble
    vf = (f"scale={2 * w}:{2 * h}:force_original_aspect_ratio=increase,crop={2 * w}:{2 * h},"
          f"zoompan=z='{z}':x='{x}':y='{y}':d={n}:s={w}x{h}:fps={FPS},setsar=1,format=yuv420p")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(img), "-vf", vf, "-frames:v", str(n),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", str(out)], check=True)


def ass_time(s):
    s = max(0.0, s)
    return f"{int(s // 3600)}:{int(s % 3600 // 60):02d}:{s % 60:05.2f}"


def captions(tl, path, size, t0):
    """Word-by-word captions (1-2 words at a time), white with a fat black edge, key words yellow."""
    w, h = size
    fs = 110 if w < h else 96
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter Display Black,{fs},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,{fs // 11},{fs // 26},5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev, y = [], int(h * (0.62 if w < h else 0.78))
    for ln in tl["lines"]:
        words = ln["words"]
        i = 0
        while i < len(words):
            # pair a short word with the next one, like the reference ("you were")
            grp = words[i:i + 2] if len(re.sub(r"\W", "", words[i]["text"])) <= 3 and i + 1 < len(words) else words[i:i + 1]
            i += len(grp)
            start = grp[0]["start"] - t0
            end = (words[i]["start"] if i < len(words) else grp[-1]["end"] + 0.25) - t0
            txt = " ".join(("{\\c&H1FD2FF&}" + g["text"] + "{\\c&HFFFFFF&}") if g.get("key") else g["text"] for g in grp)
            ev.append(f"Dialogue: 0,{ass_time(start)},{ass_time(end)},Cap,,0,0,0,,{{\\pos({w // 2},{y})\\fad(40,0)}}{txt}")
    path.write_text(head + "\n".join(ev) + "\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--format", choices=SIZES, default="short")
    ap.add_argument("--timeline", default=str(ROOT / "build/timeline.json"))
    ap.add_argument("--audio", default=str(ROOT / "build/voice.wav"))
    ap.add_argument("--images")
    ap.add_argument("--fake-timing", action="store_true")
    ap.add_argument("--from", dest="t_from", type=float, default=0.0)
    ap.add_argument("--to", dest="t_to", type=float, default=None)
    ap.add_argument("--captions", choices=["gsap", "plain"], default="gsap",
                    help="gsap = animated pop-in captions (slides/captions.html); plain = the old fixed captions")
    a = ap.parse_args()

    ep = (ROOT / a.episode).resolve()
    name = ep.name
    size = SIZES[a.format]
    out_dir = ROOT / "build/slides" / name
    images = Path(a.images) if a.images else out_dir / "images"
    work = out_dir / f"work-{a.format}"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)

    script = json.loads((ep / "script.json").read_text())
    tl = fake_timeline(script) if a.fake_timing else json.loads(Path(a.timeline).read_text())
    t0, t1 = a.t_from, a.t_to if a.t_to is not None else tl["duration"]

    # shots: a new shot starts at each line whose shot differs from the one before
    cuts = []
    for i, ln in enumerate(tl["lines"]):
        start = 0.0 if i == 0 else ln["start"] - 0.15  # cut just before the line's first word
        if not cuts or cuts[-1][1] != ln["shot"]:
            cuts.append([start, ln["shot"]])
    cuts = [(max(s, t0), shot, (cuts[k + 1][0] if k + 1 < len(cuts) else tl["duration"]))
            for k, (s, shot) in enumerate(cuts)]
    cuts = [(s, shot, min(e, t1)) for s, shot, e in cuts if e > t0 and s < t1]

    missing, parts = [], []
    for k, (s, shot, e) in enumerate(cuts):
        img = find_image(images, shot)
        if img is None:
            missing.append(shot)
            img = work / f"missing-{shot}.png"
            placeholder(img, shot, size)
        part = work / f"{k:04d}.mp4"
        segment(img, part, e - s, size, MOVES[k % len(MOVES)])
        parts.append(part)
        print(f"{s:7.2f}-{e:7.2f}  {shot}  {'(MISSING)' if shot in missing else img.name}", flush=True)

    (work / "list.txt").write_text("".join(f"file '{p.name}'\n" for p in parts))
    out = out_dir / f"{a.format}.mp4"
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(work / "list.txt")]
    if a.captions == "gsap":
        (work / "timeline.json").write_text(json.dumps(tl))
        subprocess.run(["node", str(ROOT / "slides/captions.mjs"), "--timeline", str(work / "timeline.json"),
                        "--size", f"{size[0]}x{size[1]}", "--from", str(t0), "--to", str(t1),
                        "--out", str(work / "caps.mov")], check=True)
        cmd += ["-i", str(work / "caps.mov")]
        picture = ["-filter_complex", "[0:v][1:v]overlay=0:0:eof_action=pass:format=auto[v]", "-map", "[v]"]
        audio_idx = 2
    else:
        captions(tl, work / "caps.ass", size, t0)
        picture = ["-vf", f"subtitles={work / 'caps.ass'}"]
        audio_idx = 1
    audio = Path(a.audio)
    use_audio = audio.exists() and not a.fake_timing
    if use_audio:
        cmd += ["-ss", str(t0), "-t", str(t1 - t0), "-i", str(audio)]
        if a.captions == "gsap":
            picture += ["-map", f"{audio_idx}:a"]
    cmd += picture + ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS)]
    cmd += (["-c:a", "aac", "-b:a", "192k", "-shortest"] if use_audio else ["-an"])
    subprocess.run(cmd + [str(out)], check=True)
    print(f"wrote {out.relative_to(ROOT)}  ({len(cuts)} shots, {t1 - t0:.1f}s{', no audio' if not use_audio else ''})")
    if missing:
        print(f"MISSING images for {len(set(missing))} shot(s): {', '.join(sorted(set(missing)))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
