// Qibla compass + Prayer times + Favorites + Settings screens

// ─────────────────────────────────────────────────────────────
// Qibla
// ─────────────────────────────────────────────────────────────
function QiblaScreen({ T, nav }) {
  const [heading, setHeading] = React.useState(287); // qibla bearing
  const [current, setCurrent] = React.useState(0); // phone heading
  const diff = ((heading - current + 360) % 360);
  const aligned = diff < 4 || diff > 356;

  // slowly oscillate compass to feel live
  React.useEffect(() => {
    const id = setInterval(() => setCurrent(c => (c + 0.6) % 360), 80);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      <TopBar T={T} title="Qibla" arabic="القِبْلَة" />
      <div style={{ padding: '0 22px', fontSize: 13, color: T.muted, lineHeight: 1.55 }}>
        Point the top of your device toward the star.
      </div>

      {/* Compass */}
      <div style={{ padding: '28px 22px 0', display: 'flex', justifyContent: 'center' }}>
        <div style={{
          position: 'relative', width: 300, height: 300,
        }}>
          {/* outer ticks */}
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            transform: `rotate(${-current}deg)`, transition: 'transform 0.15s linear',
          }}>
            <svg width="300" height="300" viewBox="0 0 300 300">
              <circle cx="150" cy="150" r="140" fill="none" stroke={T.hairlineStrong} strokeWidth="1" />
              <circle cx="150" cy="150" r="118" fill="none" stroke={T.hairline} strokeWidth="1" />
              {Array.from({ length: 72 }).map((_, i) => {
                const a = (i * 5) * Math.PI / 180;
                const r1 = i % 9 === 0 ? 128 : 134;
                const r2 = 140;
                const x1 = 150 + Math.cos(a - Math.PI/2) * r1;
                const y1 = 150 + Math.sin(a - Math.PI/2) * r1;
                const x2 = 150 + Math.cos(a - Math.PI/2) * r2;
                const y2 = 150 + Math.sin(a - Math.PI/2) * r2;
                return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke={T.ink} strokeWidth={i % 9 === 0 ? 1.5 : 0.6} opacity="0.4" />;
              })}
              {/* NSEW */}
              {[['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([l, a]) => {
                const r = 100;
                const x = 150 + Math.cos((a - 90) * Math.PI / 180) * r;
                const y = 150 + Math.sin((a - 90) * Math.PI / 180) * r;
                return <text key={l} x={x} y={y + 5} textAnchor="middle"
                  fill={l === 'N' ? T.accent : T.muted}
                  fontSize="13" fontWeight="600"
                  style={{ fontFamily: 'Inter' }}>{l}</text>;
              })}

              {/* Qibla marker */}
              <g transform={`rotate(${heading} 150 150)`}>
                <line x1="150" y1="150" x2="150" y2="18" stroke={T.accent} strokeWidth="1" strokeDasharray="2 3" opacity="0.5" />
                <g transform="translate(150, 20)">
                  <path d="M0 -12 L10 0 L0 12 L-10 0 Z" fill={T.accent} />
                  <circle cx="0" cy="0" r="3" fill={T.page} />
                </g>
              </g>
            </svg>
          </div>

          {/* center Kaaba */}
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            width: 96, height: 96, borderRadius: '50%',
            background: aligned ? T.accent : T.surface,
            border: `1px solid ${T.hairlineStrong}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexDirection: 'column', transition: 'background 0.4s',
            boxShadow: aligned ? `0 0 0 10px ${T.accent}22` : 'none',
          }}>
            <div style={{
              fontFamily: '"Amiri", serif', fontSize: 20,
              color: aligned ? '#fff' : T.ink, direction: 'rtl', fontWeight: 700,
            }}>الكعبة</div>
            <div style={{
              fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase',
              color: aligned ? 'rgba(255,255,255,0.7)' : T.muted, marginTop: 2, fontWeight: 600,
            }}>Mecca</div>
          </div>

          {/* fixed needle at top */}
          <div style={{
            position: 'absolute', top: -4, left: '50%', transform: 'translateX(-50%)',
            width: 0, height: 0,
            borderLeft: '8px solid transparent',
            borderRight: '8px solid transparent',
            borderTop: `12px solid ${T.ink}`,
          }} />
        </div>
      </div>

      {/* readout */}
      <div style={{
        padding: '28px 22px 0', display: 'flex', gap: 10,
      }}>
        <StatCard T={T} label="Bearing" value={`${Math.round(heading)}°`} />
        <StatCard T={T} label="Distance" value="12,384 km" />
        <StatCard T={T} label="From" value="SFO" />
      </div>

      {/* status */}
      <div style={{ padding: '20px 22px 0' }}>
        <div style={{
          background: aligned ? T.accent : T.surface,
          color: aligned ? '#fff' : T.ink,
          border: `1px solid ${aligned ? 'transparent' : T.hairline}`,
          borderRadius: 16, padding: '14px 16px',
          display: 'flex', alignItems: 'center', gap: 12,
          transition: 'background 0.4s',
        }}>
          {aligned ? <Icons.check size={18} stroke={2.2} /> : <Icons.compass size={18} />}
          <div style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>
            {aligned
              ? 'Facing the Kaaba'
              : `Turn ${diff < 180 ? 'right' : 'left'} ${Math.round(Math.min(diff, 360 - diff))}°`}
          </div>
        </div>
      </div>
    </>
  );
}

function StatCard({ T, label, value }) {
  return (
    <div style={{
      flex: 1, background: T.surface, border: `1px solid ${T.hairline}`,
      borderRadius: 14, padding: '12px 12px', textAlign: 'center',
    }}>
      <div style={{ fontSize: 10, letterSpacing: 1.2, color: T.muted, textTransform: 'uppercase', fontWeight: 600 }}>
        {label}
      </div>
      <div style={{
        fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
        fontSize: 20, fontWeight: 500, color: T.ink, marginTop: 4,
      }}>{value}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Prayer times
// ─────────────────────────────────────────────────────────────
function PrayerTimesScreen({ T, nav }) {
  const times = [
    { en: 'Fajr', ar: 'الفجر', t: '5:12 AM', icon: 'sunrise', done: true },
    { en: 'Sunrise', ar: 'الشروق', t: '6:34 AM', icon: 'sun', done: true, nonFard: true },
    { en: 'Dhuhr', ar: 'الظهر', t: '12:48 PM', icon: 'sun', done: true },
    { en: 'Asr', ar: 'العصر', t: '3:42 PM', icon: 'sun', now: true },
    { en: 'Maghrib', ar: 'المغرب', t: '6:54 PM', icon: 'sunset' },
    { en: 'Isha', ar: 'العشاء', t: '8:18 PM', icon: 'moon' },
  ];

  return (
    <>
      <TopBar T={T} title="Prayer Times" arabic="مواقيت الصلاة" />

      {/* location */}
      <div style={{ padding: '0 22px' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '10px 14px', background: T.surface,
          border: `1px solid ${T.hairline}`, borderRadius: 12,
        }}>
          <Icons.globe size={15} />
          <div style={{ flex: 1, fontSize: 13 }}>San Francisco, California</div>
          <div style={{ fontSize: 11, color: T.muted }}>ISNA</div>
        </div>
      </div>

      {/* date */}
      <div style={{
        padding: '16px 22px 0', display: 'flex',
        justifyContent: 'space-between', alignItems: 'baseline',
      }}>
        <div>
          <div style={{
            fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
            fontSize: 22, color: T.ink,
          }}>Saturday, April 18</div>
          <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>30 Shawwal 1447</div>
        </div>
        <button style={{
          background: 'transparent', border: `1px solid ${T.hairlineStrong}`,
          borderRadius: 999, padding: '6px 12px',
          color: T.ink, fontSize: 12, cursor: 'pointer',
        }}>Today</button>
      </div>

      {/* Times list */}
      <div style={{ padding: '16px 22px 0' }}>
        {times.map((p, i) => {
          const Icon = Icons[p.icon];
          return (
            <div key={p.en} style={{
              display: 'flex', alignItems: 'center', gap: 14,
              padding: '16px 0',
              borderBottom: i < times.length - 1 ? `1px solid ${T.hairline}` : 'none',
              opacity: p.nonFard ? 0.6 : 1,
            }}>
              <div style={{
                width: 40, height: 40, borderRadius: 12,
                background: p.now ? T.accent : (T.dark ? 'rgba(241,239,232,0.06)' : 'rgba(201,154,143,0.14)'),
                color: p.now ? '#fff' : T.accentDeep,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <Icon size={20} stroke={1.6} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{
                  display: 'flex', alignItems: 'baseline', gap: 10,
                }}>
                  <div style={{
                    fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
                    fontSize: 20, color: T.ink, fontWeight: p.now ? 600 : 500,
                  }}>{p.en}</div>
                  <div style={{ fontFamily: '"Amiri", serif', fontSize: 15, color: T.muted, direction: 'rtl' }}>{p.ar}</div>
                </div>
                {p.now && (
                  <div style={{ fontSize: 11, color: T.accent, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', marginTop: 2 }}>
                    Now · 2h 14m remaining
                  </div>
                )}
              </div>
              <div style={{
                fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
                fontSize: 22, color: p.now ? T.accent : T.ink,
                fontWeight: p.now ? 600 : 400,
              }}>{p.t}</div>
              {p.done && !p.now && (
                <div style={{ color: T.muted, marginLeft: 8 }}><Icons.check size={14} stroke={2.2} /></div>
              )}
              {!p.done && !p.now && !p.nonFard && (
                <div style={{
                  width: 16, height: 16, borderRadius: '50%',
                  border: `1.5px solid ${T.hairlineStrong}`, marginLeft: 8,
                }} />
              )}
            </div>
          );
        })}
      </div>

      {/* Reminder */}
      <div style={{ padding: '18px 22px 0' }}>
        <div style={{
          background: T.surface, border: `1px solid ${T.hairline}`,
          borderRadius: 14, padding: '12px 14px',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <Icons.bell size={16} />
          <div style={{ flex: 1, fontSize: 13 }}>Adhan reminders enabled</div>
          <div style={{ fontSize: 11, color: T.accent, fontWeight: 600 }}>ON</div>
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Favorites
// ─────────────────────────────────────────────────────────────
function FavoritesScreen({ T, nav }) {
  const items = [
    { type: 'Dhikr', en: 'Morning Remembrance', detail: '3 saved', icon: 'sunrise' },
    { type: 'Verse', en: 'Al-Baqarah 2:255', detail: 'Ayat al-Kursi', icon: 'book' },
    { type: 'Dua', en: 'For forgiveness', detail: 'Sayyid al-Istighfar', icon: 'heart' },
    { type: 'Surah', en: 'Al-Kahf', detail: 'Chapter 18', icon: 'book' },
    { type: 'Dhikr', en: "Upon waking", detail: '1 saved', icon: 'sun' },
  ];
  return (
    <>
      <TopBar T={T} title="Saved" arabic="المحفوظات" />
      <div style={{ padding: '0 22px', fontSize: 13, color: T.muted, lineHeight: 1.55, marginBottom: 4 }}>
        Your bookmarked verses, azkar, and duas.
      </div>
      <div style={{ padding: '16px 0 0' }}>
        {items.map((it, i) => {
          const Icon = Icons[it.icon];
          return (
            <div key={i} style={{
              margin: '0 22px 10px', padding: '14px 16px',
              background: T.surface, border: `1px solid ${T.hairline}`,
              borderRadius: 16, display: 'flex', alignItems: 'center', gap: 14,
            }}>
              <div style={{
                width: 34, height: 34, borderRadius: 10,
                background: T.dark ? 'rgba(200,169,106,0.15)' : 'rgba(201,154,143,0.18)',
                color: T.accentDeep,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <Icon size={16} stroke={1.6} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, letterSpacing: 1.5, color: T.muted, textTransform: 'uppercase', fontWeight: 600 }}>
                  {it.type}
                </div>
                <div style={{
                  fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
                  fontSize: 17, fontWeight: 500, color: T.ink, marginTop: 2,
                }}>{it.en}</div>
                <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{it.detail}</div>
              </div>
              <div style={{ color: T.accent }}><Icons.heart size={16} /></div>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Settings / More
// ─────────────────────────────────────────────────────────────
function MoreScreen({ T, nav, lang, setLang, themeKey, setThemeKey }) {
  const themes = [
    { k: 'rose', color: '#C99A8F' },
    { k: 'neutral', color: '#B88A5C' },
    { k: 'emerald', color: '#1F2B27' },
    { k: 'blue', color: '#6F98A8' },
  ];
  return (
    <>
      <TopBar T={T} title="Settings" arabic="الإعدادات" />

      {/* Theme picker */}
      <div style={{ padding: '0 22px' }}>
        <Label T={T}>Theme</Label>
        <div style={{
          background: T.surface, border: `1px solid ${T.hairline}`,
          borderRadius: 16, padding: '14px 16px',
          display: 'flex', gap: 12, justifyContent: 'space-around',
        }}>
          {themes.map(t => (
            <button key={t.k} onClick={() => setThemeKey(t.k)} style={{
              background: 'transparent', border: 'none', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
              color: T.ink,
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: '50%',
                background: t.color,
                border: `2px solid ${themeKey === t.k ? T.accent : 'transparent'}`,
                boxShadow: themeKey === t.k ? `0 0 0 2px ${T.page}` : 'none',
                transition: 'all 0.2s',
              }} />
              <div style={{
                fontSize: 11, letterSpacing: 0.5, textTransform: 'capitalize',
                fontWeight: themeKey === t.k ? 600 : 500,
                color: themeKey === t.k ? T.ink : T.muted,
              }}>{THEMES[t.k].name}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Language */}
      <div style={{ padding: '22px 22px 0' }}>
        <Label T={T}>Language</Label>
        <div style={{
          background: T.surface, border: `1px solid ${T.hairline}`,
          borderRadius: 16, padding: 6, display: 'flex', gap: 4,
        }}>
          {[['en', 'English'], ['ar', 'العربية']].map(([k, l]) => (
            <button key={k} onClick={() => setLang(k)} style={{
              flex: 1, padding: '10px', borderRadius: 11,
              background: lang === k ? T.ink : 'transparent',
              color: lang === k ? T.page : T.ink,
              border: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 500,
              fontFamily: k === 'ar' ? '"Amiri", serif' : '"Inter", sans-serif',
            }}>{l}</button>
          ))}
        </div>
      </div>

      {/* Settings list */}
      <div style={{ padding: '22px 22px 0' }}>
        <Label T={T}>Preferences</Label>
        <div style={{
          background: T.surface, border: `1px solid ${T.hairline}`,
          borderRadius: 16, overflow: 'hidden',
        }}>
          {[
            { label: 'Prayer Times', sub: 'ISNA · San Francisco', icon: 'clock' },
            { label: 'Notifications', sub: 'Adhan, azkar reminders', icon: 'bell' },
            { label: 'Reciter', sub: 'Mishary Alafasy', icon: 'volume' },
            { label: 'Arabic Font', sub: 'Amiri Quran', icon: 'book' },
            { label: 'Calendar', sub: 'Hijri + Gregorian', icon: 'calendar' },
          ].map((r, i, arr) => {
            const Icon = Icons[r.icon];
            return (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 14,
                padding: '12px 16px',
                borderTop: i > 0 ? `1px solid ${T.hairline}` : 'none',
              }}>
                <div style={{ color: T.muted }}><Icon size={18} /></div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{r.label}</div>
                  <div style={{ fontSize: 11, color: T.muted, marginTop: 1 }}>{r.sub}</div>
                </div>
                <Icons.forward size={14} stroke={1.8} />
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ padding: '22px 22px 0' }}>
        <Label T={T}>Utilities</Label>
        <div style={{
          background: T.surface, border: `1px solid ${T.hairline}`,
          borderRadius: 16, overflow: 'hidden',
        }}>
          {[
            { label: 'Tasbih Counter', icon: 'beads', to: 'tasbih' },
            { label: 'Prayer Times', icon: 'clock', to: 'prayers' },
            { label: 'Qibla', icon: 'compass', to: 'qibla' },
            { label: 'Saved', icon: 'heart', to: 'favorites' },
          ].map((r, i) => {
            const Icon = Icons[r.icon];
            return (
              <button key={i} onClick={() => nav(r.to)} style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 14,
                padding: '14px 16px',
                background: 'transparent', border: 'none', cursor: 'pointer',
                borderTop: i > 0 ? `1px solid ${T.hairline}` : 'none',
                color: T.ink, textAlign: 'left',
              }}>
                <div style={{ color: T.accentDeep }}><Icon size={18} /></div>
                <div style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{r.label}</div>
                <Icons.forward size={14} stroke={1.8} />
              </button>
            );
          })}
        </div>
      </div>

      <div style={{
        padding: '30px 22px 0', textAlign: 'center',
        fontSize: 11, color: T.muted, letterSpacing: 0.4,
      }}>
        <div style={{ fontFamily: '"Amiri", serif', fontSize: 16, direction: 'rtl', color: T.accentDeep }}>
          اللّٰهم تقبّل منّا
        </div>
        <div style={{ marginTop: 6, fontStyle: 'italic', fontFamily: '"Cormorant Garamond", serif', fontSize: 13 }}>
          Quarn · v1.0
        </div>
      </div>
    </>
  );
}

function Label({ T, children }) {
  return (
    <div style={{
      fontSize: 11, letterSpacing: 1.5, color: T.muted,
      textTransform: 'uppercase', fontWeight: 600,
      padding: '0 4px 8px',
    }}>{children}</div>
  );
}

Object.assign(window, { QiblaScreen, PrayerTimesScreen, FavoritesScreen, MoreScreen });
