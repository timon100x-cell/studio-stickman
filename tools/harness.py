"""Weekly pipeline harness: checks one episode end to end and prints a plain PASS / WARN / FAIL report.

  .venv/bin/python -I tools/harness.py                         # quick checks only (seconds, no models)
  .venv/bin/python -I tools/harness.py --full                  # + voice, a 2 s test render and the sound mix (~5 min)
  .venv/bin/python -I tools/harness.py --redteam               # + try to break the checks with deliberately broken inputs
  options: --episode story/elk-hunt-day1  --film film/elk.html  --clip 50.5 (start of the test clip, seconds)

Quick checks (no network, no models):
  script   script.json shape, unique ids, known shots, cast names, keys, caption vs spoken words, clock order,
           length, banned words, end card ritual, line ids/words the film page hard-codes
  sound    every cue ref (line/cut/word) resolves, every sound has a Mixkit source and a licence record
  slides   every story/*/shots.json episode: script shots exist, image prompt or valid info card, same_as targets,
           mid-line cuts inside the line, DAY card text; the long-form docu look + card page exist
  prompts  slides/PROMPTING.md rules for looks with a "v2" block: positive character lines (no "no X"/"never"),
           new-picture prompts <= 220 words, edit prompts <= 90 words (WARN)
  repo     no secrets in tracked files, .gitignore covers build/models/venv/audio, no huge committed files
Full (uses the normal tools, writes only under build/harness/ except voice, which is the normal build/ input):
  voice    tools/voice.py: every line heard back cleanly (0 flagged), total length 55-75 s
  render   tools/render.mjs video --from/--to: frames rendered, no page errors, picture not black/frozen
  mix      tools/mix.py: no missing sounds, music 12-14 dB under voice, -14 LUFS (+-1), true peak <= -1 dBTP,
           no dropouts, no clipping, phone.mp4 has sound
Exit code 1 if anything FAILs. Report also written to build/harness/report.md.
"""
import argparse
import copy
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "build/harness"
PY = sys.executable
BANNED = ["creepy", "scary", "terrifying", "eerie", "suddenly", "horrifying", "spooky"]
SECRET = [
    (r"AKIA[0-9A-Z]{16}", "AWS key"), (r"gh[pousr]_[A-Za-z0-9]{30,}", "GitHub token"),
    (r"sk-[A-Za-z0-9_-]{20,}", "API key (sk-)"), (r"hf_[A-Za-z0-9]{30,}", "Hugging Face token"),
    (r"AIza[0-9A-Za-z_-]{35}", "Google API key"), (r"xai-[A-Za-z0-9]{20,}", "xAI (Grok) API key"), (r"-----BEGIN [A-Z ]*PRIVATE KEY-----", "private key"),
    (r"(?i)(password|passwd|secret|api_key|token)\s*[:=]\s*['\"][^'\"\s]{8,}['\"]", "hard-coded password/token"),
]

sys.path.insert(0, str(ROOT / "tools"))


def norm_tokens(word):
    from voice import norm_tokens as nt  # same normalisation the voice step uses ("10" = "ten")
    return nt(word)


def rel(p):
    """Path for the report: relative to the repo when inside it, else as given (no crash on outside folders)."""
    p = Path(p)
    return p.relative_to(ROOT) if p.is_relative_to(ROOT) else p


def bare(w):
    return re.sub(r"[^\w:']", "", w).lower()


class Report:
    def __init__(self):
        self.rows = []

    def add(self, area, status, name, detail=""):
        self.rows.append((area, status, name, detail))

    def ok(self, area, name, detail=""):
        self.add(area, "PASS", name, detail)

    def warn(self, area, name, detail):
        self.add(area, "WARN", name, detail)

    def fail(self, area, name, detail):
        self.add(area, "FAIL", name, detail)

    def check(self, area, name, problems, warn=False):
        if problems:
            (self.warn if warn else self.fail)(area, name, "; ".join(problems[:6]) + (f" (+{len(problems) - 6} more)" if len(problems) > 6 else ""))
        else:
            self.ok(area, name)

    def failed(self):
        return [r for r in self.rows if r[1] == "FAIL"]


# ---------------------------------------------------------------- quick checks
def film_info(film):
    """Shot names and the line ids / words a film page hard-codes (byId.L05, wordT('L17', 'flares'))."""
    html = (ROOT / film).read_text()
    js = [ROOT / film.parent / m for m in re.findall(r'<script type="module" src="([^"]+)"', html)]
    src = "\n".join(p.read_text() for p in js if p.exists())
    shots = set()
    m = re.search(r"const SHOTS = \{(.*?)\n\};", src, re.S)
    if m:
        shots = set(re.findall(r"^  (\w+)\(s\) \{", m.group(1), re.M))
    if "'endcard'" in src:
        shots.add("endcard")
    ids = set(re.findall(r"byId\.(L\d+)", src))
    words = set(re.findall(r"wordT\('(L\d+)',\s*'([^']+)'\)", src))
    q = re.search(r"O\.choice\([^\[]*\[([^\]]*)\]", src)  # the vote question, if the page hard-codes it
    question = re.findall(r"'([^']*)'", q.group(1)) if q else []
    return shots, ids, words, question


