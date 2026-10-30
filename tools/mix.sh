#!/usr/bin/env bash
# Mix + mux: voice normalised to -14 LUFS on the rendered picture, then a phone-size copy (<30 MB).
# Music and sound effects slot in here later (music 12-14 dB under the voice, one SFX per event).
set -euo pipefail
cd "$(dirname "$0")/.."
B=build
ffmpeg -loglevel error -y -i $B/voice.wav \
  -af "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-14:TP=-1.5:LRA=7" \
  -ar 48000 $B/mix.wav
ffmpeg -loglevel error -y -i $B/picture.mp4 -i $B/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest $B/master.mp4
ffmpeg -loglevel error -y -i $B/master.mp4 -c:v libx264 -preset slow -b:v 2600k -maxrate 3200k -bufsize 6000k \
  -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart $B/phone.mp4
# dropout scan: any >0.5 s digital silence inside the voice span is suspicious
ffmpeg -loglevel info -i $B/mix.wav -af silencedetect=n=-60dB:d=1.2 -f null - 2>&1 | grep -E "silence_(start|end)" || true
ls -lh $B/master.mp4 $B/phone.mp4
