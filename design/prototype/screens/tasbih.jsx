// Tasbih counter — animated with pulse/ring

function TasbihScreen({ T, nav }) {
  const presets = [
    { ar: 'سُبْحَانَ ٱللَّٰهِ', tr: 'Subhanallah', target: 33 },
    { ar: 'ٱلْحَمْدُ لِلَّٰهِ', tr: 'Alhamdulillah', target: 33 },
    { ar: 'ٱللَّٰهُ أَكْبَرُ', tr: 'Allahu Akbar', target: 34 },
    { ar: 'لَا إِلَٰهَ إِلَّا ٱللَّٰه', tr: 'La ilaha illa Allah', target: 100 },
    { ar: 'أَسْتَغْفِرُ ٱللَّٰهَ', tr: 'Astaghfirullah', target: 100 },
  ];

  const [presetIdx, setPresetIdx] = React.useState(0);
  const [count, setCount] = React.useState(0);
  const [rounds, setRounds] = React.useState(0);
  const [pulse, setPulse] = React.useState(false);

  const p = presets[presetIdx];
  const pct = Math.min(count / p.target, 1);

  const tap = () => {
    setPulse(true);
    setTimeout(() => setPulse(false), 180);
    const next = count + 1;
    if (next >= p.target) {
      setCount(0);
      setRounds(r => r + 1);
    } else {
      setCount(next);
    }
  };

  const reset = () => { setCount(0); setRounds(0); };

  // Arc
  const r = 112;
  const c = 2 * Math.PI * r;
  const dash = c * pct;

  return (
    <>
      <div style={{
        padding: '54px 20px 8px', display: 'flex',
        alignItems: 'center', gap: 12, position: 'relative', zIndex: 5,
      }}>
        <button onClick={() => nav('home')} style={{
          background: 'transparent', border: 'none', cursor: 'pointer', color: T.ink, padding: 4,
        }}>
          <Icons.back size={22} />
        </button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{
            fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
            fontSize: 20, color: T.ink, letterSpacing: 0.3,
          }}>Tasbih</div>
          <div style={{ fontFamily: '"Amiri", serif', fontSize: 14, color: T.muted, direction: 'rtl' }}>السبحة</div>
        </div>
        <button onClick={reset} style={{
          background: 'transparent', border: 'none', cursor: 'pointer', color: T.muted, padding: 4,
        }}>
          <Icons.reset size={20} />
        </button>
      </div>

      {/* Preset strip */}
      <div style={{
        padding: '14px 22px 0', display: 'flex', gap: 8, overflowX: 'auto',
      }}>
        {presets.map((pr, i) => (
          <button key={i} onClick={() => { setPresetIdx(i); setCount(0); setRounds(0); }} style={{
            flexShrink: 0, padding: '8px 14px', borderRadius: 999,
            background: i === presetIdx ? T.ink : 'transparent',
            color: i === presetIdx ? T.page : T.ink,
            border: i === presetIdx ? 'none' : `1px solid ${T.hairlineStrong}`,
            fontSize: 12, fontWeight: 500, cursor: 'pointer',
            fontFamily: '"Inter", sans-serif',
          }}>{pr.tr}</button>
        ))}
      </div>

      {/* Current dhikr */}
      <div style={{ textAlign: 'center', padding: '28px 22px 0' }}>
        <div style={{
          fontFamily: '"Amiri", serif', fontSize: 36,
          color: T.ink, direction: 'rtl', lineHeight: 1,
        }}>{p.ar}</div>
        <div style={{
          fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
          fontSize: 16, color: T.muted, marginTop: 8, letterSpacing: 0.4,
        }}>{p.tr}</div>
      </div>

      {/* Counter ring */}
      <div style={{
        padding: '28px 22px 0', display: 'flex', justifyContent: 'center',
      }}>
        <button onClick={tap} style={{
          position: 'relative', width: 260, height: 260,
          background: 'transparent', border: 'none', cursor: 'pointer', padding: 0,
          WebkitTapHighlightColor: 'transparent',
        }}>
          {/* haptic pulse ring */}
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            border: `2px solid ${T.accent}`,
            opacity: pulse ? 0 : 0,
            transform: pulse ? 'scale(1.15)' : 'scale(1)',
            transition: pulse ? 'all 0.5s ease-out' : 'none',
            animation: pulse ? 'pulseOut 0.45s ease-out' : 'none',
          }} />
          {/* outer ring svg */}
          <svg width="260" height="260" viewBox="0 0 260 260" style={{ position: 'absolute', inset: 0 }}>
            <circle cx="130" cy="130" r={r} fill="none" stroke={T.hairlineStrong} strokeWidth="2" />
            <circle cx="130" cy="130" r={r} fill="none" stroke={T.accent} strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${c - dash}`}
              transform="rotate(-90 130 130)"
              style={{ transition: 'stroke-dasharray 0.25s' }}
            />
            {/* little ticks around */}
            {Array.from({ length: p.target }).map((_, i) => {
              const a = (i / p.target) * Math.PI * 2 - Math.PI / 2;
              const x1 = 130 + Math.cos(a) * (r + 10);
              const y1 = 130 + Math.sin(a) * (r + 10);
              const x2 = 130 + Math.cos(a) * (r + 14);
              const y2 = 130 + Math.sin(a) * (r + 14);
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={i < count ? T.accent : T.hairlineStrong} strokeWidth="1.2" strokeLinecap="round" />;
            })}
          </svg>

          {/* center */}
          <div style={{
            position: 'absolute', inset: 26, borderRadius: '50%',
            background: T.surface, border: `1px solid ${T.hairline}`,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            boxShadow: pulse ? `0 0 0 8px ${T.accent}15` : '0 0 0 0px transparent',
            transition: 'box-shadow 0.3s',
            overflow: 'hidden',
          }}>
            <IslamicPattern color={T.accent} opacity={T.dark ? 0.04 : 0.05} size={32} />
            <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
              <div style={{
                fontSize: 11, letterSpacing: 2, textTransform: 'uppercase',
                color: T.muted, fontWeight: 600,
              }}>Count</div>
              <div style={{
                fontFamily: '"Cormorant Garamond", serif', fontWeight: 500,
                fontSize: 88, lineHeight: 1, color: T.ink,
                fontStyle: 'italic', marginTop: 4,
                transform: pulse ? 'scale(1.03)' : 'scale(1)',
                transition: 'transform 0.15s',
              }}>{count}</div>
              <div style={{ fontSize: 12, color: T.muted, marginTop: 6 }}>of {p.target}</div>
            </div>
          </div>
        </button>
      </div>

      {/* Rounds */}
      <div style={{
        padding: '20px 22px 0', display: 'flex', justifyContent: 'center', gap: 24,
      }}>
        <Stat T={T} label="Rounds" value={rounds} />
        <div style={{ width: 1, background: T.hairlineStrong }} />
        <Stat T={T} label="Total" value={rounds * p.target + count} />
      </div>

      <style>{`
        @keyframes pulseOut {
          0% { opacity: 0.7; transform: scale(1); }
          100% { opacity: 0; transform: scale(1.2); }
        }
      `}</style>
    </>
  );
}

function Stat({ T, label, value }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 10, letterSpacing: 1.5, color: T.muted, textTransform: 'uppercase', fontWeight: 600 }}>
        {label}
      </div>
      <div style={{
        fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
        fontSize: 24, fontWeight: 500, color: T.ink, marginTop: 2,
      }}>{value}</div>
    </div>
  );
}

Object.assign(window, { TasbihScreen });