def check_script(rep, script_path, film, cast_path):
    A = "script"
    try:
        s = json.loads(script_path.read_text())
    except Exception as e:
        rep.fail(A, "script.json is valid JSON", str(e))
        return None
    rep.ok(A, "script.json is valid JSON")
    top = [k for k in ("title", "episode", "voice", "speed", "lines") if k not in s]
    rep.check(A, "has title, episode, voice, speed, lines", [f"missing '{k}'" for k in top])
    lines = s.get("lines") or []
    if not lines:
        rep.fail(A, "has lines", "no lines")
        return None
    ch = s.get("choice")
    rep.check(A, "ends in a two-way vote", [] if isinstance(ch, list) and len(ch) == 2 and all(ch) else [f"choice = {ch!r}"])

    probs = []
    for i, l in enumerate(lines):
        for k in ("id", "shot", "say"):
            if not l.get(k):
                probs.append(f"line {i + 1} has no '{k}'")
    rep.check(A, "every line has id, shot and spoken text", probs)

    ids = [l.get("id") for l in lines]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    rep.check(A, "line ids are unique", [f"{d} used twice" for d in dup])

    shots, film_ids, film_words, question = film_info(film)
    if shots:
        rep.check(A, f"every shot exists in {film}", [f"{l['id']}: no shot '{l.get('shot')}'" for l in lines if l.get("shot") not in shots])
    else:
        rep.warn(A, f"every shot exists in {film}", "could not read the shot list from the film page")
    byid = {l.get("id"): l for l in lines}
    p = [f"film needs line {i}, script has none" for i in sorted(film_ids) if i not in byid]
    for lid, w in sorted(film_words):
        if lid not in byid:
            p.append(f"film needs word '{w}' in {lid}, script has no {lid}")
        elif not any(bare(x).startswith(w) for x in (byid[lid].get("caption") or byid[lid]["say"]).split()):
            p.append(f"film needs word '{w}' in {lid}")
    rep.check(A, "line ids/words the film page relies on exist", p)

    if question:
        said = {bare(w) for l in lines if "?" in l.get("say", "") for w in l["say"].split()}
        said |= {bare(w) for c in (ch or []) for w in str(c).split()} | {"or", "do", "you"}
        odd = [w for q in question for w in q.split() if bare(w) and bare(w) not in said]
        rep.check(A, "vote question on screen matches this script", [f"film page shows '{' '.join(question)}'"] if odd else [], warn=True)

    cast = json.loads(cast_path.read_text()) if cast_path.exists() else {}
    rep.check(A, "every speaker is in story/cast.json", [f"{l['id']}: who='{l['who']}'" for l in lines if l.get("who") and l["who"] not in cast])

    p = []
    for l in lines:
        cap = [bare(w) for w in (l.get("caption") or l.get("say", "")).split()]
        for k in l.get("keys", []):
            if k.lower() not in cap:
                p.append(f"{l['id']}: key '{k}' is not a caption word")
    rep.check(A, "highlight keys match caption words", p)

    p = []
    for l in lines:
        if "caption" in l:
            a = [t for w in l["caption"].split() for t in norm_tokens(w)]
            b = [t for w in l["say"].split() for t in norm_tokens(w)]
            if a != b:
                p.append(f"{l['id']}: caption '{l['caption']}' != spoken '{l['say']}'")
    rep.check(A, "captions say the same words as the voice", p)

    def mins(c):
        m = re.match(r"^(\d{1,2}):(\d{2})\s*(AM|PM)?$", c.strip(), re.I)
        if not m:
            return None
        h, mi, ap = int(m[1]), int(m[2]), (m[3] or "").upper()
        if ap == "PM" and h != 12:
            h += 12
        if ap == "AM" and h == 12:
            h = 0
        return h * 60 + mi
    p, last = [], None
    for l in lines:
        if "clock" not in l:
            continue
        v = mins(l["clock"])
        if v is None:
            p.append(f"{l['id']}: clock '{l['clock']}' not like 7:22 PM")
        elif last is not None and v < last[0] and last[0] - v < 12 * 60:
            p.append(f"{l['id']}: clock goes back {last[1]} -> {l['clock']}")
        if v is not None:
            last = (v, l["clock"])
    rep.check(A, "on-screen clock is valid and never runs backwards", p)

    words = sum(len(l.get("say", "").split()) for l in lines)
    est = words / 150 * 60 / (s.get("speed", 1) or 1)
    msg = f"{words} spoken words, about {est:.0f} s"
    if 140 <= words <= 190:
        rep.ok(A, "length fits a ~60-70 s Short", msg)
    else:
        rep.warn(A, "length fits a ~60-70 s Short", msg + " (guide: 160-175 words)")

    hits = [f"{l['id']}: '{w}'" for l in lines for w in BANNED if re.search(rf"\b{w}\b", l.get("say", ""), re.I)]
    rep.check(A, "no banned words (storytelling guide #9)", hits, warn=True)
    first = lines[0].get("say", "").lower()
    if s.get("episode", 1) == 1:
        rep.check(A, "first line starts 'Imagine you'", [] if first.startswith("imagine you") else [first], warn=True)
    else:  # Day 2+ opens on yesterday's vote result ("You stayed by the fire.")
        rep.check(A, "first line opens on yesterday's vote ('You ...')", [] if first.startswith("you ") else [first], warn=True)
    end = lines[-1].get("say", "")
    rep.check(A, "end card ritual 'Comment below. Follow for day N.'", [] if re.match(r"Comment below\. Follow for day \w+\.", end) else [end], warn=True)
    return s


def resolve_ref(ref, byid, first):
    if not isinstance(ref, dict):
        return f"not a time ref: {ref!r}"
    if "t" in ref or "end" in ref:
        return None
    for k in ("line", "cut"):
        if k in ref:
            return None if ref[k] in byid else f"{k} {ref[k]} is not in the script"
    if "word" in ref:
        lid, pre = ref["word"]
        if lid not in byid:
            return f"word ref to {lid}, not in the script"
        cap = (byid[lid].get("caption") or byid[lid]["say"]).split()
        return None if any(w.lower().strip(".,!?'\"").startswith(pre.lower()) for w in cap) else f"no word '{pre}' in {lid}"
    return f"bad time ref {ref}"


