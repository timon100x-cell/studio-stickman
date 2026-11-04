"""Make one image per shot on OUR machine with ComfyUI (free, no API key), same prompts as slides/imagegen.py.

ComfyUI is the open-source image generator (github.com/Comfy-Org/ComfyUI). It runs as a small local server;
this script sends it one job per shot and saves the picture. Setup once per machine: slides/comfy_setup.sh.

Model: Stable Diffusion XL base 1.0 (licence CreativeML Open RAIL++-M, commercial use allowed) with the
LCM LoRA speed-up (8 steps instead of ~30). No graphics card here, so each image takes a few minutes.

Usage:
  python3 -I slides/comfy_imagegen.py --episode story/<ep> [--format short|long] [--only a,b] [--redo]
         [--steps 8] [--seed 7] [--server http://127.0.0.1:8188]
Images go to build/slides/<ep>/images/<shot>.png (existing ones kept unless --redo), same place render.py looks.
"""
import argparse
import hashlib
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "slides"))
from imagegen import prompt_for  # noqa: E402  (one place for the prompt text)

SIZES = {"short": (768, 1344), "long": (1344, 768)}  # SDXL-native sizes; render.py scales to 1080p
NEGATIVE = ("text, letters, words, caption, logo, watermark, signature, photo, photorealistic, realistic human, "
            "3d character, anime, blurry, extra limbs, deformed, cropped head")
CHECKPOINT = "sd_xl_base_1.0.safetensors"
LORA = "lcm-lora-sdxl.safetensors"


def workflow(prompt, w, h, seed, steps):
    return {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": CHECKPOINT}},
        "2": {"class_type": "LoraLoader", "inputs": {"model": ["1", 0], "clip": ["1", 1], "lora_name": LORA,
                                                     "strength_model": 1.0, "strength_clip": 1.0}},
        "3": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 1], "text": prompt}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 1], "text": NEGATIVE}},
        "5": {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "6": {"class_type": "KSampler", "inputs": {"model": ["2", 0], "positive": ["3", 0], "negative": ["4", 0],
                                                   "latent_image": ["5", 0], "seed": seed, "steps": steps, "cfg": 1.5,
                                                   "sampler_name": "lcm", "scheduler": "sgm_uniform", "denoise": 1.0}},
        # tiled decode: the plain one needs more memory than this machine has at full size
        "7": {"class_type": "VAEDecodeTiled", "inputs": {"samples": ["6", 0], "vae": ["1", 2], "tile_size": 512,
                                                         "overlap": 64, "temporal_size": 64, "temporal_overlap": 8}},
        "8": {"class_type": "SaveImage", "inputs": {"images": ["7", 0], "filename_prefix": "slides"}},
    }


def call(server, path, body=None):
    req = urllib.request.Request(server + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def generate(server, wf):
    pid = json.loads(call(server, "/prompt", {"prompt": wf}))["prompt_id"]
    while True:
        hist = json.loads(call(server, f"/history/{pid}"))
        if pid in hist:
            st = hist[pid].get("status", {})
            if st.get("status_str") == "error":
                raise RuntimeError(json.dumps(st.get("messages", []))[:800])
            img = hist[pid]["outputs"]["8"]["images"][0]
            q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img["subfolder"], "type": img["type"]})
            return call(server, f"/view?{q}")
        time.sleep(2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--episode", required=True)
    ap.add_argument("--format", choices=SIZES, default="short")
    ap.add_argument("--only")
    ap.add_argument("--redo", action="store_true")
    ap.add_argument("--steps", type=int, default=8)
    ap.add_argument("--seed", type=int, default=None, help="same seed = same picture; default: one per shot name")
    ap.add_argument("--server", default="http://127.0.0.1:8188")
    a = ap.parse_args()

    ep = (ROOT / a.episode).resolve()
    style = json.loads((ROOT / "slides/style.json").read_text())
    shots = json.loads((ep / "shots.json").read_text())
    out = ROOT / "build/slides" / ep.name / "images"
    out.mkdir(parents=True, exist_ok=True)
    want = set(a.only.split(",")) if a.only else None
    try:
        call(a.server, "/system_stats")
    except OSError:
        sys.exit(f"ComfyUI is not running at {a.server}: start it with slides/comfy_setup.sh --run")
    w, h = SIZES[a.format]
    for name, shot in shots.items():
        if name.startswith("_") or (want and name not in want):
            continue
        dest = out / f"{name}.png"
        if dest.exists() and not a.redo:
            print(f"keep {dest.name}")
            continue
        seed = a.seed if a.seed is not None else int(hashlib.md5(name.encode()).hexdigest()[:8], 16)
        t = time.time()
        dest.write_bytes(generate(a.server, workflow(prompt_for(style, shot, a.format), w, h, seed, a.steps)))
        print(f"made {dest.relative_to(ROOT)}  ({time.time() - t:.0f}s, seed {seed})", flush=True)


if __name__ == "__main__":
    main()
