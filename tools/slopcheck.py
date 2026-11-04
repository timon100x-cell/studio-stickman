#!/usr/bin/env python3
"""Score a script's spoken lines for AI-sounding writing with slop-guard (0-100, higher = more human).

Usage:  python3 -I tools/slopcheck.py story/<episode>/script.json [more scripts...]

Joins every line's spoken text ("say") into one paragraph and runs slop-guard's `sg` command on it
through uvx (downloads slop-guard from PyPI on first use, no API key, runs locally). Prints the score,
the band, and each flagged phrase with advice. Exit code is 1 if any script scores below --min.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys

SLOP_GUARD = "slop-guard==0.5.0"  # pinned; see .claude/skills/README.md


def spoken_text(path: str) -> str:
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    lines = data["lines"] if isinstance(data, dict) else data
    return " ".join((l.get("say") or l.get("caption") or "").strip() for l in lines).strip()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("scripts", nargs="+")
    ap.add_argument("--min", type=int, default=60, help="lowest acceptable score (default 60)")
    args = ap.parse_args()

    if not shutil.which("uvx"):
        print("uvx not found: install uv (https://docs.astral.sh/uv/) or run `pip install slop-guard` and use `sg`.")
        return 2

    worst_ok = True
    for path in args.scripts:
        text = spoken_text(path)
        out = subprocess.run(
            ["uvx", "--from", SLOP_GUARD, "sg", "-j", "-"],
            input=text, capture_output=True, text=True,
        )
        if out.returncode not in (0, 1) or not out.stdout.strip():
            print(f"{path}: slop-guard failed\n{out.stderr.strip()}")
            return 2
        r = json.loads(out.stdout)
        if isinstance(r, list):
            r = r[0]
        score = r.get("score")
        print(f"\n{path}: {score}/100 ({r.get('band', '?')}), {len(text.split())} spoken words")
        for v in r.get("violations", []):
            print(f"  - {v.get('rule', '?')}: {v.get('context') or v.get('match') or ''}")
        for tip in r.get("advice", []):
            print(f"  tip: {tip}")
        if score is not None and score < args.min:
            worst_ok = False
    return 0 if worst_ok else 1


if __name__ == "__main__":
    sys.exit(main())
