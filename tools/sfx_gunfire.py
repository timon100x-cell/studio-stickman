"""Make assets/audio/sfx/gunfire_far.wav: three bursts of distant gunfire, synthesised locally (no downloads).

Mixkit has no realistic gunfire (only game/laser shots, and those are gated), so this builds one from
noise pops + a low thump, then a one-pole lowpass and two echoes for distance.

Usage: .venv/bin/python -I tools/sfx_gunfire.py
"""
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
SR = 48000


def main():
    rng = np.random.default_rng(3)
    out = np.zeros(int(SR * 6.0))

    def pop(t, g):
        n = int(SR * 0.25)
        k = np.arange(n) / SR
        x = rng.normal(0, 1, n) * np.exp(-k * 38) + 1.5 * np.sin(2 * np.pi * 70 * k) * np.exp(-k * 25)
        i = int(t * SR)
        seg = x[: max(0, len(out) - i)]
        out[i:i + len(seg)] += g * seg

    t = 0.1
    for k, gap in [(7, 0.09), (5, 0.1), (9, 0.085)]:
        for j in range(k):
            pop(t + j * gap + rng.uniform(-0.01, 0.01), rng.uniform(0.6, 1))
        t += k * gap + rng.uniform(0.9, 1.5)
    out = out[: int(SR * (t + 0.8))]
    y = np.zeros_like(out)
    for i in range(1, len(out)):
        y[i] = y[i - 1] + 0.12 * (out[i] - y[i - 1])
    for d, g in ((0.11, 0.35), (0.27, 0.2)):
        n = int(d * SR)
        y[n:] += g * y[:-n]
    y /= np.abs(y).max() * 1.1
    dst = ROOT / "assets/audio/sfx/gunfire_far.wav"
    dst.parent.mkdir(parents=True, exist_ok=True)
    sf.write(dst, np.stack([y, y], 1).astype(np.float32), SR)
    print(f"{dst.relative_to(ROOT)}  {len(y) / SR:.1f} s")


if __name__ == "__main__":
    main()
