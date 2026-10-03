// Login & Registration screens for Quarn

function AuthShell({ T, children }) {
  return (
    <div style={{
      position: 'absolute', inset: 0,
      background: T.dark
        ? `radial-gradient(ellipse at 50% 20%, ${T.surface}, ${T.page} 75%)`
        : `radial-gradient(ellipse at 50% 20%, ${T.surface}, ${T.surfaceDeep} 78%)`,
      overflow: 'auto',
    }}>
      <IslamicPattern color={T.accent} opacity={T.dark ? 0.05 : 0.07} size={60} />
      <div style={{ position: 'relative', padding: '70px 24px 40px', minHeight: '100%' }}>
        {children}
      </div>
    </div>
  );
}

function Field({ T, label, type = 'text', value, placeholder, trailing }) {
  const [focus, setFocus] = React.useState(false);
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{
        fontSize: 10, letterSpacing: 1.4, color: T.muted,
        textTransform: 'uppercase', fontWeight: 600, marginBottom: 6,
        paddingLeft: 4,
      }}>{label}</div>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        background: T.surface,
        border: `1px solid ${focus ? T.accent : T.hairlineStrong}`,
        borderRadius: 14, padding: '12px 14px',
        transition: 'border-color 0.2s',
      }}>
        <input
          type={type} defaultValue={value} placeholder={placeholder}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={{
            flex: 1, background: 'transparent', border: 'none', outline: 'none',
            color: T.ink, fontSize: 14, fontFamily: '"Inter", sans-serif',
          }}
        />
        {trailing}
      </div>
    </div>
  );
}

function Brand({ T }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <svg width="72" height="72" viewBox="0 0 72 72" style={{ margin: '0 auto', display: 'block' }}>
        <g fill="none" stroke={T.accent} strokeWidth="1">
          <path d="M36 6 L43 21 L58 21 L50 36 L58 51 L43 51 L36 66 L29 51 L14 51 L22 36 L14 21 L29 21 Z" opacity="0.45" />
          <path d="M36 13 L41 28 L56 28 L47 38 L52 52 L41 48 L36 60 L31 48 L20 52 L25 38 L16 28 L31 28 Z" opacity="0.7" transform="rotate(22.5 36 36)" />
          <circle cx="36" cy="36" r="11" />
        </g>
        <circle cx="36" cy="36" r="2.5" fill={T.accent} />
      </svg>
      <div style={{
        fontFamily: '"Amiri", serif', fontSize: 30, fontWeight: 700,
        color: T.accent, direction: 'rtl', marginTop: 10, lineHeight: 1,
      }}>قُرآن</div>
      <div style={{
        fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
        fontSize: 30, color: T.ink, letterSpacing: 1.5, marginTop: -2,
      }}>Quarn</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Login
// ─────────────────────────────────────────────────────────────
function LoginScreen({ T, nav, onAuthed }) {
  return (
    <AuthShell T={T}>
      <Brand T={T} />

      <div style={{
        textAlign: 'center', marginTop: 24,
        fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
        fontSize: 26, color: T.ink, letterSpacing: 0.3,
      }}>Welcome back</div>
      <div style={{
        textAlign: 'center', fontSize: 13, color: T.muted,
        marginTop: 4, lineHeight: 1.5,
      }}>Sign in to continue your journey.</div>

      <Ornament color={T.accent} width={80} style={{ margin: '14px auto 8px', opacity: 0.5 }} />

      <div style={{ marginTop: 14 }}>
        <Field T={T} label="Email" type="email" placeholder="you@example.com" value="amina@example.com" />
        <Field T={T} label="Password" type="password" placeholder="••••••••" value="password"
          trailing={<div style={{ fontSize: 11, color: T.accent, fontWeight: 600, letterSpacing: 0.5 }}>Show</div>} />
      </div>

      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginTop: 10, padding: '0 4px',
      }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: T.muted }}>
          <div style={{
            width: 16, height: 16, borderRadius: 4,
            background: T.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
          }}><Icons.check size={11} stroke={2.5} /></div>
          Remember me
        </label>
        <div onClick={() => nav('forgot')} style={{ fontSize: 12, color: T.accentDeep, fontWeight: 500, cursor: 'pointer' }}>Forgot password?</div>
      </div>

      <button onClick={onAuthed} style={{
        width: '100%', marginTop: 22, padding: '14px',
        background: T.ink, color: T.page, border: 'none', borderRadius: 14,
        fontSize: 13, fontWeight: 600, letterSpacing: 1.5, textTransform: 'uppercase',
        cursor: 'pointer', fontFamily: '"Inter", sans-serif',
      }}>Sign In</button>

      {/* Divider */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, margin: '24px 0 18px',
      }}>
        <div style={{ flex: 1, height: 1, background: T.hairlineStrong }} />
        <div style={{ fontSize: 10, letterSpacing: 2, color: T.muted, textTransform: 'uppercase' }}>Or continue with</div>
        <div style={{ flex: 1, height: 1, background: T.hairlineStrong }} />
      </div>

      {/* Social */}
      <div style={{ display: 'flex', gap: 10 }}>
        {['Apple', 'Google', 'Email'].map((p, i) => (
          <button key={p} style={{
            flex: 1, padding: '12px 0',
            background: T.surface, border: `1px solid ${T.hairline}`,
            borderRadius: 12, fontSize: 12, fontWeight: 500, color: T.ink,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              {i === 0 && <path d="M12 20.9c1.7 0 2.7-.8 3.8-.8 1.1 0 1.6.8 2.9.7 2-.1 3.6-3.1 3.6-3.1s-2.1-.9-2.1-3.2c0-2 1.6-2.9 1.6-2.9s-.9-1.7-3.3-1.7c-1.7 0-2.7.8-3.8.8-1.1 0-2.1-.8-3.6-.8C8 9.9 5 11.8 5 15.8c0 3.1 3.2 7.1 4.9 7.1 1.2 0 1.7-.8 3-.8zM14.5 3.2c1-1.2 1.7-2.8 1.5-4.3-1.5.1-3.2 1-4.2 2.2-.9 1-1.7 2.7-1.5 4.2 1.7.1 3.4-.8 4.2-2.1z"/>}
              {i === 1 && <circle cx="12" cy="12" r="9"/>}
              {i === 2 && <path d="M3 7l9 6 9-6M3 7v10h18V7M3 7l9-4 9 4"/>}
            </svg>
            {p}
          </button>
        ))}
      </div>

      {/* Signup link */}
      <div style={{
        textAlign: 'center', marginTop: 30, fontSize: 13, color: T.muted,
      }}>
        New to Quarn?{' '}
        <span onClick={() => nav('register')} style={{ color: T.accentDeep, fontWeight: 600, cursor: 'pointer' }}>
          Create an account
        </span>
      </div>

      <div style={{
        fontFamily: '"Amiri", serif', fontSize: 14, color: T.muted,
        direction: 'rtl', textAlign: 'center', marginTop: 24, opacity: 0.7,
      }}>بِسْمِ اللَّهِ نَبْدَأ</div>
    </AuthShell>
  );
}

