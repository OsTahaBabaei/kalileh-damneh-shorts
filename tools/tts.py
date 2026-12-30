"""ManaTTS narration builder + timeline calculator.

Synthesizes every sentence separately through the ManaTTS HTTP API
(POST /v1/audio/speech, UTF-8 JSON), trims edge silence, levels each clip,
then calibrates the speech speed so the whole film lands near the target
duration, and writes build/timing.json for the audio/HTML builders.

Usage: python -I tts.py <story.json> <out_dir> [--speed S] [--no-calibrate]
"""
import json
import sys
import urllib.error
import urllib.request
import wave
from pathlib import Path

import numpy as np


def post_speech(url, text, voice, speed):
    body = json.dumps(
        {"input": text, "voice": voice, "speed": float(speed), "response_format": "wav"},
        ensure_ascii=False,
    ).encode("utf-8")
    req = urllib.request.Request(
        url, data=body, headers={"Content-Type": "application/json; charset=utf-8"}
    )
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"API error {e.code}: {e.read().decode('utf-8', 'replace')[:400]}")
    if not data.startswith(b"RIFF"):
        raise RuntimeError(f"API returned non-WAV data: {data[:80]!r}")
    return data


def read_wav(path):
    with wave.open(str(path), "rb") as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    if sw != 2:
        raise RuntimeError(f"expected 16-bit PCM, got {sw * 8}-bit")
    x = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    return x, sr


def write_wav(path, x, sr):
    y = np.clip(x, -1.0, 1.0)
    pcm = (y * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def trim_silence(x, sr, thresh_db=-38.0, pad=0.025):
    win = max(1, int(sr * 0.01))
    k = np.ones(win) / win
    sm = np.sqrt(np.convolve(x ** 2, k, mode="same")) + 1e-9
    idx = np.where(20 * np.log10(sm) > thresh_db)[0]
    if len(idx) == 0:
        return x
    pad_n = int(sr * pad)
    a = max(0, idx[0] - pad_n)
    b = min(len(x), idx[-1] + pad_n)
    return x[a:b]


def fade_edges(x, sr, ms=8.0):
    n = int(sr * ms / 1000.0)
    if len(x) > 2 * n:
        ramp = np.linspace(0.0, 1.0, n, dtype=np.float32)
        x = x.copy()
        x[:n] *= ramp
        x[-n:] *= ramp[::-1]
    return x


def synthesize(story, out_dir, speed):
    cfg = story["tts"]
    out_dir.mkdir(parents=True, exist_ok=True)
    clips = []
    for i, s in enumerate(story["sentences"], 1):
        raw_path = out_dir / f"raw_{i:02d}.wav"
        trimmed_path = out_dir / f"voice_{i:02d}.wav"
        data = post_speech(cfg["url"], s["text"], cfg.get("voice", "mana"), speed)
        raw_path.write_bytes(data)
        x, sr = read_wav(raw_path)
        x = trim_silence(x, sr)
        peak = float(np.max(np.abs(x))) or 1.0
        x = fade_edges(x * (0.79 / peak), sr)
        write_wav(trimmed_path, x, sr)
        clips.append(
            {"i": i, "id": s["id"], "file": trimmed_path.name, "dur": round(len(x) / sr, 4), "sr": sr}
        )
    return clips


def layout(story, clips):
    t = story["timing"]
    lead, pause, tail = float(t["lead"]), float(t["pause"]), float(t["tail"])
    cur = lead
    rows = []
    for c, s in zip(clips, story["sentences"]):
        start = cur
        end = start + c["dur"]
        rows.append({"i": c["i"], "id": s["id"], "text": s["text"], "file": c["file"], "dur": c["dur"], "start": round(start, 4), "end": round(end, 4)})
        cur = end + pause
    total = cur - pause + tail
    return rows, round(total, 4)


def main():
    args = sys.argv[1:]
    story_path, out_dir = Path(args[0]), Path(args[1])
    story = json.loads(story_path.read_text(encoding="utf-8"))
    fixed_speed = None
    if "--speed" in args:
        fixed_speed = float(args[args.index("--speed") + 1])
    calibrate = "--no-calibrate" not in args
    target = float(story["meta"].get("targetTotal", 60.0))
    lo, hi = story["meta"].get("totalRange", [58.0, 62.0])
    t = story["timing"]
    fixed = float(t["lead"]) + float(t["tail"]) + float(t["pause"]) * (len(story["sentences"]) - 1)

    speed = fixed_speed if fixed_speed is not None else float(story["tts"].get("speed", 1.0))
    min_s, max_s = float(story["tts"].get("minSpeed", 1.0)), float(story["tts"].get("maxSpeed", 1.2))

    clips = synthesize(story, out_dir, speed)
    rows, total = layout(story, clips)

    if fixed_speed is None and calibrate and not (lo <= total <= hi):
        speech = sum(c["dur"] for c in clips)
        need_speech = (target - 0.3) - fixed
        cand = min(max(speed * speech / max(need_speech, 1.0), min_s), max_s)
        best = (abs(total - target), speed, clips, rows, total)
        for _ in range(4):
            cand = round(cand, 3)
            clips2 = synthesize(story, out_dir, cand)
            rows2, total2 = layout(story, clips2)
            if abs(total2 - target) < best[0]:
                best = (abs(total2 - target), cand, clips2, rows2, total2)
            if lo <= total2 <= hi and abs(total2 - target) < 0.8:
                break
            speech2 = sum(c["dur"] for c in clips2)
            cand = cand * speech2 / max((target - 0.2) - fixed, 1.0)
            if cand > max_s or cand < min_s:
                cand = min(max(cand, min_s), max_s)
                clips3 = synthesize(story, out_dir, cand)
                rows3, total3 = layout(story, clips3)
                if abs(total3 - target) < best[0]:
                    best = (abs(total3 - target), cand, clips3, rows3, total3)
                break
        _, speed, clips, rows, total = best

    timing = {
        "speed": speed,
        "lead": float(t["lead"]),
        "pause": float(t["pause"]),
        "tail": float(t["tail"]),
        "total": total,
        "speech": round(sum(c["dur"] for c in clips), 4),
        "sentences": rows,
    }
    Path("build/timing.json").write_text(json.dumps(timing, ensure_ascii=False, indent=1), encoding="utf-8")
    # keep story.json's calibrated speed so previews/renders reproduce it
    if fixed_speed is None and abs(float(story["tts"].get("speed", 1.0)) - speed) > 1e-9:
        story["tts"]["speed"] = speed
        story_path.write_text(json.dumps(story, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"ok": True, "speed": speed, "total": total, "speech": timing["speech"], "clips": [c["dur"] for c in clips]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
