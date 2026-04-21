// Screens for Quarn app. Uses global theme T, IslamicPattern, Ornament, BismillahArch, Icons.

// ─────────────────────────────────────────────────────────────
// Theme system
// ─────────────────────────────────────────────────────────────
const THEMES = {
  rose: {
    name: 'Rose',
    page: '#FAF2EC',      // app bg
    surface: '#FFF7F1',   // cards
    surfaceDeep: '#F3E6DC',
    ink: '#3B2A26',
    muted: '#8A7068',
    subtle: '#B89D93',
    accent: '#C99A8F',    // muted rose
    accentDeep: '#A8776A',
    hairline: 'rgba(59,42,38,0.08)',
    hairlineStrong: 'rgba(59,42,38,0.14)',
    dark: false,
  },
  neutral: {
    name: 'Sand',
    page: '#F4EEE4',
    surface: '#FBF6EC',
    surfaceDeep: '#E8DFCE',
    ink: '#2C2620',
    muted: '#7A6F5F',
    subtle: '#A89A84',
    accent: '#B88A5C',
    accentDeep: '#8B6536',
    hairline: 'rgba(44,38,32,0.08)',
    hairlineStrong: 'rgba(44,38,32,0.14)',
    dark: false,
  },
  emerald: {
    name: 'Emerald',
    page: '#1B2823',
    surface: '#243530',
    surfaceDeep: '#15201C',
    ink: '#F1EFE8',
    muted: '#A8B5AE',
    subtle: '#7A8B84',
    accent: '#C8A96A',   // gold
    accentDeep: '#A68844',
    hairline: 'rgba(241,239,232,0.08)',
    hairlineStrong: 'rgba(241,239,232,0.16)',
    dark: true,
  },
  blue: {
    name: 'Serene',
    page: '#ECF0F2',
    surface: '#F7FAFB',
    surfaceDeep: '#DDE5E8',
    ink: '#23323A',
    muted: '#6C8088',
    subtle: '#9FB1B8',
    accent: '#6F98A8',
    accentDeep: '#4A7686',
    hairline: 'rgba(35,50,58,0.08)',
    hairlineStrong: 'rgba(35,50,58,0.14)',
    dark: false,
  },
};

// ─────────────────────────────────────────────────────────────
// Page background — paper + subtle pattern wash
// ─────────────────────────────────────────────────────────────
function Page({ T, children, pattern = true, pad = true }) {
  return (
    <div style={{
      position: 'absolute', inset: 0, background: T.page,
      color: T.ink, overflow: 'hidden',
      fontFamily: '"Inter", -apple-system, system-ui, sans-serif',
    }}>
      {pattern && <IslamicPattern color={T.accent} opacity={T.dark ? 0.05 : 0.06} size={56} />}
      <div style={{
        position: 'absolute', inset: 0, overflow: 'auto',
        padding: pad ? '66px 0 92px' : 0,
        WebkitOverflowScrolling: 'touch',
      }}>
        {children}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Bottom tab bar
// ─────────────────────────────────────────────────────────────
function TabBar({ T, current, onChange }) {
  const tabs = [
    { id: 'home',    label: 'Home',    icon: 'home' },
    { id: 'azkar',   label: 'Azkar',   icon: 'beads' },
    { id: 'quran',   label: 'Quran',   icon: 'book' },
    { id: 'qibla',   label: 'Qibla',   icon: 'compass' },
    { id: 'more',    label: 'More',    icon: 'more' },
  ];
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, bottom: 0,
      paddingBottom: 28, paddingTop: 8, zIndex: 40,
      background: T.dark
        ? 'linear-gradient(to top, rgba(27,40,35,0.96) 60%, rgba(27,40,35,0))'
        : 'linear-gradient(to top, rgba(250,242,236,0.96) 60%, rgba(250,242,236,0))',
      backdropFilter: 'blur(10px)',
    }}>
      <div style={{
        display: 'flex', justifyContent: 'space-around', alignItems: 'center',
        padding: '4px 8px',
      }}>
        {tabs.map(t => {
          const active = current === t.id;
          const Icon = Icons[t.icon];
          return (
            <button key={t.id} onClick={() => onChange(t.id)}
              style={{
                background: 'transparent', border: 'none', cursor: 'pointer',
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                gap: 3, padding: '6px 10px',
                color: active ? T.accent : T.muted,
                transition: 'color 0.2s',
              }}>
              <Icon size={22} stroke={active ? 1.8 : 1.5} />
              <span style={{
                fontSize: 10, letterSpacing: 0.3,
                fontWeight: active ? 600 : 500,
                textTransform: 'uppercase',
              }}>{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Top bar (non-iOS large title — custom for app)
// ─────────────────────────────────────────────────────────────
function TopBar({ T, title, arabic, onBack, trailing, subtle = false }) {
  return (
    <div style={{
      padding: '56px 20px 10px', position: 'relative', zIndex: 5,
      display: 'flex', alignItems: 'flex-start', gap: 10,
    }}>
      {onBack && (
        <button onClick={onBack} style={{
          background: 'transparent', border: 'none', cursor: 'pointer',
          color: T.ink, padding: 4, marginTop: 6, marginLeft: -4,
        }}>
          <Icons.back size={22} />
        </button>
      )}
      <div style={{ flex: 1 }}>
        {arabic && (
          <div style={{
            fontFamily: '"Amiri", serif', fontSize: 32, fontWeight: 700,
            color: T.ink, lineHeight: 1, direction: 'rtl',
            letterSpacing: 0,
          }}>{arabic}</div>
        )}
        <div style={{
          fontFamily: '"Cormorant Garamond", serif',
          fontSize: subtle ? 22 : 28, fontWeight: 500,
          color: T.ink, letterSpacing: 0.3,
          marginTop: arabic ? 4 : 0,
          fontStyle: 'italic',
        }}>{title}</div>
      </div>
      {trailing}
    </div>
  );
}

Object.assign(window, { THEMES, Page, TabBar, TopBar });
