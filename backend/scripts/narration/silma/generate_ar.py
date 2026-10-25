# Arabic story narrations with SILMA TTS v1, from chapters.json.
#   docker run --rm -v "$PWD:/work" rahla-narration-ar python silma/generate_ar.py [REF.wav "ref text"]
# The voice is cloned from a reference recording (< 10 s). SILMA's terms ask
# for the consent of that voice's speaker; without arguments the sample voice
# shipped in SILMA's own repository (Apache-2.0) is used.
import json, os, subprocess, sys, glob
from silma_tts.api import SilmaTTS
import silma_tts

ONLY = os.environ.get("ONLY")  # e.g. "adam-1" for a trial
if len(sys.argv) >= 3:
    ref_file, ref_text = sys.argv[1], sys.argv[2]
else:
    ref_file = glob.glob(os.path.join(list(silma_tts.__path__)[0], "**", "ar.ref.24k.wav"), recursive=True)[0]
    ref_text = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
tts = SilmaTTS()
os.makedirs("out", exist_ok=True)
for c in json.load(open("chapters.json")):
    key = f"{c['slug']}-{c['order']}"
    if ONLY and key != ONLY:
        continue
    name = f"out/{key}-ar.mp3"
    if os.path.exists(name):
        continue
    text = f"{c['title_ar'].strip()}. {c['body_ar'].strip()}"
    tts.infer(ref_file=ref_file, ref_text=ref_text, gen_text=text, file_wave="/tmp/n.wav", seed=1, speed=0.9)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/n.wav", "-ac", "1",
                    "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "24000", "-b:a", "48k", name], check=True)
    print(name, flush=True)
