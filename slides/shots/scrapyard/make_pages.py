"""Writes one shot page per Scrapyard picture from the short bodies in shots_*.py (same folder).

Each page loads the drawing kit, motion.js, the places it needs (places/*.js) and lib.js, then runs its body
(a motionShot({...}) call) and motionReady(DUR). DUR comes from ?dur= (the time the shot is on screen).
Extra detail layers (Nov 18) live in details.py: DETAILS[name] = JS list items {after, draw|live, depth?},
added to the shot's layers by lib.js (see "detail layers").
Usage: python3 slides/shots/scrapyard/make_pages.py            # (re)writes every page listed in the shot files
"""
import importlib.util
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
HEAD = """<!doctype html>
<html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style></head>
<body><canvas id="c"></canvas>
<script src="../../draw/kit.js"></script><script src="../../draw/figures.js"></script><script src="../../draw/cast.js"></script><script src="../../draw/world.js"></script>
<script src="../../motion/motion.js"></script>
"""


def page(name, spec, detail=""):
    places = "".join(f'<script src="places/{p}.js"></script>\n' for p in spec.get("places", []))
    extra = f"const DETAIL = [\n{detail.strip()}\n];\n" if detail.strip() else ""
    return (HEAD + places + '<script src="lib.js"></script>\n<script>\n'
            + f"// {name}: {spec['what']}\n" + extra + spec["js"].strip() + "\nmotionReady(DUR);\n</script></body></html>\n")


def main():
    n = 0
    dsp = importlib.util.spec_from_file_location("details", HERE / "details.py")
    dmod = importlib.util.module_from_spec(dsp)
    dsp.loader.exec_module(dmod)
    for f in sorted(HERE.glob("shots_*.py")):
        sp = importlib.util.spec_from_file_location(f.stem, f)
        mod = importlib.util.module_from_spec(sp)
        sp.loader.exec_module(mod)
        for name, spec in mod.SHOTS.items():
            (HERE / f"{name}.html").write_text(page(name, spec, dmod.DETAILS.get(name, "")))
            n += 1
    print(f"wrote {n} pages")


if __name__ == "__main__":
    sys.exit(main())
