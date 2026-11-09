#!/usr/bin/env python3
"""Thumbnail maker for Steff's Sticky Events (1280x720 YouTube thumbnails).

Puts big outlined text on a Grok picture in the style of the reference database
(thumbs/references.json, images in /mnt/project-files/thumbnail-db/):
two short lines (white, then yellow), thick black outline, optional red rounded label.

  python3 tools/thumbnail.py make  PIC.jpg --text "NO WAY|DOWN" --label SURROUNDED -o out.jpg
  python3 tools/thumbnail.py split DAY1.jpg DAY30.jpg --text "DAY 1|DAY 30" -o out.jpg
  python3 tools/thumbnail.py sheet -o refs.jpg          # contact sheet of the references (--role full|scene)
  python3 tools/thumbnail.py learn                      # what the text references share + scene ideas

Every make/split also writes <out>-phone.jpg: the thumbnail at the size a phone shows it.
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "thumbs/references.json"
IMG_DIR = Path("/mnt/project-files/thumbnail-db")
W, H = 1280, 720
FONTS = ["/usr/share/fonts/opentype/inter/Inter-Black.otf",
         "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]
WHITE, YELLOW, RED, DARKRED = (255, 255, 255), (255, 206, 64), (214, 58, 52), (150, 20, 20)
STYLES = {  # line 1 colour, line 2 colour (from the references: 13, 16, 19 = classic; 15 = danger)
    "classic": (WHITE, YELLOW),
    "danger": (WHITE, RED),
    "white": (WHITE, WHITE),
}
PHONE_W = 246  # about how wide YouTube shows a thumbnail in the phone feed sidebar / search list


def font(size):
    for f in FONTS:
        if Path(f).exists():
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def load_db():
    return json.loads(DB.read_text(encoding="utf-8"))


def base(path, flip=False, punch=True):
    im = Image.open(path).convert("RGB")
    im = ImageOps.fit(im, (W, H), Image.LANCZOS)  # crop to 16:9, no stretching
    if flip:
        im = ImageOps.mirror(im)
    if punch:  # a little more contrast and colour, like the references
        im = ImageEnhance.Contrast(im).enhance(1.15)
        im = ImageEnhance.Color(im).enhance(1.15)
        im = ImageEnhance.Brightness(im).enhance(1.05)
    return im


def stroke_for(size):
    return max(8, size // 9)


def text_box(s, size):
    d = ImageDraw.Draw(Image.new("RGB", (1, 1)))
    return d.textbbox((0, 0), s, font=font(size), stroke_width=stroke_for(size))


def fit_size(s, max_w, max_size):
    for size in range(max_size, 30, -2):
        l, t, r, b = text_box(s, size)
        if r - l <= max_w:
            return size
    return 30


def word(im, xy, s, size, fill, anchor="la"):
    """One line of thumbnail text: soft drop shadow, thick black outline."""
    f, sw = font(size), stroke_for(size)
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((xy[0] + 5, xy[1] + 7), s, font=f, anchor=anchor,
                            fill=(0, 0, 0, 170), stroke_width=sw, stroke_fill=(0, 0, 0, 170))
    sh = sh.filter(ImageFilter.GaussianBlur(5))
    im.paste(sh, (0, 0), sh)
    d = ImageDraw.Draw(im)
    d.text(xy, s, font=f, fill=fill, anchor=anchor, stroke_width=sw, stroke_fill=(0, 0, 0))
    return d.textbbox(xy, s, font=f, anchor=anchor, stroke_width=sw)


def badge(im, x, y, s, size=50, align="left", colour=RED):
    """Red rounded label (like the DAY 60 / DAY 90 labels in the references)."""
    d = ImageDraw.Draw(im)
    f = font(size)
    l, t, r, b = d.textbbox((0, 0), s, font=f)
    px, py = 26, 16
    w, h = r - l + 2 * px, b - t + 2 * py
    if align == "right":
        x -= w
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((x + 4, y + 6, x + w + 4, y + h + 6), 16, fill=(0, 0, 0, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(5))
    im.paste(sh, (0, 0), sh)
    d.rounded_rectangle((x, y, x + w, y + h), 16, fill=colour)
    d.text((x + px - l, y + py - t), s, font=f, fill=WHITE)
    return (x, y, x + w, y + h)


def busyness(im, box):
    """How much detail is in a region (edges). Text reads best on the calm side."""
    region = im.crop(box).convert("L").filter(ImageFilter.FIND_EDGES)
    hist = region.histogram()
    return sum(i * n for i, n in enumerate(hist)) / max(1, sum(hist))


def white_share(im, box):
    """Share of near-white, colourless pixels: Steff's (and most stickmen's) head is a white disc."""
    r, g, b = im.crop(box).split()
    lo = ImageChops.darker(r, ImageChops.darker(g, b))
    hi = ImageChops.lighter(r, ImageChops.lighter(g, b))
    mask = ImageChops.multiply(lo.point(lambda v: 255 if v > 225 else 0),
                               ImageChops.subtract(hi, lo).point(lambda v: 255 if v < 25 else 0))
    hist = mask.histogram()
    return hist[255] / max(1, sum(hist))


def pick_side(im, width):
    """Text goes where the face is NOT; if no clear face, on the calmer top corner."""
    lbox, rbox = (0, 0, width, int(H * 0.6)), (W - width, 0, W, int(H * 0.6))
    lw, rw = white_share(im, lbox), white_share(im, rbox)
    if max(lw, rw) > 0.01 and max(lw, rw) > 3 * min(lw, rw):
        return ("right" if lw > rw else "left"), "face"
    left, right = busyness(im, lbox), busyness(im, rbox)
    return ("left" if left <= right else "right"), "calmer"


def warnings_for(lines, label, db):
    out = []
    words = " ".join(lines + [label or ""]).split()
    rules = db.get("rules", {})
    if len(" ".join(lines).split()) > rules.get("text_words_max", 4):
        out.append(f"{len(' '.join(lines).split())} words in the big text; the references use 1-4")
    for bad in rules.get("avoid_words", []):
        if bad.lower() in " ".join(words).lower():
            out.append(f'"{bad}" is on the avoid list (thumbs/references.json rules)')
    return out


def lay_text(im, lines, label, side, width, style, max_size):
    c1, c2 = STYLES[style]
    x = 34 if side == "left" else W - 34
    anchor = "la" if side == "left" else "ra"
    size = min(fit_size(s, width, max_size) for s in lines)  # same size for both lines, like the refs
    y, boxes = 26, []
    for i, s in enumerate(lines):
        boxes.append(word(im, (x, y), s, size, c1 if i == 0 else c2, anchor))
        y = boxes[-1][3] + 14
    if label:
        boxes.append(badge(im, x, y + 12, label, align=side))
    return size, boxes


def phone_preview(im, out):
    small = im.resize((PHONE_W, round(PHONE_W * H / W)), Image.LANCZOS)
    sheet = Image.new("RGB", (W + PHONE_W + 30, H), (24, 24, 24))
    sheet.paste(im, (0, 0))
    sheet.paste(small, (W + 15, 15))
    p = out.with_name(out.stem + "-phone.jpg")
    sheet.save(p, quality=88)
    return p


def save(im, out, notes):
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, quality=94)
    p = phone_preview(im, out)
    print(f"wrote {out} (1280x720) + phone preview {p}")
    for n in notes:
        print("WARN", n)


def cmd_make(a):
    db = load_db()
    lines = [s.strip() for s in a.text.upper().split("|") if s.strip()]
    im = base(a.image, flip=a.flip, punch=not a.no_punch)
    width = int(W * a.width)
    side, why = (a.side, "your choice") if a.side != "auto" else pick_side(im, width)
    clean = im.copy()
    size, boxes = lay_text(im, lines, a.label.upper() if a.label else None, side, width, a.style, a.max_size)
    notes = warnings_for(lines, a.label, db)
    for b in boxes:  # does the text sit on a white face?
        box = tuple(int(v) for v in (max(0, b[0]), max(0, b[1]), min(W, b[2]), min(H, b[3])))
        if white_share(clean, box) > 0.04:
            notes.append("the text may touch a face; try --side, --flip or a smaller --width")
            break
    if size < 80:
        notes.append(f"text had to shrink to {size}px to fit; try fewer letters or a wider --width")
    print(f"text side: {side} ({'away from the face' if why == 'face' else why}), size {size}px")
    save(im, Path(a.out), notes)


def cmd_split(a):
    """Day 1 vs Day X: the same place twice, calm left, danger right (references 2, 5, timon-1)."""
    db = load_db()
    left_t, right_t = [s.strip().upper() for s in a.text.split("|")]
    half = W // 2
    im = Image.new("RGB", (W, H))
    for i, p in enumerate([a.left, a.right]):
        part = ImageOps.fit(Image.open(p).convert("RGB"), (half, H), Image.LANCZOS)
        im.paste(part, (i * half, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(half - 6, 0), (half + 10, 0), (half + 6, H), (half - 10, H)], fill=WHITE)
    size = min(fit_size(left_t, half - 70, 150), fit_size(right_t, half - 70, 150))
    y, anchor = (30, "ma") if a.text_pos == "top" else (H - 40, "md")
    word(im, (half // 2, y), left_t, size, WHITE, anchor)
    word(im, (half + half // 2, y), right_t, size, RED, anchor)
    if a.label:
        badge(im, half - 160, H - 140 if a.text_pos == "top" else 40, a.label.upper(), size=60)
    save(im, Path(a.out), warnings_for([left_t, right_t], a.label, db))


def used(db, role=None):
    """role None = every reference; "full" = text + layout refs; "scene" = format/setting/mood only."""
    return [r for r in db["references"] if role in (None, r.get("role"))]


def cmd_sheet(a):
    refs = used(load_db(), None if a.role == "all" else a.role)
    tw, th, cap, cols = 480, 270, 58, 4
    rows = (len(refs) + cols - 1) // cols
    s = Image.new("RGB", (cols * tw + (cols + 1) * 10, rows * (th + cap + 10) + 10), (18, 18, 18))
    d = ImageDraw.Draw(s)
    f = font(18)
    for i, r in enumerate(refs):
        x, y = 10 + (i % cols) * (tw + 10), 10 + (i // cols) * (th + cap + 10)
        p = IMG_DIR / r["image"]
        if p.exists():
            s.paste(ImageOps.fit(Image.open(p).convert("RGB"), (tw, th)), (x, y))
        else:
            d.text((x + 10, y + 10), "missing image", font=f, fill=RED)
        views = f"{r['views'] / 1e6:.1f}M · " if r.get("views") else ""
        d.text((x, y + th + 6), f"#{r.get('rank', '')} {r.get('role', '')} · {views}{r.get('channel', '')}"[:52],
               font=f, fill=YELLOW)
        d.text((x, y + th + 30), (r.get("title") or r.get("shows", ""))[:50], font=f, fill=WHITE)
    s.save(a.out, quality=88)
    print(f"wrote {a.out} ({len(refs)} references)")


def cmd_learn(a):
    db = load_db()
    refs = [r for r in used(db, "full") if r.get("text")]
    if not refs:
        print("no text references")
        return
    n = len(refs)
    words = [len(r["text"].replace("|", " ").split()) for r in refs]
    labels = [r["label"] for r in refs if r.get("label")]
    numbers = sum(any(ch.isdigit() for ch in r["text"]) for r in refs)
    questions = sum("?" in r["text"] for r in refs)
    print(f"{n} text references (role full)")
    print(f"- big text: {min(words)}-{max(words)} words, average {sum(words) / n:.1f}")
    print(f"- two lines: {sum('|' in r['text'] for r in refs)} of {n}")
    print(f"- a number in the big text: {numbers} of {n}; a question: {questions} of {n}")
    print(f"- red label: {len(labels)} of {n} ({', '.join(sorted(set(labels)))})")
    print("- texts: " + "; ".join(r["text"].replace("|", " ") for r in refs))
    print("\nScene ideas (format, setting and mood only, never their art; we draw in our own style):")
    for r in used(db, "scene"):
        print(f"- #{r['rank']} {r['shows']}")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    m = sub.add_parser("make", help="put text on one picture")
    m.add_argument("image")
    m.add_argument("--text", required=True, help='two lines split by |, e.g. "NO WAY|DOWN"')
    m.add_argument("--label", help="red rounded label under the text, e.g. SURROUNDED")
    m.add_argument("--side", choices=["auto", "left", "right"], default="auto",
                   help="where the text goes (auto = the calmer top corner)")
    m.add_argument("--flip", action="store_true", help="mirror the picture (move the face to the other side)")
    m.add_argument("--style", choices=sorted(STYLES), default="classic")
    m.add_argument("--width", type=float, default=0.44, help="max text width as part of the picture (0.44)")
    m.add_argument("--max-size", type=int, default=150)
    m.add_argument("--no-punch", action="store_true", help="keep the picture's colours as they are")
    m.add_argument("-o", "--out", required=True)
    s = sub.add_parser("split", help="Day 1 vs Day X split of two pictures")
    s.add_argument("left")
    s.add_argument("right")
    s.add_argument("--text", required=True, help='"DAY 1|DAY 30"')
    s.add_argument("--label")
    s.add_argument("--text-pos", choices=["top", "bottom"], default="top",
                   help="put the DAY words at the bottom when faces are at the top")
    s.add_argument("-o", "--out", required=True)
    c = sub.add_parser("sheet", help="contact sheet of the references")
    c.add_argument("--role", choices=["full", "scene", "all"], default="all",
                   help="full = text and layout refs, scene = format/setting/mood refs")
    c.add_argument("-o", "--out", default="build/thumbs/references.jpg")
    sub.add_parser("learn", help="what the text references share, plus the scene ideas")
    a = ap.parse_args(argv)
    if a.cmd == "sheet":
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    {"make": cmd_make, "split": cmd_split, "sheet": cmd_sheet, "learn": cmd_learn}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