def check_sound(rep, ep, script, sources_log):
    A = "sound"
    sp, srcp = ep / "sound.json", ep / "sound_sources.json"
    if not sp.exists():
        rep.fail(A, "episode has sound.json", f"no {rel(sp)}")
        return
    try:
        snd = json.loads(sp.read_text())
        srcs = json.loads(srcp.read_text()) if srcp.exists() else {}
    except Exception as e:
        rep.fail(A, "sound files are valid JSON", str(e))
        return
    rep.ok(A, "sound files are valid JSON")
    byid = {l["id"]: l for l in (script or {}).get("lines", []) if "id" in l}
    first = (script or {}).get("lines", [{}])[0].get("id")
    refs = []
    m = snd.get("music") or {}
    refs += [("music dip", d.get("at")) for d in m.get("dips", [])]
    for b in snd.get("beds", []):
        refs += [(f"bed {b.get('file')}", b.get("from")), (f"bed {b.get('file')}", b.get("to"))]
    for c in snd.get("cues", []):
        refs.append((f"cue {c.get('sfx')}", c.get("at")))
        if "until" in c:
            refs.append((f"cue {c.get('sfx')} until", c["until"]))
    refs += [(f"voice_fx", {"line": k}) for k in snd.get("voice_fx", {})]
    p = [f"{what}: {err}" for what, r in refs if (err := resolve_ref(r, byid, first))]
    rep.check(A, f"all {len(refs)} sound cue times point at real lines/words", p)

    names = {m["file"]} if m.get("file") else set()
    names |= {b["file"] for b in snd.get("beds", [])} | {c["sfx"] for c in snd.get("cues", [])}
    rep.check(A, "every sound has a Mixkit source in sound_sources.json", [n for n in sorted(names) if n not in srcs])
    rep.check(A, "sound names are safe file names (sfx/... or music/...)",
              [n for n in sorted(set(srcs) | names) if not n.startswith("_") and not re.fullmatch(r"(sfx|music)/[a-z0-9_]+", n)])
    log = json.loads(sources_log.read_text()) if sources_log.exists() else {}
    p = []
    for n in sorted(names):
        rec, want = log.get(n), srcs.get(n, {}).get("id")
        if not rec:
            p.append(f"{n}: no record")
        elif not rec.get("licence"):
            p.append(f"{n}: no licence")
        elif want is not None and rec.get("mixkit_id") != want:
            p.append(f"{n}: logged id {rec.get('mixkit_id')} but sound_sources says {want}")
        elif not rec.get("title"):
            p.append(f"{n}: no title")
    rep.check(A, "every sound has a licence record (assets/audio/sources.json)", p)
    lib = ROOT / "assets/audio"
    have = [n for n in names if any((lib / f"{n}{e}").exists() for e in (".wav", ".mp3", ".ogg", ".flac"))]
    if len(have) < len(names):
        rep.warn(A, "sound files downloaded", f"{len(names) - len(have)} of {len(names)} not in assets/audio (run tools/mixkit.py sync)")
    else:
        rep.ok(A, "sound files downloaded", f"{len(names)} files")


def check_repo(rep):
    A = "repo"
    files = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    hits, big = [], []
    for f in files:
        p = ROOT / f
        if not p.is_file():
            continue
        if p.stat().st_size > 5e6:
            big.append(f"{f} ({p.stat().st_size / 1e6:.0f} MB)")
        if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".mp3", ".mp4", ".wav", ".woff2", ".onnx", ".bin"):
            continue
        text = p.read_text(errors="ignore")
        for rx, what in SECRET:
            for m in re.finditer(rx, text):
                hits.append(f"{f}: {what}")
    rep.check(A, "no passwords, tokens or keys in committed files", sorted(set(hits)))
    gi = (ROOT / ".gitignore").read_text() if (ROOT / ".gitignore").exists() else ""
    need = ["node_modules/", ".venv/", ".venv-cb/", "models/", "build/", "assets/audio/*"]
    rep.check(A, ".gitignore keeps build output, models and downloads out of git", [f"missing {n}" for n in need if n not in gi])
    rep.check(A, "no huge files committed", big, warn=True)
    tracked_env = [f for f in files if re.search(r"(^|/)\.env|credentials|\.pem$|id_rsa", f)]
    rep.check(A, "no .env / key files committed", tracked_env)


CARD_TYPES = {"day", "fact", "supplies", "chart", "tower", "count", "map", "blueprint", "surge", "explain"}


def blueprint_designs():
    """Build drawings the blueprint card knows (keys of BP_DESIGN in slides/cards.html)."""
    src = (ROOT / "slides/cards.html").read_text()
    if "const BP_DESIGN = {" not in src:
        return set()
    block = src[src.index("const BP_DESIGN = {"):src.index("\n};", src.index("const BP_DESIGN = {"))]
    return set(re.findall(r"^  (\w+): \(\) =>", block, re.M))


def card_icons():
    """Icon names drawn by slides/cards.html (keys of its ICON table, plus aliases like ICON.dead)."""
    src = (ROOT / "slides/cards.html").read_text()
    block = src[src.index("const ICON = {"):src.index("\n};", src.index("const ICON = {"))]
    return set(re.findall(r"^  (\w+): ", block, re.M)) | set(re.findall(r"^ICON\.(\w+) = ", src, re.M))


def used_icons(v):
    """Every icon name a card spec asks for (icon, icons, rows[].icon, marks[].icon, map pins[].icon)."""
    names = [v.get("icon")] + list(v.get("icons", [])) + \
        [r.get("icon") for r in v.get("rows", []) + v.get("marks", []) + v.get("pins", []) if isinstance(r, dict)]
    return [n for n in names if n]


