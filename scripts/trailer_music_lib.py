"""Synthesis primitives shared by the offline trailer cues (60 s saga and per-mission).

One module-level stereo mix: call `reset(duration)` once, `add()` each voice, then `master(reverb(MIX))`.
"""
import numpy as np
from scipy import signal

SR = 48000
BEAT = 0.5
BAR = 4 * BEAT
RNG = np.random.default_rng(1500)
MIX = np.zeros((0, 2), dtype=np.float64)


def reset(duration):
    """Size the mix for a cue of `duration` seconds, in place so `MIX` keeps its identity."""
    MIX.resize((int(SR * duration), 2), refcheck=False)
    MIX.fill(0.0)




def add(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= len(MIX) or i < 0:
        return
    part = sig[: len(MIX) - i]
    left = np.cos((pan + 1) * np.pi / 4)
    right = np.sin((pan + 1) * np.pi / 4)
    MIX[i : i + len(part), 0] += part * gain * left
    MIX[i : i + len(part), 1] += part * gain * right


def decay_env(n, attack, decay, curve=1.0):
    x = np.arange(n) / SR
    return np.minimum(1.0, x / max(attack, 1e-4)) * np.exp(-np.maximum(0.0, x - attack) * decay) ** curve


def band(sig, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), min(0.99, hi / (SR / 2))], 'band')
    return signal.lfilter(b, a, sig)


def taiko(f0=95.0, dur=0.9):
    n = int(dur * SR)
    x = np.arange(n) / SR
    f = f0 * (1 + 0.55 * np.exp(-x * 16))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 4.2)
    thump = np.sin(2 * np.pi * 52 * x) * np.exp(-x * 5.5)
    skin = band(RNG.standard_normal(n) * np.exp(-x * 45), 220, 1400) * 0.4
    return 0.85 * body + 0.55 * thump + skin


def impact(dur=2.6):
    n = int(dur * SR)
    x = np.arange(n) / SR
    low = np.sin(2 * np.pi * np.cumsum(120 * np.exp(-x * 5) + 30) / SR) * np.exp(-x * 1.9)
    crack = band(RNG.standard_normal(n) * np.exp(-x * 8), 80, 3200) * 0.55
    return low * 0.95 + crack


def crash(dur=3.2):
    n = int(dur * SR)
    x = np.arange(n) / SR
    hiss = band(RNG.standard_normal(n), 2200, 9000) * np.exp(-x * 1.8)
    return hiss * 0.22


def pad(freqs, dur, attack=0.9, release=0.8, cutoff=2400.0, amp=1.0):
    n = int(dur * SR)
    x = np.arange(n) / SR
    sig = np.zeros(n)
    for f in freqs:
        for det in (-0.5, 0.0, 0.5):
            ff = f * (1 + det / 100)
            for k in range(1, 7):
                sig += (1.0 / k) * np.sin(2 * np.pi * ff * k * x + RNG.uniform(0, 6.28))
    sig *= 1 + 0.12 * np.sin(2 * np.pi * 4.3 * x + RNG.uniform(0, 6))
    env = np.minimum(1.0, x / attack) * np.minimum(1.0, np.maximum(0.0, (dur - x) / release))
    out = signal.lfilter(*signal.butter(2, cutoff / (SR / 2)), sig * env)
    return out / (len(freqs) * 18) * amp


def pluck(freq, dur=0.6):
    n = int(dur * SR)
    x = np.arange(n) / SR
    sig = np.zeros(n)
    for k in range(1, 9):
        sig += (1.0 / k) * np.sin(2 * np.pi * freq * k * x) * np.exp(-x * (5 + 2.4 * k))
    return sig * 0.3


def brass(freqs, dur=0.45):
    n = int(dur * SR)
    x = np.arange(n) / SR
    sig = np.zeros(n)
    for f in freqs:
        sig += signal.sawtooth(2 * np.pi * f * x + RNG.uniform(0, 6))
    env = np.minimum(1.0, x / 0.05) * np.exp(-x * 3.5)
    return signal.lfilter(*signal.butter(2, 850 / (SR / 2)), sig * env) * 0.12


def riser(dur=2.0):
    n = int(dur * SR)
    x = np.arange(n) / SR
    noise = RNG.standard_normal(n)
    out = np.zeros(n)
    chunks = 32
    for c in range(chunks):
        s = slice(c * n // chunks, (c + 1) * n // chunks)
        fc = min(2600.0, 260 * 2 ** (c / chunks * 4.2))
        out[s] = band(noise[s], fc * 0.55, fc * 1.8)
    sweep = np.sin(2 * np.pi * np.cumsum(180 * 2 ** (x / dur * 2.4)) / SR)
    env = (x / dur) ** 2
    return (out * 0.55 + sweep * 0.35) * env


def whoosh(dur=0.7):
    n = int(dur * SR)
    x = np.arange(n) / SR
    noise = RNG.standard_normal(n)
    out = np.zeros(n)
    for c in range(12):
        s = slice(c * n // 12, (c + 1) * n // 12)
        fc = 3000 * 2 ** (-c / 12 * 2.2)
        out[s] = band(noise[s], fc * 0.6, fc * 1.7)
    return out * np.sin(np.pi * np.clip(x / dur, 0, 1)) * 0.5


def snare(dur=0.18):
    n = int(dur * SR)
    x = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 190 * x) * np.exp(-x * 30) * 0.35
    hiss = band(RNG.standard_normal(n), 700, 5000) * np.exp(-x * 22)
    return tone + hiss * 0.5




def reverb(x, seconds=2.4, wet=0.32):
    n = int(seconds * SR)
    ir = RNG.standard_normal(n) * np.exp(-np.arange(n) / SR * 2.4)
    ir = signal.lfilter(*signal.butter(1, 6500 / (SR / 2)), ir)
    ir /= np.abs(ir).max()
    out = np.zeros_like(x)
    for ch in range(2):
        out[:, ch] = signal.fftconvolve(x[:, ch], ir)[: len(x)]
    out /= np.abs(out).max() + 1e-9
    out *= np.abs(x).max()
    return x * (1 - wet) + out * wet


def master(x):
    b, a = signal.butter(2, 32 / (SR / 2), 'high')
    x = signal.lfilter(b, a, x, axis=0)
    b, a = signal.butter(2, 12000 / (SR / 2), 'low')
    x = signal.lfilter(b, a, x, axis=0)
    x = np.tanh(x * 1.35) * 0.92
    fade = int(0.25 * SR)
    x[:fade] *= np.linspace(0, 1, fade)[:, None]
    x[-int(0.6 * SR) :] *= np.linspace(1, 0, int(0.6 * SR))[:, None]
    # 0.79 peak (about -2 dBFS) leaves room for the AAC encoder, which overshot 0.89 to 0 dBFS.
    x *= 0.79 / (np.abs(x).max() + 1e-9)
    return x
