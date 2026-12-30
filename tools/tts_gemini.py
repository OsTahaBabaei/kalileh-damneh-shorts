"""Gemini TTS narrator builder (story-voice skill: model gemini-3.8-flash-tts, voice Kore).

Reads the sentences from story.json, synthesizes each one separately with the
skill's script (C:/Users/HP-TaHa/.claude/skills/story-voice/scripts/tts_story.py),
trimming edge silence and levelling each clip. The API key is read from the
Windows user environment variable GEMINI_API_KEY (never printed, never stored).

Usage: python -I tts_gemini.py <story.json> <out_dir> [--only 1,3] [--model M]
"""
import importlib.util
import json
import os
import sys
import time
import wave
from pathlib import Path

import numpy as np

SKILL_SCRIPT = r"C:\Users\HP-TaHa\.claude\skills\story-voice\scripts\tts_story.py"
STYLE = "calm, warm female storyteller with a gentle mysterious tone"
VOICE = "Kore"
MODEL = "gemini-3.8-flash-tts"


def load_key():
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if key and key != "PASTE_KEY":
        return key
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as k:
            val, _ = winreg.QueryValueEx(k, "GEMINI_API_KEY")
        return str(val).strip()
    except Exception:
        return ""


def load_skill():
    spec = importlib.util.spec_from_file_location("tts_story_skill", SKILL_SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def read_wav_any(path):
    """Returns (float mono, sr). Handles 8/16/24/32-bit PCM and float WAV."""
    with wave.open(str(path), "rb") as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    if sw == 2:
        x = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    elif sw == 1:
        x = (np.frombuffer(raw, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    elif sw == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        v = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16))
        x = v.astype(np.float32) / 8388608.0
    elif sw == 4:
        x = np.frombuffer(raw, dtype="<i4").astype(np.float32) / 2147483648.0
    else:
        raise RuntimeError(f"unsupported sample width {sw}")
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    return x, sr


def write_wav(path, x, sr):
    pcm = (np.clip(x, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def trim_silence(x, sr, thresh_db=-40.0, pad=0.03):
    win = max(1, int(sr * 0.01))
    k = np.ones(win) / win
    sm = np.sqrt(np.convolve(x ** 2, k, mode="same")) + 1e-9
    idx = np.where(20 * np.log10(sm) > thresh_db)[0]
    if len(idx) == 0:
        return x
    pad_n = int(sr * pad)
    return x[max(0, idx[0] - pad_n):min(len(x), idx[-1] + pad_n)]


def fade_edges(x, sr, ms=8.0):
    n = int(sr * ms / 1000.0)
    if len(x) > 2 * n:
        ramp = np.linspace(0.0, 1.0, n, dtype=np.float32)
        x = x.copy()
        x[:n] *= ramp
        x[-n:] *= ramp[::-1]
    return x


def synth_with_retry(skill, text, style, model, key, tries=6):
    last = None
    for k in range(tries):
        try:
            return skill.synthesize(text, VOICE, style, model, key)
        except RuntimeError as e:
            msg = str(e)
            last = e
            if ("503" in msg or "429" in msg or "500" in msg or "overloaded" in msg.lower()) and k < tries - 1:
                time.sleep(2.5 * (k + 1) + 1.5 * (k % 2))
                continue
            raise
    raise last


def main():
    args = sys.argv[1:]
    story_path, out_dir = Path(args[0]), Path(args[1])
    style = args[args.index("--style") + 1] if "--style" in args else STYLE
    only = None
    if "--only" in args:
        only = {int(v) for v in args[args.index("--only") + 1].split(",")}
    model = args[args.index("--model") + 1] if "--model" in args else MODEL
    story = json.loads(story_path.read_text(encoding="utf-8"))
    out_dir.mkdir(parents=True, exist_ok=True)
    key = load_key()
    if not key or key == "PASTE_KEY":
        print(json.dumps({"ok": False, "error": "GEMINI_API_KEY missing or still the placeholder"}))
        sys.exit(2)
    os.environ["GEMINI_API_KEY"] = key
    skill = load_skill()

    clips = []
    for i, s in enumerate(story["sentences"], 1):
        raw_path = out_dir / f"raw_{i:02d}.wav"
        clean_path = out_dir / f"voice_{i:02d}.wav"
        if only is not None and i not in only:
            continue
        if not raw_path.exists() or "--force" in args:
            resp = synth_with_retry(skill, s["text"], style, model, key)
            audio = skill.extract_audio(resp)
            raw_path.write_bytes(audio)
        x, sr = read_wav_any(raw_path)
        x = trim_silence(x, sr)
        peak = float(np.max(np.abs(x))) or 1.0
        x = fade_edges(x * (0.79 / peak), sr)
        write_wav(clean_path, x, sr)
        clips.append({"i": i, "id": s["id"], "file": clean_path.name, "raw_sr": sr, "dur": round(len(x) / sr, 4)})
    print(json.dumps({"ok": True, "voice": VOICE, "model": model, "clips": clips}, ensure_ascii=False))


if __name__ == "__main__":
    main()
