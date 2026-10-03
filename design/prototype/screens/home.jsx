// Home screen — hero + category grid + prayer time strip

function HomeScreen({ T, nav, lang }) {
  const greeting = lang === 'ar' ? 'السلام عليكم' : 'Assalamu Alaikum';
  const subtitle = lang === 'ar' ? 'يوم مبارك، أمينة' : 'A blessed day, Amina';

  const next = { name: lang === 'ar' ? 'العصر' : 'Asr', time: '3:42 PM', in: '2h 14m' };

  const cats = [
    { id: 'morning', en: 'Morning', ar: 'أذكار الصباح', icon: 'sunrise', count: 28 },
    { id: 'evening', en: 'Evening', ar: 'أذكار المساء', icon: 'sunset', count: 26 },
    { id: 'sleep',   en: 'Before Sleep', ar: 'أذكار النوم', icon: 'moon', count: 14 },
    { id: 'wake',    en: 'Upon Waking', ar: 'أذكار الاستيقاظ', icon: 'sun', count: 8 },
    { id: 'after',   en: 'After Salah', ar: 'أدبار الصلوات', icon: 'mosque', count: 16 },
    { id: 'dua',     en: "Prophet's Duas", ar: 'أدعية نبوية', icon: 'heart', count: 42 },
  ];

  return (
    <>
      {/* Header */}
      <div style={{ padding: '0 22px', position: 'relative' }}>
        <div style={{
          fontFamily: '"Inter", sans-serif', fontSize: 12,
          color: T.muted, letterSpacing: 1.4, textTransform: 'uppercase',
        }}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
        <div style={{
          fontFamily: '"Cormorant Garamond", serif', fontSize: 32,
          fontWeight: 500, color: T.ink, marginTop: 4,
          fontStyle: 'italic', letterSpacing: 0.3,
        }}>{greeting}</div>
        <div style={{ fontSize: 14, color: T.muted, marginTop: 2 }}>{subtitle}</div>
      </div>

      {/* Hero card — next prayer */}
      <div style={{ padding: '22px 22px 0' }}>
        <div style={{
          position: 'relative', overflow: 'hidden',
          background: T.dark
            ? `linear-gradient(135deg, ${T.surface}, ${T.surfaceDeep})`
            : `linear-gradient(135deg, ${T.surface}, ${T.surfaceDeep})`,
          border: `1px solid ${T.hairline}`,
          borderRadius: 22, padding: '22px 22px 20px',
        }}>
          <IslamicPattern color={T.accent} opacity={T.dark ? 0.1 : 0.12} size={48} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 11, letterSpacing: 1.6, color: T.muted, textTransform: 'uppercase', fontWeight: 500 }}>
                Next Prayer
              </div>
              <div style={{ fontSize: 11, color: T.accentDeep, fontWeight: 600 }}>in {next.in}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginTop: 10 }}>
              <div style={{
                fontFamily: '"Cormorant Garamond", serif', fontSize: 44,
                fontWeight: 500, color: T.ink, fontStyle: 'italic',
                letterSpacing: 0.5, lineHeight: 1,
              }}>{next.name}</div>
              <div style={{ fontFamily: '"Amiri", serif', fontSize: 26, color: T.accent, direction: 'rtl' }}>العصر</div>
            </div>
            <div style={{ marginTop: 6, fontSize: 13, color: T.muted, letterSpacing: 0.4 }}>
              {next.time} · San Francisco
            </div>
            <Ornament color={T.accent} width={80} style={{ marginTop: 14, opacity: 0.7 }} />
          </div>
        </div>
      </div>

      {/* Prayer strip */}
      <div style={{ padding: '18px 22px 0', display: 'flex', gap: 8, overflowX: 'auto' }}>
        {[
          { n: 'Fajr', t: '5:12', done: true },
          { n: 'Dhuhr', t: '12:48', done: true },
          { n: 'Asr', t: '3:42', now: true },
          { n: "Maghrib", t: '6:54', done: false },
          { n: 'Isha', t: '8:18', done: false },
        ].map(p => (
          <div key={p.n} style={{
            flex: 1, minWidth: 56,
            padding: '10px 8px', borderRadius: 14, textAlign: 'center',
            background: p.now ? T.accent : (T.dark ? 'rgba(241,239,232,0.04)' : 'rgba(255,247,241,0.6)'),
            border: `1px solid ${p.now ? 'transparent' : T.hairline}`,
            color: p.now ? '#fff' : (p.done ? T.muted : T.ink),
          }}>
            <div style={{ fontSize: 10, letterSpacing: 0.8, opacity: 0.85, textTransform: 'uppercase', fontWeight: 600 }}>
              {p.n}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 3 }}>{p.t}</div>
            {p.done && !p.now && (
              <div style={{ marginTop: 4, display: 'flex', justifyContent: 'center', opacity: 0.5 }}>
                <Icons.check size={10} stroke={2.5} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Category grid */}
      <div style={{ padding: '26px 22px 0' }}>
        <div style={{
          display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12,
        }}>
          <div style={{
            fontFamily: '"Cormorant Garamond", serif', fontSize: 22, fontStyle: 'italic',
            color: T.ink, letterSpacing: 0.3,
          }}>Remembrance</div>
          <div style={{ fontFamily: '"Amiri", serif', fontSize: 18, color: T.muted }}>الأذكار</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {cats.map(c => {
            const Icon = Icons[c.icon];
            return (
              <button key={c.id} onClick={() => nav('dhikr', { cat: c.id })} style={{
                background: T.surface, border: `1px solid ${T.hairline}`,
                borderRadius: 18, padding: '16px 14px', textAlign: 'left',
                cursor: 'pointer', color: T.ink,
                position: 'relative', overflow: 'hidden',
                minHeight: 112,
              }}>
                <div style={{
                  width: 34, height: 34, borderRadius: 10,
                  background: T.dark ? 'rgba(200,169,106,0.15)' : 'rgba(201,154,143,0.18)',
                  color: T.accentDeep,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={18} stroke={1.6} />
                </div>
                <div style={{
                  marginTop: 16,
                  fontFamily: '"Cormorant Garamond", serif', fontSize: 18,
                  color: T.ink, letterSpacing: 0.2, fontWeight: 500,
                }}>{c.en}</div>
                <div style={{
                  fontFamily: '"Amiri", serif', fontSize: 14, color: T.muted,
                  direction: 'rtl', marginTop: 2,
                }}>{c.ar}</div>
                <div style={{
                  position: 'absolute', bottom: 12, right: 14,
                  fontSize: 11, color: T.muted, fontWeight: 500,
                }}>{c.count}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Verse of the day */}
      <div style={{ padding: '26px 22px 0' }}>
        <div style={{
          background: T.surface, borderRadius: 20, padding: '22px 22px',
          border: `1px solid ${T.hairline}`,
          position: 'relative', overflow: 'hidden',
        }}>
          <div style={{
            fontSize: 11, letterSpacing: 1.6, color: T.muted,
            textTransform: 'uppercase', fontWeight: 500,
          }}>Verse of the Day · 2:286</div>
          <div style={{
            fontFamily: '"Amiri", serif', fontSize: 24, lineHeight: 1.9,
            color: T.ink, direction: 'rtl', marginTop: 14, textAlign: 'center',
          }}>
            لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا
          </div>
          <div style={{
            fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
            fontSize: 15, color: T.muted, textAlign: 'center', marginTop: 10,
            lineHeight: 1.5,
          }}>
            "Allah does not burden a soul beyond that it can bear."
          </div>
          <Ornament color={T.accent} width={60} style={{ margin: '14px auto 0', opacity: 0.6 }} />
        </div>
      </div>

      {/* Quick actions */}
      <div style={{ padding: '18px 22px 0', display: 'flex', gap: 10 }}>
        <button onClick={() => nav('tasbih')} style={quickBtn(T)}>
          <Icons.beads size={18} />
          <span>Tasbih</span>
        </button>
        <button onClick={() => nav('qibla')} style={quickBtn(T)}>
          <Icons.compass size={18} />
          <span>Qibla</span>
        </button>
        <button onClick={() => nav('favorites')} style={quickBtn(T)}>
          <Icons.heart size={18} />
          <span>Saved</span>
        </button>
      </div>
    </>
  );
}

function quickBtn(T) {
  return {
    flex: 1, background: 'transparent',
    border: `1px solid ${T.hairlineStrong}`,
    borderRadius: 14, padding: '12px 8px',
    color: T.ink, cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    gap: 8, fontSize: 13, fontWeight: 500,
    fontFamily: '"Inter", sans-serif',
  };
}

Object.assign(window, { HomeScreen });
