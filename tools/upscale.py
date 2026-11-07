"""AI-upscale small still images (cartoon art) so they fill a 1920x1080 frame sharply.

Uses Real-ESRGAN x4plus anime 6B (models/RealESRGAN_x4plus_anime_6B.pth, from the Real-ESRGAN GitHub
releases) through spandrel, on CPU, in .venv-cb (it has torch). Images narrower than --min-width are
upscaled 4x in tiles, then resized down to --width with Lanczos. Originals are kept in <dir>-orig/.

Usage: .venv-cb/bin/python -I tools/upscale.py build/slides/<ep>/images [--min-width 1920] [--width 2400] [only.jpg ...]
"""
import shutil
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from spandrel import ModelLoader

ROOT = Path(__file__).resolve().parent.parent


def upscale(model, img, tile=256, pad=16):
    x = torch.from_numpy(np.asarray(img, np.float32) / 255).permute(2, 0, 1)[None]
    _, _, h, w = x.shape
    out = torch.zeros(1, 3, h * 4, w * 4)
    for y0 in range(0, h, tile):
        for x0 in range(0, w, tile):
            ya, yb = max(0, y0 - pad), min(h, y0 + tile + pad)
            xa, xb = max(0, x0 - pad), min(w, x0 + tile + pad)
            with torch.no_grad():
                o = model(x[:, :, ya:yb, xa:xb])
            ty, tx = (y0 - ya) * 4, (x0 - xa) * 4
            th, tw = (min(h, y0 + tile) - y0) * 4, (min(w, x0 + tile) - x0) * 4
            out[:, :, y0 * 4:y0 * 4 + th, x0 * 4:x0 * 4 + tw] = o[:, :, ty:ty + th, tx:tx + tw]
    a = (out[0].clamp(0, 1).permute(1, 2, 0).numpy() * 255).round().astype(np.uint8)
    return Image.fromarray(a)


def main(argv):
    d = Path(argv[0])
    opts = {"--min-width": 1920, "--width": 2400}
    only = []
    i = 1
    while i < len(argv):
        if argv[i] in opts:
            opts[argv[i]] = int(argv[i + 1])
            i += 2
        else:
            only.append(argv[i])
            i += 1
    torch.set_num_threads(4)
    model = ModelLoader().load_from_file(ROOT / "models/RealESRGAN_x4plus_anime_6B.pth").model.eval()
    orig = d.parent / (d.name + "-orig")
    orig.mkdir(exist_ok=True)
    files = [d / f for f in only] if only else sorted(d.glob("*.jpg"))
    for f in files:
        src = orig / f.name if (orig / f.name).exists() else f
        img = Image.open(src).convert("RGB")
        if img.width >= opts["--min-width"]:
            continue
        if src == f:
            shutil.copy2(f, orig / f.name)
        t = time.time()
        big = upscale(model, img)
        h = round(img.height * opts["--width"] / img.width)
        big.resize((opts["--width"], h), Image.LANCZOS).save(f, quality=95)
        print(f"{f.name}: {img.width}x{img.height} -> {opts['--width']}x{h}  ({time.time() - t:.0f}s)", flush=True)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
