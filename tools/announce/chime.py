"""The five-note chime before İstanbul announcements: E4, A4, B4, C#5, E5, struck like a
vibraphone with a soft mallet. Each bar rings under the next and all are damped together,
with the entries closing up as it climbs, as measured from a recording made on the M1A.
Synthesised here, not cut from the recording.
python3 tools/announce/chime.py out.wav"""
import sys, wave, site
sys.path.append(site.getusersitepackages())
import numpy as np

sr = 44100
# Frequency, level and the moment each bar is struck.
notes = [(329.63, 1.0, 0), (440.0, .9, .36), (493.88, .85, .63), (554.37, .85, .88), (659.26, 1.0, 1.11)]
# A vibraphone bar: the fundamental, then partials tuned two octaves and a major third above that. Ratio, level, decay.
partials = [(1, 1, 1.5), (4, .22, .45), (10, .05, .12)]
damp, release, total = 1.96, .22, 2.75
t = np.arange(int(total * sr)) / sr
out = np.zeros_like(t)
rng = np.random.default_rng(3)
for f, level, start in notes:
    u = np.clip(t - start, 0, None)
    note = sum(a * np.exp(-u / d) * np.sin(2 * np.pi * f * r * u) for r, a, d in partials)
    knock = rng.standard_normal(len(t)) * np.exp(-u / .004)           # the soft head of the mallet
    k = int(sr * .0006); knock = np.convolve(knock, np.ones(k) / k, 'same')
    note = (note + .05 * knock) * np.clip(u / .004, 0, 1) * (t >= start)
    out += level * note * np.clip(1 - (t - damp) / release, 0, 1) ** 1.5
# A short room tail, like a car's ceiling speakers.
for delay, gain in [(.031, .14), (.057, .09), (.093, .05)]:
    d = int(delay * sr); out[d:] += gain * out[:-d]
out = out / np.abs(out).max() * .7
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
