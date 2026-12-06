"""
Build the Preflight demo soundtrack.

Everything here is synthesized from scratch with numpy. No samples, no
third-party music, no attribution required. Output is 48 kHz, 24-bit stereo.

Run from the repo root:
    python demo/audio/build_audio.py

Then run demo/audio/finish_audio.ps1 to add space and mix the stems.
"""

from __future__ import annotations

import json
import math
import os
import wave

import numpy as np

SR = 48_000
DUR = 147.0
N = int(SR * DUR)
RNG = np.random.default_rng(20261206)

OUT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(OUT, "..", ".."))


def db(value: float) -> float:
    return 10.0 ** (value / 20.0)


def stereo(sig: np.ndarray, pan: float = 0.0) -> np.ndarray:
    """Constant-power pan. pan is -1 left, 0 center, +1 right."""
    if sig.ndim == 2:
        return sig
    angle = (pan + 1.0) * math.pi / 4.0
    return np.vstack((sig * math.cos(angle), sig * math.sin(angle)))


def add(buf: np.ndarray, start: float, sig: np.ndarray, gain_db: float = 0.0, pan: float = 0.0) -> None:
    """Add a mono or stereo signal into a stereo buffer at a time in seconds."""
    s = stereo(sig, pan) * db(gain_db)
    n = int(start * SR)
    if n >= buf.shape[1] or n + s.shape[1] <= 0:
        return
    if n < 0:
        s = s[:, -n:]
        n = 0
    end = min(buf.shape[1], n + s.shape[1])
    buf[:, n:end] += s[:, : end - n]


def fade(x: np.ndarray, seconds: float, at_start: bool = True) -> np.ndarray:
    n = min(len(x), int(seconds * SR))
    if n <= 1:
        return x
    y = x.copy()
    t = np.linspace(0.0, 0.5 * math.pi, n)
    w = np.sin(t) if at_start else np.cos(t)
    if at_start:
        y[..., :n] *= w
    else:
        y[..., -n:] *= w[::-1]
    return y


def exp_env(n: int, decay: float, attack: float = 0.005) -> np.ndarray:
    t = np.arange(n) / SR
    return (1.0 - np.exp(-t / max(attack, 1e-4))) * np.exp(-t / max(decay, 1e-4))


def pluck(freq: float, dur: float, decay: float = 0.35) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = exp_env(n, decay, 0.004)
    return (np.sin(2 * math.pi * freq * t) + 0.28 * np.sin(2 * math.pi * 2 * freq * t)) * env


def chime(freqs: list[float], dur: float = 2.4, decay: float = 1.1) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = exp_env(n, decay, 0.004)
    out = np.zeros(n)
    for i, f in enumerate(freqs):
        out += np.sin(2 * math.pi * f * t + i * 0.7) * (0.8**i)
    return out * env


def sweep_sine(f0: float, f1: float, dur: float, decay: float | None = None) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = f0 * (f1 / f0) ** (t / max(dur, 1e-6))
    phase = 2 * math.pi * np.cumsum(freq) / SR
    env = exp_env(n, decay, 0.004) if decay else np.ones(n)
    return np.sin(phase) * env


def impact(dur: float = 1.1) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    body = sweep_sine(120.0, 38.0, dur, decay=0.38)
    click = RNG.normal(0, 1, n) * np.exp(-t / 0.02) * 0.35
    return body + click


def tick() -> np.ndarray:
    n = int(0.055 * SR)
    t = np.arange(n) / SR
    env = np.exp(-t / 0.012)
    return (0.7 * np.sin(2 * math.pi * 1850 * t) + 0.3 * RNG.normal(0, 1, n)) * env


def whoosh(dur: float = 1.1, f0: float = 240.0, f1: float = 2800.0) -> np.ndarray:
    n = int(dur * SR)
    x = RNG.normal(0, 1, n)
    tt = np.linspace(0.0, 1.0, n)
    env = np.sin(math.pi * tt) ** 1.35
    fc = f0 * (f1 / f0) ** tt
    low = 0.0
    band = 0.0
    q = 0.65
    out = np.empty(n)
    for i in range(n):
        f = 2.0 * math.sin(math.pi * fc[i] / SR)
        high = x[i] - low - q * band
        band += f * high
        low += f * band
        out[i] = band
    out *= env
    out += 0.10 * np.sin(2 * math.pi * np.cumsum(fc * 0.22) / SR) * env
    peak = float(np.max(np.abs(out))) or 1.0
    return out / peak


