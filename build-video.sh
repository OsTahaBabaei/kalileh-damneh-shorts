#!/usr/bin/env bash
# Build the whole episode from story.json -> final.mp4
# Requires: ManaTTS app running on 127.0.0.1:7788, python 3.12 (numpy), node, ffmpeg.
# Usage:  bash build-video.sh
set -euo pipefail
cd "$(dirname "$0")"

PY="/c/Users/HP-TaHa/AppData/Local/Programs/Python/Python312/python.exe"
HF="/c/Users/HP-TaHa/.agents/skills/hyperframes/scripts/plugin-cli.mjs"
export HYPERFRAMES_NO_TELEMETRY=1

echo "[1/5] narration (ManaTTS) + auto speed calibration"
"$PY" -I tools/tts.py story.json build/audio

echo "[2/5] subtitle chunk timing"
"$PY" -I tools/chunks.py

echo "[3/5] music + sound effects"
"$PY" -I tools/audio.py
cp build/audio/voice.wav build/audio/music.wav build/audio/sfx.wav assets/audio/

echo "[4/5] build index.html from story.json"
node tools/build.mjs

echo "[5/5] render final.mp4"
node "$HF" render --quality delivery -o final.mp4
