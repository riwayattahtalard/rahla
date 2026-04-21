// Splash screen for Quarn — brand intro with animated ornament

function SplashScreen({ T, onDone }) {
  const [phase, setPhase] = React.useState(0);

  React.useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 200);
    const t2 = setTimeout(() => setPhase(2), 900);
    const t3 = setTimeout(() => setPhase(3), 1700);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  return (
    <div style={{
      position: 'absolute', inset: 0,
      background: T.dark
        ? `radial-gradient(ellipse at 50% 35%, ${T.surface}, ${T.page} 75%)`
        : `radial-gradient(ellipse at 50% 35%, ${T.surface}, ${T.surfaceDeep} 78%)`,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden',
    }}>
      <IslamicPattern color={T.accent} opacity={T.dark ? 0.07 : 0.09} size={68} />

      {/* Ornamental mark */}
      <div style={{
        position: 'relative', width: 180, height: 180,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <svg width="180" height="180" viewBox="0 0 180 180"
          style={{
            position: 'absolute', inset: 0,
            opacity: phase >= 1 ? 1 : 0,
            transform: `rotate(${phase >= 1 ? 0 : -30}deg) scale(${phase >= 1 ? 1 : 0.85})`,
            transition: 'all 1.2s cubic-bezier(.2,.7,.2,1)',
          }}>
          {/* outer 8-point star */}
          <g fill="none" stroke={T.accent} strokeWidth="1">
            <path d="M90 18 L108 54 L144 54 L126 90 L144 126 L108 126 L90 162 L72 126 L36 126 L54 90 L36 54 L72 54 Z" opacity="0.5" />
            <path d="M90 30 L101 65 L136 65 L116 90 L136 115 L101 115 L90 150 L79 115 L44 115 L64 90 L44 65 L79 65 Z" />
            <circle cx="90" cy="90" r="28" opacity="0.3" />
            <circle cx="90" cy="90" r="18" />
          </g>
          <circle cx="90" cy="90" r="4" fill={T.accent} />
        </svg>

        {/* pulse */}
        <div style={{
          position: 'absolute', width: 36, height: 36, borderRadius: '50%',
          background: T.accent, opacity: phase >= 2 ? 0 : 0.15,
          transform: phase >= 2 ? 'scale(6)' : 'scale(1)',
          transition: 'all 1.6s ease-out',
        }} />
      </div>

      {/* Wordmark */}
      <div style={{
        textAlign: 'center', marginTop: 28,
        opacity: phase >= 2 ? 1 : 0,
        transform: `translateY(${phase >= 2 ? 0 : 12}px)`,
        transition: 'all 0.8s cubic-bezier(.2,.7,.2,1)',
      }}>
        <div style={{
          fontFamily: '"Amiri", serif', fontSize: 44, fontWeight: 700,
          color: T.accent, direction: 'rtl', lineHeight: 1,
        }}>قُرآن</div>
        <div style={{
          fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
          fontSize: 44, fontWeight: 500, color: T.ink,
          letterSpacing: 2, marginTop: 2,
        }}>Quarn</div>
        <Ornament color={T.accent} width={90} style={{ margin: '14px auto 0', opacity: 0.6 }} />
        <div style={{
          fontSize: 10, letterSpacing: 3.5, textTransform: 'uppercase',
          color: T.muted, marginTop: 14, fontWeight: 500,
        }}>An Islamic Companion</div>
      </div>

      {/* CTA */}
      <div style={{
        position: 'absolute', bottom: 60, left: 0, right: 0,
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
        opacity: phase >= 3 ? 1 : 0,
        transform: `translateY(${phase >= 3 ? 0 : 10}px)`,
        transition: 'all 0.6s ease-out',
      }}>
        <button onClick={onDone} style={{
          padding: '14px 44px', borderRadius: 999,
          background: T.ink, color: T.page, border: 'none',
          fontSize: 13, fontWeight: 600, letterSpacing: 1.5,
          textTransform: 'uppercase', cursor: 'pointer',
          fontFamily: '"Inter", sans-serif',
        }}>Bismillah · Begin</button>
        <div style={{
          fontFamily: '"Amiri", serif', fontSize: 16, color: T.muted,
          direction: 'rtl', opacity: 0.8,
        }}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>
      </div>
    </div>
  );
}

Object.assign(window, { SplashScreen });