def check_slides(rep, shot_files=None):
    """Every slides episode (story/*/shots.json): shots exist, cards are valid, DAY cards and mid-line cuts make sense."""
    A = "slides"
    style = json.loads((ROOT / "slides/style.json").read_text())
    probs, cards, badname, n = [], [], [], 0
    icons = card_icons() if (ROOT / "slides/cards.html").exists() else set()
    designs = blueprint_designs() if (ROOT / "slides/cards.html").exists() else set()
    for sf in shot_files if shot_files is not None else sorted(ROOT.glob("story/*/shots.json")):
        ep, n = sf.parent, n + 1
        shots = json.loads(sf.read_text())
        look = shots.get("_look")
        if look and look not in style.get("looks", {}):
            probs.append(f"{rel(sf)}: _look '{look}' is not in slides/style.json")
        if shots.get("_edit", "shorts") not in ("shorts", "docu"):
            probs.append(f"{rel(sf)}: _edit must be shorts or docu")
        for k, v in shots.items():
            if k.startswith("_"):
                continue
            if not re.fullmatch(r"[\w-]+", k):  # shot names become image file names (slides/grok_handoff.py import)
                badname.append(f"{rel(sf)}: '{k}'")
            if "card" in v:
                if v["card"] not in CARD_TYPES:
                    cards.append(f"{rel(sf)} {k}: unknown card type '{v['card']}'")
                if v["card"] == "blueprint" and v.get("design") not in designs:
                    cards.append(f"{rel(sf)} {k}: blueprint design '{v.get('design')}' is not in cards.html BP_DESIGN "
                                 f"(has: {', '.join(sorted(designs))})")
                if v["card"] == "map" and v.get("plan") not in shots.get("_maps", {}):
                    cards.append(f"{rel(sf)} {k}: map plan '{v.get('plan')}' is not in shots.json _maps")
                for ic in used_icons(v):
                    if icons and ic not in icons:  # an unknown icon would silently draw a plain head
                        cards.append(f"{rel(sf)} {k}: unknown icon '{ic}' (cards.html has: {', '.join(sorted(icons))})")
            elif not v.get("scene"):
                probs.append(f"{rel(sf)} {k}: no scene text for the image prompt")
            for f_ in ("same_as", "same_place"):
                if v.get(f_) and v[f_] not in shots:
                    probs.append(f"{rel(sf)} {k}: {f_} '{v[f_]}' is not a shot")
        if not (ep / "script.json").exists():
            continue
        for ln in json.loads((ep / "script.json").read_text())["lines"]:
            used = [ln.get("shot")] + [c[1] for c in ln.get("cuts", [])]
            for s_ in used:
                if s_ not in shots:
                    probs.append(f"{rel(ep)} {ln['id']}: shot '{s_}' is not in shots.json")
            words = len(ln.get("caption", ln["say"]).split())
            for c in ln.get("cuts", []):
                if not (0 < c[0] < words):
                    probs.append(f"{rel(ep)} {ln['id']}: cut at word {c[0]} but the line has {words} words")
            if "day" in ln and not str(ln["day"]).strip():
                probs.append(f"{rel(ep)} {ln['id']}: empty DAY card text")
    rep.check(A, f"slides episodes ({n}): every shot has an image prompt or a card, cuts and DAY cards valid", probs)
    rep.check(A, "info cards use known card types and icons (slides/cards.html)", cards)
    rep.check(A, "shot names are safe file names (letters, digits, _ and -)", badname)
    rep.check(A, "long-form docu look and card page are present",
              [m for m, ok in [("slides/style.json looks.docu", "docu" in style.get("looks", {})),
                               ("slides/cards.html", (ROOT / "slides/cards.html").exists()),
                               ("slides/cards.mjs", (ROOT / "slides/cards.mjs").exists())] if not ok])


def quick(rep, ep, film):
    script = check_script(rep, ep / "script.json", film, ROOT / "story/cast.json")
    check_sound(rep, ep, script, ROOT / "assets/audio/sources.json")
    check_slides(rep)
    check_prompts(rep)
    check_refvideo(rep)
    check_shotguide(rep)
    check_motion(rep)
    return script


MOTION_DIR = ROOT / "slides/motion"


def check_motion(rep):
    """Moving pictures (slides/motion, owner's OK Nov 17 2026): kit + renderer present, every page is in the format."""
    A = "motion"
    need = [MOTION_DIR / "motion.js", MOTION_DIR / "render.mjs", ROOT / "slides/draw/kit.js"]
    rep.check(A, "motion kit, renderer and drawing kit are present", [str(f.relative_to(ROOT)) for f in need if not f.exists()])
    problems = []
    kit = (ROOT / "slides/draw/kit.js").read_text() if need[2].exists() else ""
    if "let g = " not in kit or "OUT_W_FORCE" not in kit or "Q_FORCE" not in kit:
        problems.append("slides/draw/kit.js must keep `let g`, OUT_W_FORCE and Q_FORCE (the motion kit swaps g per layer)")
    for page in sorted(MOTION_DIR.glob("**/*.html")):
        t = page.read_text()
        rel = page.relative_to(ROOT)
        if "motion.js" not in t:
            problems.append(f"{rel}: does not load motion.js")
        if not re.search(r"motionReady\([\d.]+\)", t):
            problems.append(f"{rel}: no motionReady(<seconds>) at the end")
        for src in re.findall(r'<script src="([^"]+)"', t):
            if not (page.parent / src).resolve().exists():
                problems.append(f"{rel}: missing script {src}")
        if "requestAnimationFrame" in t or "setInterval(" in t or "Date.now()" in t:
            problems.append(f"{rel}: uses the clock; a frame must depend only on t")
    rep.check(A, "moving shot pages follow the format (slides/motion/README.md)", problems)


