# Builds the Fajr adhan (mobile/assets/sounds) from "Eid al-Fitr Fajr azan at Malmö Mosque -
# 19 August 2012.webm" (Wikimedia Commons, CC BY 3.0, Islamic Center Malmö, muezzin Besim
# Azemi): the adhan only (12.4 s → 234.6 s: the noise before and the dua after are cut),
# normalised to -1 dBFS, faded. Contains « الصلاة خير من النوم » twice (188 s and 198 s in the
# source, checked with the asr/ Whisper model).
#   adhan_fajr.mp3        full adhan, mono 64 kbps (Android notification + in-app)
#   adhan_fajr_short.wav  first phrase, < 30 s (iOS notification sound limit)
# Needs PyAV + numpy (the asr/ image has both): copy the .webm to /tmp/malmo.webm in the
# container, run, and copy /tmp/adhan_fajr.mp3 and /tmp/adhan_fajr_short.wav here.
import av, numpy as np, wave
RATE = 44100
c = av.open("/tmp/malmo.webm")
r = av.AudioResampler(format="flt", layout="mono", rate=RATE)
x = np.concatenate([g.to_ndarray().reshape(-1) for f in c.decode(audio=0) for g in r.resample(f)])

def cut(a, b, fade_in=0.3, fade_out=1.0):
    y = x[int(a * RATE):int(b * RATE)].copy()
    y *= 10 ** (-1 / 20) / np.abs(y).max()
    fi, fo = int(fade_in * RATE), int(fade_out * RATE)
    y[:fi] *= np.linspace(0, 1, fi); y[-fo:] *= np.linspace(1, 0, fo)
    return y

full = cut(12.4, 234.6, fade_out=1.5)
o = av.open("/tmp/adhan_fajr.mp3", "w")
st = o.add_stream("libmp3lame", rate=RATE, layout="mono"); st.bit_rate = 64000
frame_size = 1152
for i in range(0, len(full), frame_size):
    chunk = full[i:i + frame_size].astype(np.float32).reshape(1, -1)
    fr = av.AudioFrame.from_ndarray(chunk, format="flt", layout="mono"); fr.sample_rate = RATE
    for p in st.encode(fr): o.mux(p)
for p in st.encode(None): o.mux(p)
o.close()

short = cut(12.4, 26.8)
w = wave.open("/tmp/adhan_fajr_short.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
s22 = (short[0:len(short) // 2 * 2:2] + short[1:len(short) // 2 * 2:2]) / 2  # 44.1k → 22.05k, averaged (low-pass)
w.writeframes((np.clip(s22, -1, 1) * 32767).astype("<i2").tobytes()); w.close()
clipped = float(np.mean(np.abs(x[int(12.4 * RATE):int(234.6 * RATE)]) > 0.99))
print("clipped samples in the source:", f"{clipped:.4%}")
for f in ["/tmp/adhan_fajr.mp3", "/tmp/adhan_fajr_short.wav"]:
    k = av.open(f); print(f, round(float(k.duration / 1e6), 1), "s")
