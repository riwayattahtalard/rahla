// Quran list + reader screens

const SURAHS = [
  { n: 1, en: 'Al-Fatiha', ar: 'الفاتحة', meaning: 'The Opening', verses: 7, type: 'Meccan' },
  { n: 2, en: 'Al-Baqarah', ar: 'البقرة', meaning: 'The Cow', verses: 286, type: 'Medinan' },
  { n: 3, en: "Aal-'Imran", ar: 'آل عمران', meaning: 'Family of Imran', verses: 200, type: 'Medinan' },
  { n: 4, en: 'An-Nisa', ar: 'النساء', meaning: 'The Women', verses: 176, type: 'Medinan' },
  { n: 18, en: 'Al-Kahf', ar: 'الكهف', meaning: 'The Cave', verses: 110, type: 'Meccan' },
  { n: 36, en: 'Ya-Sin', ar: 'يس', meaning: 'Ya Sin', verses: 83, type: 'Meccan' },
  { n: 55, en: 'Ar-Rahman', ar: 'الرحمن', meaning: 'The Merciful', verses: 78, type: 'Medinan' },
  { n: 67, en: 'Al-Mulk', ar: 'الملك', meaning: 'The Sovereignty', verses: 30, type: 'Meccan' },
  { n: 112, en: 'Al-Ikhlas', ar: 'الإخلاص', meaning: 'The Sincerity', verses: 4, type: 'Meccan' },
  { n: 113, en: 'Al-Falaq', ar: 'الفلق', meaning: 'The Daybreak', verses: 5, type: 'Meccan' },
  { n: 114, en: 'An-Nas', ar: 'الناس', meaning: 'Mankind', verses: 6, type: 'Meccan' },
];

function QuranScreen({ T, nav }) {
  const [tab, setTab] = React.useState('surah');
  return (
    <>
      <TopBar T={T} title="Al-Qur'an" arabic="القرآن الكريم" />

      {/* Last read card */}
      <div style={{ padding: '4px 22px 0' }}>
        <div style={{
          background: `linear-gradient(135deg, ${T.surface}, ${T.surfaceDeep})`,
          border: `1px solid ${T.hairline}`, borderRadius: 20, padding: '18px 20px',
          position: 'relative', overflow: 'hidden',
        }}>
          <IslamicPattern color={T.accent} opacity={T.dark ? 0.08 : 0.1} size={44} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: 11, letterSpacing: 1.5, color: T.muted, textTransform: 'uppercase', fontWeight: 600 }}>
              Continue Reading
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 10 }}>
              <div style={{
                fontFamily: '"Cormorant Garamond", serif', fontSize: 26,
                fontWeight: 500, fontStyle: 'italic', color: T.ink,
              }}>Al-Kahf</div>
              <div style={{ fontFamily: '"Amiri", serif', fontSize: 22, color: T.accentDeep, direction: 'rtl' }}>الكهف</div>
            </div>
            <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>
              Verse 32 of 110 · Juz 15
            </div>
            <div style={{ height: 4, background: T.hairline, borderRadius: 2, marginTop: 12, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: '29%', background: T.accent }} />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ padding: '20px 22px 0', display: 'flex', gap: 22, borderBottom: `1px solid ${T.hairline}` }}>
        {[['surah', 'Surah'], ['juz', 'Juz'], ['bookmark', 'Saved']].map(([id, l]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            background: 'transparent', border: 'none', padding: '8px 0 12px',
            color: tab === id ? T.ink : T.muted,
            borderBottom: `2px solid ${tab === id ? T.accent : 'transparent'}`,
            fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
            fontSize: 16, cursor: 'pointer', marginBottom: -1,
          }}>{l}</button>
        ))}
      </div>

      {/* Surah list */}
      <div style={{ padding: '4px 0 0' }}>
        {SURAHS.map(s => (
          <button key={s.n} onClick={() => nav('quranReader', { n: s.n })} style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 14,
            padding: '14px 22px', background: 'transparent', border: 'none',
            borderBottom: `1px solid ${T.hairline}`, cursor: 'pointer',
            color: T.ink, textAlign: 'left',
          }}>
            <div style={{
              width: 36, height: 36, position: 'relative',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
            }}>
              <svg width="36" height="36" viewBox="0 0 36 36" style={{ position: 'absolute', inset: 0 }}>
                <path d="M18 2 L26 7 L34 18 L26 29 L18 34 L10 29 L2 18 L10 7 Z"
                  fill="none" stroke={T.accent} strokeWidth="1" opacity="0.6" />
              </svg>
              <div style={{
                fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
                fontSize: 14, fontWeight: 500, color: T.accentDeep,
              }}>{s.n}</div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontFamily: '"Cormorant Garamond", serif', fontSize: 17,
                fontWeight: 500, color: T.ink, letterSpacing: 0.2,
              }}>{s.en}</div>
              <div style={{ fontSize: 11, color: T.muted, marginTop: 2, letterSpacing: 0.3 }}>
                {s.meaning} · {s.verses} verses · {s.type}
              </div>
            </div>
            <div style={{
              fontFamily: '"Amiri", serif', fontSize: 22,
              color: T.ink, direction: 'rtl',
            }}>{s.ar}</div>
          </button>
        ))}
      </div>
    </>
  );
}

