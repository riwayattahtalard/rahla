// Dhikr reader — scrollable Arabic text with count-down taps per dhikr

const DHIKR_DATA = {
  morning: [
    {
      ar: 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ ۞ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ',
      tr: 'A‘ūdhu billāhi min ash-shayṭāni-r-rajīm. Allāhu lā ilāha illā huwa-l-ḥayyu-l-qayyūm...',
      en: 'Allah — there is no deity except Him, the Ever-Living, the Sustainer of existence. Neither drowsiness overtakes Him nor sleep.',
      ref: 'Ayat al-Kursi · Al-Baqarah 2:255',
      count: 1,
    },
    {
      ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
      tr: 'Bismillāhilladhī lā yaḍurru ma‘a-smihi shay’un fī-l-arḍi wa lā fī-s-samā’…',
      en: 'In the name of Allah with whose name nothing in the earth or the heavens can cause harm, and He is the All-Hearing, the All-Knowing.',
      ref: 'Abu Dawud · Tirmidhi',
      count: 3,
    },
    {
      ar: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا',
      tr: 'Raḍītu billāhi rabban, wa bil-Islāmi dīnan, wa bi-Muḥammadin ﷺ nabiyyā.',
      en: 'I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad ﷺ as my Prophet.',
      ref: 'Abu Dawud',
      count: 3,
    },
  ],
};

function DhikrReaderScreen({ T, nav, params, lang }) {
  const cat = params?.cat || 'morning';
  const list = DHIKR_DATA[cat] || DHIKR_DATA.morning;
  const catInfo = AZKAR_CATS[cat] || AZKAR_CATS.morning;

  const [idx, setIdx] = React.useState(0);
  const [remaining, setRemaining] = React.useState(list[0].count);
  const [playing, setPlaying] = React.useState(false);
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    setRemaining(list[idx].count);
    setSaved(false);
  }, [idx]);

  const tap = () => {
    if (remaining > 1) setRemaining(r => r - 1);
    else if (remaining === 1) {
      setRemaining(0);
      if (idx < list.length - 1) setTimeout(() => setIdx(i => i + 1), 450);
    }
  };

  const d = list[idx];
  const progress = ((idx) / list.length) * 100;

  return (
    <>
      {/* Compact header */}
      <div style={{
        padding: '54px 20px 12px', display: 'flex',
        alignItems: 'center', gap: 12, position: 'relative', zIndex: 5,
      }}>
        <button onClick={() => nav('azkar')} style={{
          background: 'transparent', border: 'none', cursor: 'pointer', color: T.ink, padding: 4,
        }}>
          <Icons.back size={22} />
        </button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{
            fontFamily: '"Amiri", serif', fontSize: 18,
            color: T.ink, direction: 'rtl',
          }}>{catInfo.ar}</div>
          <div style={{
            fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
            fontSize: 13, color: T.muted, letterSpacing: 0.3,
          }}>{catInfo.en}</div>
        </div>
        <button onClick={() => setSaved(s => !s)} style={{
          background: 'transparent', border: 'none', cursor: 'pointer',
          color: saved ? T.accent : T.muted, padding: 4,
        }}>
          <Icons.bookmark size={20} />
        </button>
      </div>

      {/* Progress */}
      <div style={{ padding: '0 22px' }}>
        <div style={{
          height: 3, background: T.hairline, borderRadius: 2, overflow: 'hidden',
        }}>
          <div style={{
            height: '100%', width: `${progress}%`, background: T.accent,
            transition: 'width 0.4s',
          }} />
        </div>
        <div style={{
          display: 'flex', justifyContent: 'space-between', marginTop: 8,
          fontSize: 11, color: T.muted, letterSpacing: 1, textTransform: 'uppercase',
        }}>
          <span>{idx + 1} of {list.length}</span>
          <span>{d.ref}</span>
        </div>
      </div>

      {/* Dhikr card */}
      <div style={{ padding: '20px 22px 0' }}>
        <div style={{
          background: T.surface, borderRadius: 22,
          border: `1px solid ${T.hairline}`,
          padding: '22px 22px 18px',
          position: 'relative', overflow: 'hidden',
        }}>
          <IslamicPattern color={T.accent} opacity={T.dark ? 0.04 : 0.05} size={40} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <BismillahArch color={T.accent} width={120} />
            <div style={{
              fontFamily: '"Amiri", serif', fontSize: 26,
              lineHeight: 2.1, color: T.ink, direction: 'rtl',
              textAlign: 'right', marginTop: 16,
            }}>{d.ar}</div>

            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 15, color: T.muted, marginTop: 16, lineHeight: 1.6,
              letterSpacing: 0.2,
            }}>{d.tr}</div>

            <div style={{
              fontSize: 14, color: T.ink, marginTop: 12, lineHeight: 1.55,
              opacity: 0.8,
            }}>{d.en}</div>

            <Ornament color={T.accent} width={60} style={{ margin: '18px 0 0', opacity: 0.5 }} />
          </div>
        </div>
      </div>

      {/* Audio + count */}
      <div style={{ padding: '18px 22px 0' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          background: T.surface, border: `1px solid ${T.hairline}`,
          borderRadius: 16, padding: '12px 14px',
        }}>
          <button onClick={() => setPlaying(p => !p)} style={{
            width: 36, height: 36, borderRadius: '50%',
            background: T.accent, color: '#fff',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {playing ? <Icons.pause size={16} /> : <Icons.play size={16} />}
          </button>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, color: T.muted, letterSpacing: 0.3 }}>Recitation</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: T.ink, marginTop: 2 }}>
              Mishary Alafasy · 0:{playing ? '14' : '00'} / 0:42
            </div>
          </div>
          <Icons.volume size={18} />
        </div>
      </div>

      {/* Tap to count */}
      <div style={{ padding: '18px 22px 0' }}>
        <button onClick={tap} style={{
          width: '100%', padding: '18px',
          background: remaining === 0 ? T.accent : T.surface,
          color: remaining === 0 ? '#fff' : T.ink,
          border: `1px solid ${remaining === 0 ? 'transparent' : T.hairlineStrong}`,
          borderRadius: 18, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          fontFamily: '"Inter", sans-serif',
          transition: 'all 0.2s',
        }}>
          <span style={{ fontSize: 13, letterSpacing: 1, textTransform: 'uppercase', fontWeight: 600 }}>
            {remaining === 0 ? 'Completed' : 'Tap to count'}
          </span>
          <span style={{
            fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
            fontSize: 28, fontWeight: 500,
          }}>{remaining} / {d.count}</span>
        </button>
      </div>

      {/* Prev/Next */}
      <div style={{ padding: '14px 22px 0', display: 'flex', gap: 10 }}>
        <button disabled={idx === 0} onClick={() => setIdx(i => i - 1)} style={{
          flex: 1, padding: '12px', borderRadius: 14,
          background: 'transparent', border: `1px solid ${T.hairlineStrong}`,
          color: idx === 0 ? T.subtle : T.ink, cursor: idx === 0 ? 'default' : 'pointer',
          fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}><Icons.back size={14} /> Previous</button>
        <button disabled={idx === list.length - 1} onClick={() => setIdx(i => i + 1)} style={{
          flex: 1, padding: '12px', borderRadius: 14,
          background: T.ink, color: T.page, border: 'none',
          cursor: idx === list.length - 1 ? 'default' : 'pointer',
          opacity: idx === list.length - 1 ? 0.4 : 1,
          fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}>Next <Icons.forward size={14} /></button>
      </div>
    </>
  );
}

Object.assign(window, { DhikrReaderScreen });
