// Forgot password flow — 3 steps: email → OTP → new password → success

function ForgotPasswordScreen({ T, nav, onComplete }) {
  const [step, setStep] = React.useState(1);
  const [otp, setOtp] = React.useState(['', '', '', '']);
  const [timer, setTimer] = React.useState(42);

  React.useEffect(() => {
    if (step !== 2) return;
    const id = setInterval(() => setTimer(t => t > 0 ? t - 1 : 0), 1000);
    return () => clearInterval(id);
  }, [step]);

  const stepTotal = 4;

  const setDigit = (i, v) => {
    const next = [...otp];
    next[i] = v.slice(-1).replace(/\D/g, '');
    setOtp(next);
  };

  return (
    <AuthShell T={T}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, marginTop: -20, marginBottom: 10,
      }}>
        <button onClick={() => step > 1 && step < 4 ? setStep(step - 1) : nav('login')} style={{
          background: 'transparent', border: 'none', cursor: 'pointer', color: T.ink, padding: 4,
        }}><Icons.back size={20} /></button>
        <div style={{ flex: 1, display: 'flex', gap: 6 }}>
          {Array.from({ length: stepTotal }).map((_, i) => (
            <div key={i} style={{
              flex: 1, height: 3, borderRadius: 2,
              background: i < step ? T.accent : T.hairlineStrong,
              transition: 'background 0.3s',
            }} />
          ))}
        </div>
        <div style={{ fontSize: 11, color: T.muted, letterSpacing: 0.5, fontWeight: 600 }}>
          {step}/{stepTotal}
        </div>
      </div>

      <Brand T={T} />

      {/* Step 1 — enter email */}
      {step === 1 && (
        <>
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 26, color: T.ink, letterSpacing: 0.3,
            }}>Forgot password?</div>
            <div style={{ fontSize: 13, color: T.muted, marginTop: 6, lineHeight: 1.55, padding: '0 10px' }}>
              No worries. Enter the email tied to your account and we'll send a 4-digit code to reset it.
            </div>
          </div>
          <Ornament color={T.accent} width={80} style={{ margin: '14px auto 8px', opacity: 0.5 }} />

          <Field T={T} label="Email" type="email" placeholder="you@example.com" value="amina@example.com"
            trailing={<Icons.check size={16} />} />

          <button onClick={() => { setStep(2); setTimer(42); }} style={{
            width: '100%', marginTop: 22, padding: '14px',
            background: T.ink, color: T.page, border: 'none', borderRadius: 14,
            fontSize: 13, fontWeight: 600, letterSpacing: 1.5, textTransform: 'uppercase',
            cursor: 'pointer',
          }}>Send reset code</button>
        </>
      )}

      {/* Step 2 — OTP */}
      {step === 2 && (
        <>
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 26, color: T.ink, letterSpacing: 0.3,
            }}>Check your inbox</div>
            <div style={{ fontSize: 13, color: T.muted, marginTop: 6, lineHeight: 1.55, padding: '0 10px' }}>
              We sent a 4-digit code to <span style={{ color: T.ink, fontWeight: 600 }}>amina@example.com</span>
            </div>
          </div>
          <Ornament color={T.accent} width={80} style={{ margin: '14px auto 8px', opacity: 0.5 }} />

          {/* OTP inputs */}
          <div style={{
            display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18,
          }}>
            {otp.map((d, i) => (
              <input key={i} value={d} onChange={e => setDigit(i, e.target.value)}
                maxLength={1} inputMode="numeric"
                style={{
                  width: 56, height: 64, textAlign: 'center',
                  background: T.surface, border: `1px solid ${d ? T.accent : T.hairlineStrong}`,
                  borderRadius: 14, color: T.ink, outline: 'none',
                  fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
                  fontSize: 30, fontWeight: 500, transition: 'border-color 0.2s',
                }} />
            ))}
          </div>

          {/* Resend */}
          <div style={{
            textAlign: 'center', marginTop: 18, fontSize: 12, color: T.muted,
          }}>
            {timer > 0 ? (
              <>Didn't get it? Resend in <span style={{ color: T.ink, fontWeight: 600 }}>0:{String(timer).padStart(2,'0')}</span></>
            ) : (
              <span onClick={() => setTimer(42)} style={{ color: T.accentDeep, fontWeight: 600, cursor: 'pointer' }}>
                Resend code
              </span>
            )}
          </div>

          <button onClick={() => setStep(3)} style={{
            width: '100%', marginTop: 22, padding: '14px',
            background: T.ink, color: T.page, border: 'none', borderRadius: 14,
            fontSize: 13, fontWeight: 600, letterSpacing: 1.5, textTransform: 'uppercase',
            cursor: 'pointer',
          }}>Verify code</button>

          <div style={{
            textAlign: 'center', marginTop: 16, fontSize: 12, color: T.muted,
          }}>
            Wrong email?{' '}
            <span onClick={() => setStep(1)} style={{ color: T.accentDeep, fontWeight: 600, cursor: 'pointer' }}>
              Change it
            </span>
          </div>
        </>
      )}

      {/* Step 3 — new password */}
      {step === 3 && (
        <>
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 26, color: T.ink, letterSpacing: 0.3,
            }}>Set a new password</div>
            <div style={{ fontSize: 13, color: T.muted, marginTop: 6, lineHeight: 1.55, padding: '0 10px' }}>
              Choose something memorable and secure.
            </div>
          </div>
          <Ornament color={T.accent} width={80} style={{ margin: '14px auto 8px', opacity: 0.5 }} />

          <Field T={T} label="New password" type="password" placeholder="At least 8 characters" value=""
            trailing={<div style={{ fontSize: 11, color: T.accent, fontWeight: 600 }}>Show</div>} />
          <Field T={T} label="Confirm password" type="password" placeholder="Type it again" value=""
            trailing={<Icons.check size={16} />} />

          {/* Checklist */}
          <div style={{
            marginTop: 14, padding: '12px 14px',
            background: T.surface, border: `1px solid ${T.hairline}`, borderRadius: 14,
          }}>
            {[
              { l: 'At least 8 characters', ok: true },
              { l: 'Includes a number', ok: true },
              { l: 'Includes a capital letter', ok: false },
            ].map((r, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                fontSize: 12, color: r.ok ? T.ink : T.muted,
                padding: '4px 0',
              }}>
                <div style={{
                  width: 16, height: 16, borderRadius: '50%',
                  background: r.ok ? T.accent : 'transparent',
                  border: r.ok ? 'none' : `1.4px solid ${T.hairlineStrong}`,
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>{r.ok && <Icons.check size={10} stroke={3} />}</div>
                {r.l}
              </div>
            ))}
          </div>

          <button onClick={() => setStep(4)} style={{
            width: '100%', marginTop: 22, padding: '14px',
            background: T.ink, color: T.page, border: 'none', borderRadius: 14,
            fontSize: 13, fontWeight: 600, letterSpacing: 1.5, textTransform: 'uppercase',
            cursor: 'pointer',
          }}>Reset password</button>
        </>
      )}

      {/* Step 4 — success */}
      {step === 4 && (
        <>
          <div style={{ textAlign: 'center', marginTop: 30 }}>
            <div style={{
              width: 76, height: 76, borderRadius: '50%',
              background: T.accent, margin: '0 auto',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff',
              boxShadow: `0 0 0 10px ${T.accent}22`,
            }}>
              <Icons.check size={36} stroke={2.4} />
            </div>
            <div style={{
              fontFamily: '"Cormorant Garamond", serif', fontStyle: 'italic',
              fontSize: 30, color: T.ink, marginTop: 22, letterSpacing: 0.3,
            }}>All done</div>
            <Ornament color={T.accent} width={80} style={{ margin: '12px auto 0', opacity: 0.5 }} />
            <div style={{
              fontSize: 13, color: T.muted, marginTop: 14, lineHeight: 1.55, padding: '0 20px',
            }}>
              Your password has been reset. You can now sign in with your new password.
            </div>
            <div style={{
              fontFamily: '"Amiri", serif', fontSize: 16, color: T.accentDeep,
              direction: 'rtl', marginTop: 20, opacity: 0.85,
            }}>الحَمْدُ لِلَّه</div>
          </div>

          <button onClick={() => nav('login')} style={{
            width: '100%', marginTop: 32, padding: '14px',
            background: T.ink, color: T.page, border: 'none', borderRadius: 14,
            fontSize: 13, fontWeight: 600, letterSpacing: 1.5, textTransform: 'uppercase',
            cursor: 'pointer',
          }}>Continue to sign in</button>
        </>
      )}

      {step < 4 && (
        <div style={{
          textAlign: 'center', marginTop: 22, fontSize: 13, color: T.muted,
        }}>
          Remembered it?{' '}
          <span onClick={() => nav('login')} style={{ color: T.accentDeep, fontWeight: 600, cursor: 'pointer' }}>
            Back to sign in
          </span>
        </div>
      )}
    </AuthShell>
  );
}

Object.assign(window, { ForgotPasswordScreen });
