"""Short things passengers say to each other, heard now and then from a seat: Japanese in
Tokyo, Turkish in İstanbul, French in Paris. Read by ElevenLabs voices; the key comes from
the macOS keychain.
python3 tools/announce/talk.py <out dir> [language]"""
import json, pathlib, subprocess, sys, urllib.request
import numpy as np

lines = {
    'ja': ['次で降りるよ。', '今日は混んでるね。', 'うん、そうだね。', 'あとで連絡するね。', 'お昼、どうする？', 'もうすぐつくよ。',
           'そこ、空いてるよ。', 'ありがとう。', '明日は休みなんだ。', '乗り換え、どこだっけ。', 'ちょっと寒いね。', 'じゃあ、また明日。'],
    'tr': ['Bir sonraki durakta iniyoruz.', 'Bugün çok kalabalık.', 'Evet, haklısın.', 'Akşam ararım seni.', 'Öğlen ne yiyelim?', 'Az kaldı, geldik sayılır.',
           'Şurası boş, otur istersen.', 'Teşekkür ederim.', 'Yarın izinliyim.', 'Aktarma hangi duraktaydı?', 'Biraz serin, değil mi?', 'Tamam, yarın görüşürüz.'],
    'fr': ['On descend à la prochaine.', 'Il y a du monde aujourd’hui.', 'Oui, c’est vrai.', 'Je t’appelle ce soir.', 'On mange où, à midi ?', 'On est presque arrivés.',
           'Il y a une place, là.', 'Merci beaucoup.', 'Demain, je ne travaille pas.', 'La correspondance, c’est où déjà ?', 'Il fait un peu frais, non ?', 'Allez, à demain.'],
}
# Two women and a man take the lines in turn.
voices = ['EXAVITQu4vr4xnSDxMaL', 'nPczCjzI2devNBz1zQrb', 'XB0fDUnXU5powFXDhCwa']
out = pathlib.Path(sys.argv[1])
only = sys.argv[2:] or list(lines)
key = subprocess.run(['security', 'find-generic-password', '-s', 'elevenlabs-api-key', '-w'], capture_output=True, text=True).stdout.strip()
rate = 24000
for language in only:
    (out / language).mkdir(parents=True, exist_ok=True)
    for n, text in enumerate(lines[language], 1):
        body = json.dumps({'text': text, 'model_id': 'eleven_turbo_v2_5', 'language_code': language, 'seed': 40 + n,
                           'voice_settings': {'stability': .45, 'similarity_boost': .75, 'style': 0, 'speed': 1}}).encode()
        request = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voices[n % 3]}?output_format=mp3_44100_128',
                                         data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'})
        with urllib.request.urlopen(request) as answer:
            raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', '-', '-ac', '1', '-ar', str(rate), '-f', 's16le', '-'],
                                 input=answer.read(), capture_output=True).stdout
        x = np.frombuffer(raw, np.int16).astype(float) / 32768
        loud = np.flatnonzero(np.abs(x) > .02)
        x = x[max(0, loud[0] - rate // 50):loud[-1] + rate // 10]
        x = x * 10 ** (-21 / 20) / np.sqrt((x[np.abs(x) > .01] ** 2).mean())
        x = np.tanh(x / .7) * .7
        ramp = rate // 100
        x[:ramp] *= np.linspace(0, 1, ramp); x[-ramp * 4:] *= np.linspace(1, 0, ramp * 4)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-',
                        '-b:a', '32k', str(out / language / f'{n:02}.mp3')], input=(x * 32767).astype(np.int16).tobytes(), check=True)
        print(language, n, f'{len(x) / rate:.2f}s', text)
