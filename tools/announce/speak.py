"""İstanbul service announcements, read by an ElevenLabs voice. The wording follows the
announcements heard on the M1A, and the announcer there reads briskly. The key comes from the macOS keychain.
python3 tools/announce/speak.py <out dir> [voice id]"""
import json, subprocess, sys, urllib.request, pathlib

lines = {
    'route-tr': 'Sayın yolcularımız, aracımız Aksaray, Otogar, Zeytinburnu, Ataköy Şirinevler, Yenibosna ve Dünya Ticaret Merkezi\'nden geçerek Atatürk Havalimanı\'na gidecektir.',
    'route-en': 'This train goes to Atatürk Airport, via Aksaray, Coach Station, Zeytinburnu, Ataköy Şirinevler, Yenibosna and World Trade Center.',
    'doors-tr': 'Sayın yolcularımız, lütfen kapı önünde beklemeyiniz, orta kısımlara doğru ilerleyiniz.',
    'doors-en': 'Dear passengers, please keep the doorways clear and move towards the center of the train.',
    'priority-tr': 'Sayın yolcularımız, çocuklu ailelere, yaşlı ve engelli yolcularımıza, istasyon ve araçlarda gereken önceliği tanıdığınız için teşekkür ederiz.',
    'priority-en': 'Please give priority to disabled and elderly passengers in the stations and trains.',
}
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
voice = sys.argv[2] if len(sys.argv) > 2 else 'D2dHiTSPRx6l2bhKGmyJ'
only = sys.argv[3].split(',') if len(sys.argv) > 3 else list(lines)
key = subprocess.run(['security', 'find-generic-password', '-s', 'elevenlabs-api-key', '-w'], capture_output=True, text=True).stdout.strip()
for name in only:
    body = json.dumps({'text': lines[name], 'model_id': 'eleven_multilingual_v2',
                       'voice_settings': {'stability': .62, 'similarity_boost': .8, 'style': 0, 'speed': 1.18 if name.endswith('-tr') else 1.08}}).encode()
    request = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128',
                                     data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(request) as answer:
        (out / f'{name}.mp3').write_bytes(answer.read())
        print(name, answer.headers.get('character-cost'))
