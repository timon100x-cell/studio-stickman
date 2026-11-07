"""Small movements on a still image (blink, breathe, head tilt, hand wiggle, light pulse, shake), made by code.

One short clip per shot, same framing as the still, for the docu edit's approved "small movements" list.
slides/render.py uses <images>/<shot>.mp4 instead of the still when it exists (looped to the shot length).

  python3 -I tools/micromove.py --moves story/<ep>/moves.json --images DIR_WITH_1920x1080_STILLS --out DIR [--only shot]

moves.json: {"<shot>": {"ops": [...], "dur": 10}}; all coordinates in 1920x1080 image pixels.
  breathe {"box": [x0,y0,x1,y1], "amp": px, "period": s}      body rises/falls, bottom of box fixed
  breathe {"ellipse": [cx,cy,rx,ry], "amp": px, "period": s}  same, soft ellipse (lying body, bag)
  blink   {"eyes": [[cx,cy,rx,ry], ...], "times": [s, ...]}   lids in the sampled face colour
  tilt    {"ellipse": [cx,cy,rx,ry], "pivot": [x,y], "deg": d, "period": s}
  wiggle  {"ellipse": [...], "amp": [ax,ay], "freq": hz}       small fast motion (writing hand)
  pulse   {"center": [x,y], "r": px, "color": [r,g,b], "period": s}   a light that blinks
  shake   {"ellipse": [...], "amp": px, "rate": hz}            irregular rattle
Pick periods that divide "dur" so the loop has no seam.
"""
import argparse
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, FPS = 1920, 1080, 30
ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)


