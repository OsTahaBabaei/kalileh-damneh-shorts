"""Gemini TTS narrator builder via gemini-2.5-flash-preview-tts (voice Kore), generateContent API.

Reads the sentences from story.json, synthesizes each one separately, trims edge
silence and levels each clip (peak 0.79) -> build/gemini25/voice_XX.wav (24 kHz mono 16-bit).
The key is read from the Windows user env var GEMINI_API_KEY and never printed or stored.

Usage: python -I tts_gemini25.py <story.json> <out_dir> [--only 1,3] [--force] [--pace 6.5]
"""
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import wave
from pathlib import Path

import numpy as np

MODEL = "gemini-2.5-flash-preview-tts"
VOICE = "Kore"
SR = 24000


def load_key():
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if key and key != "PASTE_KEY":
        return key
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as k:
            return str(winreg.QueryValueEx(k, "GEMINI_API_KEY")[0]).strip()
    except Exception:
        return ""


def synth(text, key):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
    body = {
        "contents": [{"role": "user", "parts": [{"text": text}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": VOICE}}},
        },
    }
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers={"x-goog-api-key": key, "Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"API error {e.code}: {e.read().decode('utf-8', 'replace')[:400]}") from e
    except Exception as e:
        raise RuntimeError(f"NET error: {type(e).__name__}: {e}") from e


def extract_pcm(resp):
    for cand in resp.get("candidates") or []:
        for part in (cand.get("content") or {}).get("parts") or []:
            idata = part.get("inlineData") or part.get("inline_data")
            if idata and idata.get("data"):
                raw = base64.b64decode(idata["data"])
                return np.frombuffer(raw[: len(raw) // 2 * 2], dtype="<i2").astype(np.float32) / 32768.0
    raise RuntimeError("no audio inlineData in response: " + ", ".join(resp.keys()))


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


def write_wav(path, x, sr):
    pcm = (np.clip(x, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def main():
    args = sys.argv[1:]
    story = json.loads(Path(args[0]).read_text(encoding="utf-8"))
    out_dir = Path(args[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    only = {int(v) for v in args[args.index("--only") + 1].split(",")} if "--only" in args else None
    pace = float(args[args.index("--pace") + 1]) if "--pace" in args else 6.5
    force = "--force" in args
    key = load_key()
    if not key or key == "PASTE_KEY":
        print(json.dumps({"ok": False, "error": "GEMINI_API_KEY missing or placeholder"}))
        sys.exit(2)

    clips = []
    last_call = 0.0
    for i, s in enumerate(story["sentences"], 1):
        raw_path = out_dir / f"raw_{i:02d}.pcm"
        clean_path = out_dir / f"voice_{i:02d}.wav"
        if only is not None and i not in only:
            continue
        if not raw_path.exists() or force:
            tries = 0
            while True:
                wait = pace - (time.time() - last_call)
                if wait > 0:
                    time.sleep(wait)
                try:
                    resp = synth(s["text"], key)
                    last_call = time.time()
                    x = extract_pcm(resp)
                    raw_path.write_bytes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
                    break
                except RuntimeError as e:
                    last_call = time.time()
                    msg = str(e)
                    tries += 1
                    if tries > 6:
                        raise
                    m = re.search(r"retry in ([\d.]+)s", msg)
                    time.sleep(min(90.0, float(m.group(1)) + 1.5) if m else 20.0 * tries)
        else:
            x = np.frombuffer(raw_path.read_bytes(), dtype="<i2").astype(np.float32) / 32768.0
        x = trim_silence(x, SR)
        peak = float(np.max(np.abs(x))) or 1.0
        x = fade_edges(x * (0.79 / peak), SR)
        write_wav(clean_path, x, SR)
        clips.append({"i": i, "id": s["id"], "file": clean_path.name, "dur": round(len(x) / SR, 4)})
        print(f"s{i:02d}: {len(x)/SR:.2f}s", flush=True)
    print(json.dumps({"ok": True, "model": MODEL, "voice": VOICE, "clips": clips}, ensure_ascii=False))


if __name__ == "__main__":
    main()
