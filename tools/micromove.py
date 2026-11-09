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
  New Nov 9 (timon's test list; he OK'd them all, BUT: "be careful with the key swing or bow flutter, it's not
  realistic" -> don't use swing/wiggle on hanging or soft objects by default; propose only flicker, steam, dust,
  glance, push-in, blink, breathe, and swing only when a real swing is in the story):
  glance  {"eyes": [[cx,cy,rx,ry], ...], "amp": [ax,ay], "times": [[start,end], ...]}  dot eyes (the pupil's own
                                                              size) look aside, then back: repainted, not stretched
  swing   {"ellipse": [...], "pivot": [x,y], "deg": d, "period": s}  hanging thing swings from its top (keys, lamp, sign)
  flicker {"center": [x,y], "r": px, "strength": 0.25}        lamp/candle/fire light wavers (lit pixels only)
  steam   {"source": [x,y], "width": px, "height": px, "alpha": 0.35}  wisps rising from a cup, pot, chimney
  dust    {"box": [x0,y0,x1,y1], "count": n, "size": px, "drift": [vx,vy], "alpha": 0.5}  specks floating in light
  push    {"zoom": 1.05, "center": [x,y]}                     very slow camera push-in over the whole clip (no loop:
                                                              make "dur" the shot length)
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


def ring_colour(img, cx, cy, rx, ry):
    """Median colour all around the eye, well clear of its edge (the face behind it)."""
    a = np.asarray(img).reshape(-1, 3)
    r = np.sqrt(((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2).reshape(-1)
    return tuple(int(v) for v in np.median(a[(r > 1.8) & (r < 2.4)], axis=0))


def draw_glance(img, eyes, ox, oy, cols):
    """Cover each dot eye with the face colour and redraw it moved by (ox, oy): a clean look to the side."""
    if abs(ox) < 0.3 and abs(oy) < 0.3:
        return img
    img = img.copy()
    big = 4  # draw 4x and shrink, for a soft edge
    for (cx, cy, rx, ry), (face, dot) in zip(eyes, cols):
        R = int(max(rx, ry) * 1.4 + max(abs(ox), abs(oy)) + 4)
        box = (int(cx - R), int(cy - R), int(cx + R), int(cy + R))
        patch = img.crop(box).resize(((box[2] - box[0]) * big, (box[3] - box[1]) * big), Image.LANCZOS)
        d = ImageDraw.Draw(patch)
        def ell(x, y, sx, sy, col):
            x, y = (x - box[0]) * big, (y - box[1]) * big
            d.ellipse([x - sx * big, y - sy * big, x + sx * big, y + sy * big], fill=col)
        ell(cx, cy, rx * 1.5, ry * 1.5, face)
        ell(cx + ox, cy + oy, rx, ry, dot)
        img.paste(patch.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS), box[:2])
    return img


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


def flicker_level(t, dur, seed):
    """-1..1, irregular but loops over dur: a few sines with whole cycles per clip, plus short dips."""
    r = np.random.default_rng(100 + seed)
    v = sum(r.uniform(0.3, 1) * math.sin(2 * math.pi * k * t / dur + r.uniform(0, 6.3))
            for k in r.choice(np.arange(3, 40), 5, replace=False))
    return max(-1.0, min(1.0, v / 2.2))


def steam_field(op, dur):
    """Precomputed: the plume's area, plus a vertically looping noise texture that scrolls up through it."""
    sx, sy = op["source"]
    w, h = op["width"], op["height"]
    x0, x1, y0, y1 = int(sx - w * 1.5), int(sx + w * 1.5), int(sy - h), int(sy)
    gx, gy = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32))
    u = (sy - gy) / h  # 0 at the source, 1 at the top
    r = np.random.default_rng(3)
    return {"box": (x0, x1, y0, y1), "gx": gx, "gy": gy, "u": u, "seeds": r.uniform(0, 6.3, (2, 6, 4))}


def add_steam(frame, op, f, t, dur):
    x0, x1, y0, y1 = f["box"]
    gx, gy, u = f["gx"], f["gy"], f["u"]
    sx = op["source"][0]
    w = op["width"]
    ph = 2 * math.pi * t / dur
    dens = np.zeros_like(u)
    for L in range(2):
        rise = (L + 1) * ph  # whole cycles over the clip: loops
        sd = f["seeds"][L]
        sway = sum(.12 * w * math.sin(ph * (j + 1) + sd[j, 0]) * np.sin(u * (2 + j) + sd[j, 1]) for j in range(2))
        spread = w * (0.35 + 0.9 * u)
        cx = sx + sway + 0.25 * w * np.sin(6 * u - rise + sd[2, 0])
        across = np.exp(-((gx - cx) / spread) ** 2 * 2.2)
        wisps = sum(np.sin(2 * math.pi * (2 + j) * u - (j + 1) * rise + sd[j, 2] + (gx - sx) / (w * (0.6 + .2 * j)))
                    for j in range(4)) / 4
        dens += across * np.clip(0.5 + 0.9 * wisps, 0, 1)
    fade = smooth(0.0, 0.12, u) * (1 - smooth(0.45, 1.0, u))
    alpha = np.clip(dens * 0.5 * fade * op.get("alpha", 0.35), 0, 0.6)[..., None]
    col = np.array(op.get("color", [235, 232, 225]), np.float32)
    out = frame
    yy0, yy1, xx0, xx1 = max(y0, 0), min(y1, H), max(x0, 0), min(x1, W)
    a = alpha[yy0 - y0:yy1 - y0, xx0 - x0:xx1 - x0]
    out[yy0:yy1, xx0:xx1] = out[yy0:yy1, xx0:xx1] * (1 - a) + col * a
    return out


