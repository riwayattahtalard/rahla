import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { Touchable } from '../components/motion';
import { AuthShell, Field, Brand } from '../components/AuthLayout';
import { Ornament } from '../components/IslamicDesign';
import { api } from '../api';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';
import GoogleButton from '../components/GoogleButton';

export default function LoginScreen({ T, navigation, onAuthed, onGuest }) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert(t('error'), t('fill_all_fields'));
      return;
    }

    setLoading(true);
    try {
      const response = await api.login(email, password);
      
      if (response.access_token) {
        onAuthed(response.access_token, response.refresh_token);
      } else {
        Alert.alert(t('login_failed'), t('invalid_credentials'));
      }
    } catch (error) {
      // A server answer (wrong password, validation…) is not a connection problem.
      console.warn('login failed:', error?.status, error?.message);
      if (error?.status === 401 || error?.status === 400) {
        Alert.alert(t('login_failed'), t('invalid_credentials'));
      } else if (error?.status) {
        Alert.alert(t('login_failed'), error.message);
      } else {
        Alert.alert(t('login_failed'), t('check_connection'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell T={T}>
      <Brand T={T} />

      <View style={styles.content}>
        <Text style={[styles.title, { color: T.ink }]}>{t('welcome_back')}</Text>
        <Text style={[styles.subtitle, { color: T.muted }]}>{t('sign_in_sub')}</Text>
        
        <Ornament color={T.accent} width={80} style={{ marginVertical: 14, alignSelf: 'center', opacity: 0.5 }} />

        <Field 
          T={T} 
          label={t('email')} 
          type="email" 
          placeholder="you@example.com" 
          value={email} 
          onChangeText={setEmail}
          secureTextEntry={false}
        />
        <Field 
          T={T} 
          label={t('password')} 
          type="password" 
          placeholder="••••••••" 
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          trailing={
            <Touchable onPress={() => setShowPassword(!showPassword)}>
              <Text style={{ fontSize: 11, color: T.accent, fontWeight: '600' }}>
                {showPassword ? t('hide') : t('show')}
              </Text>
            </Touchable>
          } 
        />

        <View style={styles.row}>
          <View />
          <Touchable onPress={() => navigation.navigate('ForgotPassword')}>
            <Text style={[styles.forgotBtn, { color: T.accentDeep }]}>{t('forgot_password')}</Text>
          </Touchable>
        </View>

        <Touchable 
          onPress={handleLogin} 
          disabled={loading}
          style={[styles.mainBtn, { backgroundColor: T.ink, opacity: loading ? 0.7 : 1 }]}
        >
          {loading ? (
            <ActivityIndicator color={T.page} />
          ) : (
            <Text style={[styles.mainBtnText, { color: T.page }]}>{t('sign_in_caps')}</Text>
          )}
        </Touchable>

        <GoogleButton T={T} t={t} onAuthed={onAuthed} />

        <Touchable onPress={() => navigation.navigate('Register')} style={styles.signupContainer}>
          <Text style={[styles.signupText, { color: T.muted }]}>
            {t('new_here')}<Text style={{ color: T.accentDeep, fontWeight: '600' }}>{t('create_account')}</Text>
          </Text>
        </Touchable>

        {/* The Quran, prayer times, Qibla and azkar work without an account. */}
        {onGuest && (
          <Touchable onPress={onGuest} style={styles.guestBtn} accessibilityRole="button">
            <Text style={{ color: T.muted, fontSize: 14, textDecorationLine: 'underline' }}>{t('continue_as_guest')}</Text>
          </Touchable>
        )}

        <Text style={[styles.bismillah, { color: T.muted }]}>بِسْمِ اللَّهِ نَبْدَأ</Text>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  guestBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  content: {
    marginTop: 24,
  },
  title: {
    textAlign: 'center',
    fontSize: 26,
    fontFamily: FONTS.serifItalic,
  },
  subtitle: {
    textAlign: 'center',
    fontSize: 13,
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 4,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberMe: {
    fontSize: 12,
  },
  forgotBtn: {
    fontSize: 12,
    fontWeight: '500',
  },
  mainBtn: {
    width: '100%',
    marginTop: 22,
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  mainBtnText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 24,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 10,
    letterSpacing: 2,
  },
  socialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  socialBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  socialBtnText: {
    fontSize: 12,
    fontWeight: '500',
  },
  signupContainer: {
    marginTop: 30,
    alignItems: 'center',
  },
  signupText: {
    fontSize: 13,
  },
  bismillah: {
    textAlign: 'center',
    marginTop: 24,
    fontSize: 14,
    opacity: 0.7,
    fontFamily: FONTS.arabic,
  }
});
