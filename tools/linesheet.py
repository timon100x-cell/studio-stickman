"""Line-by-line image check sheets (Nov 7, after the car dealership review).

The first dealership check compared each picture with its PROMPT, and missed pictures that said something
different from the VOICE ("when the rain stops" over rain, SUVs "against the doors" in the middle of the room).
These sheets put every picture in story order with the line it plays under printed below it, and its neighbours
next to it, so it is checked against the story and against the pictures around it.

Usage:
  python3 -I tools/linesheet.py --episode story/<ep> [--images build/slides/<ep>/images] [--format long]
                                [--only shot1,shot2] [--out DIR]
Writes DIR/sheet01.jpg, sheet02.jpg, ... (12 pictures each) and DIR/checklist.md (default DIR: build/slides/<ep>/linesheets).
Numbers are the same as in the Grok prompt list (slides/grok_handoff.py). Code cards are skipped.

The check for every picture (also printed at the top of each sheet):
  1. Right place: the same room/building/landscape as the other pictures of that place (world sheet).
  2. Right props and people: same radio, bag, hatch, same Ron; nobody extra (no "ghost" Steff).
  3. Matches the line: what the voice says is what we see (weather, time of day, where things stand).
  4. Matches its neighbours: nothing jumps between this picture and the one before/after.
  5. Size and look: 16:9, art style, Steff's outfit, no writing.
"""
import argparse
import json
import sys
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "slides"))
from grok_handoff import image_size, shot_list, size_problem  # noqa: E402

CHECKS = ["1 right place", "2 right props + people, nobody extra", "3 matches the line",
          "4 matches its neighbours", "5 size + look"]
COLS, ROWS, TW = 3, 4, 600  # 12 pictures per sheet, each 600 px wide


def font(size, bold=False):
    from PIL import ImageFont  # Pillow only for drawing (story_order is used without it)
    for name in (("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"),):
        for d in ("/usr/share/fonts/truetype/dejavu", "/usr/share/fonts/dejavu", "/usr/share/fonts/TTF"):
            p = Path(d) / name
            if p.exists():
                return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()


def story_order(script, shots):
    """[(shot, [lines it plays under])] in the order the viewer sees them; a shot that comes back is listed again."""
    out = []
    for ln in script["lines"]:
        words = (ln.get("caption") or ln.get("say", "")).split()
        cuts = sorted(ln.get("cuts", []))
        pieces = [(ln["shot"], " ".join(words[:cuts[0][0]] if cuts else words))]
        for k, (wi, shot) in enumerate(cuts):
            end = cuts[k + 1][0] if k + 1 < len(cuts) else len(words)
            pieces.append((shot, " ".join(words[wi:end])))
        for _, shot in ln.get("after", []):  # cuts in the pause after the line (montage end, labelled cut-out)
            pieces.append((shot, "(no voice: pause after the line)"))
        for shot, text in pieces:
            if "card" in (shots.get(shot) or {}) or not text:
                continue
            if out and out[-1][0] == shot:
                out[-1][1].append(text)
            else:
                out.append((shot, [text]))
    return out


def find(images, shot):
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        if (images / f"{shot}{ext}").exists():
            return images / f"{shot}{ext}"
    return None


def main():
    from PIL import Image, ImageDraw
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--images")
    ap.add_argument("--format", choices=("short", "long"), default="long")
    ap.add_argument("--only", help="comma-separated shot names (e.g. just the redos)")
    ap.add_argument("--out")
    a = ap.parse_args()
    ep = (ROOT / a.episode).resolve()
    images = Path(a.images) if a.images else ROOT / "build/slides" / ep.name / "images"
    out = Path(a.out) if a.out else ROOT / "build/slides" / ep.name / "linesheets"
    out.mkdir(parents=True, exist_ok=True)
    script = json.loads((ep / "script.json").read_text())
    shots = json.loads((ep / "shots.json").read_text())
    number = {n: i for i, (n, _) in enumerate(shot_list(ep, a.format), 1)}
    order = story_order(script, shots)
    want = set(a.only.split(",")) if a.only else None

    th = TW * 9 // 16
    f_num, f_txt, f_head = font(26, True), font(19), font(24, True)
    tile_h = th + 44 + 6 * 24
    per = COLS * ROWS
    rows_md = ["# Image check: " + ep.name, "", "Check each picture against its line and its neighbours. "
               "Mark a problem with what is wrong, in plain words.", "",
               "| # | Shot | Line | " + " | ".join(c.split(" ", 1)[1] for c in CHECKS) + " | Problem |",
               "|---|---|---|" + "---|" * len(CHECKS) + "---|"]
    picked = [(i, s, t) for i, (s, t) in enumerate(order) if not want or s in want]
    sheets = 0
    for p in range(0, len(picked), per):
        page = picked[p:p + per]
        W, H = COLS * (TW + 20) + 20, 70 + ROWS * (tile_h + 20)
        im = Image.new("RGB", (W, H), (24, 24, 28))
        d = ImageDraw.Draw(im)
        d.text((20, 20), "Check: " + "   ".join(CHECKS), fill=(255, 220, 90), font=f_head)
        for k, (i, shot, texts) in enumerate(page):
            x, y = 20 + (k % COLS) * (TW + 20), 70 + (k // COLS) * (tile_h + 20)
            src = find(images, shot)
            if src:
                pic = Image.open(src).convert("RGB")
                pic.thumbnail((TW, th))
                im.paste(pic, (x + (TW - pic.width) // 2, y + (th - pic.height) // 2))
                warn = size_problem(image_size(src), a.format)
            else:
                d.rectangle([x, y, x + TW, y + th], fill=(70, 70, 76))
                d.text((x + 20, y + th // 2 - 12), "MISSING IMAGE", fill=(255, 255, 255), font=f_head)
                warn = "missing"
            n = number.get(shot, "?")
            d.text((x, y + th + 6), f"{n}  {shot}" + ("   (again)" if any(s == shot for _, s, _ in picked[:p + k]) else ""),
                   fill=(255, 220, 90), font=f_num)
            body = textwrap.wrap(" / ".join(texts), 58)[:6]
            for r, row in enumerate(body):
                d.text((x, y + th + 40 + r * 24), row, fill=(235, 235, 235), font=f_txt)
            if warn and warn != "missing" and "too small" in warn:
                d.text((x + TW - 110, y + 6), "SMALL", fill=(255, 80, 80), font=f_num)
            rows_md.append(f"| {n} | {shot} | {' / '.join(texts)[:160]} |" + " |" * len(CHECKS) + " |")
        sheets += 1
        im.save(out / f"sheet{sheets:02d}.jpg", quality=85)
    (out / "checklist.md").write_text("\n".join(rows_md) + "\n")
    print(f"wrote {sheets} sheet(s) + checklist.md in {out}  ({len(picked)} pictures in story order)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
