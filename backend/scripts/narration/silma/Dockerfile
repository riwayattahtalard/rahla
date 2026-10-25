# Arabic story narrations with SILMA TTS v1 (MIT code, Apache-2.0 weights), CPU.
# pynini has no Linux arm64 wheel: it comes from conda-forge, as in SILMA's
# documented macOS workaround, and silma-tts is installed without it.
# Build: docker build -t rahla-narration-ar backend/scripts/narration/silma
FROM mambaorg/micromamba:1.5-jammy
USER root
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg build-essential && rm -rf /var/lib/apt/lists/*
RUN micromamba install -y -n base -c conda-forge python=3.12 pynini=2.1.6 pip && micromamba clean -a -y
ARG MAMBA_DOCKERFILE_ACTIVATE=1
RUN pip install --no-cache-dir torch torchaudio torchvision --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir onnxruntime \
 && pip install --no-cache-dir --no-deps silma-tts catt-tashkeel==1.0.2 nemo_text_processing==1.1.0 \
 && pip install --no-cache-dir "numpy<=1.26.4" tqdm cached_path click "ema_pytorch>=0.5.2" "hydra-core>=1.3.0" \
    librosa matplotlib pydub safetensors soundfile tomli torchcodec torchdiffeq transformers \
    transformers_stream_generator unidecode vocos "x_transformers>=1.31.14" cdifflib editdistance inflect \
    joblib pandas regex "sacremoses>=0.0.43" "setuptools>=65.5.1" wget wrapt gradio
# Other dependencies pull a newer torch from PyPI; torchaudio >= 2.9 reads audio
# through torchcodec, which then fails to load. Pin a coherent CPU set.
RUN pip install --no-cache-dir --force-reinstall --no-deps torch==2.8.0 torchaudio==2.8.0 torchvision==0.23.0 \
      --index-url https://download.pytorch.org/whl/cpu \
 && pip uninstall -y torchcodec
WORKDIR /work
