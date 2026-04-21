// Azkar category list screen

const AZKAR_CATS = {
  morning: { en: 'Morning Remembrance', ar: 'أذكار الصباح', icon: 'sunrise' },
  evening: { en: 'Evening Remembrance', ar: 'أذكار المساء', icon: 'sunset' },
  sleep:   { en: 'Before Sleep', ar: 'أذكار النوم', icon: 'moon' },
  wake:    { en: 'Upon Waking', ar: 'أذكار الاستيقاظ', icon: 'sun' },
  after:   { en: 'After Prayer', ar: 'أدبار الصلوات', icon: 'mosque' },
  dua:     { en: "Prophet's Duas", ar: 'أدعية نبوية', icon: 'heart' },
};

function AzkarListScreen({ T, nav }) {
  const groups = [
    { title: 'Daily', items: ['morning', 'evening'] },
    { title: 'Rest & Rise', items: ['sleep', 'wake'] },
    { title: 'Salah & Supplication', items: ['after', 'dua'] },
  ];

  return (
    <>
      <TopBar T={T} title="Azkar" arabic="الأذكار" />
      <div style={{
        padding: '0 22px', fontSize: 14, color: T.muted,
        lineHeight: 1.55, marginTop: -4,
      }}>
        Collections of authentic remembrances for every moment of your day.
      </div>

      {/* Search */}
      <div style={{ padding: '18px 22px 0' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: T.surface, border: `1px solid ${T.hairline}`,
          borderRadius: 14, padding: '11px 14px', color: T.muted,
        }}>
          <Icons.search size={16} />
          <span style={{ fontSize: 14 }}>Search azkar and duas</span>
        </div>
      </div>

      {/* Groups */}
      <div style={{ padding: '10px 0 0' }}>
        {groups.map(g => (
          <div key={g.title} style={{ marginTop: 22 }}>
            <div style={{
              padding: '0 26px 8px',
              fontSize: 11, letterSpacing: 1.5, fontWeight: 600,
              color: T.muted, textTransform: 'uppercase',
            }}>{g.title}</div>
            <div style={{
              margin: '0 22px', background: T.surface,
              border: `1px solid ${T.hairline}`, borderRadius: 18,
              overflow: 'hidden',
            }}>
              {g.items.map((id, i) => {
                const c = AZKAR_CATS[id];
                const Icon = Icons[c.icon];
                return (
                  <button key={id} onClick={() => nav('dhikr', { cat: id })} style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    width: '100%', padding: '14px 16px',
                    background: 'transparent', border: 'none',
                    borderTop: i > 0 ? `1px solid ${T.hairline}` : 'none',
                    cursor: 'pointer', color: T.ink, textAlign: 'left',
                  }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: 10,
                      background: T.dark ? 'rgba(200,169,106,0.15)' : 'rgba(201,154,143,0.18)',
                      color: T.accentDeep,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}>
                      <Icon size={18} stroke={1.6} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        fontFamily: '"Cormorant Garamond", serif',
                        fontSize: 18, fontWeight: 500, letterSpacing: 0.2,
                      }}>{c.en}</div>
                      <div style={{
                        fontFamily: '"Amiri", serif', fontSize: 14,
                        color: T.muted, direction: 'rtl', marginTop: 2,
                      }}>{c.ar}</div>
                    </div>
                    <Icons.forward size={14} stroke={1.8} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Tip */}
      <div style={{ padding: '26px 22px 0' }}>
        <div style={{
          background: T.dark ? 'rgba(200,169,106,0.08)' : 'rgba(201,154,143,0.12)',
          border: `1px solid ${T.hairline}`, borderRadius: 16, padding: '14px 16px',
          display: 'flex', gap: 12, alignItems: 'flex-start',
        }}>
          <div style={{ color: T.accentDeep, marginTop: 2 }}><Icons.flame size={16} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>7-day streak</div>
            <div style={{ fontSize: 12, color: T.muted, marginTop: 2, lineHeight: 1.5 }}>
              You've completed morning azkar every day this week.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

Object.assign(window, { AzkarListScreen, AZKAR_CATS });
