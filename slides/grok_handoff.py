"""Hand-made images from the owner's Grok app (no API key, no extra cost).

1. Prompt list for the owner:   python3 -I slides/grok_handoff.py prompts --episode story/<ep> [--format short|long]
   Writes build/slides/<ep>/grok-prompts.md: numbered, one prompt per shot, in shots.json order.
2. Bring the images back:       python3 -I slides/grok_handoff.py import --episode story/<ep> FILE1 FILE2 ...
   Files in the same order as the numbered list (uploads have no file extension; the type is read from
   the file itself). Each is saved as build/slides/<ep>/images/<shot>.<ext>, where render.py looks.
   --start N puts the first file at prompt N (for a partial batch).
   Every image is size-checked: anything smaller than 1080p or not the episode's shape is listed as a WARNING
   (owner's rule, Nov 6: warn before rendering, not after).

Prompts follow slides/PROMPTING.md (Nov 6): scene first and short when the look has a "v2" block in style.json;
edits ("same_as": same camera, new pose) are short change-only prompts; "same_place" is a new picture of the
same place from another angle, with that image attached as a reference. --old gives the previous long prompts (for A/B tests).
--split also writes one .txt per prompt (NN-shot.txt) for the Google Drive "prompt" folder.
--only shot1,shot2 limits the list (numbers stay the same as in the full list).
"""
import argparse
import json
import shutil
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "slides"))
from imagegen import edit_prompt, has_steff, prompt_for, ref_sheet_prompt  # noqa: E402

MAGIC = {b"\x89PNG": ".png", b"\xff\xd8\xff": ".jpg", b"RIFF": ".webp"}


def shot_list(ep, fmt="short"):
    shots = json.loads((ep / "shots.json").read_text())
    # one look for the whole episode, e.g. "gritty"; long-form defaults to the docu look (owner, Nov 5)
    look = shots.get("_look") or ("docu" if fmt == "long" else None)
    # "card" entries are drawn in code (slides/cards.html), so they need no image
    return [(k, {"look": look, **v} if look else v) for k, v in shots.items()
            if not k.startswith("_") and "card" not in v]


def image_size(path):
    """(width, height) read from the file header: PNG, JPEG or WEBP, no extra packages."""
    b = Path(path).read_bytes()
    if b[:4] == b"\x89PNG":
        return struct.unpack(">II", b[16:24])
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        kind = b[12:16]
        if kind == b"VP8X":
            return 1 + int.from_bytes(b[24:27], "little"), 1 + int.from_bytes(b[27:30], "little")
        if kind == b"VP8L":
            v = int.from_bytes(b[21:25], "little")
            return (v & 0x3FFF) + 1, ((v >> 14) & 0x3FFF) + 1
        w, h = struct.unpack("<HH", b[26:30])
        return w & 0x3FFF, h & 0x3FFF
    i = 2  # JPEG: walk the markers to the frame header
    while i < len(b) - 9:
        if b[i] != 0xFF:
            i += 1
            continue
        m = b[i + 1]
        if m in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            h, w = struct.unpack(">HH", b[i + 5:i + 9])
            return w, h
        if m in (0xD8, 0x01) or 0xD0 <= m <= 0xD7 or m == 0xFF:
            i += 2 if m != 0xFF else 1
            continue
        i += 2 + struct.unpack(">H", b[i + 2:i + 4])[0]
    return None


