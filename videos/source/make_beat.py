"""Procedural 21s beat for the Iqra launch ad — pure numpy, no third-party audio."""
import wave, numpy as np
SR = 44100
DUR = 22.0
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(7)

mix = np.zeros((N, 2), dtype=np.float64)
BPM = 120.0
beat = 60.0 / BPM

def add(sig, at, gain=1.0, pan=0.0):
    i0 = int(at * SR)
    if i0 >= N: return
    n = min(len(sig), N - i0)
    l = np.sqrt(0.5 * (1 - pan)); r = np.sqrt(0.5 * (1 + pan))
    mix[i0:i0+n, 0] += sig[:n] * gain * l
    mix[i0:i0+n, 1] += sig[:n] * gain * r

def kick():
    d = 0.28
    x = np.arange(int(SR * d)) / SR
    f = 118 * np.exp(-x * 26) + 44
    phase = 2 * np.pi * np.cumsum(f) / SR
    env = np.exp(-x * 16)
    return np.sin(phase) * env

def hat():
    d = 0.05
    x = np.arange(int(SR * d)) / SR
    noise = rng.standard_normal(len(x))
    noise = np.diff(noise, prepend=0)  # cheap highpass
    return noise * np.exp(-x * 90) * 0.5

def clap():
    d = 0.14
    x = np.arange(int(SR * d)) / SR
    noise = rng.standard_normal(len(x))
    env = np.exp(-x * 34) * (1 + 0.5 * np.sin(2 * np.pi * 90 * x))
    return noise * env * 0.4

def pluck(freq, dur=0.32, amp=0.5):
    x = np.arange(int(SR * dur)) / SR
    env = np.exp(-x * 11)
    s = np.sin(2 * np.pi * freq * x) + 0.35 * np.sin(2 * np.pi * freq * 2 * x) + 0.15 * np.sin(2 * np.pi * freq * 3 * x)
    return s * env * amp

# Pad chord bed (A minor 9: A2 C3 E3 G3 B3) with slow swell
pad = np.zeros(N)
for f, a in [(110.0, 0.18), (130.81, 0.12), (164.81, 0.12), (196.0, 0.10), (246.94, 0.08)]:
    pad += np.sin(2 * np.pi * f * t + 0.4 * np.sin(2 * np.pi * 0.11 * t)) * a
pad *= 0.5 + 0.5 * np.sin(2 * np.pi * 0.09 * t - 1.2)
mix[:, 0] += pad * 0.42
mix[:, 1] += pad * 0.42

melody = [440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0, 523.25, 659.25, 783.99, 880.0, 659.25]
step = beat / 2  # eighth notes
n_steps = int(DUR / step)
k = kick(); h = hat(); c = clap()
for i in range(n_steps):
    at = i * step
    # drums enter after 1 beat, drop out for the CTA reveal gap at 16s
    if at >= 0.5 and not (15.85 <= at < 16.15):
        if i % 4 == 0: add(k, at, 0.9, 0.0)
        if i % 4 == 2: add(h, at, 0.55, 0.25)
        if i % 8 == 4: add(c, at, 0.4, -0.2)
        add(h, at + step * 0.5, 0.22, -0.3)
    # melody pluck every eighth, octave shimmer on accents
    f = melody[(i * 5) % len(melody)]
    if i % 2 == 0 or at > 3.0:
        add(pluck(f, 0.34, 0.34), at, 0.5, -0.25 if i % 2 else 0.25)
    if i % 8 == 0:
        add(pluck(f / 2, 0.5, 0.4), at, 0.5, 0.0)

# transition whooshes at beat boundaries
for at in (3.0, 7.0, 12.0, 16.9):
    d = 0.5
    x = np.arange(int(SR * d)) / SR
    sw = rng.standard_normal(len(x)) * (x / d) ** 2.5
    sw = np.cumsum(sw) * 0.003
    sw = sw / (np.max(np.abs(sw)) + 1e-9) * 0.25
    add(sw, at - d, 0.5, 0.0)

# CTA hit at 16.0 s
x = np.arange(int(SR * 0.9)) / SR
boom = np.sin(2 * np.pi * 55 * x) * np.exp(-x * 5) * 0.8 + np.sin(2 * np.pi * 110 * x) * np.exp(-x * 9) * 0.3
add(boom, 16.0, 0.9, 0.0)

# fade in/out
fade = np.ones(N)
fi = int(SR * 0.35); fade[:fi] = np.linspace(0, 1, fi)
fo = int(SR * 0.9); fade[-fo:] = np.linspace(1, 0, fo)
mix *= fade[:, None]
peak = np.max(np.abs(mix))
if peak > 0:
    mix = mix / peak * 0.86
pcm = (mix * 32767).astype(np.int16)
out = wave.open('/workspace/work/kiip-uzbek-prep/videos/iqra-beat.wav', 'wb')
out.setnchannels(2); out.setsampwidth(2); out.setframerate(SR)
out.writeframes(pcm.tobytes()); out.close()
print('wrote beat', DUR, 's peak', round(float(peak), 3))
