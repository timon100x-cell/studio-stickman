"""Narration + caption timing.

1. The narrator is Chatterbox "Onyx dramatic" (local, free; story/cast.json "narrator", runs in .venv-cb via
   tools/chatterbox_say.py); character voices and scripts with "engine": "kokoro" use Kokoro (local, free).
   A Chatterbox take that stumbles (repeated or dropped word) is re-spoken with a new seed, up to 2 times.
2. Each take is trimmed only inside real silence (RMS gate), never mid-word.
3. faster-whisper re-transcribes every take with word timestamps.
4. Caption words are aligned to what was heard (numbers normalised, "11:47" = "eleven forty seven")
   and snapped to their real start in the audio.
5. Takes are laid on one timeline with pauses; writes build/voice.wav + build/timeline.json.

Usage: .venv/bin/python -I tools/voice.py [story/<episode>/script.json]   (default story/script.json)
A line can set its own pause with "gap": seconds, and its speaker with "who": "<name>" (voices in story/cast.json).
A line with "day": "DAY 3" (slides docu edit) gets a 2 s pause before it for the black DAY card.
"""
import difflib
import subprocess
import json
import re
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
TAKES = BUILD / "takes"
SR = 48000

# pause *before* a line, in seconds (default GAP). Bigger pauses before the big moments.
GAP = 0.28
GAP_BEFORE = {"L01": 0.35, "L06": 0.45, "L09": 0.5, "L16": 0.5, "L17": 0.4, "L20": 0.9,
              "L21": 0.7, "L22": 0.5, "L24": 0.6, "L25": 0.9}
TAIL = 3.2  # end card hold after the last line

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def num_words(n):
    n = int(n)
    if n < 20:
        return [ONES[n]]
    t, o = divmod(n, 10)
    return [TENS[t]] + ([ONES[o]] if o else [])


def norm_tokens(word):
    """One written/heard word -> list of normalised spoken sub-tokens."""
    w = word.lower().strip()
    w = w.replace("’", "'")
    m = re.match(r"^(\d{1,2})[:.](\d{2})$", w.strip(".,!?"))
    if m:
        h, mi = m.groups()
        return num_words(h) + (["o"] + num_words(mi) if mi.startswith("0") and mi != "00" else num_words(mi))
    w = re.sub(r"[^a-z0-9'\-]", "", w)
    if w in ("pm", "p.m"):
        return ["p", "m"]
    if w in ("am",) and False:
        return ["a", "m"]
    if w.isdigit():
        return num_words(w)
    parts = [p for p in w.split("-") if p]
    return [p.replace("'", "") for p in parts] or []