def smooth(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def ellipse_w(e, feather=1.5):
    cx, cy, rx, ry = e
    r = np.sqrt(((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2)
    return 1 - smooth(1.0, feather, r)


def box_w(b):
    x0, y0, x1, y1 = b
    cx, rx = (x0 + x1) / 2, (x1 - x0) / 2
    horiz = 1 - smooth(1.0, 1.5, np.abs(xs - cx) / rx)
    vert = smooth(y1, y0, ys)  # 0 at the bottom edge, 1 at the top
    above = np.where(ys < y0, 1 - smooth(y0, y0 - (y1 - y0) * 0.6, ys), 1.0)
    return horiz * vert * above


def remap(a, dx, dy):
    sx = np.clip(xs - dx, 0, W - 1.001)
    sy = np.clip(ys - dy, 0, H - 1.001)
    x0, y0 = sx.astype(np.int32), sy.astype(np.int32)
    fx, fy = (sx - x0)[..., None], (sy - y0)[..., None]
    out = (a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy
    return out


def lid_amount(t, times):
    best = 0.0
    for b in times:
        d = t - b
        if 0 <= d < 0.07:
            best = max(best, d / 0.07)
        elif 0.07 <= d < 0.13:
            best = 1.0
        elif 0.13 <= d < 0.24:
            best = max(best, 1 - (d - 0.13) / 0.11)
    return best


def face_colour(img, cx, cy, rx, ry):
    """Median colour of a ring just above the eye (the face, not the eye)."""
    a = np.asarray(img).reshape(-1, 3)
    r = np.sqrt(((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2).reshape(-1)
    ring = (r > 1.25) & (r < 1.6) & (ys.reshape(-1) < cy - ry * 0.3)
    return tuple(int(v) for v in np.median(a[ring], axis=0))


def draw_blink(img, eyes, f, colours):
    if f <= 0:
        return img
    img = img.copy()
    d = ImageDraw.Draw(img)
    for (cx, cy, rx, ry), col in zip(eyes, colours):
        # upper lid comes down, lower lid comes up a little; they meet just below the middle
        top, bot, meet = cy - ry * 1.12, cy + ry * 1.12, cy + ry * 0.2
        edge = top + f * (meet - top)
        low = bot - f * (bot - meet)
        mask = Image.new("L", img.size, 0)
        md = ImageDraw.Draw(mask)
        md.ellipse([cx - rx * 1.12, cy - ry * 1.12, cx + rx * 1.12, cy + ry * 1.12], fill=255)
        if f < 0.98:
            md.rectangle([0, edge, W, low], fill=0)
        mask = mask.filter(ImageFilter.GaussianBlur(1.2))
        img.paste(Image.new("RGB", img.size, col), (0, 0), mask)
        lw = max(3, round(min(rx, ry) * 0.22))
        half = rx * (0.95 if f >= 1 else math.sqrt(max(0.0, 1 - ((edge - cy) / (ry * 1.12)) ** 2)))
        if half > 2:
            d.arc([cx - half, edge - ry * 0.25, cx + half, edge + ry * 0.35], 15, 165, fill=(22, 20, 20), width=lw)
    return img


def make(shot, spec, src, out):
    base = Image.open(src).convert("RGB").resize((W, H), Image.LANCZOS)
    dur = spec.get("dur", 10.0)
    ops = spec["ops"]
    pre = []
    for op in ops:
        k = op["op"]
        if k == "breathe":
            pre.append(box_w(op["box"]) if "box" in op else ellipse_w(op["ellipse"]))
        elif k in ("tilt", "wiggle", "shake"):
            pre.append(ellipse_w(op["ellipse"]))
        else:
            pre.append(None)
    blink_cols = {}
    for i, op in enumerate(ops):
        if op["op"] == "blink":
            blink_cols[i] = [tuple(op["lid"]) if "lid" in op else face_colour(base, *e) for e in op["eyes"]]
    rng = np.random.default_rng(7)
    shake_noise = {}
    for i, op in enumerate(ops):
        if op["op"] == "shake":
            n = int(dur * op.get("rate", 12)) + 2
            shake_noise[i] = rng.uniform(-1, 1, (n, 2))
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-crf", "16", "-preset", "medium",
                           "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out)], stdin=subprocess.PIPE)
    N = int(round(dur * FPS))
    for fi in range(N):
        t = fi / FPS
        img = base
        for i, op in enumerate(ops):
            if op["op"] == "blink":
                img = draw_blink(img, op["eyes"], lid_amount(t, op["times"]), blink_cols[i])
        a = np.asarray(img, dtype=np.float32)
        dx = np.zeros((H, W), np.float32)
        dy = np.zeros((H, W), np.float32)
        glow = None
        for i, op in enumerate(ops):
            k, w = op["op"], pre[i]
            if k == "breathe":
                dy += -op["amp"] * math.sin(2 * math.pi * t / op["period"]) * w
            elif k == "tilt":
                ang = math.radians(op["deg"] * math.sin(2 * math.pi * t / op.get("period", dur) + 0.4))
                px, py = xs - op["pivot"][0], ys - op["pivot"][1]
                dx += (px * math.cos(ang) - py * math.sin(ang) - px) * w
                dy += (px * math.sin(ang) + py * math.cos(ang) - py) * w
            elif k == "wiggle":
                ph = 2 * math.pi * op["freq"] * t
                dx += op["amp"][0] * math.sin(ph) * w
                dy += op["amp"][1] * math.sin(2 * ph + 0.7) * w
            elif k == "shake":
                nz = shake_noise[i]
                u = t * op.get("rate", 12)
                j = int(u)
                v = nz[j] + (nz[j + 1] - nz[j]) * (u - j)
                dx += op["amp"] * v[0] * w
                dy += op["amp"] * v[1] * w
            elif k == "pulse":
                cx, cy = op["center"]
                level = 0.5 + 0.5 * math.cos(2 * math.pi * t / op.get("period", 1.0))
                g = np.exp(-(((xs - cx) ** 2 + (ys - cy) ** 2) / (2 * op["r"] ** 2)))[..., None]
                c = np.array(op.get("color", [255, 40, 30]), np.float32)
                add = g * c * (level - 0.5) * op.get("strength", 0.9)
                glow = add if glow is None else glow + add
        frame = remap(a, dx, dy) if (dx.any() or dy.any()) else a
        if glow is not None:
            frame = frame + glow
        ff.stdin.write(np.clip(frame, 0, 255).astype(np.uint8).tobytes())
    ff.stdin.close()
    ff.wait()
    print(f"{shot}: {out} ({dur:.0f} s)", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--moves", required=True)
    ap.add_argument("--images", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--only")
    a = ap.parse_args()
    spec = json.loads(Path(a.moves).read_text())
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for shot, s in spec.items():
        if shot.startswith("_") or (a.only and shot != a.only):
            continue
        src = next((p for p in sorted(Path(a.images).glob(f"{shot}.*")) if p.suffix != ".mp4"), None)
        if src is None:
            print(f"{shot}: no image, skipped")
            continue
        make(shot, s, src, out / f"{shot}.mp4")


if __name__ == "__main__":
    main()
