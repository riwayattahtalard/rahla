# Builds the bundled adhan sounds (mobile/assets/sounds) from "Beautiful adhan.ogg" (Wikimedia
# Commons, CC0, by Adam-synagda): trimmed, normalised to -1 dBFS, faded.
#   adhan.mp3        full adhan, mono 64 kbps (Android notification + in-app)
#   adhan_short.wav  first phrase, < 30 s (iOS notification sound limit)
# Needs PyAV + numpy (the asr/ image has both): download the .ogg to
# /tmp/beautiful.ogg, run, and copy /tmp/adhan.mp3 and /tmp/adhan_short.wav here.
import av, numpy as np, wave
RATE = 44100
c = av.open("/tmp/beautiful.ogg")
r = av.AudioResampler(format="flt", layout="mono", rate=RATE)
x = np.concatenate([g.to_ndarray().reshape(-1) for f in c.decode(audio=0) for g in r.resample(f)])

def cut(a, b, fade_in=0.05, fade_out=0.6):
    y = x[int(a * RATE):int(b * RATE)].copy()
    y *= 10 ** (-1 / 20) / np.abs(y).max()
    fi, fo = int(fade_in * RATE), int(fade_out * RATE)
    y[:fi] *= np.linspace(0, 1, fi); y[-fo:] *= np.linspace(1, 0, fo)
    return y

full = cut(0.6, 153.4, fade_out=1.0)
o = av.open("/tmp/adhan.mp3", "w")
st = o.add_stream("libmp3lame", rate=RATE, layout="mono"); st.bit_rate = 64000
frame_size = 1152
for i in range(0, len(full), frame_size):
    chunk = full[i:i + frame_size].astype(np.float32).reshape(1, -1)
    fr = av.AudioFrame.from_ndarray(chunk, format="flt", layout="mono"); fr.sample_rate = RATE
    for p in st.encode(fr): o.mux(p)
for p in st.encode(None): o.mux(p)
o.close()

short = cut(0.6, 17.3)
w = wave.open("/tmp/adhan_short.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
s22 = (short[0:len(short) // 2 * 2:2] + short[1:len(short) // 2 * 2:2]) / 2  # 44.1k → 22.05k, averaged (low-pass)
w.writeframes((np.clip(s22, -1, 1) * 32767).astype("<i2").tobytes()); w.close()
for f in ["/tmp/adhan.mp3", "/tmp/adhan_short.wav"]:
    k = av.open(f); print(f, round(float(k.duration / 1e6), 1), "s")