def check_motion_render(rep):
    """--full: every example page draws without errors, is not black, and really moves between two times."""
    A = "motion"
    problems = []
    for page in sorted((MOTION_DIR / "examples").glob("*.html")):
        try:
            p = subprocess.run(["node", str(MOTION_DIR / "render.mjs"), str(page), "--stills", "0,3", "--w", "480", "--json"],
                               capture_output=True, text=True, timeout=300, cwd=ROOT)
        except (OSError, subprocess.TimeoutExpired) as e:
            problems.append(f"{page.name}: {e}")
            continue
        if p.returncode != 0:
            problems.append(f"{page.name}: {(p.stderr or p.stdout).strip()[-200:]}")
            continue
        st = json.loads(p.stdout.strip().splitlines()[-1])
        if min(s["mean"] for s in st) < 8:
            problems.append(f"{page.name}: frame is (almost) black")
        if st[-1]["diff"] < 0.5:
            problems.append(f"{page.name}: frames at 0 s and 3 s look the same (nothing moves)")
    rep.check(A, "moving examples draw, are not black, and move", problems)


def check_shotguide(rep):
    """tools/shotguide.py builds the owner's image-check page for a real episode (numbers, lines, no page errors)."""
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "guide.html"
        p = subprocess.run([sys.executable, "-I", str(ROOT / "tools/shotguide.py"), "--episode", "story/car-dealership",
                            "--names", "cd", "--out", str(out)], capture_output=True, text=True, timeout=60)
        problems = [] if p.returncode == 0 else [(p.stderr or p.stdout)[-300:]]
        if not problems:
            t = out.read_text()
            m = re.search(r'type="application/json">(.*?)</script>', t, re.S)
            d = json.loads(m.group(1).replace("<\\/", "</")) if m else None
            if not d or d["count"] < 50 or not all(i["lines"] or i["n"] in d["unused"] for i in d["items"]):
                problems.append("page data missing or incomplete")
            elif "__DATA__" in t or "__TITLE__" in t:
                problems.append("template placeholders left in the page")
    rep.check("tools", "shot guide page builds (car-dealership)", problems)


def check_refvideo(rep):
    """tools/refvideo.py reads transcripts, splits sentences and catches a copied line (its own selftest)."""
    p = subprocess.run([sys.executable, "-I", str(ROOT / "tools/refvideo.py"), "selftest"],
                       capture_output=True, text=True, timeout=60)
    rep.check("tools", "reference-video tool selftest", [] if p.returncode == 0 else [(p.stderr or p.stdout)[-300:]])


NEGATION = re.compile(r"\b(no|never|not|without|don't|isn't)\b", re.I)
NEW_MAX, EDIT_MAX = 220, 90  # words; xAI's guide: 4-6 sentences, edits = only the change + one keep sentence


def check_prompts(rep, style=None, shot_files=None):
    """Grok prompt rules (slides/PROMPTING.md) for every look with a "v2" block."""
    A = "prompts"
    sys.path.insert(0, str(ROOT / "slides"))
    from imagegen import edit_prompt, prompt_for  # noqa: E402
    style = style or json.loads((ROOT / "slides/style.json").read_text())
    neg, long_, worldbad = [], [], []
    for name, look in style.get("looks", {}).items():
        for k, v in look.get("v2", {}).items():
            if k not in ("_about", "tail") and NEGATION.search(v):
                neg.append(f"looks.{name}.v2.{k}: '{NEGATION.search(v).group(0)}' (say what you want instead)")
    for sf in shot_files if shot_files is not None else sorted(ROOT.glob("story/*/shots.json")):
        shots = json.loads(sf.read_text())
        world = shots.get("_world", {})  # world sheet (slides/grok_handoff.py): every base and every "world" key must exist
        for wk, w in world.items():
            if not isinstance(w, dict):
                worldbad.append(f"{rel(sf)} _world.{wk}: must be {{\"base\": ..., \"desc\": ...}}, not {type(w).__name__}")
                continue
            if w.get("base") not in shots:
                worldbad.append(f"{rel(sf)} _world.{wk}: base shot '{w.get('base')}' is not in shots.json")
            if not w.get("desc"):
                worldbad.append(f"{rel(sf)} _world.{wk}: no desc")
        for k, v in shots.items():
            if isinstance(v, dict) and not k.startswith("_"):
                wl = v.get("world", [])
                if not isinstance(wl, list):
                    worldbad.append(f"{rel(sf)} {k}: world must be a list like [\"{wl}\"]")
                    continue
                worldbad += [f"{rel(sf)} {k}: world '{x}' is not in _world" for x in wl if x not in world]
        look = shots.get("_look")
        if not (look and style.get("looks", {}).get(look, {}).get("v2")):
            continue
        items = [(k, v) for k, v in shots.items() if not k.startswith("_") and "card" not in v]
        number = {k: i for i, (k, _) in enumerate(items, 1)}
        for k, v in items:
            if v.get("same_as"):
                n, cap, kind = len(edit_prompt(v, number.get(v["same_as"], 0)).split()), EDIT_MAX, "edit"
            else:
                n, cap, kind = len(prompt_for({**style, "_world": world}, {"look": look, **v}, "long").split()), NEW_MAX, "new picture"
            if n > cap:
                long_.append(f"{rel(sf)} {k}: {kind} prompt {n} words (max {cap})")
    rep.check(A, "character lines in v2 looks use positive words", neg)
    rep.check(A, "world sheet: every base picture and world item exists", worldbad)
    rep.check(A, f"prompts are short (new <= {NEW_MAX} words, edits <= {EDIT_MAX})", long_, warn=True)


# ---------------------------------------------------------------- full pipeline
def run(cmd, timeout, log):
    t0 = time.time()
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
    out = r.stdout + r.stderr
    (OUT / log).write_text(out)
    return r.returncode, out, time.time() - t0


