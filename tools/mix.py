"""Mix voice + music + sound effects onto the rendered picture.

Reads story/sound.json (cue sheet keyed to build/timeline.json word/cut times) and the audio
library in assets/audio/. Missing library files are skipped with a warning, so a partial
library still gives a usable mix.

- voice: rebuilt from build/takes/*.wav at their timeline starts; per-line fx (e.g. intercom)
- music: looped/trimmed bed at gain_db (12-14 dB under the voice), side-chain ducked under
  speech, plus "dips" (a drop just before the big moments). If it lands outside 12-14 dB under the
  voice (e.g. after a new narrator), it is moved to 13 dB automatically ("auto_level": false turns this off)
- beds: looping ambiences over time ranges with fades
- cues: one-shot sfx (or looped "until" a ref), with optional fx (intercom/phone/far/behind_door)
- master: -14 LUFS integrated, -1.5 dBTP; then a dropout/clipping scan and a level report
- mux: build/master.mp4 (+ build/phone.mp4 under 30 MB)

Usage: .venv/bin/python -I tools/mix.py [--sound story/<episode>/sound.json] [--lib assets/audio] [--out build]
                                        [--picture build/picture.mp4] [--no-video]
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
EXTS = (".wav", ".mp3", ".ogg", ".flac", ".m4a", ".aiff")

FX = {
    "intercom": "highpass=f=450,lowpass=f=3200,acrusher=bits=10:mix=0.25,aecho=0.6:0.4:18:0.25",
    "phone": "highpass=f=320,lowpass=f=3400",
    "far": "lowpass=f=1800,aecho=0.7:0.6:60|110:0.35|0.2",
    "behind_door": "highpass=f=80,lowpass=f=700,aecho=0.8:0.7:40:0.3",
}


def db(x):
    return 10 ** (x / 20)


def decode(path, fx=None):
    """Any audio file -> float32 stereo [n, 2] at 48 kHz (optionally through an ffmpeg fx chain)."""
    cmd = ["ffmpeg", "-loglevel", "error", "-i", str(path)]
    if fx:
        cmd += ["-af", FX.get(fx, fx)]
    cmd += ["-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def find(lib, name):
    for ext in EXTS:
        p = lib / f"{name}{ext}"
        if p.exists():
            return p
    return None


class Resolver:
    def __init__(self, tl):
        self.tl = tl
        self.lines = {l["id"]: l for l in tl["lines"]}

    def __call__(self, ref, offset=0.0):
        if "t" in ref:
            t = ref["t"]
        elif "end" in ref:
            t = self.tl["duration"]
        elif "line" in ref:
            t = self.lines[ref["line"]]["start"]
        elif "cut" in ref:
            l = self.lines[ref["cut"]]
            t = 0.0 if l is self.tl["lines"][0] else l["start"] - 0.1
        elif "word" in ref:
            lid, prefix = ref["word"]
            ws = self.lines[lid]["words"]
            hit = [w for w in ws if w["text"].lower().strip(".,!?'\"").startswith(prefix.lower())]
            if not hit:
                raise KeyError(f"word '{prefix}' not in {lid}: {[w['text'] for w in ws]}")
            t = hit[0]["start"]
        else:
            raise KeyError(f"bad time ref {ref}")
        return t + offset


def place(track, clip, t, gain=1.0, length=None, loop=False, fade=0.01):
    """Add clip into track at time t; loop/trim to length (seconds) with fades."""
    i0 = int(round(t * SR))
    if length is not None:
        n = int(length * SR)
        if loop and len(clip) < n:
            clip = np.concatenate([clip] * (n // len(clip) + 1))
        clip = clip[:n].copy()
    else:
        clip = clip.copy()
    if i0 < 0:
        clip, i0 = clip[-i0:], 0
    clip = clip[: max(0, len(track) - i0)]
    if len(clip) == 0:
        return
    f = min(int(fade * SR), len(clip) // 2)
    if f > 0:
        ramp = np.linspace(0, 1, f, dtype=np.float32)[:, None]
        clip[:f] *= ramp
        clip[-f:] *= ramp[::-1]
    track[i0:i0 + len(clip)] += clip * gain


def envelope(x, attack, release):
    """Peak-following envelope (seconds) of a mono signal, at 100 Hz then upsampled."""
    hop = SR // 100
    n = len(x) // hop
    frames = np.abs(x[: n * hop]).reshape(n, hop).max(axis=1)
    a, r = np.exp(-1 / (attack * 100)), np.exp(-1 / (release * 100))
    env, e = np.zeros(n, dtype=np.float32), 0.0
    for i, v in enumerate(frames):
        e = a * e + (1 - a) * v if v > e else r * e + (1 - r) * v
        env[i] = e
    return np.interp(np.arange(len(x)) / hop, np.arange(n), env).astype(np.float32)


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lib", default=str(ROOT / "assets/audio"))
    ap.add_argument("--out", default=str(ROOT / "build"))
    ap.add_argument("--sound", default=None, help="cue sheet; default: the sound.json next to the script build/timeline.json came from")
    ap.add_argument("--picture", default=str(ROOT / "build/picture.mp4"))
    ap.add_argument("--no-video", action="store_true")
    a = ap.parse_args()
    lib, out = Path(a.lib), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    build = ROOT / "build"
    tl = json.loads((build / "timeline.json").read_text())
    if a.sound is None:
        # the cue sheet beside the script with the same title + episode as the timeline (not always story/sound.json)
        for sp in sorted((ROOT / "story").rglob("script.json")):
            sc = json.loads(sp.read_text())
            if (sc.get("title"), sc.get("episode")) == (tl.get("title"), tl.get("episode")) and (sp.parent / "sound.json").exists():
                a.sound = str(sp.parent / "sound.json")
                break
        else:
            sys.exit(f"no sound.json found for '{tl.get('title')}' episode {tl.get('episode')}; pass --sound story/<episode>/sound.json")
        print(f"cue sheet: {Path(a.sound).relative_to(ROOT)}")
    snd = json.loads(Path(a.sound).read_text())
    at = Resolver(tl)
    N = int(tl["duration"] * SR)
    missing, used = [], []

    def load(name, fx=None):
        p = find(lib, name)
        if not p:
            missing.append(name)
            return None
        used.append(name)
        return decode(p, fx)

    # ---- voice (rebuilt from takes so lines can get their own fx) ----
    voice = np.zeros((N, 2), np.float32)
    vfx = snd.get("voice_fx", {})
    for l in tl["lines"]:
        take = decode(build / "takes" / f"{l['id']}.wav", vfx.get(l["id"]))
        place(voice, take, l["start"], fade=0.004)

    # ---- music: looped bed, ducked under the voice, with dips ----
    music = np.zeros((N, 2), np.float32)
    m = snd.get("music")
    if m and "tracks" in m:
        # a playlist: each track plays from one ref to another, levelled to the same loudness, crossfaded
        # {"file", "from", "to", "start" (seconds into the track), "trim_db", "xfade"}
        for tr in m["tracks"]:
            clip = load(tr["file"], tr.get("fx"))
            if clip is None:
                continue
            s0 = int(tr.get("start", 0) * SR)
            clip = clip[s0:]
            body = clip[: min(len(clip), 60 * SR)]
            level = db(-20 - rms_db(body.mean(axis=1)))  # level every track to -20 dBFS RMS first
            xf = tr.get("xfade", 2.0)
            t0, t1 = at(tr["from"]) - xf / 2, at(tr["to"]) + xf / 2
            place(music, clip, t0, level * db(m.get("gain_db", -13) + tr.get("trim_db", 0)),
                  length=t1 - t0, loop=True, fade=xf)
    if m and ("tracks" in m or (clip := load(m["file"], m.get("fx"))) is not None):
        if "tracks" not in m:
            place(music, clip, 0, db(m.get("gain_db", -13)), length=tl["duration"], loop=True, fade=0.05)
        fi, fo = int(m.get("fade_in", 1) * SR), int(m.get("fade_out", 2) * SR)
        music[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)[:, None]
        music[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)[:, None]
        gain = np.ones(N, np.float32)
        venv = envelope(voice.mean(axis=1), 0.03, 0.35)
        speaking = np.clip(venv / 0.05, 0, 1)
        gain *= db(-m.get("duck_db", 3)) ** speaking
        for d in m.get("dips", []):
            t = at(d["at"], d.get("offset", 0))
            pre, dur, depth = d.get("pre", 0.5), d.get("dur", 1.0), db(d.get("depth_db", -20))
            # ramp down over 'pre' seconds before t, hold 'dur', ramp back over 0.6 s
            ts = np.arange(N) / SR
            k = np.interp(ts, [t - pre, t - pre * 0.2, t + dur, t + dur + 0.6], [1, depth, depth, 1]).astype(np.float32)
            gain *= k
        music *= gain[:, None]

    voiced = np.zeros(N, bool)
    for l in tl["lines"]:
        voiced[int(l["start"] * SR):int(l["end"] * SR)] = True
    if m and m.get("auto_level", True) and voiced.any() and np.abs(music[voiced]).max() > 0:
        under = rms_db(voice.mean(1)[voiced]) - rms_db(music.mean(1)[voiced])
        if not 12 <= under <= 14:
            print(f"music auto level: {under:.1f} dB under the voice, moved {under - 13:+.1f} dB to 13 dB")
            music *= db(under - 13)

    # ---- beds (ambience ranges) ----
    beds = np.zeros((N, 2), np.float32)
    for b in snd.get("beds", []):
        clip = load(b["file"], b.get("fx"))
        if clip is None:
            continue
        t0, t1 = at(b["from"]), at(b["to"])
        place(beds, clip, t0, db(b.get("gain_db", -20)), length=t1 - t0, loop=True, fade=b.get("fade", 0.3))

    # ---- one-shot cues ----
    sfx = np.zeros((N, 2), np.float32)
    for c in snd.get("cues", []):
        clip = load(c["sfx"], c.get("fx"))
        if clip is None:
            continue
        t = at(c["at"], c.get("offset", 0))
        length = at(c["until"]) - t if "until" in c else None
        place(sfx, clip, t, db(c.get("gain_db", -12)), length=length, loop=length is not None, fade=0.01 if length is None else 0.15)

    mix = voice + music + beds + sfx
    raw = out / "mix_raw.wav"
    import soundfile as sf
    sf.write(raw, mix, SR, subtype="FLOAT")
    mixwav = out / "mix.wav"
    # two-pass loudnorm: measure first, then normalise linearly with the measured values
    # (single-pass falls ~1 LU short on long mixes)
    meas = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(raw), "-af",
                           "highpass=f=30,loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json", "-f", "null", "-"],
                          capture_output=True, text=True).stderr
    m = json.loads(meas[meas.rindex("{"):meas.rindex("}") + 1])
    ln = (f"loudnorm=I=-14:TP=-1.5:LRA=9:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
          f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(raw), "-af",
                    f"highpass=f=30,{ln}", "-ar", str(SR), str(mixwav)], check=True)

    # ---- report ----
    final, _ = sf.read(mixwav, dtype="float32")
    mono = final.mean(axis=1)
    print(f"library: {len(set(used))} files used, {len(set(missing))} missing")
    for name in sorted(set(missing)):
        print(f"  missing: {name}")
    if np.abs(music).max() > 0:
        print(f"music under voice: {rms_db(voice.mean(1)[voiced]) - rms_db(music.mean(1)[voiced]):.1f} dB (target 12-14)")
    # dropouts: >150 ms of near-digital-silence between first and last voice line
    hop = SR // 100
    lv = 20 * np.log10(np.abs(mono[: len(mono) // hop * hop]).reshape(-1, hop).max(axis=1) + 1e-9)
    lo, hi = int(tl["lines"][0]["start"] * 100), int(tl["lines"][-1]["end"] * 100)
    quiet = lv[lo:hi] < -70
    runs, start = [], None
    for i, q in enumerate(quiet):
        if q and start is None:
            start = i
        if not q and start is not None:
            if i - start >= 15:
                runs.append(((lo + start) / 100, (i - start) / 100))
            start = None
    print("dropouts:", "none" if not runs else ", ".join(f"{t:.2f}s ({d:.2f}s)" for t, d in runs))
    print(f"clipped samples: {(np.abs(final) > 0.999).sum()}")
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(mixwav), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    summ = r[r.rfind("Summary:"):]
    print("loudness:", " ".join(summ.split())[:160])

    if a.no_video:
        return
    pic = Path(a.picture)
    if not pic.exists():
        print("no build/picture.mp4 yet: render first (node tools/render.mjs video)")
        return
    master, phone = out / "master.mp4", out / "phone.mp4"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(pic), "-i", str(mixwav), "-map", "0:v", "-map", "1:a",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", str(master)], check=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(master), "-c:v", "libx264", "-preset", "slow",
                    "-b:v", "2600k", "-maxrate", "3200k", "-bufsize", "6000k", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(phone)], check=True)
    for f in (master, phone):
        print(f"{f.resolve().relative_to(ROOT)}  {f.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    sys.exit(main())