def trim(audio, sr):
    """Trim leading/trailing silence with an RMS gate; cuts land only in silence."""
    win = int(sr * 0.01)
    n = len(audio) // win
    rms = np.sqrt(np.mean(audio[: n * win].reshape(n, win) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(rms / (rms.max() + 1e-12))
    voiced = np.where(db > -40)[0]
    a = max(0, voiced[0] - 3) * win
    b = min(len(audio), (voiced[-1] + 6) * win)
    out = audio[a:b].copy()
    fade = int(sr * 0.008)
    out[:fade] *= np.linspace(0, 1, fade)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def ffx(x, sr, chain):
    """Run a mono take through an ffmpeg filter chain (character voice colour); same rate out."""
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-af", chain,
                          "-f", "f32le", "-ar", str(sr), "-ac", "1", "-"], input=x.tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def resample(x, sr_in, sr_out):
    if sr_in == sr_out:
        return x
    t_out = np.arange(int(len(x) * sr_out / sr_in)) / sr_out
    return np.interp(t_out, np.arange(len(x)) / sr_in, x).astype(np.float32)


def listen(stt, take, line):
    """Transcribe a take and align caption words to what was heard (times in seconds within the take)."""
    segs, _ = stt.transcribe(resample(take, SR, 16000), word_timestamps=True, language="en", beam_size=5,
                             initial_prompt=line["say"])
    heard = [w for s in segs for w in s.words]

    # flatten heard words into normalised sub-tokens carrying their time
    h_tok, h_time = [], []
    for w in heard:
        for st in norm_tokens(w.word):
            h_tok.append(st)
            h_time.append((w.start, w.end))

    cap_words = (line.get("caption") or line["say"]).split()
    c_tok, owner = [], []
    for i, w in enumerate(cap_words):
        for st in norm_tokens(w):
            c_tok.append(st)
            owner.append(i)

    sm = difflib.SequenceMatcher(a=c_tok, b=h_tok, autojunk=False)
    starts, ends = [None] * len(cap_words), [None] * len(cap_words)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            ci, hi = owner[blk.a + k], blk.b + k
            if starts[ci] is None:
                starts[ci] = h_time[hi][0]
            ends[ci] = h_time[hi][1]
    matched = sum(s is not None for s in starts)
    dur = len(take) / SR
    # interpolate any word whisper didn't hear cleanly
    for i in range(len(cap_words)):
        if starts[i] is None:
            prev = next((ends[j] for j in range(i - 1, -1, -1) if ends[j] is not None), 0.0)
            nxt = next((starts[j] for j in range(i + 1, len(cap_words)) if starts[j] is not None), dur)
            starts[i], ends[i] = prev, (prev + nxt) / 2 if nxt > prev else prev + 0.15
    ratio = sm.ratio()
    clean = ratio > 0.8 and matched == len(cap_words)
    # stricter bar for expressive takes: no extra (repeated) words and a near-exact match
    clean_strict = clean and ratio > 0.9 and len(h_tok) <= len(c_tok) + 1
    return {"starts": starts, "ends": ends, "ratio": ratio, "matched": matched, "cap_words": cap_words, "heard": heard,
            "heard_text": "".join(w.word for w in heard).strip(), "clean": clean, "clean_strict": clean_strict}


def chatterbox(lines, speaker, seed_bump=0):
    """Speak lines with Chatterbox in its own venv; takes land in build/takes/cb_<id>.wav."""
    py = ROOT / ".venv-cb/bin/python"
    if not py.exists():
        sys.exit("Chatterbox narrator needs .venv-cb (see README Run), or set \"engine\": \"kokoro\" in the script")
    jobs = []
    for ln in lines:
        who = speaker(ln)
        wav, txt = ROOT / f"build/takes/cb_{ln['id']}.wav", ROOT / f"build/takes/cb_{ln['id']}.txt"
        # first pass: reuse a take already spoken for exactly this text (a re-run after a crash skips ~1 h of Chatterbox)
        if seed_bump == 0 and wav.exists() and txt.exists() and txt.read_text() == ln["say"]:
            continue
        jobs.append({"text": ln["say"], "out": f"build/takes/cb_{ln['id']}.wav", "ref": who["ref"],
                     "exaggeration": who.get("exaggeration", 0.85), "cfg": who.get("cfg", 0.3),
                     "seed": who.get("seed", 7) + 101 * seed_bump})
    job_file = TAKES / "cb_jobs.json"
    job_file.write_text(json.dumps(jobs, indent=1))
    if jobs:
        subprocess.run([str(py), "-I", str(ROOT / "tools/chatterbox_say.py"), str(job_file)], check=True)
    for ln in lines:
        (ROOT / f"build/takes/cb_{ln['id']}.txt").write_text(ln["say"])


def speak(line, who, tts, script):
    """One raw take at SR for a line: Chatterbox (pre-spoken file) or Kokoro, then the speaker's fx and tempo."""
    if who.get("engine") == "chatterbox":
        samples, sr = sf.read(TAKES / f"cb_{line['id']}.wav", dtype="float32")
    else:
        samples, sr = tts.create(line["say"], voice=who.get("voice") or script.get("voice", "am_onyx"), speed=who.get("speed") or script.get("speed", 1.1), lang="en-us")
    samples = np.asarray(samples, dtype=np.float32)
    chain = ",".join(c for c in (who.get("fx"), f"atempo={who['tempo']}" if who.get("tempo", 1) != 1 else None) if c)
    if chain:
        samples = ffx(samples, sr, chain)
    return resample(samples, sr, SR)


def main():
    script = json.loads(Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "story/script.json").read_text())
    TAKES.mkdir(parents=True, exist_ok=True)
    cast_file = ROOT / "story/cast.json"
    cast = json.loads(cast_file.read_text()) if cast_file.exists() else {}

    from kokoro_onnx import Kokoro
    from faster_whisper import WhisperModel

    tts = Kokoro(str(ROOT / "models/kokoro-v1.0.onnx"), str(ROOT / "models/voices-v1.0.bin"))
    stt = WhisperModel("small.en", device="cpu", compute_type="int8")

    def speaker(line):
        """Cast entry for a line: its "who", else the cast narrator (unless the script says "engine": "kokoro")."""
        if line.get("who"):
            return cast.get(line["who"], {})
        if script.get("engine") != "kokoro":
            return cast.get("narrator", {})
        return {}

    # Chatterbox lines are spoken up front in one batch (the model loads once), then picked up below.
    cb_lines = [ln for ln in script["lines"] if speaker(ln).get("engine") == "chatterbox"]
    if cb_lines:
        chatterbox(cb_lines, speaker, seed_bump=0)

    timeline, chunks, t = [], [], 0.0
    problems = 0
    for line in script["lines"]:
        who = speaker(line)
        tries = 0
        while True:
            take = speak(line, who, tts, script)
            take = trim(take, SR)
            take = take / (np.abs(take).max() + 1e-9) * 0.89
            res = listen(stt, take, line)
            # expressive takes can stumble (repeat or drop a word): re-speak with a new seed, up to 2 times
            if who.get("engine") == "chatterbox" and not res["clean_strict"] and tries < 2:
                tries += 1
                print(f"{line['id']} retake {tries}: heard '{res['heard_text']}'")
                chatterbox([line], lambda _l: who, seed_bump=tries)
                continue
            break
        sf.write(TAKES / f"{line['id']}.wav", take, SR)
        starts, ends, ratio, matched, cap_words, heard = (res[k] for k in ("starts", "ends", "ratio", "matched", "cap_words", "heard"))
        dur = len(take) / SR
        flag = "" if res["clean"] else "  <-- CHECK"
        if flag:
            problems += 1
        print(f"{line['id']} {dur:5.2f}s match={ratio:.2f} words={matched}/{len(cap_words)} heard='{res['heard_text']}'{flag}")

        t += line.get("gap", 2.0 if line.get("day") else GAP_BEFORE.get(line["id"], GAP))  # "day": room for the DAY card
        keys = [k.lower() for k in line.get("keys", [])]
        words = []
        for i, w in enumerate(cap_words):
            bare = re.sub(r"[^\w:']", "", w).lower()
            words.append({"text": w, "start": round(t + starts[i], 3), "end": round(t + max(ends[i], starts[i] + 0.08), 3),
                          "key": bare in keys})
        timeline.append({**{k: v for k, v in line.items() if k not in ("say",)}, "say": line["say"],
                         "start": round(t, 3), "end": round(t + dur, 3), "words": words})
        chunks.append((t, take))
        t += dur

    total = t + TAIL
    mix = np.zeros(int(total * SR) + SR, dtype=np.float32)
    for start, take in chunks:
        i = int(round(start * SR))
        mix[i:i + len(take)] += take
    mix = mix[: int(total * SR)]
    sf.write(BUILD / "voice.wav", mix, SR)
    head = {k: script[k] for k in ("title", "episode", "hud", "choice") if k in script}
    (BUILD / "timeline.json").write_text(json.dumps({**head, "duration": round(total, 3), "lines": timeline}, indent=1))
    print(f"total {total:.2f}s, {len(timeline)} lines, {problems} flagged")


if __name__ == "__main__":
    sys.exit(main())
