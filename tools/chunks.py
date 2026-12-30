"""Find subtitle chunk boundaries inside each voice clip.

Chunks are laid out by character share, then each boundary snaps to the
nearest quiet gap (pause) in the clip's energy envelope. Writes
build/chunks.json: per sentence, chunk [{text, relStart, relEnd, absStart, absEnd}].
"""
import io
import json
import re
import sys
import wave
from pathlib import Path

import numpy as np

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

story = json.loads(Path("story.json").read_text(encoding="utf-8"))
timing = json.loads(Path("build/timing.json").read_text(encoding="utf-8"))
by_id = {s["id"]: s for s in timing["sentences"]}


def load(i):
    p = f"build/audio/voice_{i:02d}.wav"
    with wave.open(p, "rb") as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768
    return x, sr


def nchars(t):
    return len(re.sub(r"[\s\u200c،؛:!؟.]+", "", t))


out = []
for idx, s in enumerate(story["sentences"], 1):
    x, sr = load(idx)
    hop = int(sr * 0.01)
    n = len(x) // hop
    db = np.array([20 * np.log10(np.sqrt(np.mean(x[k * hop:(k + 1) * hop] ** 2) + 1e-12) + 1e-9) for k in range(n)])
    dur = len(x) / sr
    # speech extent
    loud = np.where(db > -30)[0]
    s0, s1 = loud[0] * 0.01, (loud[-1] + 1) * 0.01
    # quiet runs (>=40 ms)
    quiet = db < -31
    runs = []
    st = None
    for k, v in enumerate(quiet):
        if v and st is None:
            st = k
        if not v and st is not None:
            if (k - st) >= 4:
                runs.append((st * 0.01, k * 0.01))
            st = None
    if st is not None and (n - st) >= 4:
        runs.append((st * 0.01, n * 0.01))
    chunks = s["chunks"]
    total_chars = sum(nchars(c) for c in chunks)
    bounds = [0.0]
    acc = 0
    for c in chunks[:-1]:
        acc += nchars(c)
        # proportional position inside the speech extent, with a small bonus for punctuation pauses
        prop = s0 + (s1 - s0) * acc / total_chars
        cands = [(abs((a + b) / 2 - prop), (a + b) / 2) for a, b in runs if s0 + 0.05 < (a + b) / 2 < s1 - 0.05]
        if cands:
            cands.sort()
            best = cands[0]
            if best[0] < 0.55:
                prop = best[1]
        bounds.append(round(prop, 3))
    bounds.append(round(s1 + 0.03, 3))
    abs0 = by_id[s["id"]]["start"]
    rows = []
    for k, c in enumerate(chunks):
        a, b = bounds[k], bounds[k + 1]
        rows.append({"text": c, "relStart": a, "relEnd": b, "absStart": round(abs0 + a, 3), "absEnd": round(abs0 + b, 3)})
    out.append({"i": idx, "id": s["id"], "dur": round(dur, 3), "extent": [round(s0, 2), round(s1, 2)], "chunks": rows})
    print(f"#{idx:02d} dur={dur:.2f} extent=[{s0:.2f},{s1:.2f}] :: " + " | ".join(f"{r['text']} [{r['relStart']:.2f}-{r['relEnd']:.2f}]" for r in rows))

Path("build/chunks.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
