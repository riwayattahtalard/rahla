# Story narrations

Recorded narrations for the stories of the prophets, so "Listen to the story" doesn't depend on
the phone's text-to-speech (often missing for Arabic, sometimes muted on recent Android).
Generated once from the chapter texts, then attached to the chapters through the admin API:
the MP3 files stay out of git (`out/` is ignored).

| Language | Engine | Voice | Licences |
|---|---|---|---|
| English | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | `af_heart` | Apache-2.0 |
| French | Kokoro-82M | `ff_siwis` | Apache-2.0; voice trained on SIWIS, **CC BY 4.0** (credited in the app) |
| Arabic | [SILMA TTS v1](https://github.com/SILMA-AI/silma-tts) | cloned from a reference recording | MIT code, Apache-2.0 weights |

SILMA clones the voice of a short reference recording and its terms ask for the speaker's
consent. By default the sample voice shipped in SILMA's own repository is used; pass your own
(< 10 s, with its transcription) to use a voice you have the right to use.

Piper voices were rejected: the medium voices derive from the Blizzard 2013 "lessac" data
(research-only licence) and the Arabic voice has no published licence.

```bash
cd backend/scripts/narration
./export_chapters.sh                                   # chapters.json from the local database
docker build -t rahla-narration .                      # English, French
docker run --rm -v "$PWD:/work" rahla-narration python generate.py en fr
docker build -t rahla-narration-ar silma               # Arabic (needs ~3 GB of Docker memory)
docker run --rm -v "$PWD:/work" rahla-narration-ar python silma/generate_ar.py [ref.wav "ref text"]
API=https://<server>/api ADMIN_EMAIL=… ADMIN_PASSWORD=… node upload.mjs ar en fr
```

Existing files are skipped, so a run can be resumed; `upload.mjs` skips chapters that already
have a recording unless `--force`. After editing a chapter's text, delete its MP3 and rerun.
