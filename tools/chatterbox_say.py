"""Speak narrator lines with Chatterbox (local, free, MIT licence) in a cloned voice.

Runs inside its own venv (.venv-cb, Python 3.11 + torch), because Chatterbox needs a different torch
than the main pipeline. tools/voice.py calls it once per episode with a job file, so the model loads once.

Job file (JSON list): [{"text": "...", "out": "build/takes/cb_L01.wav", "ref": "assets/voice/x.wav",
                        "exaggeration": 0.85, "cfg": 0.3, "seed": 7}, ...]
exaggeration: 0.5 calm .. 0.85 dramatic (higher can repeat words; voice.py re-checks every take).
cfg: lower = slower, more deliberate delivery.

Usage: .venv-cb/bin/python -I tools/chatterbox_say.py build/takes/cb_jobs.json
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from chatterbox.tts import ChatterboxTTS

ROOT = Path(__file__).resolve().parent.parent


def main():
    jobs = json.loads(Path(sys.argv[1]).read_text())
    torch.set_num_threads(max(1, torch.get_num_threads()))
    model = ChatterboxTTS.from_pretrained(device="cpu")
    for n, job in enumerate(jobs, 1):
        torch.manual_seed(int(job.get("seed", 7)))
        wav = model.generate(job["text"], audio_prompt_path=str(ROOT / job["ref"]),
                             exaggeration=float(job.get("exaggeration", 0.85)), cfg_weight=float(job.get("cfg", 0.3)))
        out = ROOT / job["out"]
        out.parent.mkdir(parents=True, exist_ok=True)
        sf.write(out, wav.squeeze(0).numpy().astype(np.float32), model.sr)
        print(f"chatterbox {n}/{len(jobs)} {out.name}", flush=True)


if __name__ == "__main__":
    sys.exit(main())