// ─────────────────────────────────────────────────────────────
// Register
// ─────────────────────────────────────────────────────────────
function RegisterScreen({ T, nav, onAuthed }) {
  const [step, setStep] = React.useState(1);
  const totalSteps = 3;

  return (
    <AuthShell T={T}>
      {/* Back + progress */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, marginTop: -20, marginBottom: 10,
      }}>
        <button onClick={() => step > 1 ? setStep(step - 1) : nav('login')} style={{
          background: 'transparent', border: 'none', cursor: 'pointer', color: T.ink, padding: 4,
        }}><Icons.back size={20} /></button>
        <div style={{ flex: 1, display: 'flex', gap: 6 }}>
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div key={i} style={{
              flex: 1, height: 3, borderRadius: 2,
              background: i < step ? T.accent : T.hairlineStrong,
              transition: 'background 0.3s',
            }} />
          ))}
        </div>
        <div style={{ fontSize: 11, color: T.muted, letterSpacing: 0.5, fontWeight: 600 }}>
          {step}/{totalSteps}
        </div>
      </div>

      <Brand T={T} />

      {step === 1 && (
        <>
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 26, color: T.ink, letterSpacing: 0.3,
            }}>Create your account</div>
            <div style={{ fontSize: 13, color: T.muted, marginTop: 4, lineHeight: 1.5 }}>
              Begin a personalized spiritual journey.
            </div>
          </div>
          <Ornament color={T.accent} width={80} style={{ margin: '14px auto 8px', opacity: 0.5 }} />

          <Field T={T} label="Full Name" placeholder="Amina Yusuf" value="" />
          <Field T={T} label="Email" type="email" placeholder="you@example.com" value="" />
          <Field T={T} label="Password" type="password" placeholder="At least 8 characters" value=""
            trailing={<div style={{ fontSize: 11, color: T.accent, fontWeight: 600 }}>Show</div>} />

          {/* Password strength */}
          <div style={{ marginTop: 10, padding: '0 4px' }}>
            <div style={{ display: 'flex', gap: 4 }}>
              {[1,2,3,4].map(i => (
                <div key={i} style={{
                  flex: 1, height: 3, borderRadius: 2,
                  background: i <= 3 ? T.accent : T.hairlineStrong,
                }} />
              ))}
            </div>
            <div style={{ fontSize: 11, color: T.muted, marginTop: 6 }}>
              Strong password · Add numbers for even better security
            </div>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 26, color: T.ink, letterSpacing: 0.3,
            }}>Your location</div>
            <div style={{ fontSize: 13, color: T.muted, marginTop: 4, lineHeight: 1.5 }}>
              We use this to calculate accurate prayer times and Qibla direction.
            </div>
          </div>
          <Ornament color={T.accent} width={80} style={{ margin: '14px auto 8px', opacity: 0.5 }} />

          <button style={{
            width: '100%', marginTop: 14, padding: '16px',
            background: T.accent, color: '#fff', border: 'none', borderRadius: 14,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            fontSize: 13, fontWeight: 600, letterSpacing: 0.5, cursor: 'pointer',
          }}>
            <Icons.compass size={16} />
            Use my current location
          </button>

          <div style={{
            display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0',
          }}>
            <div style={{ flex: 1, height: 1, background: T.hairlineStrong }} />
            <div style={{ fontSize: 10, letterSpacing: 2, color: T.muted, textTransform: 'uppercase' }}>Or</div>
            <div style={{ flex: 1, height: 1, background: T.hairlineStrong }} />
          </div>

          <Field T={T} label="City" placeholder="San Francisco" value="" />

          <div style={{ marginTop: 14 }}>
            <div style={{
              fontSize: 10, letterSpacing: 1.4, color: T.muted,
              textTransform: 'uppercase', fontWeight: 600, marginBottom: 6, paddingLeft: 4,
            }}>Calculation Method</div>
            <div style={{
              background: T.surface, border: `1px solid ${T.hairline}`,
              borderRadius: 14, overflow: 'hidden',
            }}>
              {['ISNA — North America', 'MWL — World League', 'Umm al-Qura — Makkah', 'Egyptian General'].map((m, i, arr) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', padding: '12px 14px',
                  borderTop: i > 0 ? `1px solid ${T.hairline}` : 'none',
                  fontSize: 13, color: T.ink,
                }}>
                  <div style={{ flex: 1 }}>{m}</div>
                  {i === 0 && (
                    <div style={{
                      width: 18, height: 18, borderRadius: '50%', background: T.accent,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
                    }}><Icons.check size={11} stroke={2.8} /></div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 26, color: T.ink, letterSpacing: 0.3,
            }}>Daily habits</div>
            <div style={{ fontSize: 13, color: T.muted, marginTop: 4, lineHeight: 1.5 }}>
              We'll send gentle reminders for your chosen practices.
            </div>
          </div>
          <Ornament color={T.accent} width={80} style={{ margin: '14px auto 8px', opacity: 0.5 }} />

          <div style={{ marginTop: 12 }}>
            {[
              { l: 'Morning azkar', s: 'After Fajr', on: true, i: 'sunrise' },
              { l: 'Evening azkar', s: 'Before Maghrib', on: true, i: 'sunset' },
              { l: 'Adhan reminders', s: 'All 5 prayers', on: true, i: 'bell' },
              { l: 'Quran reading', s: '10 minutes daily', on: true, i: 'book' },
              { l: 'Friday Al-Kahf', s: 'Fridays, weekly', on: false, i: 'calendar' },
            ].map((o, i) => {
              const Icon = Icons[o.i];
              return (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 14,
                  padding: '14px 16px', marginBottom: 8,
                  background: T.surface, border: `1px solid ${T.hairline}`, borderRadius: 14,
                }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: 10,
                    background: T.dark ? 'rgba(200,169,106,0.15)' : 'rgba(201,154,143,0.18)',
                    color: T.accentDeep,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}><Icon size={16} stroke={1.6} /></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 500, color: T.ink }}>{o.l}</div>
                    <div style={{ fontSize: 11, color: T.muted, marginTop: 1 }}>{o.s}</div>
                  </div>
                  <div style={{
                    width: 38, height: 22, borderRadius: 11,
                    background: o.on ? T.accent : T.hairlineStrong,
                    position: 'relative', transition: 'background 0.2s',
                  }}>
                    <div style={{
                      position: 'absolute', top: 2, left: o.on ? 18 : 2,
                      width: 18, height: 18, borderRadius: '50%', background: '#fff',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.15)', transition: 'left 0.2s',
                    }} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <button onClick={() => step < totalSteps ? setStep(step + 1) : onAuthed()} style={{
        width: '100%', marginTop: 20, padding: '14px',
        background: T.ink, color: T.page, border: 'none', borderRadius: 14,
        fontSize: 13, fontWeight: 600, letterSpacing: 1.5, textTransform: 'uppercase',
        cursor: 'pointer', fontFamily: '"Inter", sans-serif',
      }}>{step < totalSteps ? 'Continue' : 'Begin · Bismillah'}</button>

      {step === 1 && (
        <div style={{
          fontSize: 11, color: T.muted, textAlign: 'center', marginTop: 14,
          lineHeight: 1.6, padding: '0 10px',
        }}>
          By continuing you agree to our{' '}
          <span style={{ color: T.accentDeep, fontWeight: 600 }}>Terms</span> and{' '}
          <span style={{ color: T.accentDeep, fontWeight: 600 }}>Privacy Policy</span>.
        </div>
      )}

      <div style={{
        textAlign: 'center', marginTop: 24, fontSize: 13, color: T.muted,
      }}>
        Already have an account?{' '}
        <span onClick={() => nav('login')} style={{ color: T.accentDeep, fontWeight: 600, cursor: 'pointer' }}>
          Sign in
        </span>
      </div>
    </AuthShell>
  );
}

Object.assign(window, { LoginScreen, RegisterScreen });
