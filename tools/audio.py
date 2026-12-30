"""Builds build/audio/voice.wav, music.wav and sfx.wav from story.json + build/timing.json.

- voice.wav : the per-sentence ManaTTS clips laid on one timeline (48 kHz)
- music.wav : gentle Persian-flavoured bed (Dastgah-e Shur-like scale), harp-like plucks,
              soft drone and a sparse ney-ish lead; changes mood per scene
- sfx.wav   : generated effects (wind, flaps, splash, ripple, pop, zip, whoosh, sparkle,
              laugh, shout, whistle, thud) placed at the times written in story.json

All three are exactly total-length, 48 kHz, stereo, 16-bit; peaks kept <= -1 dBFS.
Usage: python -I audio.py
"""
import json
import math
import re
import wave
from pathlib import Path

import numpy as np

SR = 48000
rng = np.random.default_rng(20261229)


def db(x):
    return 10 ** (x / 20.0)


# ------------------------------------------------------------------ helpers
def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12.0)


def env_adsr(n, a, d, s, r):
    e = np.ones(n, dtype=np.float32)
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na, nd, nr = min(na, n), min(nd, max(0, n - na)), min(nr, n)
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nd:
        e[na:na + nd] = np.linspace(1, s, nd)
    e[na + nd:n - nr if nr else n] = s
    if nr:
        e[n - nr:] *= np.linspace(1, 0, nr)
    return e


def smooth(x, ms=8.0):
    n = max(1, int(SR * ms / 1000.0))
    k = np.hanning(2 * n + 1)
    k /= k.sum()
    return np.convolve(x, k, mode="same").astype(np.float32)


