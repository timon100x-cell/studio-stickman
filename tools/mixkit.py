"""Search and download Mixkit sound effects / music into assets/audio/.

  .venv/bin/python -I tools/mixkit.py search train            # tag page: id, duration, title
  .venv/bin/python -I tools/mixkit.py search "door open" --music
  .venv/bin/python -I tools/mixkit.py get 1630 sfx/train_rumble_loop
  .venv/bin/python -I tools/mixkit.py sync                    # download everything in story/sound_sources.json
  .venv/bin/python -I tools/mixkit.py sync story/elk-hunt-day1/sound_sources.json   # another episode's list

Every download is recorded in assets/audio/sources.json (id, title, page url, licence) so the
credits/licence trail stays with the files. Needs mixkit.co and assets.mixkit.co reachable.
"""
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIB = ROOT / "assets/audio"
UA = {"User-Agent": "Mozilla/5.0 (studio-stickman sound fetch)"}


def http(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def search(query, music=False):
    slug = re.sub(r"[^a-z0-9]+", "-", query.lower()).strip("-")
    kind = "free-stock-music" if music else "free-sound-effects"
    page = http(f"https://mixkit.co/{kind}/{slug}/").decode("utf8", "replace")
    out = []
    parts = re.split(r'data-audio-player-item-id-value="(\d+)"', page)
    for i in range(1, len(parts), 2):
        body = parts[i + 1]
        title = re.search(r'item-grid-card__title">\s*(.*?)\s*</h2>', body, re.S)
        dur = re.search(r">\s*(\d+:\d\d)\s*<", body)
        out.append({"id": int(parts[i]), "title": html.unescape(title.group(1)) if title else "?",
                    "duration": dur.group(1) if dur else "?", "music": music})
    return out


def get(item_id, name, title="", music=False):
    kind = "music" if music else "sfx"
    ext = "mp3" if music else "wav"
    url = f"https://assets.mixkit.co/active_storage/{kind}/{item_id}/{item_id}.{ext}"
    dest = LIB / f"{name}.{ext}"
    dest.parent.mkdir(parents=True, exist_ok=True)
    data = http(url)
    dest.write_bytes(data)
    src = LIB / "sources.json"
    meta = json.loads(src.read_text()) if src.exists() else {}
    meta[name] = {"mixkit_id": item_id, "title": title, "type": kind, "file": dest.name, "url": url,
                  "licence": "Mixkit Free License (https://mixkit.co/license/)"}
    src.write_text(json.dumps(meta, indent=1, sort_keys=True))
    print(f"{name:32s} <- {item_id} {title}  ({len(data) / 1e3:.0f} kB)")


def main(argv):
    if not argv or argv[0] not in ("search", "get", "sync"):
        print(__doc__)
        return 1
    if argv[0] == "search":
        for r in search(" ".join(a for a in argv[1:] if a != "--music"), "--music" in argv):
            print(f"{r['id']:6d}  {r['duration']:>5s}  {r['title']}")
    elif argv[0] == "get":
        get(int(argv[1]), argv[2], music="--music" in argv)
    else:
        wanted = json.loads(Path(argv[1] if len(argv) > 1 else ROOT / "story/sound_sources.json").read_text())
        failed = []
        for name, s in wanted.items():
            if name.startswith("_"):
                continue
            if s.get("local"):  # made by a local script, nothing to download
                print(f"{name:32s} (local: run {s['local']})")
                continue
            try:
                get(s["id"], name, s.get("title", ""), music=s.get("type", "sfx") == "music")
            except Exception as e:  # keep going; report at the end
                failed.append(f"{name}: {e}")
        for f in failed:
            print("FAILED", f)
        return 1 if failed else 0
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
