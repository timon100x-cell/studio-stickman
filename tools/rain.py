"""Rain effects on a still image, made by code (free, no downloads). Owner's ask, Nov 8 2026.

Two looks, each written as a short seamless loop <shot>.mp4 that slides/render.py uses instead of the still
(looped to the shot length, same as the small-movement clips from tools/micromove.py):

  outside  falling rain over the whole picture: three depth layers of slanted streaks (far = thin and faint,
           near = thick, fast, soft), a light grey mist, and a slightly darker, cooler picture.
  glass    rain on a window seen from inside: still drops that bend the view behind them like small lenses,
           a few drops that run down and leave a wet trail, faint rain falling outside, and the view
           through the glass a little soft. Only inside the "glass" boxes, never on what stands in front.

  python3 -I tools/rain.py --image IMG --out OUT.mp4 --look outside|glass [--glass x0,y0,x1,y1 ...]
                            [--exclude x0,y0,x1,y1 ...] [--strength 1.0] [--dur 4] [--seed 1]
  python3 -I tools/rain.py --episode story/<ep> --images DIR --out DIR     (every shot with "rain" in shots.json)

shots.json: "rain": "outside" or "rain": {"look": "glass", "glass": [[x0,y0,x1,y1], ...], "exclude": [[...]],
"strength": 1.0, "slant": "auto"}. The rain falls the same way as the rain drawn in the picture
(measured), unless "slant" gives it (sideways pixels per pixel down, + = to the right).
Boxes are in 1920x1080 picture pixels (the image is scaled to 1920x1080 first, like micromove).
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


def load(path):
    im = Image.open(path).convert("RGB")
    # cover 1920x1080 (crop the overflow), the same framing render.py uses
    s = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    l, t = (im.width - W) // 2, (im.height - H) // 2
    return im.crop((l, t, l + W, t + H))


def rain_slant(img):
    """Which way the rain already drawn in the picture falls: sideways pixels per pixel down (+ = to the right).
    Thin bright streaks have a mostly sideways edge; the median of their angles is the rain direction.
    Pictures with no drawn rain read close to 0 (straight down), from window frames and posts."""
    g = img.convert("L")
    hp = np.asarray(g, np.float32) - np.asarray(g.filter(ImageFilter.GaussianBlur(3)), np.float32)
    gy, gx = np.gradient(hp)
    w = gx * gx + gy * gy
    sel = (np.abs(gx) > 2.5 * np.abs(gy)) & (w > np.percentile(w, 90))
    if sel.sum() < 2000:
        return 0.0
    return float(np.clip(np.median(-gy[sel] / gx[sel]), -0.6, 0.6))


def box_mask(boxes, feather=30):
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    for b in boxes:
        d.rectangle(b, fill=255)
    if feather:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m, np.float32) / 255


def glass_mask(glass, exclude, feather=30):
    m = box_mask(glass, feather) if glass else np.ones((H, W), np.float32)
    if exclude:
        m *= 1 - box_mask(exclude, feather // 2)
    return m


def remap(a, dx, dy):
    sx = np.clip(xs + dx, 0, W - 1.001)
    sy = np.clip(ys + dy, 0, H - 1.001)
    x0, y0 = sx.astype(np.int32), sy.astype(np.int32)
    fx, fy = (sx - x0)[..., None], (sy - y0)[..., None]
    return (a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy) + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy


class Streaks:
    """Falling rain streaks that loop seamlessly over `dur` seconds."""

    # (count per 1920x1080, length px, width px, alpha, laps per loop, blur)
    LAYERS = [(520, 34, 1, 0.20, 3, 0), (240, 62, 2, 0.28, 5, 0.6), (60, 120, 4, 0.22, 8, 2.2)]

    def __init__(self, rng, dur, strength=1.0, slant=0.18, layers=None):
        self.dur, self.slant, self.layers = dur, slant, []
        for n, ln, wd, al, laps, blur in (layers or self.LAYERS):
            n = int(n * strength)
            span = H + ln + 40
            self.layers.append(dict(x=rng.uniform(-200, W + 200, n), y=rng.uniform(0, span, n),
                                    len=ln * rng.uniform(0.7, 1.3, n), a=al * rng.uniform(0.5, 1.0, n),
                                    wd=wd, laps=laps, span=span, blur=blur))

    def alpha(self, t):
        """Grey-white streak layer for time t, as an alpha array 0..1."""
        out = np.zeros((H, W), np.float32)
        for L in self.layers:
            im = Image.new("L", (W, H), 0)
            d = ImageDraw.Draw(im)
            dy = L["laps"] * L["span"] * t / self.dur
            y = (L["y"] + dy) % L["span"] - L["len"] - 20
            x = L["x"] + self.slant * (y + L["len"])
            for xi, yi, li, ai in zip(x, y, L["len"], L["a"]):
                d.line([(xi, yi), (xi + self.slant * li, yi + li)], fill=int(255 * ai), width=L["wd"])
            if L["blur"]:
                im = im.filter(ImageFilter.GaussianBlur(L["blur"]))
            out = np.maximum(out, np.asarray(im, np.float32) / 255)
        return out


def outside_frames(img, dur, strength, seed, slant):
    rng = np.random.default_rng(seed)
    base = np.asarray(img, np.float32)
    # rain light: a touch darker, less colour, a little blue
    grey = base.mean(axis=2, keepdims=True)
    base = (base * 0.75 + grey * 0.25) * 0.9 + np.array([-2, 0, 6], np.float32)
    mist = np.asarray(Image.new("L", (W, H)), np.float32)  # flat light mist, stronger near the top
    mist = (0.07 * strength) * (1 - ys / H * 0.5)
    base = base * (1 - mist[..., None]) + 205 * mist[..., None]
    rain = Streaks(rng, dur, strength, slant=slant)
    col = np.array([215, 222, 230], np.float32)
    for f in range(round(dur * FPS)):
        a = rain.alpha(f / FPS)[..., None]
        yield np.clip(base * (1 - a) + col * a, 0, 255).astype(np.uint8)


def drop_field(cx, cy, r, dx, dy, shade, k=0.9):
    """Adds one round drop to the displacement (lens) and shading fields, in place, inside its bounding box."""
    x0, x1 = int(max(0, cx - r - 2)), int(min(W, cx + r + 3))
    y0, y1 = int(max(0, cy - r * 1.25 - 2)), int(min(H, cy + r * 1.25 + 3))
    if x1 <= x0 or y1 <= y0:
        return
    u = (xs[y0:y1, x0:x1] - cx) / r
    v = (ys[y0:y1, x0:x1] - cy) / (r * 1.2)  # drops hang a little long
    d2 = u * u + v * v
    inside = d2 < 1
    h = np.sqrt(np.clip(1 - d2, 0, 1))
    # a drop works as a small lens: it shows the scene flipped and pulled in from around it
    dx[y0:y1, x0:x1] = np.where(inside, -u * r * k * (0.4 + h), dx[y0:y1, x0:x1])
    dy[y0:y1, x0:x1] = np.where(inside, -v * r * k * (0.4 + h), dy[y0:y1, x0:x1])
    # dark rim at the bottom edge, bright spot top-left
    rim = inside * np.clip((d2 - 0.6) / 0.4, 0, 1) * np.clip(0.3 + v, 0, 1) * -0.22
    spot = np.exp(-(((u + 0.35) ** 2 + (v + 0.4) ** 2) / 0.04)) * inside * 0.7
    shade[y0:y1, x0:x1] = np.where(inside, rim + spot, shade[y0:y1, x0:x1])


def glass_frames(img, dur, strength, seed, glass, exclude, slant):
    rng = np.random.default_rng(seed)
    m = glass_mask(glass, exclude)
    pts_ok = glass_mask(glass, exclude, feather=0)  # drops only where the glass is clearly visible
    base = np.asarray(img, np.float32)
    soft = np.asarray(img.filter(ImageFilter.GaussianBlur(2.2)), np.float32)
    behind = base * (1 - m[..., None]) + (soft * 0.92 + 8) * m[..., None]  # view through wet glass: soft, a bit hazy

    def spots(n, r0, r1):
        out = []
        while len(out) < n:
            x, y = rng.uniform(0, W), rng.uniform(0, H)
            if pts_ok[int(y), int(x)] > 0.5:
                out.append((x, y, rng.uniform(r0, r1)))
        return out

    area = max(0.05, float(pts_ok.mean()))
    dx0, dy0, sh0 = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    for x, y, r in spots(int(900 * area * strength), 1.5, 4) + spots(int(260 * area * strength), 4, 9):
        drop_field(x, y, r, dx0, dy0, sh0)
    # running drops: each slides down once or twice per loop, wobbling a little, leaving a trail of tiny beads
    runners = [dict(x=x, y=y, r=rng.uniform(7, 11), laps=int(rng.integers(1, 3)), ph=rng.uniform(0, 1),
                    wob=rng.uniform(0, 6.28)) for x, y, _ in spots(max(3, int(14 * area * strength)), 1, 2)]
    y_top = min(b[1] for b in glass) if glass else 0
    y_bot = max(b[3] for b in glass) if glass else H
    far = Streaks(rng, dur, strength * 0.8, slant=slant, layers=[(380, 40, 1, 0.18, 3, 0.5), (120, 70, 2, 0.16, 5, 1.2)])
    for f in range(round(dur * FPS)):
        t = f / FPS
        dx, dy, sh = dx0.copy(), dy0.copy(), sh0.copy()
        for R in runners:
            p = (R["ph"] + R["laps"] * t / dur) % 1.0
            span = y_bot - y_top + 60
            cy = y_top - 30 + span * p
            cx = R["x"] + 4 * math.sin(R["wob"] + cy / 40)
            if pts_ok[int(np.clip(cy, 0, H - 1)), int(np.clip(cx, 0, W - 1))] > 0.5:
                drop_field(cx, cy, R["r"], dx, dy, sh)
            for j in range(1, 9):  # trail of beads above it
                ty = cy - j * 14
                tx = R["x"] + 4 * math.sin(R["wob"] + ty / 40)
                if ty > y_top and pts_ok[int(np.clip(ty, 0, H - 1)), int(np.clip(tx, 0, W - 1))] > 0.5:
                    drop_field(tx, ty, max(1.2, R["r"] * 0.28), dx, dy, sh)
        frame = remap(behind, dx, dy)
        a = (far.alpha(t) * m)[..., None]
        frame = frame * (1 - a) + np.array([210, 218, 228], np.float32) * a
        frame = frame + 255 * sh[..., None] * m[..., None]
        yield np.clip(frame, 0, 255).astype(np.uint8)


def write(frames, out, crf=16):
    out.parent.mkdir(parents=True, exist_ok=True)
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", str(crf),
                          "-pix_fmt", "yuv420p", str(out)], stdin=subprocess.PIPE)
    for fr in frames:
        p.stdin.write(fr.tobytes())
    p.stdin.close()
    if p.wait():
        raise SystemExit(f"ffmpeg failed for {out}")


def make(image, out, spec, dur=4.0, seed=1):
    spec = {"look": spec} if isinstance(spec, str) else dict(spec)
    img = load(image)
    k = float(spec.get("strength", 1.0))
    # same direction as the rain in the picture (owner, Nov 8); "slant" in the spec overrides
    slant = spec.get("slant")
    slant = rain_slant(img) if slant in (None, "auto") else float(slant)
    if spec["look"] == "outside":
        frames = outside_frames(img, dur, k, seed, slant)
    elif spec["look"] == "glass":
        frames = glass_frames(img, dur, k, seed, spec.get("glass") or [], spec.get("exclude") or [], slant)
    else:
        raise SystemExit(f"unknown rain look {spec['look']!r} (outside or glass)")
    write(frames, Path(out))
    print(f"wrote {out} ({spec['look']}, {dur:g}s loop, rain slant {slant:+.2f})")


def boxes(vals):
    return [[float(v) for v in s.split(",")] for s in vals or []]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--image")
    ap.add_argument("--episode")
    ap.add_argument("--images")
    ap.add_argument("--out", required=True)
    ap.add_argument("--look", choices=["outside", "glass"], default="outside")
    ap.add_argument("--glass", nargs="*")
    ap.add_argument("--exclude", nargs="*")
    ap.add_argument("--strength", type=float, default=1.0)
    ap.add_argument("--slant", default="auto", help="auto = match the rain drawn in the picture; or sideways px per px down")
    ap.add_argument("--dur", type=float, default=4.0)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    if a.image:
        make(a.image, a.out, {"look": a.look, "glass": boxes(a.glass), "exclude": boxes(a.exclude),
                              "strength": a.strength, "slant": a.slant}, a.dur, a.seed)
        return
    shots = json.loads((Path(a.episode) / "shots.json").read_text())
    for name, s in shots.items():
        if isinstance(s, dict) and s.get("rain"):
            img = next((p for e in (".png", ".jpg", ".jpeg", ".webp") if (p := Path(a.images) / f"{name}{e}").exists()), None)
            if img is None:
                print(f"skip {name}: no image")
                continue
            make(img, Path(a.out) / f"{name}.mp4", s["rain"], a.dur, a.seed)


if __name__ == "__main__":
    main()