def full(rep, ep, film, clip, skip_voice=False):
    A = "voice"
    deps = json.loads((ROOT / "package.json").read_text()).get("dependencies", {})
    rep.check(A, "node packages installed (npm install)", [d for d in deps if not (ROOT / "node_modules" / d).exists()])
    if not (ROOT / "models/kokoro-v1.0.onnx").exists():
        rep.fail(A, "voice models present", "no models/kokoro-v1.0.onnx (see README Run)")
        return
    narr = json.loads((ROOT / "story/cast.json").read_text()).get("narrator", {})
    if narr.get("engine") == "chatterbox":
        miss = [p for p in (".venv-cb/bin/python", narr.get("ref", "?")) if not (ROOT / p).exists()]
        rep.check(A, "Chatterbox narrator ready (.venv-cb + reference clip)", miss)
        if miss:
            return
    if skip_voice and (ROOT / "build/timeline.json").exists():
        rep.warn(A, "voice step", "skipped (--skip-voice), reusing build/timeline.json")
    else:
        code, out, secs = run([PY, "-I", "tools/voice.py", str(ep / "script.json")], 1800, "voice.log")
        if code:
            rep.fail(A, "tools/voice.py runs", out.strip().splitlines()[-1] if out.strip() else f"exit {code}")
            return
        m = re.search(r"total ([\d.]+)s, (\d+) lines, (\d+) flagged", out)
        if not m:
            rep.fail(A, "tools/voice.py runs", "no summary line")
            return
        total, n, flagged = float(m[1]), int(m[2]), int(m[3])
        rep.ok(A, "tools/voice.py runs", f"{n} lines in {secs:.0f} s")
        bad = [l.split()[0] + " " + l.split("heard=")[1][:60] for l in out.splitlines() if "<-- CHECK" in l]
        rep.check(A, "every line is heard back cleanly (word timing)", bad)
        (rep.ok if 55 <= total <= 75 else rep.warn)(A, "episode length 55-75 s", f"{total:.1f} s")
    tl = json.loads((ROOT / "build/timeline.json").read_text())
    script_ids = [l["id"] for l in json.loads((ep / "script.json").read_text())["lines"]]
    rep.check(A, "build/timeline.json belongs to this episode", [] if [l["id"] for l in tl["lines"]] == script_ids and tl.get("title") == json.loads((ep / "script.json").read_text()).get("title") else ["timeline is from another script"])

    A = "render"
    if clip is None:  # default: the turn (the line the film calls the flare), else the middle
        sv = [l for l in tl["lines"] if l.get("shot") == "fire_flare"] or [tl["lines"][len(tl["lines"]) // 2]]
        clip = max(0.0, sv[0]["start"] - 0.5)
    clip = min(clip, tl["duration"] - 2.0)
    out_dir = OUT
    code, out, secs = run(["node", "tools/render.mjs", "video", "--film", str(film), "--from", f"{clip:.2f}", "--to", f"{clip + 2:.2f}",
                           "--workers", "1", "--out", str(out_dir.relative_to(ROOT))], 1800, "render.log")
    pic = out_dir / "picture.mp4"
    if code or not pic.exists():
        rep.fail(A, f"2 s test clip renders ({clip:.1f}-{clip + 2:.1f} s)", (out.strip().splitlines() or [f"exit {code}"])[-1][:200])
        return
    errs = [l for l in out.splitlines() if l.startswith(("[pageerror]", "[server] 404")) or (l.startswith("[page]") and "error" in l.lower())]
    rep.check(A, "film page has no script errors or missing files", errs)
    probe = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                            "stream=nb_read_frames,width,height", "-of", "json", str(pic)], capture_output=True, text=True).stdout
    st = json.loads(probe)["streams"][0]
    mspf = re.search(r"\((\d+) ms/frame", out)
    rep.check(A, f"2 s test clip renders ({clip:.1f}-{clip + 2:.1f} s)",
              [] if int(st["nb_read_frames"]) >= 59 and (st["width"], st["height"]) == (1080, 1920) else [f"{st}"])
    if mspf:
        est = int(mspf[1]) * tl["duration"] * 30 / 2 / 60000  # 2 workers in the real render
        rep.ok(A, "render speed (rough)", f"{mspf[1]} ms/frame, full video about {est:.0f} min")
    sig = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(pic), "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    y = [float(v) for v in re.findall(r"YAVG=([\d.]+)", sig)]
    dark = sum(v < 8 for v in y)
    rep.check(A, "picture is not black", [f"{dark} of {len(y)} frames black"] if not y or dark > len(y) // 2 else [])
    ff = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(pic), "-vf", "freezedetect=n=0.0005:d=1.5", "-f", "null", "-"], capture_output=True, text=True).stderr
    rep.check(A, "picture is not frozen", ["frozen for 1.5 s+"] if "freeze_start" in ff else [], warn=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", "1", "-i", str(pic), "-frames:v", "1", "-vf", "scale=360:-1", str(OUT / "clip_frame.jpg")])

    A = "mix"
    code, out, _ = run([PY, "-I", "tools/mix.py", "--sound", str(ep / "sound.json"), "--out", str(OUT), "--picture", str(pic)], 900, "mix.log")
    if code:
        rep.fail(A, "tools/mix.py runs", (out.strip().splitlines() or [f"exit {code}"])[-1][:200])
        return
    rep.ok(A, "tools/mix.py runs")
    miss = re.findall(r"missing: (\S+)", out)
    rep.check(A, "no missing sounds", miss)
    m = re.search(r"music under voice: (-?[\d.]+) dB", out)
    rep.check(A, "music 12-14 dB under the voice", [] if m and 12 <= float(m[1]) <= 14 else [f"{m[1] if m else '?'} dB"])
    m = re.search(r"I:\s*(-?[\d.]+) LUFS", out)
    rep.check(A, "loudness -14 LUFS (+-1)", [] if m and abs(float(m[1]) + 14) <= 1 else [f"{m[1] if m else '?'} LUFS"])
    eb = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(OUT / "mix.wav"), "-af", "ebur128=peak=true", "-f", "null", "-"],
                        capture_output=True, text=True).stderr
    m = re.search(r"True peak:\s*Peak:\s*(-?[\d.]+) dBFS", eb[eb.rfind("Summary:"):])
    rep.check(A, "true peak at or below -1 dBTP", [] if m and float(m[1]) <= -1.0 else [f"{m[1] if m else '?'} dBTP"])
    m = re.search(r"dropouts: (.*)", out)
    rep.check(A, "no dropouts (silent gaps)", [] if m and m[1].strip() == "none" else [m[1] if m else "?"])
    m = re.search(r"clipped samples: (\d+)", out)
    rep.check(A, "no clipping", [] if m and m[1] == "0" else [f"{m[1] if m else '?'} clipped samples"])
    ph = OUT / "phone.mp4"
    a = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_name", "-of", "csv=p=0", str(ph)],
                       capture_output=True, text=True).stdout.strip() if ph.exists() else ""
    rep.check(A, "phone.mp4 is made and has sound", [] if a else ["no audio stream / no file"])


