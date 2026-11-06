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
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.x.ai/v1/images/generations"


def prompt_for(style, shot, fmt):
    look = shot.get("look")  # e.g. "gritty": swaps in style.json looks.<name> (style, steff, others)
    if look:
        style = {**style, **style["looks"][look]}
    # "outfit": "gown" / "tech" / ... picks style["steff_<outfit>"] (falls back to the normal Steff)
    who = style.get(f"steff_{shot['outfit']}", style["steff"]) if shot.get("outfit") else style["steff"]
    framing = "Vertical 9:16 frame." if fmt == "short" else "Wide 16:9 frame."
    return f"{framing} {style['style']} {who} {style['others']} Scene: {shot['scene']}"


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
        p = prompt_for(style, {"look": look, **shot} if look else shot, a.format)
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