def dust_particles(op, dur):
    r = np.random.default_rng(11)
    n = op.get("count", 40)
    x0, y0, x1, y1 = op["box"]
    life = dur / int(r.integers(1, 3))
    return {"p0": np.c_[r.uniform(x0, x1, n), r.uniform(y0, y1, n)], "off": r.uniform(0, 1, n),
            "life": life, "size": r.uniform(.5, 1, n) * op.get("size", 3), "box": (x0, y0, x1, y1),
            "wob": r.uniform(0, 6.3, (n, 2))}


def add_dust(frame, op, f, t):
    """Each speck lives one 'life' (fades in and out), drifting slowly; the cycle repeats, so the clip loops."""
    vx, vy = op.get("drift", [6, -4])
    out = frame
    for i, (x, y) in enumerate(f["p0"]):
        ph = (t / f["life"] + f["off"][i]) % 1
        a = math.sin(math.pi * ph) ** 2 * op.get("alpha", 0.5)
        px = x + vx * ph * f["life"] + 6 * math.sin(2 * math.pi * ph + f["wob"][i, 0])
        py = y + vy * ph * f["life"] + 4 * math.sin(2 * math.pi * ph * 2 + f["wob"][i, 1])
        rad = f["size"][i]
        R = int(rad * 3) + 1
        ix, iy = int(px), int(py)
        if not (R <= ix < W - R and R <= iy < H - R):
            continue
        yy, xx = np.mgrid[iy - R:iy + R + 1, ix - R:ix + R + 1].astype(np.float32)
        g = np.exp(-(((xx - px) ** 2 + (yy - py) ** 2) / (2 * rad ** 2)))[..., None] * a
        patch = out[iy - R:iy + R + 1, ix - R:ix + R + 1]
        out[iy - R:iy + R + 1, ix - R:ix + R + 1] = patch * (1 - g) + np.array([250, 240, 215], np.float32) * g
    return out


def push(frame, op, p):
    """Zoom from 1 to op['zoom'] around 'center' as p goes 0..1 (eased), keeping the frame filled."""
    z = 1 + (op.get("zoom", 1.05) - 1) * (p * p * (3 - 2 * p) * 0.5 + p * 0.5)
    cx, cy = op.get("center", [W / 2, H / 2])
    sx = np.clip(cx + (xs - cx) / z, 0, W - 1.001)
    sy = np.clip(cy + (ys - cy) / z, 0, H - 1.001)
    return remap(frame, xs - sx, ys - sy)


def make(shot, spec, src, out):
    base = Image.open(src).convert("RGB").resize((W, H), Image.LANCZOS)
    dur = spec.get("dur", 10.0)
    ops = spec["ops"]
    pre = []
    for op in ops:
        k = op["op"]
        if k == "breathe":
            pre.append(box_w(op["box"]) if "box" in op else ellipse_w(op["ellipse"]))
        elif k in ("tilt", "wiggle", "shake", "swing"):
            pre.append(ellipse_w(op["ellipse"]))
        elif k == "glance":
            pre.append(None)
        elif k == "flicker":
            cx, cy = op["center"]
            lum = np.asarray(base.convert("L"), np.float32) / 255
            near = np.exp(-(((xs - cx) ** 2 + (ys - cy) ** 2) / (2 * op["r"] ** 2)))
            pre.append((near * smooth(0.15, 0.6, lum))[..., None])
        elif k == "steam":
            pre.append(steam_field(op, dur))
        elif k == "dust":
            pre.append(dust_particles(op, dur))
        else:
            pre.append(None)
    blink_cols = {}
    for i, op in enumerate(ops):
        if op["op"] == "blink":
            blink_cols[i] = [tuple(op["lid"]) if "lid" in op else ring_colour(base, *e) for e in op["eyes"]]
    glance_cols = {i: [(ring_colour(base, cx, cy, rx, ry), base.getpixel((int(cx), int(cy))))
                       for cx, cy, rx, ry in op["eyes"]] for i, op in enumerate(ops) if op["op"] == "glance"}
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
            if op["op"] == "glance":
                g = sum(float(smooth(a0, a0 + 0.12, t) * (1 - smooth(b0, b0 + 0.15, t))) for a0, b0 in op["times"])
                img = draw_glance(img, op["eyes"], g * op["amp"][0], g * op["amp"][1], glance_cols[i])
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
            elif k == "swing":
                ang = math.radians(op["deg"] * math.sin(2 * math.pi * t / op.get("period", dur)))
                px, py = xs - op["pivot"][0], ys - op["pivot"][1]
                dx += (px * math.cos(ang) - py * math.sin(ang) - px) * w
                dy += (px * math.sin(ang) + py * math.cos(ang) - py) * w
            elif k == "flicker":
                f = flicker_level(t, dur, i)
                glow = (glow if glow is not None else 0) + a * w * (op.get("strength", 0.25) * f)
                continue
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
        if frame is a:
            frame = a.copy()  # never draw into the still itself
        for i, op in enumerate(ops):
            if op["op"] == "steam":
                frame = add_steam(frame, op, pre[i], t, dur)
            elif op["op"] == "dust":
                frame = add_dust(frame, op, pre[i], t)
        for op in ops:
            if op["op"] == "push":
                frame = push(frame, op, t / dur)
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
