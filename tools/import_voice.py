"""Import a continuous Gemini narration WAV and cut it into per-sentence clips
aligned to the existing sentence windows (build/timing.json).

- the uploaded file is one continuous read of the 15 sentences with natural pauses;
  BOUNDS are placed in the quiet gaps between sentences (verified from the envelope)
- each clip is trimmed to its real speech edges (10 ms RMS > -40 dB, 25 ms pad,
  8 ms fades), so no neighbour speech or long silence is carried over
- if a clip is longer than the slot (next sentence start - this start - guard), it
  is sped up slightly with ffmpeg atempo (pitch preserved); the text is untouched
- writes build/audio/voice_XX.wav (24 kHz mono, peak 0.79) and build/import-report.json
"""
import json
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

SRC = "build/upload/uploaded_raw.wav"
OUT = Path("build/audio")
SR = 24000
GUARD = 0.05

# quiet gap boundaries in the uploaded file (seconds) -> 15 sentence spans
BOUNDS = [0.00, 3.90, 5.90, 9.80, 14.30, 18.40, 21.60, 25.60, 29.80, 33.50, 40.60, 44.85, 50.10, 53.56, 58.20, 61.90]


def rd(p):
    with wave.open(str(p), "rb") as w:
        sr, ch = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    return x, sr


def wr(p, x, sr):
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())


def trim(x, sr, thr=-40.0, pad=0.025):
    win = int(sr * 0.01); k = np.ones(win) / win
    sm = np.sqrt(np.convolve(x ** 2, k, mode="same")) + 1e-9
    idx = np.where(20 * np.log10(sm) > thr)[0]
    if len(idx) == 0:
        return x
    p = int(sr * pad)
    return x[max(0, idx[0] - p):min(len(x), idx[-1] + p)]


def fade(x, sr, ms=8.0):
    n = int(sr * ms / 1000.0)
    if len(x) > 2 * n:
        r = np.linspace(0, 1, n, dtype=np.float32); x = x.copy()
        x[:n] *= r; x[-n:] *= r[::-1]
    return x


def atempo(x, sr, factor):
    with tempfile.TemporaryDirectory() as td:
        a = Path(td) / "a.wav"; b = Path(td) / "b.wav"
        wr(a, x, sr)
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(a), "-filter:a", f"atempo={factor:.4f}", "-ar", str(sr), "-ac", "1", "-c:a", "pcm_s16le", str(b)], check=True)
        y, _ = rd(b)
    return y


def main():
    x, sr = rd(SRC)
    assert sr == SR
    st = json.loads(Path("build/timing.json").read_text(encoding="utf-8"))
    starts = [s["start"] for s in st["sentences"]]
    total = st["total"]
    report = []
    spans = [(BOUNDS[i], BOUNDS[i + 1]) for i in range(len(BOUNDS) - 1)]
    assert len(spans) == len(starts)
    for i, (a, b) in enumerate(spans, 1):
        seg = x[int(a * sr):int(b * sr)]
        seg = fade(trim(seg, sr), sr)
        win_end = starts[i] if i < len(starts) else total
        slot = win_end - starts[i - 1] - GUARD
        factor = 1.0
        dur = len(seg) / sr
        if dur > slot:
            factor = round(dur / slot + 0.004, 4)
            seg = fade(trim(atempo(seg, sr, factor), sr), sr)
            while len(seg) / sr > slot and factor < 1.2:
                factor = round(factor + 0.004, 4)
                seg = fade(trim(atempo(seg, sr, factor), sr), sr)
        peak = float(np.max(np.abs(seg))) or 1.0
        seg = seg * (0.79 / peak)
        wr(OUT / f"voice_{i:02d}.wav", seg, sr)
        new_dur = len(seg) / sr
        report.append({"i": i, "span": [a, b], "dur": round(new_dur, 3), "slot": round(slot, 3), "start": starts[i - 1], "end": round(starts[i - 1] + new_dur, 3), "next": round(win_end, 3), "tempo": factor})
        print(f"s{i:02d}: {new_dur:5.2f}s  slot {slot:5.2f}s  at {starts[i-1]:6.2f}->{starts[i-1]+new_dur:6.2f} (next {win_end:6.2f})  atempo {factor}")
    Path("build/import-report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
