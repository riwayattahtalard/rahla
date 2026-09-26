# Quran recitation ASR (self-hosted)

Speech-to-text service used by the Quarn backend to transcribe Quran
recitation more accurately than the phone's generic recogniser.

- Model: [`tarteel-ai/whisper-base-ar-quran`](https://huggingface.co/tarteel-ai/whisper-base-ar-quran) — Apache-2.0, baked into the image.
- API: `POST /transcribe` (multipart `file`) → `{ "text": "..." }`, `GET /health`.
- Only the backend calls it (`ASR_URL`); it is not exposed on the network.

Run with the rest of the stack: `docker compose --profile asr up -d`.
Resources: ~2 GB image, ~1 GB RAM, a few seconds of CPU per recitation.
A Raspberry Pi 3 (1 GB RAM) is too small; use a PC or small server.
