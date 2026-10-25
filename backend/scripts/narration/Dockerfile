# Generates the story narrations with Kokoro-82M (Apache-2.0) on the CPU.
# Build: docker build -t rahla-narration backend/scripts/narration
FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends espeak-ng ffmpeg && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir "kokoro>=0.9.4" soundfile "misaki[en]"
WORKDIR /work
