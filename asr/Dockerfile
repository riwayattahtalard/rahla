FROM python:3.11-slim

WORKDIR /app
RUN pip install --no-cache-dir torch==2.5.1 --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Bake the model into the image: the service then runs fully offline.
ENV HF_HOME=/models
RUN python -c "from transformers import pipeline; pipeline('automatic-speech-recognition', model='tarteel-ai/whisper-base-ar-quran')"

COPY app.py .
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
