"""Quran recitation speech-to-text, self-hosted.

Wraps the open-weights model tarteel-ai/whisper-base-ar-quran (Apache-2.0),
a Whisper model fine-tuned on Quran recitation. Only the Quarn backend calls
this service (it is not exposed publicly); the app never talks to it directly.
"""
import io
import os
import threading
import time

import av
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from transformers import pipeline

MODEL_ID = os.getenv("ASR_MODEL", "tarteel-ai/whisper-base-ar-quran")
MAX_BYTES = int(os.getenv("ASR_MAX_BYTES", str(10 * 1024 * 1024)))

app = FastAPI(title="Quarn Quran ASR")
# Loaded once at startup (baked into the image, so no network is needed).
asr = pipeline("automatic-speech-recognition", model=MODEL_ID, device="cpu", chunk_length_s=30)


SAMPLE_RATE = 16000

# Transcription is CPU-bound: run it in FastAPI's thread pool (a plain "def"
# endpoint) so /health and the event loop stay responsive, and let only a few
# run at once so a burst can't exhaust the memory of a small server.
_slots = threading.BoundedSemaphore(int(os.getenv("ASR_CONCURRENCY", "1")))


def decode(data: bytes) -> np.ndarray:
    """Any phone recording (m4a/aac, mp3, wav…) → 16 kHz mono float32, via PyAV."""
    with av.open(io.BytesIO(data)) as container:
        resampler = av.AudioResampler(format="flt", layout="mono", rate=SAMPLE_RATE)
        chunks = []
        for frame in container.decode(audio=0):
            for out in resampler.resample(frame):
                chunks.append(out.to_ndarray().reshape(-1))
        for out in resampler.resample(None):  # flush
            chunks.append(out.to_ndarray().reshape(-1))
    if not chunks:
        raise ValueError("no audio")
    return np.concatenate(chunks).astype(np.float32)


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_ID}


@app.post("/transcribe")
def transcribe(file: UploadFile = File(...)):
    data = file.file.read(MAX_BYTES + 1)
    if not data:
        raise HTTPException(400, "empty audio")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "audio too large")
    try:
        audio = decode(data)
    except Exception as exc:  # not audio / unsupported codec
        raise HTTPException(422, f"could not decode audio: {exc}") from exc
    if len(audio) > SAMPLE_RATE * 120:
        raise HTTPException(413, "recording longer than 2 minutes")
    if not _slots.acquire(timeout=50):
        raise HTTPException(503, "busy, try again")
    try:
        started = time.monotonic()
        result = asr({"raw": audio, "sampling_rate": SAMPLE_RATE})
    finally:
        _slots.release()
    return {"text": result["text"].strip(), "model": MODEL_ID, "took_ms": int((time.monotonic() - started) * 1000)}
