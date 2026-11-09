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

Drive file names (Nov 6-7): --names cd makes every file cd-NN-shot.txt and every prompt name the file it builds on
("Attach cd-05-office_door ... Edit of cd-05-office_door."), because the owner's bot finds attachments by name.

World sheet (Nov 7, after the dealership needed ~42 redos): shots.json may hold a "_world" block, one entry per
recurring place, prop or side character, each with a fixed description and the shot that is its base picture:
  "_world": {"showroom": {"kind": "place", "base": "showroom_empty", "desc": "a small-town truck showroom: ..."},
             "radio":    {"kind": "prop",  "base": "desk_coffee",    "desc": "a small black radio with one red light"},
             "ron":      {"kind": "person","base": "door_ron",       "desc": "Ron, a stickman in his fifties, ..."}}
A shot lists what it shows: "world": ["showroom", "radio"]. Its prompt then attaches each base picture (with the
Steff sheet, at most 5 attachments, Grok's limit) and repeats the fixed descriptions, so nothing gets re-invented.
`prompts --world` writes ONLY the reference sheets + base pictures: the batch the owner approves before the rest.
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
    ap.add_argument("--names", metavar="PREFIX", help='Drive file names, e.g. "cd" gives cd-05-office_door.txt')
    ap.add_argument("--world", action="store_true", help="only the world sheet batch (reference sheets + base pictures)")
    ap.add_argument("files", nargs="*")
    a = ap.parse_args()
    ep = (ROOT / a.episode).resolve()
    out = ROOT / "build/slides" / ep.name
    shots = shot_list(ep, a.format)
    style = json.loads((ROOT / "slides/style.json").read_text())

    if a.mode == "prompts":
        out.mkdir(parents=True, exist_ok=True)
        world = json.loads((ep / "shots.json").read_text()).get("_world", {})
        style = {**style, "_world": world}
        ratio = "9:16 (vertical)" if a.format == "short" else "16:9 (wide)"
        tag = "-old" if a.old else ("-world" if a.world else "")
        number = {name: i for i, (name, _) in enumerate(shots, 1)}
        bases = {w["base"] for w in world.values() if w.get("base")}
        want = set(a.only.split(",")) if a.only else (bases if a.world else None)
        if a.world and not bases:
            sys.exit('--world needs a "_world" block in shots.json (see the top of this file)')

        def fname(name):  # what the bot calls the picture once it is made
            return f"{a.names}-{number[name]:02d}-{name}" if a.names else f"image {number[name]} ({name})"

        sheet = f"{a.names}-00-steff_reference" if a.names else "the Steff reference sheet"
        lines = [f"# Grok prompts: {ep.name} ({len(want) if want else len(shots)} images, {ratio})"
                 f"{' [old style]' if a.old else ''}{' [WORLD SHEET: approve these before the rest]' if a.world else ''}", "",
                 f"Grok settings: aspect ratio {ratio.split()[0]}, 1080p (full-size download). "
                 "Save the images and upload them in this order.", ""]
        files = out / f"grok-prompts{tag}"
        if a.split:
            shutil.rmtree(files, ignore_errors=True)
            files.mkdir()
        if not a.old and (not want or a.world):  # reference sheets first: one per Steff outfit used in this episode
            looks = {s.get("look") for _, s in shots}
            look_style = {**style, **style["looks"][next(iter(looks))]} if looks and None not in looks else style
            outfits = sorted({s.get("outfit") or "" for _, s in shots if has_steff(s) and not s.get("same_as")})
            if look_style.get("v2"):
                for o in outfits:
                    ref = ref_sheet_prompt(look_style, o or None)
                    lines += [f"## Reference sheet: Steff{' (' + o + ')' if o else ''}", "",
                              "Make this once, before prompt 1. Attach it to every new picture with Steff in this outfit.", "",
                              ref, ""]
                    if a.split and a.names:
                        (files / f"{sheet}{'_' + o if o else ''}.txt").write_text(ref + "\n")
        for i, (name, shot) in enumerate(shots, 1):
            if want and name not in want:
                continue
            body = []
            if shot.get("same_as") and not a.old:
                base = shot["same_as"]
                body += [f"**Attach {fname(base)} and use Grok's edit.**", "",
                         edit_prompt(shot, fname(base) if a.names else number[base], world)]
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
                        attach.append(f"{sheet}{'_' + o if o and a.names else ''}{' (' + o + ')' if o and not a.names else ''}"
                                      + (" (Steff reference sheet)" if a.names else ""))
                    if shot.get("same_place"):  # same place, NEW camera angle: a reference, not an edit
                        attach.append(f"{fname(shot['same_place'])} as the place reference")
                    for key in shot.get("world", []):  # world sheet: the base picture of every place/prop/person shown
                        b = world.get(key, {}).get("base")
                        if b and b != name and b != shot.get("same_place") and b in number:
                            prev = next((i for i, x in enumerate(attach) if x.startswith(fname(b) + " (")), None)
                            if prev is None:
                                attach.append(f"{fname(b)} ({key})")
                            else:  # one picture can be the base of two world items: attach it once
                                attach[prev] = attach[prev][:-1] + f", {key})"
                    if len(attach) > 5:
                        print(f"WARN {name}: {len(attach)} attachments, Grok takes 5; keeping the first 5")
                        attach = attach[:5]
                    if attach:
                        body += [f"**Attach {' and '.join(attach)}.**", ""]
                prompt = prompt_for(style, shot, a.format, a.old)
                if shot.get("same_place") and not a.old:
                    prompt = "The same place as in the attached picture, seen from a new angle. " + prompt
                body.append(prompt)
            lines += [f"## {i}. {name}", "", *body, ""]
            if a.split:
                stem = fname(name) if a.names else f"{i:02d}-{name}"
                (files / f"{stem}.txt").write_text("\n".join(body).replace("**", "") + "\n")
        (out / f"grok-prompts{tag}.md").write_text("\n".join(lines))
        print(f"wrote {(out / f'grok-prompts{tag}.md').relative_to(ROOT)} ({len(want) if want else len(shots)} prompts)"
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
