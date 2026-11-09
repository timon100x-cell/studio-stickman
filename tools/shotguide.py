"""Shot guide: what every image should show, for the owner's own image check (Nov 9 2026).

timon checks every Grok image himself, but had no clear overview of what each picture should show. This writes ONE
phone page per episode, in the same numbers and file names as the Grok prompt list (slides/grok_handoff.py), so he can
open it as soon as the prompts go out and keep it next to the Render folder:
  - the voice line(s) the picture plays under, with the line before and after it,
  - what it must show (scene, light, camera), who is in it (Steff yes/no, side characters),
  - "edit of #N" / "same place as #N", and the fixed world-sheet look of every place, prop and person in it,
  - the picture itself once it is in the images folder (small copy), and an OK / problem mark + note per picture,
    kept in his own browser.

Usage:
  python3 -I tools/shotguide.py --episode story/<ep> [--names cd] [--format long] [--images DIR] [--out FILE]
Default out: build/slides/<ep>/shot-guide.html. Publish it as an artifact so it opens on the phone.
"""
import argparse
import base64
import html
import io
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "slides"))
sys.path.insert(0, str(ROOT / "tools"))
from grok_handoff import shot_list  # noqa: E402
from imagegen import has_steff  # noqa: E402
from linesheet import story_order  # noqa: E402


def thumb(images, name, width=560):
    if not images:
        return None
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        p = Path(images) / f"{name}{ext}"
        if p.exists():
            from PIL import Image  # only needed when pictures are embedded
            im = Image.open(p).convert("RGB")
            im.thumbnail((width, width))
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=72)
            return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    return None


def prompt_names(dirs):
    """{shot: (number, file stem)} from prompt files already uploaded (cd-05-office_door.txt, cd-02b-x_v2.txt...),
    so the guide uses exactly the names in Drive even if shots were added later; the newest _vN wins."""
    out = {}
    for d in dirs or []:
        for f in sorted(Path(d).glob("*.txt")):
            m = re.match(r"^[A-Za-z0-9]+-(\d+[a-z]?)-(.+?)(?:_v(\d+))?$", f.stem)
            if m and int(m.group(3) or 1) >= out.get(m.group(2), (None, None, 0))[2]:
                out[m.group(2)] = (m.group(1), f.stem, int(m.group(3) or 1))
    return out


def build(ep, fmt, names, images, prompts=None):
    script = json.loads((ep / "script.json").read_text())
    shots = json.loads((ep / "shots.json").read_text())
    world = shots.get("_world", {})
    listed = shot_list(ep, fmt)
    number = {n: i for i, (n, _) in enumerate(listed, 1)}
    fname = (lambda n: f"{names}-{number[n]:02d}-{n}") if names else (lambda n: f"{number[n]:02d}-{n}")
    sent = prompt_names(prompts)
    if sent:  # use the numbers and names that were really uploaded
        number = {n: sent[n][0].lstrip("0") if n in sent else f"{number[n]}?" for n in number}
        fname = lambda n: sent[n][1] if n in sent else f"(no prompt file) {n}"
    order = story_order(script, shots)  # [(shot, [texts])] as the viewer sees them, cards left out
    plays = {}
    for k, (shot, texts) in enumerate(order):
        before = order[k - 1] if k else None
        after = order[k + 1] if k + 1 < len(order) else None
        plays.setdefault(shot, []).append({
            "pos": k + 1, "text": " ".join(texts),
            "before": {"n": number.get(before[0]), "text": " ".join(before[1])} if before else None,
            "after": {"n": number.get(after[0]), "text": " ".join(after[1])} if after else None})
    days, cur = {}, None  # which DAY each shot first plays in (docu "day" lines)
    for ln in script["lines"]:
        cur = ln.get("day") or cur
        for s in [ln["shot"]] + [c[1] for c in ln.get("cuts", [])]:
            days.setdefault(s, cur)
    items = []
    for name, s in listed:
        steff = has_steff(s) if s.get("scene") else False
        base = s.get("same_as") or s.get("same_place")
        items.append({
            "n": number[name], "file": fname(name), "shot": name, "day": days.get(name),
            "lines": plays.get(name, []),
            "scene": s.get("change") if s.get("same_as") else s.get("scene"),
            "full_scene": s.get("scene") if s.get("same_as") and s.get("scene") != s.get("change") else None,
            "light": s.get("light"), "camera": s.get("camera"),
            "steff": bool(steff), "cast": [c for c in s.get("cast", []) if c.lower() != "steff"],
            "edit_of": {"n": number.get(s["same_as"]), "file": fname(s["same_as"])} if s.get("same_as") in number else None,
            "place_of": {"n": number.get(s["same_place"]), "file": fname(s["same_place"])}
            if s.get("same_place") in number else None,
            "world": [{"key": w, "kind": world.get(w, {}).get("kind", ""), "desc": world.get(w, {}).get("desc", ""),
                       "base": number.get(world.get(w, {}).get("base"))} for w in s.get("world", [])],
            "img": thumb(images, name),
            "base_n": number.get(base),
        })
    return {"title": script.get("title") or ep.name, "episode": ep.name, "count": len(items),
            "unused": [i["n"] for i in items if not i["lines"]], "items": items}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--episode", required=True)
    ap.add_argument("--names", help='Drive file name prefix, as in grok_handoff (e.g. "cd")')
    ap.add_argument("--format", choices=("short", "long"), default="long")
    ap.add_argument("--images", help="folder with the images so far (shot names), embedded as small copies")
    ap.add_argument("--prompts", nargs="+", help="folder(s) of uploaded prompt .txt files: use their numbers + names")
    ap.add_argument("--out")
    a = ap.parse_args()
    ep = (ROOT / a.episode).resolve()
    data = build(ep, a.format, a.names, a.images, a.prompts)
    out = Path(a.out) if a.out else ROOT / "build/slides" / ep.name / "shot-guide.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    page = (ROOT / "tools/shotguide.html").read_text()
    blob = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    page = page.replace("__TITLE__", html.escape(ep.name.replace("-", " ").title())).replace("__DATA__", blob)
    out.write_text(page)
    print(f"wrote {out} ({data['count']} pictures"
          + (f"; never on screen: {', '.join(map(str, data['unused']))}" if data["unused"] else "") + ")")
    return 0


if __name__ == "__main__":
    sys.exit(main())
