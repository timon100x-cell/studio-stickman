"""Hand-made images from the owner's Grok app (no API key, no extra cost).

1. Prompt list for the owner:   python3 -I slides/grok_handoff.py prompts --episode story/<ep> [--format short|long]
   Writes build/slides/<ep>/grok-prompts.md: numbered, one prompt per shot, in shots.json order.
2. Bring the images back:       python3 -I slides/grok_handoff.py import --episode story/<ep> FILE1 FILE2 ...
   Files in the same order as the numbered list (uploads have no file extension; the type is read from
   the file itself). Each is saved as build/slides/<ep>/images/<shot>.<ext>, where render.py looks.
   --start N puts the first file at prompt N (for a partial batch).
"""
import argparse
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "slides"))
from imagegen import prompt_for  # noqa: E402

MAGIC = {b"\x89PNG": ".png", b"\xff\xd8\xff": ".jpg", b"RIFF": ".webp"}


def shot_list(ep, fmt="short"):
    shots = json.loads((ep / "shots.json").read_text())
    # one look for the whole episode, e.g. "gritty"; long-form defaults to the docu look (owner, Nov 5)
    look = shots.get("_look") or ("docu" if fmt == "long" else None)
    # "card" entries are drawn in code (slides/cards.html), so they need no image
    return [(k, {"look": look, **v} if look else v) for k, v in shots.items()
            if not k.startswith("_") and "card" not in v]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=("prompts", "import"))
    ap.add_argument("--episode", required=True)
    ap.add_argument("--format", choices=("short", "long"), default="short")
    ap.add_argument("--start", type=int, default=1)
    ap.add_argument("files", nargs="*")
    a = ap.parse_args()
    ep = (ROOT / a.episode).resolve()
    out = ROOT / "build/slides" / ep.name
    shots = shot_list(ep, a.format)
    style = json.loads((ROOT / "slides/style.json").read_text())

    if a.mode == "prompts":
        out.mkdir(parents=True, exist_ok=True)
        ratio = "9:16 (vertical)" if a.format == "short" else "16:9 (wide)"
        lines = [f"# Grok prompts: {ep.name} ({len(shots)} images, {ratio})", "",
                 "Attach the Steff reference image to every prompt so he looks the same. "
                 "Save the images and upload them in this order.", ""]
        number = {name: i for i, (name, _) in enumerate(shots, 1)}
        for i, (name, shot) in enumerate(shots, 1):
            lines += [f"## {i}. {name}", ""]
            if shot.get("same_as"):  # same set, new pose: the trick that makes the reference video feel animated
                base = shot["same_as"]
                lines += [f"**Use Grok's edit on image {number[base]} ({base})** (attach it and ask for an edit, not a new "
                          "picture). Keep the room, camera angle, furniture and drawing style exactly the same; do not redraw the "
                          "room. Change only what the scene says.", ""]
            lines += [prompt_for(style, shot, a.format), ""]
        (out / "grok-prompts.md").write_text("\n".join(lines))
        print(f"wrote {(out / 'grok-prompts.md').relative_to(ROOT)} ({len(shots)} prompts)")
        return 0

    dest = out / "images"
    dest.mkdir(parents=True, exist_ok=True)
    first = a.start - 1
    if first + len(a.files) > len(shots):
        sys.exit(f"{len(a.files)} files from prompt {a.start} but only {len(shots)} shots")
    for f, (name, _) in zip(a.files, shots[first:]):
        head = Path(f).read_bytes()[:4]
        ext = next((e for m, e in MAGIC.items() if head.startswith(m)), None)
        if not ext:
            sys.exit(f"{f} is not a PNG/JPG/WEBP image")
        for old in dest.glob(f"{name}.*"):
            old.unlink()
        shutil.copy(f, dest / f"{name}{ext}")
        print(f"{name}{ext}  <-  {f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