def lowpass(x, cutoff):
    # simple one-pole lowpass
    a = math.exp(-2 * math.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def lowpass_fft(x, cutoff, order=2.0):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    H = 1.0 / (1.0 + (f / max(cutoff, 1.0)) ** order)
    return np.fft.irfft(X * H, n=len(x)).astype(np.float32)


def highpass_fft(x, cutoff, order=2.0):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    H = 1.0 - 1.0 / (1.0 + (f / max(cutoff, 1.0)) ** order)
    return np.fft.irfft(X * H, n=len(x)).astype(np.float32)


def bandpass_fft(x, lo, hi, order=2.0):
    return highpass_fft(lowpass_fft(x, hi, order), lo, order)


def place(buf, x, t, gain=1.0, pan=0.0):
    """mix mono x into stereo buf (2,N) at time t with equal-power pan (-1..1)"""
    i = int(round(t * SR))
    if i >= buf.shape[1]:
        return
    n = min(len(x), buf.shape[1] - i)
    l = math.cos((pan + 1) * math.pi / 4) * gain
    r = math.sin((pan + 1) * math.pi / 4) * gain
    buf[0, i:i + n] += x[:n] * l
    buf[1, i:i + n] += x[:n] * r


def place_stereo(buf, xs, t, gain=1.0):
    i = int(round(t * SR))
    if i >= buf.shape[1]:
        return
    n = min(xs.shape[1], buf.shape[1] - i)
    buf[:, i:i + n] += xs[:, :n] * gain


def fade_io(x, ms_in=4.0, ms_out=12.0):
    x = x.copy()
    ni, no = min(len(x) // 2, int(SR * ms_in / 1000)), min(len(x) // 2, int(SR * ms_out / 1000))
    if ni > 0:
        x[:ni] *= np.linspace(0, 1, ni) ** 1.5
    if no > 0:
        x[-no:] *= np.linspace(1, 0, no) ** 1.5
    return x


def write_wav(path, buf):
    """buf: (2, N) float in -1..1"""
    y = np.clip(buf.T, -1, 1)
    pcm = (y * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def read_mono(path):
    with wave.open(str(path), "rb") as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    x = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    return x, sr


def resample(x, sr_from, sr_to):
    if sr_from == sr_to:
        return x
    n_out = int(round(len(x) * sr_to / sr_from))
    xi = np.interp(np.linspace(0, len(x) - 1, n_out), np.arange(len(x)), x)
    return xi.astype(np.float32)


def peak_norm(x, peak_db=-1.0):
    p = np.max(np.abs(x)) or 1.0
    return x * (db(peak_db) / p)


# ------------------------------------------------------------------ instruments
def harp(freq, dur=2.4, bright=1.0, seed=None):
    """plucked harp / santur-like tone: decaying harmonics, soft attack"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed if seed is not None else int(freq * 13))
    y = np.zeros(n, dtype=np.float64)
    # inharmonic-ish partials
    for k in range(1, 8):
        fk = freq * k * (1 + 0.00035 * k * k)
        if fk > SR * 0.45:
            break
        amp = (1.0 / (k ** (1.55 - 0.3 * bright))) * (0.85 + 0.3 * r.random())
        dec = 1.6 + 0.9 * k / bright
        ph = r.random() * 0.6
        y += amp * np.exp(-t * dec) * np.sin(2 * np.pi * fk * t + ph)
    # pick noise transient
    pick = r.standard_normal(int(0.012 * SR)).astype(np.float64) * np.exp(-np.linspace(0, 6, int(0.012 * SR)))
    y[:len(pick)] += pick * 0.18
    y *= 1 - np.exp(-t / 0.004)  # 4 ms attack
    y[-int(0.05 * SR):] *= np.linspace(1, 0, int(0.05 * SR))
    return (y / (np.max(np.abs(y)) + 1e-9)).astype(np.float32)


def drone(freq, dur, lfo_hz=0.12, seed=1):
    """soft sustained pad: detuned sines + slow breathing"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    y = np.zeros(n, dtype=np.float64)
    for det in (-0.004, 0.0, 0.005):
        f = freq * (1 + det)
        y += np.sin(2 * np.pi * f * t + r.random() * 6.28)
        y += 0.35 * np.sin(2 * np.pi * 2 * f * t + r.random() * 6.28)
        y += 0.12 * np.sin(2 * np.pi * 3 * f * t + r.random() * 6.28)
    breath = 0.75 + 0.25 * np.sin(2 * np.pi * lfo_hz * t + r.random() * 6.28)
    return (y / 3.2 * breath).astype(np.float32)


def ney(freq, dur, vib=5.2, vib_depth=0.006, breath=0.12, seed=3):
    """soft flute-like lead with breath noise and vibrato"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    vibr = 1 + vib_depth * np.sin(2 * np.pi * vib * t) * np.clip(t / 0.25, 0, 1)
    phase = 2 * np.pi * np.cumsum(freq * vibr) / SR
    y = np.sin(phase) + 0.28 * np.sin(2 * phase) + 0.08 * np.sin(3 * phase)
    noise = r.standard_normal(n).astype(np.float32)
    noise = bandpass_fft(noise, freq * 0.9, freq * 3.2, 1.5)
    env = env_adsr(n, 0.09, 0.14, 0.82, min(0.35, dur * 0.35))
    y = (y * 0.9 + noise * breath * 3.0) * env
    return (y / (np.max(np.abs(y)) + 1e-9)).astype(np.float32)


def noise_burst(dur, lo, hi, seed=1):
    n = int(dur * SR)
    r = np.random.default_rng(seed)
    x = r.standard_normal(n).astype(np.float32)
    return bandpass_fft(x, lo, hi, 1.6)


# ------------------------------------------------------------------ SFX
def sfx_wind(dur, seed=1, strength=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    base = r.standard_normal(n).astype(np.float32)
    low = lowpass_fft(base, 520, 1.5)
    mid = bandpass_fft(r.standard_normal(n).astype(np.float32), 400, 1400, 1.5)
    gust = 0.55 + 0.45 * np.sin(2 * np.pi * (0.33 + 0.1 * r.random()) * t + r.random() * 6.28) * np.sin(2 * np.pi * 0.11 * t + 1)
    y = (low * 1.0 + mid * 0.45 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.4 * t + 2))) * gust * strength
    env = env_adsr(n, min(0.5, dur * 0.3), 0.2, 0.85, min(0.6, dur * 0.35))
    return fade_io(np.tanh(y * 1.6).astype(np.float32) * env)


def sfx_flaps(dur, hz=3.2, seed=2):
    n = int(dur * SR)
    y = np.zeros(n, dtype=np.float32)
    r = np.random.default_rng(seed)
    k = 0
    while True:
        t0 = k / hz + 0.02 * r.random()
        if t0 > dur - 0.12:
            break
        m = int(0.11 * SR)
        t = np.arange(m) / SR
        nz = bandpass_fft(r.standard_normal(m).astype(np.float32), 180, 900, 1.4)
        e = np.exp(-t * 34) * (1 - np.exp(-t * 500))
        whoosh = 0.6 + 0.4 * np.sin(2 * np.pi * 26 * t + r.random() * 3)
        b = int(t0 * SR)
        y[b:b + m] += (nz * e * whoosh * (0.8 + 0.4 * r.random()))[:m]
        k += 1
    return fade_io(y * 0.9, 5, 20)


def sfx_splash(dur=0.7, seed=3):
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    nz = bandpass_fft(r.standard_normal(n).astype(np.float32), 700, 5200, 1.3)
    e = (1 - np.exp(-t * 90)) * np.exp(-t * 7.5)
    y = nz * e * 0.8
    for i, (f0, f1, d0) in enumerate([(420, 1100, 0.05), (600, 1500, 0.11), (500, 900, 0.17)]):
        m = int(0.09 * SR)
        tt = np.arange(m) / SR
        ff = f0 + (f1 - f0) * (tt / 0.09)
        blip = np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-tt * 42) * 0.5
        b = int(d0 * SR)
        y[b:b + m] += blip[:m]
    return fade_io(y.astype(np.float32) * 0.8, 3, 60)


def sfx_ripple(dur=1.4, seed=4):
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros(n, dtype=np.float32)
    r = np.random.default_rng(seed)
    for i in range(5):
        t0 = 0.08 + i * 0.22 + 0.03 * r.random()
        m = int(0.16 * SR)
        tt = np.arange(m) / SR
        f0 = 520 + 190 * r.random()
        ff = f0 * (1 + 0.55 * np.exp(-tt * 28))
        blip = np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-tt * 26) * (0.9 - i * 0.13)
        b = int(t0 * SR)
        if b + m < n:
            y[b:b + m] += blip.astype(np.float32)
    return fade_io(y * 0.55, 4, 40)


def sfx_pop(seed=5):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    f = 300 * np.exp(t / 0.16 * np.log(1500 / 300))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30) * (1 - np.exp(-t * 900))
    return fade_io(y.astype(np.float32), 1, 20)


def sfx_sparkle(dur=1.1, seed=6):
    n = int(dur * SR)
    y = np.zeros(n, dtype=np.float32)
    r = np.random.default_rng(seed)
    scale = [0, 2, 4, 7, 9, 12, 14, 16]
    for i in range(9):
        t0 = i * 0.06 + 0.02 * r.random()
        f = midi(84 + scale[int(r.integers(0, len(scale)))])
        m = int(0.5 * SR)
        tt = np.arange(m) / SR
        s = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 9) * (1 - np.exp(-tt * 800)) * (0.7 + 0.3 * r.random())
        b = int(t0 * SR)
        if b + m > n:
            m = n - b
            s = s[:m]
        if m > 0:
            y[b:b + m] += s[:m].astype(np.float32)
    return fade_io(y * 0.45, 1, 60)


def sfx_zip(seed=7):
    n = int(0.32 * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    nz = bandpass_fft(r.standard_normal(n).astype(np.float32), 1800, 6500, 1.2)
    teeth = (np.sin(2 * np.pi * (95 + 40 * t) * t) > 0.3).astype(np.float32)
    click = r.standard_normal(n).astype(np.float32) * teeth * 0.6
    env = np.sin(np.pi * np.clip(t / 0.3, 0, 1)) ** 0.7
    y = (nz * 0.5 + highpass_fft(click, 2500, 1.5) * 0.5) * env
    # final snap
    m = int(0.03 * SR)
    snap = r.standard_normal(m).astype(np.float32) * np.exp(-np.arange(m) / SR * 160)
    y[-m:] += snap * 0.9
    return fade_io(y.astype(np.float32), 4, 8)


def sfx_whoosh(dur=0.42, seed=8):
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    nz = r.standard_normal(n).astype(np.float32)
    lo = lowpass_fft(nz, 900, 1.2)
    hi = bandpass_fft(nz, 1500, 5000, 1.2)
    k = np.clip(t / dur, 0, 1)
    y = lo * (1 - k) + hi * k * 0.8
    env = np.sin(np.pi * k) ** 1.6
    return fade_io((y * env).astype(np.float32), 4, 30)


def sfx_whistle(dur, seed=9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    k = t / dur
    f = 1900 * (0.35 + 0.65 * (1 - k) ** 1.7) + 300 * np.exp(-k * 3)
    vib = 1 + 0.012 * np.sin(2 * np.pi * 11 * t)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    y = np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)
    nz = bandpass_fft(np.random.default_rng(seed).standard_normal(n).astype(np.float32), 1500, 5000, 1.4)
    env = np.clip(k / 0.08, 0, 1) * np.clip((1 - k) / 0.06, 0, 1) * (0.75 + 0.25 * k)
    y = (y * 0.8 + nz * 0.35) * env
    return fade_io(y.astype(np.float32), 6, 20)


def sfx_thud(seed=10):
    n = int(0.55 * SR)
    t = np.arange(n) / SR
    r = np.random.default_rng(seed)
    f = 38 + 95 * np.exp(-t * 26)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8.5)
    nz = lowpass_fft(r.standard_normal(n).astype(np.float32), 420, 1.6) * np.exp(-t * 24) * 0.9
    y = np.tanh((body * 1.3 + nz) * 1.4)
    return fade_io(y.astype(np.float32), 1, 40)


def sfx_laugh(dur, base_hz=285, seed=11, people=1, energy=1.0):
    """laughing crowd: several 'ha-ha-ha' voices with falling pitch, band-shaped noise + formant sines"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros(n, dtype=np.float32)
    r = np.random.default_rng(seed)
    for p in range(people):
        f0 = base_hz * (0.75 + 0.55 * r.random())
        hz = 4.3 + 1.1 * r.random()
        phase = r.random() * 6.28
        jitter = 1 + 0.03 * np.sin(2 * np.pi * (0.7 + r.random()) * t + r.random() * 6)
        # pitch falls during a laugh
        pitch = f0 * (1.0 - 0.22 * (t / dur)) * jitter
        # amplitude gate: "ha" syllables
        ha = np.clip(np.sin(2 * np.pi * hz * t + phase), 0, 1) ** 1.6
        # vowel-ish formants on that pitch (two resonances)
        ph = 2 * np.pi * np.cumsum(pitch) / SR
        v = np.zeros(n, dtype=np.float32)
        for fm, bw, amp in [(1 * 650, 130, 1.0), (1.0, 130, 0.0)]:
            pass
        # glottal pulse train (sawtooth-ish)
        saw = 2 * ((ph / (2 * np.pi)) % 1.0) - 1.0
        saw = saw - 0.4 * np.roll(saw, 1)
        v1 = bandpass_fft(saw.astype(np.float32), 520, 900, 1.6) * 1.0
        v2 = bandpass_fft(saw.astype(np.float32), 1000, 1500, 1.6) * 0.75
        v3 = bandpass_fft(saw.astype(np.float32), 2300, 3100, 1.6) * 0.35
        nz = bandpass_fft(r.standard_normal(n).astype(np.float32), 900, 3200, 1.3) * 0.55
        v = (v1 + v2 + v3 + nz * (0.35 + 0.3 * ha)) * ha * (0.8 + 0.2 * r.random())
        # each person enters a bit late, and envelope over the whole laugh
        delay = int((p * 0.07 + 0.03 * r.random()) * SR)
        k = np.clip((t - delay / SR) / max(dur - 0.15, 0.1), 0, 1)
        e = np.sin(np.pi * np.clip(k, 0, 1)) ** 0.5
        v = np.roll(v, delay) * e * energy
        v[:delay] = 0
        y += v
    y = y / max(1, people * 0.55)
    return fade_io(np.tanh(y * 1.3).astype(np.float32), 20, 90)


def sfx_shout(seed=12):
    """a couple of excited 'hey!' calls: rising-falling tone with vowel formants + noise"""
    dur = 0.55
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros(n, dtype=np.float32)
    r = np.random.default_rng(seed)
    for i, (f0, t0) in enumerate([(330, 0.0), (420, 0.16), (300, 0.30)]):
        m = int(0.26 * SR)
        tt = np.arange(m) / SR
        k = tt / 0.26
        f = f0 * (1.0 + 0.28 * np.sin(np.pi * np.clip(k * 1.3, 0, 1)) - 0.12 * k)
        ph = 2 * np.pi * np.cumsum(f) / SR
        saw = 2 * ((ph / (2 * np.pi)) % 1.0) - 1.0
        v = bandpass_fft(saw.astype(np.float32), 550, 1000, 1.6) + 0.8 * bandpass_fft(saw.astype(np.float32), 1000, 1600, 1.6) + 0.3 * bandpass_fft(saw.astype(np.float32), 2400, 3200, 1.6)
        v += bandpass_fft(r.standard_normal(m).astype(np.float32), 800, 3000, 1.3) * 0.4
        e = np.sin(np.pi * k) ** 0.8 * (1 - np.exp(-tt * 60))
        b = int(t0 * SR)
        y[b:b + m] += (v * e).astype(np.float32)[:min(m, n - b)] * (0.9 - i * 0.15)
    return fade_io(y, 10, 40)


# ------------------------------------------------------------------ music
def compose_music(story, timing):
    total = timing["total"]
    N = int(round(total * SR))
    buf = np.zeros((2, N), dtype=np.float32)
    bpm = float(story["music"]["tempo"])
    beat = 60.0 / bpm
    root = int(story["music"]["rootMidi"])
    # Dastgah-e Shur on D (root=62 -> D4): D Eb(quarter-tone-ish) F G A Bb C D
    scale = [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 17, 19]  # Shur-ish
    # chords (arpeggio note sets by scale degree) – gentle, open
    chords = [
        [0, 7, 12, 15, 19],     # D A D F A (Shur tonic)
        [5, 12, 17, 20, 24],    # G D A C D
        [3, 10, 15, 19, 22],    # F C F A C
        [8, 15, 20, 24, 27],    # Bb F A D F
    ]
    def note(semi):
        return midi(root + semi)
    # build sections from sentence moods: every sentence = 2 bars (or 1 bar for very short)
    sections = []
    for s in timing["sentences"]:
        bars = max(1, int(round((s["dur"] + timing["pause"]) / (4 * beat))))
        sections.append({"id": s["id"], "start": s["start"], "end": s["end"], "bars": bars})
    t = 0.25
    sec_i = 0
    bar_i = 0
    trans_times = [0.0]
    harp_buf = np.zeros((2, N), dtype=np.float32)
    # main pattern: 8th-note arpeggio with breathing; density follows mood
    mood_by_bar = []
    for s in story["sentences"]:
        sec = next(x for x in sections if x["id"] == s["id"])
        for b in range(sec["bars"]):
            mood_by_bar.append((s["mood"], bar_i)); bar_i += 1
    n_bars = sum(x["bars"] for x in sections)
    for b in range(n_bars):
        mood = mood_by_bar[b][0]
        if b >= n_bars:
            break
        t_bar = 0.25 + b * 4 * beat
        if t_bar > total - 0.45:
            break
        # chord choice: slow cycle, tonic in calm/sad, lifted in hope, tense uses 3rd/4th
        if mood in ("calm",):
            ch = chords[[0, 1, 0, 2][b % 4]]
            dens = 8
        elif mood == "sad":
            ch = chords[[0, 2, 0, 1][b % 4]]
            dens = 4
        elif mood == "hope":
            ch = chords[[0, 1, 3, 2][b % 4]]
            dens = 8
        elif mood == "lively":
            ch = chords[[1, 3, 1, 2][b % 4]]
            dens = 8
        elif mood == "tense":
            ch = chords[[2, 3, 2, 0][b % 4]]
            dens = 8
        else:  # final
            ch = chords[[0, 0, 1, 0][b % 4]]
            dens = 6
        # accent chord change: add a low root note at bar start
        if b == 0 or mood_by_bar[b - 1][0] != mood:
            trans_times.append(t_bar)
        # low bass drone note each bar (soft)
        bass = harp(note(ch[0] - 12), dur=min(4 * beat * 1.6, total - t_bar + 0.5), bright=0.55, seed=100 + b)
        place(harp_buf, bass, t_bar, gain=0.55, pan=0.0)
        # arpeggio pattern
        if dens == 8:
            seq = [ch[0], ch[1], ch[2], ch[3], ch[2], ch[1], ch[3], ch[4]]
        else:
            seq = [ch[0], None, ch[1], None, ch[2], None, ch[1], None]
        for k, semi in enumerate(seq[:dens]):
            if semi is None:
                continue
            tk = t_bar + k * beat / 2
            if tk > total - 0.6:
                continue
            if mood == "sad" and k not in (0, 4):
                continue
            if mood == "tense" and k % 2 == 1 and (k // 2) % 2 == 1:
                continue
            vel = (0.62 if k == 0 else 0.46 if k % 2 == 0 else 0.36) * (1.0 if mood != "calm" else 0.85)
            br = 1.0 + (0.25 if mood in ("lively", "hope") else 0.0)
            h = harp(note(semi), dur=max(1.6, beat * 3.2), bright=br, seed=b * 17 + k)
            pan = 0.35 * math.sin((b * 8 + k) * 0.9)
            place(harp_buf, h, tk, gain=vel, pan=pan)
        # a soft high "zir" echo on bar 2 beats for lively/hope
        if mood in ("hope", "lively") and (b % 2 == 1):
            place(harp_buf, harp(note(ch[4] + 12), dur=1.6, bright=1.3, seed=b * 5), t_bar + 2.5 * beat, gain=0.3, pan=-0.3)
    # gentle ney-ish phrases: short motifs at the start of each sentence
    lead = np.zeros((2, N), dtype=np.float32)
    motifs = {
        "calm": [(0, 1.5), (2, 0.75), (3, 0.75), (2, 1.5)],
        "sad": [(4, 1.0), (3, 1.0), (2, 1.5), (0, 1.5)],
        "hope": [(0, 0.75), (2, 0.75), (4, 0.75), (5, 1.5), (4, 0.75)],
        "lively": [(5, 0.5), (7, 0.5), (5, 0.5), (4, 0.5), (2, 0.5), (4, 1.0)],
        "tense": [(7, 0.5), (8, 0.5), (7, 0.5), (5, 0.5), (4, 0.5), (3, 0.5), (2, 1.0)],
        "final": [(0, 1.5), (2, 1.0), (0, 2.0)],
    }
    for i, s in enumerate(timing["sentences"]):
        mood = story["sentences"][i]["mood"]
        motif = motifs.get(mood, motifs["calm"])
        tk = s["start"] + 0.15
        for j, (semi, beats) in enumerate(motif):
            d = beats * beat * 0.92
            if tk + d > s["end"] + 0.4 or tk > total - 1.0:
                break
            # keep lead quiet; only on some sentences to avoid clutter
            if i % 2 == 1 and mood not in ("final", "tense"):
                tk += d * 0.55
                continue
            f = note(semi + 12)
            n = ney(f, d, vib=5.0 + 0.4 * j, vib_depth=0.006, breath=0.1, seed=300 + i * 10 + j)
            place(lead, n, tk, gain=0.34, pan=0.15 * math.sin(j))
            tk += d * 0.55 + 0.38
    # continuous soft drone pad following sections (lapis night calm), crossfaded
    pad = np.zeros((2, N), dtype=np.float32)
    for i, s in enumerate(timing["sentences"]):
        mood = story["sentences"][i]["mood"]
        semi = {"calm": 0, "sad": -5, "hope": 0, "lively": 5, "tense": 3, "final": 0}[mood]
        d = (s["end"] - s["start"]) + timing["pause"] + 0.3
        if i == len(timing["sentences"]) - 1:
            d = total - s["start"]
        p = drone(note(semi - 12), d, lfo_hz=0.13, seed=50 + i)
        n = min(len(p), N - int(s["start"] * SR))
        gi = 0.20 if mood in ("calm", "sad", "final") else 0.16
        if n > 0:
            pad[0, int(s["start"] * SR):int(s["start"] * SR) + n] += p[:n] * gi
            pad[1, int(s["start"] * SR):int(s["start"] * SR) + n] += p[:n] * gi * 0.96
    # smooth pad edges slightly per section via overall envelope (avoid hard clicks): apply a moving window
    pad = pad * 0.9
    # closing cadence: slow rolled tonic chord that rings into the last frame
    tc = total - 2.75
    for k, (semi, off) in enumerate([(0, -12), (7, -12), (12, 0), (15, 0), (19, 0), (24, 12), (26, 12)]):
        tk = tc + k * 0.12
        if tk < total - 0.5:
            place(harp_buf, harp(note(semi), dur=min(3.2, total - tk + 0.4), bright=1.05, seed=900 + k), tk, gain=0.5 - k * 0.03, pan=0.3 * math.sin(k * 1.3))
    # mix
    music = harp_buf * 0.62 + lead * 0.55 + pad * 0.9
    # gentle stereo widening: slight delay on right
    dly = int(0.011 * SR)
    music[1, dly:] = 0.86 * music[1, dly:] + 0.14 * music[0, :-dly]
    # overall fades: in 0.4 s, out over the last 2.4 s (tail)
    fi = int(0.4 * SR)
    music[:, :fi] *= np.linspace(0, 1, fi) ** 1.5
    fo = int(1.5 * SR)
    music[:, -fo:] *= np.linspace(1, 0, fo) ** 1.7
    # soft band limit to keep music warm and out of speech's way
    for c in range(2):
        music[c] = lowpass_fft(music[c], 5200, 1.4)
    music = music / (np.max(np.abs(music)) + 1e-9) * db(-4.0)
    return music.astype(np.float32)


def build_sfx(story, timing):
    total = timing["total"]
    N = int(round(total * SR))
    buf = np.zeros((2, N), dtype=np.float32)
    clues = {}
    for i, st in enumerate(story["sentences"]):
        tm = timing["sentences"][i]
        dur = tm["dur"]
        for k, sh in enumerate(st["shots"]):
            sh_start = tm["start"] + sh["from"] * dur
            sh_end = tm["start"] + sh["to"] * dur
            for sfx in sh.get("sfx", []):
                typ = sfx["type"]
                gain = sfx.get("gain", 0.5)
                if "at" in sfx:
                    t0 = sh_start + sfx["at"] * (sh_end - sh_start)
                    d = sfx.get("dur", 0.5)
                else:
                    t0 = sh_start + sfx.get("from", 0.0) * (sh_end - sh_start)
                    d = (sfx.get("to", 1.0) - sfx.get("from", 0.0)) * (sh_end - sh_start)
                t0 = max(0.0, min(total - 0.1, t0))
                if typ == "wind":
                    x = sfx_wind(d, seed=i * 10 + k)
                    place(buf, x, t0, gain * 0.5, pan=0.2 * math.sin(i))
                elif typ == "flaps":
                    x = sfx_flaps(d, hz=3.0 + (i % 3) * 0.25, seed=i * 7 + k)
                    place(buf, x, t0, gain * 0.7, pan=-0.15 + 0.1 * (i % 3))
                elif typ == "splash":
                    x = sfx_splash(0.7, seed=i)
                    place(buf, x, t0, gain * 0.65, pan=0.1)
                elif typ == "ripple":
                    x = sfx_ripple(1.4, seed=i)
                    place(buf, x, t0, gain * 0.6, pan=-0.1)
                elif typ == "pop":
                    x = sfx_pop(seed=i)
                    place(buf, x, t0, gain * 0.8, pan=0.15)
                elif typ == "zip":
                    x = sfx_zip(seed=i)
                    place(buf, x, t0, gain * 0.8, pan=0.0)
                elif typ == "whoosh":
                    x = sfx_whoosh(0.42, seed=i)
                    place(buf, x, t0, gain * 0.75, pan=-0.1)
                elif typ == "sparkle":
                    x = sfx_sparkle(1.1, seed=i)
                    place(buf, x, t0, gain * 0.6, pan=0.1)
                elif typ == "whistle":
                    x = sfx_whistle(d, seed=i)
                    place(buf, x, t0, gain * 0.55, pan=0.0)
                elif typ == "thud":
                    x = sfx_thud(seed=i)
                    place(buf, x, t0, gain * 0.85, pan=0.0)
                elif typ in ("laugh_small", "laugh_big", "laugh"):
                    big = typ == "laugh_big"
                    x = sfx_laugh(d, base_hz=300 if big else 270, seed=i * 3 + k, people=7 if big else 3, energy=1.0 if big else 0.6)
                    place(buf, x, t0, gain * 0.75, pan=0.0)
                    # stereo copy slightly delayed for width
                    place(buf, np.roll(x, int(0.013 * SR)), t0, gain * 0.35, pan=0.35)
                elif typ == "shout":
                    x = sfx_shout(seed=i)
                    place(buf, x, t0, gain * 0.7, pan=0.0)
                clues.setdefault(typ, []).append(round(t0, 2))
    # gentle overall fade in/out
    fi = int(0.05 * SR)
    buf[:, :fi] *= np.linspace(0, 1, fi)
    pk = np.max(np.abs(buf)) or 1.0
    buf = buf / pk * db(-3.0)
    return buf.astype(np.float32), clues


def mix_voice(story, timing):
    total = timing["total"]
    N = int(round(total * SR))
    buf = np.zeros((2, N), dtype=np.float32)
    for i, s in enumerate(timing["sentences"]):
        x, sr = read_mono(f"build/audio/voice_{i + 1:02d}.wav")
        x = resample(x, sr, SR)
        # gentle high-pass for clarity + soft presence
        x = highpass_fft(x, 70, 1.5)
        x = x / (np.max(np.abs(x)) + 1e-9) * 0.84
        place(buf, x, s["start"], 1.0, pan=0.0)
    return buf.astype(np.float32)


def main():
    story = json.loads(Path("story.json").read_text(encoding="utf-8"))
    timing = json.loads(Path("build/timing.json").read_text(encoding="utf-8"))
    out = Path("build/audio")
    voice = mix_voice(story, timing)
    write_wav(out / "voice.wav", peak_norm(voice, -1.2))
    music = compose_music(story, timing)
    write_wav(out / "music.wav", peak_norm(music, -1.5))
    sfx, clues = build_sfx(story, timing)
    write_wav(out / "sfx.wav", peak_norm(sfx, -1.5))
    # rough loudness numbers (RMS dBFS)
    def rms(x):
        return round(float(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)), 1)
    print(json.dumps({"ok": True, "total": timing["total"], "voice_rms": rms(voice), "music_rms": rms(music), "sfx_rms": rms(sfx), "sfx_peak_count": {k: len(v) for k, v in clues.items()}, "clues": clues}))


if __name__ == "__main__":
    main()
