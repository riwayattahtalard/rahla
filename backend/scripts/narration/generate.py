# Story narrations with Kokoro-82M (Apache-2.0): one MP3 per chapter and
# language, from chapters.json (export_chapters.sh). Reads "title. body".
#   docker run --rm -v "$PWD:/work" rahla-narration python generate.py en fr
# Voices: English af_heart; French ff_siwis (trained on the SIWIS corpus,
# CC BY 4.0: credited in the app). Arabic is not covered by Kokoro.
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from kokoro import KPipeline

VOICES = {"en": ("a", "af_heart"), "fr": ("f", "ff_siwis")}
langs = sys.argv[1:] or list(VOICES)
chapters = json.load(open("chapters.json"))
os.makedirs("out", exist_ok=True)
for lang in langs:
    code, voice = VOICES[lang]
    pipe = KPipeline(lang_code=code)
    for c in chapters:
        name = f"out/{c['slug']}-{c['order']}-{lang}.mp3"
        if os.path.exists(name):
            continue
        text = f"{c['title_' + lang].strip()}. {c['body_' + lang].strip()}"
        parts = [audio for _, _, audio in pipe(text, voice=voice, speed=0.95, split_pattern=r"\n+")]
        pause = np.zeros(int(24000 * 0.6), dtype=np.float32)
        # The title, a pause, then the text (the pipeline splits on sentences itself).
        wav = np.concatenate([np.asarray(p, dtype=np.float32) for p in parts] + [pause])
        sf.write("/tmp/n.wav", np.concatenate([pause[:4800], wav]), 24000)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/n.wav", "-ac", "1",
                        "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "24000", "-b:a", "48k", name], check=True)
        print(name, round(len(wav) / 24000), "s", flush=True)
