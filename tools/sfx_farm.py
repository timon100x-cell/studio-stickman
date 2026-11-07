"""Make the zombie-farm sounds Mixkit doesn't have, synthesised locally (no downloads):

  assets/audio/sfx/can_rattle.wav      a few tin cans knocking on a line (about 2 s)
  assets/audio/sfx/can_rattle_all.wav  a whole treeline of cans rattling at once (about 6 s)
  assets/audio/sfx/rifle_shot.wav      one hunting-rifle shot with an echo off the hills (about 3 s)

Usage: .venv/bin/python -I tools/sfx_farm.py
"""
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
rng = np.random.default_rng(11)


def clink(n_sec=0.35):
    """One tin-can knock: a few inharmonic metal partials with a fast decay, plus a click."""
    n = int(SR * n_sec)
    k = np.arange(n) / SR
    f0 = rng.uniform(900, 1700)
    x = sum(a * np.sin(2 * np.pi * f0 * r * k + rng.uniform(0, 6)) * np.exp(-k * d)
            for r, a, d in [(1, 1.0, 22), (2.31, 0.6, 30), (3.87, 0.4, 40), (5.4, 0.25, 55)])
    x += rng.normal(0, 1, n) * np.exp(-k * 400) * 0.8
    return x


def rattle(seconds, rate, spread):
    out = np.zeros(int(SR * seconds))
    t = 0.0
    while t < seconds - 0.4:
        c = clink()
        i = int(t * SR)
        g = rng.uniform(0.2, 1.0) * (1 - 0.6 * t / seconds if spread else 1)
        out[i:i + len(c)] += g * c[: len(out) - i]
        t += rng.exponential(1 / rate)
    return out


def stereo(x, width=0.3):
    d = int(SR * 0.012)
    r = np.concatenate([np.zeros(d), x])[: len(x)]
    return np.stack([x, (1 - width) * x + width * r], 1)


def rifle():
    n = int(SR * 3.0)
    k = np.arange(n) / SR
    crack = rng.normal(0, 1, n) * np.exp(-k * 60)
    boom = np.sin(2 * np.pi * 55 * k) * np.exp(-k * 12) * 1.8
    x = crack + boom
    # one-pole lowpass to take the hiss off
    y = np.zeros_like(x)
    a = 0.35
    for i in range(1, n):
        y[i] = y[i - 1] + a * (x[i] - y[i - 1])
    for delay, g in [(0.45, 0.35), (0.9, 0.18), (1.5, 0.08)]:
        d = int(delay * SR)
        y[d:] += g * y[:-d]
    return y


def save(name, x):
    x = x / (np.abs(x).max() + 1e-9) * 0.89
    if x.ndim == 1:
        x = stereo(x)
    p = ROOT / "assets/audio/sfx" / f"{name}.wav"
    p.parent.mkdir(parents=True, exist_ok=True)
    sf.write(p, x.astype(np.float32), SR)
    print(p.relative_to(ROOT))


def main():
    save("can_rattle", rattle(2.0, 9, True))
    save("can_rattle_all", rattle(6.0, 70, False))
    save("rifle_shot", rifle())


if __name__ == "__main__":
    main()