function QuranReaderScreen({ T, nav, params }) {
  const n = params?.n || 1;
  const s = SURAHS.find(x => x.n === n) || SURAHS[0];
  const [playing, setPlaying] = React.useState(false);

  // Sample Al-Fatiha verses
  const verses = [
    { n: 1, ar: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', en: 'In the name of Allah, the Most Gracious, the Most Merciful.' },
    { n: 2, ar: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', en: 'All praise is due to Allah, Lord of all worlds.' },
    { n: 3, ar: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', en: 'The Most Gracious, the Most Merciful.' },
    { n: 4, ar: 'مَٰلِكِ يَوْمِ ٱلدِّينِ', en: 'Master of the Day of Judgment.' },
    { n: 5, ar: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', en: 'You alone we worship, and You alone we ask for help.' },
    { n: 6, ar: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', en: 'Guide us to the straight path.' },
    { n: 7, ar: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ', en: 'The path of those upon whom You have bestowed favor, not of those who earned anger, nor of those who are astray.' },
  ];

  return (
    <>
      <div style={{
        padding: '54px 20px 10px', display: 'flex', alignItems: 'center', gap: 10,
        position: 'relative', zIndex: 5,
      }}>
        <button onClick={() => nav('quran')} style={{
          background: 'transparent', border: 'none', cursor: 'pointer', color: T.ink, padding: 4,
        }}><Icons.back size={22} /></button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic', fontSize: 17, color: T.ink }}>
            {s.en}
          </div>
          <div style={{ fontSize: 11, color: T.muted, letterSpacing: 0.5 }}>
            {s.meaning} · Juz 1
          </div>
        </div>
        <button style={{
          background: 'transparent', border: 'none', cursor: 'pointer', color: T.muted, padding: 4,
        }}><Icons.bookmark size={20} /></button>
      </div>

      {/* Surah title ornament */}
      <div style={{ padding: '10px 22px 0', textAlign: 'center' }}>
        <div style={{
          border: `1px solid ${T.hairline}`, borderRadius: 16,
          padding: '22px 18px 18px', background: T.surface,
          position: 'relative', overflow: 'hidden',
        }}>
          <IslamicPattern color={T.accent} opacity={T.dark ? 0.05 : 0.07} size={36} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontFamily: '"Amiri", serif', fontSize: 32, color: T.ink, direction: 'rtl', fontWeight: 700 }}>
              {s.ar}
            </div>
            <Ornament color={T.accent} width={80} style={{ margin: '10px auto 0', opacity: 0.6 }} />
            <div style={{
              fontSize: 11, color: T.muted, letterSpacing: 1.5, textTransform: 'uppercase',
              marginTop: 8, fontWeight: 600,
            }}>{s.type} · {s.verses} verses</div>
          </div>
        </div>
      </div>

      {/* Verses */}
      <div style={{ padding: '16px 22px 0' }}>
        {verses.map((v, i) => (
          <div key={v.n} style={{
            padding: '18px 0',
            borderBottom: i < verses.length - 1 ? `1px solid ${T.hairline}` : 'none',
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, direction: 'rtl' }}>
              <div style={{
                width: 24, height: 24, flexShrink: 0, marginTop: 8,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                position: 'relative',
              }}>
                <svg width="24" height="24" viewBox="0 0 24 24" style={{ position: 'absolute', inset: 0 }}>
                  <path d="M12 2 L17 5 L22 12 L17 19 L12 22 L7 19 L2 12 L7 5 Z"
                    fill={T.dark ? 'rgba(200,169,106,0.1)' : 'rgba(201,154,143,0.12)'}
                    stroke={T.accent} strokeWidth="0.8" />
                </svg>
                <div style={{
                  fontFamily: '"Amiri", serif', fontSize: 11,
                  color: T.accentDeep, fontWeight: 600, position: 'relative',
                }}>{v.n}</div>
              </div>
              <div style={{
                flex: 1, fontFamily: '"Amiri", serif', fontSize: 24,
                lineHeight: 2.1, color: T.ink, textAlign: 'right',
              }}>{v.ar}</div>
            </div>
            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 15, color: T.muted, marginTop: 10, lineHeight: 1.55,
              paddingLeft: 36,
            }}>"{v.en}"</div>
          </div>
        ))}
      </div>

      {/* Audio bar */}
      <div style={{
        position: 'sticky', bottom: 20, margin: '22px 22px 0',
      }}>
        <div style={{
          background: T.ink, color: T.page, borderRadius: 18,
          padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12,
          boxShadow: '0 10px 30px rgba(0,0,0,0.15)',
        }}>
          <button onClick={() => setPlaying(p => !p)} style={{
            width: 36, height: 36, borderRadius: '50%', background: T.accent,
            border: 'none', color: '#fff', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{playing ? <Icons.pause size={15} /> : <Icons.play size={15} />}</button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, opacity: 0.6, letterSpacing: 0.3 }}>Mishary Alafasy</div>
            <div style={{ fontSize: 13, fontWeight: 500, marginTop: 2 }}>Play Surah {s.en}</div>
          </div>
          <Icons.volume size={18} />
        </div>
      </div>
    </>
  );
}

Object.assign(window, { QuranScreen, QuranReaderScreen });