def riser(dur: float = 2.6) -> np.ndarray:
    n = int(dur * SR)
    x = RNG.normal(0, 1, n)
    tt = np.linspace(0.0, 1.0, n)
    env = tt**1.8
    fc = 220.0 * (4200.0 / 220.0) ** tt
    low = 0.0
    band = 0.0
    q = 0.9
    out = np.empty(n)
    for i in range(n):
        f = 2.0 * math.sin(math.pi * fc[i] / SR)
        high = x[i] - low - q * band
        band += f * high
        low += f * band
        out[i] = band
    out = out * env
    out += 0.35 * sweep_sine(58.0, 260.0, dur) * env
    peak = float(np.max(np.abs(out))) or 1.0
    return out / peak


def pad_chord(freqs: list[float], dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    voices = [(f, 1.0) for f in freqs] + [(f * 2.0, 0.35) for f in freqs[2:5]]
    for i, (f, voice_gain) in enumerate(voices):
        for det in (-0.0016, 0.0, 0.0016):
            phase = RNG.uniform(0, 2 * math.pi)
            fb = f * (1.0 + det)
            sig = np.sin(2 * math.pi * fb * t + phase)
            sig += 0.20 * np.sin(2 * math.pi * 2 * fb * t + phase * 1.3)
            sig += 0.07 * np.sin(2 * math.pi * 3 * fb * t + phase * 0.7)
            sig += 0.035 * np.sin(2 * math.pi * 4 * fb * t + phase * 1.9)
            sig += 0.018 * np.sin(2 * math.pi * 5 * fb * t + phase * 0.4)
            lfo = 1.0 + 0.10 * np.sin(2 * math.pi * (0.045 + 0.006 * i) * t + phase)
            sig *= lfo * voice_gain
            pan = 0.5 + 0.28 * math.sin(phase + i * 0.9)
            out[0] += sig * (1.0 - pan)
            out[1] += sig * pan

    norm = sum(v for _, v in voices) * 3.0
    out /= norm

    # A quiet glass layer above the chord, for air.
    for i, f in enumerate(freqs[-2:]):
        for det in (-0.0012, 0.0012):
            phase = RNG.uniform(0, 2 * math.pi)
            fb = f * 4.0 * (1.0 + det)
            sig = np.sin(2 * math.pi * fb * t + phase)
            sig *= 1.0 + 0.25 * np.sin(2 * math.pi * (0.07 + 0.01 * i) * t + phase)
            pan = 0.42 + 0.18 * math.sin(phase)
            out[0] += sig * (1.0 - pan) * 0.04
            out[1] += sig * pan * 0.04

    # Very high shimmer, sparse and slow. This is the air, not a melody.
    for i, f in enumerate(freqs[-3:]):
        for mult, gain in ((8.0, 0.020), (12.0, 0.008)):
            for det in (-0.001, 0.001):
                phase = RNG.uniform(0, 2 * math.pi)
                sig = np.sin(2 * math.pi * f * mult * (1.0 + det) * t + phase)
                sig *= 1.0 + 0.35 * np.sin(2 * math.pi * (0.031 + 0.007 * i) * t + phase)
                pan = 0.45 + 0.2 * math.sin(phase + i)
                out[0] += sig * (1.0 - pan) * gain
                out[1] += sig * pan * gain
    return out
    return out


CHORDS = {
    "Am9": [110.00, 164.81, 220.00, 261.63, 329.63, 392.00, 493.88],
    "Fmaj9": [87.31, 130.81, 174.61, 220.00, 261.63, 329.63, 392.00],
    "Cmaj9": [130.81, 196.00, 261.63, 329.63, 392.00, 493.88, 587.33],
    "G69": [98.00, 146.83, 196.00, 246.94, 293.66, 392.00, 440.00],
}

SEGMENTS = [
    (0.0, 30.0, "Am9"),
    (30.0, 44.0, "Fmaj9"),
    (44.0, 60.0, "Cmaj9"),
    (60.0, 75.0, "G69"),
    (75.0, 89.0, "Am9"),
    (89.0, 104.0, "Fmaj9"),
    (104.0, 123.0, "Cmaj9"),
    (123.0, 133.0, "Am9"),
    (133.0, 147.0, "Cmaj9"),
]

ROOTS = {
    "Am9": 55.00,
    "Fmaj9": 87.31,
    "Cmaj9": 65.41,
    "G69": 98.00,
}


def build_music() -> np.ndarray:
    music = np.zeros((2, N))
    xf = 2.6

    for idx, (start, end, name) in enumerate(SEGMENTS):
        dur = end - start + (xf if idx > 0 else 0.0) + (xf if idx < len(SEGMENTS) - 1 else 0.0)
        pad = pad_chord(CHORDS[name], dur)
        if idx > 0:
            pad = fade(pad, xf, at_start=True)
        if idx < len(SEGMENTS) - 1:
            pad = fade(pad, xf, at_start=False)
        add(music, start - (xf if idx > 0 else 0.0), pad, -17.0)

        # Root bass, slow and quiet.
        n = int((end - start) * SR)
        t = np.arange(n) / SR
        root = ROOTS[name]
        env = (1.0 - np.exp(-t / 1.8)) * np.exp(-np.maximum(t - (end - start - 2.0), 0) / 1.6)
        bass = (np.sin(2 * math.pi * root * t) + 0.18 * np.sin(2 * math.pi * 2 * root * t)) * env
        add(music, start, bass, -36.0)

    # A quiet pulse of life: plucked notes, only in the lifted half.
    arp_windows = [(44.0, 60.0), (60.0, 75.0), (75.0, 89.0), (104.0, 123.0), (133.0, 147.0)]
    for start, end in arp_windows:
        name = next(n for s, e, n in SEGMENTS if s <= start < e)
        notes = CHORDS[name][2:] + CHORDS[name][1:3]
        step = 2.0
        k = 0
        clock = start + 0.8
        while clock < end - 0.6:
            f = notes[k % len(notes)] * 2.0
            sig = pluck(f, 2.4, 0.55)
            add(music, clock, sig, -31.0 + (k % 3) * 0.4, pan=(-0.25 if k % 2 == 0 else 0.25))
            # Simple ping-pong echo.
            add(music, clock + 0.375, sig, -37.0, pan=0.35)
            add(music, clock + 0.75, sig, -41.0, pan=-0.35)
            clock += step
            k += 1

    # A pulse you feel more than hear, in the lifted sections.
    pulse_windows = [(44.0, 60.0), (60.0, 75.0), (104.0, 123.0), (133.0, 147.0)]
    for start, end in pulse_windows:
        name = next(n for s, e, n in SEGMENTS if s <= start < e)
        root = ROOTS[name]
        clock = start + 0.4
        while clock < end - 0.8:
            add(music, clock, sweep_sine(root * 1.03, root * 0.82, 0.5, decay=0.16), -38.0)
            clock += 2.0

    # Air and shimmer.
    air = RNG.normal(0, 1, N)
    spectrum = np.fft.rfft(air)
    freqs = np.fft.rfftfreq(N, 1.0 / SR)
    shape = (freqs / 400.0) ** 2 / (1.0 + (freqs / 400.0) ** 4)
    shape /= 1.0 + (freqs / 10000.0) ** 4
    air = np.fft.irfft(spectrum * shape, N)
    air /= max(1.0, float(np.max(np.abs(air))))
    t = np.arange(N) / SR
    air *= 0.55 + 0.45 * np.sin(2 * math.pi * 0.018 * t - 1.2)
    air_st = np.vstack((air, np.roll(air, 977)))
    add(music, 0.0, air_st, -24.0)

    for when, freqs_ in [
        (0.8, [1318.51, 1975.53]),
        (44.6, [1046.50, 1567.98]),
        (104.5, [1318.51, 1760.00]),
        (133.6, [1046.50, 1318.51, 1567.98]),
        (139.6, [1046.50, 1318.51]),
    ]:
        sh = chime(freqs_, 3.8, 1.7)
        add(music, when, sh, -35.0, pan=0.15)

    music = fade(music, 4.0, at_start=True)
    music = fade(music, 6.0, at_start=False)
    return music


def build_sfx() -> tuple[np.ndarray, list[dict]]:
    sfx = np.zeros((2, N))
    cues: list[dict] = []

    def cue(kind: str, at: float, gain: float, note: str = "") -> None:
        cues.append({"t": round(at, 2), "kind": kind, "gain_db": gain, "note": note})

    # Scene transitions: a short air movement, not a Hollywood trailer hit.
    for at, dur, gain, note in [
        (5.0, 0.9, -19.0, "problem"),
        (12.0, 1.0, -17.0, "thin"),
        (30.0, 0.9, -18.0, "limit"),
        (40.0, 0.8, -19.0, "transition"),
        (44.0, 1.05, -17.0, "live"),
        (60.0, 0.9, -19.0, "curve"),
        (75.0, 0.9, -19.0, "pools"),
        (89.0, 0.9, -19.0, "audit"),
        (99.0, 1.0, -17.0, "validation"),
        (104.0, 1.0, -18.0, "portfolio"),
        (123.0, 0.9, -19.0, "stack"),
        (133.0, 1.05, -17.0, "tagline"),
        (139.0, 0.9, -19.0, "end"),
    ]:
        add(sfx, at, whoosh(dur, 220.0, 2600.0), gain, pan=0.0)
        cue("whoosh", at, gain, note)

    # The two verdict moments get a body, not a bang.
    for at, gain, note in [
        (12.18, -18.0, "no-go lands"),
        (30.62, -19.0, "9.8 percent lands"),
        (53.45, -20.0, "cleared lands"),
        (99.35, -19.0, "validation lands"),
        (139.35, -21.0, "end card lands"),
    ]:
        add(sfx, at, impact(1.25), gain)
        cue("impact", at, gain, note)

    # A soft lift into the live token.
    add(sfx, 41.2, riser(2.8), -25.0)
    cue("riser", 41.2, -25.0, "into live")

    # UI ticks on text and card entrances.
    ticks = [
        (5.4, -27.0), (8.1, -29.0),
        (12.5, -28.0), (20.6, -26.0),
        (31.3, -27.0), (31.6, -28.0), (31.9, -29.0), (33.0, -30.0),
        (44.5, -28.0), (53.5, -26.0),
        (60.5, -29.0), (66.2, -28.0), (72.2, -27.0),
        (75.5, -29.0), (83.8, -27.0),
        (89.5, -29.0), (95.4, -27.0),
        (99.5, -29.0),
        (104.5, -28.0), (114.0, -27.0), (121.0, -26.0),
        (123.5, -28.0), (123.82, -29.0), (124.14, -30.0), (124.75, -30.0),
        (133.5, -28.0),
        (139.5, -29.0), (140.4, -30.0), (140.55, -31.0), (140.7, -32.0), (141.9, -30.0),
    ]
    for at, gain in ticks:
        add(sfx, at, tick(), gain, pan=(-0.12 if int(at * 10) % 2 else 0.12))
        cue("tick", at, gain)

    # Soft chimes mark the positive turns.
    add(sfx, 45.2, chime([1046.50, 1567.98], 2.8, 1.3), -27.0, pan=0.1)
    cue("chime", 45.2, -27.0, "live begins")
    add(sfx, 53.55, chime([1318.51, 1975.53, 2637.02], 3.0, 1.4), -25.0, pan=0.0)
    cue("chime", 53.55, -25.0, "cleared")
    add(sfx, 104.6, chime([1174.66, 1760.00], 3.0, 1.4), -27.0, pan=-0.1)
    cue("chime", 104.6, -27.0, "wallet")
    add(sfx, 133.7, chime([1046.50, 1318.51, 1567.98], 4.2, 1.8), -25.0, pan=0.0)
    cue("chime", 133.7, -25.0, "tagline")
    add(sfx, 139.7, chime([1046.50, 1318.51, 1567.98], 4.6, 2.0), -26.0, pan=0.0)
    cue("chime", 139.7, -26.0, "end card")

    # A quiet pulse under the cold open.
    for at in (5.9, 7.8, 9.7, 11.6):
        add(sfx, at, sweep_sine(62.0, 48.0, 0.55, decay=0.18), -31.0)
        cue("sub-pulse", at, -31.0)

    sfx = fade(sfx, 0.4, at_start=True)
    sfx = fade(sfx, 4.0, at_start=False)
    return sfx, cues


def write_wav(path: str, data: np.ndarray) -> None:
    data = np.clip(data, -1.0, 1.0)
    ints = np.round(data.T * 8_388_607.0).astype(np.int32)
    raw = ints.astype("<i4").tobytes()
    packed = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 4)[:, :3].tobytes()
    with wave.open(path, "wb") as fh:
        fh.setnchannels(2)
        fh.setsampwidth(3)
        fh.setframerate(SR)
        fh.writeframes(packed)


def peak_db(data: np.ndarray) -> float:
    peak = float(np.max(np.abs(data)))
    return 20.0 * math.log10(max(peak, 1e-12))


def rms_db(data: np.ndarray) -> float:
    rms = float(np.sqrt(np.mean(data**2)))
    return 20.0 * math.log10(max(rms, 1e-12))


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    print("building music")
    music = build_music()
    print("building sfx")
    sfx, cues = build_sfx()

    write_wav(os.path.join(OUT, "music-dry.wav"), music)
    write_wav(os.path.join(OUT, "sfx-dry.wav"), sfx)

    with open(os.path.join(OUT, "cue-sheet.json"), "w", encoding="utf-8") as fh:
        json.dump(
            {
                "duration": DUR,
                "sample_rate": SR,
                "credit": "Original synthesis for Preflight. No third-party samples.",
                "cues": cues,
            },
            fh,
            indent=2,
        )

    print(f"music peak {peak_db(music):.1f} dBFS, rms {rms_db(music):.1f} dBFS")
    print(f"sfx   peak {peak_db(sfx):.1f} dBFS, rms {rms_db(sfx):.1f} dBFS")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
