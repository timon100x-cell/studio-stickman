"""AI upscale of Grok images to full 1080p (Nov 7; before this it only lived in a temp folder).

Grok's Drive copies come in at 1280x720 (or 1168x784), too small for a 1920x1080 video. This makes each image
4x bigger with Real-ESRGAN (anime 6B model, good on clean cartoon lines), then scales it down to exactly the
target size (cropping to 16:9 if needed). About 45 s per 1280x720 image on 4 CPUs.

Setup (once; download.pytorch.org OK'd by the owner Nov 7, the model is a GitHub release):
  uv venv -p 3.11 .venv-cb   # or reuse the narrator venv
  VIRTUAL_ENV=$PWD/.venv-cb uv pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
  VIRTUAL_ENV=$PWD/.venv-cb uv pip install spandrel pillow numpy
  curl -L -o models/RealESRGAN_x4plus_anime_6B.pth \
    https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth

Usage:
  .venv-cb/bin/python -I tools/upscale.py IN_DIR OUT_DIR [--size 1920x1080] [--only shot1,shot2]
  .venv-cb/bin/python -I tools/upscale.py IN_DIR OUT_DIR --watch     # keep going as new images arrive
Images already done (same name in OUT_DIR, newer than the input) are skipped, so it is safe to run again.
--watch checks IN_DIR every 30 s and upscales anything new or replaced, so the upscale runs WHILE images are
still being made and checked, instead of being an hour-long step before the render. Stop it with Ctrl+C,
or it stops by itself after --idle minutes with nothing new (default 60).
Images already at or above the target size are only cropped/resized, not upscaled.
"""
import argparse
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MODEL = ROOT / "models/RealESRGAN_x4plus_anime_6B.pth"
EXTS = (".png", ".jpg", ".jpeg", ".webp")
_model = None


def load_model():
    global _model
    if _model is None:
        import torch
        from spandrel import ModelLoader
        if not MODEL.exists():
            sys.exit(f"missing {MODEL.relative_to(ROOT)} (see the setup lines at the top of this file)")
        torch.set_num_threads(max(1, __import__("os").cpu_count() or 1))
        _model = ModelLoader().load_from_file(str(MODEL)).eval()
    return _model


def ai_4x(img):
    import torch
    x = torch.from_numpy(np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0).permute(2, 0, 1)[None]
    with torch.inference_mode():
        y = load_model()(x)
    arr = (y[0].clamp(0, 1).permute(1, 2, 0).numpy() * 255.0).round().astype(np.uint8)
    return Image.fromarray(arr)


def fit(img, w, h):
    """Cover w x h (crop the overflow from the middle), Lanczos."""
    s = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    left, top = (img.width - w) // 2, (img.height - h) // 2
    return img.crop((left, top, left + w, top + h))


def one(src, dst, w, h):
    img = Image.open(src).convert("RGB")
    big = img if (img.width >= w and img.height >= h) else ai_4x(img)
    fit(big, w, h).save(dst)
    return img.size


def todo(src_dir, out_dir, only):
    for p in sorted(src_dir.iterdir()):
        if p.suffix.lower() not in EXTS or (only and p.stem not in only):
            continue
        d = out_dir / f"{p.stem}.png"
        if not d.exists() or d.stat().st_mtime < p.stat().st_mtime:
            yield p, d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--size", default="1920x1080")
    ap.add_argument("--only", help="comma-separated names (file names without extension)")
    ap.add_argument("--watch", action="store_true")
    ap.add_argument("--idle", type=float, default=60, help="--watch stops after this many minutes with nothing new")
    a = ap.parse_args()
    w, h = map(int, a.size.lower().split("x"))
    src, out = Path(a.src), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    only = set(a.only.split(",")) if a.only else None
    done, last_new = 0, time.time()
    while True:
        jobs = list(todo(src, out, only))
        for p, d in jobs:
            t = time.time()
            size = one(p, d, w, h)
            done += 1
            print(f"{p.name} {size[0]}x{size[1]} -> {d.name} {w}x{h}  ({time.time() - t:.0f}s)", flush=True)
        if jobs:
            last_new = time.time()
        if not a.watch:
            break
        if time.time() - last_new > a.idle * 60:
            print(f"nothing new for {a.idle:.0f} min, stopping")
            break
        time.sleep(30)
    print(f"upscaled {done} image(s) into {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
