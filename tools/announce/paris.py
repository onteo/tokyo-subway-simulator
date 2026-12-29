"""Paris station calls, read by an ElevenLabs voice the way the Métro's own are: the name
once with a rising voice as the train runs in, and once more, falling, as it stops.
Both come from one reading, so the two halves answer each other, and are cut apart at the
pause. A reading is kept only when the first half ends higher and the second lower.
The key comes from the macOS keychain.
python3 tools/announce/paris.py <out dir> [voice id] [comma separated stop numbers]"""
import json, pathlib, subprocess, sys, urllib.request
import numpy as np

root = pathlib.Path(__file__).resolve().parents[2]
names = [row[0] for row in json.loads((root / 'public/data/paris.json').read_text())['6']['stops']]
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
voice = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else 'EXAVITQu4vr4xnSDxMaL'
only = [int(n) for n in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(1, len(names) + 1)
key = subprocess.run(['security', 'find-generic-password', '-s', 'elevenlabs-api-key', '-w'], capture_output=True, text=True).stdout.strip()
rate = 24000
# Spelt the way it is said, where the voice would otherwise sound a silent letter.
spoken = {'Daumesnil': 'Dauménil'}

def speak(text, seed):
    body = json.dumps({'text': text, 'model_id': 'eleven_turbo_v2_5', 'language_code': 'fr', 'seed': seed,
                       'voice_settings': {'stability': .5, 'similarity_boost': .8, 'style': 0, 'speed': .95}}).encode()
    request = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128',
                                     data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(request) as answer:
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', '-', '-ac', '1', '-ar', str(rate), '-f', 's16le', '-'],
                             input=answer.read(), capture_output=True).stdout
    return np.frombuffer(raw, np.int16).astype(float) / 32768

def phrases(x, gap=.3, floor=.012):
    """Stretches of speech with at least `gap` seconds of quiet between them."""
    n = rate // 100
    loud = [np.sqrt((x[i:i + n] ** 2).mean()) > floor for i in range(0, len(x) - n, n)]
    found, start, end, quiet = [], None, 0, 0
    for i, on in enumerate(loud):
        if on:
            start = i if start is None else start
            end, quiet = i, 0
        elif start is not None:
            quiet += 1
            if quiet / 100 >= gap: found.append((start, end)); start = None
    if start is not None: found.append((start, end))
    return [x[max(0, a * n - rate // 25):(b + 1) * n + rate // 12] for a, b in found if b - a > 12]

def bend(x):
    """Semitones from the body of a phrase to its last fifth."""
    n, pitch = rate // 25, []
    for i in range(0, len(x) - n, n // 4):
        w = x[i:i + n] * np.hanning(n)
        if np.sqrt((w ** 2).mean()) < .015: continue
        a = np.correlate(w, w, 'full')[n - 1:]
        k = rate // 420 + np.argmax(a[rate // 420:rate // 100])
        if a[k] / a[0] > .5: pitch.append(rate / k)
    if len(pitch) < 8: return 0
    m = max(2, len(pitch) // 5)
    return 12 * np.log2(np.median(pitch[-m:]) / np.median(pitch[:-m]))

def save(x, name):
    """Level with the other lines' calls, with a short fade at both ends."""
    x = x * 10 ** (-19 / 20) / np.sqrt((x[np.abs(x) > .01] ** 2).mean())
    x = np.tanh(x / .7) * .7
    ramp = rate // 100
    x[:ramp] *= np.linspace(0, 1, ramp); x[-ramp * 4:] *= np.linspace(1, 0, ramp * 4)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-',
                    '-b:a', '32k', str(out / f'{name}.mp3')], input=(x * 32767).astype(np.int16).tobytes(), check=True)

for n in only:
    said = spoken.get(names[n - 1], names[n - 1]).replace(' – ', ', ')
    for seed in range(8):
        halves = phrases(speak(f'{said} ? <break time="0.7s" /> {said}.', 600 + n * 10 + seed))
        if len(halves) == 2 and bend(halves[0]) > 1 and bend(halves[1]) < 0: break
    else: sys.exit(f'{said}: no reading rose and then fell')
    save(halves[0], f'L6{n:02}-a'); save(halves[1], f'L6{n:02}-n')
    print(f'{n:2} {said}: {len(halves[0]) / rate:.2f}s {bend(halves[0]):+.1f}, {len(halves[1]) / rate:.2f}s {bend(halves[1]):+.1f}, seed {seed}')
if len(sys.argv) <= 3:
    save(speak('Terminus. Tous les voyageurs sont invités à descendre.', 7), 'terminus')
