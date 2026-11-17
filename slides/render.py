"""Image-per-shot video maker (the "slides" pipeline, Nov 2026).

Each script line shows the still image for its shot, with a slow zoom or pan (a "Ken Burns" move),
a hard cut on every new shot, word-by-word captions in the middle of the screen, and the narration.
No 3D and no character animation: the look comes from the images (see slides/style.md).

Usage:
  python3 -I slides/render.py --episode story/<ep> --format short|long [--timeline build/timeline.json]
                              [--audio build/voice.wav] [--images build/slides/<ep>/images] [--fake-timing]
                              [--from 0 --to 15] [--edit shorts|docu]

Two edits:
  shorts (default): slow zoom/pan on every image + GSAP word captions.
  docu: the long-form look from the owner's reference video (Nov 5): hard cuts, no captions, plus code-drawn cards.
        Since Nov 9 (owner's pick, viewer advice) every picture gets a very slow push-in (zoom 1.00 -> 1.04 over the
        shot, eased); cards stay still. shots.json "_push": 0.06 changes the amount, "_push": 0 turns it off,
        and a shot with "push": false stays still. DEFAULT for --format long; override per episode with "_edit" in shots.json.
Cards (slides/cards.html): a shots.json entry with "card": "supplies|fact|chart|tower|count|map|day" is drawn in code
instead of needing an image. A script line with "day": "DAY 3" gets a DAY card (the next scene's picture, darkened) in the pause before it
(tools/voice.py leaves a 2 s pause before such lines). A line with "after": [[seconds, "shot"], ...] cuts in the pause after the line (give the next line a long
"gap"); this is how a build montage ends on its labelled cut-out. A line with "cuts": [[word_index, "shot"], ...] switches
to another image mid-line, so long lines can show one image per sentence.
Map cards ("card": "map", "plan": "<place>"): a floor plan with where you are and where you must go; the plan of each
place is written once in shots.json "_maps" (see slides/cards.html and slides/README.md "Map cards").
Output: build/slides/<ep>/<format>.mp4  (Shorts 1080x1920, long-form 1920x1080, 30 fps)

--preview (Nov 7): the quick check cut the owner watches BEFORE upscaling and the final render. Half size, fast,
the raw images (movement clips skipped), and on screen the image number (same as the Grok prompt list) + shot
name at the top and the line being spoken at the bottom, so a fix can be named as "23: the rain should have
stopped". Output build/slides/<ep>/preview.mp4, a few minutes for a 9-minute video.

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


DAY_GAP = 2.0  # pause before a line with a DAY card (same as tools/voice.py)


def fake_timeline(script):
    t, lines = 0.6, []
    for ln in script["lines"]:
        t += ln.get("gap", DAY_GAP if ln.get("day") else 0.3)
        words, start = [], t
        for w in ln.get("caption", ln["say"]).split():
            d = 0.12 + 0.045 * len(re.sub(r"\W", "", w))
            words.append({"text": w, "start": round(t, 3), "end": round(t + d, 3),
                          "key": re.sub(r"[^\w']", "", w).lower() in [k.lower() for k in ln.get("keys", [])]})
            t += d + 0.04
        lines.append({**ln, "start": round(start, 3), "end": round(t, 3), "words": words})
    return {**{k: script[k] for k in ("title", "choice") if k in script}, "duration": round(t + 2.5, 3), "lines": lines}


def find_image(images, shot, stills_only=False):
    for ext in ((".png", ".jpg", ".jpeg", ".webp") if stills_only else (".mp4", ".png", ".jpg", ".jpeg", ".webp")):  # a <shot>.mp4 (small movements, tools/micromove.py) beats the still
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


CRF = 18  # --crf; lower = higher quality (uploads: 12)


def segment(img, out, dur, size, move):
    """One shot: the image fills the frame (cropped to fit) and slowly moves for `dur` seconds ("still" = no move)."""
    w, h = size
    n = max(1, round(dur * FPS))
    if str(img).endswith(".mp4"):
        # a short moving clip of the still (blink/breathe): loop it to the shot length, same framing as a still
        vf = f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h},setsar=1,fps={FPS},format=yuv420p"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-stream_loop", "-1", "-i", str(img), "-vf", vf,
                        "-frames:v", str(n), "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", str(CRF), str(out)], check=True)
        return
    if move == "still":
        vf = f"scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h},setsar=1,format=yuv420p"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-framerate", str(FPS), "-i", str(img), "-vf", vf,
                        "-frames:v", str(n), "-c:v", "libx264", "-preset", "veryfast", "-crf", str(CRF), "-tune", "stillimage",
                        str(out)], check=True)
        return
    if isinstance(move, float):
        # docu push-in: zoom 1 -> 1+move around the centre, eased in and out so the cut doesn't jolt
        z = f"1+{move}*(3*pow(on/{n},2)-2*pow(on/{n},3))"
        vf = (f"scale={4 * w}:{4 * h}:force_original_aspect_ratio=increase:flags=lanczos,crop={4 * w}:{4 * h},"
              f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={w}x{h}:fps={FPS},setsar=1,format=yuv420p")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(img), "-vf", vf, "-frames:v", str(n),
                        "-c:v", "libx264", "-preset", "veryfast", "-crf", str(CRF), str(out)], check=True)
        return
    z = {"in": "1.0+0.10*on/{n}", "out": "1.10-0.10*on/{n}", "in_up": "1.0+0.12*on/{n}"}.get(move, "1.10").format(n=n)
    cx, cy = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    x = {"pan_r": f"(iw-iw/zoom)*on/{n}", "pan_l": f"(iw-iw/zoom)*(1-on/{n})"}.get(move, cx)
    y = {"in_up": f"(ih-ih/zoom)*(0.5-0.3*on/{n})", "pan_d": f"(ih-ih/zoom)*on/{n}"}.get(move, cy)
    # scale to cover the frame at 2x first, so the slow move doesn't wobble
    vf = (f"scale={2 * w}:{2 * h}:force_original_aspect_ratio=increase,crop={2 * w}:{2 * h},"
          f"zoompan=z='{z}':x='{x}':y='{y}':d={n}:s={w}x{h}:fps={FPS},setsar=1,format=yuv420p")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(img), "-vf", vf, "-frames:v", str(n),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", str(CRF), str(out)], check=True)


def preview_labels(tl, cuts, number, path, size, t0):
    """Subtitle file for --preview: image number + shot name top left, the spoken line at the bottom."""
    w, h = size
    fs = max(18, w // 40)
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Tag,DejaVu Sans,{fs},&H0000FFFF,&H00FFFFFF,&H00000000,&HA0000000,-1,0,0,0,100,100,0,0,3,2,0,7,12,12,10,1
Style: Line,DejaVu Sans,{fs},&H00FFFFFF,&H00FFFFFF,&H00000000,&HA0000000,0,0,0,0,100,100,0,0,3,2,0,2,30,30,12,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    for s, shot, e in cuts:
        label = f"card: {shot.get('text') or shot.get('card')}" if isinstance(shot, dict) else \
            (f"{number[shot]}  {shot}" if shot in number else f"{shot}")
        ev.append(f"Dialogue: 0,{ass_time(s - t0)},{ass_time(e - t0)},Tag,,0,0,0,,{label}")
    for ln in tl["lines"]:
        if ln["end"] < t0:
            continue
        text = (ln.get("caption") or ln.get("say", "")).replace("\n", " ")
        ev.append(f"Dialogue: 0,{ass_time(ln['start'] - t0)},{ass_time(ln['end'] + 0.2 - t0)},Line,,0,0,0,,{text}")
    path.write_text(head + "\n".join(ev) + "\n")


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


def shot_cuts(tl, t0, t1):
    """(start, shot, end) for every picture: a new shot at each line whose shot changes, at "cuts" inside a line,
    and a DAY card in the pause before a line that has "day"."""
    cuts, prev_end = [], 0.0
    for i, ln in enumerate(tl["lines"]):
        start = 0.0 if i == 0 else ln["start"] - 0.15  # cut just before the line's first word
        if ln.get("day"):
            d0 = 0.0 if i == 0 else max(prev_end + 0.25, start - DAY_GAP)  # a long pause keeps the last picture first
            if start - d0 < 0.8:
                print(f"WARN {ln.get('id')}: only {start - d0:.1f}s pause for the {ln['day']} card (re-run tools/voice.py)")
            cuts.append([d0, {"card": "day", "text": ln["day"], "next": ln["shot"]}])
            cuts.append([start, ln["shot"]])
        elif not cuts or cuts[-1][1] != ln["shot"]:
            cuts.append([start, ln["shot"]])
        for wi, shot in ln.get("cuts", []):
            if wi < len(ln["words"]):
                cuts.append([ln["words"][wi]["start"] - 0.12, shot])
        for dt, shot in ln.get("after", []):  # cuts in the pause after the line (build montage, then the cut-out)
            cuts.append([ln["end"] + dt, shot])
        prev_end = ln["end"]
    out = []
    for k, (s, shot) in enumerate(cuts):
        e = cuts[k + 1][0] if k + 1 < len(cuts) else tl["duration"]
        s, e = max(s, t0), min(e, t1)
        if e > s:
            out.append((s, shot, e))
    return out


def card_name(spec):
    return "card-" + re.sub(r"[^a-z0-9]+", "-", json.dumps(spec, sort_keys=True).lower()).strip("-")[:60] + \
        f"-{abs(hash(json.dumps(spec, sort_keys=True))) % 10**6}"


def card_spec(shot, shots):
    """The card to draw for a cut, or None for a picture. DAY cards are specs already; a shots.json entry with
    "card" is one. A map card names its place ("plan": "ground"); the plan itself is in shots.json "_maps"."""
    if isinstance(shot, dict):
        return shot
    spec = shots.get(shot)
    if not isinstance(spec, dict) or "card" not in spec:
        return None
    if spec["card"] == "map" and isinstance(spec.get("plan"), str):
        plan = shots.get("_maps", {}).get(spec["plan"])
        if plan is None:
            sys.exit(f"{shot}: map plan '{spec['plan']}' is not in shots.json _maps")
        spec = {**spec, "plan": plan}
    return spec


def draw_cards(specs, work, size):
    """Draws code cards to PNG (one browser for all). Returns {name: path}."""
    jobs, paths = [], {}
    for spec in specs:
        name = card_name(spec)
        paths[name] = work / f"{name}.png"
        jobs.append({"spec": spec, "out": str(paths[name])})
    if jobs:
        (work / "cards.json").write_text(json.dumps(jobs))
        subprocess.run(["node", str(ROOT / "slides/cards.mjs"), "--size", f"{size[0]}x{size[1]}",
                        "--jobs", str(work / "cards.json")], check=True)
    return paths


def explain_clip(spec, dur, size, frames, out):
    """An explain card as a clip: one frame per 1/FPS s, so its labels can animate in."""
    frames.mkdir(parents=True, exist_ok=True)
    n = max(1, round(dur * FPS))
    jobs = [{"spec": {**spec, "dur": dur, "t": i / FPS}, "out": str(frames / f"{i:05d}.png")} for i in range(n)]
    (frames / "jobs.json").write_text(json.dumps(jobs))
    subprocess.run(["node", str(ROOT / "slides/cards.mjs"), "--size", f"{size[0]}x{size[1]}", "--jobs", str(frames / "jobs.json")],
                   check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", str(frames / "%05d.png"), "-frames:v", str(n),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", str(CRF), "-pix_fmt", "yuv420p", str(out)], check=True)
    shutil.rmtree(frames, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--format", choices=SIZES, default="short")
    ap.add_argument("--timeline", default=str(ROOT / "build/timeline.json"))
    ap.add_argument("--audio", default=str(ROOT / "build/voice.wav"))
    ap.add_argument("--images")
    ap.add_argument("--crf", type=int, default=18, help="x264 quality (18 default; 12 for the high-bitrate upload)")
    ap.add_argument("--fake-timing", action="store_true")
    ap.add_argument("--from", dest="t_from", type=float, default=0.0)
    ap.add_argument("--to", dest="t_to", type=float, default=None)
    ap.add_argument("--captions", choices=["gsap", "plain", "none"], default=None,
                    help="gsap = animated pop-in captions (slides/captions.html); plain = the old fixed captions; "
                         "none = no captions (default for the docu edit)")
    ap.add_argument("--preview", action="store_true", help="quick check cut: half size, raw stills, numbers + lines on screen")
    ap.add_argument("--edit", choices=["shorts", "docu"], default=None,
                    help="shorts = zoom/pan + captions; docu = still images, hard cuts, no captions "
                         "(default: shots.json _edit, else docu for --format long and shorts for --format short)")
    a = ap.parse_args()

    ep = (ROOT / a.episode).resolve()
    global CRF
    CRF = a.crf
    name = ep.name
    size = SIZES[a.format]
    if a.preview:
        size, CRF = (size[0] // 2, size[1] // 2), 30
    out_dir = ROOT / "build/slides" / name
    images = Path(a.images) if a.images else out_dir / "images"
    work = out_dir / f"work-{'preview' if a.preview else a.format}"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)

    script = json.loads((ep / "script.json").read_text())
    shots_file = ep / "shots.json"
    shots = json.loads(shots_file.read_text()) if shots_file.exists() else {}
    # long-form defaults to the docu edit (owner, Nov 5); Shorts keep zoom/pan + captions
    edit = a.edit or shots.get("_edit") or ("docu" if a.format == "long" else "shorts")
    push = float(shots.get("_push", 0.04))  # docu push-in amount (owner, Nov 9)
    caps = "none" if a.preview else (a.captions or ("none" if edit == "docu" else "gsap"))
    tl = fake_timeline(script) if a.fake_timing else json.loads(Path(a.timeline).read_text())
    t0, t1 = a.t_from, a.t_to if a.t_to is not None else tl["duration"]

    cuts = shot_cuts(tl, t0, t1)
    # DAY cards show the picture of the scene that follows, darkened (owner, Nov 8); blueprint page if there is none
    for _, shot, _ in cuts:
        if isinstance(shot, dict) and shot.get("card") == "day" and shot.get("next"):
            bg = find_image(images, shot["next"], stills_only=True)
            if bg is not None:
                shot["bg"] = bg.resolve().as_uri()
    # a shot is a code card if it is a card spec itself (DAY cards) or its shots.json entry has "card"
    specs = {}
    for _, shot, _ in cuts:
        spec = card_spec(shot, shots)
        if spec is not None and spec.get("card") != "explain":
            specs[card_name(spec)] = spec
    card_png = draw_cards(list(specs.values()), work, size)

    missing, parts = [], []
    for k, (s, shot, e) in enumerate(cuts):
        spec = card_spec(shot, shots)
        ex = shots.get(shot, {}).get("explain") if isinstance(shot, str) and isinstance(shots.get(shot), dict) else None
        if ex:  # a picture with "explain" labels: the picture is the card's background
            spec = {"card": "explain", "img": shot, **ex}
        if spec is not None and spec.get("card") == "explain":
            # animated: labels pop in one by one over the shot (owner, Nov 9 2026), drawn frame by frame
            src = find_image(images, spec.get("img", ""), stills_only=True)
            if src is None:
                missing.append(spec.get("img"))
            part = work / f"{k:04d}.mp4"
            explain_clip({**spec, "src": src.resolve().as_uri() if src else ""}, e - s, size, work / f"ex{k:04d}", part)
            parts.append(part)
            print(f"{s:7.2f}-{e:7.2f}  [explain] {spec.get('title')}", flush=True)
            continue
        if spec is not None:
            img, shot = card_png[card_name(spec)], spec.get("text") or spec.get("title") or spec["card"]
            segment(img, work / f"{k:04d}.mp4", e - s, size, "still")
            parts.append(work / f"{k:04d}.mp4")
            print(f"{s:7.2f}-{e:7.2f}  [card] {shot}", flush=True)
            continue
        img = find_image(images, shot, stills_only=a.preview)
        if img is None:
            missing.append(shot)
            img = work / f"missing-{shot}.png"
            placeholder(img, shot, size)
        part = work / f"{k:04d}.mp4"
        if a.preview:
            move = "still"
        elif edit == "docu":
            entry = shots.get(shot) if isinstance(shot, str) and isinstance(shots.get(shot), dict) else {}
            move = push if push > 0 and entry.get("push", True) else "still"
        else:
            move = MOVES[k % len(MOVES)]
        segment(img, part, e - s, size, move)
        parts.append(part)
        print(f"{s:7.2f}-{e:7.2f}  {shot}  {'(MISSING)' if shot in missing else img.name}", flush=True)

    (work / "list.txt").write_text("".join(f"file '{p.name}'\n" for p in parts))
    out = out_dir / ("preview.mp4" if a.preview else f"{a.format}.mp4")
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(work / "list.txt")]
    if caps == "gsap":
        (work / "timeline.json").write_text(json.dumps(tl))
        subprocess.run(["node", str(ROOT / "slides/captions.mjs"), "--timeline", str(work / "timeline.json"),
                        "--size", f"{size[0]}x{size[1]}", "--from", str(t0), "--to", str(t1),
                        "--out", str(work / "caps.mov")], check=True)
        cmd += ["-i", str(work / "caps.mov")]
        picture = ["-filter_complex", "[0:v][1:v]overlay=0:0:eof_action=pass:format=auto[v]", "-map", "[v]"]
        audio_idx = 2
    elif caps == "plain":
        captions(tl, work / "caps.ass", size, t0)
        picture = ["-vf", f"subtitles={work / 'caps.ass'}"]
        audio_idx = 1
    else:
        picture, audio_idx = ["-map", "0:v"], 1
    if a.preview:  # numbers + spoken line burned in
        sys.path.insert(0, str(ROOT / "slides"))
        from grok_handoff import shot_list  # same numbers as the Grok prompt list
        number = {n: i for i, (n, _) in enumerate(shot_list(ep, a.format), 1)}
        preview_labels(tl, cuts, number, work / "preview.ass", size, t0)
        picture = ["-vf", f"subtitles={work / 'preview.ass'}", "-map", "0:v"]
    audio = Path(a.audio)
    use_audio = audio.exists() and not a.fake_timing
    if use_audio:
        cmd += ["-ss", str(t0), "-t", str(t1 - t0), "-i", str(audio)]
        if caps != "plain":
            picture += ["-map", f"{audio_idx}:a"]
    cmd += picture + ["-c:v", "libx264", "-preset", "veryfast" if a.preview else "medium", "-crf", str(CRF), "-pix_fmt", "yuv420p", "-r", str(FPS)]
    cmd += (["-c:a", "aac", "-b:a", "192k", "-shortest"] if use_audio else ["-an"])
    subprocess.run(cmd + [str(out)], check=True)
    print(f"wrote {out.relative_to(ROOT)}  ({edit} edit, {len(cuts)} shots, {t1 - t0:.1f}s{', no audio' if not use_audio else ''})")
    if missing:
        print(f"MISSING images for {len(set(missing))} shot(s): {', '.join(sorted(set(missing)))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
