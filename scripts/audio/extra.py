"""Append a looped recording to the sound bank as a new region.
usage: extra.py <field.wav> <regions.json> <name> <source audio> [start s] [end s]
The source is resampled to the bank's rate, levelled, and its tail is crossfaded into its
head so the loop point is seamless. İstanbul's traction sounds (traction1, traction2) were
generated for this fork with ElevenLabs and added this way."""
import sys, json, subprocess, wave
import numpy as np
bank, index, name, source = sys.argv[1:5]
start = float(sys.argv[5]) if len(sys.argv) > 5 else 0
end = float(sys.argv[6]) if len(sys.argv) > 6 else None
meta = json.load(open(index)); rate = meta['rate']
assert name not in meta['regions'], name + ' is already in the bank'
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', source, '-ac', '2', '-ar', str(rate), '-f', 's16le', '-'],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.int16).reshape(-1, 2).astype(np.float64) / 32768
x = x[int(start * rate):int(end * rate) if end else len(x)]
n = int(.6 * rate); t = np.linspace(0, np.pi / 2, n)[:, None]
x = np.concatenate([x[:n] * np.sin(t) + x[-n:] * np.cos(t), x[n:-n]])
x *= .085 / np.sqrt((x ** 2).mean())
x = np.clip(x, -.97, .97)
with wave.open(bank) as w:
    assert w.getframerate() == rate and w.getnchannels() == 2 and w.getsampwidth() == 2
    old = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2)
gap = np.zeros((96, 2), np.int16)
meta['regions'][name] = [len(old) + len(gap), len(x)]
out = np.concatenate([old, gap, np.round(x * 32767).astype(np.int16)])
with wave.open(bank, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(rate); w.writeframes(out.tobytes())
json.dump(meta, open(index, 'w'), indent=1)
print(name, meta['regions'][name], '%.2f s' % (len(x) / rate))