# ---------------------------------------------------------------- red team: try to break the checks
def redteam(rep, ep, film):
    """Feed deliberately broken copies of the episode to the quick checks. Each must be caught (a FAIL),
    or the harness has a blind spot. Works on temp copies; the real files are never touched."""
    A = "redteam"
    base = json.loads((ep / "script.json").read_text())
    snd = json.loads((ep / "sound.json").read_text())
    ids = [l["id"] for l in base["lines"]]

    def m_shot(s, d):
        s["lines"][3]["shot"] = "wade_intro_typo"

    def m_dup(s, d):
        s["lines"][5]["id"] = s["lines"][4]["id"]

    def m_who(s, d):
        s["lines"][8]["who"] = "grandpaw"

    def m_key(s, d):
        s["lines"][6]["keys"] = ["boiling"]

    def m_cap(s, d):
        l = next(l for l in s["lines"] if "caption" in l and re.search(r"\d", l["caption"]))
        l["caption"] = re.sub(r"\d+", "20", l["caption"], count=1)

    def m_clock(s, d):
        s["lines"][10]["clock"] = "5:00 AM"

    def m_film_line(s, d):  # rename a line the film page needs (Day 2 written with different ids)
        s["lines"][13]["id"] = "L14b"

    def m_film_word(s, d):
        l = next(l for l in s["lines"] if l["id"] == "L17")
        l["say"] = l["say"].replace("flares", "jumps")

    def m_choice(s, d):
        s["choice"] = ["STAY"]

    def m_cue_word(s, d):
        d["cues"][0]["at"] = {"word": [d["cues"][0]["at"].get("word", [ids[5]])[0], "zebra"]}

    def m_cue_line(s, d):
        d["cues"][1]["at"] = {"line": "L99"}

    def m_unsourced(s, d):
        d["cues"].append({"sfx": "sfx/not_downloaded_anywhere", "at": {"line": ids[2]}})

    def m_badname(s, d):
        d["cues"].append({"sfx": "../../tools/voice", "at": {"line": ids[2]}})

    muts = [
        ("typo in a shot name", m_shot, "every shot exists"),
        ("two lines with the same id", m_dup, "line ids are unique"),
        ("typo in a speaker name (wrong voice)", m_who, "speaker"),
        ("highlight key that is not in the caption", m_key, "highlight keys"),
        ("caption number differs from spoken number", m_cap, "captions say the same"),
        ("clock jumps backwards", m_clock, "clock"),
        ("line the film needs is renamed", m_film_line, "film page relies on"),
        ("word the film times a flare to is reworded", m_film_word, "film page relies on"),
        ("vote with only one option", m_choice, "two-way vote"),
        ("sound cue on a word that is not there", m_cue_word, "cue times"),
        ("sound cue on a line that does not exist", m_cue_line, "cue times"),
        ("sound with no source or licence", m_unsourced, "Mixkit source"),
        ("sound name that would write outside assets/audio", m_badname, "safe file names"),
    ]
    tmp = Path(tempfile.mkdtemp(prefix="redteam-", dir=OUT))
    caught = 0
    for title, fn, expect in muts:
        s, d = copy.deepcopy(base), copy.deepcopy(snd)
        try:
            fn(s, d)
        except Exception as e:
            rep.warn(A, f"broken input: {title}", f"could not build this test ({e})")
            continue
        e2 = tmp / re.sub(r"\W+", "_", title)
        e2.mkdir()
        (e2 / "script.json").write_text(json.dumps(s))
        (e2 / "sound.json").write_text(json.dumps(d))
        shutil.copy(ep / "sound_sources.json", e2 / "sound_sources.json")
        r = Report()
        quick(r, e2, film)
        hit = [x for x in r.failed() if expect.lower() in x[2].lower()]
        if hit:
            caught += 1
            rep.ok(A, f"broken input caught: {title}", hit[0][3][:120])
        else:
            rep.fail(A, f"broken input caught: {title}", "the harness did NOT notice")
    # malformed JSON
    e2 = tmp / "bad_json"
    e2.mkdir()
    (e2 / "script.json").write_text((ep / "script.json").read_text()[:-40])
    r = Report()
    quick(r, e2, film)
    (rep.ok if any("valid JSON" in x[2] for x in r.failed()) else rep.fail)(A, "broken input caught: half-saved script.json", "")
    # long-form slides episode (docu edit): broken copies of story/test-docu
    docu = ROOT / "story/test-docu"
    if (docu / "shots.json").exists():
        def s_cut(sc, sh):
            next(l for l in sc["lines"] if l.get("cuts"))["cuts"][0][0] = 999

        def s_card(sc, sh):
            next(v for v in sh.values() if isinstance(v, dict) and "card" in v)["card"] = "pie"

        def s_missing(sc, sh):
            sc["lines"][2]["shot"] = "street_topp"

        def s_same(sc, sh):
            next(v for v in sh.values() if isinstance(v, dict) and v.get("same_as"))["same_as"] = "kitchen"

        def s_icon(sc, sh):
            next(v for v in sh.values() if isinstance(v, dict) and v.get("card") == "fact")["icon"] = "bel"

        def s_map(sc, sh):
            sh["map_typo"] = {"card": "map", "plan": "grund", "title": "WHERE YOU ARE"}

        def s_bp(sc, sh):
            sh["bp_typo"] = {"card": "blueprint", "design": "carwal", "title": "THE WALL", "parts": ["cars"]}

        for title, fn, expect in [("mid-line cut past the end of the line", s_cut, "cuts and DAY"),
                                  ("map card names a place that is not in _maps", s_map, "known card types and icons"),
                                  ("blueprint card with a design typo", s_bp, "known card types and icons"),
                                  ("unknown info card type", s_card, "known card types"),
                                  ("info card icon name with a typo", s_icon, "known card types and icons"),
                                  ("script shot missing from shots.json", s_missing, "every shot has"),
                                  ("same-room shot points at a shot that does not exist", s_same, "every shot has")]:
            sc, sh = json.loads((docu / "script.json").read_text()), json.loads((docu / "shots.json").read_text())
            fn(sc, sh)
            e2 = tmp / ("slides_" + re.sub(r"\W+", "_", title))
            e2.mkdir()
            (e2 / "script.json").write_text(json.dumps(sc))
            (e2 / "shots.json").write_text(json.dumps(sh))
            r = Report()
            check_slides(r, [e2 / "shots.json"])
            hit = [x for x in r.failed() if expect.lower() in x[2].lower()]
            (rep.ok if hit else rep.fail)(A, f"broken input caught: {title}", hit[0][3][:120] if hit else "the harness did NOT notice")
    # Grok prompt rules: a "never X" creeping back into Steff's line must be caught
    st = json.loads((ROOT / "slides/style.json").read_text())
    v2 = next((lk for lk in st.get("looks", {}).values() if lk.get("v2")), None)
    if v2:
        v2["v2"]["steff"] += " His hat is never backwards."
        r = Report()
        check_prompts(r, st, [])
        hit = [x for x in r.failed() if "positive words" in x[2]]
        (rep.ok if hit else rep.fail)("prompts", "broken input caught: 'never' in Steff's prompt line",
                                     hit[0][3][:120] if hit else "the harness did NOT notice")
    # world sheet: a shot that lists a place the world sheet does not have must be caught
    e2 = tmp / "world_typo"
    e2.mkdir()
    (e2 / "shots.json").write_text(json.dumps({"_world": {"shop": {"kind": "place", "base": "a", "desc": "a shop"}},
                                               "a": {"scene": "a shop", "world": ["shop"]},
                                               "b": {"scene": "the shop again", "world": ["shopp"]}}))
    r = Report()
    check_prompts(r, st, [e2 / "shots.json"])
    hit = [x for x in r.failed() if "world sheet" in x[2]]
    (rep.ok if hit else rep.fail)("prompts", "broken input caught: shot points at a world item that does not exist",
                                 hit[0][3][:120] if hit else "the harness did NOT notice")
    # shot names become image file names: one that climbs out of the images folder must be caught
    e3 = tmp / "shot_badname"
    e3.mkdir()
    (e3 / "shots.json").write_text(json.dumps({"../../evil": {"scene": "x"}}))
    r = Report()
    check_slides(r, [e3 / "shots.json"])
    hit = [x for x in r.failed() if "safe file names" in x[2]]
    (rep.ok if hit else rep.fail)("slides", "broken input caught: shot name that would write outside the images folder",
                                 hit[0][3][:120] if hit else "the harness did NOT notice")
    # a malformed world sheet entry must be reported, not crash the harness
    e4 = tmp / "world_malformed"
    e4.mkdir()
    (e4 / "shots.json").write_text(json.dumps({"_world": {"shop": "a shop"}, "a": {"scene": "x", "world": "shop"}}))
    r = Report()
    check_prompts(r, st, [e4 / "shots.json"])
    hit = [x for x in r.failed() if "world sheet" in x[2]]
    (rep.ok if hit else rep.fail)("prompts", "broken input caught: world sheet entry that is text instead of a list/object",
                                 hit[0][3][:120] if hit else "the harness did NOT notice")
    shutil.rmtree(tmp)


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--episode", default="story/elk-hunt-day1")
    ap.add_argument("--film", default="film/elk.html")
    ap.add_argument("--full", action="store_true")
    ap.add_argument("--redteam", action="store_true")
    ap.add_argument("--clip", type=float, default=None)
    ap.add_argument("--skip-voice", action="store_true")
    a = ap.parse_args()
    ep, film = (ROOT / a.episode).resolve(), Path(a.film)
    OUT.mkdir(parents=True, exist_ok=True)
    rep = Report()
    t0 = time.time()
    quick(rep, ep, film)
    check_repo(rep)
    if a.full:
        check_motion_render(rep)
        full(rep, ep, film, a.clip, a.skip_voice)
    if a.redteam:
        redteam(rep, ep, film)

    icon = {"PASS": "ok  ", "WARN": "WARN", "FAIL": "FAIL"}
    lines = [f"# Harness report: {rel(ep)}  ({time.strftime('%Y-%m-%d %H:%M')}, {time.time() - t0:.0f} s)", ""]
    area = None
    for ar, st, name, det in rep.rows:
        if ar != area:
            lines.append(f"\n## {ar}")
            area = ar
        lines.append(f"- {icon[st]} {name}" + (f": {det}" if det else ""))
    n = {k: sum(r[1] == k for r in rep.rows) for k in icon}
    lines.append(f"\n**{n['PASS']} pass, {n['WARN']} warn, {n['FAIL']} fail** -> {'FAIL' if n['FAIL'] else 'PASS'}")
    text = "\n".join(lines)
    print(text)
    (OUT / "report.md").write_text(text + "\n")
    return 1 if n["FAIL"] else 0


if __name__ == "__main__":
    sys.exit(main())
