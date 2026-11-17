#!/usr/bin/env python3
"""Title maker that works together with the thumbnail text.

Builds title options from the title patterns of the top "Zombie Outbreak" videos in
thumbs/references.json, then checks each one against the thumbnail text:
the thumbnail must ADD to the title, never repeat it.

  python3 tools/titles.py --place "a Car Dealership" --thumb "WHICH KEY?" \
      --situation "My Boss Turned" --days 30

  --place      where Steff is stuck, with "a"/"the" ("a Car Dealership")
  --thumb      the thumbnail text (lines split by |), to check for repeats
  --situation  optional story hook in a few words ("The Basement Is Filling With The Dead")
  --days       optional number of days (small numbers like 5 are skipped, see rules)
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "thumbs/references.json"

# pattern name, template, regex that finds the pattern in the reference titles, what it needs
PATTERNS = [
    ("outbreak-days-locked", "Zombie Outbreak: {days} Days Locked Inside {place}",
     r"^Zombie Outbreak: \d+ Days Locked", {"days"}),
    ("outbreak-days-trapped", "Zombie Outbreak: {days} Days Trapped In {place}",
     r"^Zombie Outbreak: \d+ Days Trapped", {"days"}),
    ("outbreak-situation", "Zombie Outbreak: {situation}", r"^Zombie Outbreak(?: Ep\. \d+)?: (?!\d+ Days)", {"situation"}),
    ("i-was-trapped", "I Was Trapped in {place} When the Zombie Outbreak Began", None, set()),
    ("i-was-locked", "I Was Locked in {place} During a Zombie Outbreak", None, set()),
    ("surviving-in", "Surviving in {place} During a Zombie Apocalypse", r"^Surviv(?:ing|al) (?:in|inside) ", set()),
    ("saved-me", "This {noun} Saved Me From the Zombie Apocalypse", r"Saved (?:Us|Me) From", set()),
    ("what-if-days", "What If You Were Trapped in {place} for {days} Days?", r"365 Gün Mahsur", {"days"}),
    ("day1-to-dayN", "Zombie Outbreak Survival: Day 1 To Day {days}", r"Day 1 To Day \d+", {"days"}),
    ("situation-place", "{situation}, and I Was Trapped in {place}", None, {"situation"}),
]
NOTE = {"i-was-trapped": "a small channel doubled its views with this plain 'I was trapped' wording (research Nov 6)",
        "i-was-locked": "same plain 'I was' wording, matches 'locked in' stories"}
STOP = {"a", "an", "the", "in", "on", "of", "to", "and", "i", "was", "my", "me", "during", "when", "from",
        "this", "is", "with", "inside", "zombie", "zombies", "outbreak", "apocalypse", "day", "days"}
MIN_DAYS = 10  # timon avoids small counts like "5 days" in titles (Nov 7 2026)


def title_case(s):
    small = {"a", "an", "the", "in", "on", "of", "to", "and", "with", "from"}
    out = []
    for i, w in enumerate(s.split()):
        out.append(w if (i and w.lower() in small) or not w[:1].isalpha() else w[:1].upper() + w[1:])
    return " ".join(out)


def words(s):
    return {w for w in re.findall(r"[a-z0-9']+", s.lower()) if w not in STOP}


def best_ref(regex, refs):
    """The most viewed reference whose title uses this pattern."""
    if not regex:
        return None
    hits = [r for r in refs if r.get("views") and re.search(regex, r.get("title", ""), re.I)]
    return max(hits, key=lambda r: r["views"]) if hits else None


def build(args, db):
    refs = db["references"]
    rules = db.get("rules", {})
    place = args.place.strip()
    noun = re.sub(r"^(a|an|the)\s+", "", place, flags=re.I)
    have = {"situation"} if args.situation else set()
    days = args.days
    skipped = []
    if days and days < MIN_DAYS:
        skipped.append(f"left out the {days}-day patterns: small counts like '{days} days' are on the avoid list")
        days = None
    if days:
        have.add("days")
    thumb = (args.thumb or "").replace("|", " ")
    out = []
    for name, tpl, regex, needs in PATTERNS:
        if not needs <= have:
            continue
        t = tpl.format(place=place, noun=noun, days=days, situation=(args.situation or "").strip())
        t = title_case(t)
        flags = []
        rep = words(t) & words(thumb)
        if rep:
            flags.append("repeats the thumbnail: " + ", ".join(sorted(rep)))
        if len(t) > rules.get("title_chars_max", 70):
            flags.append(f"{len(t)} characters, gets cut off on phones")
        for bad in rules.get("avoid_words", []):
            if bad.lower() in t.lower():
                flags.append(f'contains "{bad}" (avoid list)')
        best = best_ref(regex, refs)
        out.append(dict(title=t, pattern=name, proof_views=best["views"] if best else 0,
                        proof_channel=best["channel"] if best else "", flags=flags,
                        note=NOTE.get(name, "")))
    # best first: no flags, then patterns with the biggest proven views
    out.sort(key=lambda o: (len(o["flags"]), -o["proof_views"]))
    return out, skipped


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--place", required=True)
    ap.add_argument("--thumb", help='thumbnail text, e.g. "WHICH KEY?" or "NO WAY|DOWN"')
    ap.add_argument("--situation")
    ap.add_argument("--days", type=int)
    ap.add_argument("--json", action="store_true", help="print JSON instead of a list")
    a = ap.parse_args(argv)
    db = json.loads(DB.read_text(encoding="utf-8"))
    out, skipped = build(a, db)
    if a.json:
        print(json.dumps(dict(titles=out, skipped=skipped), indent=1, ensure_ascii=False))
        return
    if a.thumb:
        print(f'Thumbnail text: "{a.thumb.replace("|", " ")}"\n')
    for i, o in enumerate(out, 1):
        proof = f"pattern of a {o['proof_views'] / 1e6:.1f}M-view video ({o['proof_channel']})" if o["proof_views"] else (o["note"] or "")
        ok = "OK " if not o["flags"] else "!! "
        print(f"{i:2}. {ok}{o['title']}")
        print(f"      {proof}" + ("" if not o["flags"] else "  |  " + "; ".join(o["flags"])))
    for s in skipped:
        print("NOTE", s)


if __name__ == "__main__":
    sys.exit(main())