def size_problem(size, fmt):
    """Plain-words warning, or None. Long-form needs 1920x1080 or more at 16:9; Shorts 1080x1920 at 9:16."""
    if not size:
        return "size unreadable"
    w, h = size
    need_w, need_h, ratio, shape = (1920, 1080, 16 / 9, "16:9") if fmt == "long" else (1080, 1920, 9 / 16, "9:16")
    probs = []
    if w < need_w or h < need_h:
        probs.append(f"too small ({w}x{h}, needs {need_w}x{need_h}: use 16:9 at 1080p in Grok and the full-size download, or upscale)")
    if abs(w / h - ratio) / ratio > 0.03:
        probs.append(f"not {shape} ({w}x{h}, will be cropped)")
    return "; ".join(probs) or None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=("prompts", "import"))
    ap.add_argument("--episode", required=True)
    ap.add_argument("--format", choices=("short", "long"), default="short")
    ap.add_argument("--start", type=int, default=1)
    ap.add_argument("--old", action="store_true", help="previous long prompts (before the Nov 6 rewrite)")
    ap.add_argument("--split", action="store_true", help="also write one NN-shot.txt per prompt")
    ap.add_argument("--only", help="comma-separated shot names")
    ap.add_argument("files", nargs="*")
    a = ap.parse_args()
    ep = (ROOT / a.episode).resolve()
    out = ROOT / "build/slides" / ep.name
    shots = shot_list(ep, a.format)
    style = json.loads((ROOT / "slides/style.json").read_text())

    if a.mode == "prompts":
        out.mkdir(parents=True, exist_ok=True)
        ratio = "9:16 (vertical)" if a.format == "short" else "16:9 (wide)"
        tag = "-old" if a.old else ""
        lines = [f"# Grok prompts: {ep.name} ({len(shots)} images, {ratio}){' [old style]' if a.old else ''}", "",
                 f"Grok settings: aspect ratio {ratio.split()[0]}, 1080p (full-size download). "
                 "Save the images and upload them in this order.", ""]
        number = {name: i for i, (name, _) in enumerate(shots, 1)}
        want = set(a.only.split(",")) if a.only else None
        files = out / f"grok-prompts{tag}"
        if a.split:
            shutil.rmtree(files, ignore_errors=True)
            files.mkdir()
        if not a.old and not want:  # reference sheets first: one per Steff outfit used in this episode
            looks = {s.get("look") for _, s in shots}
            look_style = {**style, **style["looks"][next(iter(looks))]} if looks and None not in looks else style
            outfits = sorted({s.get("outfit") or "" for _, s in shots if has_steff(s) and not s.get("same_as")})
            if look_style.get("v2"):
                for o in outfits:
                    lines += [f"## Reference sheet: Steff{' (' + o + ')' if o else ''}", "",
                              "Make this once, before prompt 1. Attach it to every new picture with Steff in this outfit.", "",
                              ref_sheet_prompt(look_style, o or None), ""]
        for i, (name, shot) in enumerate(shots, 1):
            if want and name not in want:
                continue
            body = []
            if shot.get("same_as") and not a.old:
                base = shot["same_as"]
                body += [f"**Attach image {number[base]} ({base}) and use Grok's edit.**", "",
                         edit_prompt(shot, number[base])]
            else:
                if shot.get("same_as"):  # same set, new pose: the trick that makes the reference video feel animated
                    base = shot["same_as"]
                    body += [f"**Use Grok's edit on image {number[base]} ({base})** (attach it and ask for an edit, not a new "
                             "picture). Keep the room, camera angle, furniture and drawing style exactly the same; do not "
                             "redraw the room. Change only what the scene says.", ""]
                elif not a.old:
                    attach = []
                    if has_steff(shot):
                        o = shot.get("outfit")
                        attach.append(f"the Steff reference sheet{' (' + o + ')' if o else ''}")
                    if shot.get("same_place"):  # same place, NEW camera angle: a reference, not an edit
                        attach.append(f"image {number[shot['same_place']]} ({shot['same_place']}) as the place reference")
                    if attach:
                        body += [f"**Attach {' and '.join(attach)}.**", ""]
                prompt = prompt_for(style, shot, a.format, a.old)
                if shot.get("same_place") and not a.old:
                    prompt = "The same place as in the attached picture, seen from a new angle. " + prompt
                body.append(prompt)
            lines += [f"## {i}. {name}", "", *body, ""]
            if a.split:
                (files / f"{i:02d}-{name}.txt").write_text("\n".join(body).replace("**", "") + "\n")
        (out / f"grok-prompts{tag}.md").write_text("\n".join(lines))
        print(f"wrote {(out / f'grok-prompts{tag}.md').relative_to(ROOT)} ({len(shots)} prompts)"
              + (f" + {files.relative_to(ROOT)}/" if a.split else ""))
        return 0

    dest = out / "images"
    dest.mkdir(parents=True, exist_ok=True)
    first = a.start - 1
    if first + len(a.files) > len(shots):
        sys.exit(f"{len(a.files)} files from prompt {a.start} but only {len(shots)} shots")
    bad = []
    for f, (name, _) in zip(a.files, shots[first:]):
        head = Path(f).read_bytes()[:4]
        ext = next((e for m, e in MAGIC.items() if head.startswith(m)), None)
        if not ext:
            sys.exit(f"{f} is not a PNG/JPG/WEBP image")
        for old in dest.glob(f"{name}.*"):
            old.unlink()
        shutil.copy(f, dest / f"{name}{ext}")
        warn = size_problem(image_size(f), a.format)
        print(f"{name}{ext}  <-  {f}" + (f"   WARNING: {warn}" if warn else ""))
        if warn:
            bad.append(f"{name}: {warn}")
    if bad:
        print(f"\nWARNING: {len(bad)} image(s) need attention before rendering (tell the owner):")
        print("\n".join("  " + b for b in bad))
    return 0


if __name__ == "__main__":
    sys.exit(main())
