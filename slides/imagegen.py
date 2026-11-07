"""Make one image per shot with xAI's image API (Grok), in the fixed style from slides/style.json.

Needs the environment variable XAI_API_KEY (added by the owner in the cloud environment settings,
never pasted in chat) and the owner's OK to reach api.x.ai.

Prompts: story/<ep>/shots.json maps each shot name to what happens in it, e.g.
  {"corridor_panic": {"scene": "Steff in a wrecked red-lit hospital corridor, hands on his head, terrified", "outfit": "gown"}}
Usage:
  python3 -I slides/imagegen.py --episode story/<ep> [--format short|long] [--only shot1,shot2] [--redo] [--dry-run]
Images go to build/slides/<ep>/images/<shot>.jpg (existing ones are kept unless --redo).
--dry-run prints the full prompts without calling the API (no key needed).
"""
import argparse
import base64
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.x.ai/v1/images/generations"


def prompt_for(style, shot, fmt, old=False):
    look = shot.get("look")  # e.g. "gritty": swaps in style.json looks.<name> (style, steff, others)
    if look:
        style = {**style, **style["looks"][look]}
    if style.get("v2") and not old:  # v2 prompt (Nov 6 research, slides/PROMPTING.md): scene first, short
        return prompt_v2({**style, **style["v2"]}, shot, fmt)
    # "outfit": "gown" / "tech" / ... picks style["steff_<outfit>"] (falls back to the normal Steff)
    who = style.get(f"steff_{shot['outfit']}", style["steff"]) if shot.get("outfit") else style["steff"]
    framing = "Vertical 9:16 frame." if fmt == "short" else "Wide 16:9 frame."
    return f"{framing} {style['style']} {who} {style['others']} Scene: {shot['scene']}"


INFECTED = re.compile(r"\b(infected|zombies?|the dead|dead (?:man|men|woman|people))\b", re.I)


def has_steff(shot):
    if "cast" in shot:  # explicit list wins, e.g. "cast": ["Dale"] for a shot without Steff
        return any(c.lower() == "steff" for c in shot["cast"])
    return "steff" in shot["scene"].lower()


def sentence(t):
    t = t.strip()
    return t if t.endswith((".", "!", "?")) else t + "."


def prompt_v2(style, shot, fmt):
    """Scene first, then only the people in the shot, then light, camera, and a short style ending (~100-150 words).
    Words are positive ("a brown cowboy hat"), never "no X": naming a banned thing plants it."""
    scene = shot["scene"]
    parts = [sentence(scene[0].upper() + scene[1:]) + world_text(shot, style.get("_world"))]
    if has_steff(shot):
        parts.append(style.get(f"steff_{shot['outfit']}", style["steff"]) if shot.get("outfit") else style["steff"])
        parts.append("Steff appears only once in the picture.")  # dealership, Nov 6: a tiny "ghost" Steff at a desk
    others = [c for c in shot.get("cast", []) if c.lower() != "steff"]
    if others or "stickm" in re.sub(r"infected stickm[ae]n", "", scene.lower()):
        parts.append(style["others"])
    if INFECTED.search(scene):
        parts.append(style["infected"])
    if shot.get("light"):
        parts.append("Light: " + sentence(shot["light"]))
    shape = "tall 9:16 vertical frame" if fmt == "short" else "wide 16:9 frame"
    parts.append("Camera: " + sentence(f"{shot['camera']}, {shape}" if shot.get("camera") else shape))
    parts.append(style["tail"])
    return " ".join(parts)


def edit_prompt(shot, number, world=None):
    """Grok edit of an earlier image: lead with the change, one sentence on what stays, nothing else.
    A full prompt here makes Grok restage the room (xAI prompting guide).
    `number` is an image number (old lists) or a Drive file name like "cd-05-office_door" (the bot finds files by name).
    `world` = shots.json "_world": the fixed look of each place/prop/person the shot lists in "world" is repeated,
    because an edit that does not repeat a character's look can swap the person (dealership, Nov 6)."""
    change = sentence(shot.get("change") or shot["scene"])
    change += world_text(shot, world, edit=True)
    light = " Light: " + sentence(shot["light"]) if shot.get("light") else ""
    keep = shot.get("keep", "Keep the same room, camera angle, lighting and drawing style.")
    if shot.get("light"):
        keep = keep.replace(" lighting and", "")
    label = f"image {number}" if isinstance(number, int) else f"of {number}"
    return f"Edit {label}. {change}{light} {keep}"


def world_text(shot, world, edit=False):
    """The fixed descriptions from the world sheet (shots.json "_world") for the items this shot lists in "world".
    In an edit only people and props are repeated (the room comes from the attached picture)."""
    out = []
    for key in shot.get("world", []):
        item = (world or {}).get(key)
        if not item or (edit and item.get("kind") == "place"):
            continue
        out.append(sentence(item["desc"]))
    return (" " + " ".join(out)) if out else ""


def ref_sheet_prompt(style, outfit=None):
    """One clean picture of Steff per outfit, attached to every new picture he is in."""
    style = {**style, **style.get("v2", {})}
    who = style.get(f"steff_{outfit}", style["steff"]) if outfit else style["steff"]
    return ("A character reference sheet of Steff on a plain light-grey background: Steff standing straight, full body, "
            "facing the viewer, arms relaxed at his sides, with a smaller side view of him on the right. " + who +
            " Soft even light, wide 16:9 frame. " + style["tail"])


def generate(prompt, key, model):
    body = json.dumps({"model": model, "prompt": prompt, "n": 1, "response_format": "b64_json"}).encode()
    req = urllib.request.Request(API, data=body, headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        data = json.loads(r.read())
    return base64.b64decode(data["data"][0]["b64_json"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--format", choices=("short", "long"), default="short")
    ap.add_argument("--only")
    ap.add_argument("--redo", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--old", action="store_true", help="old long prompt (before the Nov 6 rewrite)")
    ap.add_argument("--model", default=os.environ.get("XAI_IMAGE_MODEL", "grok-2-image"))
    a = ap.parse_args()

    ep = (ROOT / a.episode).resolve()
    style = json.loads((ROOT / "slides/style.json").read_text())
    shots = json.loads((ep / "shots.json").read_text())
    out = ROOT / "build/slides" / ep.name / "images"
    out.mkdir(parents=True, exist_ok=True)
    want = set(a.only.split(",")) if a.only else None
    key = os.environ.get("XAI_API_KEY")
    if not a.dry_run and not key:
        sys.exit("XAI_API_KEY is not set: the owner adds it in the cloud environment settings (see slides/README.md).")
    for name, shot in shots.items():
        if name.startswith("_") or (want and name not in want):
            continue
        dest = out / f"{name}.jpg"
        look = shots.get("_look") or ("docu" if a.format == "long" else None)  # long-form default look (Nov 5)
        p = prompt_for(style, {"look": look, **shot} if look else shot, a.format, a.old)
        if a.dry_run:
            print(f"--- {name}\n{p}\n")
            continue
        if dest.exists() and not a.redo:
            print(f"keep {dest.name}")
            continue
        dest.write_bytes(generate(p, key, a.model))
        print(f"made {dest.relative_to(ROOT)}", flush=True)


if __name__ == "__main__":
    main()
